const EMOJI_FONT_FAMILY = 'Fluent Emoji Flat'
const EMOJI_FONT_URL = 'https://env-00jxhb140x6o.normal.cloudstatic.cn/fonts/FluentEmojiFlat.ttf'
const EMOJI_FONT_CACHE_NAME = 'fluent_emoji_flat_v1.ttf'

let fontLoaded = false
let fontLoadingPromise = null

function loadFontFaceBySource(source) {
	return new Promise((resolve, reject) => {
		if (typeof uni === 'undefined' || typeof uni.loadFontFace !== 'function') {
			resolve(false)
			return
		}
		uni.loadFontFace({
			global: true,
			family: EMOJI_FONT_FAMILY,
			source,
			success: () => resolve(true),
			fail: (error) => reject(error || new Error('loadFontFace failed'))
		})
	})
}

function fsAccess(fs, path) {
	return new Promise((resolve) => {
		fs.access({
			path,
			success: () => resolve(true),
			fail: () => resolve(false)
		})
	})
}

function fsReadBase64(fs, filePath) {
	return new Promise((resolve, reject) => {
		fs.readFile({
			filePath,
			encoding: 'base64',
			success: (res) => {
				if (res && res.data) {
					resolve(res.data)
					return
				}
				reject(new Error('empty font data'))
			},
			fail: (err) => reject(err || new Error('readFile failed'))
		})
	})
}

function downloadAndCacheFont(fs, targetPath) {
	return new Promise((resolve, reject) => {
		if (typeof uni === 'undefined' || typeof uni.downloadFile !== 'function') {
			reject(new Error('downloadFile unavailable'))
			return
		}
		uni.downloadFile({
			url: EMOJI_FONT_URL,
			success: (res) => {
				if (!res || res.statusCode !== 200 || !res.tempFilePath) {
					reject(new Error('download font failed'))
					return
				}
				fs.saveFile({
					tempFilePath: res.tempFilePath,
					filePath: targetPath,
					success: (saveRes) => {
						resolve((saveRes && saveRes.savedFilePath) || targetPath)
					},
					fail: (saveErr) => reject(saveErr || new Error('saveFile failed'))
				})
			},
			fail: (err) => reject(err || new Error('downloadFile failed'))
		})
	})
}

async function loadWeixinCachedEmojiFont() {
	const fs = wx.getFileSystemManager()
	const cachePath = `${wx.env.USER_DATA_PATH}/${EMOJI_FONT_CACHE_NAME}`

	try {
		const exists = await fsAccess(fs, cachePath)
		const localPath = exists ? cachePath : await downloadAndCacheFont(fs, cachePath)
		const base64 = await fsReadBase64(fs, localPath)
		await loadFontFaceBySource(`url("data:font/ttf;charset=utf-8;base64,${base64}")`)
		return true
	} catch (error) {
		console.warn('loadWeixinCachedEmojiFont failed, fallback to network font', error)
		await loadFontFaceBySource(`url("${EMOJI_FONT_URL}")`)
		return true
	}
}

/**
 * 按需加载并本地缓存 Emoji 字体（微信小程序首次下载后持久化至 USER_DATA_PATH，避免每次冷启动重复拉取 CDN）。
 */
export function ensureEmojiFontLoaded() {
	if (fontLoaded) {
		return Promise.resolve(true)
	}
	if (fontLoadingPromise) {
		return fontLoadingPromise
	}

	const task = (async () => {
		const isWxFsSupported = typeof wx !== 'undefined'
			&& typeof wx.getFileSystemManager === 'function'
			&& wx.env
			&& wx.env.USER_DATA_PATH

		if (isWxFsSupported) {
			await loadWeixinCachedEmojiFont()
		} else {
			await loadFontFaceBySource(`url("${EMOJI_FONT_URL}")`)
		}
		fontLoaded = true
		return true
	})().catch((error) => {
		console.warn('ensureEmojiFontLoaded failed', error)
		fontLoadingPromise = null
		return false
	})

	fontLoadingPromise = task
	return task
}

export function __resetEmojiFontLoaderForTest() {
	fontLoaded = false
	fontLoadingPromise = null
}
