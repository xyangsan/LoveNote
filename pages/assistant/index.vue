<template>
	<view class="love-page love-page--compact ai-page" :class="themeClass">
		<view class="love-page__glow love-page__glow--left"></view>
		<view class="love-page__glow love-page__glow--right"></view>

		<noir-navbar
			title="聊天回复助手"
			:show-back="true"
			:transparent="true"
			:border="false"
			:scroll-top="scrollTop"
		>
			<template #right>
				<view v-if="messages.length && !streaming" class="ai-nav-btn" @tap="handleClear">
					<text class="ai-nav-btn__txt">清空</text>
				</view>
			</template>
		</noir-navbar>

		<view class="love-layer ai-wrap">
			<!-- 无权限 / 未开放提示 -->
			<view v-if="featureDisabled" class="ai-disabled">
				<text class="ai-disabled__title">聊天回复助手暂未开放</text>
				<text class="ai-disabled__desc">该功能目前处于关闭状态，请稍后再试。</text>
			</view>

			<template v-else>
				<!-- 历史记录加载态 -->
				<view v-if="loadingHistory && !messages.length" class="ai-loading-state">
					<fui-loading type="rotate" size="42" color="var(--noir-gold)"></fui-loading>
					<text class="ai-loading-state__txt">正在整理历史对话…</text>
				</view>

				<!-- 空态：功能介绍 + 快捷示例 -->
				<view v-else-if="!loadingHistory && !messages.length" class="ai-welcome">
					<view class="ai-welcome__head">
						<view class="ai-welcome__hero">
							<view class="ai-welcome__ic">
								<image class="ai-welcome__icon" :src="assistantIcon" mode="aspectFit"></image>
							</view>
							<view class="ai-welcome__copy">
								<text class="ai-welcome__kicker">LOVE NOTE · AI</text>
								<text class="ai-welcome__title">把 TA 的话发来</text>
								<text class="ai-welcome__desc">读懂情绪，帮你找到合适的回应</text>
							</view>
						</view>
						<view class="ai-welcome__summary">
							<text class="ai-welcome__summary-txt">潜台词拆解 · 三种语气 · 一键复制</text>
						</view>
					</view>

					<view class="ai-presets">
						<view class="ai-presets__head">
							<text class="ai-presets__label">试试这些场景</text>
							<text class="ai-presets__hint">点选即可开始</text>
						</view>
						<view
							v-for="sample in samplePrompts"
							:key="sample.text"
							class="ai-preset-card"
							@tap="applySample(sample)"
						>
							<view class="ai-preset-card__body">
								<text class="ai-preset-card__quote">{{ sample.text }}</text>
								<text class="ai-preset-card__meta">{{ sample.stage }} · {{ sample.goal }}</text>
							</view>
							<view class="ai-preset-card__go">
								<fui-icon name="arrowright" :size="22" color="var(--noir-primary)"></fui-icon>
							</view>
						</view>
					</view>
				</view>

				<!-- 对话流 -->
				<view v-else class="ai-stream">
					<view v-for="(msg, mIdx) in messages" :key="msg.id" class="ai-msg" :class="'ai-msg--' + msg.role">
						<!-- 用户粘贴的对方消息 -->
						<view v-if="msg.role === 'user'" class="ai-user-card">
							<view v-if="msg.stage || msg.goal" class="ai-user-card__top">
								<view class="ai-user-card__tags">
									<text v-if="msg.stage" class="ai-mini-tag ai-mini-tag--gold">{{ msg.stage }}</text>
									<text v-if="msg.goal" class="ai-mini-tag">{{ msg.goal }}</text>
								</view>
								<view v-if="!streaming" class="ai-more-btn" @tap="openMessageActions(msg, mIdx)">
									<fui-icon name="more-fill" :size="26" color="var(--noir-text-muted)"></fui-icon>
								</view>
							</view>
							<view v-if="msg.quote" class="ai-user-quote">
								<text class="ai-user-quote__lbl">引用追问</text>
								<text class="ai-user-quote__txt">{{ msg.quote }}</text>
							</view>
							<view class="ai-user-card__body">
								<text class="ai-user-card__txt" selectable>{{ msg.content }}</text>
								<view
									v-if="!streaming && !(msg.stage || msg.goal)"
									class="ai-more-btn ai-more-btn--inline"
									@tap="openMessageActions(msg, mIdx)"
								>
									<fui-icon name="more-fill" :size="26" color="var(--noir-text-muted)"></fui-icon>
								</view>
							</view>
							<text v-if="msg.background" class="ai-user-card__bg">背景：{{ msg.background }}</text>
						</view>

						<!-- 助手结构化流式卡片 -->
						<view v-else class="ai-reply-card">
							<!-- 卡片顶部栏：参谋徽标 + 情绪/状态 + 更多操作 -->
							<view class="ai-card-bar">
								<view class="ai-card-bar__l">
									<view class="ai-agent-badge">
										<image class="ai-agent-badge__img" :src="assistantIcon" mode="aspectFit"></image>
									</view>
									<text v-if="msg.parsed && msg.parsed.mood" class="ai-mood-badge">{{ msg.parsed.mood }}</text>
									<text v-else-if="msg.parsed && msg.parsed.refused" class="ai-refuse__badge">仅限恋爱聊天场景</text>
									<view v-else-if="msg.streaming" class="ai-live-status">
										<view class="ai-live-dot-pulse"></view>
										<text class="ai-live-dot">思考与生成中…</text>
									</view>
									<text v-else class="ai-card-bar__title">回复建议</text>
								</view>
								<view v-if="!msg.streaming && !streaming" class="ai-more-btn" @tap="openMessageActions(msg, mIdx)">
									<fui-icon name="more-fill" :size="28" color="var(--noir-text-muted)"></fui-icon>
								</view>
							</view>

							<!-- 思考过程（提问后立即显示；完成后有深度思考内容时可折叠展开） -->
							<view v-if="msg.streaming || msg.reasoning" class="ai-think-box">
								<view class="ai-think-head" @tap="toggleThinking(msg)">
									<view class="ai-think-head__l">
										<view class="ai-think-dot" :class="{ 'ai-think-dot--live': msg.streaming }"></view>
										<text class="ai-think-head__txt">
											{{ msg.streaming ? '正在思考中…' : '已深度思考' }}
										</text>
									</view>
									<fui-icon
										:name="msg.thinkingOpen ? 'up' : 'arrowdown'"
										:size="22"
										color="var(--noir-text-muted)"
									></fui-icon>
								</view>
								<view v-if="msg.thinkingOpen" class="ai-think-body">
									<text v-if="msg.reasoning" class="ai-think-body__txt" selectable>{{ msg.reasoning }}</text>
									<view v-else class="ai-think-steps">
										<text
											v-for="(stepTxt, sIdx) in getThinkingSteps(msg)"
											:key="sIdx"
											class="ai-think-step"
										>{{ stepTxt }}</text>
									</view>
								</view>
							</view>

							<!-- 越界拒绝态 -->
							<view v-if="msg.parsed && msg.parsed.refused" class="ai-refuse">
								<text class="ai-refuse__txt">{{ msg.parsed.refuseText }}</text>
							</view>

							<!-- 错误态 -->
							<view v-else-if="msg.errorText" class="ai-err">
								<text class="ai-err__txt">{{ msg.errorText }}</text>
							</view>

							<!-- 正常结构化内容（支持流式逐步显现） -->
							<template v-else>
								<view v-if="msg.parsed && msg.parsed.insight" class="ai-sec">
									<view class="ai-sec__head">
										<view class="ai-sec__dot"></view>
										<text class="ai-sec__lbl">语义与潜台词</text>
									</view>
									<text class="ai-sec__txt" selectable>{{ msg.parsed.insight }}</text>
								</view>

								<view v-if="msg.parsed && msg.parsed.replies && msg.parsed.replies.length" class="ai-sec">
									<view class="ai-sec__head">
										<view class="ai-sec__dot ai-sec__dot--coral"></view>
										<text class="ai-sec__lbl">推荐回复</text>
										<text class="ai-sec__sub">点击右侧复制</text>
									</view>
									<view class="ai-reply-list">
										<view
											v-for="(rep, rIdx) in msg.parsed.replies"
											:key="rIdx"
											class="ai-reply-opt"
											:class="'ai-reply-opt--' + (rIdx % 3)"
										>
											<view class="ai-reply-opt__head">
												<view class="ai-reply-opt__style-pill">
													<text class="ai-reply-opt__style">{{ rep.style }}</text>
												</view>
												<view
													class="ai-copy-btn"
													:class="{ 'ai-copy-btn--done': copiedKey === msg.id + '_' + rIdx }"
													@tap="copyReply(rep.text, msg.id + '_' + rIdx)"
												>
													<fui-icon
														v-if="copiedKey === msg.id + '_' + rIdx"
														name="check"
														:size="22"
														color="var(--noir-green)"
													></fui-icon>
													<view v-else class="ai-ic-copy">
														<view class="ai-ic-copy__back"></view>
														<view class="ai-ic-copy__front"></view>
													</view>
													<text
														class="ai-copy-btn__txt"
														:class="{ 'ai-copy-btn__txt--done': copiedKey === msg.id + '_' + rIdx }"
													>{{ copiedKey === msg.id + '_' + rIdx ? '已复制' : '复制' }}</text>
												</view>
											</view>
											<text class="ai-reply-opt__txt" selectable>{{ rep.text }}</text>
										</view>
									</view>
								</view>

								<view v-if="msg.parsed && msg.parsed.tip" class="ai-tip-box">
									<text class="ai-tip-box__lbl">避坑提醒</text>
									<text class="ai-tip-box__txt">{{ msg.parsed.tip }}</text>
								</view>

								<view
									v-if="!msg.streaming && !(msg.parsed && (msg.parsed.mood || msg.parsed.insight || (msg.parsed.replies && msg.parsed.replies.length) || msg.parsed.tip))"
									class="ai-err"
								>
									<text class="ai-err__txt">暂未获取到有效回复，请重新发送试试</text>
								</view>
							</template>

							<!-- 底部图标操作栏：左（复制/喜欢/不喜欢/追问） · 右（重新生成） -->
							<view v-if="!msg.streaming" class="ai-card-foot">
								<view class="ai-card-foot__l">
									<view
										class="ai-act-ic"
										:class="{ 'ai-act-ic--done': copiedKey === msg.id + '_all' }"
										@tap="copyFullReply(msg)"
									>
										<fui-icon
											v-if="copiedKey === msg.id + '_all'"
											name="check"
											:size="28"
											color="var(--noir-green)"
										></fui-icon>
										<view v-else class="ai-ic-copy">
											<view class="ai-ic-copy__back"></view>
											<view class="ai-ic-copy__front"></view>
										</view>
									</view>

									<view
										class="ai-act-ic"
										:class="{ 'ai-act-ic--on': msg.feedback === 'like' }"
										@tap="toggleFeedback(msg, 'like')"
									>
										<fui-icon
											:name="msg.feedback === 'like' ? 'fabulous-fill' : 'fabulous'"
											:size="30"
											:color="msg.feedback === 'like' ? 'var(--noir-coral)' : 'var(--noir-gold)'"
										></fui-icon>
									</view>

									<view
										class="ai-act-ic"
										:class="{ 'ai-act-ic--on': msg.feedback === 'dislike' }"
										@tap="toggleFeedback(msg, 'dislike')"
									>
										<fui-icon
											:name="msg.feedback === 'dislike' ? 'stepon-fill' : 'stepon'"
											:size="30"
											:color="msg.feedback === 'dislike' ? 'var(--noir-coral)' : 'var(--noir-gold)'"
										></fui-icon>
									</view>

									<view
										class="ai-act-ic"
										:class="{ 'ai-act-ic--disabled': streaming }"
										@tap="startFollowUp(mIdx)"
									>
										<fui-icon name="share" :size="28" color="var(--noir-gold)"></fui-icon>
									</view>
								</view>

								<view
									class="ai-regen-btn"
									:class="{ 'ai-regen-btn--disabled': streaming }"
									@tap="regenerateReply(mIdx)"
								>
									<fui-icon name="refresh" :size="24" color="var(--noir-gold)"></fui-icon>
									<text class="ai-regen-btn__txt">换一批</text>
								</view>
							</view>
						</view>

						<!-- 回复下方 3 条推荐后续问题（点击自动发送） -->
						<view
							v-if="msg.role === 'assistant' && !msg.streaming && !msg.errorText && !(msg.parsed && msg.parsed.refused) && msg.followups && msg.followups.length"
							class="ai-followups"
						>
							<text class="ai-followups__lbl">你可能还想问</text>
							<view
								v-for="(qText, qIdx) in msg.followups"
								:key="qIdx"
								class="ai-followup-chip"
								@tap="sendFollowUpQuestion(qText, mIdx)"
							>
								<text class="ai-followup-chip__txt">{{ qText }}</text>
								<fui-icon name="arrowright" :size="22" color="var(--noir-gold)"></fui-icon>
							</view>
						</view>
					</view>
				</view>

				<view class="ai-bottom-spacer"></view>
			</template>
		</view>

		<!-- 向上滚动一定距离后显示的返回底部浮钮 -->
		<view
			v-if="showScrollBottom && !featureDisabled && !selectorOpen && messages.length"
			class="ai-scroll-bottom"
			@tap="scrollToBottom"
		>
			<fui-icon name="arrowdown" :size="30" color="var(--noir-gold)"></fui-icon>
		</view>

		<!-- 底部输入区 -->
		<view v-if="!featureDisabled" class="ai-dock">
			<!-- 向上展开的分类选择面板（不同种类分行显示，可不选） -->
			<view v-if="selectorOpen" class="ai-selector-panel">
				<view class="ai-selector-panel__head">
					<text class="ai-selector-panel__title">场景偏好（可选，再次点击取消）</text>
					<text
						v-if="selectedStage || selectedGoal"
						class="ai-selector-panel__reset"
						@tap="resetSelection"
					>清空选择</text>
				</view>

				<view class="ai-selector-group">
					<text class="ai-selector-group__lbl">关系阶段</text>
					<view class="ai-selector-group__pills">
						<view
							v-for="st in stages"
							:key="'st-' + st"
							class="ai-pill"
							:class="{ 'ai-pill--on': selectedStage === st }"
							@tap="toggleStage(st)"
						>
							<text class="ai-pill__txt">{{ st }}</text>
						</view>
					</view>
				</view>

				<view class="ai-selector-group">
					<text class="ai-selector-group__lbl">希望效果</text>
					<view class="ai-selector-group__pills">
						<view
							v-for="gl in goals"
							:key="'gl-' + gl"
							class="ai-pill"
							:class="{ 'ai-pill--coral': selectedGoal === gl }"
							@tap="toggleGoal(gl)"
						>
							<text class="ai-pill__txt">{{ gl }}</text>
						</view>
					</view>
				</view>
			</view>

			<view v-if="quotedContext" class="ai-quote-bar">
				<view class="ai-quote-bar__body">
					<text class="ai-quote-bar__lbl">追问引用</text>
					<text class="ai-quote-bar__txt">{{ quotedContext.text }}</text>
				</view>
				<view class="ai-quote-bar__close" @tap="clearQuote">
					<fui-icon name="close" :size="24" color="var(--noir-text-muted)"></fui-icon>
				</view>
			</view>

			<view v-if="showBgInput" class="ai-bg-row">
				<input
					v-model="backgroundText"
					class="ai-bg-input"
					placeholder="可选：一句话补充背景（如：昨晚忙忘回消息了）"
					placeholder-class="ai-placeholder"
					maxlength="120"
					confirm-type="done"
				/>
			</view>

			<!-- 紧凑工具胶囊行：场景偏好 + 背景补充 + 激励广告 -->
			<view class="ai-toolbar">
				<view class="ai-toolbar__l">
					<view
						class="ai-tool-chip ai-tool-chip--scene"
						:class="{ 'ai-tool-chip--active': Boolean(selectedStage || selectedGoal) || selectorOpen }"
						@tap="selectorOpen = !selectorOpen"
					>
						<text class="ai-tool-chip__txt">{{ selectorChipText }}</text>
						<fui-icon
							:name="selectorOpen ? 'arrowdown' : 'up'"
							:size="20"
							:color="(selectedStage || selectedGoal) || selectorOpen ? 'var(--noir-gold)' : 'var(--noir-text-sub)'"
						></fui-icon>
					</view>

					<view
						class="ai-tool-chip"
						:class="{ 'ai-tool-chip--active': showBgInput || Boolean(backgroundText) }"
						@tap="showBgInput = !showBgInput"
					>
						<text class="ai-tool-chip__txt">{{ showBgInput ? '收起背景' : '＋ 背景' }}</text>
					</view>
				</view>

				<view class="ai-toolbar__r">
					<view
						v-if="showAdRewardEntry"
						class="ai-ad-btn"
						:class="{ 'ai-ad-btn--disabled': adWatching }"
						@tap="watchAdForQuota"
					>
						<text class="ai-ad-btn__txt">{{ adRewardBtnText }}</text>
					</view>
				</view>
			</view>

			<!-- 一体化圆润输入盒 -->
			<view class="ai-composer" :class="{ 'ai-composer--busy': streaming }">
				<textarea
					v-model="inputText"
					class="ai-textarea"
					:placeholder="quotedContext ? '输入你的追问或对方回复…' : '粘贴 TA 发来的话，帮你读懂潜台词…'"
					placeholder-class="ai-placeholder"
					maxlength="500"
					:auto-height="true"
					:fixed="true"
					:cursor-spacing="20"
				/>
				<view
					class="ai-send-btn"
					:class="{ 'ai-send-btn--disabled': !canSend }"
					@tap="handleSend"
				>
					<text class="ai-send-btn__txt">{{ streaming ? '生成中' : '分析' }}</text>
				</view>
			</view>

			<text class="ai-dock-note">{{ quotaFootnote }}</text>
		</view>
	</view>
</template>

<script>
	import { requirePageLogin } from '@/common/auth-entry.js'
	import { getThemeCoral } from '@/common/theme.js'
	import { parseAgentReply } from '@/common/utils/ai-reply-parser.js'
	import {
		streamAssistantChat,
		getAssistantHistory,
		setAssistantFeedback,
		deleteAssistantMessages,
		claimAssistantAdReward,
		clearAssistantHistory
	} from '@/common/api/assistant.js'

	// 个人主体微信小程序使用微信原生激励视频（不依赖 adcore 插件）
	// 若在开发者工具中无法预览广告，请切换开发者工具中的基础库版本
	const REWARDED_AD_UNIT_ID = 'adunit-d6f3a77ba9e54835'
	let videoAd = null

	const STAGES = ['暧昧期', '热恋期', '稳定期', '吵架冷战']
	const GOALS = ['哄开心', '幽默化解', '拉近距离', '真诚沟通']
	const THINKING_STAGE_LABELS = [
		'1. 正在理解对方这句话的语境与情绪…',
		'2. 正在拆解潜台词与真实诉求…',
		'3. 正在构思温柔、幽默、真诚 3 种回复…'
	]

	const FOLLOWUP_POOL = [
		'如果 TA 还是有点冷淡，下一句怎么接？',
		'帮我换 3 条更撒娇俏皮一点的回复',
		'如果 TA 回“没事算了”，我该怎么顺势哄好？',
		'想顺便约 TA 见面缓和气氛，怎么自然开口？',
		'能不能把语气改得更克制成熟一点？',
		'如果 TA 继续追问我为什么才回，怎么解释不敷衍？',
		'我想顺势夸夸 TA 拉近距离，该怎么说不油腻？',
		'如果对方发了个省略号或冷漠表情，怎么破冰？',
		'帮我改成更简短、像随手发微信的一句话',
		'怎么回复才能既给足安全感又不显得卑微？',
		'如果 TA 开始转移话题，我还要不要继续提这件事？',
		'想用一点小幽默逗笑 TA，但怕踩雷，怎么把握尺度？'
	]

	function pickFollowups(parsedFollowups) {
		const list = []
		const seen = new Set()
		if (Array.isArray(parsedFollowups)) {
			for (const item of parsedFollowups) {
				const text = String(item || '').trim()
				if (text && !seen.has(text) && list.length < 3) {
					seen.add(text)
					list.push(text)
				}
			}
		}
		if (list.length < 3) {
			const pool = FOLLOWUP_POOL.slice()
			for (let i = pool.length - 1; i > 0; i -= 1) {
				const j = Math.floor(Math.random() * (i + 1))
				const tmp = pool[i]
				pool[i] = pool[j]
				pool[j] = tmp
			}
			for (const item of pool) {
				if (!seen.has(item) && list.length < 3) {
					seen.add(item)
					list.push(item)
				}
			}
		}
		return list
	}

	const SAMPLE_PROMPTS = [
		{ text: '随便你吧，我先睡了', stage: '吵架冷战', goal: '哄开心' },
		{ text: '你今天怎么一整天都不找我说话呀', stage: '热恋期', goal: '哄开心' },
		{ text: '刚看到一个超好看的包，不过有点贵算了', stage: '稳定期', goal: '幽默化解' },
		{ text: '我觉得你最近好像没以前那么在意我了', stage: '稳定期', goal: '真诚沟通' }
	]

	export default {
		data() {
			return {
				scrollTop: 0,
				windowHeight: 667,
				showScrollBottom: false,
				lastScrollCheckAt: 0,
				stages: STAGES,
				goals: GOALS,
				samplePrompts: SAMPLE_PROMPTS,
				selectedStage: '',
				selectedGoal: '',
				selectorOpen: false,
				inputText: '',
				backgroundText: '',
				showBgInput: false,
				loadingHistory: false,
				streaming: false,
				featureDisabled: false,
				copiedKey: '',
				copyTimer: null,
				thinkingTimer: null,
				quotedContext: null,
				adWatching: false,
				messages: [],
				quota: {
					used: 0,
					baseLimit: 10,
					bonus: 0,
					limit: 10,
					remaining: 10,
					unlimited: false,
					adRewardEnabled: false,
					adRewardBonus: 10,
					adClaimsUsed: 0,
					adClaimsMax: 5
				}
			}
		},
		computed: {
			assistantIcon() {
				return `/pages/assistant/static/ai-companion/${this.themeKey}.png`
			},
			canSend() {
				return !this.streaming && String(this.inputText || '').trim().length >= 2
			},
			selectorSummaryText() {
				const picked = []
				if (this.selectedStage) picked.push(this.selectedStage)
				if (this.selectedGoal) picked.push(this.selectedGoal)
				if (picked.length) {
					return `已选场景：${picked.join(' · ')}`
				}
				return '关系阶段 / 希望效果（可选，默认智能识别）'
			},
			selectorChipText() {
				const picked = []
				if (this.selectedStage) picked.push(this.selectedStage)
				if (this.selectedGoal) picked.push(this.selectedGoal)
				return picked.length ? picked.join(' · ') : '场景偏好'
			},
			showAdRewardEntry() {
				if (this.featureDisabled || !this.quota.adRewardEnabled) {
					return false
				}
				if (this.quota.unlimited) {
					return true
				}
				return Number(this.quota.adClaimsUsed || 0) < Number(this.quota.adClaimsMax || 5)
			},
			adRewardBtnText() {
				if (this.adWatching) {
					return '加载中…'
				}
				return `看广告 +${Number(this.quota.adRewardBonus || 10)}次`
			},
			quotaFootnote() {
				if (this.quota.unlimited) {
					return 'AI 生成仅供参考 · 管理员模式'
				}
				return `AI 生成仅供参考 · 剩余 ${this.quota.remaining}/${this.quota.limit} 次`
			}
		},
		onLoad() {
			if (!requirePageLogin()) return
			try {
				const sys = uni.getSystemInfoSync()
				if (sys && sys.windowHeight) {
					this.windowHeight = Number(sys.windowHeight)
				}
			} catch (e) {}
			this.initRewardedVideoAd()
			this.loadHistory()
		},
		onUnload() {
			this.stopThinkingTimer()
			this.cleanupRewardedVideoAd()
			if (this.copyTimer) {
				clearTimeout(this.copyTimer)
				this.copyTimer = null
			}
		},
		onPageScroll(e) {
			const next = Math.max(0, Number((e && e.scrollTop) || 0))
			if (next !== this.scrollTop) {
				this.scrollTop = next
			}
			this.updateScrollBottomState(next)
		},
		methods: {
			initRewardedVideoAd() {
				// #ifdef MP-WEIXIN
				if (typeof wx === 'undefined' || !wx.createRewardedVideoAd) {
					return
				}
				this.cleanupRewardedVideoAd()
				videoAd = wx.createRewardedVideoAd({
					adUnitId: REWARDED_AD_UNIT_ID
				})
				this._onAdLoad = () => {}
				this._onAdError = (err) => {
					console.error('激励视频广告加载失败', err)
					this.adWatching = false
				}
				this._onAdClose = (res) => {
					this.adWatching = false
					if ((res && res.isEnded) || res === undefined) {
						this.grantAdReward()
					} else {
						uni.showToast({
							title: `完整观看视频后才能获得 +${this.quota.adRewardBonus || 10} 次哦`,
							icon: 'none'
						})
					}
				}
				videoAd.onLoad(this._onAdLoad)
				videoAd.onError(this._onAdError)
				videoAd.onClose(this._onAdClose)
				// #endif
			},
			cleanupRewardedVideoAd() {
				if (!videoAd) return
				try {
					if (this._onAdLoad && videoAd.offLoad) videoAd.offLoad(this._onAdLoad)
					if (this._onAdError && videoAd.offError) videoAd.offError(this._onAdError)
					if (this._onAdClose && videoAd.offClose) videoAd.offClose(this._onAdClose)
				} catch (e) {}
				this._onAdLoad = null
				this._onAdError = null
				this._onAdClose = null
			},
			watchAdForQuota() {
				if (this.adWatching || !this.showAdRewardEntry) return
				// #ifdef MP-WEIXIN
				if (!videoAd) {
					this.initRewardedVideoAd()
				}
				if (!videoAd) {
					uni.showToast({ title: '当前微信版本暂不支持激励视频广告', icon: 'none' })
					return
				}
				this.adWatching = true
				videoAd.show().catch(() => {
					// 失败重试
					videoAd.load()
						.then(() => videoAd.show())
						.catch((err) => {
							console.error('激励视频 广告显示失败', err)
							this.adWatching = false
							uni.showToast({ title: '广告暂时加载失败，请稍后再试', icon: 'none' })
						})
				})
				// #endif
				// #ifndef MP-WEIXIN
				uni.showToast({ title: '请在微信小程序中观看激励视频广告', icon: 'none' })
				// #endif
			},
			async grantAdReward() {
				try {
					const res = await claimAssistantAdReward()
					if (res && res.errCode === 0 && res.data) {
						if (res.data.quota) {
							this.quota = Object.assign({}, this.quota, res.data.quota)
						}
						uni.showToast({
							title: `已获得 +${res.data.added || 10} 次对话次数`,
							icon: 'none'
						})
						return
					}
					uni.showToast({
						title: (res && res.errMsg) || '领取次数失败，请稍后重试',
						icon: 'none'
					})
				} catch (error) {
					uni.showToast({
						title: (error && error.errMsg) || '领取次数失败，请稍后重试',
						icon: 'none'
					})
				}
			},
			promptAdRewardOnQuotaExceeded() {
				if (!this.showAdRewardEntry) return
				const bonus = Number(this.quota.adRewardBonus || 10)
				uni.showModal({
					title: '今日次数已用完',
					content: `观看一段激励视频广告，立即增加 ${bonus} 次今日对话次数，是否观看？`,
					confirmText: '去观看',
					confirmColor: getThemeCoral(),
					success: (res) => {
						if (res.confirm) {
							this.watchAdForQuota()
						}
					}
				})
			},
			updateScrollBottomState(scrollTop) {
				if (!this.messages.length) {
					this.showScrollBottom = false
					return
				}
				const now = Date.now()
				if (now - this.lastScrollCheckAt < 80) return
				this.lastScrollCheckAt = now
				const query = uni.createSelectorQuery().in(this)
				query.select('.ai-page').boundingClientRect((rect) => {
					if (!rect || !rect.height) return
					const distFromBottom = rect.height - this.windowHeight - scrollTop
					this.showScrollBottom = distFromBottom > 180
				}).exec()
			},
			scrollToBottom() {
				this.showScrollBottom = false
				this.$nextTick(() => {
					uni.pageScrollTo({
						scrollTop: 99999,
						duration: 180
					})
				})
			},
			stopThinkingTimer() {
				if (this.thinkingTimer) {
					clearInterval(this.thinkingTimer)
					this.thinkingTimer = null
				}
			},
			toggleThinking(msg) {
				if (!msg) return
				msg.thinkingOpen = !msg.thinkingOpen
			},
			getThinkingSteps(msg) {
				const count = Math.max(1, Math.min(THINKING_STAGE_LABELS.length, Number((msg && msg.thinkingStep) || 1)))
				return THINKING_STAGE_LABELS.slice(0, count)
			},
			async loadHistory() {
				this.loadingHistory = true
				try {
					const res = await getAssistantHistory(20)
					if (res && res.errCode === 'love-note-feature-disabled') {
						this.featureDisabled = true
						return
					}
					if (res && res.errCode === 0 && res.data) {
						const list = Array.isArray(res.data.list) ? res.data.list : []
						this.messages = list.map((item) => Object.assign({}, item, {
							reasoning: item.reasoning || '',
							feedback: item.feedback || '',
							quote: item.quote || '',
							thinkingOpen: false,
							thinkingStep: THINKING_STAGE_LABELS.length,
							followups: item.role === 'assistant' && !(item.parsed && item.parsed.refused)
								? pickFollowups(item.parsed && item.parsed.followups)
								: []
						}))
						if (res.data.quota) {
							this.quota = Object.assign({}, this.quota, res.data.quota)
						}
						if (this.messages.length) {
							this.scrollToBottom()
						}
					}
				} catch (error) {
					if (error && error.errCode === 'love-note-feature-disabled') {
						this.featureDisabled = true
					}
				} finally {
					this.loadingHistory = false
				}
			},
			toggleStage(st) {
				this.selectedStage = this.selectedStage === st ? '' : st
			},
			toggleGoal(gl) {
				this.selectedGoal = this.selectedGoal === gl ? '' : gl
			},
			resetSelection() {
				this.selectedStage = ''
				this.selectedGoal = ''
			},
			applySample(sample) {
				if (!sample || this.streaming) return
				this.selectedStage = sample.stage || ''
				this.selectedGoal = sample.goal || ''
				this.selectorOpen = false
				this.quotedContext = null
				this.inputText = sample.text || ''
				this.handleSend()
			},
			copyReply(text, key) {
				const value = String(text || '').trim()
				if (!value) return
				uni.setClipboardData({
					data: value,
					success: () => {
						this.copiedKey = key || ''
						if (this.copyTimer) clearTimeout(this.copyTimer)
						this.copyTimer = setTimeout(() => {
							this.copiedKey = ''
							this.copyTimer = null
						}, 2000)
						uni.showToast({ title: '已复制回复', icon: 'none' })
					}
				})
			},
			copyFullReply(msg) {
				if (!msg) return
				const p = msg.parsed || {}
				const parts = []
				if (p.mood) parts.push(`【情绪判断】${p.mood}`)
				if (p.insight) parts.push(`【潜台词解读】${p.insight}`)
				if (Array.isArray(p.replies) && p.replies.length) {
					p.replies.forEach((rep) => {
						if (rep && rep.text) parts.push(`【${rep.style || '回复'}】${rep.text}`)
					})
				}
				if (p.tip) parts.push(`【避坑提醒】${p.tip}`)
				const fullText = parts.length ? parts.join('\n') : String(msg.content || '').trim()
				this.copyReply(fullText, `${msg.id}_all`)
			},
			async toggleFeedback(msg, type) {
				if (!msg) return
				const next = msg.feedback === type ? '' : type
				msg.feedback = next
				try {
					await setAssistantFeedback(msg.id, next)
				} catch (e) {}
				if (next === 'like') {
					uni.showToast({ title: '感谢你的喜欢', icon: 'none' })
				} else if (next === 'dislike') {
					uni.showToast({ title: '已记录反馈，可点击右侧重新生成', icon: 'none' })
				}
			},
			getTurnRange(idx) {
				const cur = this.messages[idx]
				if (!cur) return { start: idx, count: 0, userMsg: null, aiMsg: null }
				if (cur.role === 'assistant') {
					const prev = idx > 0 ? this.messages[idx - 1] : null
					if (prev && prev.role === 'user') {
						return { start: idx - 1, count: 2, userMsg: prev, aiMsg: cur }
					}
					return { start: idx, count: 1, userMsg: null, aiMsg: cur }
				}
				const next = idx + 1 < this.messages.length ? this.messages[idx + 1] : null
				if (next && next.role === 'assistant') {
					return { start: idx, count: 2, userMsg: cur, aiMsg: next }
				}
				return { start: idx, count: 1, userMsg: cur, aiMsg: null }
			},
			openMessageActions(msg, idx) {
				if (this.streaming || !msg) return
				uni.showActionSheet({
					itemList: ['追问', '删除'],
					success: (res) => {
						if (res.tapIndex === 0) {
							this.startFollowUp(idx)
						} else if (res.tapIndex === 1) {
							this.confirmDeleteTurn(idx)
						}
					}
				})
			},
			buildQuoteFromTurn(idx) {
				const turn = this.getTurnRange(idx)
				const parts = []
				if (turn.userMsg && turn.userMsg.content) {
					parts.push(`对方说：${turn.userMsg.content.slice(0, 60)}`)
				}
				if (turn.aiMsg && turn.aiMsg.parsed) {
					if (turn.aiMsg.parsed.mood) {
						parts.push(`情绪：${turn.aiMsg.parsed.mood}`)
					}
					if (turn.aiMsg.parsed.insight) {
						parts.push(`解读：${turn.aiMsg.parsed.insight.slice(0, 80)}`)
					}
				}
				return {
					turn,
					quoteText: parts.join(' ｜ ').slice(0, 220)
				}
			},
			startFollowUp(idx) {
				const { turn, quoteText } = this.buildQuoteFromTurn(idx)
				if (!quoteText) return
				if (turn.userMsg && turn.userMsg.stage && this.stages.includes(turn.userMsg.stage)) {
					this.selectedStage = turn.userMsg.stage
				}
				if (turn.userMsg && turn.userMsg.goal && this.goals.includes(turn.userMsg.goal)) {
					this.selectedGoal = turn.userMsg.goal
				}
				this.quotedContext = { text: quoteText }
			},
			sendFollowUpQuestion(questionText, idx) {
				if (this.streaming) return
				const q = String(questionText || '').trim()
				if (!q) return
				const { turn, quoteText } = this.buildQuoteFromTurn(idx)
				if (turn.userMsg && turn.userMsg.stage && this.stages.includes(turn.userMsg.stage)) {
					this.selectedStage = turn.userMsg.stage
				}
				if (turn.userMsg && turn.userMsg.goal && this.goals.includes(turn.userMsg.goal)) {
					this.selectedGoal = turn.userMsg.goal
				}
				this.quotedContext = quoteText ? { text: quoteText } : null
				this.inputText = q
				this.handleSend()
			},
			clearQuote() {
				this.quotedContext = null
			},
			async regenerateReply(idx) {
				if (this.streaming) return
				const turn = this.getTurnRange(idx)
				if (!turn.aiMsg || !turn.userMsg) {
					uni.showToast({ title: '缺少原提问内容，请重新输入', icon: 'none' })
					return
				}
				const targetMsg = turn.aiMsg
				const oldAssistantId = targetMsg.id || ''
				targetMsg.content = ''
				targetMsg.reasoning = ''
				targetMsg.feedback = ''
				targetMsg.thinkingOpen = true
				targetMsg.thinkingStep = 1
				targetMsg.parsed = parseAgentReply('')
				targetMsg.followups = []
				targetMsg.streaming = true
				targetMsg.errorText = ''
				this.streaming = true

				this.startThinkingProgress(targetMsg)

				await streamAssistantChat(
					{
						message: turn.userMsg.content,
						stage: turn.userMsg.stage || this.selectedStage,
						goal: turn.userMsg.goal || this.selectedGoal,
						background: turn.userMsg.background || '',
						quote: turn.userMsg.quote || '',
						regenerate: true,
						replaceAssistantId: oldAssistantId
					},
					{
						onReasoning: (rDelta) => {
							targetMsg.reasoning += rDelta
							targetMsg.thinkingOpen = true
						},
						onDelta: (delta) => {
							targetMsg.content += delta
							targetMsg.parsed = parseAgentReply(targetMsg.content)
						},
						onDone: (data = {}) => {
							this.stopThinkingTimer()
							targetMsg.streaming = false
							if (data.assistantMsgId) {
								targetMsg.id = data.assistantMsgId
							}
							if (data.reasoning && !targetMsg.reasoning) {
								targetMsg.reasoning = data.reasoning
							}
							targetMsg.thinkingOpen = false
							if (data.content) {
								targetMsg.content = data.content
							}
							targetMsg.parsed = data.parsed || parseAgentReply(targetMsg.content)
							targetMsg.followups = targetMsg.parsed && targetMsg.parsed.refused
								? []
								: pickFollowups(targetMsg.parsed && targetMsg.parsed.followups)
							if (data.quota) {
								this.quota = Object.assign({}, this.quota, data.quota)
							}
							this.streaming = false
						},
						onError: (err = {}) => {
							this.stopThinkingTimer()
							targetMsg.streaming = false
							targetMsg.thinkingOpen = false
							if (err.errCode === 'love-note-feature-disabled') {
								this.featureDisabled = true
							}
							targetMsg.errorText = err.errMsg || '重新生成失败，请稍后重试'
							this.streaming = false
						}
					}
				)
			},
			startThinkingProgress(targetMsg) {
				this.stopThinkingTimer()
				this.thinkingTimer = setInterval(() => {
					if (!targetMsg.streaming || targetMsg.reasoning) {
						this.stopThinkingTimer()
						return
					}
					if (targetMsg.thinkingStep < THINKING_STAGE_LABELS.length) {
						targetMsg.thinkingStep += 1
						this.scrollToBottom()
					}
				}, 1800)
			},
			confirmDeleteTurn(idx) {
				const turn = this.getTurnRange(idx)
				if (!turn.count) return
				uni.showModal({
					title: '删除对话',
					content: '确定删除这段对话记录吗？',
					confirmColor: getThemeCoral(),
					success: async (res) => {
						if (!res.confirm) return
						const removed = this.messages.splice(turn.start, turn.count)
						const ids = removed.map((m) => m && m.id).filter(Boolean)
						try {
							await deleteAssistantMessages(ids)
							uni.showToast({ title: '已删除', icon: 'none' })
						} catch (error) {
							uni.showToast({ title: '删除失败', icon: 'none' })
						}
					}
				})
			},
			handleClear() {
				if (this.streaming) return
				uni.showModal({
					title: '清空记录',
					content: '确定清空当前所有聊天分析记录吗？',
					confirmColor: getThemeCoral(),
					success: async (res) => {
						if (!res.confirm) return
						try {
							await clearAssistantHistory()
							this.messages = []
							this.quotedContext = null
							uni.showToast({ title: '已清空', icon: 'none' })
						} catch (error) {
							uni.showToast({ title: '清空失败', icon: 'none' })
						}
					}
				})
			},
			async handleSend() {
				if (!this.canSend) return
				const message = String(this.inputText || '').trim()
				const background = String(this.backgroundText || '').trim()
				const quote = this.quotedContext ? String(this.quotedContext.text || '').trim() : ''
				const stage = this.selectedStage
				const goal = this.selectedGoal

				const now = Date.now()
				const userMsg = {
					id: `u_${now}`,
					role: 'user',
					content: message,
					stage,
					goal,
					background,
					quote
				}
				const aiMsg = {
					id: `a_${now}`,
					role: 'assistant',
					content: '',
					reasoning: '',
					feedback: '',
					thinkingOpen: true,
					thinkingStep: 1,
					parsed: parseAgentReply(''),
					followups: [],
					streaming: true,
					errorText: ''
				}

				this.messages.push(userMsg, aiMsg)
				const targetUserMsg = this.messages[this.messages.length - 2]
				const targetMsg = this.messages[this.messages.length - 1]
				this.inputText = ''
				this.backgroundText = ''
				this.showBgInput = false
				this.selectorOpen = false
				this.quotedContext = null
				this.streaming = true
				this.scrollToBottom()

				// 提问后立即逐步推进思考过程提示（若模型实时流式输出 reasoning 则自动切为模型思考原文）
				this.startThinkingProgress(targetMsg)

				await streamAssistantChat(
					{ message, stage, goal, background, quote },
					{
						onReasoning: (rDelta) => {
							targetMsg.reasoning += rDelta
							targetMsg.thinkingOpen = true
							this.scrollToBottom()
						},
						onDelta: (delta) => {
							targetMsg.content += delta
							targetMsg.parsed = parseAgentReply(targetMsg.content)
							this.scrollToBottom()
						},
						onDone: (data = {}) => {
							this.stopThinkingTimer()
							targetMsg.streaming = false
							if (data.userMsgId) {
								targetUserMsg.id = data.userMsgId
							}
							if (data.assistantMsgId) {
								targetMsg.id = data.assistantMsgId
							}
							if (data.reasoning && !targetMsg.reasoning) {
								targetMsg.reasoning = data.reasoning
							}
							// 完成后默认收起思考过程，点击可再次展开
							targetMsg.thinkingOpen = false
							if (data.content) {
								targetMsg.content = data.content
							}
							targetMsg.parsed = data.parsed || parseAgentReply(targetMsg.content)
							targetMsg.followups = targetMsg.parsed && targetMsg.parsed.refused
								? []
								: pickFollowups(targetMsg.parsed && targetMsg.parsed.followups)
							if (data.quota) {
								this.quota = Object.assign({}, this.quota, data.quota)
							}
							this.streaming = false
							this.scrollToBottom()
						},
						onError: (err = {}) => {
							this.stopThinkingTimer()
							targetMsg.streaming = false
							targetMsg.thinkingOpen = false
							if (err.errCode === 'love-note-feature-disabled') {
								this.featureDisabled = true
							}
							targetMsg.errorText = err.errMsg || '生成回复失败，请稍后重试'
							this.streaming = false
							if (err.errCode === 'ai-quota-exceeded') {
								this.promptAdRewardOnQuotaExceeded()
							}
						}
					}
				)
			}
		}
	}
</script>

<style scoped>
	.ai-page {
		padding-bottom: 0;
	}

	.ai-nav-btn {
		height: 50rpx;
		padding: 0 22rpx;
		border-radius: 999rpx;
		border: 1rpx solid var(--noir-border-gold);
		background: var(--noir-glass-2);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-nav-btn:active {
		opacity: 0.78;
		transform: scale(0.97);
	}

	.ai-nav-btn__txt {
		font-size: 22rpx;
		line-height: 1;
		font-weight: 500;
		color: var(--noir-gold);
	}

	.ai-wrap {
		padding-top: 12rpx;
	}

	.ai-loading-state {
		margin-top: 140rpx;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 18rpx;
	}

	.ai-loading-state__txt {
		font-size: 24rpx;
		color: var(--noir-text-muted);
	}

	.ai-disabled {
		margin-top: 120rpx;
		padding: 48rpx 34rpx;
		border-radius: 28rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-sheet-hi);
		box-shadow: 0 10rpx 28rpx rgba(var(--noir-shadow-rgb), 0.07);
		text-align: center;
	}

	.ai-disabled__title {
		display: block;
		font-size: 30rpx;
		font-weight: 600;
		color: var(--noir-text-strong);
	}

	.ai-disabled__desc {
		display: block;
		margin-top: 12rpx;
		font-size: 24rpx;
		line-height: 1.6;
		color: var(--noir-text-sub);
	}

		.ai-welcome {
		padding-top: 8rpx;
	}

	.ai-welcome__head {
		padding: 24rpx;
		border-radius: 26rpx;
		border: 1rpx solid rgba(var(--noir-primary-rgb), 0.16);
		background: linear-gradient(135deg, var(--noir-sheet-hi) 0%, rgba(var(--noir-primary-rgb), 0.08) 100%);
		box-shadow: 0 8rpx 22rpx rgba(var(--noir-shadow-rgb), 0.045);
	}

	.ai-welcome__hero {
		display: flex;
		align-items: center;
		gap: 18rpx;
	}

	.ai-welcome__ic {
		width: 112rpx;
		height: 112rpx;
		border-radius: 28rpx;
		border: 1rpx solid rgba(var(--noir-primary-rgb), 0.16);
		background: rgba(var(--noir-primary-rgb), 0.08);
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		overflow: hidden;
	}

	.ai-welcome__icon {
		display: block;
		width: 104rpx;
		height: 104rpx;
	}

	.ai-welcome__copy {
		flex: 1;
		min-width: 0;
	}

	.ai-welcome__kicker {
		display: block;
		font-family: "SF Mono", "Consolas", monospace;
		font-size: 18rpx;
		letter-spacing: 2rpx;
		color: var(--noir-primary);
	}

	.ai-welcome__title {
		display: block;
		margin-top: 7rpx;
		font-size: 34rpx;
		font-weight: 650;
		line-height: 1.25;
		color: var(--noir-text-strong);
	}

	.ai-welcome__desc {
		display: block;
		margin-top: 6rpx;
		font-size: 21rpx;
		line-height: 1.4;
		color: var(--noir-text-sub);
	}

	.ai-welcome__summary {
		margin-top: 18rpx;
		padding-top: 14rpx;
		border-top: 1rpx solid rgba(var(--noir-primary-rgb), 0.12);
	}

	.ai-welcome__summary-txt {
		font-size: 20rpx;
		line-height: 1.3;
		color: var(--noir-text-muted);
	}

	.ai-presets {
		margin-top: 24rpx;
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.ai-presets__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 4rpx;
		margin-bottom: 2rpx;
	}

	.ai-presets__label {
		font-size: 24rpx;
		font-weight: 600;
		color: var(--noir-text-strong);
	}

	.ai-presets__hint {
		font-size: 19rpx;
		color: var(--noir-text-muted);
	}

	.ai-preset-card {
		min-height: 88rpx;
		padding: 14rpx 18rpx;
		border-radius: 20rpx;
		border: 1rpx solid rgba(var(--noir-text-rgb), 0.075);
		background: var(--noir-sheet-hi);
		display: flex;
		align-items: center;
		gap: 14rpx;
		box-sizing: border-box;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-preset-card:active {
		opacity: 0.82;
		transform: scale(0.99);
	}

	.ai-preset-card__body {
		flex: 1;
		min-width: 0;
	}

	.ai-preset-card__quote {
		display: block;
		font-size: 23rpx;
		font-weight: 500;
		line-height: 1.35;
		color: var(--noir-text-strong);
	}

	.ai-preset-card__meta {
		display: block;
		margin-top: 5rpx;
		font-size: 19rpx;
		line-height: 1.2;
		color: var(--noir-text-muted);
	}

	.ai-preset-card__go {
		width: 42rpx;
		height: 42rpx;
		border-radius: 14rpx;
		background: rgba(var(--noir-primary-rgb), 0.09);
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}
.ai-stream {
		display: flex;
		flex-direction: column;
		gap: 24rpx;
		padding-top: 12rpx;
	}

	.ai-msg--user {
		display: flex;
		justify-content: flex-end;
	}

	.ai-user-card {
		max-width: 86%;
		padding: 20rpx 24rpx;
		border-radius: 26rpx 26rpx 8rpx 26rpx;
		border: 1rpx solid rgba(var(--noir-primary-rgb), 0.16);
		background: rgba(var(--noir-primary-rgb), 0.075);
	}

	.ai-user-card__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
		margin-bottom: 10rpx;
	}

	.ai-user-card__tags {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8rpx;
	}

	.ai-user-card__body {
		display: flex;
		align-items: flex-start;
		gap: 10rpx;
	}

	.ai-user-quote {
		margin-bottom: 12rpx;
		padding: 10rpx 14rpx;
		border-radius: 12rpx;
		border-left: 4rpx solid var(--noir-gold);
		background: var(--noir-sheet-hi);
	}

	.ai-user-quote__lbl {
		display: block;
		font-size: 19rpx;
		font-weight: 600;
		color: var(--noir-gold);
		margin-bottom: 4rpx;
	}

	.ai-user-quote__txt {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		font-size: 21rpx;
		line-height: 1.48;
		color: var(--noir-text-sub);
	}

	.ai-more-btn {
		width: 46rpx;
		height: 46rpx;
		border-radius: 50%;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: background 0.16s ease;
	}

	.ai-more-btn--inline {
		margin-top: -2rpx;
		margin-right: -8rpx;
	}

	.ai-more-btn:active {
		background: var(--noir-glass-2);
	}

	.ai-card-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
	}

	.ai-card-bar__l {
		display: flex;
		align-items: center;
		gap: 12rpx;
		min-width: 0;
	}

	.ai-agent-badge {
		width: 44rpx;
		height: 44rpx;
		border-radius: 14rpx;
		border: 1rpx solid rgba(var(--noir-primary-rgb), 0.18);
		background: rgba(var(--noir-primary-rgb), 0.08);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.ai-agent-badge__img {
		width: 40rpx;
		height: 40rpx;
		display: block;
	}

	.ai-card-bar__title {
		font-size: 23rpx;
		font-weight: 600;
		color: var(--noir-text-sub);
	}

	.ai-live-status {
		display: inline-flex;
		align-items: center;
		gap: 10rpx;
	}

	.ai-live-dot-pulse {
		width: 12rpx;
		height: 12rpx;
		border-radius: 50%;
		background: var(--noir-coral);
		animation: ai-pulse 1.3s ease-in-out infinite;
	}

	.ai-think-box {
		padding: 16rpx 18rpx;
		border-radius: 18rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-surface-2);
	}

	.ai-think-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
	}

	.ai-think-head__l {
		display: flex;
		align-items: center;
		gap: 10rpx;
	}

	.ai-think-dot {
		width: 12rpx;
		height: 12rpx;
		border-radius: 50%;
		background: var(--noir-gold);
		opacity: 0.72;
	}

	.ai-think-dot--live {
		background: var(--noir-coral);
		opacity: 1;
		animation: ai-pulse 1.3s ease-in-out infinite;
	}

	.ai-think-head__txt {
		font-size: 22rpx;
		font-weight: 600;
		color: var(--noir-text-sub);
	}

	.ai-think-body {
		margin-top: 12rpx;
		padding-top: 12rpx;
		border-top: 1rpx solid var(--noir-border);
	}

	.ai-think-body__txt {
		display: block;
		font-size: 22rpx;
		line-height: 1.62;
		color: var(--noir-text-muted);
		white-space: pre-wrap;
	}

	.ai-think-steps {
		display: flex;
		flex-direction: column;
		gap: 8rpx;
	}

	.ai-think-step {
		font-size: 22rpx;
		line-height: 1.55;
		color: var(--noir-text-muted);
	}

	.ai-mini-tag {
		font-size: 19rpx;
		line-height: 1;
		padding: 6rpx 14rpx;
		border-radius: 999rpx;
		border: 1rpx solid rgba(var(--noir-coral-rgb), 0.24);
		background: var(--noir-sheet-hi);
		color: var(--noir-coral);
	}

	.ai-mini-tag--gold {
		border-color: rgba(var(--noir-gold-rgb), 0.28);
		color: var(--noir-gold);
	}

	.ai-user-card__txt {
		flex: 1;
		min-width: 0;
		display: block;
		font-size: 28rpx;
		line-height: 1.58;
		color: var(--noir-text-strong);
		word-break: break-word;
	}

	.ai-user-card__bg {
		display: block;
		margin-top: 10rpx;
		font-size: 21rpx;
		line-height: 1.5;
		color: var(--noir-text-sub);
	}

	.ai-reply-card {
		padding: 24rpx;
		border-radius: 24rpx 24rpx 24rpx 8rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-sheet-hi);
		box-shadow: 0 8rpx 22rpx rgba(var(--noir-shadow-rgb), 0.045);
		display: flex;
		flex-direction: column;
		gap: 20rpx;
	}

	.ai-mood-badge {
		padding: 8rpx 18rpx;
		border-radius: 999rpx;
		border: 1rpx solid var(--noir-border-gold);
		background: rgba(var(--noir-gold-rgb), 0.14);
		font-size: 22rpx;
		font-weight: 600;
		line-height: 1;
		color: var(--noir-gold);
	}

	.ai-live-dot {
		font-size: 22rpx;
		font-weight: 500;
		color: var(--noir-coral);
	}

	.ai-sec {
		display: flex;
		flex-direction: column;
		gap: 12rpx;
	}

	.ai-sec__head {
		display: flex;
		align-items: center;
		gap: 10rpx;
	}

	.ai-sec__dot {
		width: 10rpx;
		height: 10rpx;
		border-radius: 50%;
		background: var(--noir-gold);
		flex-shrink: 0;
	}

	.ai-sec__dot--coral {
		background: var(--noir-coral);
	}

	.ai-sec__lbl {
		font-size: 22rpx;
		font-weight: 600;
		letter-spacing: 0.5rpx;
		color: var(--noir-text-sub);
	}

	.ai-sec__sub {
		margin-left: auto;
		font-size: 20rpx;
		color: var(--noir-text-muted);
	}

	.ai-sec__txt {
		font-size: 27rpx;
		line-height: 1.68;
		color: var(--noir-text);
	}

	.ai-reply-list {
		display: flex;
		flex-direction: column;
		gap: 14rpx;
	}

	.ai-reply-opt {
		padding: 18rpx 20rpx;
		border-radius: 18rpx;
		border: 1rpx solid var(--noir-border);
		border-left: 4rpx solid var(--noir-primary);
		background: rgba(var(--noir-primary-rgb), 0.035);
	}

	.ai-reply-opt--0 {
		border-left-color: var(--noir-coral);
	}

	.ai-reply-opt--1 {
		border-left-color: var(--noir-gold);
	}

	.ai-reply-opt--2 {
		border-left-color: var(--noir-green);
	}

	.ai-reply-opt__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
		margin-bottom: 12rpx;
	}

	.ai-reply-opt__style-pill {
		height: 38rpx;
		padding: 0 14rpx;
		border-radius: 999rpx;
		border: 1rpx solid rgba(var(--noir-coral-rgb), 0.28);
		background: rgba(var(--noir-coral-rgb), 0.10);
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.ai-reply-opt__style {
		font-size: 21rpx;
		font-weight: 600;
		line-height: 1;
		color: var(--noir-coral);
	}

	.ai-reply-opt--1 .ai-reply-opt__style-pill {
		border-color: rgba(var(--noir-gold-rgb), 0.30);
		background: rgba(var(--noir-gold-rgb), 0.12);
	}

	.ai-reply-opt--1 .ai-reply-opt__style {
		color: var(--noir-gold);
	}

	.ai-reply-opt--2 .ai-reply-opt__style-pill {
		border-color: rgba(var(--noir-green-rgb), 0.30);
		background: rgba(var(--noir-green-rgb), 0.12);
	}

	.ai-reply-opt--2 .ai-reply-opt__style {
		color: var(--noir-green);
	}

	.ai-copy-btn {
		height: 46rpx;
		padding: 0 16rpx;
		border-radius: 999rpx;
		border: 1rpx solid var(--noir-border-gold);
		background: var(--noir-sheet-hi);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8rpx;
		box-sizing: border-box;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-copy-btn--done {
		border-color: rgba(var(--noir-green-rgb), 0.55);
		background: rgba(var(--noir-green-rgb), 0.14);
	}

	.ai-copy-btn:active {
		opacity: 0.78;
		transform: scale(0.96);
	}

	.ai-copy-btn__txt {
		font-size: 20rpx;
		font-weight: 500;
		line-height: 1;
		color: var(--noir-gold);
	}

	.ai-copy-btn__txt--done {
		color: var(--noir-green);
	}

	.ai-ic-copy {
		position: relative;
		width: 22rpx;
		height: 22rpx;
	}

	.ai-ic-copy__back {
		position: absolute;
		top: 0;
		right: 0;
		width: 14rpx;
		height: 16rpx;
		border-radius: 3rpx;
		border: 2rpx solid var(--noir-gold);
		box-sizing: border-box;
		opacity: 0.75;
	}

	.ai-ic-copy__front {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 14rpx;
		height: 16rpx;
		border-radius: 3rpx;
		border: 2rpx solid var(--noir-gold);
		background: var(--noir-sheet-hi);
		box-sizing: border-box;
	}

	.ai-reply-opt__txt {
		display: block;
		font-size: 27rpx;
		line-height: 1.65;
		color: var(--noir-text-strong);
	}

	.ai-tip-box {
		padding: 18rpx 20rpx;
		border-radius: 18rpx;
		border: 1rpx solid var(--noir-border-gold);
		border-left: 6rpx solid var(--noir-gold);
		background: rgba(var(--noir-gold-rgb), 0.08);
		display: flex;
		flex-direction: column;
		gap: 6rpx;
	}

	.ai-tip-box__lbl {
		font-size: 20rpx;
		font-weight: 600;
		color: var(--noir-gold);
	}

	.ai-tip-box__txt {
		font-size: 24rpx;
		line-height: 1.6;
		color: var(--noir-text-sub);
	}

	.ai-refuse {
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.ai-refuse__badge {
		align-self: flex-start;
		padding: 6rpx 14rpx;
		border-radius: 999rpx;
		background: var(--noir-surface-2);
		font-size: 20rpx;
		color: var(--noir-text-muted);
	}

	.ai-refuse__txt {
		font-size: 25rpx;
		line-height: 1.62;
		color: var(--noir-text-sub);
	}

	.ai-err__txt {
		font-size: 25rpx;
		color: var(--noir-coral);
	}

	.ai-card-foot {
		margin-top: 4rpx;
		padding-top: 16rpx;
		border-top: 1rpx solid var(--noir-border);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16rpx;
	}

	.ai-card-foot__l {
		display: flex;
		align-items: center;
		gap: 10rpx;
	}

	.ai-act-ic {
		width: 56rpx;
		height: 52rpx;
		border-radius: 16rpx;
		border: 1rpx solid transparent;
		background: var(--noir-glass-2);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-act-ic--on {
		border-color: var(--noir-border-coral);
		background: rgba(var(--noir-coral-rgb), 0.14);
	}

	.ai-act-ic--done {
		border-color: rgba(var(--noir-green-rgb), 0.50);
		background: rgba(var(--noir-green-rgb), 0.14);
	}

	.ai-act-ic--disabled {
		opacity: 0.42;
	}

	.ai-act-ic:active {
		opacity: 0.72;
		transform: scale(0.95);
	}

	.ai-regen-btn {
		height: 50rpx;
		padding: 0 18rpx;
		border-radius: 999rpx;
		border: 1rpx solid var(--noir-border-gold);
		background: rgba(var(--noir-gold-rgb), 0.10);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8rpx;
		box-sizing: border-box;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-regen-btn--disabled {
		opacity: 0.42;
	}

	.ai-regen-btn:active {
		opacity: 0.76;
		transform: scale(0.96);
	}

	.ai-regen-btn__txt {
		font-size: 21rpx;
		font-weight: 500;
		line-height: 1;
		color: var(--noir-gold);
	}

	.ai-followups {
		margin-top: 16rpx;
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.ai-followups__lbl {
		font-size: 21rpx;
		font-weight: 500;
		color: var(--noir-text-muted);
		padding-left: 8rpx;
	}

	.ai-followup-chip {
		padding: 18rpx 22rpx;
		border-radius: 22rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-sheet-hi);
		box-shadow: 0 6rpx 16rpx rgba(var(--noir-shadow-rgb), 0.04);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
		box-sizing: border-box;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-followup-chip:active {
		opacity: 0.82;
		transform: scale(0.985);
	}

	.ai-followup-chip__txt {
		flex: 1;
		min-width: 0;
		font-size: 24rpx;
		line-height: 1.5;
		color: var(--noir-text-strong);
	}

	.ai-bottom-spacer {
		height: calc(270rpx + env(safe-area-inset-bottom));
	}

	.ai-scroll-bottom {
		position: fixed;
		right: 28rpx;
		bottom: calc(230rpx + env(safe-area-inset-bottom));
		z-index: 38;
		width: 72rpx;
		height: 72rpx;
		border-radius: 50%;
		border: 1rpx solid var(--noir-border-gold);
		background: var(--noir-sheet-hi);
		box-shadow: 0 10rpx 24rpx rgba(var(--noir-shadow-rgb), 0.16);
		display: flex;
		align-items: center;
		justify-content: center;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-scroll-bottom:active {
		opacity: 0.82;
		transform: scale(0.94);
	}

	.ai-dock {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 40;
		padding: 14rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
		border-top: 1rpx solid var(--noir-border);
		background: rgba(var(--noir-bg-rgb), 0.94);
		backdrop-filter: blur(20rpx);
		-webkit-backdrop-filter: blur(20rpx);
		box-shadow: 0 -10rpx 30rpx rgba(var(--noir-shadow-rgb), 0.08);
		box-sizing: border-box;
	}

	.ai-selector-panel {
		margin-bottom: 12rpx;
		padding: 20rpx 22rpx;
		border-radius: 22rpx;
		border: 1rpx solid var(--noir-border-gold);
		background: var(--noir-sheet-hi);
		box-shadow: 0 10rpx 28rpx rgba(var(--noir-shadow-rgb), 0.10);
		display: flex;
		flex-direction: column;
		gap: 16rpx;
		box-sizing: border-box;
	}

	.ai-selector-panel__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
	}

	.ai-selector-panel__title {
		font-size: 21rpx;
		color: var(--noir-text-muted);
	}

	.ai-selector-panel__reset {
		font-size: 21rpx;
		font-weight: 500;
		color: var(--noir-coral);
	}

	.ai-selector-group {
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.ai-selector-group__lbl {
		font-size: 21rpx;
		font-weight: 600;
		color: var(--noir-text-sub);
	}

	.ai-selector-group__pills {
		display: flex;
		flex-wrap: wrap;
		gap: 10rpx;
	}

	.ai-pill {
		height: 48rpx;
		padding: 0 20rpx;
		border-radius: 999rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-surface-2);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		box-sizing: border-box;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-pill:active {
		transform: scale(0.96);
	}

	.ai-pill--on {
		border-color: var(--noir-border-gold);
		background: rgba(var(--noir-gold-rgb), 0.16);
	}

	.ai-pill--coral {
		border-color: var(--noir-border-coral);
		background: rgba(var(--noir-coral-rgb), 0.16);
	}

	.ai-pill__txt {
		font-size: 21rpx;
		line-height: 1;
		color: var(--noir-text-sub);
		white-space: nowrap;
	}

	.ai-pill--on .ai-pill__txt {
		font-weight: 600;
		color: var(--noir-gold);
	}

	.ai-pill--coral .ai-pill__txt {
		font-weight: 600;
		color: var(--noir-coral);
	}

	.ai-quote-bar {
		margin-bottom: 10rpx;
		padding: 12rpx 16rpx;
		border-radius: 16rpx;
		border: 1rpx solid var(--noir-border-gold);
		border-left: 6rpx solid var(--noir-gold);
		background: var(--noir-sheet-hi);
		display: flex;
		align-items: center;
		gap: 12rpx;
		box-sizing: border-box;
	}

	.ai-quote-bar__body {
		flex: 1;
		min-width: 0;
	}

	.ai-quote-bar__lbl {
		display: block;
		font-size: 19rpx;
		font-weight: 600;
		color: var(--noir-gold);
	}

	.ai-quote-bar__txt {
		display: block;
		margin-top: 2rpx;
		font-size: 21rpx;
		color: var(--noir-text-sub);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ai-quote-bar__close {
		width: 40rpx;
		height: 40rpx;
		border-radius: 50%;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.ai-bg-row {
		margin-bottom: 10rpx;
	}

	.ai-bg-input {
		width: 100%;
		height: 64rpx;
		padding: 0 22rpx;
		border-radius: 18rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-sheet-hi);
		font-size: 23rpx;
		color: var(--noir-text-strong);
		box-sizing: border-box;
	}

	.ai-toolbar {
		margin-bottom: 10rpx;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
	}

	.ai-toolbar__l {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 10rpx;
	}

	.ai-toolbar__r {
		display: flex;
		align-items: center;
		flex-shrink: 0;
	}

	.ai-tool-chip {
		height: 46rpx;
		padding: 0 16rpx;
		border-radius: 999rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-sheet-hi);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6rpx;
		max-width: 360rpx;
		box-sizing: border-box;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-tool-chip:active {
		opacity: 0.78;
		transform: scale(0.97);
	}

	.ai-tool-chip--active {
		border-color: var(--noir-border-gold);
		background: rgba(var(--noir-gold-rgb), 0.14);
	}

	.ai-tool-chip__txt {
		font-size: 21rpx;
		line-height: 1;
		color: var(--noir-text-sub);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ai-tool-chip--active .ai-tool-chip__txt {
		font-weight: 500;
		color: var(--noir-gold);
	}

	.ai-placeholder {
		color: var(--noir-text-muted);
	}

	.ai-composer {
		padding: 10rpx 10rpx 10rpx 22rpx;
		border-radius: 26rpx;
		border: 1rpx solid var(--noir-border-gold);
		background: var(--noir-sheet-hi);
		box-shadow: 0 6rpx 18rpx rgba(var(--noir-shadow-rgb), 0.06);
		display: flex;
		align-items: flex-end;
		gap: 12rpx;
		box-sizing: border-box;
	}

	.ai-composer--busy {
		border-color: var(--noir-border-coral);
	}

	.ai-textarea {
		flex: 1;
		min-width: 0;
		min-height: 44rpx;
		max-height: 168rpx;
		padding: 10rpx 0;
		border: none;
		background: transparent;
		font-size: 27rpx;
		line-height: 1.48;
		color: var(--noir-text-strong);
		box-sizing: border-box;
	}

	.ai-send-btn {
		height: 64rpx;
		padding: 0 28rpx;
		border-radius: 20rpx;
		background: var(--noir-btn-gradient);
		box-shadow: 0 6rpx 16rpx rgba(var(--noir-coral-rgb), 0.24);
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	.ai-send-btn:active {
		transform: scale(0.96);
	}

	.ai-send-btn--disabled {
		opacity: 0.42;
		box-shadow: none;
	}

	.ai-send-btn__txt {
		font-size: 24rpx;
		font-weight: 600;
		color: var(--noir-text-warm);
		white-space: nowrap;
	}

	.ai-ad-btn {
		height: 44rpx;
		padding: 0 16rpx;
		border-radius: 999rpx;
		border: 1rpx solid var(--noir-border-coral);
		background: rgba(var(--noir-coral-rgb), 0.12);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.ai-ad-btn--disabled {
		opacity: 0.5;
	}

	.ai-ad-btn:active {
		opacity: 0.75;
	}

	.ai-ad-btn__txt {
		font-size: 20rpx;
		line-height: 1;
		font-weight: 600;
		color: var(--noir-coral);
		white-space: nowrap;
	}

	.ai-dock-note {
		display: block;
		margin-top: 8rpx;
		font-size: 19rpx;
		line-height: 1.2;
		color: var(--noir-text-muted);
		text-align: center;
	}

	@keyframes ai-pulse {
		0%, 100% {
			opacity: 1;
			transform: scale(1);
		}
		50% {
			opacity: 0.42;
			transform: scale(0.84);
		}
	}
</style>
