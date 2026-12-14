<template>
	<view class="uc-page" :class="themeClass">
		<view class="uc-page__glow uc-page__glow--left"></view>
		<view class="uc-page__glow uc-page__glow--right"></view>

		<noir-navbar
			title="谁是卧底"
			:show-back="true"
			:custom-back="true"
			:transparent="true"
			:border="false"
			:scroll-top="scrollTop"
			@back="handleBack"
		>
			<template #right>
				<view class="uc-nav-pill" @tap="rulesVisible = true">
					<text class="uc-nav-pill__txt">规则</text>
				</view>
			</template>
		</noir-navbar>

		<view class="uc-layer">
			<!-- ============ 未进入房间 ============ -->
			<template v-if="!room">
				<view class="uc-hero">
					<text class="uc-hero__emoji">🕵️</text>
					<text class="uc-hero__title">4-10 人一起玩</text>
					<text class="uc-hero__desc">创建房间后把房间号发给朋友，满 4 人就能开局。</text>
				</view>

				<love-glass-card :margin="['0', '0', '0', '0']" :header-line="false" :padding="['22rpx', '24rpx']">
					<text class="uc-label">房间人数上限</text>
					<view class="uc-numbox-row">
						<uni-number-box
							:value="maxPlayers"
							:min="minPlayers"
							:max="maxPlayersLimit"
							:width="64"
							background="rgba(var(--noir-gold-rgb), 0.12)"
							color="var(--noir-gold-soft)"
							@change="handleMaxPlayersChange"
						></uni-number-box>
						<text class="uc-numbox-row__unit">人</text>
					</view>

					<view class="uc-word-row">
						<text class="uc-label">开局词库</text>
						<view class="uc-word-select" @click="wordEditorVisible = true">
							<text class="uc-word-select__text">{{ wordSourceText }}</text>
							<text class="uc-word-select__arrow">›</text>
						</view>
					</view>
				</love-glass-card>

				<view class="uc-actions">
					<fui-button
						text="创建房间"
						background="var(--noir-btn-gradient)"
						color="var(--noir-white)"
						height="92rpx"
						radius="999rpx"
						:size="32"
						:bold="true"
						:loading="creating"
						@click="handleCreateRoom"
					/>
				</view>

				<view class="uc-join">
					<text class="uc-label">已有房间号？</text>
					<view class="uc-join__row">
						<fui-input
							placeholder="输入 6 位房间号"
							:value="joinCode"
							:size="30"
							:radius="20"
							background-color="var(--noir-sheet-hi)"
							color="var(--noir-text-strong)"
							:padding="['20rpx', '24rpx']"
							@input="handleJoinCodeInput"
						></fui-input>
						<view class="uc-join__btn" @click="handleJoinRoom">
							<text class="uc-join__btn-text">加入</text>
						</view>
					</view>
				</view>

				<view class="uc-link" @click="rulesVisible = true">
					<text class="uc-link__text">查看玩法说明</text>
				</view>

				<!-- 广告位：放页尾，不挤占「创建 / 加入」这两个主操作 -->
				<view class="ad-view">
					<noir-ad unit-id="adunit-230be1ed0ea4b29b" />
				</view>
			</template>

			<!-- ============ 房间内 ============ -->
			<template v-else>
				<view class="uc-room-bar">
					<view class="uc-room-bar__body">
						<text class="uc-room-bar__label">房间号</text>
						<text class="uc-room-bar__code">{{ room.roomCode }}</text>
					</view>
					<view class="uc-room-bar__actions">
						<view class="uc-room-bar__action" @click="handleShareTap">
							<text class="uc-room-bar__action-text">邀请</text>
						</view>
						<view
							class="uc-room-bar__action uc-room-bar__action--leave"
							@click="handleLeaveRoom"
						>
							<text class="uc-room-bar__action-text uc-room-bar__action-text--leave">退出</text>
						</view>
					</view>
				</view>

				<!-- 我的身份牌 -->
				<view
					v-if="myWord"
					class="uc-my-word"
					:class="'uc-my-word--' + (myRole === 'undercover' ? 'undercover' : 'civilian')"
					@tap="wordHidden = !wordHidden"
				>
					<view class="uc-my-word__head">
						<text class="uc-my-word__kicker">IDENTITY · 我的身份词</text>
						<view v-if="undercoverCount" class="uc-my-word__badge">
							<text class="uc-my-word__badge-txt">{{ undercoverCount }} 名卧底</text>
						</view>
					</view>
					<text class="uc-my-word__value" :class="{ 'uc-my-word__value--hidden': wordHidden }">
						{{ wordHidden ? '● ● ● ●' : myWord }}
					</text>
					<view class="uc-my-word__foot">
						<text class="uc-my-word__tip">仅自己可见 · 勿直接说出词语</text>
						<text class="uc-my-word__toggle">{{ wordHidden ? '点击查看' : '点击隐藏' }}</text>
					</view>
				</view>

				<!-- 阶段提示 -->
				<view class="uc-stage">
					<text class="uc-stage__title">{{ stageTitle }}</text>
					<text class="uc-stage__desc">{{ stageDesc }}</text>
				</view>

				<!-- 席位 -->
				<love-game-seats
					:seats="room.seats"
					:max-players="room.maxPlayers"
					:self-seat-index="mySeat"
					:host-seat-index="room.hostSeatIndex"
					:speaker-seat-index="state.current_speaker_seat"
					:alive-seats="state.alive_seats"
					:selected-seat-index="selectedSeat"
					:selectable="canVote || canKick"
					:tags="seatTags"
					:size="'small'"
					:show-empty="false"
					:show-score="showSeatScore"
					empty-text="空位"
					@select="handleSelectSeat"
				></love-game-seats>

				<!-- 对局记录：发言 + 投票按轮次整合，按时间排序，轮次之间用分割线隔开 -->
				<view v-if="roundTimeline.length" class="uc-timeline">
					<view class="uc-timeline__head">
						<text class="uc-section-title uc-timeline__title">对局记录</text>
						<text class="uc-timeline__hint">{{ timelineSummary }}</text>
					</view>

					<view
						v-for="(group, groupIndex) in roundTimeline"
						:key="group.key"
						class="uc-timeline__round"
					>
						<!-- 轮次之间的分割线（第一轮上方不画） -->
						<view v-if="groupIndex > 0" class="uc-timeline__divider"></view>

						<view class="uc-timeline__round-head">
							<text class="uc-timeline__round-title">第 {{ group.round }} 轮</text>
							<text v-if="group.isCurrent" class="uc-timeline__round-live">进行中</text>
						</view>

						<!-- 一轮内部倒序：结果（时间最晚）→ 投票 → 发言 -->

						<!-- 本轮结果（时间最晚，放最上） -->
						<view v-if="group.vote.resultText" class="uc-timeline__block">
							<view class="uc-timeline__result uc-timeline__result--lead">
								<text>{{ group.vote.resultText }}</text>
							</view>
						</view>

						<!-- 本轮投票：投票轮次 + 每个人的投票记录（按投票时间倒序） -->
						<view v-if="group.vote" class="uc-timeline__block">
							<text class="uc-timeline__block-title">第 {{ group.vote.voteRound }} 轮投票</text>
							<view
								v-for="item in group.vote.items"
								:key="item.key"
								class="uc-timeline__vote"
							>
								<view class="uc-timeline__who">
									<text class="uc-timeline__name">{{ item.name }}</text>
									<text v-if="item.fromRobot" class="uc-timeline__ai">AI</text>
									<text v-if="item.isMine" class="uc-timeline__mine">我</text>
								</view>
								<text class="uc-timeline__arrow">→</text>
								<text class="uc-timeline__target">{{ item.targetText }}</text>
							</view>
							<view v-if="!group.vote.items.length" class="uc-timeline__empty">
								<text class="uc-timeline__empty-text">还没有人投票</text>
							</view>
							<text v-if="group.vote.pendingText" class="uc-timeline__pending">
								{{ group.vote.pendingText }}
							</text>
						</view>

						<!-- 本轮发言：有发言才显示（聚会模式整局无发言），按发言时间倒序 -->
						<view v-if="group.speeches.length" class="uc-timeline__block">
							<text class="uc-timeline__block-title">发言</text>
							<view
								v-for="(item, speechIndex) in group.speeches"
								:key="'sp-' + group.key + '-' + speechIndex"
								class="uc-timeline__speech"
							>
								<view class="uc-timeline__who">
									<text class="uc-timeline__name">{{ item.name }}</text>
									<text v-if="item.fromRobot" class="uc-timeline__ai">AI</text>
									<text v-if="item.isMine" class="uc-timeline__mine">我</text>
								</view>
								<text class="uc-timeline__speech-text">{{ item.text || '跳过发言' }}</text>
							</view>
						</view>
					</view>
				</view>

				<!-- 房间设置（卧底人数 / 聚会模式）：
				     留在内容流里，**不放进悬浮栏** —— 它们是开局前的配置项而非「操作」，
				     塞进 fixed 底栏会让栏高接近半屏、把席位和对局记录全挡住。 -->
				<!-- ⚠️ `room &&` 不能省：小程序编译器会把 v-if / v-else-if 的条件提到 render 顶层求值，
				     首屏 room 还是 null 时裸写 `room.status` 就是 TypeError（斗地主页真实踩过） -->
				<template v-if="room && room.status === 'waiting'">
					<!-- 卧底人数：房主开局前可手动调整（4-6 人只能 1 个，7-10 人最多 2 个） -->
					<view v-if="isHost" class="uc-config">
						<text class="uc-config__label">卧底人数</text>
						<uni-number-box
							class="uc-numbox"
							:value="undercoverCountInput"
							:min="1"
							:max="2"
							:width="56"
							background="rgba(var(--noir-gold-rgb), 0.12)"
							color="var(--noir-gold-soft)"
							@change="handleUndercoverCountChange"
						></uni-number-box>
						<text class="uc-config__unit">个</text>
						<text v-if="undercoverSettingInvalid" class="uc-config__warn">
							当前不足 {{ minPlayersForTwo }} 人，只能设 1 个卧底
						</text>
						<text v-else class="uc-config__tip">
							4-6 人 1 个卧底，7-10 人最多 2 个
						</text>
					</view>

					<!-- 聚会模式：开启（默认）时开局直接投票，不用轮流发言。
					     ⚠️ 仅房主可改：房主看到开关，其他人只看只读状态（服务端 setPartyMode 也会 assertHost） -->
					<view class="uc-config uc-config--spread">
						<text class="uc-config__label">聚会模式</text>
						<switch
							v-if="isHost"
							class="uc-switch"
							:checked="partyModeInput"
							color="var(--noir-coral)"
							@change="handlePartyModeChange"
						/>
						<text v-else class="uc-config__value">{{ partyModeOn ? '已开启' : '已关闭' }}</text>
						<text class="uc-config__tip">
							{{ partyModeInput
								? '已开启：开局直接投票，不用轮流发言'
								: '已关闭：按顺序轮流发言后再投票' }}
						</text>
					</view>
				</template>

				<!-- 广告位：只在等待开局 / 已结算时露出 ——
				     对局中（发言 / 投票）整块留白会挪动席位与投票按钮的位置，容易误触 -->
				<view v-if="showRoomAd" class="ad-view">
					<noir-ad unit-id="adunit-230be1ed0ea4b29b" />
				</view>

				<!-- 内容区底部留白：把悬浮操作栏的高度让出来，
				     否则最后一条对局记录会被压在栏下面看不见（值由 JS 按实际栏高写入） -->
				<view class="uc-op-holder" :style="{ height: opBarHeight + 'px' }"></view>
			</template>
		</view>

		<!-- ============ 悬浮操作栏（fixed 在底部，始终可见可点） ============ -->
		<view v-if="room" class="uc-op-bar">
			<!-- 操作区 -->
			<view class="uc-op">
					<!-- 房主：等待开局（条件同样带上 room 守卫，见上方注释） -->
					<template v-if="room && room.status === 'waiting'">
						<!-- 本行全是房主操作（加机器人 / 解散房间）：非房主不渲染，
						     避免出现「点了才发现没权限」——服务端 closeRoom 也会 assertHost 兜底 -->
						<view v-if="isHost" class="uc-op__row">
							<!-- 加机器人只在测试环境开放（正式版连入口都不显示，服务端也会拒绝） -->
							<view
								v-if="isTestEnv"
								class="uc-btn uc-btn--ghost"
								:class="{ 'uc-btn--disabled': !canAddRobot }"
								@click="handleAddRobot"
							>
								<text class="uc-btn__text uc-btn__text--ghost">加机器人</text>
							</view>
							<view class="uc-btn uc-btn--ghost" @click="handleCloseRoom">
								<text class="uc-btn__text uc-btn__text--ghost">解散房间</text>
							</view>
						</view>

						<view
							v-if="isHost"
							class="uc-btn uc-btn--primary"
							:class="{ 'uc-btn--disabled': !canStart }"
							@click="handleStart"
						>
							<text class="uc-btn__text">
								开始游戏{{ startBlockReason ? `（${startBlockReason}）` : '' }}
							</text>
						</view>
						<view v-else class="uc-op__hint">
							<text class="uc-op__hint-text">等房主开局，先把房间号分享给朋友吧</text>
						</view>
					</template>

					<!-- 发言阶段 -->
					<template v-else-if="state.phase === 'speak'">
						<template v-if="isMyTurn">
							<view class="uc-speak-input">
								<fui-input
									placeholder="用一句话描述你的词（别说出来）"
									:value="speakText"
									:size="28"
									:radius="20"
									background-color="var(--noir-sheet-hi)"
									color="var(--noir-text-strong)"
									:padding="['20rpx', '24rpx']"
									:maxlength="60"
									@input="handleSpeakInput"
								></fui-input>
								<view class="uc-speak-input__btn" @click="handleSpeak">
									<text class="uc-speak-input__btn-text">发送</text>
								</view>
							</view>
							<view class="uc-btn uc-btn--ghost" @click="handleSkipSpeak">
								<text class="uc-btn__text uc-btn__text--ghost">跳过本次发言</text>
							</view>
						</template>
						<view v-else class="uc-op__hint">
							<text class="uc-op__hint-text">
								{{ speakerSeat >= 0
									? `等待 ${seatName(speakerSeat)} 描述…`
									: '正在整理发言顺序…' }}
							</text>
						</view>
					</template>

					<!-- 投票阶段 -->
					<template v-else-if="state.phase === 'vote'">
						<view v-if="hasVoted" class="uc-op__hint">
							<text class="uc-op__hint-text">
								你已经投票给 {{ seatName(myVoteTarget) }}，等待其他人…
							</text>
						</view>
						<template v-else-if="isAlive">
							<view class="uc-op__hint">
								<text class="uc-op__hint-text">
									{{ selectedSeat >= 0 ? `已选择 ${seatName(selectedSeat)}` : '点上方头像选择要淘汰的人' }}
								</text>
							</view>
							<view
								class="uc-btn uc-btn--primary"
								:class="{ 'uc-btn--disabled': selectedSeat < 0 }"
								@click="handleVote"
							>
								<text class="uc-btn__text">确认投票</text>
							</view>
						</template>
						<view v-else class="uc-op__hint">
							<text class="uc-op__hint-text">你已被淘汰，等待本局结束</text>
						</view>
					</template>

					<!-- 已结算：信息行（第几局 + 本局胜负 + 累计分）+ 一行操作（查看结果 / 解散房间 / 再来一局） -->
					<template v-else-if="state.phase === 'settled'">
						<view class="uc-op__hint uc-op__hint--result">
							<text class="uc-op__hint-text">{{ settledInfoText }}</text>
						</view>

						<view class="uc-op__row">
							<view class="uc-btn uc-btn--ghost" @click="resultVisible = true">
								<text class="uc-btn__text uc-btn__text--ghost">查看结果</text>
							</view>
							<template v-if="isHost">
								<view class="uc-btn uc-btn--ghost" @click="handleCloseRoom">
									<text class="uc-btn__text uc-btn__text--ghost">解散房间</text>
								</view>
								<view class="uc-btn uc-btn--primary uc-btn--grow" @click="handleRematch">
									<text class="uc-btn__text">再来一局</text>
								</view>
							</template>
							<!-- 非房主：同排放一个不可点的占位，保持版式稳定、也说明在等谁 -->
							<view v-else class="uc-btn uc-btn--wait">
								<text class="uc-btn__text uc-btn__text--muted">等房主开下一局</text>
							</view>
						</view>
					</template>

					<!-- 掉线接管 -->
				<view v-if="hostOffline" class="uc-btn uc-btn--ghost" @click="handleClaimHost">
					<text class="uc-btn__text uc-btn__text--ghost">接管房主（房主已离线）</text>
				</view>
			</view>
		</view>

		<love-game-word-editor
			:show="wordEditorVisible"
			:selectable="true"
			:selected-id="selectedWordId"
			@close="wordEditorVisible = false"
			@select="handlePickWord"
			@change="handleWordBankChange"
		></love-game-word-editor>

		<love-game-result-dialog
			:show="resultVisible"
			:tone="iWin ? 'success' : 'fail'"
			:emoji="iWin ? '🎉' : '😵'"
			:title="resultTitle"
			:subtitle="resultSubtitle"
			:lines="resultLines"
			:players="resultPlayers"
			:tips="resultTips"
			primary-text="留在房间"
			secondary-text="返回大厅"
			@close="resultVisible = false"
			@primary="resultVisible = false"
			@secondary="leaveRoomAndBack"
		></love-game-result-dialog>

		<love-game-rules
			:show="rulesVisible"
			game-type="undercover"
			@close="rulesVisible = false"
		></love-game-rules>
	</view>
</template>

<script>
	import { getThemeCoral } from '@/common/theme.js'
	import LoveGlassCard from '@/components/love-glass-card/love-glass-card.vue'
	import LoveGameSeats from '../components/love-game-seats/love-game-seats.vue'
	import LoveGameRules from '@/components/love-game-rules/love-game-rules.vue'
	import LoveGameResultDialog from '../components/love-game-result-dialog/love-game-result-dialog.vue'
	import { navigateToTab } from '@/common/utils/tab-nav.js'
	import LoveGameWordEditor from '../components/love-game-word-editor/love-game-word-editor.vue'
	import { getGameApi, assertGameResult } from '@/common/api/game.js'
	import { createRoomSync } from '../utils/room-sync.js'
	import { saveActiveRoom, clearActiveRoom, getActiveRoom, hasSeenRules, markRulesSeen, resolveUnfinishedRoom } from '@/common/game/active-room.js'
	import { pickNewAutoActions } from '@/store/modules/game.js'
	import { useAppStateStore } from '@/store/app-state.js'
	import { hasValidLogin } from '@/common/auth-center.js'
	import { openLoginModal } from '@/common/auth-modal.js'
	import { getNavBarMetrics } from '@/common/utils/nav-bar.js'
	import { requirePageLogin } from '@/common/auth-entry.js'
	import { IS_TEST_ENV, ENV_VERSION } from '@/common/utils/env.js'

	const GAME_TYPE = 'undercover'
	// 房间页路由：onLoad 的登录闸门与 onShareAppMessage 共用，别写成两份字符串
	const ROOM_PATH = '/pages/game/undercover/room'
	const MIN_PLAYERS = 4
	const MAX_PLAYERS = 10
	const MIN_PLAYERS_FOR_TWO = 7
	// uv-navbar 左右插槽自带的水平内边距（px），见组件的 .uv-navbar__content__left/__right
	const UV_NAVBAR_SLOT_PADDING = 13
	/**
	 * 悬浮操作栏的兜底高度（px）。
	 *
	 * 正常情况用 `uni.createSelectorQuery` 实测 `.uc-op-bar`，
	 * 这个值只在**实测拿不到**（如某些平台不支持选择器查询）时兜底。
	 * 取 160 是「一行提示 + 一颗主按钮 + 上下内边距」的典型高度，宁可多留白也不要少留。
	 */
	const OP_BAR_FALLBACK_HEIGHT = 160

	export default {
		components: {
			LoveGlassCard,
			LoveGameSeats,
			LoveGameRules,
			LoveGameResultDialog,
			LoveGameWordEditor
		},
		data() {
			return {
				appStateStore: null,
				// 是否测试环境（微信开发版/体验版）；决定要不要显示「加机器人」入口
				isTestEnv: IS_TEST_ENV,
				// 状态栏 + 右上角胶囊的安全区，自定义顶栏靠它定位
				navBar: getNavBarMetrics(),
				room: null,
				answer: {},
				state: {},
				sync: null,
				serverOffset: 0,
				lastSeenSeq: 0,
				connMode: 'push',
				connStatus: 'connecting',
				// 未进房
				maxPlayers: 4,
				minPlayers: MIN_PLAYERS,
				maxPlayersLimit: MAX_PLAYERS,
				minPlayersForTwo: MIN_PLAYERS_FOR_TWO,
				wordSource: 'preset',
				joinCode: '',
				creating: false,
				// 编辑态
				selectedWordId: '',
				speakText: '',
				selectedSeat: -1,
				// 卧底人数输入框的镜像值：uni-number-box 自己维护内部值，
				// 这里跟着房间配置走，服务端拒绝时能回滚（见 handleUndercoverCountChange）
				undercoverCountInput: 1,
				// 聚会模式开关的镜像值：原生 switch 同样会先切过去，失败时靠它回滚
				partyModeInput: true,
				// 已经为哪个 version 兜底推进过机器人（防止同一个版本反复请求）
				forcedRobotVersion: -1,
				// 第二道兜底（getRoom）的定时器
				robotFallbackTimer: null,
				// 已经打过日志的云端构建号，用来判断「云端是否已更新」
				loggedServerBuild: '',
				// 本次提交的投票目标，用来在返回后自检「这一票到底写进去了没」
				voteTarget: -1,
				// 已经不在房间里了（主动退出 / 被移出 / 房间解散）。
				// 置 true 后 `persistActiveRoom` 只会清缓存、绝不会再写回 ——
				// 否则 onUnload 会把刚清掉的「继续对局」状态原样写回去。
				roomExited: false,
				// 自动续局防重入（onLoad 重跑 / 手动进房并发）
				autoEntering: false,
				// 「正在退出」防重入：确认弹窗与悬浮栏按钮可能被连点
				leavingRoom: false,
				wordEditorVisible: false,
				rulesVisible: false,
				resultVisible: false,
				resultShown: false,
				scrollTop: 0,
				wordHidden: false,
			// 悬浮操作栏（.uc-op-bar）实测高度（px），用来给内容区留等高空白。
			// 取不到就退回 OP_BAR_FALLBACK_HEIGHT，别让内容被压在栏下面。
			opBarHeight: OP_BAR_FALLBACK_HEIGHT
		}
		},
		computed: {
			/**
			 * uv-navbar 的左右插槽自带 `padding: 0 13px`（见组件样式），
			 * 这里把这段差值扣掉，让两端按钮仍落在 nav-bar.js 算出的 inset 上。
			 * （若以后升级 uv-ui 改了插槽内边距，同步改 UV_NAVBAR_SLOT_PADDING）
			 */
			navBarInsets() {
				const gutter = (value) => Math.max(0, Number(value || 0) - UV_NAVBAR_SLOT_PADDING) + 'px'
				return {
					left: gutter(this.navBar.leftInset),
					right: gutter(this.navBar.rightInset)
				}
			},
			isLoggedIn() {
				const userInfo = this.appStateStore ? this.appStateStore.userInfo : null
				return Boolean(userInfo && userInfo._id) || hasValidLogin()
			},
			currentUid() {
				const userInfo = this.appStateStore ? this.appStateStore.userInfo : null
				return userInfo && userInfo._id ? String(userInfo._id) : ''
			},
			roomId() {
				return this.room ? this.room.roomId : ''
			},
			mySeat() {
				return this.room && this.room.me ? Number(this.room.me.seatIndex) : -1
			},
			isHost() {
				return Boolean(this.room && this.room.me && this.room.me.isHost)
			},
			isAlive() {
				const alive = Array.isArray(this.state.alive_seats) ? this.state.alive_seats.map(Number) : []
				return !alive.length || alive.includes(this.mySeat)
			},
			myRole() {
				return this.answer.myRole || ''
			},
			myWord() {
				return this.answer.myWord || ''
			},
			undercoverCount() {
				return Number(this.answer.undercoverCount || 0)
			},
			/**
			 * 房间的玩法属性（`room.props`，由服务端按 game_type 裁剪下发）。
			 * 卧底：`{ undercoverCount, partyMode }` —— 服务端已经把字段不一致的用默认值填好了
			 * （见 lib/game-constants.js 的 resolveRoomProps），这里只做一层防御性兜底。
			 */
			roomProps() {
				const props = this.room && this.room.props
				return props && typeof props === 'object' ? props : {}
			},
			/** 房主在等待阶段设置的卧底数（来自房间属性，1 或 2） */
			undercoverSetting() {
				return Number(this.roomProps.undercoverCount || 1)
			},
			/** 设了 2 个卧底但当前不足 7 人 → 非法，需改回 1 */
			undercoverSettingInvalid() {
				return this.undercoverSetting > 1 && this.playerCount < MIN_PLAYERS_FOR_TWO
			},
			/** 房间的「聚会模式」权威值（来自房间属性，只有显式 false 才算关闭） */
			partyModeOn() {
				return this.roomProps.partyMode !== false
			},
			isMyTurn() {
				return this.state.phase === 'speak' && Number(this.state.current_speaker_seat) === this.mySeat
			},
			canVote() {
				return this.state.phase === 'vote' && this.isAlive && !this.hasVoted
			},
			/** 等待阶段房主点席位可以移出玩家 */
			canKick() {
				return Boolean(
					this.isHost
					&& this.room
					&& this.room.status === 'waiting'
					&& this.playerCount > 1
				)
			},
			hasVoted() {
				const votes = Array.isArray(this.state.votes) ? this.state.votes : []
				return votes.some((item) => Number(item.voter_seat) === this.mySeat)
			},
			myVoteTarget() {
				const votes = Array.isArray(this.state.votes) ? this.state.votes : []
				const mine = votes.find((item) => Number(item.voter_seat) === this.mySeat)
				return mine ? this.toSeatIndex(mine.target_seat) : -1
			},
			/** 当前发言座位（归一后；-1 = 还没轮到任何人）——别用 `>= 0` 裸判 null */
			speakerSeat() {
				return this.toSeatIndex(this.state.current_speaker_seat)
			},
			playerCount() {
				return this.room ? Number(this.room.playerCount || 0) : 0
			},
			canStart() {
				return this.room
					&& this.room.status === 'waiting'
					&& this.isHost
					&& this.playerCount >= MIN_PLAYERS
					&& !this.undercoverSettingInvalid
			},
			startShortage() {
				return Math.max(0, MIN_PLAYERS - this.playerCount)
			},
			/** 房主点「开始游戏」前给的具体拦截原因（为空表示可以开始） */
			startBlockReason() {
				if (!this.room || this.room.status !== 'waiting' || !this.isHost) {
					return ''
				}
				if (this.playerCount < MIN_PLAYERS) {
					return `还差 ${this.startShortage} 人`
				}
				if (this.undercoverSettingInvalid) {
					return '卧底人数需改为 1 个'
				}
				return ''
			},
			canAddRobot() {
				// 机器人是**测试环境专用**：正式环境服务端会拒绝，页面也不显示入口
				return Boolean(
					this.isTestEnv
					&& this.isHost
					&& this.room
					&& this.room.status === 'waiting'
					&& this.playerCount < Number(this.room.maxPlayers || 0)
				)
			},
			hostOffline() {
				if (!this.room || this.isHost || this.room.status === 'settled') {
					return false
				}
				const hostSeatIndex = Number(this.room.hostSeatIndex)
				if (hostSeatIndex < 0) {
					return false
				}
				const seats = Array.isArray(this.room.seats) ? this.room.seats : []
				const hostSeat = seats.find((item) => Number(item.seatIndex) === hostSeatIndex)
				return Boolean(hostSeat && hostSeat.online === false && !hostSeat.isRobot)
			},
			/**
			 * **对局记录时间线**：把「发言」和「投票」按轮次整合成一份完整记录，**全程按时间倒序**展示。
			 *
			 * 数据来源（服务端已按轮次归档好，前端只做展示层的整合）：
			 *   - `state.speeches`：跨轮累积的发言（引擎自带 `round` 字段，且有 `MAX_SPEECHES` 上限）
			 *   - `state.vote_history`：**已结算**的每一轮投票归档（含每个人的票 + 淘汰结果）
			 *   - `state.votes`：**当前这轮**还没结算的实时票箱
			 *
			 * 为什么需要 `vote_history`：`goToVote` 每开一轮就把 `state.votes` 清空，
			 * 只靠 `last_vote_result` 只能看到「上一轮的票数」，看不到「谁投了谁」。
			 *
			 * 分组规则（**发言 / 投票 / 结果 / 轮次 全部倒序，最新在最上**）：
			 *   - **轮次倒序**（`round` 从大到小），最新一轮在最上面；
			 *   - **一轮内部也倒序**：结果（时间最晚）→ 投票块（按 `create_time` 倒序）→
			 *     发言块（按 `create_time` 倒序）—— 每一块内部也是「最后发生的那条在最上」，
			 *     这样整条时间线从上到下就是一条严格倒序的时间轴；
			 *   - 轮次之间由模板画分割线（第一条上方不画）；
			 *   - 当前轮即使还没投完票也显示（票箱为空时提示「还没有人投票」+ 等待谁）。
			 */
			roundTimeline() {
				const speeches = Array.isArray(this.state.speeches) ? this.state.speeches : []
				const history = Array.isArray(this.state.vote_history) ? this.state.vote_history : []
				const currentRound = Number(this.state.round || 0)
				const currentVoteRound = Number(this.state.vote_round || 0)
				const isVoting = this.state.phase === 'vote'

				// 收集所有出现过的轮次：发言的 round + 归档的 round + 当前轮
				const roundSet = new Set()
				speeches.forEach((item) => roundSet.add(Number(item.round || 0)))
				history.forEach((item) => roundSet.add(Number(item.round || 0)))
				if (currentRound > 0) {
					roundSet.add(currentRound)
				}

				return Array.from(roundSet)
					.filter((round) => round > 0)
					// 倒序：最新轮次在最上面
					.sort((left, right) => right - left)
					.map((round) => {
						const roundSpeeches = speeches
							.filter((item) => Number(item.round || 0) === round)
							// 倒序：最后发言的在最上
							.sort((left, right) => Number(right.create_time || 0) - Number(left.create_time || 0))
							.map((item) => {
								const seatIndex = Number(item.seat_index)
								return {
									seatIndex,
									name: this.seatName(seatIndex),
									fromRobot: this.seatIsRobot(seatIndex),
									isMine: seatIndex === this.mySeat,
									text: item.text || ''
								}
							})

						const archived = history.find((item) => Number(item.round || 0) === round) || null
						// 当前轮还没结算 → 用实时票箱；已结算的轮次 → 用归档快照
						const isCurrentLiveRound = isVoting
							&& round === currentRound
							&& !archived
						const voteSource = isCurrentLiveRound
							? (Array.isArray(this.state.votes) ? this.state.votes : [])
							: (archived && Array.isArray(archived.votes) ? archived.votes : [])

						const items = voteSource
							.slice()
							// 倒序：最后投出的一票在最上（create_time 相同的票用座位号兜底保证稳定）
							.sort((left, right) => {
								const timeDiff = Number(right.create_time || 0) - Number(left.create_time || 0)
								return timeDiff !== 0 ? timeDiff : Number(right.voter_seat) - Number(left.voter_seat)
							})
							.map((vote) => {
								const voterSeat = Number(vote.voter_seat)
								return {
									key: `r${round}-v${voterSeat}-${Number(vote.target_seat)}`,
									name: this.seatName(voterSeat),
									fromRobot: this.seatIsRobot(voterSeat),
									isMine: voterSeat === this.mySeat,
									targetText: this.seatName(Number(vote.target_seat))
								}
							})

						const aliveCount = Array.isArray(this.state.alive_seats) ? this.state.alive_seats.length : 0
						return {
							key: `round-${round}`,
							round,
							// 已结算时最后一轮也不算「进行中」——
							// buildSettlePatch 不会改 state.round，不加这个判断会显示成「进行中」
							isCurrent: round === currentRound && this.state.phase !== 'settled',
							speeches: roundSpeeches,
							vote: {
								voteRound: archived
									? Number(archived.vote_round || 0)
									: (isCurrentLiveRound ? currentVoteRound : round),
								items,
								quota: archived
									? (Array.isArray(archived.alive_seats) ? archived.alive_seats.length : items.length)
									: (isCurrentLiveRound ? aliveCount : items.length),
								pendingText: isCurrentLiveRound ? this.pendingVoterText : '',
								resultText: archived ? this.voteResultText(archived) : ''
							}
						}
					})
			},
			timelineSummary() {
				const rounds = this.roundTimeline.length
				const finished = this.roundTimeline.filter((group) => group.vote.resultText).length
				return `最新在上 · 共 ${rounds} 轮 · 已开票 ${finished} 轮`
			},
			/** 还没投票的存活玩家名字（用于「等待 xxx」提示） */
			pendingVoterText() {
				const seats = this.pendingVoterSeats
				if (!seats.length) {
					return ''
				}
				return `等待 ${seats.map((seatIndex) => this.seatName(seatIndex)).join('、')} 投票`
			},
			/** 还没投票的存活座位 */
			pendingVoterSeats() {
				const alive = Array.isArray(this.state.alive_seats) ? this.state.alive_seats.map(Number) : []
				const voted = (Array.isArray(this.state.votes) ? this.state.votes : [])
					.map((vote) => Number(vote.voter_seat))
				return alive.filter((seatIndex) => !voted.includes(seatIndex))
			},
			/**
			 * 还有存活机器人没投票吗？
			 *
			 * 与引擎 advanceAutoSeats 的守卫**必须同语义**：
			 * 「一票未投 + 场上还有活着的真人」时机器人按兵不动（等真人先投），不算「待推进」。
			 * 反过来，**场上全是机器人时这个条件不成立** → 依然返回待投列表，
			 * 于是结算后进入下一轮时客户端会继续兜底推进，直到打完（见 ensureRobotVotes）。
			 */
			pendingRobotVotes() {
				if (this.state.phase !== 'vote') {
					return []
				}
				const alive = Array.isArray(this.state.alive_seats) ? this.state.alive_seats.map(Number) : []
				const robots = alive.filter((seatIndex) => this.seatIsRobot(seatIndex))
				if (!robots.length) {
					return []
				}
				const votes = Array.isArray(this.state.votes) ? this.state.votes : []
				const hasAliveHuman = alive.some((seatIndex) => !this.seatIsRobot(seatIndex))
				if (!votes.length && hasAliveHuman) {
					return []
				}
				const voted = votes.map((vote) => Number(vote.voter_seat))
				return robots.filter((seatIndex) => !voted.includes(seatIndex))
			},
			seatTags() {
				const tags = {}
				const seats = Array.isArray(this.room && this.room.seats) ? this.room.seats : []
				const alive = Array.isArray(this.state.alive_seats) ? this.state.alive_seats.map(Number) : []
				const votedSeats = (Array.isArray(this.state.votes) ? this.state.votes : [])
					.map((vote) => Number(vote.voter_seat))
				seats.forEach((seat) => {
					const seatIndex = Number(seat.seatIndex)
					if (alive.length && !alive.includes(seatIndex)) {
						tags[String(seatIndex)] = { text: '已淘汰', tone: 'danger' }
						return
					}
					if (
						this.state.phase === 'vote'
						&& this.hasVoted
						&& Number(this.myVoteTarget) === seatIndex
					) {
						tags[String(seatIndex)] = { text: '你投的', tone: 'win' }
						return
					}
					// 投票阶段把「谁已经投过」直接标在席位上，不用点开列表也能看全
					if (this.state.phase === 'vote' && votedSeats.includes(seatIndex)) {
						tags[String(seatIndex)] = { text: '已投票', tone: 'normal' }
					}
				})
				return tags
			},
			stageTitle() {
				if (!this.room) {
					return ''
				}
				if (this.room.status === 'waiting') {
					return `等待开局（${this.playerCount}/${this.room.maxPlayers} 人）`
				}
				const phaseMap = {
					assign: '正在分配身份',
					speak: `第 ${this.state.round || 1} 轮 · 轮流描述`,
					vote: `第 ${this.state.vote_round || 1} 轮投票`,
					// 局序号（第几局）只在底部结算信息行里说，这里不重复
					settled: '本局已结束'
				}
				return phaseMap[this.state.phase] || '对局进行中'
			},
			stageDesc() {
				if (!this.room) {
					return ''
				}
				if (this.room.status === 'waiting') {
					return `至少 ${MIN_PLAYERS} 人才能开始，房主可以先把房间号发出去`
				}
				if (this.state.phase === 'speak') {
					return '用自己的话描述手中的词，太直接会被卧底抓到'
				}
				if (this.state.phase === 'vote') {
					return '选出你认为是卧底的人，得票最多者出局'
				}
				if (this.state.phase === 'settled') {
					return '战绩已保存，累计分保留到下一局'
				}
				return '准备好了，马上开始'
			},
			/**
			 * 房间内是否露出广告位：只在对局未进行时显示。
			 * 发言 / 投票阶段内容区是操作区（点席位、确认投票），
			 * 多一块广告会把按钮推走，容易误触，所以整段对局中都隐藏。
			 */
			showRoomAd() {
				if (!this.room) {
					return false
				}
				return this.room.status === 'waiting' || this.state.phase === 'settled'
			},
			connText() {
				if (this.connMode === 'push') {
					return '实时连接'
				}
				return this.connStatus === 'unavailable' ? '轮询同步' : '连接中'
			},
			connTone() {
				if (this.connMode === 'push') {
					return 'ok'
				}
				return this.connStatus === 'unavailable' ? 'warn' : 'pending'
			},
			/**
			 * 连接状态标签的样式。uni-tag 自带色板是冷色，这里按 connTone 覆盖回项目暖色主题
			 * （ok 绿 / warn 黄 / pending 灰），避免出现与主题不搭的默认蓝绿。
			 */
			connStyle() {
				const TONES = {
					ok: { bg: 'rgba(var(--noir-green-rgb), 0.14)', border: 'rgba(var(--noir-green-rgb), 0.42)', color: 'var(--noir-green)' },
					warn: { bg: 'rgba(var(--noir-gold-rgb), 0.14)', border: 'rgba(var(--noir-gold-rgb), 0.42)', color: 'var(--noir-gold-soft)' },
					pending: { bg: 'rgba(var(--noir-wash-rgb), 0.06)', border: 'rgba(var(--noir-wash-rgb), 0.14)', color: 'rgba(var(--noir-text-rgb), 0.62)' }
				}
				const tone = TONES[this.connTone] || TONES.pending
				return [
					'display:inline-block',
					`background-color:${tone.bg}`,
					`border-color:${tone.border}`,
					`color:${tone.color}`,
					'font-size:19rpx',
					'font-weight:500',
					'line-height:1.5',
					'padding:4rpx 14rpx',
					'border-radius:999rpx'
				].join(';')
			},
			wordSourceText() {
				return this.wordSource === 'mine' ? '我的词库' : '系统词库'
			},
			result() {
				return (this.room && this.room.result) || null
			},
			iWin() {
				return Boolean(this.result && this.result.iWin)
			},
			resultTitle() {
				if (!this.result) {
					return '本局结束'
				}
				return this.result.winner === 'undercover' ? '卧底获胜' : '平民获胜'
			},
			resultSubtitle() {
				if (!this.result) {
					return ''
				}
				return `平民词「${this.result.civilianWord}」 / 卧底词「${this.result.undercoverWord}」`
			},
			resultLines() {
				if (!this.result) {
					return []
				}
				return [
					{ label: '你的身份', value: this.result.myRole === 'undercover' ? '卧底' : '平民', highlight: true },
					{ label: '卧底人数', value: `${(this.result.undercoverSeats || []).length} 人` },
					{ label: '进行轮次', value: `${this.result.rounds || 1} 轮` },
					{
						label: '你的结果',
						value: this.iWin ? '获胜 +10 分' : '失败',
						highlight: this.iWin
					}
				]
			},
			resultPlayers() {
				if (!this.result || !this.room) {
					return []
				}
				const undercoverSeats = (this.result.undercoverSeats || []).map(Number)
				const eliminatedSeats = (this.result.eliminatedSeats || []).map(Number)
				return (this.room.seats || []).map((seat) => {
					const seatIndex = Number(seat.seatIndex)
					const isUndercover = undercoverSeats.includes(seatIndex)
					return {
						nickname: seat.nickname,
						avatarUrl: seat.avatarUrl,
						roleText: isUndercover
							? '卧底'
							: (eliminatedSeats.includes(seatIndex) ? '平民 · 已淘汰' : '平民'),
						scoreText: isUndercover ? '卧' : '民',
						result: isUndercover ? 'win' : 'lose',
						isSelf: seatIndex === this.mySeat
					}
				})
			},
			resultTips() {
				if (!this.result) {
					return ''
				}
				return this.iWin ? '这局表现不错，战绩已保存。' : '再来一局，换个词试试运气。'
			},
			/** 我的累计分（结算信息行用）：不在座位里返回 null → 这段不显示 */
			myScore() {
				const seats = Array.isArray(this.room && this.room.seats) ? this.room.seats : []
				const seat = seats.find((item) => Number(item.seatIndex) === Number(this.mySeat))
				return seat ? Number(seat.score || 0) : null
			},
			/**
			 * 结算后底部信息行：第几局 + 本局胜负 + 我的累计分。
			 * 一房多局之后，「第几局」和「累计多少分」是结算当下最该看到的两条信息。
			 */
			settledInfoText() {
				const parts = []
				const round = Number(this.room && this.room.round ? this.room.round : 0)
				parts.push(round > 0 ? `第 ${round} 局结束` : '本局结束')
				if (this.result) {
					parts.push(this.iWin ? '你赢了' : '你输了')
				}
				if (this.myScore !== null) {
					parts.push(`累计 ${this.myScore} 分`)
				}
				return parts.join(' · ')
			},
			/**
			 * 是否在席位上显示累计分：**第 2 局起**或**已结算**才显示 ——
			 * 第一局刚开始时全是「0 分」，显示出来只是噪音。
			 */
			showSeatScore() {
				if (this.state.phase === 'settled') {
					return true
				}
				return Number(this.room && this.room.round ? this.room.round : 0) > 1
			}
		},
		onLoad(options = {}) {
			this.ensureAppStateStore()

			// 分享卡片 / 外部链接直接落地本页时，微信**不经过** uni 路由 API，
			// hh-router-guard 与 auth-guard 的 addInterceptor 都拦不到（冷启动入口）。
			// 所以这里自己判断一次：未登录 → redirectTo 登录页并带上回跳地址，
			// 登录成功后登录页会 redirect 回本页（roomCode / roomId 原样保留），
			// onLoad 再跑一遍 —— 此时已登录，正常进房。
			// ⚠️ 必须放在「规则弹窗」之前：否则未登录访客也会被 markRulesSeen，登录回来就看不到玩法说明了。
			// ⚠️ onlyWithEntryParams：从大厅点进来（无房号）时不抢跳转，保留页面原有的就地登录弹窗。
			if (!requirePageLogin({
				route: ROOM_PATH,
				options,
				isLoggedIn: this.isLoggedIn,
				onlyWithEntryParams: true
			})) {
				return
			}

			this.refreshNavBar()
			this.loadLocalLastSeenSeq()

			if (!hasSeenRules(GAME_TYPE)) {
				this.rulesVisible = true
				markRulesSeen(GAME_TYPE)
			}

			const roomId = String(options.roomId || '').trim()
			const roomCode = String(options.roomCode || '').trim()

			if (roomId) {
				this.enterRoom({ roomId })
				return
			}
			if (roomCode) {
				this.enterRoom({ roomCode })
				return
			}

			// 没带房号（冷启动 / 大厅点玩法名）：这个账号还有没结束的房间就直接续上。
			// ⚠️ 必须排在两个 return 之后：enterRoom 是异步的，上面分支此刻 `this.roomId` 还是空的，
			// 不提前 return 会并发再去 join 另一间房。
			this.autoEnterUnfinishedRoom()
		},
		onReady() {
			// 首帧：进房分支的 DOM 还没稳定，主动量一次悬浮栏高度
			this.measureOpBar()
		},
		onPageScroll(e) {
			this.scrollTop = e && e.scrollTop ? e.scrollTop : 0
		},
		onShow() {
			this.refreshNavBar()
			// 回到前台时重测一次：iPad 分屏 / 旋转会改窗口宽度，按钮换行数会变
			this.measureOpBar()
			if (this.sync) {
				this.sync.resume()
			}
		},
		onResize() {
			// 旋转 / 分屏改变窗口宽度 → 悬浮栏内按钮可能换行，高度要重新量
			this.refreshNavBar()
			this.measureOpBar()
		},
		onHide() {
			if (this.sync) {
				this.sync.pause()
			}
			this.persistActiveRoom()
		},
		onUnload() {
			// 只写缓存、**不退房**：系统返回 / 侧滑 = 返回大厅（可「继续对局」回来）。
			// 显式退出过的（roomExited）在这里只会被清掉，不会写回。
			this.persistActiveRoom()
			if (this.robotFallbackTimer) {
				clearTimeout(this.robotFallbackTimer)
				this.robotFallbackTimer = null
			}
			if (this.sync) {
				this.sync.stop()
				this.sync = null
			}
		},
		onShareAppMessage() {
			const roomCode = this.room ? this.room.roomCode : ''
			return {
				title: roomCode
					? `谁是卧底｜房间号 ${roomCode}，快来一起玩`
					: '恋人手札｜谁是卧底',
				path: roomCode
					? `${ROOM_PATH}?roomCode=${roomCode}`
					: '/pages/game/index'
			}
		},
		methods: {
			refreshNavBar() {
				const next = getNavBarMetrics()
				const current = this.navBar
				if (
					current
					&& current.statusBarHeight === next.statusBarHeight
					&& current.barHeight === next.barHeight
					&& current.leftInset === next.leftInset
					&& current.rightInset === next.rightInset
				) {
					return
				}
				this.navBar = next
			},
			/**
			 * 实测悬浮操作栏高度，写进 `opBarHeight`，用来给内容区留等高空白。
			 *
			 * 量的对象是**外层 `.uc-op-bar`**（不是 `.uc-op-bar__inner`）——
			 * 这样底部安全区（`env(safe-area-inset-bottom)` 撑出的 padding）已经算在里面，
			 * 留白与栏严丝合缝，**不需要在 JS 里再算一遍安全区**。
			 *
			 * 为什么必须实测：操作区内容**随阶段剧烈变化** ——
			 * waiting 是「加机器人/解散」+「开始游戏」，speak 是「输入框 + 跳过」，
			 * vote 是「提示 + 确认投票」，settled 是两颗按钮。写死一个值必然有一头被压住。
			 *
			 * 时机：DOM 变化后（`$nextTick`）再量；每次快照、每次 onShow/onResize 都要重量。
			 */
			measureOpBar() {
				this.$nextTick(() => {
					try {
						if (typeof uni.createSelectorQuery !== 'function') {
							return
						}
						uni.createSelectorQuery()
							.select('.uc-op-bar')
							.boundingClientRect((rect) => {
								const height = rect && rect.height ? Number(rect.height) : 0
								if (height > 0 && Math.abs(height - this.opBarHeight) > 0.5) {
									this.opBarHeight = height
								}
							})
							.exec()
					} catch (error) {
						// 量不到就用 OP_BAR_FALLBACK_HEIGHT（已在 data 里给了初值）
					}
				})
			},
			ensureAppStateStore() {
				if (!this.appStateStore) {
					this.appStateStore = useAppStateStore()
				}
				return this.appStateStore
			},
			loadLocalLastSeenSeq() {
				const uid = this.currentUid
				const local = uid ? getActiveRoom(uid) : null
				this.lastSeenSeq = local && local.gameType === GAME_TYPE ? Number(local.lastSeenSeq || 0) : 0
			},
			persistActiveRoom() {
				const uid = this.currentUid
				if (!uid) {
					return
				}
				// settled 也保留：一房多局，结算后重进要能回到房间等下一局。
				// 但「已退出房间」（roomExited）只能清、不能写 —— 显式退房后 onUnload 会紧接着触发，
				// 不挡住的话会把刚清掉的房间原样写回缓存，大厅又出现一张点不进去的「继续对局」。
				if (this.roomExited || !this.room) {
					clearActiveRoom(uid)
					return
				}
				saveActiveRoom(uid, {
					roomId: this.room.roomId,
					gameType: GAME_TYPE,
					roomCode: this.room.roomCode,
					version: this.room.version,
					lastSeenSeq: this.lastSeenSeq
				})
			},
			/** 标记「已不在房间」：清活跃房缓存，并阻止 onUnload 把房间写回来 */
			markRoomExited() {
				this.roomExited = true
				clearActiveRoom(this.currentUid)
			},
			/**
			 * 座位号归一：非数字 / NaN / 负数 / 空值 一律回 -1。
			 * ⚠️ 别用 `Number(x) < 0` 当守卫（`NaN < 0` 恒 false）；
			 * ⚠️ `Number(null)`/`Number('')`/`Number(false)` 都是 **0** → 必须显式挡掉「没有值」。
			 */
			toSeatIndex(value) {
				if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
					return -1
				}
				const num = Number(value)
				return Number.isFinite(num) && num >= 0 ? Math.floor(num) : -1
			},
			seatName(seatIndex) {
				const target = this.toSeatIndex(seatIndex)
				const seats = Array.isArray(this.room && this.room.seats) ? this.room.seats : []
				const seat = seats.find((item) => this.toSeatIndex(item.seatIndex) === target)
				if (seat) {
					return seat.nickname || `座位${target + 1}`
				}
				return target >= 0 ? `座位${target + 1}` : '其他玩家'
			},
			/** 该座位是不是机器人（服务端已按 uid 前缀兜底，这里只读下发字段） */
			seatIsRobot(seatIndex) {
				const seats = Array.isArray(this.room && this.room.seats) ? this.room.seats : []
				const seat = seats.find((item) => Number(item.seatIndex) === Number(seatIndex))
				return Boolean(seat && seat.isRobot)
			},
			/**
			 * 某一轮投票归档的结果文案。
			 * 数据来自 `state.vote_history`（服务端在 resolveAfterVote 里落的快照）。
			 */
			voteResultText(record = {}) {
				const eliminated = Number(record.eliminated_seat)
				if (record.tie || !Number.isInteger(eliminated) || eliminated < 0) {
					return '本轮平票，没有人被淘汰'
				}
				return `${this.seatName(eliminated)} 被淘汰出局`
			},
			/**
			 * 返回键（‹）= 返回大厅，**不真正退房**。
			 *
			 * 页面返回是随手操作，不能当成退房：这里只离开页面，并把活跃房写进本地缓存，
			 * 大厅「继续对局」能原样回来（对局中尤其重要 —— 误触返回不该丢掉本局席位）。
			 * Android 系统返回 / iOS 侧滑同样走这条路（onUnload 只 persist，不静默退房）。
			 * **真正退房只走两个入口**：本页「退出」按钮、结算弹窗「返回大厅」。
			 */
			handleBack() {
				if (this.room) {
					this.persistActiveRoom()
				}
				const pages = getCurrentPages()
				if (pages && pages.length > 1) {
					uni.navigateBack()
					return
				}
				this.handleBackToHall()
			},
			/**
			 * 结算弹窗「返回大厅」：**真正退房**再回大厅。
			 * 用户点的是明确的「返回大厅」按钮（不是随手返回），且结算后退出没有代价 ——
			 * 直接退，不弹确认。
			 */
			leaveRoomAndBack() {
				this.doLeaveRoom()
			},
			/** 退出房间的二次确认（「退出」按钮与对局中的返回共用同一段文案） */
			confirmLeaveRoom() {
				uni.showModal({
					title: '退出房间',
					content: this.buildLeaveConfirmText(),
					confirmText: '退出',
					confirmColor: getThemeCoral(),
					success: (res) => {
						if (res.confirm) {
							this.doLeaveRoom()
						}
					}
				})
			},
			/** 退出确认文案：房主提示可能解散，对局中提示放弃本局（两条都成立时都要说） */
			buildLeaveConfirmText() {
				const playing = Boolean(this.room && this.room.status === 'playing')
				if (playing) {
					return this.isHost
						? '对局进行中，退出将放弃本局；退出后房间里若只剩机器人或只有 1 个人，房间会自动解散。确定退出吗？'
						: '对局进行中，退出将放弃本局，确定吗？'
				}
				if (this.isHost) {
					return '退出后房间里若只剩机器人或只有 1 个人，房间会自动解散。确定退出吗？'
				}
				return '确定要退出房间吗？'
			},
			handleBackToHall() {
				this.resultVisible = false
				navigateToTab('game')
			},
			handleWordBankChange() {
				uni.showToast({
					title: '词库已更新',
					icon: 'none'
				})
			},
			handlePickWord(item) {
				this.wordSource = 'mine'
				this.selectedWordId = item.wordId
				this.wordEditorVisible = false
			},
			/** uni-number-box 的 change 回传的是**绝对值**（不是增量），这里做一次范围收敛 */
			handleMaxPlayersChange(next) {
				const value = Math.min(
					this.maxPlayersLimit,
					Math.max(this.minPlayers, Number(next) || this.minPlayers)
				)
				if (value === this.maxPlayers) {
					return
				}
				this.maxPlayers = value
			},
			handleJoinCodeInput(event = '') {
				// fui-input 的 input 事件回传原始字符串（不是 event.detail.value），与 resolveInputText 同口径
				const value = this.resolveInputText(event)
				this.joinCode = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
			},
			requireLogin() {
				if (this.isLoggedIn) {
					return true
				}
				openLoginModal({
					reason: '联机游戏需要先完成微信登录'
				})
				return false
			},
			async handleCreateRoom() {
				if (!this.requireLogin() || this.creating) {
					return
				}
				this.creating = true
				uni.showLoading({
					title: '创建中',
					mask: true
				})
				try {
					const result = assertGameResult(
						await getGameApi().createRoom({
							gameType: GAME_TYPE,
							maxPlayers: this.maxPlayers
						}),
						'创建房间失败'
					)
					this.applySnapshot(result.data, { source: 'local', changed: true, reset: true })
					this.startSync()
				} catch (error) {
					uni.showToast({
						title: error.message || '创建房间失败',
						icon: 'none'
					})
				} finally {
					this.creating = false
					uni.hideLoading()
				}
			},
			async handleJoinRoom() {
				if (!this.requireLogin()) {
					return
				}
				const roomCode = String(this.joinCode || '').trim()
				if (roomCode.length !== 6) {
					uni.showToast({
						title: '请输入 6 位房间号',
						icon: 'none'
					})
					return
				}
				await this.enterRoom({ roomCode })
			},
			/**
			 * 没带房号进来（冷启动、从大厅点玩法名、从别的页面返回）时：
			 * **这个账号要是有没结束的房间，就直接进去**，不用再去大厅点一次「继续对局」。
			 *
			 * 判定交给 `resolveUnfinishedRoom`（服务端为准 + 本地缓存兜底），
			 * 只认当前玩法（拿着斗地主的房间进卧底页没有意义）。
			 * 进房用 silent 模式：房间已被回收时安静地清缓存留在本页，不弹错、也不把人踢回大厅。
			 */
			async autoEnterUnfinishedRoom() {
				if (!this.isLoggedIn || this.room || this.roomId || this.autoEntering) {
					return
				}
				this.autoEntering = true
				try {
					const brief = await resolveUnfinishedRoom({
						gameType: GAME_TYPE,
						uid: this.currentUid,
						fetchRemote: async () => {
							const result = await getGameApi().getActiveRoom()
							if (!result || (result.errCode && result.errCode !== 0)) {
								throw new Error((result && result.errMsg) || '获取进行中的对局失败')
							}
							return (result.data && result.data.room) || null
						}
					})
					if (!brief || !brief.roomId || this.room || this.roomId) {
						return
					}
					await this.enterRoom({ roomId: brief.roomId }, { silent: true })
				} finally {
					this.autoEntering = false
				}
			},
			/**
			 * 进房。`options.silent = true` 用于「自动续局」：
			 * 不弹 loading、失败也不弹 toast / 不踢回大厅（房间已被回收时只是清掉本地缓存）。
			 */
			async enterRoom(payload = {}, options = {}) {
				if (!this.requireLogin()) {
					return
				}
				const silent = options.silent === true
				if (!silent) {
					uni.showLoading({
						title: '进入房间',
						mask: true
					})
				}
				try {
					const result = assertGameResult(
						await getGameApi().joinRoom(payload),
						'进入房间失败'
					)
					this.applySnapshot(result.data, { source: 'local', changed: true, reset: true })
					this.startSync()
				} catch (error) {
					const code = String((error && error.errCode) || '')
					if (silent) {
						// 自动续局失败（房间已结束 / 已解散 / 自己已被移出）：清掉死缓存，安静留在本页
						if (payload.roomId) {
							this.markRoomExited()
						}
						return
					}
					uni.showToast({
						title: (error && error.message) || '进入房间失败',
						icon: 'none'
					})
					// 房间没了 / 自己已不在房间里：本地缓存里的「继续对局」已经是张死卡片，
					// 先清掉再回大厅，否则大厅会一直挂着一个点不进去的入口。
					if (code === 'love-note-game-room-not-found' || code === 'love-note-game-not-in-room') {
						if (payload.roomId) {
							this.markRoomExited()
						}
						setTimeout(() => this.handleBackToHall(), 1200)
					}
				} finally {
					if (!silent) {
						uni.hideLoading()
					}
				}
			},
			startSync() {
				if (!this.roomId) {
					return
				}
				if (this.sync) {
					this.sync.setVersion(this.room ? this.room.version : 0)
					return
				}
				this.sync = createRoomSync({
					roomId: this.roomId,
					onUpdate: (payload, meta) => this.applySnapshot(payload, meta),
					onError: (error, info) => this.handleSyncError(error, info),
					onStatusChange: (status) => {
						this.connMode = status.mode
						this.connStatus = status.pushReady ? 'connected' : 'pending'
					}
				})
				this.sync.setVersion(this.room ? this.room.version : 0)
				this.sync.start()
			},
			handleSyncError(error = {}, info = {}) {
				if (info.fatal) {
					uni.showModal({
						title: '对局已结束',
						content: error.message || '房间不存在或已关闭',
						showCancel: false,
						success: () => {
							this.markRoomExited()
							this.handleBackToHall()
						}
					})
					return
				}
				if (info.retryDelay) {
					this.connStatus = 'error'
				}
			},
			applySnapshot(payload = {}, meta = {}) {
				if (!payload) {
					return
				}
				// 先校时：即使本次没有 room（changed:false 的零成本响应），也要刷新时钟偏移
				if (payload.serverTime) {
					this.serverOffset = Number(payload.serverTime) - Date.now()
				}
				if (!payload.room) {
					return
				}

				const previousVersion = this.room ? Number(this.room.version) : -1
				const nextVersion = Number(payload.version || 0)

				if (meta.reset && this.sync) {
					// 本地游标超前 / 房间被重建 → 丢弃全部临时态
					this.selectedSeat = -1
					this.speakText = ''
				}

				if (!payload.changed && nextVersion === previousVersion) {
					return
				}

				const room = payload.room
				this.room = room
				this.answer = room.answer || {}
				this.state = room.state || {}
				// 云端构建号变了就打一条日志：排查「客户端新版 / 云端旧版」时看这一行
				if (room.serverBuild && room.serverBuild !== this.loggedServerBuild) {
					this.loggedServerBuild = room.serverBuild
					console.log('[game] server build =', room.serverBuild, '| room version =', room.version)
				}
				// 玩法属性来自 room.props（服务端已保证字段齐全）
				const roomProps = room.props && typeof room.props === 'object' ? room.props : {}
				// 卧底人数输入框始终以房间属性为准，冲掉上次失败可能留下的脏值
				this.undercoverCountInput = Number(roomProps.undercoverCount || 1)
				// 聚会模式同理（只有显式 false 才算关闭）
				this.partyModeInput = roomProps.partyMode !== false
				if (this.sync) {
					this.sync.setVersion(nextVersion)
				}

				// 轮次变化时清掉旧的输入与选中
				if (this.state.phase !== 'vote') {
					this.selectedSeat = -1
					this.voteTarget = -1
				}
				if (this.state.current_speaker_seat !== this.mySeat || this.state.phase !== 'speak') {
					this.speakText = ''
				}

				this.notifyAutoActions()
				this.persistActiveRoom()

				if (this.state.phase === 'settled' && !this.resultShown) {
					this.resultShown = true
					this.resultVisible = true
					// 不再清活跃房：一房多局，结算后留在房间，重进也能回来等下一局
				}
				if (this.state.phase !== 'settled') {
					this.resultShown = false
				}

				// 自己的票已经落库 → 清掉自检标记，避免重复提示
				if (this.hasVoted) {
					this.voteTarget = -1
				}

this.ensureRobotVotes()
			this.verifyMyVote()
			// 阶段切换会改变悬浮操作栏里的节点数量（waiting 四块 → speak 两块 → settled 两颗按钮），
			// 所以每次快照都要重量一次，否则内容区留白会跟栏高对不上。
			this.measureOpBar()
		},
			/**
			 * 兜底推进机器人投票（两道，按「依赖服务端新版 → 不依赖」排序）。
			 *
			 * 正常情况下「真人投票」这个请求里服务端就会顺手让机器人跟投（见 service/game.js
			 * 的 advanceRobotSeats）。但万一那一步没生效，房间就会卡在「真人投完了、机器人一动不动」。
			 *
			 *   第一道：带 `force` 调 syncRoom —— 服务端新版会跳过「version 未变」的早退去推进；
			 *   第二道：**不依赖任何新参数**地调 getRoom —— `getRoom` 在任何服务端版本里都会跑一遍
			 *          `resolveTimersUntilStable`（机器人推进就在里面）。这道是给「云端函数还没更新」
			 *          准备的：旧版 syncRoom 会忽略 force 直接早退，但 getRoom 一定走推进逻辑。
			 *
			 * 按 version 去重，同一个版本只会补一次，加 800ms 延迟等第一道先回来，不会形成循环。
			 */
			ensureRobotVotes() {
				if (!this.sync || !this.room || this.room.status !== 'playing') {
					return
				}
				if (!this.pendingRobotVotes.length) {
					return
				}
				const version = Number(this.room.version || 0)
				if (this.forcedRobotVersion === version) {
					return
				}
				this.forcedRobotVersion = version
				this.sync.syncNow({ force: true })
				this.scheduleRobotFallback(version)
			},
			/** 第二道兜底：getRoom 不依赖 force，任何服务端版本都会推进一次 */
			scheduleRobotFallback(version) {
				if (this.robotFallbackTimer) {
					clearTimeout(this.robotFallbackTimer)
				}
				this.robotFallbackTimer = setTimeout(async () => {
					this.robotFallbackTimer = null
					if (!this.room || this.room.status !== 'playing') {
						return
					}
					if (!this.pendingRobotVotes.length) {
						return
					}
					// 版本已经变了 → 第一道生效了，不用再补
					if (Number(this.room.version || 0) !== Number(version)) {
						return
					}
					try {
						const result = await getGameApi().getRoom({ roomId: this.roomId })
						if (result && result.errCode === 0 && result.data && result.data.room) {
							this.applySnapshot(result.data, { source: 'local', changed: true })
						}
					} catch (error) {
						console.warn('robot fallback getRoom failed', error)
					}
				}, 800)
			},
			notifyAutoActions() {
				const picked = pickNewAutoActions({
					autoActions: this.state.auto_actions || [],
					lastSeenSeq: this.lastSeenSeq,
					mySeat: this.mySeat
				})
				if (picked.maxSeq > this.lastSeenSeq) {
					this.lastSeenSeq = picked.maxSeq
				}
				if (picked.message) {
					uni.showToast({
						title: picked.message,
						icon: 'none',
						duration: 2600
					})
				}
			},
			handleSelectSeat(seatIndex) {
				// 投票阶段：选中要淘汰的人
				if (this.canVote) {
					this.selectedSeat = seatIndex === this.selectedSeat ? -1 : seatIndex
					return
				}
				// 等待阶段：房主点席位可移出玩家
				if (this.canKick && Number(seatIndex) !== this.mySeat) {
					this.handleKickSeat(seatIndex)
				}
			},
			handleSpeakInput(event = '') {
				this.speakText = this.resolveInputText(event)
			},
			/**
			 * 把 fui-input 的 input 事件值规整成纯字符串。
			 *
			 * ⚠️ fui-input 的 `input` 事件回传的是**原始字符串**（组件里 `this.$emit('input', value)`），
			 * **不是**原生 input 的 `{ detail: { value } }` 结构。
			 * 早期写法 `event.detail.value` 会拿到 undefined → speakText 恒为 ''，
			 * 表现为「输入框明明有字，点发送却提示『先写一句描述』」。
			 *
			 * 为兼容三种可能的形状（纯字符串 / { detail: { value } } / { detail: '字符串' }），
			 * 逐层剥壳，与 `pages/plan/list.vue` 的 `resolveInputValue` 同一口径。
			 */
			resolveInputText(value = '') {
				if (value && typeof value === 'object') {
					value = value.detail
				}
				if (value && typeof value === 'object') {
					value = value.value
				}
				return value === null || value === undefined ? '' : String(value)
			},
			async runRoomAction(action, payload = {}, { successText = '' } = {}) {
				try {
					const result = assertGameResult(
						await getGameApi()[action](Object.assign({ roomId: this.roomId }, payload)),
						'操作失败'
					)
					if (result.data && result.data.room) {
						this.applySnapshot(result.data, { source: 'local', changed: true })
					} else if (this.sync) {
						await this.sync.syncNow()
					}
					if (successText) {
						uni.showToast({
							title: successText,
							icon: 'none'
						})
					}
				} catch (error) {
					if (error.errCode === 'love-note-game-version-conflict') {
						if (this.sync) {
							await this.sync.syncNow()
						}
						uni.showToast({
							title: '手慢了，牌桌状态已更新',
							icon: 'none'
						})
						return
					}
					uni.showToast({
						title: error.message || '操作失败',
						icon: 'none'
					})
				}
			},
			handleStart() {
				if (!this.canStart) {
					const reason = this.startBlockReason || `至少 ${MIN_PLAYERS} 人才能开始`
					uni.showToast({
						title: reason,
						icon: 'none'
					})
					return
				}
				this.runRoomAction('undercoverStart', {
					wordSource: this.selectedWordId ? 'mine' : this.wordSource
				})
			},
			/** 结算后房主点「再来一局」：重新分配卧底 + 重新抽词，直接开新局 */
			handleRematch() {
				this.runRoomAction('rematch', {
					wordSource: this.selectedWordId ? 'mine' : this.wordSource
				})
			},
			/**
			 * 卧底人数变更（uni-number-box 回传绝对值）。
			 *
			 * uni-number-box 是「先自己显示新值、再抛 change」，服务端拒绝时界面会跟房间状态脱节，
			 * 所以这里维护一个镜像值 `undercoverCountInput`：先乐观更新，拿到服务端结果后再以
			 * 房间的权威值（`undercoverSetting`）为准回滚。
			 */
			async handleUndercoverCountChange(next) {
				const fallback = Number(this.undercoverSetting || 1)
				const value = Math.min(2, Math.max(1, Number(next) || fallback))
				this.undercoverCountInput = value

				if (!this.isHost || !this.room || this.room.status !== 'waiting') {
					this.undercoverCountInput = fallback
					return
				}
				if (value === fallback) {
					return
				}

				// runRoomAction 内部已把失败 toast 掉；成功时它也会刷新快照
				await this.runRoomAction('setUndercoverCount', { count: value }, {
					successText: `卧底人数已设为 ${value} 个`
				})
				// 以服务端状态为准：成功=新值，失败=旧值
				this.undercoverCountInput = Number(this.undercoverSetting || fallback)
			},
			/**
			 * 聚会模式开关（原生 switch，change 回传 { value: Boolean }）。
			 * 和卧底人数同理：switch 会先自己切过去，服务端拒绝时必须回滚，
			 * 所以用 `partyModeInput` 做镜像，并以房间的 `partyModeOn` 为权威值。
			 * ⚠️ 仅房主可改：控件只给房主渲染（模板 v-if="isHost"），这里再兜一层。
			 */
			async handlePartyModeChange(event = {}) {
				const detail = event.detail || event
				const next = detail.value === undefined ? !this.partyModeInput : Boolean(detail.value)
				const fallback = this.partyModeOn
				this.partyModeInput = next

				if (!this.isHost) {
					this.partyModeInput = fallback
					uni.showToast({
						title: '只有房主可以修改聚会模式',
						icon: 'none'
					})
					return
				}
				if (!this.room || this.room.status !== 'waiting') {
					this.partyModeInput = fallback
					return
				}
				if (next === fallback) {
					return
				}

				// runRoomAction 内部已把失败 toast 掉；成功时它也会刷新快照
				await this.runRoomAction('setPartyMode', { enabled: next }, {
					successText: next ? '已开启聚会模式' : '已关闭聚会模式'
				})
				this.partyModeInput = this.partyModeOn
			},
			handleSpeak() {
				const text = String(this.speakText || '').trim()
				if (!text) {
					uni.showToast({
						title: '先写一句描述',
						icon: 'none'
					})
					return
				}
				this.speakText = ''
				this.runRoomAction('undercoverSpeak', { text })
			},
			handleSkipSpeak() {
				this.runRoomAction('undercoverSkipSpeak', {}, { successText: '已跳过本次发言' })
			},
			handleVote() {
				if (this.selectedSeat < 0) {
					uni.showToast({
						title: '先点上方头像选择要淘汰的人',
						icon: 'none'
					})
					return
				}
				const target = this.selectedSeat
				this.selectedSeat = -1
				this.voteTarget = target
				this.runRoomAction('undercoverVote', { targetSeat: target }, { successText: '投票成功' })
			},
			/**
			 * 投票结果自检：投完还轮到我投（说明这一票没落库），补一次刷新再提示重试。
			 * 服务端已经在 castVoteForSeat 里做了「原子追加失败 → 乐观锁兜底」，
			 * 这里只兜「两条路都没写成」的极端情况，避免用户以为投了、其实没投。
			 */
			verifyMyVote() {
				if (!this.room || this.room.status !== 'playing') {
					return
				}
				if (this.state.phase !== 'vote') {
					return
				}
				if (this.hasVoted || this.myVoteTarget >= 0) {
					return
				}
				if (this.voteTarget < 0) {
					return
				}
				uni.showToast({
					title: '投票没提交成功，请再点一次',
					icon: 'none'
				})
				if (this.sync) {
					this.sync.syncNow()
				}
			},
			handleAddRobot() {
				if (!this.canAddRobot) {
					return
				}
				// envVersion 一并上报，服务端据此判断是否允许（正式环境会直接拒绝）；
				// 移除机器人不用另做入口：房主点机器人席位走的就是 handleKickSeat → kickPlayer
				this.runRoomAction('addRobot', {
					count: 1,
					envVersion: ENV_VERSION
				})
			},
			handleKickSeat(seatIndex) {
				if (!this.isHost || !this.room || this.room.status !== 'waiting') {
					return
				}
				const seats = this.room.seats || []
				const seat = seats.find((item) => Number(item.seatIndex) === Number(seatIndex))
				if (!seat) {
					return
				}
				uni.showModal({
					title: '移出玩家',
					content: `确定把 ${seat.nickname} 移出房间吗？`,
					success: (res) => {
						if (res.confirm) {
							this.runRoomAction('kickPlayer', { seatIndex })
						}
					}
				})
			},
			handleClaimHost() {
				this.runRoomAction('claimHost', {}, { successText: '你已成为房主' })
			},
			handleCloseRoom() {
				// 只有房主能解散（服务端 closeRoom 里有 assertHost，这里先挡一道，别让人点了才发现）
				if (!this.isHost) {
					uni.showToast({
						title: '只有房主可以解散房间',
						icon: 'none'
					})
					return
				}
				uni.showModal({
					title: '解散房间',
					content: '房间会被关闭，所有人都会退出，确定吗？',
					success: (res) => {
						if (!res.confirm) {
							return
						}
						this.runRoomAction('closeRoom', {}).then(() => {
							this.markRoomExited()
							this.handleBackToHall()
						})
					}
				})
			},
			/** 悬浮栏「退出」按钮：始终先确认 */
			handleLeaveRoom() {
				this.confirmLeaveRoom()
			},
			/**
			 * 真正退出房间（退出按钮 / 返回键 / 结算弹窗「返回大厅」最终都落到这里）。
			 * 已经不在房间里（被移出 / 房间解散）也算退出成功 —— 不能把人卡在房间里出不去。
			 */
			async doLeaveRoom() {
				if (this.leavingRoom) {
					return
				}
				this.leavingRoom = true
				uni.showLoading({
					title: '正在退出',
					mask: true
				})
				try {
					const result = assertGameResult(
						await getGameApi().leaveRoom({ roomId: this.roomId }),
						'退出房间失败'
					)
					this.finishLeaveRoom(result)
				} catch (error) {
					const code = String((error && error.errCode) || '')
					if (code === 'love-note-game-not-in-room' || code === 'love-note-game-room-not-found') {
						// 已被移出 / 房间已解散：同样按退出处理，直接回大厅
						this.finishLeaveRoom(null)
						return
					}
					this.leavingRoom = false
					uni.hideLoading()
					uni.showToast({
						title: (error && error.message) || '退出房间失败',
						icon: 'none'
					})
				}
			},
			/** 退房成功后的统一善后：断开同步 → 清缓存（并阻止写回）→ 提示 → 回大厅 */
			finishLeaveRoom(result) {
				// 退出后立刻断开房间同步，免得页面还在拉一个自己已经不在的房间
				if (this.sync) {
					this.sync.stop()
					this.sync = null
				}
				this.markRoomExited()
				uni.hideLoading()
				const data = (result && result.data) || {}
				uni.showToast({
					title: data.closed ? '房间已解散' : '已退出房间',
					icon: 'none'
				})
				setTimeout(() => this.handleBackToHall(), 700)
			},
			handleShareTap() {
				uni.showToast({
					title: '点右上角「···」转发给朋友',
					icon: 'none',
					duration: 2400
				})
			}
		}
	}
</script>

<style>
	.uc-page {
		position: relative;
		box-sizing: border-box;
		min-height: 100vh;
		padding: 0 24rpx 60rpx;
		background: var(--noir-bg);
		overflow: hidden;
	}

	.uc-page__glow {
		position: fixed;
		width: 420rpx;
		height: 420rpx;
		border-radius: 50%;
		filter: blur(80rpx);
		opacity: 0.22;
		z-index: 0;
		pointer-events: none;
	}

	.uc-page__glow--left {
		top: -120rpx;
		left: -140rpx;
		background: var(--noir-coral);
	}

	.uc-page__glow--right {
		top: 300rpx;
		right: -160rpx;
		background: var(--noir-gold);
	}

	.uc-nav-pill {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 52rpx;
		padding: 0 22rpx;
		border-radius: 999rpx;
		border: 1rpx solid rgba(var(--noir-gold-rgb), 0.44);
		background: rgba(var(--noir-gold-rgb), 0.10);
	}

	.uc-nav-pill__txt {
		font-size: 22rpx;
		color: var(--noir-gold-soft);
		white-space: nowrap;
	}

	/* 连接状态标签的样式由 uni-tag 的 customStyle 提供（见 computed connStyle），
	   这里不再保留自定义 pill 类 */

	.uc-layer {
		position: relative;
		z-index: 1;
		padding-top: 18rpx;
	}

	.uc-hero {
		padding: 30rpx 12rpx 36rpx;
		text-align: center;
	}

	.uc-hero__emoji {
		display: block;
		font-size: 96rpx;
		line-height: 1;
	}

	.uc-hero__title {
		display: block;
		margin-top: 22rpx;
		font-size: 40rpx;
		font-weight: 700;
		color: var(--noir-text-strong);
	}

	.uc-hero__desc {
		display: block;
		margin-top: 14rpx;
		font-size: 25rpx;
		line-height: 1.7;
		color: rgba(var(--noir-text-rgb), 0.56);
	}

	.uc-label {
		display: block;
		margin-bottom: 14rpx;
		font-size: 24rpx;
		color: rgba(var(--noir-gold-rgb), 0.76);
	}

	/* 数字步进器改用 uni-number-box；
	   它的 <style> 不是 scoped，所以只能在页面里用 CSS 覆盖**非行内**的属性
	   （background / color 是组件通过 prop 传的行内样式，改不了，只能传暖色 prop）。
	   ⚠️ 该组件只在 value === 1 或 modelValue === 1 时才初始化内部值，
	   所以调用方**只传 :value，绝不能传 :model-value / v-model** ——
	   否则 value 与 modelValue 都不是 1 时，初值会显示成 0。 */
	.uc-numbox {
		height: 72rpx;
		border-radius: 22rpx;
		overflow: hidden;
	}

	.uc-numbox .uni-numbox-btns {
		width: 72rpx;
		height: 72rpx;
		padding: 0;
	}

	/* 圆角显式加在首尾按钮上：不依赖「组件 tag 上的 class 是否会合并到根节点」这一行为 */
	.uc-numbox .uni-numbox__minus {
		border-top-left-radius: 22rpx;
		border-bottom-left-radius: 22rpx;
	}

	.uc-numbox .uni-numbox__plus {
		border-top-right-radius: 22rpx;
		border-bottom-right-radius: 22rpx;
	}

	.uc-numbox .uni-numbox--text {
		margin-bottom: 0;
		font-size: 40rpx;
		font-weight: 700;
		line-height: 1;
	}

	.uc-numbox .uni-numbox__value {
		height: 72rpx;
		margin: 0;
		font-size: 32rpx;
		font-weight: 700;
		text-align: center;
	}

	.uc-numbox-row {
		display: flex;
		align-items: center;
		gap: 16rpx;
	}

	.uc-numbox-row__unit {
		font-size: 26rpx;
		color: rgba(var(--noir-text-rgb), 0.50);
	}

	.uc-word-row {
		margin-top: 30rpx;
	}

	.uc-word-select {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 20rpx 24rpx;
		border-radius: 20rpx;
		background: rgba(var(--noir-surface2-rgb), 0.94);
	}

	.uc-word-select__text {
		font-size: 27rpx;
		color: var(--noir-text-strong);
	}

	.uc-word-select__arrow {
		font-size: 30rpx;
		color: var(--spy-05);
	}

	.uc-actions {
		margin-top: 32rpx;
	}

	.uc-join {
		margin-top: 36rpx;
	}

	.uc-join__row {
		display: flex;
		align-items: center;
		gap: 18rpx;
	}

	.uc-join__btn {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 150rpx;
		height: 84rpx;
		border-radius: 22rpx;
		background: linear-gradient(135deg, var(--poker-68) 0%, var(--noir-coral) 100%);
	}

	.uc-join__btn-text {
		font-size: 28rpx;
		font-weight: 700;
		color: var(--noir-white);
	}

	.uc-link {
		margin-top: 26rpx;
		text-align: center;
	}

	.uc-link__text {
		font-size: 24rpx;
		color: var(--noir-gold);
		text-decoration: underline;
	}

	/* ---------- 房间内 ---------- */

	.uc-room-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20rpx;
		padding: 24rpx 28rpx;
		border-radius: 30rpx;
		background: rgba(var(--noir-surface2-rgb), 0.94);
		box-shadow: 0 16rpx 40rpx rgba(var(--noir-shadow-rgb), 0.42);
	}

	.uc-room-bar__label {
		display: block;
		font-size: 21rpx;
		letter-spacing: 3rpx;
		color: var(--noir-gold);
	}

	.uc-room-bar__code {
		display: block;
		margin-top: 6rpx;
		font-size: 44rpx;
		font-weight: 700;
		letter-spacing: 6rpx;
		color: var(--noir-text-strong);
	}

	.uc-room-bar__actions {
		display: flex;
		gap: 14rpx;
	}

	.uc-room-bar__action {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 14rpx 24rpx;
		border-radius: 999rpx;
		background: rgba(var(--noir-gold-rgb), 0.12);
	}

	.uc-room-bar__action-text {
		font-size: 24rpx;
		color: var(--noir-gold-soft);
	}

	/* 退出是破坏性操作，用描边而不是实底，和「邀请」区分开 */
	.uc-room-bar__action--leave {
		padding: 12rpx 22rpx;
		background: transparent;
		border: 2rpx solid rgba(var(--comp-07-rgb), 0.34);
	}

	.uc-room-bar__action-text--leave {
		color: var(--noir-coral-soft);
	}

	.uc-my-word {
		position: relative;
		margin-top: 22rpx;
		padding: 26rpx 28rpx 24rpx;
		border-radius: 32rpx;
		border: 1.5rpx solid rgba(var(--noir-gold-rgb), 0.34);
		background: linear-gradient(145deg, rgba(var(--noir-gold-rgb), 0.14) 0%, rgba(var(--noir-surface2-rgb), 0.96) 100%);
		box-shadow: 0 18rpx 44rpx rgba(var(--noir-shadow-rgb), 0.46);
		text-align: center;
	}

	.uc-my-word--undercover {
		border-color: rgba(var(--noir-coral-rgb), 0.46);
		background: linear-gradient(145deg, rgba(var(--noir-coral-rgb), 0.18) 0%, rgba(var(--noir-surface2-rgb), 0.96) 100%);
	}

	.uc-my-word__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16rpx;
	}

	.uc-my-word__kicker {
		font-size: 20rpx;
		letter-spacing: 3rpx;
		color: rgba(var(--noir-gold-rgb), 0.78);
	}

	.uc-my-word__badge {
		padding: 4rpx 16rpx;
		border-radius: 999rpx;
		border: 1rpx solid rgba(var(--noir-coral-rgb), 0.40);
		background: rgba(var(--noir-coral-rgb), 0.14);
		display: flex;
	}

	.uc-my-word__badge-txt {
		font-size: 20rpx;
		font-weight: 600;
		color: var(--noir-coral-light);
	}

	.uc-my-word__value {
		display: block;
		margin: 26rpx 0 22rpx;
		font-family: "Songti SC", "STSong", "Noto Serif SC", Georgia, serif;
		font-size: 64rpx;
		font-weight: 600;
		letter-spacing: 8rpx;
		line-height: 1.15;
		color: var(--noir-text-strong);
	}

	.uc-my-word__value--hidden {
		font-size: 40rpx;
		letter-spacing: 12rpx;
		color: rgba(var(--noir-text-rgb), 0.36);
	}

	.uc-my-word__foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-top: 16rpx;
		border-top: 1rpx solid rgba(var(--noir-wash-rgb), 0.06);
	}

	.uc-my-word__tip {
		font-size: 21rpx;
		color: rgba(var(--noir-text-rgb), 0.46);
	}

	.uc-my-word__toggle {
		font-size: 21rpx;
		color: var(--noir-gold-soft);
	}

	.uc-stage {
		margin-top: 22rpx;
		padding: 20rpx 8rpx;
		text-align: center;
	}

	.uc-stage__title {
		display: block;
		font-size: 30rpx;
		font-weight: 700;
		color: var(--noir-text-strong);
	}

	.uc-stage__desc {
		display: block;
		margin-top: 8rpx;
		font-size: 23rpx;
		color: rgba(var(--noir-text-rgb), 0.50);
	}

	.uc-section-title {
		display: block;
		margin-bottom: 12rpx;
		font-size: 26rpx;
		font-weight: 700;
		color: var(--noir-text-strong);
	}

	/* ============ 对局记录时间线（发言 + 投票按轮次整合） ============ */
	.uc-timeline {
		margin-top: 22rpx;
		padding: 22rpx 26rpx;
		border-radius: 28rpx;
		background: rgba(var(--noir-surface2-rgb), 0.94);
		box-shadow: 0 16rpx 40rpx rgba(var(--noir-shadow-rgb), 0.42);
	}

	.uc-timeline__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16rpx;
	}

	.uc-timeline__title {
		margin-bottom: 0;
	}

	.uc-timeline__hint {
		flex-shrink: 0;
		font-size: 22rpx;
		color: var(--spy-02);
	}

	.uc-timeline__round {
		padding-top: 4rpx;
	}

	/* 轮次之间的分割线 */
	.uc-timeline__divider {
		margin: 20rpx 0 18rpx;
		border-top: 1rpx dashed rgba(var(--noir-wash-rgb), 0.07);
	}

	.uc-timeline__round-head {
		display: flex;
		align-items: center;
		gap: 12rpx;
		margin-bottom: 14rpx;
	}

	.uc-timeline__round-title {
		font-size: 26rpx;
		font-weight: 700;
		color: var(--noir-text-strong);
	}

	.uc-timeline__round-live {
		padding: 0 14rpx;
		border-radius: 999rpx;
		border: 1rpx solid var(--noir-border-coral);
		background: rgba(var(--noir-coral-rgb), 0.16);
		font-size: 18rpx;
		font-weight: 600;
		line-height: 1.8;
		color: var(--noir-coral-light);
	}

	.uc-timeline__block {
		margin-bottom: 18rpx;
	}

	.uc-timeline__block:last-child {
		margin-bottom: 0;
	}

	.uc-timeline__block-title {
		display: block;
		margin-bottom: 8rpx;
		font-size: 22rpx;
		font-weight: 600;
		color: var(--noir-text-muted);
	}

	.uc-timeline__who {
		display: flex;
		align-items: center;
		gap: 8rpx;
		flex-shrink: 0;
	}

	.uc-timeline__name {
		font-size: 25rpx;
		font-weight: 600;
		color: var(--noir-text-strong);
	}

	.uc-timeline__ai {
		padding: 0 8rpx;
		border-radius: 999rpx;
		background: var(--home-06);
		font-size: 17rpx;
		font-weight: 700;
		line-height: 1.7;
		color: var(--noir-white);
	}

	.uc-timeline__mine {
		padding: 0 10rpx;
		border-radius: 999rpx;
		border: 1rpx solid rgba(var(--noir-gold-rgb), 0.36);
		background: rgba(var(--noir-gold-rgb), 0.14);
		font-size: 17rpx;
		font-weight: 600;
		line-height: 1.7;
		color: var(--noir-gold-soft);
	}

	/* 发言：名字与内容同一行内容自动换行 */
	.uc-timeline__speech {
		display: flex;
		align-items: flex-start;
		gap: 12rpx;
		padding: 10rpx 0;
	}

	.uc-timeline__speech-text {
		flex: 1;
		font-size: 25rpx;
		line-height: 1.6;
		color: var(--noir-text);
	}

	/* 投票：名字 → 目标 */
	.uc-timeline__vote {
		display: flex;
		align-items: center;
		gap: 12rpx;
		padding: 11rpx 0;
	}

	.uc-timeline__arrow {
		flex-shrink: 0;
		font-size: 24rpx;
		color: var(--spy-06);
	}

	.uc-timeline__target {
		flex: 1;
		font-size: 25rpx;
		color: var(--noir-coral-soft);
	}

	.uc-timeline__empty {
		padding: 10rpx 0;
	}

	.uc-timeline__empty-text {
		font-size: 23rpx;
		color: var(--spy-02);
	}

	.uc-timeline__pending {
		display: block;
		margin-top: 12rpx;
		font-size: 22rpx;
		color: var(--spy-02);
	}

	/* 本轮结果：现在是独立的一整块（放一轮最上），`--lead` 去掉原 margin-top（已由 block 提供） */
	.uc-timeline__result {
		display: block;
		margin-top: 12rpx;
		padding: 10rpx 16rpx;
		border-radius: 18rpx;
		background: var(--noir-surface-glass);
		font-size: 23rpx;
		color: rgba(var(--noir-gold-rgb), 0.76);
	}

	.uc-timeline__result--lead {
		margin-top: 0;
	}

	/* ============ 悬浮操作栏 ============
	   fixed 在底部，滚动时始终可见可点（原来它跟在内容流里，
	   记录一多就被推到屏幕外，「确认投票」要点半天）。
	   ⚠️ 三条约束：
	   ① **通屏**：`position: fixed` 相对**视口**定位、脱离文档流，父容器 `.uc-page` 的
	      24rpx 左右内边距对 fixed 元素**不生效** —— 所以 `left: 0; right: 0` 就是全宽，
	      `margin` 保持 0 即可。**不要**照抄 navbar 的 `margin: 0 -24rpx`（navbar 是
	      `position: relative` 在文档流里，才需要负 margin 抵消父 padding，两者场景不同）；
	   ② **安全区**：底部 Home 横条会盖住按钮，用 padding-bottom 垫开。
	      写成 4 行回退链（项目口径同 firstui）：普通 18rpx → constant()（老 iOS）
	      → calc(18rpx + constant()) → calc(18rpx + env())（新 iOS/微信 WebView，逐行覆盖）；
	   ③ **z-index**：要高于 `.uc-layer`(1) 与装饰光晕(0)，低于各弹窗组件。 */
	.uc-op-bar {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 20;
		box-sizing: border-box;
		margin: 0;
		padding: 18rpx 24rpx;
		padding-bottom: 18rpx;
		padding-bottom: constant(safe-area-inset-bottom);
		padding-bottom: calc(18rpx + constant(safe-area-inset-bottom));
		padding-bottom: calc(18rpx + env(safe-area-inset-bottom));
		background: rgba(var(--noir-surface2-rgb), 0.94);
		box-shadow: 0 -12rpx 36rpx rgba(var(--noir-shadow-rgb), 0.42);
		/* 顶部一道暖色细线，与内容区分开 */
		border-top: 1rpx solid rgba(var(--noir-wash-rgb), 0.07);
	}

	/* 内容区底部占位：高度 = 悬浮栏实测高度（measureOpBar 写入行内 style）。
	   悬浮栏是 fixed，不占文档流；没有这个占位，最后一条对局记录会被压在栏下面。 */
	.uc-op-holder {
		width: 100%;
	}

	.uc-op {
		margin-top: 0;
	}

	.uc-op__row {
		display: flex;
		gap: 18rpx;
		margin-bottom: 18rpx;
	}

	.uc-op__row .uc-btn {
		flex: 1;
		margin-top: 0;
	}

	/* 行内主按钮（如结算行的「再来一局」）：适度加宽，层级比同排的次要按钮更清楚 */
	.uc-op__row .uc-btn--grow {
		flex: 1.4;
	}

	/* 房主开局前的「卧底人数」设置条 */
	.uc-config {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 18rpx;
		margin-bottom: 20rpx;
		padding: 22rpx 26rpx;
		border-radius: 26rpx;
		background: rgba(var(--noir-surface2-rgb), 0.94);
		box-shadow: 0 10rpx 24rpx rgba(var(--noir-shadow-rgb), 0.42);
	}

	.uc-config__label {
		font-size: 25rpx;
		font-weight: 600;
		color: var(--noir-text-strong);
	}

	.uc-config__unit {
		font-size: 26rpx;
		color: rgba(var(--noir-text-rgb), 0.50);
	}

	/* 聚会模式那行：标签靠左、开关靠右（提示文案 width:100% 会自己落到下一行） */
	.uc-config--spread {
		justify-content: space-between;
	}

	/* 非房主：聚会模式只读状态（控件只给房主渲染） */
	.uc-config__value {
		font-size: 24rpx;
		font-weight: 600;
		color: var(--noir-gold-soft);
	}

	/* 原生 switch 只能靠 transform 缩一点；用 right 原点保证它仍贴着右边 */
	.uc-switch {
		transform: scale(0.82);
		transform-origin: right center;
	}

	.uc-config__warn,
	.uc-config__tip {
		width: 100%;
		font-size: 22rpx;
		line-height: 1.5;
	}

	.uc-config__warn {
		color: var(--spy-01);
	}

	.uc-config__tip {
		color: var(--spy-04);
	}

	.uc-op__hint {
		padding: 24rpx 28rpx;
		border-radius: 24rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-surface-glass);
		text-align: center;
	}

	/* 结算后的信息行：比普通提示更“实”（暖底 + 细边），一眼看到第几局与累计分 */
	.uc-op__hint--result {
		padding: 18rpx 24rpx;
		background: rgba(var(--noir-gold-rgb), 0.12);
		border: 1rpx solid rgba(var(--noir-gold-rgb), 0.34);
		margin-bottom: 18rpx;
	}

	.uc-op__hint-text {
		font-size: 25rpx;
		line-height: 1.6;
		color: rgba(var(--noir-gold-rgb), 0.76);
	}

	.uc-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 90rpx;
		border-radius: 999rpx;
		background: rgba(var(--noir-gold-rgb), 0.12);
	}

	.uc-btn--primary {
		background: var(--noir-btn-gradient);
		box-shadow: 0 14rpx 26rpx rgba(var(--comp-07-rgb), 0.24);
	}

	.uc-btn--disabled {
		opacity: 0.5;
	}

	/* 非房主在结算行的「等房主开下一局」：与按钮同排同高，但虚线 + 微弱暗底，明显不可点 */
	.uc-btn--wait {
		background: var(--noir-glass-1);
		border: 1rpx dashed rgba(var(--noir-gold-rgb), 0.34);
	}

	.uc-btn__text {
		font-size: 29rpx;
		font-weight: 600;
		color: var(--noir-white);
		/* 一行多个按钮时不换行（换行会把按钮顶高、破坏整排对齐） */
		white-space: nowrap;
		overflow: hidden;
	}

	.uc-btn__text--ghost {
		color: var(--noir-gold-soft);
	}

	.uc-btn__text--muted {
		font-weight: 500;
		color: var(--spy-03);
	}

	.uc-speak-input {
		display: flex;
		align-items: center;
		gap: 16rpx;
	}

	.uc-speak-input__btn {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 148rpx;
		height: 88rpx;
		border-radius: 22rpx;
		background: var(--noir-btn-gradient);
	}

	.uc-speak-input__btn-text {
		font-size: 29rpx;
		font-weight: 700;
		color: var(--noir-white);
	}
</style>
