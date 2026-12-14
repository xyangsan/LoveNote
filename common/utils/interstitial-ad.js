/**
 * 容器级插屏广告：启动后预加载素材，并在到达规定延迟时间后展示。
 */

import { AD_ID_UNITS } from '../config/ad.js'

// 插屏广告位 id：统一在 common/config/ad.js 维护
export const INTERSTITIAL_AD_UNIT_ID = AD_ID_UNITS.interstitial

// 启动后延迟展示时间（ms）
export const DEFAULT_INTERSTITIAL_DELAY_MS = 4000

let activeTimer = null
let instance = null

function supportsInterstitialAd() {
	return typeof wx !== 'undefined' && typeof wx.createInterstitialAd === 'function'
}

/** 取消尚未展示的插屏广告定时器 */
export function cancelPendingInterstitialAd() {
	if (activeTimer) {
		clearTimeout(activeTimer)
		activeTimer = null
	}
}

function destroyInstance() {
	if (instance && typeof instance.destroy === 'function') {
		try {
			instance.destroy()
		} catch (e) {
			// ignore destroy error
		}
	}
	instance = null
}

/**
 * 预加载插屏广告，并在到达规定延迟时间且素材加载完成后展示。
 *
 * @param {Object} [options]
 * @param {Number} [options.delay] 启动后延迟展示的毫秒数，默认 DEFAULT_INTERSTITIAL_DELAY_MS
 * @returns {Boolean} 是否成功进入加载与定时展示流程
 */
export function tryShowInterstitialAd(options = {}) {
	if (!supportsInterstitialAd()) {
		return false
	}

	const rawDelay = options && options.delay
	const delay = Number.isFinite(Number(rawDelay)) && Number(rawDelay) >= 0
		? Number(rawDelay)
		: DEFAULT_INTERSTITIAL_DELAY_MS

	cancelPendingInterstitialAd()
	destroyInstance()

	let loaded = false
	let delayDone = delay <= 0
	let finished = false

	const showIfReady = () => {
		if (finished || !loaded || !delayDone || !instance) {
			return
		}
		finished = true
		instance.show().catch((error) => {
			console.error('interstitial ad show failed', error)
		})
	}

	try {
		instance = wx.createInterstitialAd({ adUnitId: INTERSTITIAL_AD_UNIT_ID })
		instance.onError((error) => {
			console.log('interstitial ad error', error)
			finished = true
			cancelPendingInterstitialAd()
		})
		instance.onClose((res) => {
			console.log('interstitial ad closed', res)
		})
		instance.onLoad(() => {
			loaded = true
			showIfReady()
		})

		if (!delayDone) {
			activeTimer = setTimeout(() => {
				activeTimer = null
				delayDone = true
				showIfReady()
			}, delay)
		}

		return true
	} catch (error) {
		console.error('createInterstitialAd failed', error)
		cancelPendingInterstitialAd()
		destroyInstance()
		return false
	}
}
