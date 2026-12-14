'use strict'

const { Controller } = require('uni-cloud-router')

module.exports = class PlatformController extends Controller {
	/** 平台总览：核心指标 / 今日转化漏斗 / 每日趋势 / 反馈概况（仅 admin） */
	async getOverview() {
		return this.service.platform.getOverview(this.ctx.data || {})
	}

	/** 平台总览明细：新增用户 / 访问 UV / 登录人数 / 新增绑定分页列表（仅 admin） */
	async getOverviewUsers() {
		return this.service.platform.getOverviewUsers(this.ctx.data || {})
	}

	/** 模块统计：6 个模块的内容量与参与用户数（仅 admin） */
	async getModuleStats() {
		return this.service.platform.getModuleStats(this.ctx.data || {})
	}

	/** 模块明细：按模块分页展示具体用户的模块数据（仅 admin） */
	async getModuleDetail() {
		return this.service.platform.getModuleDetail(this.ctx.data || {})
	}

	/** 广告收益：uni-ad 广告位日报（仅 admin） */
	async getAdStats() {
		return this.service.platform.getAdStats(this.ctx.data || {})
	}

	/** 广告数据核对：按 appid / 平台 / 区域 / 类型摊开昨日与近 7 日（仅 admin，排查对账用） */
	async getAdDiag() {
		return this.service.platform.getAdDiag()
	}

	/** 权限设置：首页模块显示开关（feed / album / game / ai，仅 admin） */
	async getPermissionSettings() {
		return this.service.platform.getPermissionSettings()
	}

	/** 更新权限设置：feedVisible / albumVisible / gameVisible / aiVisible 等，支持只传要改的项（仅 admin） */
	async updatePermissionSettings() {
		return this.service.platform.updatePermissionSettings(this.ctx.data || {})
	}

	/** 心动点新人礼回补：按页补齐历史账号的注册赠送（仅 admin，可重复执行） */
	async backfillPoints() {
		return this.service.platform.backfillPoints(this.ctx.data || {})
	}

	/** 云存储清理统计：已删除动态还剩多少文件没回收（仅 admin） */
	async getMediaCleanupStats() {
		return this.service.platform.getMediaCleanupStats()
	}

	/** 云存储清理：回收已删除动态的原图与缩略图，单次最多 50 条（仅 admin） */
	async cleanupDailyMedia() {
		return this.service.platform.cleanupDailyMedia(this.ctx.data || {})
	}

	/** 云存储清理：回收已删除纪念日的背景图片，单次最多 50 条（仅 admin） */
	async cleanupAnniversaryMedia() {
		return this.service.platform.cleanupAnniversaryMedia(this.ctx.data || {})
	}

	/** 模块可见性：首页读取，游客也要按同一口径渲染（见 config.js 白名单） */
	async getModuleVisibility() {
		return this.service.platform.getModuleVisibility()
	}

	/** 进入小程序上报（游客可调，见 config.js 白名单） */
	async reportVisit() {
		return this.service.platform.reportVisit(this.ctx.data || {})
	}
}
