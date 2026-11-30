'use strict'

/**
 * 情侣聊天回复助手云对象（支持 uniCloud.SSEChannel 真流式响应）。
 *
 * 权限与护栏：
 *   1. 必须登录（uni-id-common 校验 token）
 *   2. 运营开关 love-app-settings.ai_assistant_visible === true（admin 可不受开关阻断，方便灰度自测）
 *   3. 频率冷却（5 秒）+ 每日免费额度（默认 10 次，可通过 AI_DAILY_FREE_LIMIT 配置，admin 不限）
 *   4. 三层范围护栏（前置规则 + 强约束 System Prompt + 结构化拒绝卡片）
 */

const uniID = require('uni-id-common')
const {
	checkInputGuardrail,
	buildSystemPrompt,
	buildUserPrompt,
	parseAgentReply,
	VALID_STAGES,
	VALID_GOALS
} = require('./lib/agent-prompt')
const { streamChatCompletion } = require('./lib/sse-client')

const db = uniCloud.database()
const dbCmd = db.command
const userCollection = db.collection('uni-id-users')
const coupleCollection = db.collection('love-couples')
const settingCollection = db.collection('love-app-settings')
const aiMsgCollection = db.collection('love-ai-messages')

const SETTING_KEY_AI_VISIBLE = 'ai_assistant_visible'
const SETTING_KEY_AI_AD_REWARD = 'ai_ad_reward_enabled'
const SETTING_KEY_AI_AD_REWARD_BONUS = 'ai_ad_reward_bonus'
const SETTING_KEY_AI_AD_REWARD_MAX_CLAIMS = 'ai_ad_reward_max_claims'
const COOLDOWN_MS = 5 * 1000
const DEFAULT_DAILY_LIMIT = 10
const DEFAULT_AD_REWARD_BONUS = 10
const DEFAULT_AD_REWARD_MAX_CLAIMS = 5
const AD_REWARD_COOLDOWN_MS = 15 * 1000
const TZ_OFFSET = 8 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function todayKey(now = Date.now()) {
	return new Date(now + TZ_OFFSET).toISOString().slice(0, 10)
}

function getDailyLimit() {
	const raw = Number(process.env.AI_DAILY_FREE_LIMIT)
	return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_DAILY_LIMIT
}

async function readAiFeatureEnabled() {
	try {
		const res = await settingCollection.where({ key: SETTING_KEY_AI_VISIBLE }).limit(1).get()
		const row = res && Array.isArray(res.data) ? res.data[0] : null
		return Boolean(row && row.value === true)
	} catch (error) {
		return false
	}
}

async function readAiAdRewardConfig() {
	const cfg = {
		enabled: false,
		bonus: DEFAULT_AD_REWARD_BONUS,
		maxClaims: DEFAULT_AD_REWARD_MAX_CLAIMS
	}
	try {
		const res = await settingCollection
			.where({
				key: dbCmd.in([
					SETTING_KEY_AI_AD_REWARD,
					SETTING_KEY_AI_AD_REWARD_BONUS,
					SETTING_KEY_AI_AD_REWARD_MAX_CLAIMS
				])
			})
			.limit(5)
			.get()
		const rows = res && Array.isArray(res.data) ? res.data : []
		for (const row of rows) {
			if (!row) continue
			if (row.key === SETTING_KEY_AI_AD_REWARD) {
				cfg.enabled = row.value === true
			} else if (row.key === SETTING_KEY_AI_AD_REWARD_BONUS) {
				const n = Number(row.value)
				if (Number.isFinite(n) && n >= 1 && n <= 100) cfg.bonus = Math.floor(n)
			} else if (row.key === SETTING_KEY_AI_AD_REWARD_MAX_CLAIMS) {
				const n = Number(row.value)
				if (Number.isFinite(n) && n >= 1 && n <= 50) cfg.maxClaims = Math.floor(n)
			}
		}
	} catch (error) {
		// fallback to defaults
	}
	return cfg
}

async function readUserLightContext(uid) {
	const ctx = { togetherDays: 0, partnerGender: 0 }
	try {
		const res = await coupleCollection
			.where(dbCmd.and([
				{ status: 1 },
				dbCmd.or([{ user_a_uid: uid }, { user_b_uid: uid }])
			]))
			.limit(1)
			.field({ user_a_uid: true, user_b_uid: true, user_a_snapshot: true, user_b_snapshot: true, bind_date: true })
			.get()
		const couple = res && Array.isArray(res.data) ? res.data[0] : null
		if (!couple) return ctx
		if (couple.bind_date) {
			const diff = Date.now() - Number(couple.bind_date)
			if (diff > 0) ctx.togetherDays = Math.max(1, Math.floor(diff / DAY_MS) + 1)
		}
		const partnerSnap = couple.user_a_uid === uid ? couple.user_b_snapshot : couple.user_a_snapshot
		if (partnerSnap && partnerSnap.gender) {
			ctx.partnerGender = Number(partnerSnap.gender) || 0
		}
	} catch (error) {
		// 忽略上下文查询异常，不影响主流程
	}
	return ctx
}

async function getDailyQuota(uid, isAdmin, now = Date.now()) {
	const baseLimit = isAdmin ? 999 : getDailyLimit()
	const dateKey = todayKey(now)
	let used = 0
	let adClaimsUsed = 0
	let bonus = 0
	let adCfg = {
		enabled: false,
		bonus: DEFAULT_AD_REWARD_BONUS,
		maxClaims: DEFAULT_AD_REWARD_MAX_CLAIMS
	}
	try {
		const [usedRes, adListRes, cfg] = await Promise.all([
			aiMsgCollection
				.where({
					uid,
					date_key: dateKey,
					role: 'assistant',
					status: 'ok'
				})
				.count(),
			aiMsgCollection
				.where({
					uid,
					date_key: dateKey,
					role: 'ad_reward',
					status: 'ok'
				})
				.limit(100)
				.field({ bonus: true })
				.get(),
			readAiAdRewardConfig()
		])
		used = Number((usedRes && usedRes.total) || 0)
		adCfg = cfg || adCfg
		const adRows = adListRes && Array.isArray(adListRes.data) ? adListRes.data : []
		adClaimsUsed = adRows.length
		bonus = adRows.reduce((sum, row) => {
			const b = Number(row && row.bonus)
			return sum + (Number.isFinite(b) && b > 0 ? Math.floor(b) : adCfg.bonus)
		}, 0)
	} catch (error) {
		used = 0
		adClaimsUsed = 0
		bonus = 0
	}
	const limit = isAdmin ? 999 : baseLimit + bonus
	return {
		used,
		baseLimit,
		bonus,
		limit,
		remaining: Math.max(0, limit - used),
		unlimited: Boolean(isAdmin),
		adRewardEnabled: Boolean(adCfg.enabled),
		adRewardBonus: adCfg.bonus,
		adClaimsUsed,
		adClaimsMax: adCfg.maxClaims
	}
}

async function safeWriteChannel(channel, payload) {
	if (!channel || typeof channel.write !== 'function') return
	try {
		await channel.write(payload)
	} catch (error) {
		// 客户端可能已离开页面，忽略写入异常
	}
}

async function safeEndChannel(channel, payload) {
	if (!channel || typeof channel.end !== 'function') return
	try {
		if (payload !== undefined) {
			await channel.end(payload)
		} else {
			await channel.end()
		}
	} catch (error) {
		// ignore
	}
}

module.exports = {
	async _before() {
		const clientInfo = this.getClientInfo()
		const token = this.getUniIdToken()
		if (!token) {
			throw { errCode: 'uni-id-token-expired', errMsg: '请先登录后使用聊天回复助手' }
		}
		const uniIDIns = uniID.createInstance({ clientInfo })
		const checkRes = await uniIDIns.checkToken(token)
		if (!checkRes || checkRes.errCode !== 0 || !checkRes.uid) {
			throw { errCode: (checkRes && checkRes.errCode) || 'uni-id-token-expired', errMsg: '登录态已失效，请重新登录' }
		}

		this.uid = String(checkRes.uid)
		const roleList = Array.isArray(checkRes.role) ? checkRes.role : []
		this.isAdmin = roleList.some((r) => String(r || '').trim().toLowerCase() === 'admin')
		if (!this.isAdmin) {
			// 兜底查一次用户表 role（防止 token 未包含最新角色）
			try {
				const uRes = await userCollection.doc(this.uid).field({ role: true }).get()
				const uRow = uRes && Array.isArray(uRes.data) ? uRes.data[0] : null
				if (uRow && Array.isArray(uRow.role)) {
					this.isAdmin = uRow.role.some((r) => String(r || '').trim().toLowerCase() === 'admin')
				}
			} catch (e) {}
		}

		const enabled = await readAiFeatureEnabled()
		if (!enabled && !this.isAdmin) {
			throw { errCode: 'love-note-feature-disabled', errMsg: '聊天回复助手暂未开放' }
		}
	},

	/**
	 * 流式分析对方聊天语义并给出回复建议
	 */
	async chat(params = {}) {
		const uid = this.uid
		const isAdmin = this.isAdmin
		const now = Date.now()
		const dateKey = todayKey(now)
		const channel = params.channel && typeof uniCloud.deserializeSSEChannel === 'function'
			? uniCloud.deserializeSSEChannel(params.channel)
			: null

		try {
			// 1. 输入与范围前置校验
			const guard = checkInputGuardrail(params.message, params.background, params.quote)
			if (!guard.ok) {
				if (guard.refused) {
					const parsed = {
						refused: true,
						refuseText: guard.message,
						mood: '',
						insight: '',
						replies: [],
						tip: '',
						raw: `[REFUSE] ${guard.message}`
					}
					const quota = await getDailyQuota(uid, isAdmin, now)
					await safeEndChannel(channel, { type: 'done', parsed, quota })
					return { errCode: 0, data: { content: parsed.raw, parsed, quota } }
				}
				await safeEndChannel(channel, { type: 'error', errCode: guard.code, errMsg: guard.message })
				return { errCode: guard.code, errMsg: guard.message }
			}

			// 2. 频率冷却（5 秒防连点）
			if (!isAdmin) {
				try {
					const lastRes = await aiMsgCollection
						.where({ uid, role: 'user' })
						.orderBy('create_time', 'desc')
						.limit(1)
						.field({ create_time: true })
						.get()
					const lastRow = lastRes && Array.isArray(lastRes.data) ? lastRes.data[0] : null
					if (lastRow && now - Number(lastRow.create_time || 0) < COOLDOWN_MS) {
						const err = { errCode: 'ai-cooldown', errMsg: '思考太快啦，请稍等几秒再发送' }
						await safeEndChannel(channel, Object.assign({ type: 'error' }, err))
						return err
					}
				} catch (e) {}
			}

			// 3. 每日免费额度校验
			const quotaBefore = await getDailyQuota(uid, isAdmin, now)
			if (!quotaBefore.unlimited && quotaBefore.remaining <= 0) {
				const err = {
					errCode: 'ai-quota-exceeded',
					errMsg: `今日免费次数（${quotaBefore.limit} 次）已用完，明天再来吧`
				}
				await safeEndChannel(channel, Object.assign({ type: 'error' }, err))
				return err
			}

			const stage = VALID_STAGES.includes(params.stage) ? params.stage : ''
			const goal = VALID_GOALS.includes(params.goal) ? params.goal : ''
			const lightCtx = await readUserLightContext(uid)

			const messages = [
				{ role: 'system', content: buildSystemPrompt(lightCtx) },
				{
					role: 'user',
					content: buildUserPrompt({
						message: guard.text,
						stage,
						goal,
						background: guard.background,
						quote: guard.quote
					})
				}
			]

			await safeWriteChannel(channel, { type: 'start' })

			// 4. 调用大模型流式接口，逐片推送思考过程与正式回复给前端
			const isRegenerate = Boolean(params.regenerate)
			const completion = await streamChatCompletion({
				messages,
				temperature: isRegenerate ? 0.86 : 0.72,
				onReasoning: (rDelta) => {
					safeWriteChannel(channel, { type: 'reasoning', delta: rDelta })
				},
				onDelta: (delta) => {
					safeWriteChannel(channel, { type: 'delta', delta })
				}
			})

			const parsed = parseAgentReply(completion.content)
			const reasoning = String(completion.reasoning || '').trim()
			const status = parsed.refused ? 'refused' : 'ok'
			const totalTokens = Number((completion.usage && completion.usage.total_tokens) || 0)
			const finishedAt = Date.now()
			console.log('[ai-assistant] chat ok', {
				model: completion.model || '',
				regenerate: isRegenerate,
				contentLen: String(completion.content || '').length,
				reasoningLen: reasoning.length,
				repliesCount: Array.isArray(parsed.replies) ? parsed.replies.length : 0,
				finishReason: completion.finishReason || '',
				tokens: totalTokens
			})

			// 5. 落库历史（失败不阻断返回）；重新生成时不重复写入用户消息，并替换旧助手记录
			let userMsgId = ''
			let assistantMsgId = ''
			try {
				if (!isRegenerate) {
					const uAdd = await aiMsgCollection.add({
						uid,
						role: 'user',
						content: guard.text,
						stage,
						goal,
						background: guard.background,
						quote: guard.quote,
						status: 'ok',
						date_key: dateKey,
						create_time: now
					})
					userMsgId = (uAdd && uAdd.id) || ''
				} else {
					const oldId = String(params.replaceAssistantId || '').trim()
					if (oldId && !oldId.startsWith('a_')) {
						await aiMsgCollection.where({ uid, _id: oldId }).remove()
					}
				}
				const aAdd = await aiMsgCollection.add({
					uid,
					role: 'assistant',
					content: completion.content,
					reasoning,
					stage,
					goal,
					parsed,
					status,
					model: completion.model || '',
					tokens: totalTokens,
					date_key: dateKey,
					create_time: finishedAt
				})
				assistantMsgId = (aAdd && aAdd.id) || ''
			} catch (dbErr) {
				console.warn('save love-ai-messages failed', dbErr)
			}

			const quotaAfter = Object.assign({}, quotaBefore, {
				used: quotaBefore.used + (status === 'ok' ? 1 : 0),
				remaining: Math.max(0, quotaBefore.remaining - (status === 'ok' ? 1 : 0))
			})

			const resultData = {
				userMsgId,
				assistantMsgId,
				content: completion.content,
				reasoning,
				parsed,
				quota: quotaAfter
			}

			await safeEndChannel(channel, Object.assign({ type: 'done' }, resultData))

			return {
				errCode: 0,
				data: resultData
			}
		} catch (error) {
			const errCode = (error && error.errCode) || 'ai-unknown-error'
			const errMsg = (error && error.errMsg) || (error && error.message) || '生成回复失败，请稍后重试'
			await safeEndChannel(channel, { type: 'error', errCode, errMsg })
			return { errCode, errMsg }
		}
	},

	/**
	 * 获取当前用户最近对话历史与今日剩余额度
	 */
	async getHistory(params = {}) {
		const uid = this.uid
		const limit = Math.min(40, Math.max(1, Math.floor(Number(params.limit) || 20)))
		try {
			const [listRes, quota] = await Promise.all([
				aiMsgCollection
					.where({
						uid,
						role: dbCmd.in(['user', 'assistant'])
					})
					.orderBy('create_time', 'desc')
					.limit(limit)
					.get(),
				getDailyQuota(uid, this.isAdmin)
			])
			const rows = (listRes && Array.isArray(listRes.data) ? listRes.data : []).slice().reverse()
			return {
				errCode: 0,
				data: {
					list: rows.map((row) => ({
						id: row._id,
						role: row.role,
						content: row.content || '',
						reasoning: row.reasoning || '',
						feedback: row.feedback || '',
						stage: row.stage || '',
						goal: row.goal || '',
						background: row.background || '',
						quote: row.quote || '',
						parsed: row.parsed || (row.role === 'assistant' ? parseAgentReply(row.content) : null),
						createTime: Number(row.create_time) || 0
					})),
					quota
				}
			}
		} catch (error) {
			return {
				errCode: 0,
				data: {
					list: [],
					quota: await getDailyQuota(uid, this.isAdmin)
				}
			}
		}
	},

	/**
	 * 记录用户对某条助手回复的喜欢/不喜欢反馈
	 */
	async setFeedback(params = {}) {
		const uid = this.uid
		const id = String(params.id || '').trim()
		const raw = String(params.feedback || '').trim().toLowerCase()
		const feedback = (raw === 'like' || raw === 'dislike') ? raw : ''
		if (!id || id.startsWith('a_') || id.startsWith('u_')) {
			return { errCode: 0, data: { feedback } }
		}
		try {
			await aiMsgCollection
				.where({ uid, _id: id })
				.update({ feedback })
			return { errCode: 0, data: { feedback } }
		} catch (error) {
			return { errCode: 'ai-feedback-failed', errMsg: '保存反馈失败' }
		}
	},

	/**
	 * 删除指定的一组消息（仅允许删除当前用户自己的记录）
	 */
	async deleteMessages(params = {}) {
		const uid = this.uid
		const rawIds = Array.isArray(params.ids) ? params.ids : []
		const cleanIds = rawIds
			.map((id) => String(id || '').trim())
			.filter((id) => id && !id.startsWith('u_') && !id.startsWith('a_'))
			.slice(0, 10)
		if (!cleanIds.length) {
			return { errCode: 0, data: { deleted: 0 } }
		}
		try {
			const res = await aiMsgCollection
				.where({
					uid,
					_id: dbCmd.in(cleanIds)
				})
				.remove()
			return {
				errCode: 0,
				data: { deleted: Number((res && res.deleted) || 0) }
			}
		} catch (error) {
			return { errCode: 'ai-delete-failed', errMsg: '删除记录失败' }
		}
	},

	/**
	 * 观看激励视频广告后领取 +10 次今日对话额度（受 ai_ad_reward_enabled 权限开关控制）
	 */
	async claimAdReward() {
		const uid = this.uid
		const isAdmin = this.isAdmin
		const now = Date.now()
		const dateKey = todayKey(now)

		const adCfg = await readAiAdRewardConfig()
		if (!adCfg.enabled && !isAdmin) {
			return {
				errCode: 'ai-ad-disabled',
				errMsg: '看广告增加次数功能暂未开放'
			}
		}

		const quotaBefore = await getDailyQuota(uid, isAdmin, now)
		if (!isAdmin && quotaBefore.adClaimsUsed >= adCfg.maxClaims) {
			return {
				errCode: 'ai-ad-limit-reached',
				errMsg: `今日看广告领取次数（${adCfg.maxClaims} 次）已达上限，明天再来吧`
			}
		}

		if (!isAdmin) {
			try {
				const lastAdRes = await aiMsgCollection
					.where({ uid, role: 'ad_reward' })
					.orderBy('create_time', 'desc')
					.limit(1)
					.field({ create_time: true })
					.get()
				const lastAd = lastAdRes && Array.isArray(lastAdRes.data) ? lastAdRes.data[0] : null
				if (lastAd && now - Number(lastAd.create_time || 0) < AD_REWARD_COOLDOWN_MS) {
					return {
						errCode: 'ai-ad-cooldown',
						errMsg: '领取太频繁啦，请稍后再试'
					}
				}
			} catch (e) {}
		}

		try {
			await aiMsgCollection.add({
				uid,
				role: 'ad_reward',
				content: 'ad_reward',
				bonus: adCfg.bonus,
				status: 'ok',
				date_key: dateKey,
				create_time: now
			})
			const quotaAfter = await getDailyQuota(uid, isAdmin, now)
			return {
				errCode: 0,
				data: {
					added: adCfg.bonus,
					quota: quotaAfter
				}
			}
		} catch (error) {
			return {
				errCode: 'ai-ad-claim-failed',
				errMsg: '领取次数失败，请稍后重试'
			}
		}
	},

	/**
	 * 清空当前用户的聊天记录（保留今日广告奖励记录）
	 */
	async clearHistory() {
		const uid = this.uid
		try {
			await aiMsgCollection
				.where({
					uid,
					role: dbCmd.in(['user', 'assistant'])
				})
				.remove()
			return { errCode: 0, data: { cleared: true } }
		} catch (error) {
			return { errCode: 'ai-clear-failed', errMsg: '清空记录失败' }
		}
	}
}
