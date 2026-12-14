<template>
	<view class="tab-shell" :class="themeClass">
		<view class="tab-shell__glow tab-shell__glow--l"></view>
		<view class="tab-shell__glow tab-shell__glow--r"></view>

		<view class="tab-shell__content">
			<tab-home
				v-if="mountedTabs.home"
				v-show="activeTab === 'home'"
				ref="tabHome"
				:settings="appSettings"
				:scroll-top="scrollTop"
				@switch-tab="handleSwitchTab"
			/>
			<tab-feed
				v-if="mountedTabs.feed"
				v-show="activeTab === 'feed'"
				ref="tabFeed"
				:scroll-top="scrollTop"
				@comment-visible-change="handleFeedCommentVisible"
			/>
			<tab-game
				v-if="mountedTabs.game"
				v-show="activeTab === 'game'"
				ref="tabGame"
				:settings="appSettings"
				:scroll-top="scrollTop"
			/>
			<tab-profile
				v-if="mountedTabs.profile"
				v-show="activeTab === 'profile'"
				ref="tabProfile"
				:settings="appSettings"
				:scroll-top="scrollTop"
				@switch-tab="handleSwitchTab"
			/>
		</view>

		<!-- 自定义 4-Tab 底部导航（原地组件切换，不使用 uni.reLaunch） -->
		<noir-tabbar
			v-show="!hideTabbar"
			ref="tabbar"
			:active="activeTab"
			:settings="appSettings"
			:in-shell="true"
			@change="handleSwitchTab"
			@refresh="handleRefreshActiveTab"
		/>

		<!-- 冷启动遮罩：底色跟随当前主题，数据回来前盖住首屏（含原生启动屏的浅色跳变） -->
		<love-boot-splash :visible="booting" :leaving="bootLeaving" />
	</view>
</template>

<script>
	import { loadAppSettings, readAppSettingsCache } from '../../common/app-settings.js'
	import { subscribeAuthChanged } from '../../common/auth-center.js'
	import { applySystemChrome } from '../../common/theme.js'
	import {
		getActiveTabKey,
		getVisibleTabItems,
		resolveTabKey,
		setActiveTabKey,
		subscribeTabChange
	} from '../../common/utils/tab-nav.js'
	import { tryShowInterstitialAd, cancelPendingInterstitialAd } from '../../common/utils/interstitial-ad.js'
	import TabHome from './tabbar/tab-home.vue'
	import TabFeed from './tabbar/tab-feed.vue'
	import TabGame from './tabbar/tab-game.vue'
	import TabProfile from './tabbar/tab-profile.vue'
	import LoveBootSplash from '@/components/love-boot-splash/love-boot-splash.vue'

	const INTERSTITIAL_AD_DELAY_MS = 4000
	// 登录事件刷新后，navigateAfterLogin 会延迟 300ms 再回跳、随后 onShow 又刷一次。
	// 用 600ms 聚合窗口（300ms 延时 + 跳转耗时留余量）把这两次并成一次请求；
	// 只对首页生效，其它 tab 的 refresh 会忽略这个参数。
	const AUTH_REFRESH_COALESCE_MS = 600

	// 启动遮罩：至少显示这么久（避免数据秒回时闪一下），最多等这么久（接口挂了也要放行）
	const BOOT_MIN_MS = 420
	const BOOT_MAX_MS = 2500
	const BOOT_FADE_MS = 260

	export default {
		components: {
			TabHome,
			TabFeed,
			TabGame,
			TabProfile,
			LoveBootSplash
		},
		data() {
			return {
				activeTab: 'home',
				mountedTabs: {
					home: true,
					feed: false,
					game: false,
					profile: false
				},
				appSettings: readAppSettingsCache(),
				scrollTop: 0,
				hideTabbar: false,
				unsubTab: null,
				unsubAuth: null,
				// 启动遮罩：初始就盖住屏幕，首屏数据回来（或超时）后淡出
				booting: true,
				bootLeaving: false,
				bootDataReady: false,
				bootStartedAt: Date.now(),
				bootTimer: null,
				bootReleaseTimer: null
			}
		},
		onLoad(options = {}) {
			// 首帧就要主题底色：page 已置为透明，窗口底色是那一帧唯一可见的颜色。
			// App.onLaunch 里虽然已经调过一次，但那时还没有页面实例，部分端会当成 no-op，
			// 这里带着页面上下文再强制同步一次（换主题时 applySystemChrome 也会自己刷）。
			applySystemChrome(null, true)
			// 初始化只确定「当前打开的是哪个 Tab」，数据刷新统一交给 onShow：
			// onLoad 与 onShow 会连续触发，两边都刷会对同一 Tab 发两轮首屏请求。
			const initKey = options.tab ? resolveTabKey(options.tab) : getActiveTabKey()
			this.activateTab(initKey, { refresh: false })
			if (initKey !== getActiveTabKey()) {
				// 路由参数 ?tab=xxx 优先（分享卡片 / redirectTo 冷启动落地），同步到全局总线，
				// 保证 tabbar 高亮、下次 onShow 的判定基准都指向同一个 Tab
				setActiveTabKey(initKey, { refresh: false })
			}
			this.syncPermissions(true).then((forcedHome) => {
				// 远端权限晚于 onShow 返回时，当前 Tab 可能已被运营端关闭，补刷一次首页
				if (forcedHome) this.$nextTick(() => this.refreshActiveTab(true))
			})

			this.unsubTab = subscribeTabChange(({ key, refresh }) => {
				this.activateTab(key, { refresh })
			})
			this.unsubAuth = subscribeAuthChanged(() => {
				// 登录 / 登出后紧跟着 onShow 还会刷一次，聚合窗口把两次并成一次
				this.refreshActiveTab(true, { coalesce: AUTH_REFRESH_COALESCE_MS })
			})

			tryShowInterstitialAd({ delay: INTERSTITIAL_AD_DELAY_MS })

			// 遮罩兜底：接口再慢也不能一直盖着（onShow 里的刷新正常返回会更早收起）
			this.bootTimer = setTimeout(() => this.markBootReady(), BOOT_MAX_MS)
		},
		onShow() {
			this.syncPermissions(false)
			// tabbar 页在 onShow 里按「当前打开的 Tab」刷新数据：
			// 全局总线可能已被别的入口改过（独立 tabbar 页点「首页」、二级页 goHomeTab、
			// 分享冷启动 ?tab=xxx），所以先与 getActiveTabKey() 对齐，再只刷这一个 Tab。
			// 隐藏的 Tab 不刷：它们重新显示时会各自走一次 onShow。
			const globalKey = getActiveTabKey()
			const switched = globalKey !== this.activeTab
			if (switched) {
				this.activateTab(globalKey, { refresh: false })
			}
			const flush = () => this.refreshActiveTab(true)
			const task = switched
				// 新 Tab 的内容刚被 v-if 挂载，等渲染完再取 ref，否则刷到的是空引用
				? this.$nextTick(flush)
				: flush()
			// 首屏数据落地（或首刷失败）后再收启动遮罩，避免露出还没数据的空壳
			Promise.resolve(task).then(
				() => this.markBootReady(),
				() => this.markBootReady()
			)
		},
		onUnload() {
			cancelPendingInterstitialAd()
			if (this.unsubTab) {
				this.unsubTab()
				this.unsubTab = null
			}
			if (this.unsubAuth) {
				this.unsubAuth()
				this.unsubAuth = null
			}
			if (this.bootTimer) {
				clearTimeout(this.bootTimer)
				this.bootTimer = null
			}
			if (this.bootReleaseTimer) {
				clearTimeout(this.bootReleaseTimer)
				this.bootReleaseTimer = null
			}
		},
		onPageScroll(e) {
			const next = Math.max(0, Number(e && e.scrollTop || 0))
			if (next !== this.scrollTop) {
				this.scrollTop = next
			}
		},
		async onPullDownRefresh() {
			try {
				// 先对齐权限（可能把已关闭的 Tab 切回首页），再刷「最终」当前 Tab
				await this.syncPermissions(true, { force: true })
				await this.refreshActiveTab(true)
			} finally {
				uni.stopPullDownRefresh()
			}
		},
		onReachBottom() {
			if (this.activeTab === 'feed' && this.$refs.tabFeed && typeof this.$refs.tabFeed.loadMore === 'function') {
				this.$refs.tabFeed.loadMore()
			}
		},
		methods: {
			/**
			 * 首屏数据就绪（或兜底超时）→ 收起启动遮罩。
			 * 内部保证至少显示 BOOT_MIN_MS：数据秒回时也留一点时间，避免闪一下反而更花。
			 */
			markBootReady() {
				if (this.bootDataReady) return
				this.bootDataReady = true
				if (this.bootTimer) {
					clearTimeout(this.bootTimer)
					this.bootTimer = null
				}
				if (this.bootReleaseTimer) {
					clearTimeout(this.bootReleaseTimer)
				}
				const elapsed = Date.now() - this.bootStartedAt
				this.bootReleaseTimer = setTimeout(() => this.releaseBoot(), Math.max(0, BOOT_MIN_MS - elapsed))
			},
			/** 先淡出再卸载：leaving 只负责透明度，元素等过渡结束再交给 v-if 移除 */
			releaseBoot() {
				if (!this.booting || this.bootLeaving) return
				this.bootLeaving = true
				setTimeout(() => {
					this.booting = false
				}, BOOT_FADE_MS)
			},
			/**
			 * 对齐模块权限与当前 Tab。
			 * @param {boolean} remote 是否向服务端拉一次
			 * @param {object} options force=true 时绕过节流（下拉刷新 / 点当前 tab 这类用户主动行为）
			 * @returns {Promise<boolean>} 当前 Tab 因被关闭而强制切回首页时返回 true
			 */
			async syncPermissions(remote = false, options = {}) {
				this.appSettings = readAppSettingsCache()
				if (remote) {
					// 首次对齐不 force：App.onLaunch 刚拉过的那次会被 TTL / 飞行中复用，
					// 只有用户主动刷新才绕过节流，避免冷启动发两次 getModuleVisibility
					const latest = await loadAppSettings({ force: options.force === true })
					if (latest) this.appSettings = latest
				}
				const visibleKeys = getVisibleTabItems(this.appSettings).map((t) => t.key)
				if (!visibleKeys.includes(this.activeTab)) {
					this.activeTab = 'home'
					setActiveTabKey('home', { refresh: false })
					return true
				}
				return false
			},
			activateTab(key, { refresh = true } = {}) {
				const safeKey = resolveTabKey(key)
				this.mountedTabs[safeKey] = true
				this.activeTab = safeKey
				if (safeKey !== 'feed') {
					this.hideTabbar = false
				}
				if (refresh) {
					this.$nextTick(() => {
						this.refreshActiveTab(true)
					})
				}
			},
			handleFeedCommentVisible(visible) {
				this.hideTabbar = Boolean(visible)
			},
			handleSwitchTab(key) {
				const safeKey = resolveTabKey(key)
				this.scrollTop = 0
				setActiveTabKey(safeKey, { refresh: true })
				this.syncPermissions(false)
				if (typeof uni.pageScrollTo === 'function') {
					uni.pageScrollTo({ scrollTop: 0, duration: 0 })
				}
			},
			async handleRefreshActiveTab() {
				// 点 tabbar 当前项：权限可能刚被运营端改过，先对齐再刷同一个 Tab
				await this.syncPermissions(true, { force: true })
				await this.refreshActiveTab(true)
			},
			async refreshActiveTab(force = true, options = {}) {
				const refMap = {
					home: this.$refs.tabHome,
					feed: this.$refs.tabFeed,
					game: this.$refs.tabGame,
					profile: this.$refs.tabProfile
				}
				const comp = refMap[this.activeTab]
				if (comp && typeof comp.refresh === 'function') {
					await comp.refresh(Object.assign({ force }, options))
				}
			}
		}
	}
</script>

<style scoped>
	.tab-shell {
		position: relative;
		min-height: 100vh;
		background:
			radial-gradient(88% 40% at 50% 0%, var(--noir-page-glow) 0%, rgba(var(--noir-bg-rgb), 0) 68%),
			var(--noir-bg);
		color: var(--noir-text);
		overflow-x: hidden;
	}

	.tab-shell__glow {
		position: fixed;
		width: 380rpx;
		height: 380rpx;
		border-radius: 50%;
		filter: blur(52rpx);
		opacity: 0.24;
		pointer-events: none;
		z-index: 0;
	}

	.tab-shell__glow--l {
		top: -120rpx;
		left: -140rpx;
		background: rgba(var(--noir-coral-rgb), 0.36);
	}

	.tab-shell__glow--r {
		top: 260rpx;
		right: -140rpx;
		background: rgba(var(--noir-gold-rgb), 0.24);
	}

	.tab-shell__content {
		position: relative;
	}
</style>
