const CDN_IMAGE_HOST = 'env-00jxhb140x6o.normal.cloudstatic.cn'
const SKIP_PROCESS_EXTS = ['gif', 'svg', 'mp4', 'mov', 'm4v', 'avi', 'mkv', 'webm', '3gp']
const ANIMATED_IMAGE_EXTS = ['gif']

function getSafePathSegment(value = '') {
	return String(value || '')
		.trim()
		.replace(/\\/g, '/')
		.split('/')
		.map((item) => item.trim().replace(/[^a-zA-Z0-9_-]/g, ''))
		.filter(Boolean)
		.join('/')
}

export function getFileExtname(filePath = '') {
	const normalizedPath = `${filePath}`.split('?')[0]
	const dotIndex = normalizedPath.lastIndexOf('.')
	if (dotIndex === -1 || dotIndex === normalizedPath.length - 1) {
		return 'png'
	}

	return normalizedPath.slice(dotIndex + 1).toLowerCase()
}

export function normalizeHttpsUrl(value = '') {
	const raw = String(value || '').trim()
	if (!raw) {
		return ''
	}

	if (/^https:\/\//i.test(raw)) {
		return raw
	}

	if (/^http:\/\//i.test(raw)) {
		return `https://${raw.slice(7)}`
	}

	return ''
}

/**
 * 是否为「本地临时文件」——chooseAvatar / chooseImage 回传的那种路径。
 * ⚠️ 微信开发者工具给的是 `http://tmp/xxx.jpeg`（HBuilderX 预览里会显示成 https://tmp/…），
 * 真机是 `wxfile://tmp_xxx`，支付宝是 `https://resource/xxx`，H5 是 `blob:`。
 * 这些**都不是可长期访问的网络地址**，必须上传到云存储。
 * 判据：协议是 http(s) 但 host 没有域名后缀（tmp / usr / resource / localhost）。
 */
export function isTempFilePath(value = '') {
	const raw = String(value || '').trim()
	if (!raw) {
		return false
	}

	// 云存储 fileID 与内联 data URL 不需要再上传
	if (/^cloud:\/\//i.test(raw) || /^data:/i.test(raw)) {
		return false
	}

	if (/^(wxfile|blob|file|filesystem|content|absolute|ms-appx):/i.test(raw)) {
		return true
	}

	const httpMatch = raw.match(/^https?:\/\/([^/?#:]+)/i)
	if (httpMatch) {
		return !httpMatch[1].includes('.')
	}

	// 非 http(s) 的（相对路径 / 绝对路径 / _doc/ 等）一律当本地文件
	return true
}

export function buildCloudPath({
	module = 'common',
	prefix = 'file',
	filePath = '',
	extname = ''
} = {}) {
	const modulePath = getSafePathSegment(module) || 'common'
	const safePrefix = getSafePathSegment(prefix) || 'file'
	const fileExtname = String(extname || getFileExtname(filePath)).toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
	const randomCode = Math.random().toString(36).slice(2, 10)
	return `love-note/${modulePath}/${Date.now()}-${safePrefix}-${randomCode}.${fileExtname}`
}

export async function resolveHttpsFileUrl(fileId = '', fallbackUrl = '') {
	const directUrl = normalizeHttpsUrl(fallbackUrl || fileId)
	if (directUrl) {
		return directUrl
	}

	const normalizedFileId = String(fileId || '').trim()
	if (!normalizedFileId) {
		return ''
	}

	if (!normalizedFileId.startsWith('cloud://')) {
		return ''
	}

	try {
		const tempRes = await uniCloud.getTempFileURL({
			fileList: [normalizedFileId]
		})
		const fileItem = tempRes && Array.isArray(tempRes.fileList) ? tempRes.fileList[0] : null
		return normalizeHttpsUrl(
			(fileItem && (fileItem.tempFileURL || fileItem.tempFileUrl || fileItem.download_url || fileItem.url)) || ''
		)
	} catch (error) {
		console.warn('resolveHttpsFileUrl failed', error)
		return ''
	}
}

export async function uploadFileWithModule({
	filePath = '',
	module = 'common',
	prefix = 'file',
	extname = '',
	fileType = 'image'
} = {}) {
	if (!filePath) {
		throw new Error('filePath 不能为空')
	}

	const cloudPath = buildCloudPath({
		module,
		prefix,
		filePath,
		extname
	})

	const uploadRes = await uniCloud.uploadFile({
		filePath,
		cloudPath,
		fileType
	})
	const fileID = uploadRes.fileID || uploadRes.fileId || ''
	const fileURL = await resolveHttpsFileUrl(
		fileID,
		uploadRes.fileURL || uploadRes.tempFileURL || uploadRes.url || ''
	)

	return {
		cloudPath,
		fileID,
		fileURL,
		raw: uploadRes
	}
}

/**
 * 为阿里云 OSS / 支付宝云内置存储图片拼接按需缩放与 WebP 参数，降低列表/头像 CDN 流量。
 */
export function buildCdnImageUrl(url = '', options = {}) {
	const raw = String(url || '').trim()
	if (!raw || !/^https?:\/\//i.test(raw)) {
		return raw
	}

	const hostMatch = raw.match(/^https?:\/\/([^/?#:]+)/i)
	if (!hostMatch || hostMatch[1].toLowerCase() !== CDN_IMAGE_HOST) {
		return raw
	}

	if (/(?:\?|&)x-oss-process=/i.test(raw)) {
		return raw
	}

	const cleanPath = raw.split('#')[0].split('?')[0]
	const lastSlash = cleanPath.lastIndexOf('/')
	const fileName = lastSlash >= 0 ? cleanPath.slice(lastSlash + 1) : cleanPath
	const dotIndex = fileName.lastIndexOf('.')
	const ext = dotIndex > -1 ? fileName.slice(dotIndex + 1).toLowerCase() : ''
	if (ext && SKIP_PROCESS_EXTS.includes(ext)) {
		return raw
	}

	const opts = options && typeof options === 'object' ? options : {}
	const width = Number(opts.width || 0)
	const height = Number(opts.height || 0)
	const quality = opts.quality === undefined ? 75 : Number(opts.quality)
	const webp = opts.webp !== false
	const mode = String(opts.mode || 'lfit').trim() || 'lfit'

	const actions = []
	if (width > 0 || height > 0) {
		const resizeParts = [`resize`, `m_${mode}`]
		if (width > 0) {
			resizeParts.push(`w_${Math.round(width)}`)
		}
		if (height > 0) {
			resizeParts.push(`h_${Math.round(height)}`)
		}
		resizeParts.push('limit_1')
		actions.push(resizeParts.join(','))
	}

	if (Number.isFinite(quality) && quality > 0 && quality < 100) {
		actions.push(`quality,q_${Math.round(quality)}`)
	}

	if (webp) {
		actions.push('format,webp')
	}

	if (!actions.length) {
		return raw
	}

	const hashIndex = raw.indexOf('#')
	const baseUrl = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw
	const hashPart = hashIndex >= 0 ? raw.slice(hashIndex) : ''
	const separator = baseUrl.includes('?') ? '&' : '?'
	return `${baseUrl}${separator}x-oss-process=image/${actions.join('/')}${hashPart}`
}

export function buildAvatarCdnUrl(url = '') {
	return buildCdnImageUrl(url, { width: 160, quality: 75, webp: true })
}

export function buildThumbCdnUrl(url = '') {
	return buildCdnImageUrl(url, { width: 360, quality: 75, webp: true })
}

export function buildCoverCdnUrl(url = '') {
	return buildCdnImageUrl(url, { width: 750, quality: 78, webp: true })
}

export function buildDetailCdnUrl(url = '') {
	return buildCdnImageUrl(url, { width: 1600, quality: 82, webp: true })
}

function readLocalFileInfo(filePath = '') {
	return new Promise((resolve) => {
		if (!filePath || typeof uni === 'undefined' || typeof uni.getFileInfo !== 'function') {
			resolve(null)
			return
		}
		uni.getFileInfo({
			filePath,
			success: (res) => resolve(res || null),
			fail: () => resolve(null)
		})
	})
}

function readLocalImageInfo(filePath = '') {
	return new Promise((resolve) => {
		if (!filePath || typeof uni === 'undefined' || typeof uni.getImageInfo !== 'function') {
			resolve(null)
			return
		}
		uni.getImageInfo({
			src: filePath,
			success: (res) => resolve(res || null),
			fail: () => resolve(null)
		})
	})
}

function invokeCompressImage(options = {}) {
	return new Promise((resolve, reject) => {
		if (typeof uni === 'undefined' || typeof uni.compressImage !== 'function') {
			reject(new Error('当前环境不支持图片压缩'))
			return
		}
		uni.compressImage({
			...options,
			success: (res) => resolve(res || {}),
			fail: (error) => reject(error || new Error('图片压缩失败'))
		})
	})
}

/**
 * 上传前统一图片压缩：体积或长边任一超限即触发缩放+质量压缩，GIF 动图跳过，异常或体积反向变大时回退原图。
 */
export async function compressImageBeforeUpload(filePath = '', options = {}) {
	const originPath = String(filePath || '').trim()
	const opts = options && typeof options === 'object' ? options : {}
	const maxEdge = Number(opts.maxEdge === undefined ? 1600 : opts.maxEdge)
	const quality = Number(opts.quality === undefined ? 75 : opts.quality)
	const overSize = Number(opts.overSize === undefined ? 200 * 1024 : opts.overSize)

	let originSize = Number(opts.originSize || 0)
	let originWidth = Number(opts.originWidth || 0)
	let originHeight = Number(opts.originHeight || 0)

	const makeUntouched = () => ({
		path: originPath,
		size: originSize,
		width: originWidth,
		height: originHeight,
		compressed: false
	})

	if (!originPath || typeof uni === 'undefined' || typeof uni.compressImage !== 'function') {
		return makeUntouched()
	}

	const ext = getFileExtname(originPath)
	if (ANIMATED_IMAGE_EXTS.includes(ext)) {
		return makeUntouched()
	}

	try {
		if (originSize <= 0) {
			const info = await readLocalFileInfo(originPath)
			originSize = Number((info && info.size) || 0)
		}
		if (originWidth <= 0 || originHeight <= 0) {
			const imgInfo = await readLocalImageInfo(originPath)
			originWidth = Number((imgInfo && imgInfo.width) || originWidth || 0)
			originHeight = Number((imgInfo && imgInfo.height) || originHeight || 0)
		}

		const longEdge = Math.max(originWidth, originHeight)
		const needResize = Number.isFinite(maxEdge) && maxEdge > 0 && longEdge > maxEdge
		const needSizeCompress = originSize <= 0 || !Number.isFinite(overSize) || overSize <= 0 || originSize > overSize

		if (!needResize && !needSizeCompress) {
			return makeUntouched()
		}

		const safeQuality = Math.max(1, Math.min(100, Number.isFinite(quality) ? Math.round(quality) : 75))
		const compressOpts = {
			src: originPath,
			quality: safeQuality
		}

		if (needResize) {
			const scale = maxEdge / longEdge
			const targetWidth = Math.max(1, Math.round(originWidth * scale))
			const targetHeight = Math.max(1, Math.round(originHeight * scale))
			// 只传长边对应的单个参数，避免底层拉伸变形
			if (targetWidth >= targetHeight) {
				compressOpts.compressedWidth = targetWidth
			} else {
				compressOpts.compressedHeight = targetHeight
			}
		}

		let compressRes
		try {
			compressRes = await invokeCompressImage(compressOpts)
		} catch (err) {
			if (!compressOpts.compressedWidth && !compressOpts.compressedHeight) {
				throw err
			}
			console.warn('compressImageBeforeUpload resize failed, fallback to quality-only', err)
			compressRes = await invokeCompressImage({
				src: originPath,
				quality: safeQuality
			})
		}

		const compressedPath = String((compressRes && (compressRes.tempFilePath || compressRes.filePath)) || '').trim()
		if (!compressedPath) {
			return makeUntouched()
		}

		const compressedFileInfo = await readLocalFileInfo(compressedPath)
		const compressedSize = Number((compressedFileInfo && compressedFileInfo.size) || 0)
		if (!compressedSize || (originSize > 0 && compressedSize >= originSize)) {
			return makeUntouched()
		}

		const compressedImgInfo = await readLocalImageInfo(compressedPath)
		return {
			path: compressedPath,
			size: compressedSize,
			width: Number((compressedImgInfo && compressedImgInfo.width) || originWidth || 0),
			height: Number((compressedImgInfo && compressedImgInfo.height) || originHeight || 0),
			compressed: compressedPath !== originPath
		}
	} catch (error) {
		console.warn('compressImageBeforeUpload failed, fallback to original file', error)
		return makeUntouched()
	}
}
