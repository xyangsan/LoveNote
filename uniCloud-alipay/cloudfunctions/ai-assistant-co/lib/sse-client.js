'use strict'

/**
 * 零依赖 OpenAI 兼容协议流式客户端（基于 Node 原生 http / https 模块）。
 *
 * 环境变量（在 uniCloud 控制台 → ai-assistant-co → 环境变量配置）：
 *   AI_API_URL     必填，如 https://api.xxx.com/v1 或 https://api.xxx.com/v1/chat/completions
 *   AI_API_KEY     必填，如 sk-xxxx
 *   AI_MODEL_ID    必填，如 deepseek-chat / qwen-plus
 *   AI_TIMEOUT_MS  选填，默认 45000
 *   AI_MAX_TOKENS  选填，默认 700
 */

const http = require('node:http')
const https = require('node:https')

const DEFAULT_TIMEOUT_MS = 45000
const DEFAULT_MAX_TOKENS = 2048

function normalizeEndpoint(rawUrl = '') {
	const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '')
	if (!trimmed) return ''
	if (/\/chat\/completions$/i.test(trimmed)) {
		return trimmed
	}
	return `${trimmed}/chat/completions`
}

function readAiConfig(env = process.env) {
	const endpoint = normalizeEndpoint(env.AI_API_URL)
	const apiKey = String(env.AI_API_KEY || '').trim()
	const modelId = String(env.AI_MODEL_ID || '').trim()
	const timeoutMs = Math.max(5000, Math.min(55000, Number(env.AI_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS))
	const maxTokens = Math.max(256, Math.min(4096, Number(env.AI_MAX_TOKENS) || DEFAULT_MAX_TOKENS))
	return { endpoint, apiKey, modelId, timeoutMs, maxTokens }
}

function extractTextFromField(val) {
	if (typeof val === 'string') return val
	if (Array.isArray(val)) {
		return val
			.map((item) => {
				if (typeof item === 'string') return item
				if (item && typeof item.text === 'string') return item.text
				if (item && typeof item.content === 'string') return item.content
				return ''
			})
			.join('')
	}
	return ''
}

function mapHttpError(statusCode, bodyText = '') {
	if (statusCode === 401 || statusCode === 403) {
		return { errCode: 'ai-auth-failed', errMsg: '模型服务鉴权失败，请检查云函数 API Key 配置' }
	}
	if (statusCode === 429) {
		return { errCode: 'ai-rate-limited', errMsg: '当前使用人数较多，请稍后再试' }
	}
	if (statusCode === 400 && /content|policy|sensitive|safety|audit/i.test(bodyText)) {
		return { errCode: 'ai-content-blocked', errMsg: '内容触发安全限制，请换一种表达再试试' }
	}
	return { errCode: 'ai-upstream-error', errMsg: `模型服务暂不可用（HTTP ${statusCode}），请稍后重试` }
}

/**
 * 发起 OpenAI 兼容 SSE 流式请求，每收到一个增量 delta 立即回调 onDelta(deltaText)。
 *
 * @param {object} options
 * @param {Array} options.messages
 * @param {number} [options.temperature=0.7]
 * @param {function} [options.onDelta]
 * @param {object} [options.env]
 * @returns {Promise<{ content: string, model: string, usage: object }>}
 */
function streamChatCompletion(options = {}) {
	const cfg = readAiConfig(options.env || process.env)
	if (!cfg.endpoint || !cfg.apiKey || !cfg.modelId) {
		return Promise.reject({
			errCode: 'ai-not-configured',
			errMsg: 'AI 助手尚未配置模型环境变量（AI_API_URL / AI_API_KEY / AI_MODEL_ID）'
		})
	}

	const onDelta = typeof options.onDelta === 'function' ? options.onDelta : () => {}
	const onReasoning = typeof options.onReasoning === 'function' ? options.onReasoning : () => {}
	const temperature = typeof options.temperature === 'number' ? options.temperature : 0.7
	const maxTokens = Number(options.maxTokens) || cfg.maxTokens

	const payload = JSON.stringify({
		model: cfg.modelId,
		messages: Array.isArray(options.messages) ? options.messages : [],
		temperature,
		max_tokens: maxTokens,
		stream: true
	})

	let parsedUrl
	try {
		parsedUrl = new URL(cfg.endpoint)
	} catch (error) {
		return Promise.reject({
			errCode: 'ai-not-configured',
			errMsg: 'AI_API_URL 格式不正确'
		})
	}

	const transport = parsedUrl.protocol === 'http:' ? http : https

	return new Promise((resolve, reject) => {
		let settled = false
		let fullContent = ''
		let fullReasoning = ''
		let usage = { total_tokens: 0 }
		let sseBuffer = ''
		let inThinkTag = false
		let finishReason = ''
		let reasoningLen = 0
		let rawChunkCount = 0

		const done = (err, val) => {
			if (settled) return
			settled = true
			clearTimeout(timer)
			if (err) reject(err)
			else resolve(val)
		}

		const emitReasoning = (rText) => {
			if (!rText) return
			fullReasoning += rText
			reasoningLen += rText.length
			onReasoning(rText)
		}

		const emitPiece = (rawPiece) => {
			if (!rawPiece) return
			let piece = rawPiece
			if (inThinkTag) {
				const endIdx = piece.indexOf('</think>')
				if (endIdx === -1) {
					emitReasoning(piece)
					return
				}
				inThinkTag = false
				emitReasoning(piece.slice(0, endIdx))
				piece = piece.slice(endIdx + 8)
				if (!piece) return
			}
			const startIdx = piece.indexOf('<think>')
			if (startIdx !== -1) {
				const before = piece.slice(0, startIdx)
				if (before) {
					fullContent += before
					onDelta(before)
				}
				const rest = piece.slice(startIdx + 7)
				const endIdx = rest.indexOf('</think>')
				if (endIdx === -1) {
					inThinkTag = true
					emitReasoning(rest)
					return
				}
				emitReasoning(rest.slice(0, endIdx))
				const after = rest.slice(endIdx + 8)
				if (after) {
					fullContent += after
					onDelta(after)
				}
				return
			}
			fullContent += piece
			onDelta(piece)
		}

		const req = transport.request(
			{
				protocol: parsedUrl.protocol,
				hostname: parsedUrl.hostname,
				port: parsedUrl.port || (parsedUrl.protocol === 'http:' ? 80 : 443),
				path: `${parsedUrl.pathname}${parsedUrl.search}`,
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'Accept': 'text/event-stream',
					'Authorization': `Bearer ${cfg.apiKey}`,
					'Content-Length': Buffer.byteLength(payload)
				}
			},
			(res) => {
				const statusCode = Number(res.statusCode || 0)
				if (statusCode < 200 || statusCode >= 300) {
					let errBody = ''
					res.setEncoding('utf8')
					res.on('data', (chunk) => {
						if (errBody.length < 2000) errBody += chunk
					})
					res.on('end', () => {
						done(mapHttpError(statusCode, errBody))
					})
					return
				}

				const contentType = String(res.headers['content-type'] || '').toLowerCase()
				// 兼容部分中转站忽略 stream:true 直接返回 application/json 的情况
				if (contentType.includes('application/json') && !contentType.includes('text/event-stream')) {
					let jsonBody = ''
					res.setEncoding('utf8')
					res.on('data', (chunk) => { jsonBody += chunk })
					res.on('end', () => {
						try {
							const parsed = JSON.parse(jsonBody)
							const choice = parsed && Array.isArray(parsed.choices) ? parsed.choices[0] : null
							if (choice && choice.finish_reason) finishReason = String(choice.finish_reason)
							const text = extractTextFromField(
								choice && choice.message ? choice.message.content : (choice && choice.text)
							)
							const rText = extractTextFromField(choice && choice.message && choice.message.reasoning_content)
							if (rText) emitReasoning(rText)
							if (parsed && parsed.usage) usage = parsed.usage
							if (text) {
								emitPiece(text)
							}
							if (!fullContent.trim()) {
								console.warn('[ai-assistant] empty json content', {
									model: cfg.modelId,
									statusCode,
									contentType,
									finishReason,
									reasoningLen
								})
								done({
									errCode: 'ai-empty-response',
									errMsg: finishReason === 'length'
										? '模型思考内容过长导致未输出正文，请调大 AI_MAX_TOKENS 或改用非思考模型'
										: '模型未返回有效内容，请检查模型配置后重试'
								})
								return
							}
							done(null, { content: fullContent, reasoning: fullReasoning.trim(), model: cfg.modelId, usage, finishReason })
						} catch (e) {
							done({ errCode: 'ai-upstream-error', errMsg: '模型返回格式异常' })
						}
					})
					return
				}

				res.setEncoding('utf8')
				const processLine = (line) => {
					const trimmed = line.trim()
					if (!trimmed || !trimmed.startsWith('data:')) return
					const dataStr = trimmed.slice(5).trim()
					if (!dataStr || dataStr === '[DONE]') return
					rawChunkCount += 1
					try {
						const obj = JSON.parse(dataStr)
						if (obj && obj.usage) {
							usage = obj.usage
						}
						const choice = obj && Array.isArray(obj.choices) ? obj.choices[0] : null
						if (choice && choice.finish_reason) {
							finishReason = String(choice.finish_reason)
						}
						const delta = choice && choice.delta ? choice.delta : null
						const msg = choice && choice.message ? choice.message : null
						const rPiece = extractTextFromField(
							(delta && delta.reasoning_content) || (msg && msg.reasoning_content) || ''
						)
						if (rPiece) {
							emitReasoning(rPiece)
						}
						// 转发正式内容 content
						const piece = extractTextFromField(
							(delta && delta.content !== undefined && delta.content !== null ? delta.content : null) ||
							(msg && msg.content !== undefined && msg.content !== null ? msg.content : null) ||
							(choice && typeof choice.text === 'string' ? choice.text : '')
						)
						if (!piece) return
						emitPiece(piece)
					} catch (e) {
						// 忽略无法解析的心跳或注释行
					}
				}

				res.on('data', (chunk) => {
					sseBuffer += chunk
					const lines = sseBuffer.split(/\r?\n/)
					sseBuffer = lines.pop() || ''
					for (const line of lines) {
						processLine(line)
					}
				})

				res.on('end', () => {
					if (sseBuffer.trim()) {
						processLine(sseBuffer)
					}
					if (!fullContent.trim()) {
						console.warn('[ai-assistant] empty sse content', {
							model: cfg.modelId,
							statusCode,
							contentType,
							rawChunkCount,
							finishReason,
							reasoningLen,
							inThinkTag
						})
						done({
							errCode: 'ai-empty-response',
							errMsg: (finishReason === 'length' || reasoningLen > 0)
								? '模型思考内容过长导致未输出正文，请调大 AI_MAX_TOKENS 或改用非思考模型'
								: '模型未返回有效内容，请检查模型配置后重试'
						})
						return
					}
					done(null, {
						content: fullContent,
						reasoning: fullReasoning.trim(),
						model: cfg.modelId,
						usage,
						finishReason
					})
				})

				res.on('error', () => {
					done({ errCode: 'ai-stream-error', errMsg: '回复传输中断，请重试' })
				})
			}
		)

		const timer = setTimeout(() => {
			req.destroy()
			done({ errCode: 'ai-timeout', errMsg: '回复生成超时，请稍后再试' })
		}, cfg.timeoutMs)

		req.on('error', () => {
			done({ errCode: 'ai-network-error', errMsg: '连接模型服务失败，请稍后重试' })
		})

		req.write(payload)
		req.end()
	})
}

module.exports = {
	normalizeEndpoint,
	readAiConfig,
	streamChatCompletion
}
