// 发到讨论区的公开通知文本。
//
// 这里绝不写入命中的违禁词：词库以密文形式存放在公开仓库里，目的就是不公开。
// 如果通知里回显命中的词，任何人都可以用候选词发评论、再看机器人的回复，
// 逐个试探出整份词表。同理，公开仓库的 Actions 运行日志所有人可见，也不能把命中的词打印到日志里。
// 命中的词只允许写进私有日志（见 moderate-single.ts 的 logHit）。

// 机器人自己的警告回复都包含这个词和隐藏标记，脚本同时校验这两项，
// 普通访客无法仅凭公开文本伪造警告计数。
const REMOVAL_REASON = "违禁词"
export const MODERATION_MARKER = "<!-- hb-moderation:warning -->"

export function buildRemovalNotice(author: string, warnCount: number): string {
  const count = Math.max(1, Math.floor(warnCount))
  const warning = count >= 2 ? `⚠️ 这是第 ${count} 次警告！再次违规将被封禁。` : ""
  return [
    MODERATION_MARKER,
    `👋 @${author}，您的评论因包含**${REMOVAL_REASON}**已被自动移除。`,
    warning,
    "请修改后重新发布，谢谢配合。 🙏",
  ]
    .filter((line) => line.length > 0)
    .join("\n\n")
}

export function buildBlockNotice(author: string): string {
  return `🚷 @${author} 因短时间多次发送违规内容，已被**永久封禁**。`
}
