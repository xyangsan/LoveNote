<template>
	<view
		:id="wrapperDomId"
		class="love-auto-video"
		:style="customStyle"
		:data-video-id="videoDomId"
		@click.stop="openFullscreen"
	>
		<view v-if="!activated && displayPoster" class="love-auto-video__poster-box">
			<image
				class="love-auto-video__poster"
				:src="displayPoster"
				:mode="posterImageMode"
				lazy-load
				webp
			></image>
			<view class="love-auto-video__play-badge">
				<text class="love-auto-video__play-icon">▶</text>
			</view>
		</view>
		<video
			v-else
			:id="videoDomId"
			class="love-auto-video__video"
			:src="src"
			:poster="displayPoster"
			:object-fit="objectFit"
			:autoplay="false"
			:loop="inlineLoop && !isFullscreen"
			:muted="muted"
			:controls="isFullscreen && fullscreenControls"
			:show-play-btn="isFullscreen"
			:show-center-play-btn="isFullscreen"
			:show-fullscreen-btn="false"
			:enable-progress-gesture="isFullscreen"
			@fullscreenchange="handleFullscreenChange"
			@loadedmetadata="handleVideoReady"
			@error="handleVideoError"
			@click.stop="openFullscreen"
		></video>
	</view>
</template>

<script>
import { buildCoverCdnUrl } from '../../common/utils/file-upload.js'

function normalizeDomId(value = '') {
	const raw = String(value || '').trim()
	const safeValue = raw.replace(/[^\w-]/g, '_')
	return /^[A-Za-z_]/.test(safeValue) ? safeValue : `v_${safeValue || 'auto_video'}`
}

export default {
	name: 'LoveAutoVideo',
	props: {
		videoId: {
			type: String,
			default: ''
		},
		src: {
			type: String,
			default: ''
		},
		poster: {
			type: String,
			default: ''
		},
		customStyle: {
			type: [Object, String],
			default: () => ({})
		},
		objectFit: {
			type: String,
			default: 'contain'
		},
		fullscreenDirection: {
			type: Number,
			default: 0
		},
		fullscreenControls: {
			type: Boolean,
			default: true
		},
		inlineLoop: {
			type: Boolean,
			default: false
		}
	},
	data() {
		return {
			localVideoId: `love_auto_video_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
			videoContext: null,
			isFullscreen: false,
			pendingFullscreen: false,
			activated: false,
			muted: true,
			playTimer: null,
			fullscreenTimer: null
		}
	},
	computed: {
		videoDomId() {
			return normalizeDomId(this.videoId || this.localVideoId)
		},
		wrapperDomId() {
			return `${this.videoDomId}_wrap`
		},
		displayPoster() {
			return buildCoverCdnUrl(this.poster || '')
		},
		posterImageMode() {
			return this.objectFit === 'cover' ? 'aspectFill' : 'aspectFit'
		}
	},
	watch: {
		src() {
			this.pause()
			this.activated = false
			this.videoContext = null
		}
	},
	beforeDestroy() {
		this.pause()
	},
	unmounted() {
		this.pause()
	},
	methods: {
		getVideoContext() {
			if (!this.videoContext) {
				this.videoContext = uni.createVideoContext(this.videoDomId, this)
			}
			return this.videoContext
		},
		handleVideoReady() {
			this.$emit('ready')
		},
		clearPendingPlay() {
			if (this.playTimer) {
				clearTimeout(this.playTimer)
				this.playTimer = null
			}
		},
		clearFullscreenTimer() {
			if (this.fullscreenTimer) {
				clearTimeout(this.fullscreenTimer)
				this.fullscreenTimer = null
			}
		},
		playVideo(delay = 0) {
			this.clearPendingPlay()
			this.playTimer = setTimeout(() => {
				this.playTimer = null
				if (!this.src) {
					return
				}
				const context = this.getVideoContext()
				if (!context || typeof context.play !== 'function') {
					return
				}
				try {
					const playResult = context.play()
					if (playResult && typeof playResult.catch === 'function') {
						playResult.catch(() => {})
					}
				} catch (error) {
					console.warn('video play failed', error)
				}
			}, delay)
		},
		playMuted() {
			if (!this.src || this.isFullscreen || this.pendingFullscreen) {
				return
			}
			this.activated = true
			this.muted = true
			this.$nextTick(() => this.playVideo(80))
		},
		pause() {
			this.clearPendingPlay()
			this.clearFullscreenTimer()
			this.pendingFullscreen = false
			const context = this.getVideoContext()
			if (this.isFullscreen && context && typeof context.exitFullScreen === 'function') {
				context.exitFullScreen()
			}
			if (context && typeof context.pause === 'function') {
				context.pause()
			}
			this.muted = true
		},
		exitFullscreen() {
			this.clearFullscreenTimer()
			this.pendingFullscreen = false
			const context = this.getVideoContext()
			if (context && typeof context.exitFullScreen === 'function') {
				context.exitFullScreen()
			}
		},
		playFullscreen() {
			if (!this.src || this.isFullscreen || this.pendingFullscreen) {
				return
			}
			this.clearPendingPlay()
			this.clearFullscreenTimer()
			this.activated = true
			this.pendingFullscreen = true
			this.muted = true
			this.fullscreenTimer = setTimeout(() => {
				if (!this.isFullscreen) {
					this.pendingFullscreen = false
				}
				this.fullscreenTimer = null
			}, 1600)
			this.$nextTick(() => {
				const context = this.getVideoContext()
				if (context && typeof context.requestFullScreen === 'function') {
					context.requestFullScreen({
						direction: this.fullscreenDirection
					})
				}
			})
		},
		openFullscreen() {
			this.playFullscreen()
		},
		handleFullscreenChange(event = {}) {
			const detail = event.detail || {}
			const fullscreen = Boolean(detail.fullScreen || detail.fullscreen)
			this.clearFullscreenTimer()
			this.pendingFullscreen = false
			this.isFullscreen = fullscreen
			this.muted = !fullscreen
			this.$emit('fullscreenchange', {
				fullscreen
			})
			if (fullscreen) {
				this.$nextTick(() => this.playVideo(80))
				return
			}
			this.clearPendingPlay()
			this.muted = true
			this.$emit('fullscreenclose')
		},
		handleVideoError(event = {}) {
			this.$emit('error', event)
		}
	}
}
</script>

<style>
.love-auto-video {
	display: inline-block;
	overflow: hidden;
	border-radius: 8rpx;
	background: var(--viewer-01);
	vertical-align: top;
}

.love-auto-video__video,
.love-auto-video__poster-box,
.love-auto-video__poster {
	display: block;
	width: 100%;
	height: 100%;
	border-radius: inherit;
}

.love-auto-video__poster-box {
	position: relative;
}

.love-auto-video__play-badge {
	position: absolute;
	top: 50%;
	left: 50%;
	width: 84rpx;
	height: 84rpx;
	margin: -42rpx 0 0 -42rpx;
	border-radius: 50%;
	background: rgba(0, 0, 0, 0.46);
	border: 1.5rpx solid rgba(255, 255, 255, 0.35);
	display: flex;
	align-items: center;
	justify-content: center;
}

.love-auto-video__play-icon {
	font-size: 30rpx;
	color: #FFFFFF;
	margin-left: 6rpx;
}
</style>
