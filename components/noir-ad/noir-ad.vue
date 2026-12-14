<template>
	<!-- #ifdef MP-WEIXIN -->
	<view
		class="noir-ad"
		@touchstart="handleTouchStart"
		@touchend="handleTouchEnd"
		@touchcancel="handleTouchCancel"
		@tap="handleAdTap"
	>
		<template v-if="adMounted">
			<ad
				v-if="unitId === 'adunit-230be1ed0ea4b29b'"
				unit-id="adunit-230be1ed0ea4b29b"
				:ad-theme="resolvedTheme"
				@load="handleAdLoad"
				@error="handleAdError"
				@close="handleAdClose"
			></ad>
			<ad
				v-else-if="unitId === 'adunit-7a1e5e50b619b450'"
				unit-id="adunit-7a1e5e50b619b450"
				:ad-theme="resolvedTheme"
				@load="handleAdLoad"
				@error="handleAdError"
				@close="handleAdClose"
			></ad>
			<ad
				v-else-if="unitId === 'adunit-38461899baf8b875'"
				unit-id="adunit-38461899baf8b875"
				:ad-theme="resolvedTheme"
				@load="handleAdLoad"
				@error="handleAdError"
				@close="handleAdClose"
			></ad>
			<ad
				v-else-if="unitId === 'adunit-7da35bd90c83c292'"
				unit-id="adunit-7da35bd90c83c292"
				:ad-theme="resolvedTheme"
				@load="handleAdLoad"
				@error="handleAdError"
				@close="handleAdClose"
			></ad>
		</template>
	</view>
	<!-- #endif -->
</template>

<script>
	const REMOUNT_GAP_MS = 80
	const RELOAD_COOLDOWN_MS = 1000
	const TAP_MOVE_THRESHOLD = 12
	const TAP_MAX_DURATION_MS = 500
	const TOUCH_HIDE_WINDOW_MS = 1500

	export default {
		name: 'NoirAd',
		props: {
			unitId: {
				type: String,
				required: true
			},
			adTheme: {
				type: String,
				default: ''
			},
			reloadDelay: {
				type: Number,
				default: 600
			}
		},
		emits: ['load', 'error', 'close', 'reload'],
		data() {
			return {
				adMounted: true,
				reloading: false,
				pendingReload: false,
				reloadOnReturn: false,
				lastReloadAt: 0,
				recentTouchAt: 0,
				touchStartInfo: null,
				delayTimer: null,
				remountTimer: null,
				onAppHideHandler: null,
				onAppShowHandler: null
			}
		},
		computed: {
			resolvedTheme() {
				return this.adTheme === 'black' ? 'black' : 'white'
			}
		},
		mounted() {
			if (typeof uni !== 'undefined' && typeof uni.onAppHide === 'function') {
				this.onAppHideHandler = () => {
					const recentlyTouched = Boolean(
						this.recentTouchAt && (Date.now() - this.recentTouchAt < TOUCH_HIDE_WINDOW_MS)
					)
					if (this.pendingReload || recentlyTouched) {
						this.clearDelayTimer()
						this.pendingReload = false
						this.reloadOnReturn = true
						this.recentTouchAt = 0
					}
				}
				uni.onAppHide(this.onAppHideHandler)
			}
			if (typeof uni !== 'undefined' && typeof uni.onAppShow === 'function') {
				this.onAppShowHandler = () => {
					if (this.reloadOnReturn) {
						this.reloadOnReturn = false
						this.reloadAd()
					}
				}
				uni.onAppShow(this.onAppShowHandler)
			}
		},
		beforeDestroy() {
			this.cleanup()
		},
		beforeUnmount() {
			this.cleanup()
		},
		methods: {
			clearDelayTimer() {
				if (this.delayTimer) {
					clearTimeout(this.delayTimer)
					this.delayTimer = null
				}
			},
			clearReloadTimers() {
				this.clearDelayTimer()
				if (this.remountTimer) {
					clearTimeout(this.remountTimer)
					this.remountTimer = null
				}
			},
			cleanup() {
				this.clearReloadTimers()
				this.pendingReload = false
				this.reloadOnReturn = false
				this.touchStartInfo = null
				if (this.onAppHideHandler && typeof uni !== 'undefined' && typeof uni.offAppHide === 'function') {
					uni.offAppHide(this.onAppHideHandler)
				}
				this.onAppHideHandler = null
				if (this.onAppShowHandler && typeof uni !== 'undefined' && typeof uni.offAppShow === 'function') {
					uni.offAppShow(this.onAppShowHandler)
				}
				this.onAppShowHandler = null
			},
			handleTouchStart(e) {
				const touch = (e && e.touches && e.touches[0]) || (e && e.changedTouches && e.changedTouches[0]) || null
				const now = Date.now()
				this.recentTouchAt = now
				if (touch) {
					this.touchStartInfo = {
						x: Number(touch.clientX ?? touch.pageX ?? 0),
						y: Number(touch.clientY ?? touch.pageY ?? 0),
						at: now
					}
				} else {
					this.touchStartInfo = { x: 0, y: 0, at: now }
				}
			},
			handleTouchEnd(e) {
				const start = this.touchStartInfo
				this.touchStartInfo = null
				if (!start) return
				const touch = (e && e.changedTouches && e.changedTouches[0]) || (e && e.touches && e.touches[0]) || null
				const dt = Date.now() - start.at
				if (!touch) {
					if (dt < TAP_MAX_DURATION_MS) {
						this.scheduleReloadAfterClick()
					}
					return
				}
				const endX = Number(touch.clientX ?? touch.pageX ?? 0)
				const endY = Number(touch.clientY ?? touch.pageY ?? 0)
				const dx = Math.abs(endX - start.x)
				const dy = Math.abs(endY - start.y)
				if (dx < TAP_MOVE_THRESHOLD && dy < TAP_MOVE_THRESHOLD && dt < TAP_MAX_DURATION_MS) {
					this.scheduleReloadAfterClick()
				}
			},
			handleTouchCancel() {
				this.touchStartInfo = null
			},
			handleAdTap() {
				this.scheduleReloadAfterClick()
			},
			scheduleReloadAfterClick() {
				if (!this.adMounted || this.reloading || this.pendingReload || this.reloadOnReturn) {
					return
				}
				if (this.lastReloadAt && Date.now() - this.lastReloadAt < RELOAD_COOLDOWN_MS) {
					return
				}
				this.pendingReload = true
				this.recentTouchAt = Date.now()
				const delay = Math.max(0, Number(this.reloadDelay) || 600)
				this.delayTimer = setTimeout(() => {
					this.delayTimer = null
					if (!this.pendingReload) return
					this.pendingReload = false
					this.reloadAd()
				}, delay)
			},
			reloadAd() {
				if (this.reloading) return
				this.clearReloadTimers()
				this.pendingReload = false
				this.reloadOnReturn = false
				this.recentTouchAt = 0
				this.reloading = true
				this.lastReloadAt = Date.now()
				this.adMounted = false
				this.remountTimer = setTimeout(() => {
					this.remountTimer = null
					this.adMounted = true
					this.reloading = false
					this.$emit('reload')
				}, REMOUNT_GAP_MS)
			},
			handleAdLoad(e) {
				this.$emit('load', e)
			},
			handleAdError(e) {
				this.$emit('error', e)
			},
			handleAdClose(e) {
				this.clearReloadTimers()
				this.pendingReload = false
				this.reloadOnReturn = false
				this.recentTouchAt = 0
				this.$emit('close', e)
			}
		}
	}
</script>

<style scoped>
	.noir-ad {
		width: 100%;
		display: block;
	}
</style>
