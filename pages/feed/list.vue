<template>
	<view class="moments-page" :class="themeClass" @click="closeActionPanel">
		<view
			class="feed-navbar"
			:class="{ 'feed-navbar--opaque': navBarOpaque }"
			:style="{ paddingTop: statusBarHeight + 'px', backgroundColor: navBarBgColor }"
		>
			<view class="feed-navbar__content" :style="{ height: navContentHeight + 'px' }">
				<view class="feed-navbar__side feed-navbar__side--left">
					<view style="width: 60rpx;"></view>
				</view>
				<view class="feed-navbar__center">
					<text
						class="feed-navbar__title"
						:class="{ 'feed-navbar__title--opaque': navBarOpaque }"
						:style="{ color: navTextColor }"
					>双人日常</text>
				</view>
				<view class="feed-navbar__side feed-navbar__side--right">
					<view class="feed-navbar__actions" :style="{ marginRight: navRightInset + 'px' }">
						<view class="feed-navbar__cover-action" :class="{ 'feed-navbar__cover-action--opaque': navBarOpaque }" @click.stop="openCoverActionSheet">
							<text class="feed-navbar__cover-text" :style="{ color: navTextColor }">{{ '编辑封面' }}</text>
						</view>
						<view class="feed-navbar__publish" :class="{ 'feed-navbar__publish--opaque': navBarOpaque }" @click.stop="goPublish()">
							<fui-icon name="camera-fill" :size="48" :color="navTextColor"></fui-icon>
						</view>
					</view>
				</view>
			</view>
		</view>
		<view class="moments-shell">

			<view class="moments-header">
				<image
					class="moments-header__cover"
					:src="displayCoverImage"
					mode="aspectFill"
					webp
				></image>
				<view class="moments-header__mask"></view>
				<view class="moments-header__user">
					<text class="moments-header__name">{{ headerNickname }}</text>
					<fui-avatar
						class="moments-header__avatar"
						:src="displayHeaderAvatar"
						error-src="/static/user-empty.png"
						width="120"
						height="120"
						background="rgba(var(--noir-wash-rgb), 0.10)"
						radius="14"
						webp
					></fui-avatar>
				</view>
			</view>
			<view v-if="loading && postList.length === 0" class="state-block">
				<fui-loading type="rotate" size="44"></fui-loading>
				<text class="state-block__text">{{ '加载中...' }}</text>
			</view>

			<view v-else-if="postList.length === 0" class="state-block">
				<image class="state-block__icon" src="/static/user-empty.png" mode="aspectFit" />
				<text class="state-block__title">还没有双人日常</text>
				<text class="state-block__text">{{ noCouple ? '发布第一条日常，绑定情侣后 TA 也能看到。' : '发布第一条日常，记录你们的今天。' }}</text>
			</view>

			<view v-else class="moments-list">
				<template v-for="item in displayList" :key="item.key">
					<view v-if="item.type === 'ad'" class="ad-view">
						<!-- #ifdef MP-WEIXIN -->
						<noir-ad unit-id="adunit-230be1ed0ea4b29b" />
						<!-- #endif -->
					</view>
					<view v-else class="moment-item" @click.stop>
						<fui-avatar
							:src="getAuthorAvatarUrl(item.post)"
							error-src="/static/user-empty.png"
							width="84"
							height="84"
							background="rgba(var(--noir-wash-rgb), 0.10)"
							radius="12"
							webp
						></fui-avatar>

						<view class="moment-item__main">
							<text class="moment-item__nickname">{{ item.post.author_snapshot && item.post.author_snapshot.nickname || '恋人' }}</text>

							<text v-if="item.post.content" class="moment-item__content" selectable>{{ item.post.content }}</text>

							<view
								v-if="isVideoPost(item.post)"
								class="moment-video-wrap feed-video-observer"
								:data-video-id="getFeedVideoId(item.post)"
							>
								<love-auto-video
									:ref="getFeedVideoRef(item.post)"
									:video-id="getFeedVideoId(item.post)"
									:custom-style="singleMediaBoxStyle(item.post)"
									:src="getPostMediaOriginalUrl(item.post.media_list[0])"
									:poster="getPostMediaThumbnailUrl(item.post.media_list[0])"
									object-fit="contain"
									inline-loop
									@fullscreenclose="handleVideoFullscreenClose(item.post)"
								></love-auto-video>
							</view>

							<image
								v-else-if="isImagePost(item.post) && item.post.media_list.length === 1"
								class="moment-image--single"
								:style="singleMediaBoxStyle(item.post)"
								:src="getSinglePostMediaUrl(item.post.media_list[0])"
								mode="aspectFill"
								lazy-load
								webp
								@click.stop="previewImages(item.post, 0)"
							/>

							<view v-else-if="isImagePost(item.post)" class="moment-images">
								<image
									v-for="(media, index) in item.post.media_list"
									:key="`${item.post._id}_${index}`"
									class="moment-images__item"
									:src="getGridPostMediaUrl(media)"
									mode="aspectFill"
									lazy-load
									webp
									@click.stop="previewImages(item.post, index)"
								/>
							</view>

							<text v-if="locationText(item.post)" class="moment-item__location">{{ locationText(item.post) }}</text>

							<view class="moment-item__meta-row">
								<view class="moment-item__meta-left">
									<text class="moment-item__time">{{ formatTime(item.post.create_time) }}</text>
									<text
										v-if="item.post.is_self"
										class="moment-item__delete"
										@click.stop="handleDelete(item.post)"
									>{{ '删除' }}</text>
								</view>

								<view class="moment-actions">
									<view
										v-if="activeActionPostId === item.post._id"
										class="moment-action-panel"
										@click.stop
									>
										<text class="moment-action-panel__item" @click.stop="toggleLike(item.post)">{{ item.post.is_liked ? '取消赞' : '赞' }}</text>
										<view class="moment-action-panel__divider"></view>
										<text class="moment-action-panel__item" @click.stop="openCommentInput(item.post)">{{ '评论' }}</text>
									</view>
									<view class="moment-action-trigger" @click.stop="toggleActionPanel(item.post)">
										<view class="moment-action-trigger__dot"></view>
										<view class="moment-action-trigger__dot"></view>
									</view>
								</view>
							</view>

							<view v-if="hasInteractions(item.post)" class="moment-interactions">
								<view class="moment-interactions__triangle"></view>

								<view v-if="Number(item.post.like_count || 0) > 0" class="moment-like-row">
									<text class="moment-like-row__icon">{{ '♥' }}</text>
									<text class="moment-like-row__text">{{ likeSummary(item.post) }}</text>
								</view>

								<view
									v-if="Array.isArray(item.post.comment_list) && item.post.comment_list.length"
									class="moment-comment-list"
									:class="{ 'moment-comment-list--with-like': Number(item.post.like_count || 0) > 0 }"
								>
									<view v-for="comment in item.post.comment_list" :key="comment.comment_id" class="moment-comment-item">
										<fui-avatar
											:src="comment.avatar_url"
											error-src="/static/user-empty.png"
											width="44"
											height="44"
											background="rgba(var(--noir-wash-rgb), 0.10)"
											radius="8"
										></fui-avatar>

										<view class="moment-comment-item__main">
											<view class="moment-comment-item__head">
												<text class="moment-comment-item__name">{{ comment.nickname || '用户' }}</text>
												<text class="moment-comment-item__time">{{ formatCommentTime(comment.create_time) }}</text>
											</view>
											<text
												class="moment-comment-item__content"
												@click.stop="openCommentInput(item.post, comment)"
											>{{ commentDisplayContent(comment) }}</text>
										</view>
									</view>
								</view>
							</view>
						</view>
					</view>
				</template>
			</view>

			<view v-if="!loading && postList.length > 0 && !pagination.hasMore" class="load-more">
				<text class="load-more__text">已经到底了</text>
			</view>
		</view>

		<love-editor-picker
			:visible="commentEditorVisible"
			:value="commentDraft"
			:placeholder="commentPlaceholder"
			@input="commentDraft = $event"
			@close="handleCommentEditorClose"
			@send="submitComment"
		></love-editor-picker>
		<fui-actionsheet
			:show="coverActionSheet.show"
			:item-list="coverActionItems"
			@cancel="closeCoverActionSheet"
			@click="handleCoverActionSheetClick"
		></fui-actionsheet>

		<qf-image-cropper
			v-if="coverCropperVisible"
			ref="coverCropper"
			:src="coverCropperSrc"
			:choosable="false"
			:width="720"
			:height="420"
			file-type="jpg"
			:z-index="1200"
			@crop="handleCoverCrop"
		>
			<view class="cover-cropper__cancel" @click="cancelCoverCropper">{{ '取消' }}</view>
		</qf-image-cropper>

		<love-couple-guide scene="feed" :active="noCouple" />
		<noir-tabbar active="feed" @refresh="loadPostList(true)" />
	</view>
</template>

<script>
import { navigateToTab } from '@/common/utils/tab-nav.js'
import { DEFAULT_AVATAR, getCachedUserProfile } from '../../common/auth-center.js'
import { getDailyApi } from '../../common/api/daily.js'
import { getUserApi } from '../../common/api/user.js'
import {
	uploadFileWithModule,
	compressImageBeforeUpload,
	buildAvatarCdnUrl,
	buildThumbCdnUrl,
	buildCoverCdnUrl
} from '../../common/utils/file-upload.js'
import { openImageViewer } from '../../common/utils/image-viewer.js'
import { ensureEmojiFontLoaded } from '@/common/utils/font-loader.js'
import { useAppStateStore } from '../../store/app-state.js'
import { requirePageLogin } from '@/common/auth-entry.js'
import { getThemeCoral, getThemeArt } from '@/common/theme.js'
import { consumePageRefresh } from '@/common/utils/page-refresh.js'
import LoveCoupleGuide from '@/components/love-couple-guide/love-couple-guide.vue'
import LoveEditorPicker from './components/love-editor-picker/love-editor-picker.vue'

// 发布页保存成功后会打这个标记，列表页在 onShow 里消费并重拉首屏
const FEED_REFRESH_KEY = 'feed'

// 广告插入：每 10~20 条动态之间随机插入一条广告；总数不足 10 条时在末尾补一条
// 用 adSeed 做伪随机，保证同一次加载内插入位置稳定（点赞/评论更新列表时广告不跳动）
const AD_SEED_MAX = 2147483647
const AD_MIN_THRESHOLD = 10

// 破坏性操作（删除封面）固定用红：主题强调色在青野/樱粉下会变成绿/粉，看不出「危险」
const DANGER_TEXT_COLOR = '#D93A34'

function buildAdPositions(total = 0, seed = 0) {
	if (total <= 0) {
		return []
	}
	if (total < AD_MIN_THRESHOLD) {
		return [total]
	}
	let state = Math.floor(Math.abs(Number(seed) || 0)) % AD_SEED_MAX || 1
	const random = () => {
		state = (state * 48271) % AD_SEED_MAX
		return state / AD_SEED_MAX
	}
	const positions = []
	let cursor = AD_MIN_THRESHOLD + Math.floor(random() * 11) // 10~20
	while (cursor <= total) {
		positions.push(cursor)
		cursor += AD_MIN_THRESHOLD + Math.floor(random() * 11)
	}
	return positions
}

function formatDateTime(timestamp) {
	if (!timestamp) {
		return ''
	}

	const date = new Date(Number(timestamp))
	if (Number.isNaN(date.getTime())) {
		return ''
	}

	const year = date.getFullYear()
	const month = `${date.getMonth() + 1}`.padStart(2, '0')
	const day = `${date.getDate()}`.padStart(2, '0')
	const hour = `${date.getHours()}`.padStart(2, '0')
	const minute = `${date.getMinutes()}`.padStart(2, '0')
	return `${year}-${month}-${day} ${hour}:${minute}`
}

function resolvePostCover(post = {}) {
	const mediaList = Array.isArray(post.media_list) ? post.media_list : []
	if (!mediaList.length) {
		return ''
	}
	const firstMedia = mediaList[0] || {}
	return getFeedMediaThumbnailUrl(firstMedia)
}

function getFeedMediaThumbnailUrl(media = {}) {
	return String(media.thumbnail_url || media.url || '').trim()
}

function getFeedMediaOriginalUrl(media = {}) {
	return String(media.url || media.thumbnail_url || '').trim()
}

function isChooseCanceledError(error = {}) {
	const message = String((error && (error.errMsg || error.message)) || '').toLowerCase()
	return message.includes('cancel')
}

function getChooseResultFilePath(result = {}) {
	const tempFiles = Array.isArray(result.tempFiles) ? result.tempFiles : []
	if (tempFiles.length) {
		const firstFile = tempFiles[0] && typeof tempFiles[0] === 'object' ? tempFiles[0] : {}
		const filePath = String(firstFile.tempFilePath || firstFile.path || '').trim()
		if (filePath) {
			return filePath
		}
	}

	const tempFilePaths = Array.isArray(result.tempFilePaths) ? result.tempFilePaths : []
	if (tempFilePaths.length) {
		return String(tempFilePaths[0] || '').trim()
	}

	return ''
}

export default {
	components: {
		LoveCoupleGuide,
		LoveEditorPicker
	},
	data() {
		return {
			loading: false,
			noCouple: false,
			postList: [],
			adSeed: 0,
			pagination: {
				page: 1,
				pageSize: 10,
				total: 0,
				hasMore: true
			},
			activeActionPostId: '',
			headerProfile: {
				nickname: '',
				avatarUrl: '',
				momentsCoverUrl: '',
				momentsCoverFileId: ''
			},
			coverActionSheet: {
				show: false
			},
			coverCropperVisible: false,
			coverCropperSrc: '',
			coverUploading: false,
			appStateStore: null,
			commentEditorVisible: false,
			commentDraft: '',
			commentTargetPostId: '',
			commentReplyCommentId: '',
			commentReplyNickname: '',
			videoObserver: null,
			visibleVideoMap: {},
			activeAutoVideoId: '',
			autoVideoRetryTimer: null,
			autoVideoRetryCount: 0,
			statusBarHeight: 0,
			navContentHeight: 44,
			navBarHeight: 44,
			navRightInset: 12,
			navBarOpaque: false
		}
	},
	onLoad() {
		// 未登录先跳登录页，登录成功后由登录页 redirect 回本页（分享 / 扫码可直接落地本页）
		if (!requirePageLogin()) return
		ensureEmojiFontLoaded()
		this.setupNavBar()
		this.syncHeaderProfile()
		this.loadPostList(true)
	},
	computed: {
		headerNickname() {
			const nickname = String(this.headerProfile.nickname || '').trim()
			return nickname || '我'
		},
		headerAvatar() {
			const avatar = String(this.headerProfile.avatarUrl || '').trim()
			return avatar || DEFAULT_AVATAR
		},
		displayHeaderAvatar() {
			return buildAvatarCdnUrl(this.headerAvatar)
		},
		coverImage() {
			const customCover = String(this.headerProfile.momentsCoverUrl || '').trim()
			if (customCover) {
				return customCover
			}
			const firstPost = this.postList.find((item) => Array.isArray(item.media_list) && item.media_list.length)
			const mediaCover = firstPost ? resolvePostCover(firstPost) : ''
			// 第一条带媒体的动态作封面，没有则用当前主题的兜底图
			return mediaCover || getThemeArt('feed')
		},
		displayCoverImage() {
			return buildCoverCdnUrl(this.coverImage)
		},
		hasCustomCover() {
			// url 与 fileId 任一存在都算「设置过封面」：老数据可能只有 fileId
			return Boolean(
				String(this.headerProfile.momentsCoverUrl || '').trim()
				|| String(this.headerProfile.momentsCoverFileId || '').trim()
			)
		},
		coverActionItems() {
			const items = [
				{ text: '拍照' },
				{ text: '从相册中选择' }
			]
			// 只有设置过封面才给「删除」，否则点了也没东西可删
			if (this.hasCustomCover) {
				items.push({
					text: '删除封面',
					color: DANGER_TEXT_COLOR,
					darkColor: DANGER_TEXT_COLOR
				})
			}
			return items
		},
		commentPlaceholder() {
			const nickname = String(this.commentReplyNickname || '').trim()
			return nickname ? `回复 ${nickname}` : '评论'
		},
		displayList() {
			const posts = this.postList
			if (!posts.length) {
				return []
			}
			const adPositions = buildAdPositions(posts.length, this.adSeed)
			const list = []
			posts.forEach((post, index) => {
				list.push({ type: 'post', key: `post_${post._id}`, post })
				if (adPositions.includes(index + 1)) {
					list.push({ type: 'ad', key: `ad_${index + 1}` })
				}
			})
			return list
		},
		navBarBgColor() {
			return this.navBarOpaque ? 'rgba(var(--noir-bg-rgb), 0.94)' : 'rgba(var(--noir-bg-rgb), 0)'
		},
		navTextColor() {
			// 透明态压在封面上用媒体层白字；滚动变实底后回到页面文字色
			return this.navBarOpaque ? 'var(--noir-text-strong)' : 'var(--noir-on-media)'
		}
	},
	onShow() {
		// 从发布页返回时重拉首屏，否则新发布的日常不会出现在列表里。
		// 只在「本页刚发过内容」时刷新（发布页打标记），避免从图片预览等地方回来也整页重载、视频被反复暂停。
		// ⚠️ 先判断 loading 再 consume：否则首屏请求还在跑时标记会被白白吃掉，这次刷新就丢了。
		if (!this.loading && consumePageRefresh(FEED_REFRESH_KEY)) {
			this.loadPostList(true)
		}
		this.syncHeaderProfile()
		this.$nextTick(() => {
			this.initVideoObserver()
		})
	},
	onHide() {
		this.clearAutoVideoRetryTimer()
		this.pauseAllFeedVideos('', { force: true })
		this.destroyVideoObserver()
	},
	onUnload() {
		this.clearAutoVideoRetryTimer()
		this.pauseAllFeedVideos('', { force: true })
		this.destroyVideoObserver()
	},
	onPullDownRefresh() {
		this.loadPostList(true).finally(() => {
			uni.stopPullDownRefresh()
		})
	},
	onReachBottom() {
		if (this.loading || !this.pagination.hasMore) {
			return
		}
		this.loadPostList(false)
	},
	onPageScroll(event = {}) {
		this.updateNavBarOpaque(Number(event.scrollTop || 0))
	},
	methods: {
		setupNavBar() {
			const systemInfo = uni.getSystemInfoSync ? uni.getSystemInfoSync() : {}
			const statusBarHeight = Number(systemInfo.statusBarHeight || 0)
			const windowWidth = Number(systemInfo.windowWidth || 0)
			let navContentHeight = 44
			let navRightInset = 12

			// #ifdef MP-WEIXIN
			if (typeof uni.getMenuButtonBoundingClientRect === 'function') {
				const menuButton = uni.getMenuButtonBoundingClientRect()
				const menuTop = Number(menuButton.top || 0)
				const menuHeight = Number(menuButton.height || 0)
				const menuLeft = Number(menuButton.left || 0)
				if (menuTop > statusBarHeight && menuHeight > 0) {
					navContentHeight = (menuTop - statusBarHeight) * 2 + menuHeight
				}
				if (windowWidth > 0 && menuLeft > 0) {
					navRightInset = Math.max(12, windowWidth - menuLeft + 8)
				}
			}
			// #endif

			this.statusBarHeight = statusBarHeight
			this.navContentHeight = navContentHeight
			this.navBarHeight = statusBarHeight + navContentHeight
			this.navRightInset = navRightInset
			this.updateNavBarOpaque(0)
		},
		updateNavBarOpaque(scrollTop = 0) {
			const coverHeight = typeof uni.upx2px === 'function'
				? uni.upx2px(420)
				: 420
			const threshold = Math.max(0, coverHeight - this.navBarHeight)
			this.navBarOpaque = Number(scrollTop || 0) >= threshold
		},
		goBack() {
			if (getCurrentPages().length > 1) {
				uni.navigateBack()
				return
			}
			navigateToTab('/pages/index/index')
		},
		ensureStore() {
			if (!this.appStateStore) {
				this.appStateStore = useAppStateStore()
			}
			return this.appStateStore
		},
		syncHeaderProfile() {
			const cached = getCachedUserProfile() || {}
			const store = this.ensureStore()
			const userInfo = store && store.userInfo ? store.userInfo : null

			this.headerProfile = {
				nickname: String((userInfo && userInfo.nickname) || cached.nickname || '').trim(),
				avatarUrl: String((userInfo && userInfo.avatarUrl) || cached.avatarUrl || '').trim(),
				momentsCoverUrl: String((userInfo && userInfo.momentsCoverUrl) || cached.momentsCoverUrl || '').trim(),
				momentsCoverFileId: String((userInfo && userInfo.momentsCoverFileId) || cached.momentsCoverFileId || '').trim()
			}
		},
		closeActionPanel() {
			this.activeActionPostId = ''
		},
		openCoverActionSheet() {
			if (this.coverUploading) {
				return
			}
			this.closeActionPanel()
			this.coverActionSheet = Object.assign({}, this.coverActionSheet, {
				show: true
			})
		},
		closeCoverActionSheet() {
			if (!this.coverActionSheet.show) {
				return
			}
			this.coverActionSheet = Object.assign({}, this.coverActionSheet, {
				show: false
			})
		},
		async handleCoverActionSheetClick(action = {}) {
			const actionIndex = Number(action.index)
			this.closeCoverActionSheet()
			if (actionIndex === 0) {
				await this.chooseCoverImage('camera')
				return
			}
			if (actionIndex === 1) {
				await this.chooseCoverImage('album')
				return
			}
			if (actionIndex === 2 && this.hasCustomCover) {
				await this.deleteCoverImage()
			}
		},
		async chooseCoverImage(sourceType = 'album') {
			try {
				const tempFilePath = await new Promise((resolve, reject) => {
					if (typeof uni.chooseMedia === 'function') {
						uni.chooseMedia({
							count: 1,
							mediaType: ['image'],
							sizeType: ['compressed'],
							sourceType: [sourceType],
							success: (result) => {
								resolve(getChooseResultFilePath(result))
							},
							fail: reject
						})
						return
					}

					uni.chooseImage({
						count: 1,
						sizeType: ['compressed'],
						sourceType: [sourceType],
						success: (result) => {
							resolve(getChooseResultFilePath(result))
						},
						fail: reject
					})
				})

				const normalizedFilePath = String(tempFilePath || '').trim()
				if (!normalizedFilePath) {
					throw new Error('未获取到可用的图片文件')
				}

				this.coverCropperSrc = ''
				this.coverCropperVisible = true
				this.$nextTick(() => {
					this.coverCropperSrc = normalizedFilePath
				})
			} catch (error) {
				if (isChooseCanceledError(error)) {
					return
				}
				uni.showToast({
					title: error.message || '选择图片失败',
					icon: 'none'
				})
			}
		},
		cancelCoverCropper() {
			this.coverCropperVisible = false
			this.coverCropperSrc = ''
		},
		async handleCoverCrop(event = {}) {
			const tempFilePath = String(event.tempFilePath || '').trim()
			this.cancelCoverCropper()
			if (!tempFilePath) {
				uni.showToast({
					title: '裁剪失败，请重试',
					icon: 'none'
				})
				return
			}
			await this.saveCoverImage(tempFilePath)
		},
		async saveCoverImage(filePath = '') {
			if (this.coverUploading) {
				return
			}

			const normalizedFilePath = String(filePath || '').trim()
			if (!normalizedFilePath) {
				return
			}

			this.coverUploading = true
			uni.showLoading({
				title: '上传中...',
				mask: true
			})
			try {
				const compressed = await compressImageBeforeUpload(normalizedFilePath, {
					maxEdge: 1080,
					quality: 78,
					overSize: 100 * 1024
				})
				const uploadResult = await uploadFileWithModule({
					filePath: (compressed && compressed.path) || normalizedFilePath,
					module: 'daily/covers',
					prefix: 'feed-cover',
					fileType: 'image'
				})
				const result = await getUserApi().updateProfile({
					momentsCoverUrl: uploadResult.fileURL || '',
					momentsCoverFileId: uploadResult.fileID || ''
				})
				if (result && result.errCode && result.errCode !== 0) {
					throw new Error(result.errMsg || '更新封面失败')
				}

				const latestUserInfo = result && result.userInfo ? result.userInfo : null
				if (latestUserInfo) {
					this.ensureStore().updateUserInfo(latestUserInfo)
					this.syncHeaderProfile()
				} else {
					this.headerProfile = Object.assign({}, this.headerProfile, {
						momentsCoverUrl: String(uploadResult.fileURL || '').trim(),
						momentsCoverFileId: String(uploadResult.fileID || '').trim()
					})
				}

				uni.showToast({
					title: '封面更新成功',
					icon: 'success'
				})
			} catch (error) {
				console.error('saveCoverImage failed', error)
				uni.showToast({
					title: error.message || '更新封面失败',
					icon: 'none'
				})
			} finally {
				this.coverUploading = false
				uni.hideLoading()
			}
		},
		/**
		 * 删除自定义封面。
		 *
		 * 后端 updateProfile 收到「两个字段都是空串」时会把 moments_cover_url /
		 * moments_cover_file_id 一起 remove（见 lib/profile.js），客户端不需要自己拼 null。
		 * 删完 coverImage 会自动回落到「第一条带媒体的日常」或主题兜底图。
		 */
		async deleteCoverImage() {
			if (this.coverUploading) {
				return
			}

			const confirmed = await new Promise((resolve) => {
				uni.showModal({
					title: '删除封面',
					content: '删除后将恢复为主题默认封面，确定删除吗？',
					confirmText: '删除',
					confirmColor: DANGER_TEXT_COLOR,
					cancelText: '取消',
					success: (res) => resolve(Boolean(res && res.confirm)),
					fail: () => resolve(false)
				})
			})
			if (!confirmed) {
				return
			}

			this.coverUploading = true
			uni.showLoading({
				title: '删除中...',
				mask: true
			})
			try {
				const result = await getUserApi().updateProfile({
					momentsCoverUrl: '',
					momentsCoverFileId: ''
				})
				if (result && result.errCode && result.errCode !== 0) {
					throw new Error(result.errMsg || '删除封面失败')
				}

				const latestUserInfo = result && result.userInfo ? result.userInfo : null
				if (latestUserInfo) {
					this.ensureStore().updateUserInfo(latestUserInfo)
					this.syncHeaderProfile()
				} else {
					this.headerProfile = Object.assign({}, this.headerProfile, {
						momentsCoverUrl: '',
						momentsCoverFileId: ''
					})
				}

				uni.showToast({
					title: '封面已删除',
					icon: 'success'
				})
			} catch (error) {
				console.error('deleteCoverImage failed', error)
				uni.showToast({
					title: error.message || '删除封面失败',
					icon: 'none'
				})
			} finally {
				this.coverUploading = false
				uni.hideLoading()
			}
		},
		resetCommentEditorState() {
			this.commentDraft = ''
			this.commentTargetPostId = ''
			this.commentReplyCommentId = ''
			this.commentReplyNickname = ''
		},
		handleCommentEditorClose() {
			this.commentEditorVisible = false
			this.resetCommentEditorState()
		},
		toggleActionPanel(post = {}) {
			const postId = String(post._id || '').trim()
			if (!postId) {
				return
			}
			this.activeActionPostId = this.activeActionPostId === postId ? '' : postId
		},
		formatTime(value) {
			return formatDateTime(value) || '刚刚'
		},
		formatCommentTime(value) {
			return formatDateTime(value) || '刚刚'
		},
		hasInteractions(post = {}) {
			return Number(post.like_count || 0) > 0 || (Array.isArray(post.comment_list) && post.comment_list.length > 0)
		},
		likeSummary(post = {}) {
			const likeCount = Number(post.like_count || 0)
			return likeCount > 0 ? `${likeCount} 人点赞` : ''
		},
		commentDisplayContent(comment = {}) {
			const content = String(comment.content || '').trim()
			if (!content) {
				return ''
			}
			const replyNickname = String(comment.reply_to_nickname || '').trim()
			return replyNickname ? `回复 ${replyNickname}: ${content}` : content
		},
		normalizePostItem(post = {}) {
			return Object.assign({}, post, {
				like_count: Number(post.like_count || 0),
				comment_count: Number(post.comment_count || 0),
				is_liked: Boolean(post.is_liked),
				comment_list: Array.isArray(post.comment_list) ? post.comment_list : []
			})
		},
		updatePostInList(postId = '', updater = null) {
			if (!postId || typeof updater !== 'function') {
				return
			}
			this.postList = this.postList.map((item) => {
				if (String(item._id || '') !== postId) {
					return item
				}
				return this.normalizePostItem(updater(Object.assign({}, item)) || item)
			})
		},
		locationText(post = {}) {
			const location = post && post.location && typeof post.location === 'object' ? post.location : {}
			const name = String(location.name || '').trim()
			return name ? `位置：${name}` : ''
		},
		singleMediaBoxStyle(post = {}) {
			const mediaList = Array.isArray(post.media_list) ? post.media_list : []
			const firstMedia = mediaList[0] && typeof mediaList[0] === 'object' ? mediaList[0] : {}
			const mediaWidth = Number(firstMedia.width || 0)
			const mediaHeight = Number(firstMedia.height || 0)
			const mediaType = String(post.media_type || '').toLowerCase()

			const maxWidth = 560
			const maxHeight = 680
			if (mediaWidth <= 0 || mediaHeight <= 0) {
				const fallbackRatio = mediaType === 'video' ? (16 / 9) : (4 / 3)
				const fallbackHeight = Math.max(1, Math.round(maxWidth / fallbackRatio))
				return {
					width: `${maxWidth}rpx`,
					height: `${Math.min(fallbackHeight, maxHeight)}rpx`,
					maxWidth: `${maxWidth}rpx`,
					maxHeight: `${maxHeight}rpx`
				}
			}

			const ratio = mediaWidth / mediaHeight
			let boxWidth = maxWidth
			let boxHeight = maxHeight

			if (mediaWidth >= mediaHeight) {
				boxWidth = maxWidth
				boxHeight = Math.max(1, Math.round(maxWidth / ratio))
				if (boxHeight > maxHeight) {
					boxHeight = maxHeight
					boxWidth = Math.max(1, Math.round(maxHeight * ratio))
				}
			} else {
				boxHeight = maxHeight
				boxWidth = Math.max(1, Math.round(maxHeight * ratio))
				if (boxWidth > maxWidth) {
					boxWidth = maxWidth
					boxHeight = Math.max(1, Math.round(maxWidth / ratio))
				}
			}

			return {
				width: `${boxWidth}rpx`,
				height: `${boxHeight}rpx`,
				maxWidth: `${maxWidth}rpx`,
				maxHeight: `${maxHeight}rpx`
			}
		},
		async toggleLike(post = {}) {
			const postId = String(post._id || '').trim()
			if (!postId) {
				return
			}
			this.closeActionPanel()
			try {
				const result = await getDailyApi().toggleLike({
					postId
				})
				if (result && result.errCode && result.errCode !== 0) {
					throw new Error(result.errMsg || '操作失败，请重试')
				}
				const data = result.data || {}
				this.updatePostInList(postId, (item) => Object.assign({}, item, {
					like_count: Number(data.like_count || 0),
					is_liked: Boolean(data.is_liked)
				}))
			} catch (error) {
				uni.showToast({
					title: error.message || '操作失败，请重试',
					icon: 'none'
				})
			}
		},
		async openCommentInput(post = {}, replyComment = null) {
			const postId = String(post._id || '').trim()
			if (!postId) {
				return
			}
			this.closeActionPanel()

			const replyNickname = replyComment && replyComment.nickname
				? String(replyComment.nickname).trim()
				: ''
			this.commentTargetPostId = postId
			this.commentReplyCommentId = replyComment && replyComment.comment_id
				? String(replyComment.comment_id)
				: ''
			this.commentReplyNickname = replyNickname
			this.commentDraft = ''
			this.commentEditorVisible = true
		},
		async submitComment() {
			const postId = String(this.commentTargetPostId || '').trim()
			if (!postId) {
				return
			}
			const content = String(this.commentDraft || '').trim()
			if (!content) {
				return
			}
			const replyToCommentId = String(this.commentReplyCommentId || '').trim()

			try {
				const result = await getDailyApi().addComment({
					postId,
					content,
					replyToCommentId
				})
				if (result && result.errCode && result.errCode !== 0) {
					throw new Error(result.errMsg || '评论失败，请重试')
				}
				const data = result.data || {}
				const newComment = data.comment && typeof data.comment === 'object' ? data.comment : null
				this.updatePostInList(postId, (item) => {
					const commentList = Array.isArray(item.comment_list) ? [...item.comment_list] : []
					if (newComment) {
						commentList.push(newComment)
					}
					return Object.assign({}, item, {
						comment_list: commentList,
						comment_count: Number(data.comment_count || commentList.length)
					})
				})
				this.handleCommentEditorClose()
			} catch (error) {
				uni.showToast({
					title: error.message || '评论失败，请重试',
					icon: 'none'
				})
			}
		},
		isVideoPost(post = {}) {
			return String(post.media_type || '').toLowerCase() === 'video'
				&& Array.isArray(post.media_list)
				&& post.media_list.length > 0
		},
		getFeedVideoId(post = {}) {
			const id = String(post._id || post.id || '').trim()
			if (id) {
				return `feed-video-${id}`
			}
			const mediaList = Array.isArray(post.media_list) ? post.media_list : []
			const firstMedia = mediaList[0] && typeof mediaList[0] === 'object' ? mediaList[0] : {}
			const seed = String(firstMedia.url || firstMedia.thumbnail_url || '')
			let hash = 0
			for (let i = 0; i < seed.length; i += 1) {
				hash = ((hash << 5) - hash) + seed.charCodeAt(i)
				hash |= 0
			}
			return `feed-video-${Math.abs(hash)}`
		},
		getFeedVideoRef(post = {}) {
			return `feedVideo_${this.getFeedVideoId(post).replace(/[^\w]/g, '_')}`
		},
		getFeedVideoComponent(post = {}) {
			const videoRef = this.$refs[this.getFeedVideoRef(post)]
			return Array.isArray(videoRef) ? videoRef[0] : videoRef
		},
		getVideoPostById(videoId = '') {
			const id = String(videoId || '').trim()
			return this.postList.find((post) => this.isVideoPost(post) && this.getFeedVideoId(post) === id) || null
		},
		destroyVideoObserver() {
			if (this.videoObserver && typeof this.videoObserver.disconnect === 'function') {
				this.videoObserver.disconnect()
			}
			this.videoObserver = null
		},
		clearAutoVideoRetryTimer() {
			if (this.autoVideoRetryTimer) {
				clearTimeout(this.autoVideoRetryTimer)
				this.autoVideoRetryTimer = null
			}
		},
		retryUpdateActiveAutoVideo() {
			if (this.autoVideoRetryCount >= 8) {
				return
			}
			this.autoVideoRetryCount += 1
			this.clearAutoVideoRetryTimer()
			this.autoVideoRetryTimer = setTimeout(() => {
				this.autoVideoRetryTimer = null
				this.updateActiveAutoVideo()
			}, 160)
		},
		initVideoObserver() {
			this.clearAutoVideoRetryTimer()
			this.destroyVideoObserver()
			this.visibleVideoMap = {}
			this.activeAutoVideoId = ''
			this.autoVideoRetryCount = 0

			const videoPosts = this.postList.filter((post) => this.isVideoPost(post))
			if (!videoPosts.length) {
				return
			}

			const thresholds = [0, 0.35, 0.55, 1]
			let observer = null
			if (typeof this.createIntersectionObserver === 'function') {
				observer = this.createIntersectionObserver({
					thresholds,
					observeAll: true
				})
			} else if (typeof uni !== 'undefined' && typeof uni.createIntersectionObserver === 'function') {
				observer = uni.createIntersectionObserver(this, {
					thresholds,
					observeAll: true
				})
			}
			if (!observer) {
				return
			}

			this.videoObserver = observer
			observer
				.relativeToViewport({
					top: 0,
					bottom: 0
				})
				.observe('.feed-video-observer', this.handleVideoIntersectionChange)
		},
		handleVideoIntersectionChange(entry = {}) {
			const dataset = entry.dataset || {}
			const id = String(dataset.videoId || dataset.videoid || '').trim()
			if (!id) {
				return
			}
			const ratio = Number(entry.intersectionRatio || 0)
			if (ratio >= 0.35) {
				this.visibleVideoMap = Object.assign({}, this.visibleVideoMap, {
					[id]: {
						id,
						ratio,
						top: Number(entry.boundingClientRect && entry.boundingClientRect.top || 0)
					}
				})
			} else {
				const post = this.getVideoPostById(id)
				const video = post ? this.getFeedVideoComponent(post) : null
				if (this.isFeedVideoFullscreenLike(video)) {
					return
				}
				const nextVisibleVideoMap = Object.assign({}, this.visibleVideoMap)
				delete nextVisibleVideoMap[id]
				this.visibleVideoMap = nextVisibleVideoMap
				if (video && typeof video.pause === 'function') {
					video.pause()
				}
			}
			this.updateActiveAutoVideo()
		},
		updateActiveAutoVideo() {
			if (this.hasFullscreenFeedVideo()) {
				return
			}
			const visibleList = Object.values(this.visibleVideoMap)
				.sort((a, b) => {
					if (Math.abs(a.ratio - b.ratio) > 0.01) {
						return b.ratio - a.ratio
					}
					return Math.abs(a.top) - Math.abs(b.top)
				})
			const nextActiveId = visibleList.length ? visibleList[0].id : ''
			if (nextActiveId !== this.activeAutoVideoId) {
				this.pauseAllFeedVideos(nextActiveId)
				this.activeAutoVideoId = nextActiveId
			}
		},
		hasFullscreenFeedVideo() {
			return this.postList.some((post) => {
				if (!this.isVideoPost(post)) {
					return false
				}
				const video = this.getFeedVideoComponent(post)
				return this.isFeedVideoFullscreenLike(video)
			})
		},
		isFeedVideoFullscreenLike(video = null) {
			return Boolean(video && (video.isFullscreen || video.pendingFullscreen))
		},
		pauseAllFeedVideos(exceptVideoId = '', options = {}) {
			const forcePause = options && options.force === true
			this.postList.forEach((post) => {
				if (!this.isVideoPost(post)) {
					return
				}
				const videoId = this.getFeedVideoId(post)
				if (exceptVideoId && videoId === exceptVideoId) {
					return
				}
				const video = this.getFeedVideoComponent(post)
				if (!forcePause && this.isFeedVideoFullscreenLike(video)) {
					return
				}
				if (video && typeof video.pause === 'function') {
					video.pause()
				}
			})
		},
		handleVideoFullscreenClose(post = {}) {
			const video = this.getFeedVideoComponent(post)
			if (video && typeof video.pause === 'function') {
				video.pause()
			}
		},
		isImagePost(post = {}) {
			return String(post.media_type || '').toLowerCase() === 'image'
				&& Array.isArray(post.media_list)
				&& post.media_list.length > 0
		},
		getAuthorAvatarUrl(post = {}) {
			const raw = (post && post.author_snapshot && post.author_snapshot.avatar_url) || ''
			return raw ? buildAvatarCdnUrl(raw) : ''
		},
		getSinglePostMediaUrl(media = {}) {
			return buildCoverCdnUrl(getFeedMediaThumbnailUrl(media))
		},
		getGridPostMediaUrl(media = {}) {
			return buildThumbCdnUrl(getFeedMediaThumbnailUrl(media))
		},
		getPostMediaThumbnailUrl(media = {}) {
			return getFeedMediaThumbnailUrl(media)
		},
		getPostMediaOriginalUrl(media = {}) {
			return getFeedMediaOriginalUrl(media)
		},
		previewImages(post = {}, current = 0) {
			const mediaList = Array.isArray(post.media_list) ? post.media_list : []
			// 列表里铺的是缩略图；点击后跳 image-viewer 页看原图（原图有多张就支持左右滑）
			const imageList = mediaList
				.filter((item) => item && typeof item === 'object')
				.map((item, index) => ({
					index,
					type: String(item.media_type || '').toLowerCase(),
					thumbnailUrl: this.getPostMediaThumbnailUrl(item),
					originalUrl: this.getPostMediaOriginalUrl(item)
				}))
				.filter(item => (!item.type || item.type === 'image') && item.originalUrl)

			if (!imageList.length) {
				return
			}

			const currentIndex = imageList.findIndex(item => item.index === current)
			openImageViewer(imageList, currentIndex >= 0 ? currentIndex : 0)
		},
		async loadPostList(reset = false) {
			if (this.loading) {
				return
			}

			this.loading = true
			try {
				if (reset) {
					this.pagination.page = 1
					this.postList = []
					this.noCouple = false
					this.adSeed = Math.floor(Math.random() * AD_SEED_MAX)
					this.pauseAllFeedVideos()
					this.destroyVideoObserver()
				}

				const result = await getDailyApi().getList({
					page: this.pagination.page,
					pageSize: this.pagination.pageSize
				})

				if (result && result.errCode && result.errCode !== 0) {
					if (result.errCode === 'love-note-no-couple') {
						this.noCouple = true
						this.postList = []
						this.pagination.hasMore = false
						return
					}
					throw new Error(result.errMsg || '加载动态失败，请重试')
				}

				const data = result.data || {}
				const list = Array.isArray(data.list) ? data.list.map((item) => this.normalizePostItem(item)) : []
				const pageInfo = data.pagination || {}

				// 未绑定时仍能看自己发过的内容，只是不能再发布
				this.noCouple = data.hasCouple === false
				if (reset) {
					this.postList = list
				} else {
					this.postList = [...this.postList, ...list]
				}

				this.pagination = {
					page: Number(pageInfo.page || this.pagination.page),
					pageSize: Number(pageInfo.pageSize || this.pagination.pageSize),
					total: Number(pageInfo.total || 0),
					hasMore: Boolean(pageInfo.hasMore)
				}

				if (this.pagination.hasMore) {
					this.pagination.page += 1
				}
				this.$nextTick(() => {
					this.initVideoObserver()
				})
			} catch (error) {
				console.error('loadPostList failed', error)
				uni.showToast({
					title: error.message || '加载动态失败，请重试',
					icon: 'none'
				})
			} finally {
				this.loading = false
			}
		},
		goPublish() {
			uni.showActionSheet({
				itemList: ['发布图片', '发布视频'],
				success: (res) => {
					const tapIndex = Number(res.tapIndex || 0)
					const type = tapIndex === 1 ? 'video' : 'image'
					uni.navigateTo({
						url: `/pages/feed/publish?type=${type}`
					})
				}
			})
		},
		goCouplePage() {
			uni.navigateTo({
				url: '/pages/couple/index'
			})
		},
		handleDelete(post = {}) {
			const postId = String(post._id || '').trim()
			if (!postId) {
				return
			}

			uni.showModal({
				title: '删除动态',
				content: '删除后不可恢复，确定删除这条动态吗？',
				confirmColor: getThemeCoral(),
				success: async (res) => {
					if (!res.confirm) {
						return
					}

					uni.showLoading({
						title: '正在删除...',
						mask: true
					})
					try {
						const result = await getDailyApi().delete({
							postId
						})
						if (result && result.errCode && result.errCode !== 0) {
							throw new Error(result.errMsg || '删除失败，请重试')
						}

						uni.showToast({
							title: '删除成功',
							icon: 'success'
						})
						this.loadPostList(true)
					} catch (error) {
						console.error('delete daily post failed', error)
						uni.showToast({
							title: error.message || '删除失败，请重试',
							icon: 'none'
						})
					} finally {
						uni.hideLoading()
					}
				}
			})
		}
	}
}
</script>

<style>
.moments-page {
	min-height: 100vh;
	background: var(--noir-bg);
	color: var(--noir-text);
	padding-bottom: calc(184rpx + env(safe-area-inset-bottom));
}

.feed-navbar {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	z-index: 11;
	box-sizing: border-box;
}

.feed-navbar--opaque {
	border-bottom: 1rpx solid rgba(var(--noir-gold-rgb), 0.16);
}

.feed-navbar__content {
	position: relative;
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 0 26rpx;
	box-sizing: border-box;
}

.feed-navbar__side {
	display: flex;
	align-items: center;
	z-index: 2;
}

.feed-navbar__center {
	position: absolute;
	left: 0;
	right: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	pointer-events: none;
}

.feed-navbar__left,
.feed-navbar__publish {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 64rpx;
	height: 64rpx;
	border-radius: 50%;
	background: rgba(var(--noir-shadow-rgb), 0.34);
	flex-shrink: 0;
}

.feed-navbar__title {
	font-size: 32rpx;
	font-weight: 700;
	text-shadow: 0 2rpx 8rpx rgba(var(--noir-shadow-rgb), 0.32);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.feed-navbar__title--opaque {
	text-shadow: none;
}

.feed-navbar__actions {
	display: flex;
	align-items: center;
	gap: 14rpx;
	flex-shrink: 0;
}

.feed-navbar__cover-action {
	display: flex;
	align-items: center;
	justify-content: center;
	height: 64rpx;
	padding: 0 22rpx;
	border-radius: 999rpx;
	background: rgba(var(--noir-shadow-rgb), 0.34);
}

.feed-navbar__cover-text {
	font-size: 22rpx;
	line-height: 1;
	white-space: nowrap;
}

.feed-navbar__cover-action--opaque,
.feed-navbar__left--opaque,
.feed-navbar__publish--opaque {
	background: rgba(var(--noir-surface2-rgb), 0.88);
	border: 1rpx solid rgba(var(--noir-gold-rgb), 0.28);
}

.moments-shell {
	background: transparent;
}

.moments-topbar {
	position: absolute;
	top: calc(24rpx + env(safe-area-inset-top));
	left: 0;
	right: 0;
	z-index: 5;
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 0 22rpx;
}

.moments-topbar__icon {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 58rpx;
	height: 58rpx;
	border-radius: 50%;
	background: rgba(var(--noir-shadow-rgb), 0.28);
}

.moments-topbar__icon-text {
	font-size: 40rpx;
	color: var(--noir-white);
	line-height: 1;
}

.moments-topbar__camera {
	font-size: 25rpx;
	color: var(--noir-white);
	line-height: 1;
}

.moments-header {
	position: relative;
	height: 420rpx;
	overflow: visible;
}

.moments-header__cover {
	width: 100%;
	height: 100%;
}

.moments-header__mask {
	position: absolute;
	left: 0;
	right: 0;
	bottom: 0;
	height: 200rpx;
	background: linear-gradient(180deg, rgba(var(--noir-shadow-rgb), 0) 0%, rgba(var(--noir-shadow-rgb), 0.28) 100%);
}

.moments-header__user {
	position: absolute;
	right: 28rpx;
	bottom: -60rpx;
	display: flex;
	align-items: flex-end;
	gap: 18rpx;
	z-index: 8;
}

.moments-header__name {
	padding-bottom: 78rpx;
	font-size: 40rpx;
	font-weight: 700;
	color: var(--noir-white);
	text-shadow: 0 2rpx 8rpx rgba(var(--noir-shadow-rgb), 0.4);
}

.moments-header__avatar {
	border-radius: 14rpx;
	box-shadow: 0 10rpx 24rpx rgba(var(--noir-shadow-rgb), 0.22);
	border: 4rpx solid var(--noir-white);
}

.state-block {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 90rpx 40rpx;
}

.state-block__icon {
	width: 180rpx;
	height: 180rpx;
	opacity: 0.68;
}

.state-block__title {
	margin-top: 22rpx;
	font-size: 30rpx;
	font-weight: 600;
	color: var(--noir-text-strong);
}

.state-block__text {
	margin-top: 14rpx;
	font-size: 24rpx;
	line-height: 1.6;
	color: rgba(var(--noir-text-rgb), 0.48);
	text-align: center;
}

.moments-list {
	padding-top: 76rpx;
	background: transparent;
}

.moment-item {
	display: flex;
	align-items: flex-start;
	gap: 16rpx;
	padding: 26rpx 24rpx 24rpx;
	border-bottom: 1rpx solid rgba(var(--noir-white-rgb), 0.06);
	background: transparent;
}

.ad-view {
	padding: 0 24rpx;
	border-bottom: 1rpx solid rgba(var(--noir-white-rgb), 0.06);
}

.moment-item__main {
	flex: 1;
	min-width: 0;
}

.moment-item__nickname {
	display: block;
	font-size: 30rpx;
	font-weight: 600;
	color: var(--noir-gold);
	line-height: 1.2;
}

.moment-item__content {
	display: block;
	margin-top: 10rpx;
	font-size: 28rpx;
	line-height: 1.65;
	color: var(--noir-text);
	white-space: pre-wrap;
	word-break: break-all;
}

.moment-video-wrap {
	margin-top: 14rpx;
}

.moment-video {
	display: block;
	border-radius: 8rpx;
}

.moment-image--single {
	margin-top: 14rpx;
	display: block;
	border-radius: 8rpx;
	overflow: hidden;
}

.moment-images {
	display: grid;
	gap: 6rpx;
	margin-top: 14rpx;
	width: 546rpx;
	grid-template-columns: repeat(3, minmax(0, 1fr));
}

.moment-images__item {
	width: 100%;
	height: 178rpx;
	border-radius: 6rpx;
	overflow: hidden;
}

.moment-item__location {
	display: block;
	margin-top: 10rpx;
	max-width: 100%;
	font-size: 22rpx;
	color: var(--page-04);
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.moment-item__meta-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-top: 12rpx;
	min-height: 48rpx;
}

.moment-item__meta-left {
	display: flex;
	align-items: center;
	gap: 20rpx;
}

.moment-item__time {
	font-size: 22rpx;
	color: rgba(var(--noir-text-rgb), 0.38);
}

.moment-item__delete {
	font-size: 23rpx;
	color: var(--noir-coral-soft);
}

.moment-actions {
	position: relative;
	display: flex;
	align-items: center;
}

.moment-action-trigger {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 6rpx;
	width: 52rpx;
	height: 36rpx;
	border-radius: 10rpx;
	background: rgba(var(--noir-white-rgb), 0.06);
}

.moment-action-trigger__dot {
	width: 6rpx;
	height: 6rpx;
	border-radius: 50%;
	background: var(--noir-gold);
}

.moment-action-panel {
	position: absolute;
	right: 60rpx;
	top: 50%;
	transform: translateY(-50%);
	display: flex;
	align-items: center;
	height: 62rpx;
	padding: 0 8rpx;
	border-radius: 12rpx;
	border: 1rpx solid rgba(var(--noir-gold-rgb), 0.28);
	background: var(--noir-sheet-hi);
	white-space: nowrap;
}

.moment-action-panel__item {
	padding: 0 18rpx;
	font-size: 24rpx;
	color: var(--noir-text-strong);
	line-height: 62rpx;
}

.moment-action-panel__divider {
	width: 1rpx;
	height: 24rpx;
	background: rgba(var(--noir-white-rgb), 0.18);
}

.moment-interactions {
	position: relative;
	margin-top: 10rpx;
	border-radius: 14rpx;
	background: var(--noir-surface-glass);
	border: 1rpx solid rgba(var(--noir-white-rgb), 0.06);
	overflow: hidden;
}

.moment-interactions__triangle {
	display: none;
}

.moment-like-row {
	display: flex;
	align-items: center;
	gap: 10rpx;
	padding: 14rpx 18rpx;
}

.moment-like-row__icon {
	font-size: 22rpx;
	color: var(--noir-coral-soft);
}

.moment-like-row__text {
	font-size: 24rpx;
	color: var(--noir-gold);
}

.moment-comment-list {
	padding: 10rpx 18rpx 14rpx;
}

.moment-comment-list--with-like {
	border-top: 1rpx solid rgba(var(--noir-white-rgb), 0.06);
}

.moment-comment-item {
	display: flex;
	align-items: flex-start;
	gap: 10rpx;
}

.moment-comment-item + .moment-comment-item {
	margin-top: 12rpx;
}

.moment-comment-item__main {
	flex: 1;
	min-width: 0;
}

.moment-comment-item__head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
}

.moment-comment-item__name {
	font-size: 24rpx;
	color: var(--noir-gold);
	font-weight: 500;
}

.moment-comment-item__time {
	font-size: 21rpx;
	color: rgba(var(--noir-text-rgb), 0.36);
}

.moment-comment-item__content {
	display: block;
	margin-top: 4rpx;
	font-size: 24rpx;
	line-height: 1.58;
	color: rgba(var(--noir-text-rgb), 0.84);
	word-break: break-all;
}

.load-more {
	padding: 24rpx 0 12rpx;
	text-align: center;
}

.load-more__text {
	font-size: 22rpx;
	color: var(--page-09);
}

.cover-cropper__cancel {
	position: fixed;
	top: calc(24rpx + env(safe-area-inset-top));
	left: 24rpx;
	padding: 10rpx 20rpx;
	border-radius: 999rpx;
	font-size: 24rpx;
	line-height: 1.1;
	color: var(--noir-white);
	background: rgba(var(--noir-white-rgb), 0.24);
	z-index: 1600;
}
</style>
