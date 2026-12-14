<template>
	<view class="tab-home">
		<noir-navbar :show-back="false" :transparent="true" :placeholder="false" :border="false" :scroll-top="scrollTop">
			<template #left>
				<view class="th-brand">
					<text class="th-brand__en">LOVENOTE</text>
					<text class="th-brand__cn">恋人手札</text>
				</view>
			</template>
			<template #right>
				<view class="th-theme-btn" @tap="handleOpenTheme">
					<view class="th-theme-btn__grid">
						<view class="th-theme-btn__chip th-theme-btn__chip--1"></view>
						<view class="th-theme-btn__chip th-theme-btn__chip--2"></view>
						<view class="th-theme-btn__chip th-theme-btn__chip--3"></view>
						<view class="th-theme-btn__chip th-theme-btn__chip--4"></view>
					</view>
				</view>
			</template>
		</noir-navbar>

		<!-- ==================== 14 未登录首页 ==================== -->
		<template v-if="!isLoggedIn">
			<view class="gh-hero">
				<image class="th-hero__bg" :src="heroCoverUrl" mode="aspectFill"></image>
				<view class="th-hero__shade gh-hero__shade"></view>
				<view class="th-hero__ember"></view>

				<view class="gh-hero__inner" :style="heroTopStyle">
					<view class="gh-hero__badge">
						<text class="gh-hero__badge-dot"></text>
						<text class="gh-hero__badge-txt">LOVENOTE · 恋人手札</text>
					</view>
					<view class="gh-hero__headline">
						<text class="gh-hero__title">两个人的光阴，</text>
						<text class="gh-hero__title">从今天开始落笔</text>
					</view>
					<text class="gh-hero__desc">登录微信后开启双人共享空间，未绑定也可先记录属于自己的纪念日、照片与愿望。</text>

					<view class="gh-hero__rule"></view>
					<view class="gh-hero__perks">
						<view class="gh-perk">
							<text class="gh-perk__num">4</text>
							<text class="gh-perk__lbl">核心记录模块</text>
						</view>
						<view class="gh-perk gh-perk--sep">
							<text class="gh-perk__num">+1000</text>
							<text class="gh-perk__lbl">绑定首赠心动点</text>
						</view>
						<view class="gh-perk gh-perk--sep">
							<text class="gh-perk__num">100%</text>
							<text class="gh-perk__lbl">双人私密同步</text>
						</view>
					</view>
				</view>
			</view>

			<view class="th-body">
				<!-- AI 聊天回复助手（未登录态突出主推卡，点击后校验登录） -->
				<view
					v-if="aiVisible"
					class="th-ai-card th-ai-card--guest"
					@tap="handleOpenAssistant"
				>
					<image class="th-ai-card__bg" src="/static/images/home/assistant-bg-neutral.png" mode="aspectFit"></image>
					<view class="th-ai-card__glow"></view>
					<view class="th-ai-card__content">
						<view class="th-ai-card__top-bar">
							<view class="th-ai-card__kicker-row">
								<view class="th-ai-card__dot th-ai-card__dot--pulse"></view>
								<text class="th-ai-card__kicker">AI · LOVE TALK</text>
							</view>
							<view class="th-ai-card__badge">
								<text class="th-ai-card__badge-txt">热门主推 · 免费体验</text>
							</view>
						</view>

						<view class="th-ai-card__hero th-ai-card__hero--guest">
							<view class="th-ai-card__copy">
								<text class="th-ai-card__title th-ai-card__title--guest">情侣聊天回复助手</text>
								<text class="th-ai-card__desc th-ai-card__desc--guest">秒懂 TA 的潜台词，温柔 / 幽默 / 真诚 3 种高情商回复一键生成</text>
								<view class="th-ai-card__cta-row">
									<view class="th-ai-card__cta th-ai-card__cta--guest">
										<text class="th-ai-card__cta-txt th-ai-card__cta-txt--guest">立即免费参谋</text>
										<text class="th-ai-card__cta-arr th-ai-card__cta-arr--guest">›</text>
									</view>
									<text class="th-ai-card__cta-hint">登录即用</text>
								</view>
							</view>
							<image class="th-ai-card__bot th-ai-card__bot--guest" :src="assistantBotIcon" mode="aspectFit"></image>
						</view>

						<view class="th-ai-card__preview th-ai-card__preview--guest">
							<view class="th-ai-card__preview-head">
								<view class="th-ai-card__sample-copy">
									<text class="th-ai-card__sample-label">对方说</text>
									<text class="th-ai-card__sample">「随便你吧，我先睡了」</text>
								</view>
								<view class="th-ai-card__chips">
									<text class="th-ai-card__chip">潜台词</text>
									<text class="th-ai-card__chip th-ai-card__chip--accent">3种回复</text>
								</view>
							</view>
							<view class="th-ai-card__teaser">
								<text class="th-ai-card__teaser-tag">AI 支招</text>
								<text class="th-ai-card__teaser-txt">其实在等你哄一句，点击看看怎么高情商破冰 ›</text>
							</view>
						</view>
					</view>
				</view>

				<!-- 主登录 CTA 卡片 -->
				<view class="gh-cta">
					<noir-button text="微信一键登录 · 开启恋人手札" variant="primary" size="lg" block @click="goLogin" />
					<text class="gh-cta__sub">无需繁琐注册 · 微信授权即刻开启你们的暗夜手札</text>
				</view>

				<!-- 核心能力预览（2×2 暗夜功能卡） -->
				<noir-section-head title="探索恋人手札" kicker="FEATURES PREVIEW" />
				<view class="gh-grid">
					<view class="gh-card" @tap="goLogin">
						<view class="gh-card__top">
							<view class="gh-card__ic">
								<fui-icon name="wait" :size="32" color="var(--noir-gold)"></fui-icon>
							</view>
							<noir-tag text="4种重复" variant="gold" />
						</view>
						<text class="gh-card__title">纪念日倒数</text>
						<text class="gh-card__desc">支持公历 / 农历提醒，重要日子不再错过</text>
					</view>

					<view class="gh-card" @tap="goLogin">
						<view class="gh-card__top">
							<view class="gh-card__ic">
								<fui-icon name="picture" :size="32" color="var(--noir-gold)"></fui-icon>
							</view>
							<noir-tag text="瀑布流" variant="gold" />
						</view>
						<text class="gh-card__title">照片与视频流</text>
						<text class="gh-card__desc">统一双人时光流，标签筛选与喜欢收藏</text>
					</view>

					<view class="gh-card" @tap="goLogin">
						<view class="gh-card__top">
							<view class="gh-card__ic">
								<fui-icon name="star" :size="32" color="var(--noir-gold)"></fui-icon>
							</view>
							<noir-tag text="+10点" variant="gold" />
						</view>
						<text class="gh-card__title">愿望单与计划</text>
						<text class="gh-card__desc">心愿一键完成，计划支持多步协作</text>
					</view>

					<view class="gh-card" @tap="handleQuickTap({ action: 'game' })">
						<view class="gh-card__top">
							<view class="gh-card__ic">
								<fui-icon name="community" :size="32" color="var(--noir-gold)"></fui-icon>
							</view>
							<noir-tag text="3款玩法" variant="gold" />
						</view>
						<text class="gh-card__title">聚会小游戏</text>
						<text class="gh-card__desc">谁是卧底 / 横屏斗地主 / 数字炸弹</text>
					</view>
				</view>

				<view class="ad-view">
					<!-- #ifdef MP-WEIXIN -->
					<noir-ad unit-id="adunit-230be1ed0ea4b29b" ad-theme="black" />
					<!-- #endif -->
				</view>

<!--				<text class="gh-foot-note">底部 4-Tab 支持未登录态轻量浏览 · 随时登录同步数据</text>-->
			</view>
		</template>

		<!-- ==================== 01 已登录首页（v4 丰富版） ==================== -->
		<template v-else>
			<view class="th-hero-bleed" @tap="goCouple">
				<image class="th-hero__bg" :src="heroCoverUrl" mode="aspectFill"></image>
				<view class="th-hero__shade"></view>
				<view class="th-hero__ember"></view>

				<view class="th-hero__content" :style="heroTopStyle">
					<view class="th-hero__top">
						<text class="noir-kicker">{{ heroKicker }}</text>
						<noir-tag :text="heroStatusText" :variant="activeCouple ? 'gold' : 'coral'" />
					</view>

					<view class="th-dayrow">
						<text class="th-dayrow__num">{{ displayDays }}</text>
						<text class="th-dayrow__unit">天</text>
					</view>

					<view class="th-hero__rule"></view>

					<view class="th-couple">
						<view class="th-avs">
							<view class="th-ava-wrap th-ava-wrap--1">
								<image class="th-ava" :src="displayUserAvatar" mode="aspectFill" webp></image>
								<view v-if="selfGenderMeta" class="th-gender th-gender--l" :class="selfGenderMeta.className">
									<text class="th-gender__txt">{{ selfGenderMeta.icon }}</text>
								</view>
							</view>
							<view class="th-ava-wrap th-ava-wrap--2">
								<image v-if="displayPartnerAvatar" class="th-ava" :src="displayPartnerAvatar" mode="aspectFill" webp></image>
								<view v-else class="th-ava th-ava--empty">
									<text class="th-ava__txt">TA</text>
								</view>
								<view v-if="partnerGenderMeta" class="th-gender th-gender--r" :class="partnerGenderMeta.className">
									<text class="th-gender__txt">{{ partnerGenderMeta.icon }}</text>
								</view>
							</view>
						</view>
						<view class="th-couple__info">
							<text class="th-couple__names">{{ currentUserName }} × {{ partnerName }}</text>
							<text class="th-couple__meta">{{ coupleSubText }}</text>
						</view>
						<fui-icon name="arrowright" :size="28" color="rgba(var(--noir-gold-rgb), 0.56)"></fui-icon>
					</view>

					<view class="th-stats">
						<view class="th-st" @tap.stop="goPage('/pages/anniversary/list')">
							<text class="th-st__val">{{ formatCount(stats.anniversaryTotal) }}</text>
							<text class="th-st__lbl">纪念日</text>
						</view>
						<view v-if="feedVisible" class="th-st th-st--sep" @tap.stop="$emit('switch-tab', 'feed')">
							<text class="th-st__val">{{ formatCount(stats.dailyTotal) }}</text>
							<text class="th-st__lbl">双人日常</text>
						</view>
						<view v-if="albumVisible" class="th-st th-st--sep" @tap.stop="goPage('/pages/album/list')">
							<text class="th-st__val">{{ formatCount(stats.albumTotal) }}</text>
							<text class="th-st__lbl">照片</text>
						</view>
					</view>
				</view>
			</view>

			<view class="th-body">
				<!-- 下一个纪念日高亮卡（保持原有布局） -->
				<view v-if="nextAnniversary" class="th-anniv" @tap="goPage('/pages/anniversary/list')">
					<view class="th-anniv__main">
						<view class="th-anniv__l">
							<text class="noir-kicker">NEXT / {{ nextAnniversary.date }}</text>
							<text class="th-anniv__title">{{ nextAnniversary.title }}</text>
							<text class="th-anniv__note">{{ nextAnniversary.note }}</text>
						</view>
						<view class="th-anniv__r">
							<text class="th-anniv__num">{{ nextAnniversary.daysNum }}</text>
							<text class="th-anniv__unit">{{ nextAnniversary.daysUnit }}</text>
						</view>
					</view>
				</view>
				<view v-else class="th-anniv th-anniv--empty" @tap="goPage('/pages/anniversary/list')">
					<view class="th-anniv__main">
						<view class="th-anniv__l">
							<text class="noir-kicker">NEXT ANNIVERSARY</text>
							<text class="th-anniv__title">记录第一个值得纪念的日子</text>
							<text class="th-anniv__note">支持公历 / 农历与 4 种重复规则</text>
						</view>
						<noir-tag text="＋ 新建" variant="coral" />
					</view>
				</view>

				<!-- 快捷入口（保持原有横向 5 格） -->
				<noir-section-head title="快捷入口" kicker="QUICK ACCESS" />
				<view class="th-quick">
					<view
						v-for="item in visibleQuickItems"
						:key="item.action"
						class="th-q"
						@tap="handleQuickTap(item)"
					>
						<view class="th-q__ic">
							<image class="th-q__img" :src="item.icon" mode="aspectFit" lazy-load></image>
						</view>
						<text class="th-q__lbl">{{ item.label }}</text>
					</view>
				</view>

				<!-- AI 聊天回复助手（独立入口卡片） -->
				<view v-if="aiVisible" class="th-ai-card" @tap="handleOpenAssistant">
					<image class="th-ai-card__bg" src="/static/images/home/assistant-bg-neutral.png" mode="aspectFit"></image>
					<view class="th-ai-card__content">
						<view class="th-ai-card__hero">
							<view class="th-ai-card__copy">
								<view class="th-ai-card__kicker-row">
									<view class="th-ai-card__dot"></view>
									<text class="th-ai-card__kicker">AI · LOVE TALK</text>
								</view>
								<text class="th-ai-card__title">情侣聊天回复助手</text>
								<text class="th-ai-card__desc">读懂 TA 的潜台词，找到合适回应</text>
								<view class="th-ai-card__cta">
									<text class="th-ai-card__cta-txt">去参谋</text>
									<text class="th-ai-card__cta-arr">›</text>
								</view>
							</view>
							<image class="th-ai-card__bot" :src="assistantBotIcon" mode="aspectFit"></image>
						</view>

						<view class="th-ai-card__preview">
							<view class="th-ai-card__sample-copy">
								<text class="th-ai-card__sample-label">对方说</text>
								<text class="th-ai-card__sample">「随便你吧，我先睡了」</text>
							</view>
							<view class="th-ai-card__chips">
								<text class="th-ai-card__chip">潜台词</text>
								<text class="th-ai-card__chip th-ai-card__chip--accent">3种回复</text>
							</view>
						</view>
					</view>
				</view>

				<!-- 广告位（保持原有位置） -->
				<view class="ad-view">
					<!-- #ifdef MP-WEIXIN -->
					<noir-ad unit-id="adunit-230be1ed0ea4b29b" ad-theme="black" />
					<!-- #endif -->
				</view>

				<!-- 最新日常（保持原有卡片布局） -->
				<template v-if="feedVisible">
					<view class="th-sec">
						<view class="th-sec__l">
							<text class="th-sec__title">最新双人日常</text>
						</view>
						<view class="th-sec__action" @tap="$emit('switch-tab', 'feed')">
							<text class="th-sec__action-txt">全部</text>
							<fui-icon name="arrowright" :size="24" color="rgba(var(--noir-gold-rgb), 0.72)"></fui-icon>
						</view>
					</view>
					<view v-if="latestMoment" class="th-moment" @tap="$emit('switch-tab', 'feed')">
						<image v-if="latestMoment.cover" class="th-moment__img" :src="latestMoment.cover" mode="aspectFill" lazy-load webp></image>
						<view v-else class="th-moment__ava">
							<text class="th-moment__ava-txt">{{ latestMoment.authorShort }}</text>
						</view>
						<view class="th-moment__body">
							<view class="th-moment__head">
								<text class="th-moment__name">{{ latestMoment.author }}</text>
								<text class="th-moment__time">{{ latestMoment.time }}</text>
							</view>
							<text class="th-moment__txt">{{ latestMoment.content }}</text>
						</view>
					</view>
					<noir-empty
						v-else
						kicker="MOMENTS"
						title="还没有双人日常"
						desc="发布第一条图文或视频，记录你们今天的瞬间"
						action-text="去发布"
						@action="goPage('/pages/feed/publish')"
					/>
				</template>

				<!-- ==================== 新增模块区域 ==================== -->

				<!-- 新增 1：时光胶片 · 最近照片墙 -->
				<template v-if="albumVisible">
					<view class="th-sec">
						<view class="th-sec__l">
							<text class="th-sec__title">时光胶片</text>
							<text class="th-sec__kicker">RECENT PHOTOS</text>
						</view>
						<view class="th-sec__action" @tap="goPage('/pages/album/list')">
							<text class="th-sec__action-txt">{{ photoHeaderActionText }}</text>
							<fui-icon name="arrowright" :size="24" color="rgba(var(--noir-gold-rgb), 0.72)"></fui-icon>
						</view>
					</view>
					<!-- 一张照片都没有：给「进入相册」开启入口 -->
					<view
						v-if="photoSectionVariant === 'empty'"
						class="th-film-empty"
						@tap="goPage('/pages/album/list')"
					>
						<text class="th-film-empty__kicker">FILM · NOT STARTED</text>
						<text class="th-film-empty__title">时光胶片还没开始</text>
						<text class="th-film-empty__desc">进入相册上传第一张照片，开启你们的时光记录</text>
						<view class="th-film-empty__btn">
							<text class="th-film-empty__btn-txt">进入相册</text>
						</view>
					</view>

					<!-- 照片 ≥1 张：按宫格方案（22 项，按权重随机）铺排 -->
					<view v-else class="th-film">
						<love-photo-grid
							:photos="recentPhotos"
							:total="Number(photoTotal) || 0"
							:scheme="photoGridSession.scheme"
							@photo="handleGridPhotoTap"
							@all="goPage('/pages/album/list')"
							@upload="goPage('/pages/album/upload')"
						/>

<!--					<view class="th-film-foot">
							<text class="th-film-foot__txt">{{ filmSummaryText }}</text>
							<view class="th-film-foot__go" @tap="goPage('/pages/album/upload')">
								<text class="th-film-foot__go-txt">上传新照片</text>
							</view>
						</view>-->
					</view>
				</template>

				<!-- 新增 2：今晚玩一局 · 聚会游戏速开区 -->
				<template v-if="gameVisible && visibleHomeGames.length">
					<view class="th-sec">
						<view class="th-sec__l">
							<text class="th-sec__title">今晚玩一局</text>
							<text class="th-sec__kicker">PARTY GAMES</text>
						</view>
						<view class="th-sec__action" @tap="$emit('switch-tab', 'game')">
							<text class="th-sec__action-txt">进入大厅</text>
							<fui-icon name="arrowright" :size="24" color="rgba(var(--noir-gold-rgb), 0.72)"></fui-icon>
						</view>
					</view>

					<view v-if="activeGameRoom" class="th-game-resume" @tap="handleResumeGame">
						<view class="th-game-resume__l">
							<text class="th-game-resume__title">{{ activeGameTitle }} · 进行中</text>
							<text class="th-game-resume__desc">{{ activeGameDesc }}</text>
						</view>
						<noir-tag text="回到房间" variant="coral" />
					</view>

					<view class="th-game-grid">
						<view
							v-for="(g, gIdx) in visibleHomeGames"
							:key="g.gameType"
							class="th-game-tile"
							:class="{ 'th-game-tile--hi': gIdx === 0 }"
							@tap="handleLaunchGame(g)"
						>
							<view class="th-game-tile__ic">
								<love-game-icon :game-type="g.gameType" :size="44" />
							</view>
							<text class="th-game-tile__title">{{ g.title }}</text>
							<text class="th-game-tile__sub">{{ g.playerText }}</text>
							<text class="th-game-tile__pt">+5 点/局</text>
						</view>
					</view>
				</template>

				<!-- 新增 3：宫格广告位 -->
				<!-- #ifdef MP-WEIXIN -->
				<view class="th-ad-grid">
					<noir-ad unit-id="adunit-7a1e5e50b619b450" ad-theme="black" />
				</view>
				<!-- #endif -->

				<!-- 愿望单预览（位于游戏宫格广告下方） -->
				<view class="th-sec">
					<view class="th-sec__l">
						<text class="th-sec__title">愿望单</text>
					</view>
					<view class="th-sec__action" @tap="goPage('/pages/plan/list')">
						<text class="th-sec__action-txt">查看全部</text>
						<fui-icon name="arrowright" :size="24" color="rgba(var(--noir-gold-rgb), 0.72)"></fui-icon>
					</view>
				</view>
				<noir-card v-if="plans.length" padding="20rpx 26rpx">
					<view
						v-for="(item, idx) in plans"
						:key="item.id || idx"
						class="th-plan-row"
						:class="{ 'th-plan-row--last': idx === plans.length - 1 }"
						@tap="goPage('/pages/plan/list')"
					>
						<view class="th-plan-row__top">
							<text class="th-plan-row__title">{{ item.title }}</text>
							<noir-tag :text="item.status" :variant="item.tagVariant" />
						</view>
						<text class="th-plan-row__desc">{{ item.desc }}</text>
						<view v-if="item.hasProgress" class="th-plan-prog">
							<view class="th-plan-prog__track">
								<view class="th-plan-prog__fill" :style="{ width: item.percent + '%' }"></view>
							</view>
							<text class="th-plan-prog__pct">{{ item.percent }}%</text>
						</view>
					</view>
				</noir-card>
				<noir-empty
					v-else
					kicker="WISHLIST"
					title="许下第一个共同愿望"
					desc="愿望一键完成，计划支持多步骤与评论协作"
					action-text="去愿望单"
					@action="goPage('/pages/plan/list')"
				/>

				<!-- 新增 4：页尾手札落款 -->
				<view class="th-footer-quote">
					<text class="th-footer-quote__txt">「山海自有归期，风雨自有相逢。」</text>
					<text class="th-footer-quote__sub">LOVENOTE · TOGETHER DAY {{ displayDays }}</text>
				</view>
				<view class="ad-view">
					<noir-ad unit-id="adunit-38461899baf8b875" />
				</view>
			</view>
		</template>
	</view>
</template>

<script>
	import { DEFAULT_AVATAR, getCachedUserProfile, hasValidLogin } from '@/common/auth-center.js'
	import { buildPageLoginUrl } from '@/common/auth-entry.js'
	import { getAnniversaryApi } from '@/common/api/anniversary.js'
	import { getDailyApi } from '@/common/api/daily.js'
	import { getHomeApi } from '@/common/api/home.js'
	import { getPhotoApi } from '@/common/api/photo.js'
	import { getPlanApi } from '@/common/api/plan.js'
	import { getPointsApi } from '@/common/api/points.js'
	import { clearUniIdTokenStorage, isAuthErrorResult } from '@/common/api/router.js'
	import { readAppSettingsCache } from '@/common/app-settings.js'
	import { getGameCardList, getGameMeta, GAME_TYPE_BOMB } from '@/common/game/rules.js'
	import { getThemeArt } from '@/common/theme.js'
	import { getNavBarHeight, getNavBarMetrics } from '@/common/utils/nav-bar.js'
	import { getPhotoGridSession } from '@/common/utils/photo-grid-selector.js'
	import { buildAvatarCdnUrl, buildThumbCdnUrl } from '@/common/utils/file-upload.js'
	import { openImageViewer } from '@/common/utils/image-viewer.js'
	import { useAppStateStore } from '@/store/app-state.js'
	import { buildOverviewStats } from '@/store/modules/overview.js'
	import LoveGameIcon from '@/components/love-game-icon/love-game-icon.vue'
	import LovePhotoGrid from '@/components/love-photo-grid/love-photo-grid.vue'

	const ROOM_PAGE_MAP = {
		undercover: '/pages/game/undercover/room',
		landlord: '/pages/game/landlord/room'
	}

	function getDefaultPointsSummary() {
		return {
			isBound: false,
			balance: 0,
			todayEarned: 0,
			dailyLimitPoints: 180,
			taskCount: 0,
			totalTaskCount: 6,
			nextTierGap: 0,
			nextTierPoints: 0,
			dailyBonusClaimed: false,
			signStreak: 0,
			signCycleDay: 1,
			signPoints: 10,
			signTiers: []
		}
	}

	function formatNum(value) {
		const num = Math.max(0, Math.floor(Number(value) || 0))
		return `${num}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
	}

	function getDaysSince(bindDate) {
		if (!bindDate) return 0
		const start = new Date(bindDate).getTime()
		if (Number.isNaN(start)) return 0
		const diff = Date.now() - start
		return Math.max(1, Math.floor(diff / 86400000) + 1)
	}

	function formatShortDate(val) {
		if (!val) return ''
		const d = new Date(val)
		if (Number.isNaN(d.getTime())) return String(val).slice(0, 10)
		const y = d.getFullYear()
		const m = `${d.getMonth() + 1}`.padStart(2, '0')
		const day = `${d.getDate()}`.padStart(2, '0')
		return `${y}.${m}.${day}`
	}

	function formatTimeShort(ts) {
		if (!ts) return ''
		const d = new Date(Number(ts))
		if (Number.isNaN(d.getTime())) return ''
		const m = `${d.getMonth() + 1}`.padStart(2, '0')
		const day = `${d.getDate()}`.padStart(2, '0')
		const hh = `${d.getHours()}`.padStart(2, '0')
		const mm = `${d.getMinutes()}`.padStart(2, '0')
		return `${m}-${day} ${hh}:${mm}`
	}

	function normalizeAnniversaryItem(item) {
		if (!item) return null
		const days = Number(item.countdown_days ?? item.days_left ?? 0)
		return {
			title: item.title || '纪念日',
			date: formatShortDate(item.date || item.target_date),
			note: item.note || item.remark || '点击查看全部纪念日',
			daysNum: Math.abs(days),
			daysUnit: days >= 0 ? '天后' : '天前'
		}
	}

	export default {
		name: 'TabHome',
		components: {
			LoveGameIcon,
			LovePhotoGrid
		},
		props: {
			settings: {
				type: Object,
				default: () => readAppSettingsCache()
			},
			scrollTop: {
				type: Number,
				default: 0
			}
		},
		emits: ['switch-tab'],
		data() {
			const cachedUser = hasValidLogin() ? getCachedUserProfile() : null
			return {
				appStateStore: null,
				userInfo: cachedUser,
				// ⚠️ 登录态是 data 不是 computed：hasValidLogin() 读 token，不是响应式依赖，
				// 放 computed 会把「未登录」缓存到登录之后，登录页返回首页时数据刷不出来
				isLoggedIn: hasValidLogin(),
				coupleCenter: null,
				stats: {
					anniversaryTotal: null,
					dailyTotal: null,
					albumTotal: null,
					wishTotal: null
				},
				pointsLoaded: false,
				pointsSummary: getDefaultPointsSummary(),
				signDialogVisible: false,
				signing: false,
				nextAnniversary: null,
				secondAnniversary: null,
				recentPhotos: [],
				photoTotal: null,
				latestMoment: null,
				plans: [],
				activeGameRoom: null,
				// refresh 的复用句柄（Promise 不会被 Vue 代理，比对引用是安全的）
				refreshTask: null,
				lastRefreshAt: 0,
				// 登录事件发起的刷新，在窗口期内吸收紧随其后的 onShow 刷新
				coalesceUntil: 0,
				allGames: getGameCardList(),
				navBarHeight: getNavBarHeight(getNavBarMetrics())
			}
		},
		computed: {
			heroTopStyle() {
				return {
					paddingTop: `${this.navBarHeight + 75}px`
				}
			},
			heroCoverUrl() {
				// 按主题取 Hero 图：首页是常量图，不涉及用户上传内容
				return getThemeArt('home')
			},
			feedVisible() {
				return Boolean(this.settings && this.settings.feedVisible === true)
			},
			albumVisible() {
				return Boolean(this.settings && this.settings.albumVisible === true)
			},
			gameVisible() {
				return !this.settings || this.settings.gameVisible !== false
			},
			aiVisible() {
				return Boolean(this.settings && this.settings.aiVisible === true)
			},
			selfInfo() {
				return this.coupleCenter && this.coupleCenter.selfInfo ? this.coupleCenter.selfInfo : null
			},
			activeCouple() {
				return this.coupleCenter && this.coupleCenter.activeCouple ? this.coupleCenter.activeCouple : null
			},
			currentUserName() {
				return (
					(this.userInfo && this.userInfo.nickname) ||
					(this.selfInfo && this.selfInfo.nickname) ||
					'小满'
				)
			},
			displayUserAvatar() {
				const raw = (
					(this.userInfo && (this.userInfo.avatarUrl || this.userInfo.avatar)) ||
					(this.selfInfo && this.selfInfo.avatarUrl) ||
					DEFAULT_AVATAR
				)
				return buildAvatarCdnUrl(raw)
			},
			partnerName() {
				return (this.activeCouple && this.activeCouple.partnerNickname) || '待绑定'
			},
			partnerAvatar() {
				return (this.activeCouple && this.activeCouple.partnerAvatarUrl) || ''
			},
			displayPartnerAvatar() {
				if (!this.activeCouple) return ''
				return buildAvatarCdnUrl(this.partnerAvatar || DEFAULT_AVATAR)
			},
			selfGenderMeta() {
				const gender = Number(
					(this.userInfo && this.userInfo.gender) ||
					(this.selfInfo && this.selfInfo.gender) ||
					0
				)
				return this.resolveGenderMeta(gender)
			},
			partnerGenderMeta() {
				if (!this.activeCouple) return null
				return this.resolveGenderMeta(Number(this.activeCouple.partnerGender || 0))
			},
			displayDays() {
				if (this.activeCouple && this.activeCouple.bindDate) {
					return getDaysSince(this.activeCouple.bindDate)
				}
				return 0
			},
			heroKicker() {
				if (this.activeCouple && this.activeCouple.bindDate) {
					return `TOGETHER SINCE ${formatShortDate(this.activeCouple.bindDate)}`
				}
				return 'LOVENOTE · COUPLE SPACE'
			},
			heroStatusText() {
				return this.activeCouple ? '已绑定' : '未绑定'
			},
			coupleSubText() {
				if (this.activeCouple) {
					const pts = this.pointsLoaded ? ` · 心动点 ${formatNum(this.pointsSummary.balance)}` : ''
					return `双人共享空间已开启${pts}`
				}
				return '点击前往绑定另一半，解锁 +1,000 心动点'
			},
			formattedPointsBalance() {
				return this.pointsLoaded ? formatNum(this.pointsSummary.balance) : '--'
			},
			pulseKickerText() {
				// 签到不依赖情侣关系：未绑定也照常显示连签状态
				const streak = Number(this.pointsSummary.signStreak || 0)
				if (this.pointsSummary.dailyBonusClaimed) {
					return `HEART POINTS · 已连签 ${Math.max(1, streak)} 天`
				}
				return streak > 0 ? `HEART POINTS · 已连签 ${streak} 天` : 'HEART POINTS · 今日待签到'
			},
			pulseCtaText() {
				if (this.pointsSummary.dailyBonusClaimed) return '今日已签'
				return this.signing ? '签到中…' : '立即签到'
			},
			pulseProgressPercent() {
				const total = Math.max(1, Number(this.pointsSummary.totalTaskCount || 6))
				const done = Math.min(total, Math.max(0, Number(this.pointsSummary.taskCount || 0)))
				return Math.round((done / total) * 100)
			},
			pulseHintText() {
				if (!this.pointsSummary.isBound) {
					return '绑定情侣立得 +1,000 心动点'
				}
				const done = Number(this.pointsSummary.taskCount || 0)
				const total = Number(this.pointsSummary.totalTaskCount || 6)
				const gap = Number(this.pointsSummary.nextTierGap || 0)
				const pts = Number(this.pointsSummary.nextTierPoints || 0)
				if (gap > 0 && pts > 0) {
					return `今日任务 ${done}/${total} · 差 ${gap} 项领 +${pts}`
				}
				return `今日任务 ${done}/${total}`
			},
			/**
			 * 宫格方案会话：进入首页时按 photoTotal 分配一次并缓存
			 * （缓存在模块内存里，小程序冷启动 / App.vue onLaunch 清空重分配；
			 *   照片总数变化视为需要重抽，见 photo-grid-selector.js）
			 */
			photoGridSession() {
				return getPhotoGridSession(this.photoTotal)
			},
			photoHeaderActionText() {
				const total = Number(this.photoTotal || 0)
				return total > 0 ? `全部 ${total} 张` : '查看全部'
			},
			/** 模板只看这个：loading 不渲染；empty 开启入口；grid 宫格照片墙（含 1~2 张的 1/2 块方案） */
			photoSectionVariant() {
				if (this.photoTotal === null || this.photoTotal === undefined) return 'loading'
				const mode = this.photoGridSession.mode
				if (mode === 'empty' || !this.recentPhotos.length) return 'empty'
				return 'grid'
			},
			/** 真正上墙的张数：会话里的可放照片块数 */
			displayedPhotoCount() {
				if (this.photoSectionVariant !== 'grid') return 0
				return Math.min(this.recentPhotos.length, this.photoGridSession.photoSlots)
			},
			filmSummaryText() {
				const shown = this.displayedPhotoCount
				const total = Number(this.photoTotal || 0)
				if (!shown) return ''
				const latest = this.recentPhotos[0].date
				if (total > shown) {
					return `共 ${total} 张 · 宫格展示最近 ${shown} 张`
				}
				return `共 ${shown} 张 · 最近更新 ${latest}`
			},
			visibleQuickItems() {
				const iconDir = `/static/images/home/quick-access/${this.themeKey}`
				const all = [
					{ action: 'anniversary', label: '纪念日', icon: `${iconDir}/anniversary.png` },
					{ action: 'feed', label: '双人日常', icon: `${iconDir}/daily.png`, visible: this.feedVisible },
					{ action: 'album', label: '照片', icon: `${iconDir}/album.png`, visible: this.albumVisible },
					{ action: 'plan', label: '愿望单', icon: `${iconDir}/wishes.png` },
					{ action: 'game', label: '聚会游戏', icon: `${iconDir}/games.png`, visible: this.gameVisible }
				]
				return all.filter((item) => item.visible !== false)
			},
			assistantBotIcon() {
				return `/static/images/home/assistant-bot/${this.themeKey}.png`
			},
			visibleHomeGames() {
				const items = (this.settings && this.settings.gameItems) || {}
				return this.allGames.filter((g) => items[g.gameType] !== false).slice(0, 3)
			},
			activeGameTitle() {
				if (!this.activeGameRoom) return ''
				const meta = getGameMeta(this.activeGameRoom.gameType)
				return meta ? meta.title : '进行中的对局'
			},
			activeGameDesc() {
				if (!this.activeGameRoom) return ''
				const r = this.activeGameRoom
				const code = r.roomCode ? `房间 ${r.roomCode} · ` : ''
				return `${code}${r.playerCount || 1}/${r.maxPlayers || 6} 人`
			}
		},
		watch: {
			albumVisible(next, prev) {
				if (next && !prev && this.isLoggedIn && this.photoTotal === null) {
					this.loadPhotoBlock()
				}
			}
		},
		mounted() {
			this.refresh({ force: false })
		},
		methods: {
			handleOpenTheme() {
				uni.navigateTo({ url: '/pages/theme/index' })
			},
			ensureStore() {
				if (!this.appStateStore) {
					this.appStateStore = useAppStateStore()
				}
				return this.appStateStore
			},
			formatCount(val) {
				return val === null || val === undefined ? '--' : String(val)
			},
			resolveGenderMeta(gender) {
				const g = Number(gender || 0)
				if (g === 1) {
					return { icon: '♂', className: 'th-gender--male' }
				}
				if (g === 2) {
					return { icon: '♀', className: 'th-gender--female' }
				}
				return null
			},
			/** 登录态实时同步：token 变了（登录 / 退出 / 换号）下次调用立刻反映出来 */
			syncLoginState() {
				this.isLoggedIn = hasValidLogin()
				return this.isLoggedIn
			},
			/**
			 * @param {boolean} force 绕过 1s 冷却
			 * @param {number} coalesce 聚合窗口（ms）：本次刷新之后的这段时间内，再来的刷新直接吸收
			 *   登录事件会立刻刷一次、紧接着 onShow 又刷一次，用 600ms 窗口把两次并成一次
			 */
			async refresh({ force = false, coalesce = 0 } = {}) {
				// mounted 与父页 onShow 会几乎同时各调一次 refresh，
				// 这里复用同一个任务，避免 5 个卡片请求打两遍（这是首屏重复请求的主要来源）
				if (this.refreshTask) return this.refreshTask
				// 聚合窗口内：上一次刷新已经把数据取回来了，这次不再发请求
				if (this.coalesceUntil && Date.now() < this.coalesceUntil) return
				// 兜底：父页 onShow 刚刷完、mounted 才补跑（force=false）时不要再拉一轮
				if (!force && this.lastRefreshAt && Date.now() - this.lastRefreshAt < 1000) return
				if (coalesce > 0) {
					this.coalesceUntil = Date.now() + coalesce
				}
				const task = this.runRefresh({ force }).catch((error) => {
					// 刷新失败就别继续吸收后续请求，让 onShow 那一次正常重试
					this.coalesceUntil = 0
					console.warn('tab-home refresh failed', error)
				}).finally(() => {
					if (this.refreshTask === task) {
						this.refreshTask = null
						this.lastRefreshAt = Date.now()
					}
				})
				this.refreshTask = task
				return task
			},
			async runRefresh({ force = false } = {}) {
				const store = this.ensureStore()
				// 先按此刻的 token 定登录态，再用 store / 本地缓存的资料点亮界面
				const loggedIn = this.syncLoginState()
				this.userInfo = store.userInfo || (loggedIn ? getCachedUserProfile() : null)
				if (store.coupleCenterData) {
					this.coupleCenter = store.coupleCenterData
				}
				if (!loggedIn) {
					this.userInfo = null
					this.coupleCenter = null
					return
				}

				let dashboard = null
				try {
					// 一次调用取回整页数据（home/getDashboard），原来这里是 8 个并发请求
					const result = await getHomeApi().getDashboard({
						feed: this.feedVisible,
						album: this.albumVisible,
						game: this.gameVisible
					})
					if (isAuthErrorResult(result)) {
						// token 过期：清干净登录态，下次进页面走登录流程
						clearUniIdTokenStorage()
						store.clearAllState()
						this.syncLoginState()
						this.userInfo = null
						this.coupleCenter = null
						return
					}
					if (result && (!result.errCode || result.errCode === 0)) {
						dashboard = result.data || {}
					}
				} catch (error) {
					// 云函数还没部署 / 网络异常：整页退回分块请求，保证首页不白屏
					console.warn('home/getDashboard failed, fallback to blocks', error)
				}

				if (!dashboard) {
					await this.loadLegacyBlocks(null, force)
					return
				}

				this.applyDashboard(dashboard)
				// 聚合接口里个别块失败（服务内部超时等）→ 只补这几块
				const missing = Array.isArray(dashboard.partial) ? dashboard.partial : []
				if (missing.length) {
					await this.loadLegacyBlocks(missing, force)
				}
			},
			/**
			 * 聚合面板写回：口径与单接口完全一致，其它 tab 继续读 store 里的同一份数据。
			 * 缺块（null）一律跳过，不要把已有数据冲掉。
			 */
			applyDashboard(dashboard = {}) {
				const store = this.ensureStore()
				if (dashboard.userInfo) {
					store.updateUserInfo(dashboard.userInfo)
					this.userInfo = store.userInfo || this.userInfo
				}
				if (dashboard.couple) {
					store.updateCoupleCenterData(dashboard.couple)
					this.coupleCenter = store.coupleCenterData
				}
				if (dashboard.overview) {
					store.updateOverviewStats(buildOverviewStats({ data: dashboard.overview }))
					this.applyStatsFromStore()
				}
				if (dashboard.points) {
					this.applyPointsSummary(dashboard.points)
				}
				if (dashboard.anniversary) {
					this.applyAnniversaries(dashboard.anniversary)
				}
				if (dashboard.photo && this.albumVisible) {
					this.applyPhotos(dashboard.photo)
				}
				if (dashboard.daily && this.feedVisible) {
					this.applyLatestMoment(dashboard.daily)
				}
				if (dashboard.plan) {
					this.applyPlans(dashboard.plan)
				}
				if (this.gameVisible) {
					store.updateGameActiveRoom(dashboard.room || null)
					this.activeGameRoom = store.gameActiveRoom || null
				}
			},
			/**
			 * 分块拉取：聚合接口不可用时整页回退，个别块失败时只补这几块。
			 * @param {string[]|null} names 需要补的块；传 null 表示整页重拉
			 */
			async loadLegacyBlocks(names = null, force = false) {
				const want = (name) => !names || names.indexOf(name) >= 0
				const store = this.ensureStore()
				const tasks = []

				if (want('user') || want('couple') || want('overview')) {
					const storeTasks = []
					if (want('user')) storeTasks.push(store.fetchUserInfo({ force }).catch(() => {}))
					if (want('couple')) storeTasks.push(store.fetchCoupleCenter({ force }).catch(() => {}))
					if (want('overview')) storeTasks.push(store.fetchOverviewStats({ force }).catch(() => {}))
					tasks.push(Promise.all(storeTasks).then(() => {
						this.userInfo = store.userInfo || getCachedUserProfile() || null
						this.coupleCenter = store.coupleCenterData || null
						this.applyStatsFromStore()
					}))
				}

				if (want('points')) tasks.push(this.loadPointsBlock())
				if (want('anniversary')) tasks.push(this.loadAnniversaryBlock())
				if (want('photo') && this.albumVisible) tasks.push(this.loadPhotoBlock())
				if (want('daily') && this.feedVisible) tasks.push(this.loadDailyBlock())
				if (want('plan')) tasks.push(this.loadPlanBlock())
				if (want('game') && this.gameVisible) tasks.push(this.loadGameBlock(force))

				await Promise.all(tasks)
			},
			applyStatsFromStore() {
				const s = this.ensureStore().profileFeatureStats || {}
				this.stats = {
					anniversaryTotal: s.anniversaryTotal ?? null,
					dailyTotal: s.dailyTotal ?? null,
					albumTotal: s.albumTotal ?? null,
					wishTotal: s.wishTotal ?? null
				}
			},
			/** 心动点面板：d 是 points/getSummary 的 data，两条取数路径共用 */
			applyPointsSummary(d = null) {
				if (!d) return
				this.pointsSummary = {
					isBound: Boolean(d.isBound),
					balance: Number(d.balance || 0),
					todayEarned: Number(d.todayEarned || 0),
					dailyLimitPoints: Number(d.dailyLimitPoints || 180),
					taskCount: Number(d.taskCount || 0),
					totalTaskCount: Number(d.totalTaskCount || 6),
					nextTierGap: Number(d.nextTierGap || 0),
					nextTierPoints: Number(d.nextTierPoints || 0),
					dailyBonusClaimed: Boolean(d.dailyBonusClaimed),
					signStreak: Number(d.signStreak || 0),
					signCycleDay: Number(d.signCycleDay || 1),
					signPoints: Number(d.signPoints || d.dailyBonusPoints || 10),
					signTiers: Array.isArray(d.signTiers) ? d.signTiers : []
				}
				this.pointsLoaded = true
			},
			loadPointsBlock() {
				return getPointsApi().getSummary().then((res) => {
					if (res && res.data) this.applyPointsSummary(res.data)
				}).catch(() => {})
			},
			// ===== 分块取数（聚合接口不可用 / 个别块失败时的回退路径） =====
			loadAnniversaryBlock() {
				return getAnniversaryApi().getList({ page: 1, pageSize: 2 }).then((res) => {
					this.applyAnniversaries(res && res.data)
				}).catch(() => {})
			},
			loadPhotoBlock() {
				return getPhotoApi().getList({ page: 1, pageSize: 8 }).then((res) => {
					this.applyPhotos(res && res.data)
				}).catch(() => {})
			},
			loadDailyBlock() {
				return getDailyApi().getList({ page: 1, pageSize: 1 }).then((res) => {
					this.applyLatestMoment(res && res.data)
				}).catch(() => {})
			},
			loadPlanBlock() {
				return getPlanApi().getList({ page: 1, pageSize: 3 }).then((res) => {
					this.applyPlans(res && res.data)
				}).catch(() => {})
			},
			loadGameBlock(force = false) {
				const store = this.ensureStore()
				return store.fetchGameActiveRoom({ force }).then(() => {
					this.activeGameRoom = store.gameActiveRoom || null
				}).catch(() => {
					this.activeGameRoom = null
				})
			},

			// ===== 卡片写回：聚合面板与分块请求共用同一套格式化 =====
			/** 纪念日：只展示前 2 条（主卡 + 下一程），所以只取 2 条 */
			applyAnniversaries(data = null) {
				const list = data && Array.isArray(data.list) ? data.list : []
				this.nextAnniversary = list.length ? normalizeAnniversaryItem(list[0]) : null
				this.secondAnniversary = list.length > 1 ? normalizeAnniversaryItem(list[1]) : null
			},
			/** 时光胶片：宫格最多放 7 块，照片超量时末块变「+N 全部」，其余只统计数量 */
			applyPhotos(data = null) {
				const list = data && Array.isArray(data.list) ? data.list : []
				const total = Number(data && data.pagination && data.pagination.total)
				this.photoTotal = Number.isFinite(total) && total > 0 ? total : list.length
				this.recentPhotos = list
					.map((item) => {
						const loc = item.location && item.location.name ? String(item.location.name).trim() : ''
						const tags = Array.isArray(item.tags)
							? item.tags.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 2)
							: []
						return {
							id: item._id,
							thumb: String(item.thumbnail_url || item.url || '').trim(),
							url: String(item.url || item.thumbnail_url || '').trim(),
							title: String(item.description || '').trim() || '双人时光',
							date: formatShortDate(item.shoot_time || item.create_time),
							location: loc.length > 8 ? `${loc.slice(0, 8)}…` : loc,
							tags,
							likeCount: Number(item.like_count || 0),
							isVideo: String(item.media_type || '').toLowerCase() === 'video'
						}
					})
					.filter((item) => Boolean(item.thumb))
					.slice(0, 8)
			},
			/** 最新双人日常 */
			applyLatestMoment(data = null) {
				const list = data && Array.isArray(data.list) ? data.list : []
				if (!list.length) {
					this.latestMoment = null
					return
				}
				const p = list[0]
				const author = (p.author_snapshot && p.author_snapshot.nickname) || '恋人'
				const avatar = (p.author_snapshot && p.author_snapshot.avatar_url) || ''
				const media = Array.isArray(p.media_list) && p.media_list[0] ? p.media_list[0] : null
				const loc = p.location && p.location.name ? String(p.location.name).trim() : ''
				this.latestMoment = {
					author,
					avatar,
					authorShort: author.slice(0, 1),
					time: formatTimeShort(p.create_time),
					content: String(p.content || '分享了一条新动态').trim(),
					cover: media ? buildThumbCdnUrl(media.thumbnail_url || media.url || '') : '',
					likeCount: Number(p.like_count || 0),
					commentCount: Array.isArray(p.comment_list) ? p.comment_list.length : Number(p.comment_count || 0),
					location: loc
				}
			},
			/** 愿望与计划（含步骤进度） */
			applyPlans(data = null) {
				const list = data && Array.isArray(data.list) ? data.list : []
				this.plans = list.slice(0, 3).map((item) => {
					const steps = Array.isArray(item.steps) ? item.steps : (Array.isArray(item.step_list) ? item.step_list : [])
					const totalSteps = Number(item.total_steps || item.step_count || steps.length || 0)
					const doneSteps = Number(
						item.completed_steps ??
						item.done_step_count ??
						steps.filter((s) => s && (s.status === 'completed' || s.done)).length
					)
					const isPlan = item.type === 'plan' || totalSteps > 0
					const isDone = item.status === 'completed'
					const percent = totalSteps > 0 ? Math.min(100, Math.round((doneSteps / totalSteps) * 100)) : 0
					let statusText = '心愿'
					let tagVariant = 'coral'
					if (isDone) {
						statusText = '已完成'
						tagVariant = 'green'
					} else if (item.status === 'skipped') {
						statusText = '已跳过'
						tagVariant = 'muted'
					} else if (isPlan && totalSteps > 0) {
						statusText = `计划 ${doneSteps}/${totalSteps}`
						tagVariant = 'gold'
					} else if (isPlan) {
						statusText = '进行中'
						tagVariant = 'gold'
					}
					return {
						id: item._id,
						title: item.title || '心愿',
						desc: item.description || (isPlan ? '多步骤协作计划' : '愿望一键完成 · 双方各得 +10 心动点'),
						status: statusText,
						tagVariant,
						hasProgress: isPlan && totalSteps > 0 && !isDone,
						percent
					}
				})
			},
			handlePulseCta() {
				// 签到不依赖情侣关系：未绑定也直接弹签到框
				if (this.pointsSummary.dailyBonusClaimed) {
					this.goPoints()
					return
				}
				this.signDialogVisible = true
			},
			async handleSignClaim() {
				if (this.signing || this.pointsSummary.dailyBonusClaimed) return
				this.signing = true
				try {
					const res = await getPointsApi().signIn()
					if (res && res.errCode && res.errCode !== 0) {
						throw new Error(res.errMsg || '签到失败')
					}
					const awarded = Number((res && res.data && res.data.awardedPoints) || this.pointsSummary.signPoints || 10)
					uni.showToast({
						title: `签到成功 +${awarded} 心动点`,
						icon: 'none'
					})
					this.signDialogVisible = false
					await this.loadPointsBlock()
				} catch (error) {
					uni.showToast({
						title: error.message || '签到失败',
						icon: 'none'
					})
				} finally {
					this.signing = false
				}
			},
			// 宫格组件回传：photo 为照片对象，index 为它在 recentPhotos 里的下标
			handleGridPhotoTap(payload) {
				if (!payload || !payload.photo) {
					this.goPage('/pages/album/upload')
					return
				}
				this.handlePhotoTap(payload.photo, payload.index || 0)
			},
			handlePhotoTap(photo, index = 0) {
				if (!photo) {
					this.goPage('/pages/album/list')
					return
				}
				if (photo.isVideo && photo.id) {
					uni.navigateTo({
						url: `/pages/album/photo-detail?photoId=${encodeURIComponent(photo.id)}`
					})
					return
				}
				// 只预览当前上墙的图片（「+N 全部」与视频项以外的），避免把视频塞进图片查看器
				const displayed = this.recentPhotos.slice(0, this.displayedPhotoCount)
				const imageItems = displayed
					.filter((p) => p && !p.isVideo && p.url)
					.map((p) => ({
						id: p.id,
						thumbnailUrl: p.thumb,
						originalUrl: p.url
					}))
				if (!imageItems.length) {
					this.goPage('/pages/album/list')
					return
				}
				const targetIndex = imageItems.findIndex((item) => photo.id && item.id === photo.id)
				openImageViewer(imageItems, targetIndex >= 0 ? targetIndex : Math.max(0, Math.min(index, imageItems.length - 1)))
			},
			handleLaunchGame(game) {
				if (!game || !game.gameType) return
				if (game.gameType === GAME_TYPE_BOMB) {
					uni.navigateTo({ url: '/pages/game/bomb/index' })
					return
				}
				const url = ROOM_PAGE_MAP[game.gameType]
				if (url) {
					uni.navigateTo({ url })
				} else {
					this.$emit('switch-tab', 'game')
				}
			},
			handleResumeGame() {
				if (!this.activeGameRoom) return
				const url = ROOM_PAGE_MAP[this.activeGameRoom.gameType]
				if (url) {
					uni.navigateTo({ url: `${url}?roomId=${encodeURIComponent(this.activeGameRoom.roomId)}` })
				}
			},
			handleOpenAssistant() {
				const targetUrl = '/pages/assistant/index'
				if (!this.syncLoginState()) {
					const loginUrl = buildPageLoginUrl(targetUrl) || `/pages/login/index?redirect=${encodeURIComponent(targetUrl)}`
					uni.navigateTo({ url: loginUrl })
					return
				}
				this.goPage(targetUrl)
			},
			handleQuickTap(item) {
				if (!item) return
				if (item.action === 'feed') {
					this.$emit('switch-tab', 'feed')
					return
				}
				if (item.action === 'game') {
					this.$emit('switch-tab', 'game')
					return
				}
				if (item.action === 'assistant') {
					this.handleOpenAssistant()
					return
				}
				const routeMap = {
					anniversary: '/pages/anniversary/list',
					album: '/pages/album/list',
					plan: '/pages/plan/list'
				}
				if (routeMap[item.action]) {
					uni.navigateTo({ url: routeMap[item.action] })
				}
			},
			goLogin() {
				uni.navigateTo({ url: '/pages/login/index?redirect=' + encodeURIComponent('/pages/index/index') })
			},
			goCouple() {
				uni.navigateTo({ url: '/pages/couple/index' })
			},
			goPoints() {
				uni.navigateTo({ url: '/pages/profile/points' })
			},
			goPage(url) {
				uni.navigateTo({ url })
			}
		}
	}
</script>

<style scoped>
	.tab-home {
		min-height: 100vh;
		padding-bottom: calc(184rpx + env(safe-area-inset-bottom));
	}

	.th-brand {
		display: flex;
		align-items: baseline;
		gap: 12rpx;
	}

	.th-brand__en {
		font-family: "SF Mono", "Consolas", monospace;
		font-size: 30rpx;
		letter-spacing: 5rpx;
		font-weight: 600;
		color: var(--noir-text-strong);
	}

	.th-brand__cn {
		font-size: 20rpx;
		letter-spacing: 2rpx;
		color: rgba(var(--noir-gold-rgb), 0.72);
	}

	/* 右上角主题入口：2×2 色块，前三格是品牌三色，第四格跟随当前主题的正文色 */
	.th-theme-btn {
		width: 58rpx;
		height: 58rpx;
		border-radius: 50%;
		border: 1rpx solid var(--noir-border-gold);
		background: rgba(var(--noir-bg-rgb), 0.42);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.th-theme-btn__grid {
		width: 26rpx;
		height: 26rpx;
		display: flex;
		flex-wrap: wrap;
		gap: 4rpx;
	}

	.th-theme-btn__chip {
		width: 11rpx;
		height: 11rpx;
		border-radius: 3rpx;
	}

	.th-theme-btn__chip--1 {
		background: var(--noir-coral);
	}

	.th-theme-btn__chip--2 {
		background: var(--noir-gold);
	}

	.th-theme-btn__chip--3 {
		background: var(--noir-green);
	}

	.th-theme-btn__chip--4 {
		background: var(--noir-text);
	}

	.th-body {
		padding: 16rpx 28rpx 0;
	}

	/* FULL-BLEED HERO BACKGROUND */
	.th-hero-bleed,
	.gh-hero {
		position: relative;
		width: 100%;
		overflow: hidden;
		background: var(--noir-bg);
	}

	.th-hero-bleed {
		min-height: 640rpx;
	}

	.th-hero__bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	.th-hero__shade {
		position: absolute;
		inset: 0;
		background: var(--noir-hero-scrim);
	}

	.th-hero__ember {
		position: absolute;
		inset: 0;
		background: radial-gradient(110% 56% at 78% 36%, rgba(var(--noir-coral-rgb), 0.18), transparent 62%);
		pointer-events: none;
	}

	.th-hero__content,
	.gh-hero__inner {
		position: relative;
		z-index: 2;
		padding: 0 32rpx 28rpx;
	}

	.gh-hero {
		min-height: 700rpx;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
	}

	.gh-hero__shade {
		background: var(--noir-hero-scrim);
	}

	.gh-hero__inner {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		padding-bottom: 24rpx;
	}

	.gh-hero__badge {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		gap: 10rpx;
		height: 44rpx;
		padding: 0 20rpx;
		border-radius: 999rpx;
		border: 1rpx solid rgba(var(--noir-gold-rgb), 0.44);
		background: rgba(var(--noir-shadow-rgb), 0.38);
		margin-top: 120rpx;
	}

	.gh-hero__badge-dot {
		width: 10rpx;
		height: 10rpx;
		border-radius: 50%;
		background: var(--noir-coral);
	}

	.gh-hero__badge-txt {
		font-family: "SF Mono", "Consolas", monospace;
		font-size: 18rpx;
		letter-spacing: 3rpx;
		color: var(--noir-on-media-accent);
	}

	.gh-hero__headline {
		margin-top: 22rpx;
	}

	.gh-hero__title {
		display: block;
		font-family: "Songti SC", "SimSun", Georgia, serif;
		font-size: 54rpx;
		line-height: 1.3;
		letter-spacing: 2rpx;
		color: var(--noir-on-media);
		font-weight: 600;
		text-shadow: 0 6rpx 26rpx rgba(var(--noir-shadow-rgb), 0.62);
	}

	.gh-hero__desc {
		display: block;
		margin-top: 16rpx;
		font-size: 23rpx;
		line-height: 1.72;
		color: var(--noir-on-media-sub);
	}

	.gh-hero__rule {
		height: 1rpx;
		margin: 26rpx 0 20rpx;
		background: linear-gradient(90deg, rgba(var(--noir-gold-rgb), 0.52), rgba(var(--noir-gold-rgb), 0.06));
	}

	.gh-hero__perks {
		display: flex;
		align-items: center;
	}

	.gh-perk {
		flex: 1;
	}

	.gh-perk--sep {
		border-left: 1rpx solid var(--noir-on-media-line);
		padding-left: 22rpx;
	}

	.gh-perk__num {
		display: block;
		font-family: "NoirSerifNum", "Bodoni 72", "Didot", Georgia, serif;
		font-size: 32rpx;
		font-weight: 500;
		color: var(--noir-on-media);
	}

	.gh-perk__lbl {
		display: block;
		margin-top: 4rpx;
		font-size: 19rpx;
		color: var(--noir-on-media-dim);
	}

	.gh-cta {
		padding: 24rpx 24rpx 20rpx;
		border-radius: 30rpx;
		border: 1rpx solid var(--noir-border-gold);
		background: linear-gradient(135deg, rgba(var(--noir-coral-rgb), 0.14) 0%, rgba(var(--noir-surface2-rgb), 0.88) 100%);
	}

	.gh-cta__sub {
		display: block;
		margin-top: 14rpx;
		text-align: center;
		font-size: 20rpx;
		color: rgba(var(--noir-text-rgb), 0.48);
	}

	.gh-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 16rpx;
	}

	.gh-card {
		width: calc(50% - 9rpx);
		box-sizing: border-box;
		padding: 24rpx 22rpx;
		border-radius: 26rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-glass-1);
	}

	.gh-card__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 18rpx;
	}

	.gh-card__ic {
		width: 58rpx;
		height: 58rpx;
		border-radius: 50%;
		border: 1rpx solid rgba(var(--noir-gold-rgb), 0.38);
		background: rgba(var(--noir-gold-rgb), 0.10);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.gh-card__title {
		display: block;
		font-family: "Songti SC", "SimSun", Georgia, serif;
		font-size: 29rpx;
		font-weight: 600;
		color: var(--noir-text-strong);
	}

	.gh-card__desc {
		display: block;
		margin-top: 8rpx;
		font-size: 21rpx;
		line-height: 1.58;
		color: rgba(var(--noir-text-rgb), 0.48);
	}

	.gh-foot-note {
		display: block;
		margin-top: 28rpx;
		text-align: center;
		font-size: 20rpx;
		color: rgba(var(--noir-text-rgb), 0.34);
	}

	.th-hero__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
	}

	/* hero 上的 kicker 压在照片上：全局 .noir-kicker 的暖金在浅色主题下偏暗 */
	.th-hero__top .noir-kicker {
		color: var(--noir-on-media-accent);
	}

	.th-dayrow {
		display: flex;
		align-items: baseline;
		gap: 16rpx;
		margin-top: 18rpx;
	}

	.th-dayrow__num {
		font-family: "NoirSerifNum", "Bodoni 72", "Didot", Georgia, serif;
		font-size: 124rpx;
		line-height: 0.92;
		font-weight: 500;
		color: var(--noir-on-media);
		text-shadow: 0 4rpx 30rpx rgba(var(--noir-shadow-rgb), 0.52);
	}

	.th-dayrow__unit {
		font-size: 28rpx;
		letter-spacing: 3rpx;
		color: var(--noir-on-media-sub);
	}

	.th-hero__rule {
		height: 1rpx;
		margin: 22rpx 0 20rpx;
		background: linear-gradient(90deg, rgba(var(--noir-gold-rgb), 0.56), rgba(var(--noir-gold-rgb), 0.06));
	}

	.th-couple {
		display: flex;
		align-items: center;
		gap: 18rpx;
	}

	.th-avs {
		display: flex;
		align-items: center;
		flex-shrink: 0;
	}

	.th-ava-wrap {
		position: relative;
		flex-shrink: 0;
	}

	.th-ava-wrap--1 {
		z-index: 2;
	}

	.th-ava-wrap--2 {
		z-index: 1;
		margin-left: -14rpx;
	}

	.th-ava {
		display: block;
		width: 56rpx;
		height: 56rpx;
		flex-shrink: 0;
		box-sizing: border-box;
		border-radius: 50%;
		overflow: hidden;
		border: 2rpx solid rgba(var(--avatar-17-rgb), 0.52);
		background: var(--noir-surface-2);
	}

	.th-gender {
		position: absolute;
		bottom: -4rpx;
		width: 24rpx;
		height: 24rpx;
		border-radius: 50%;
		border: 2rpx solid var(--noir-bg);
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		z-index: 3;
	}

	.th-gender--l {
		left: -4rpx;
	}

	.th-gender--r {
		right: -4rpx;
	}

	.th-gender--male {
		background: linear-gradient(135deg, var(--home-06) 0%, var(--home-04) 100%);
	}

	.th-gender--female {
		background: linear-gradient(135deg, var(--home-08) 0%, var(--home-05) 100%);
	}

	.th-gender__txt {
		font-size: 14rpx;
		font-weight: 700;
		line-height: 1;
		color: var(--noir-white);
	}

	.th-ava--empty {
		display: flex;
		align-items: center;
		justify-content: center;
		background: linear-gradient(135deg, var(--avatar-04), var(--avatar-02));
	}

	.th-ava__txt {
		font-size: 20rpx;
		color: var(--noir-text-warm);
	}

	.th-couple__info {
		flex: 1;
		min-width: 0;
	}

	.th-couple__names {
		display: block;
		font-size: 28rpx;
		font-weight: 500;
		color: var(--noir-on-media);
	}

	.th-couple__meta {
		display: block;
		margin-top: 4rpx;
		font-size: 21rpx;
		color: var(--noir-on-media-dim);
	}

	.th-stats {
		display: flex;
		margin-top: 24rpx;
		padding-top: 20rpx;
		border-top: 1rpx solid var(--noir-on-media-line);
	}

	.th-st {
		flex: 1;
		text-align: center;
	}

	.th-st--sep {
		border-left: 1rpx solid var(--noir-on-media-line);
	}

	.th-st__val {
		display: block;
		font-family: "NoirSerifNum", "Bodoni 72", "Didot", Georgia, serif;
		font-size: 34rpx;
		font-weight: 500;
		color: var(--noir-on-media);
	}

	.th-st__lbl {
		display: block;
		margin-top: 4rpx;
		font-size: 19rpx;
		letter-spacing: 1rpx;
		color: var(--noir-on-media-dim);
	}

	/* 1. 今日心动 · 签到与任务卡 */
	.th-pulse {
		padding: 24rpx 26rpx;
		border-radius: 28rpx;
		border: 1rpx solid var(--noir-border-gold);
		background: linear-gradient(135deg, rgba(var(--noir-coral-rgb), 0.14), rgba(var(--noir-gold-rgb), 0.06) 56%, var(--noir-glass-1));
	}

	.th-pulse__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16rpx;
	}

	.th-pulse__l {
		flex: 1;
		min-width: 0;
	}

	.th-pulse__kicker {
		display: block;
		font-family: "SF Mono", "Consolas", monospace;
		font-size: 18rpx;
		letter-spacing: 2rpx;
		color: var(--noir-gold);
	}

	.th-pulse__val {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 10rpx;
		margin-top: 8rpx;
	}

	.th-pulse__num {
		font-family: "NoirSerifNum", "Bodoni 72", "Didot", Georgia, serif;
		font-size: 48rpx;
		line-height: 1;
		color: var(--noir-text-strong);
		font-weight: 500;
	}

	.th-pulse__unit {
		font-size: 21rpx;
		color: rgba(var(--noir-text-rgb), 0.54);
	}

	.th-pulse__delta {
		font-size: 21rpx;
		color: var(--noir-coral-bright);
	}

	.th-pulse__cta {
		flex-shrink: 0;
		height: 58rpx;
		padding: 0 24rpx;
		border-radius: 999rpx;
		background: var(--noir-btn-gradient);
		box-shadow: 0 10rpx 24rpx rgba(var(--noir-coral-rgb), 0.28);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.th-pulse__cta--done {
		background: rgba(var(--noir-gold-rgb), 0.14);
		border: 1rpx solid rgba(var(--noir-gold-rgb), 0.34);
		box-shadow: none;
	}

	.th-pulse__cta-txt {
		font-size: 22rpx;
		font-weight: 500;
		color: var(--noir-text-warm);
		white-space: nowrap;
	}

	.th-pulse__cta--done .th-pulse__cta-txt {
		color: var(--noir-gold-soft);
	}

	.th-pulse__bar-row {
		display: flex;
		align-items: center;
		gap: 16rpx;
		margin-top: 18rpx;
		padding-top: 16rpx;
		border-top: 1rpx solid rgba(var(--noir-wash-rgb), 0.06);
	}

	.th-pulse__track {
		flex: 1;
		height: 8rpx;
		border-radius: 4rpx;
		background: var(--noir-glass-3);
		overflow: hidden;
	}

	.th-pulse__fill {
		height: 100%;
		border-radius: 4rpx;
		background: linear-gradient(90deg, var(--noir-gold) 0%, var(--noir-coral) 100%);
	}

	.th-pulse__hint {
		font-size: 20rpx;
		color: rgba(var(--noir-text-rgb), 0.54);
		white-space: nowrap;
	}

	/* 2. NEXT ANNIVERSARY */
	.th-anniv {
		margin-top: 20rpx;
		padding: 24rpx 26rpx;
		border-radius: 28rpx;
		border: 1rpx solid var(--noir-border-gold);
		background: linear-gradient(135deg, rgba(var(--noir-coral-rgb), 0.14), var(--noir-glass-1));
	}

	.th-anniv__main {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16rpx;
	}

	.th-anniv__l {
		flex: 1;
		min-width: 0;
	}

	.th-anniv__title {
		display: block;
		margin-top: 8rpx;
		font-family: "Songti SC", "SimSun", Georgia, serif;
		font-size: 32rpx;
		font-weight: 600;
		color: var(--noir-text-strong);
	}

	.th-anniv__note {
		display: block;
		margin-top: 6rpx;
		font-size: 22rpx;
		color: rgba(var(--noir-text-rgb), 0.48);
	}

	.th-anniv__r {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		flex-shrink: 0;
	}

	.th-anniv__num {
		font-family: "NoirSerifNum", "Bodoni 72", "Didot", Georgia, serif;
		font-size: 56rpx;
		line-height: 1;
		color: var(--noir-coral-soft);
	}

	.th-anniv__unit {
		margin-top: 4rpx;
		font-size: 20rpx;
		color: rgba(var(--noir-text-rgb), 0.5);
	}

	.th-anniv__next {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 18rpx;
		padding-top: 14rpx;
		border-top: 1rpx solid rgba(var(--noir-wash-rgb), 0.06);
	}

	.th-anniv__next-l {
		font-size: 21rpx;
		color: rgba(var(--noir-text-rgb), 0.62);
	}

	.th-anniv__next-r {
		display: flex;
		align-items: center;
		gap: 4rpx;
	}

	.th-anniv__next-days {
		font-size: 21rpx;
		color: var(--noir-gold-soft);
	}

	/* SECTION HEADER WITH ICON */
	.th-sec {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16rpx;
		margin: 30rpx 0 16rpx;
	}

	.th-sec__l {
		display: flex;
		align-items: baseline;
		gap: 12rpx;
		min-width: 0;
	}

	.th-sec__title {
		font-size: 26rpx;
		font-weight: 500;
		letter-spacing: 2rpx;
		color: rgba(var(--noir-text-rgb), 0.88);
	}

	.th-sec__kicker {
		font-family: "SF Mono", "Consolas", monospace;
		font-size: 18rpx;
		letter-spacing: 2rpx;
		color: rgba(var(--noir-gold-rgb), 0.56);
	}

	.th-sec__action {
		display: flex;
		align-items: center;
		gap: 4rpx;
		flex-shrink: 0;
	}

	.th-sec__action-txt {
		font-size: 22rpx;
		color: rgba(var(--noir-gold-rgb), 0.72);
	}

	/* 3. 快捷入口：轻量、清楚、整块都可点 */
	.th-quick {
		display: flex;
		align-items: stretch;
		gap: 12rpx;
	}

	.th-q {
		position: relative;
		flex: 1;
		min-width: 0;
		min-height: 132rpx;
		padding: 16rpx 4rpx 14rpx;
		border-radius: 24rpx;
		border: 1rpx solid rgba(var(--noir-text-rgb), 0.06);
		background: var(--noir-sheet-hi);
		box-shadow: 0 8rpx 20rpx rgba(var(--noir-shadow-rgb), 0.045);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		transition: transform 0.16s ease, background-color 0.16s ease;
	}

	.th-q:active {
		transform: translateY(2rpx) scale(0.97);
		background: rgba(var(--noir-primary-rgb), 0.09);
	}

	.th-q__ic {
		width: 76rpx;
		height: 76rpx;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.th-q__img {
		display: block;
		width: 100%;
		height: 100%;
	}

	.th-q__lbl {
		margin-top: 10rpx;
		font-size: 20rpx;
		line-height: 1.2;
		font-weight: 500;
		color: var(--noir-text-strong);
		white-space: nowrap;
	}

	/* AI 助手：左侧文案与 CTA，右侧机器人插画，示例对话独立成行 */
	.th-ai-card {
		position: relative;
		overflow: hidden;
		margin-top: 22rpx;
		padding: 22rpx;
		border-radius: 30rpx;
		border: 1rpx solid rgba(var(--noir-primary-rgb), 0.18);
		background: linear-gradient(135deg, var(--noir-sheet-hi) 0%, rgba(var(--noir-primary-rgb), 0.09) 100%);
		box-shadow: 0 12rpx 30rpx rgba(var(--noir-shadow-rgb), 0.06);
		box-sizing: border-box;
		transition: transform 0.16s ease, opacity 0.16s ease;
	}

	.th-ai-card:active {
		transform: scale(0.985);
		opacity: 0.94;
	}

	.th-ai-card__bg {
		position: absolute;
		z-index: 0;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		opacity: 0.24;
		pointer-events: none;
	}

	.th-ai-card__content {
		position: relative;
		z-index: 1;
	}

	.th-ai-card__hero {
		display: flex;
		align-items: center;
		gap: 6rpx;
		min-height: 158rpx;
	}

	.th-ai-card__copy {
		flex: 1;
		min-width: 0;
	}

	.th-ai-card__bot {
		width: 156rpx;
		height: 156rpx;
		margin-right: -4rpx;
		flex-shrink: 0;
	}

	.th-ai-card__kicker-row {
		display: flex;
		align-items: center;
		gap: 8rpx;
	}

	.th-ai-card__dot {
		width: 8rpx;
		height: 8rpx;
		border-radius: 50%;
		background: var(--noir-primary);
		flex-shrink: 0;
	}

	.th-ai-card__kicker {
		font-family: "SF Mono", "Consolas", monospace;
		font-size: 17rpx;
		line-height: 1;
		letter-spacing: 2rpx;
		color: var(--noir-primary);
	}

	.th-ai-card__title {
		display: block;
		margin-top: 7rpx;
		font-size: 29rpx;
		line-height: 1.3;
		font-weight: 600;
		color: var(--noir-text-strong);
	}

	.th-ai-card__desc {
		display: block;
		margin-top: 5rpx;
		font-size: 20rpx;
		line-height: 1.35;
		color: var(--noir-text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.th-ai-card__cta {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6rpx;
		margin-top: 13rpx;
		height: 52rpx;
		padding: 0 18rpx;
		border-radius: 999rpx;
		background: var(--noir-primary);
		box-shadow: 0 8rpx 18rpx rgba(var(--noir-primary-rgb), 0.18);
		box-sizing: border-box;
	}

	.th-ai-card__cta-txt {
		font-size: 20rpx;
		line-height: 1;
		font-weight: 600;
		color: var(--noir-bg);
		white-space: nowrap;
	}

	.th-ai-card__cta-arr {
		font-size: 26rpx;
		line-height: 1;
		font-weight: 600;
		color: var(--noir-bg);
		margin-top: -2rpx;
	}

	.th-ai-card__preview {
		min-height: 56rpx;
		margin-top: 12rpx;
		padding: 10rpx 14rpx;
		border-radius: 18rpx;
		border: 1rpx solid rgba(var(--noir-primary-rgb), 0.09);
		background: rgba(var(--noir-primary-rgb), 0.07);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10rpx;
		box-sizing: border-box;
	}

	.th-ai-card__sample-copy {
		flex: 1;
		min-width: 0;
	}

	.th-ai-card__sample-label {
		display: block;
		font-size: 16rpx;
		line-height: 1.1;
		color: var(--noir-primary);
	}

	.th-ai-card__sample {
		display: block;
		margin-top: 3rpx;
		font-size: 20rpx;
		line-height: 1.2;
		color: var(--noir-text-sub);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.th-ai-card__chips {
		display: flex;
		align-items: center;
		gap: 8rpx;
		flex-shrink: 0;
	}

	.th-ai-card__chip {
		height: 32rpx;
		padding: 0 11rpx;
		border-radius: 999rpx;
		font-size: 17rpx;
		line-height: 32rpx;
		background: rgba(var(--noir-text-rgb), 0.055);
		color: var(--noir-text-sub);
		white-space: nowrap;
	}

	.th-ai-card__chip--accent {
		background: rgba(var(--noir-primary-rgb), 0.15);
		color: var(--noir-primary);
		font-weight: 500;
	}

	/* 未登录态 AI 助手突出主推卡（仅用 --noir-* 令牌适配全主题） */
	.th-ai-card--guest {
		margin-top: 0;
		margin-bottom: 22rpx;
		padding: 26rpx 24rpx 24rpx;
		border: 2rpx solid rgba(var(--noir-primary-rgb), 0.44);
		background: linear-gradient(135deg, rgba(var(--noir-primary-rgb), 0.16) 0%, var(--noir-sheet-hi) 48%, rgba(var(--noir-gold-rgb), 0.16) 100%);
		box-shadow: 0 18rpx 42rpx rgba(var(--noir-primary-rgb), 0.18), 0 8rpx 22rpx rgba(var(--noir-shadow-rgb), 0.08);
	}

	.th-ai-card__glow {
		position: absolute;
		z-index: 0;
		top: -40rpx;
		right: -20rpx;
		width: 280rpx;
		height: 280rpx;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(var(--noir-primary-rgb), 0.24) 0%, rgba(var(--noir-gold-rgb), 0.10) 46%, transparent 72%);
		pointer-events: none;
	}

	.th-ai-card__top-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
		margin-bottom: 10rpx;
	}

	.th-ai-card__dot--pulse {
		width: 10rpx;
		height: 10rpx;
		box-shadow: 0 0 0 4rpx rgba(var(--noir-primary-rgb), 0.22);
		animation: thAiPulse 2s ease-in-out infinite;
	}

	@keyframes thAiPulse {
		0%, 100% {
			opacity: 1;
			transform: scale(1);
		}
		50% {
			opacity: 0.55;
			transform: scale(0.82);
		}
	}

	.th-ai-card__badge {
		height: 36rpx;
		padding: 0 14rpx;
		border-radius: 999rpx;
		background: var(--noir-btn-gradient);
		box-shadow: 0 6rpx 14rpx rgba(var(--noir-primary-rgb), 0.24);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.th-ai-card__badge-txt {
		font-size: 18rpx;
		font-weight: 600;
		line-height: 1;
		letter-spacing: 1rpx;
		color: var(--noir-text-warm);
		white-space: nowrap;
	}

	.th-ai-card__hero--guest {
		min-height: 168rpx;
		gap: 10rpx;
	}

	.th-ai-card__title--guest {
		margin-top: 2rpx;
		font-family: "Songti SC", "SimSun", Georgia, serif;
		font-size: 34rpx;
		line-height: 1.28;
		font-weight: 600;
		letter-spacing: 1rpx;
	}

	.th-ai-card__desc--guest {
		margin-top: 8rpx;
		font-size: 22rpx;
		line-height: 1.5;
		color: var(--noir-text-sub);
		white-space: normal;
		overflow: visible;
		text-overflow: clip;
	}

	.th-ai-card__bot--guest {
		width: 170rpx;
		height: 170rpx;
		margin-right: -6rpx;
	}

	.th-ai-card__cta-row {
		display: flex;
		align-items: center;
		gap: 14rpx;
		margin-top: 16rpx;
	}

	.th-ai-card__cta--guest {
		margin-top: 0;
		height: 58rpx;
		padding: 0 24rpx;
		background: var(--noir-btn-gradient);
		box-shadow: 0 10rpx 24rpx rgba(var(--noir-primary-rgb), 0.30);
	}

	.th-ai-card__cta-txt--guest {
		font-size: 23rpx;
		font-weight: 600;
		color: var(--noir-text-warm);
	}

	.th-ai-card__cta-arr--guest {
		font-size: 28rpx;
		color: var(--noir-text-warm);
	}

	.th-ai-card__cta-hint {
		font-size: 20rpx;
		color: var(--noir-gold);
		font-weight: 500;
		white-space: nowrap;
	}

	.th-ai-card__preview--guest {
		display: block;
		margin-top: 16rpx;
		padding: 14rpx 16rpx;
		border-radius: 20rpx;
		border: 1rpx solid rgba(var(--noir-primary-rgb), 0.16);
		background: rgba(var(--noir-primary-rgb), 0.08);
	}

	.th-ai-card__preview-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10rpx;
	}

	.th-ai-card__teaser {
		display: flex;
		align-items: center;
		gap: 10rpx;
		margin-top: 10rpx;
		padding-top: 10rpx;
		border-top: 1rpx dashed rgba(var(--noir-primary-rgb), 0.18);
	}

	.th-ai-card__teaser-tag {
		flex-shrink: 0;
		height: 30rpx;
		padding: 0 10rpx;
		border-radius: 8rpx;
		background: rgba(var(--noir-gold-rgb), 0.18);
		color: var(--noir-gold-soft);
		font-size: 17rpx;
		line-height: 30rpx;
		font-weight: 600;
	}

	.th-ai-card__teaser-txt {
		flex: 1;
		min-width: 0;
		font-size: 20rpx;
		line-height: 1.35;
		color: var(--noir-text-sub);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.th-film {
		display: flex;
		flex-direction: column;
		gap: 16rpx;
	}

	/* 一张照片都没有：开启入口卡 */
	.th-film-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 40rpx 32rpx 36rpx;
		border-radius: 26rpx;
		border: 1rpx dashed rgba(var(--noir-gold-rgb), 0.3);
		background: rgba(var(--noir-gold-rgb), 0.05);
	}

	.th-film-empty__kicker {
		font-size: 18rpx;
		letter-spacing: 2rpx;
		color: rgba(var(--noir-gold-rgb), 0.6);
	}

	.th-film-empty__title {
		margin-top: 14rpx;
		font-size: 28rpx;
		font-weight: 500;
		color: var(--noir-text-strong);
	}

	.th-film-empty__desc {
		margin-top: 10rpx;
		font-size: 21rpx;
		line-height: 1.6;
		color: rgba(var(--noir-text-rgb), 0.52);
		text-align: center;
	}

	.th-film-empty__btn {
		margin-top: 24rpx;
		padding: 12rpx 40rpx;
		border-radius: 999rpx;
		background: linear-gradient(135deg, var(--home-07) 0%, var(--comp-07) 100%);
	}

	.th-film-empty__btn-txt {
		font-size: 22rpx;
		font-weight: 500;
		color: var(--home-01);
	}

	/* 4. 时光胶片 · 最近照片墙 */

	/* 宫格几何：可用宽 694rpx = 5×129.2 + 4×12，格间距 12rpx
	   具体铺排由 components/love-photo-grid 换算成 px 后绝对定位 */

	/* 宫格脚注 */
	.th-film-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 4rpx;
	}

	.th-film-foot__txt {
		font-size: 19rpx;
		color: var(--noir-text-muted);
	}

	.th-film-foot__go {
    display: flex;
		padding: 4rpx 16rpx;
		border-radius: 999rpx;
		border: 1rpx solid rgba(var(--noir-gold-rgb), 0.32);
		background: rgba(var(--noir-gold-rgb), 0.1);
	}

	.th-film-foot__go-txt {
		font-size: 18rpx;
		color: rgba(var(--home-09-rgb), 0.92);
	}

	/* LATEST MOMENT (保持原有样式) */
	.th-moment {
		display: flex;
		align-items: center;
		gap: 20rpx;
		padding: 22rpx 24rpx;
		border-radius: 26rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-glass-1);
	}

	.th-moment__img {
		width: 108rpx;
		height: 108rpx;
		border-radius: 18rpx;
		flex-shrink: 0;
	}

	.th-moment__ava {
		width: 84rpx;
		height: 84rpx;
		border-radius: 50%;
		background: linear-gradient(135deg, var(--home-03), var(--home-02));
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.th-moment__ava-txt {
		font-family: "Songti SC", serif;
		font-size: 30rpx;
		color: var(--noir-text-warm);
	}

	.th-moment__body {
		flex: 1;
		min-width: 0;
	}

	.th-moment__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.th-moment__name {
		font-size: 26rpx;
		font-weight: 500;
		color: var(--noir-text-strong);
	}

	.th-moment__time {
		font-size: 20rpx;
		color: rgba(var(--noir-text-rgb), 0.4);
	}

	.th-moment__txt {
		display: -webkit-box;
		margin-top: 8rpx;
		font-size: 24rpx;
		line-height: 1.6;
		color: var(--noir-text-sub);
		overflow: hidden;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
	}

	/* 6. AD */
	.th-ad-wrap {
		margin-top: 24rpx;
		border-radius: 24rpx;
		overflow: hidden;
	}

	/* 7. PLAN PREVIEW */
	.th-plan-row {
		padding: 22rpx 0;
		border-bottom: 1rpx solid rgba(var(--noir-wash-rgb), 0.06);
	}

	.th-plan-row--last {
		border-bottom: none;
	}

	.th-plan-row__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16rpx;
	}

	.th-plan-row__title {
		flex: 1;
		min-width: 0;
		font-size: 27rpx;
		font-weight: 500;
		color: var(--noir-text-strong);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.th-plan-row__desc {
		display: block;
		margin-top: 8rpx;
		font-size: 21rpx;
		color: rgba(var(--noir-text-rgb), 0.46);
	}

	.th-plan-prog {
		display: flex;
		align-items: center;
		gap: 14rpx;
		margin-top: 14rpx;
	}

	.th-plan-prog__track {
		flex: 1;
		height: 7rpx;
		border-radius: 4rpx;
		background: var(--noir-glass-3);
		overflow: hidden;
	}

	.th-plan-prog__fill {
		height: 100%;
		border-radius: 4rpx;
		background: linear-gradient(90deg, var(--noir-gold) 0%, var(--noir-coral-bright) 100%);
	}

	.th-plan-prog__pct {
		font-family: "SF Mono", "Consolas", monospace;
		font-size: 19rpx;
		color: var(--noir-gold);
	}

	/* 8. 今晚玩一局 · 聚会游戏速开 */
	.th-game-resume {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16rpx;
		padding: 20rpx 24rpx;
		margin-bottom: 16rpx;
		border-radius: 26rpx;
		border: 1rpx solid var(--noir-border-coral);
		background: linear-gradient(135deg, rgba(var(--noir-coral-rgb), 0.18), var(--noir-glass-1));
	}

	.th-game-resume__l {
		flex: 1;
		min-width: 0;
	}

	.th-game-resume__title {
		display: block;
		font-size: 26rpx;
		font-weight: 500;
		color: var(--noir-text-strong);
	}

	.th-game-resume__desc {
		display: block;
		margin-top: 4rpx;
		font-size: 20rpx;
		color: rgba(var(--noir-text-rgb), 0.56);
	}

	.th-game-grid {
		display: flex;
		gap: 14rpx;
	}

	.th-game-tile {
		flex: 1;
		min-width: 0;
		padding: 22rpx 18rpx 20rpx;
		border-radius: 26rpx;
		border: 1rpx solid var(--noir-border);
		background: var(--noir-glass-1);
	}

	.th-game-tile--hi {
		border-color: rgba(var(--noir-gold-rgb), 0.28);
		background: linear-gradient(155deg, rgba(var(--noir-gold-rgb), 0.11), var(--noir-glass-1));
	}

	.th-game-tile__ic {
		margin-bottom: 14rpx;
	}

	.th-game-tile__title {
		display: block;
		font-size: 25rpx;
		font-weight: 500;
		color: var(--noir-text-strong);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.th-game-tile__sub {
		display: block;
		margin-top: 6rpx;
		font-size: 19rpx;
		color: var(--noir-text-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.th-game-tile__pt {
		display: block;
		margin-top: 12rpx;
		font-family: "SF Mono", "Consolas", monospace;
		font-size: 18rpx;
		color: var(--noir-coral-bright);
	}

	/* 9. 宫格广告 & 页尾手札落款 */
	.th-ad-grid {
		margin-top: 28rpx;
		border-radius: 26rpx;
		overflow: hidden;
	}

	.th-footer-quote {
		margin-top: 40rpx;
		padding: 28rpx 16rpx 8rpx;
		border-top: 1rpx solid var(--noir-border-soft);
		text-align: center;
	}

	.th-footer-quote__txt {
		display: block;
		font-family: "Songti SC", "SimSun", serif;
		font-size: 24rpx;
		letter-spacing: 3rpx;
		color: rgba(var(--noir-text-rgb), 0.52);
	}

	.th-footer-quote__sub {
		display: block;
		margin-top: 8rpx;
		font-family: "SF Mono", "Consolas", monospace;
		font-size: 17rpx;
		letter-spacing: 4rpx;
		color: rgba(var(--noir-gold-rgb), 0.36);
	}
</style>
