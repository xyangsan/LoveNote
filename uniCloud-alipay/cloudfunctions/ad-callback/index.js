'use strict'

/**
 * uni-ad 激励视频服务器回调（SSV）。
 *
 * 广告平台在用户看完激励视频后，会带着签名请求这个云函数（需要先 URL 化）。
 * 这里只做三件事：验签 → 落一条「已看完」记录 → 返回成功。
 * 真正的发奖在 points/claimChallenge 里做：它按 userid + 时间窗口查这条记录，
 * 查到才给 3 倍，前端传的 isEnded 只作为触发时机，不作为发奖依据。
 *
 * 回调参数（uni-ad）：
 *   adpid / provider / platform / sign / transid / userid / extra
 * 验签：sign === sha256(`${securityKey}:${transid}`)
 */

const crypto = require('crypto')

const db = uniCloud.database()
const adRewardLogCollection = db.collection('love-ad-reward-logs')

// 回调记录保留时长：超过这个时间的记录不再用于发奖
const AD_LOG_TTL_MS = 10 * 60 * 1000

function getSecurityKey() {
	// 优先读云函数环境变量，避免把密钥写进代码
	return String(process.env.AD_SECURITY_KEY || '').trim()
}

function buildSign(securityKey, transId) {
	return crypto.createHash('sha256').update(`${securityKey}:${transId}`).digest('hex')
}

exports.main = async (event) => {
	const params = event || {}
	// 官方字段名是 trans_id / user_id，兼容旧版下划线写法
	const transId = String(params.trans_id || params.transid || '').trim()
	let userId = String(params.user_id || params.userid || '').trim()
	// 微信小程序 SSV 只带 openid（没有自定义透传参数），这里反查 uni-id 用户
	const openid = String(params.openid || '').trim()
	const sign = String(params.sign || '').trim()

	if (!userId && openid) {
		try {
			const userRes = await db.collection('uni-id-users')
				.where({ 'wx_openid.mp': openid })
				.limit(1)
				.get()
			const user = (userRes.data && userRes.data[0]) || null
			userId = user ? String(user._id || '') : ''
		} catch (error) {
			console.warn('ad-callback: openid 反查用户失败', error)
		}
	}

	if (!transId || !userId) {
		return { errCode: 'love-note-invalid-param', errMsg: '缺少 trans_id 或用户标识' }
	}

	const securityKey = getSecurityKey()
	if (!securityKey) {
		console.error('ad-callback: AD_SECURITY_KEY 未配置')
		return { errCode: 'love-note-config-missing', errMsg: '回调密钥未配置' }
	}

	if (sign !== buildSign(securityKey, transId)) {
		console.warn('ad-callback: 验签失败', { transId, userId })
		return { errCode: 'love-note-invalid-sign', errMsg: '验签失败' }
	}

	// 幂等：同一个 trans_id 只记一次
	try {
		const exists = await adRewardLogCollection.where({ trans_id: transId }).limit(1).get()
		if (exists.data && exists.data.length) {
			return { errCode: 0, msg: 'duplicate' }
		}
	} catch (error) {
		console.error('ad-callback: 查询重复失败', error)
	}

	const now = Date.now()
	try {
		await adRewardLogCollection.add({
			user_id: userId,
			trans_id: transId,
			adpid: String(params.adpid || ''),
			provider: String(params.provider || ''),
			platform: String(params.platform || ''),
			extra: String(params.extra || ''),
			// cpm 仅 App 平台支持：cpm/1000 为本次观看收益（分）
			cpm: Number(params.cpm) || 0,
			status: 'verified',
			used: false,
			created_at: now,
			expire_at: now + AD_LOG_TTL_MS
		})
	} catch (error) {
		console.error('ad-callback: 写入回调记录失败', error)
		return { errCode: 'love-note-db-failed', errMsg: '记录失败' }
	}

	return { errCode: 0, msg: 'ok' }
}
