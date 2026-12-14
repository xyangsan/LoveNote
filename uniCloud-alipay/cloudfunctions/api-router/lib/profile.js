'use strict'

const { dbCmd, userCollection } = require('./db')
const { DEFAULT_NICKNAME, DEFAULT_THEME_KEY, VALID_THEME_KEYS } = require('./constants')
const { getFileExtname, getFileName, getUserById, resolveAvatar } = require('./user-base')

function padDateUnit(value) {
	return `${value}`.padStart(2, '0')
}

function getTodayDateString() {
	const today = new Date()
	return `${today.getFullYear()}-${padDateUnit(today.getMonth() + 1)}-${padDateUnit(today.getDate())}`
}

function isValidBirthday(value = '') {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		return false
	}

	const date = new Date(`${value}T00:00:00`)
	if (Number.isNaN(date.getTime())) {
		return false
	}

	return `${date.getFullYear()}-${padDateUnit(date.getMonth() + 1)}-${padDateUnit(date.getDate())}` === value
}

/**
 * 小程序 chooseAvatar / chooseImage 回传的临时路径（`http(s)://tmp/xxx.jpeg`、`wxfile://…`）
 * 不能当头像地址入库：那是本机临时文件，换台设备就失效。客户端必须先上传云存储再提交。
 * 与 client 侧 common/utils/file-upload.js 的 isTempFilePath 保持同一口径。
 */
function isTempAvatarUrl(value = '') {
	const raw = String(value || '').trim()
	if (!raw) {
		return false
	}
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
	return true
}

async function resolveMomentsCover(record = {}) {	const momentsCoverFileId = String(record.moments_cover_file_id || '').trim()
	const momentsCoverUrl = String(record.moments_cover_url || '').trim()

	if (momentsCoverFileId) {
		if (/^https?:\/\//i.test(momentsCoverFileId)) {
			return {
				momentsCoverFileId: '',
				momentsCoverUrl: momentsCoverFileId
			}
		}

		try {
			const tempFileRes = await uniCloud.getTempFileURL({
				fileList: [momentsCoverFileId]
			})
			const fileItem = tempFileRes && Array.isArray(tempFileRes.fileList) ? tempFileRes.fileList[0] : null
			const tempFileUrl = String((fileItem && (fileItem.tempFileURL || fileItem.tempFileUrl || fileItem.url || fileItem.download_url)) || '').trim()
			if (tempFileUrl) {
				return {
					momentsCoverFileId,
					momentsCoverUrl: tempFileUrl
				}
			}
		} catch (error) {
			console.warn('resolveMomentsCover failed', error)
		}

		return {
			momentsCoverFileId,
			momentsCoverUrl: momentsCoverUrl || momentsCoverFileId
		}
	}

	return {
		momentsCoverFileId: '',
		momentsCoverUrl
	}
}

function buildProfileUpdateData(params = {}) {
	const updateData = {
		updated_at: Date.now()
	}

	if (params.nickname !== undefined) {
		const nickname = String(params.nickname || '').trim()
		if (nickname.length > 100) {
			throw {
				errCode: 'love-note-invalid-nickname',
				errMsg: '昵称长度不能超过 100 个字符'
			}
		}
		// 占位昵称（'微信用户'）一律不落库：它只是读时兜底，
		// 一旦被写进来就会被当成真实昵称，导致两个用户同名且再也补不上默认昵称。
		if (nickname && nickname !== DEFAULT_NICKNAME) {
			updateData.nickname = nickname
		}
	}

	if (params.gender !== undefined) {
		const gender = Number(params.gender)
		if (![0, 1, 2].includes(gender)) {
			throw {
				errCode: 'love-note-invalid-gender',
				errMsg: '性别参数不合法'
			}
		}
		updateData.gender = gender
	}

	if (params.mobile !== undefined) {
		const mobile = String(params.mobile || '').replace(/[^\d]/g, '').slice(0, 11)
		if (!mobile) {
			updateData.mobile = dbCmd.remove()
			updateData.mobile_confirmed = dbCmd.remove()
		} else {
			if (!/^1[3-9]\d{9}$/.test(mobile)) {
				throw {
					errCode: 'love-note-invalid-mobile',
					errMsg: '手机号格式不正确'
				}
			}

			updateData.mobile = mobile
			updateData.mobile_confirmed = 0
		}
	}

	if (params.birthday !== undefined) {
		const birthday = String(params.birthday || '').trim()
		if (!birthday) {
			updateData.birthday = dbCmd.remove()
		} else {
			if (!isValidBirthday(birthday)) {
				throw {
					errCode: 'love-note-invalid-birthday',
					errMsg: '生日格式不正确'
				}
			}

			if (birthday < '1900-01-01' || birthday > getTodayDateString()) {
				throw {
					errCode: 'love-note-invalid-birthday',
					errMsg: '生日日期超出可选范围'
				}
			}

			updateData.birthday = birthday
		}
	}

	if (params.age !== undefined) {
		if (params.age === '' || params.age === null) {
			updateData.age = dbCmd.remove()
		} else {
			const age = Number(params.age)
			if (!Number.isInteger(age) || age < 1 || age > 120) {
				throw {
					errCode: 'love-note-invalid-age',
					errMsg: '年龄范围需在 1 到 120 岁之间'
				}
			}

			updateData.age = age
		}
	}

	const avatarFileId = typeof params.avatarFileId === 'string' ? params.avatarFileId.trim() : ''
	const avatarUrl = typeof params.avatarUrl === 'string' ? params.avatarUrl.trim() : ''
	const avatarFile = params.avatarFile && typeof params.avatarFile === 'object' ? params.avatarFile : null
	const momentsCoverFileId = typeof params.momentsCoverFileId === 'string' ? params.momentsCoverFileId.trim() : ''
	const momentsCoverUrl = typeof params.momentsCoverUrl === 'string' ? params.momentsCoverUrl.trim() : ''

	if (avatarFileId) {
		updateData.avatar = avatarFileId
		updateData.avatar_file_id = avatarFileId
		updateData.avatar_file = {
			name: avatarFile && avatarFile.name ? avatarFile.name : getFileName(avatarFileId),
			extname: avatarFile && avatarFile.extname ? avatarFile.extname : getFileExtname(avatarFileId),
			url: avatarFileId
		}
	} else if (avatarUrl) {
		if (isTempAvatarUrl(avatarUrl)) {
			throw {
				errCode: 'love-note-invalid-avatar',
				errMsg: '头像地址无效，请先上传到云存储再提交'
			}
		}
		updateData.avatar = avatarUrl
		updateData.avatar_file_id = dbCmd.remove()
		updateData.avatar_file = dbCmd.remove()
	}

	if (params.momentsCoverFileId !== undefined || params.momentsCoverUrl !== undefined) {
		if (momentsCoverFileId) {
			updateData.moments_cover_file_id = momentsCoverFileId
			updateData.moments_cover_url = momentsCoverUrl || momentsCoverFileId
		} else if (momentsCoverUrl) {
			updateData.moments_cover_url = momentsCoverUrl
			updateData.moments_cover_file_id = dbCmd.remove()
		} else {
			updateData.moments_cover_url = dbCmd.remove()
			updateData.moments_cover_file_id = dbCmd.remove()
		}
	}

	// 主题偏好：白名单校验，避免客户端塞任意字符串进来把前端渲染打崩
	if (params.themeKey !== undefined) {
		const themeKey = String(params.themeKey || '').trim()
		if (!VALID_THEME_KEYS.includes(themeKey)) {
			throw {
				errCode: 'love-note-invalid-theme',
				errMsg: '主题参数不合法'
			}
		}
		updateData.theme_key = themeKey
	}

	return updateData
}

/**
 * 清空封面时要一并删掉的云文件。
 *
 * 只认 uploadFileWithModule 传到 `daily/covers` 的 fileID：
 * 外链、老数据（http 地址或别的目录）一律跳过 —— 删错文件比留个孤儿文件严重得多。
 */
function pickDeletableCoverFileId(fileId = '') {
	const raw = String(fileId || '').trim()
	if (!/^cloud:\/\//i.test(raw)) {
		return ''
	}
	return raw.includes('/daily/covers/') ? raw : ''
}

/**
 * 更换头像时要一并删掉的旧自定义头像云文件。
 *
 * 只认 uploadFileWithModule 传到 `avatar` 目录且不属于 `avatar/default/` 的 fileID，
 * 避免误删内置默认头像或外链。
 */
function pickDeletableAvatarFileId(fileId = '') {
	const raw = String(fileId || '').trim()
	if (!/^cloud:\/\//i.test(raw)) {
		return ''
	}
	if (raw.includes('/avatar/default/')) {
		return ''
	}
	return raw.includes('/avatar/') ? raw : ''
}

async function updateUserProfile(uid, params = {}) {
	// 清空或更换封面 / 更换自定义头像或切回默认头像时，记录旧 fileID，
	// 更新成功后顺手清掉云存储里的旧文件（失败只记日志，不影响接口结果）。
	const hasCoverInput = params.momentsCoverFileId !== undefined || params.momentsCoverUrl !== undefined
	const nextCoverFileId = typeof params.momentsCoverFileId === 'string' ? params.momentsCoverFileId.trim() : ''
	const nextAvatarFileId = typeof params.avatarFileId === 'string' ? params.avatarFileId.trim() : ''
	const nextAvatarUrl = typeof params.avatarUrl === 'string' ? params.avatarUrl.trim() : ''
	const hasAvatarChange = Boolean(nextAvatarFileId || nextAvatarUrl)

	let previousRecord = null
	if (hasCoverInput || hasAvatarChange) {
		try {
			previousRecord = await getUserById(uid)
		} catch (error) {
			console.warn('读取旧用户资料失败', error)
		}
	}

	const updateData = buildProfileUpdateData(params)

	const staleFileIds = []
	if (previousRecord && hasCoverInput) {
		const previousCoverFileId = pickDeletableCoverFileId(previousRecord.moments_cover_file_id)
		if (previousCoverFileId && previousCoverFileId !== nextCoverFileId) {
			staleFileIds.push(previousCoverFileId)
		}
	}
	if (previousRecord && hasAvatarChange) {
		const previousAvatarFileId = pickDeletableAvatarFileId(previousRecord.avatar_file_id)
		if (previousAvatarFileId && previousAvatarFileId !== nextAvatarFileId) {
			staleFileIds.push(previousAvatarFileId)
		}
	}

	if (Object.keys(updateData).length > 1) {
		await userCollection.doc(uid).update(updateData)
	}

	const uniqueStaleFileIds = [...new Set(staleFileIds)]
	if (uniqueStaleFileIds.length) {
		try {
			await uniCloud.deleteFile({
				fileList: uniqueStaleFileIds
			})
		} catch (error) {
			console.warn('删除旧个人资料云文件失败', error)
		}
	}

	return getUserById(uid)
}

async function formatUserInfo(record = {}) {
	const { buildCoupleSummary } = require('./couple')
	const { avatarFileId, avatarUrl } = await resolveAvatar(record)
	const { momentsCoverFileId, momentsCoverUrl } = await resolveMomentsCover(record)
	const coupleInfo = record._id ? await buildCoupleSummary(record._id) : null

	const wxOpenidObj = record.wx_openid && typeof record.wx_openid === 'object' ? record.wx_openid : {}
	const openid = String(wxOpenidObj.mp || wxOpenidObj['mp-weixin'] || '').trim()

	return {
		_id: record._id || '',
		openid,
		nickname: record.nickname || record.username || DEFAULT_NICKNAME,
		avatarUrl,
		avatarFileId,
		momentsCoverUrl,
		momentsCoverFileId,
		gender: Number(record.gender || 0),
		// 存量用户没有这个字段，读时兜底成默认主题（青野浅绿），
		// 等他自己切一次主题才会真正落库
		themeKey: VALID_THEME_KEYS.includes(record.theme_key) ? record.theme_key : DEFAULT_THEME_KEY,
		mobile: record.mobile || '',
		birthday: record.birthday || '',
		age: Number(record.age || 0),
		role: Array.isArray(record.role) ? record.role : [],
		status: typeof record.status === 'number' ? record.status : 0,
		wxUnionid: record.wx_unionid || '',
		registerDate: record.register_date || 0,
		lastLoginDate: record.last_login_date || 0,
		coupleInfo
	}
}

module.exports = {
	isValidBirthday,
	getTodayDateString,
	buildProfileUpdateData,
	updateUserProfile,
	formatUserInfo
}
