/**
 * 情侣聊天回复助手客户端调用封装（基于云对象 ai-assistant-co + uniCloud.SSEChannel 真流式）
 */

let assistantCo = null
let sseChannelUnavailable = false

function getAssistantCo() {
	if (!assistantCo) {
		assistantCo = uniCloud.importObject('ai-assistant-co', {
			customUI: true
		})
	}
	return assistantCo
}

async function runDirectChat(co, payload, { onStart, onReasoning, onDelta, onDone, onError }) {
	try {
		onStart()
		const res = await co.chat(payload)
		if (!res || (res.errCode && res.errCode !== 0)) {
			const err = {
				errCode: (res && res.errCode) || 'ai-unknown-error',
				errMsg: (res && res.errMsg) || '生成回复失败'
			}
			onError(err)
			return res
		}
		const data = res.data || {}
		if (data.reasoning) onReasoning(data.reasoning)
		if (data.content) onDelta(data.content)
		onDone(data)
		return res
	} catch (error) {
		const err = {
			errCode: (error && error.errCode) || 'ai-network-error',
			errMsg: (error && (error.errMsg || error.message)) || '网络异常，请稍后重试'
		}
		onError(err)
		return err
	}
}

/**
 * 发起流式对话：
 *   - 支持 uniCloud.SSEChannel 且 uniPush 2.0 已开通时：先 open() 通道，把 channel 传给云对象，每收到 delta 立即回调 onDelta
 *   - 运行环境不支持 SSEChannel 或 uniPush 未开通导致 open() 失败时：自动降级为云对象直接返回完整结果
 */
export async function streamAssistantChat(payload = {}, callbacks = {}) {
	const co = getAssistantCo()
	const onStart = typeof callbacks.onStart === 'function' ? callbacks.onStart : () => {}
	const onReasoning = typeof callbacks.onReasoning === 'function' ? callbacks.onReasoning : () => {}
	const onDelta = typeof callbacks.onDelta === 'function' ? callbacks.onDelta : () => {}
	const onDone = typeof callbacks.onDone === 'function' ? callbacks.onDone : () => {}
	const onError = typeof callbacks.onError === 'function' ? callbacks.onError : () => {}

	const hasSSE = !sseChannelUnavailable && typeof uniCloud !== 'undefined' && typeof uniCloud.SSEChannel === 'function'
	if (!hasSSE) {
		return runDirectChat(co, payload, { onStart, onReasoning, onDelta, onDone, onError })
	}

	const channel = new uniCloud.SSEChannel()
	let finishedByChannel = false

	channel.on('message', (msg) => {
		if (!msg || typeof msg !== 'object') return
		if (msg.type === 'start') {
			onStart()
		} else if (msg.type === 'reasoning' && typeof msg.delta === 'string') {
			onReasoning(msg.delta)
		} else if (msg.type === 'delta' && typeof msg.delta === 'string') {
			onDelta(msg.delta)
		} else if (msg.type === 'done') {
			finishedByChannel = true
			onDone(msg)
		} else if (msg.type === 'error') {
			finishedByChannel = true
			onError(msg)
		}
	})

	channel.on('end', (msg) => {
		if (finishedByChannel) return
		if (msg && typeof msg === 'object') {
			if (msg.type === 'done') {
				finishedByChannel = true
				onDone(msg)
			} else if (msg.type === 'error') {
				finishedByChannel = true
				onError(msg)
			}
		}
	})

	try {
		await channel.open()
	} catch (openErr) {
		// uniPush 未开通（如 getPushClientId:fail uniPush is not enabled）时自动降级为直连模式
		sseChannelUnavailable = true
		return runDirectChat(co, payload, { onStart, onReasoning, onDelta, onDone, onError })
	}

	try {
		const res = await co.chat(Object.assign({}, payload, { channel }))
		if (!finishedByChannel) {
			if (!res || (res.errCode && res.errCode !== 0)) {
				onError({
					errCode: (res && res.errCode) || 'ai-unknown-error',
					errMsg: (res && res.errMsg) || '生成回复失败'
				})
			} else {
				onDone(res.data || {})
			}
		}
		return res
	} catch (error) {
		if (!finishedByChannel) {
			onError({
				errCode: (error && error.errCode) || 'ai-network-error',
				errMsg: (error && (error.errMsg || error.message)) || '网络异常，请稍后重试'
			})
		}
		return {
			errCode: (error && error.errCode) || 'ai-network-error',
			errMsg: (error && (error.errMsg || error.message)) || '网络异常，请稍后重试'
		}
	}
}

export async function getAssistantHistory(limit = 20) {
	return getAssistantCo().getHistory({ limit })
}

export async function setAssistantFeedback(id, feedback) {
	return getAssistantCo().setFeedback({ id, feedback })
}

export async function deleteAssistantMessages(ids = []) {
	return getAssistantCo().deleteMessages({ ids })
}

export async function claimAssistantAdReward() {
	return getAssistantCo().claimAdReward()
}

export async function clearAssistantHistory() {
	return getAssistantCo().clearHistory()
}
