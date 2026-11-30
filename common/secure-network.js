/**
 * 微信小程序 uniCloud 安全网络握手与 openid 本地缓存管理。
 *
 * 覆盖三种状态流转：
 *   1. 已登录冷启动：App.vue onLaunch 读取 uni.getStorageSync 里的 openid 发起握手
 *   2. 未登录 → 登录：loginByWeixinProfile 与 App.vue subscribeAuthChanged 收到 openid 后立即落盘并握手
 *   3. 退出登录 / 切号：清理本地 openid 并重置内存态，确保下次新账号登录重新握手
 */

export const WX_OPENID_CACHE_KEY = 'love_note_wx_openid'

let initedOpenid = ''
let inflightOpenid = ''
let inflightPromise = null

export function getCachedWxOpenid() {
	try {
		return String(uni.getStorageSync(WX_OPENID_CACHE_KEY) || '').trim()
	} catch (error) {
		return ''
	}
}

export function saveCachedWxOpenid(openid = '') {
	const clean = String(openid || '').trim()
	if (!clean) return ''
	try {
		uni.setStorageSync(WX_OPENID_CACHE_KEY, clean)
	} catch (error) {
		// ignore storage error
	}
	return clean
}

export function clearCachedWxOpenid() {
	initedOpenid = ''
	inflightOpenid = ''
	inflightPromise = null
	try {
		uni.removeStorageSync(WX_OPENID_CACHE_KEY)
	} catch (error) {
		// ignore storage error
	}
}

export async function ensureWeixinSecureNetwork(openid = '') {
	const targetOpenid = String(openid || getCachedWxOpenid() || '').trim()
	if (openid && targetOpenid) {
		saveCachedWxOpenid(targetOpenid)
	}

	// #ifdef MP-WEIXIN
	if (!targetOpenid) {
		return { ok: false, skipped: true, reason: 'missing-openid' }
	}
	if (typeof uniCloud === 'undefined' || typeof uniCloud.initSecureNetworkByWeixin !== 'function') {
		return { ok: false, skipped: true, reason: 'api-unavailable' }
	}
	if (initedOpenid === targetOpenid) {
		return { ok: true, cached: true, openid: targetOpenid }
	}
	if (inflightPromise && inflightOpenid === targetOpenid) {
		return inflightPromise
	}

	inflightOpenid = targetOpenid
	inflightPromise = Promise.resolve()
		.then(() => uniCloud.initSecureNetworkByWeixin({ openid: targetOpenid }))
		.then(() => {
			initedOpenid = targetOpenid
			return { ok: true, openid: targetOpenid }
		})
		.catch((error) => {
			console.warn('initSecureNetworkByWeixin failed', error)
			return { ok: false, error }
		})
		.finally(() => {
			if (inflightOpenid === targetOpenid) {
				inflightOpenid = ''
				inflightPromise = null
			}
		})

	return inflightPromise
	// #endif

	// #ifndef MP-WEIXIN
	return { ok: false, skipped: true, reason: 'non-mp-weixin' }
	// #endif
}
