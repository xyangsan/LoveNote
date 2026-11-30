/**
 * 情侣聊天回复助手流式协议解析器（客户端版，与云对象 lib/agent-prompt.js 口径一致）
 *
 * 支持在 SSE 逐字推送中途增量解析，边吐字边渲染成情绪标签 + 潜台词 + 3 条可复制回复卡片 + 避坑提醒。
 */

const DEFAULT_REFUSE_TEXT = '我目前只专注帮你分析情侣或暧昧聊天里的潜台词，并给出高情商回复建议哦～把 TA 发来的话粘贴给我，我来帮你参谋怎么回。'

export function stripThinking(text = '') {
	return String(text || '')
		.replace(/<think>[\s\S]*?<\/think>/gi, '')
		.replace(/<think>[\s\S]*$/gi, '')
		.trim()
}

export function parseAgentReply(rawText = '') {
	const clean = stripThinking(rawText)
	const result = {
		refused: false,
		refuseText: '',
		mood: '',
		insight: '',
		replies: [],
		tip: '',
		followups: [],
		raw: clean
	}

	if (!clean) {
		return result
	}

	const tagRegex = /\[(REFUSE|MOOD|INSIGHT|TIP|FOLLOWUP|REPLY(?:\|[^\]\n]+)?)\]/g
	const matches = []
	let m
	while ((m = tagRegex.exec(clean)) !== null) {
		matches.push({
			tag: m[1],
			start: m.index,
			contentStart: m.index + m[0].length
		})
	}

	if (!matches.length) {
		result.insight = clean
		return result
	}

	for (let i = 0; i < matches.length; i += 1) {
		const cur = matches[i]
		const nextStart = i + 1 < matches.length ? matches[i + 1].start : clean.length
		const body = clean.slice(cur.contentStart, nextStart).trim()

		if (cur.tag === 'REFUSE') {
			result.refused = true
			result.refuseText = body || DEFAULT_REFUSE_TEXT
		} else if (cur.tag === 'MOOD') {
			result.mood = body
		} else if (cur.tag === 'INSIGHT') {
			result.insight = body
		} else if (cur.tag === 'TIP') {
			result.tip = body
		} else if (cur.tag === 'FOLLOWUP') {
			if (body && result.followups.length < 3) {
				result.followups.push(body.replace(/^[-•\d.、\s]+/, '').trim())
			}
		} else if (cur.tag.startsWith('REPLY')) {
			const style = cur.tag.includes('|') ? cur.tag.split('|')[1].trim() : `建议${result.replies.length + 1}`
			result.replies.push({
				style: style || `建议${result.replies.length + 1}`,
				text: body
			})
		}
	}

	return result
}
