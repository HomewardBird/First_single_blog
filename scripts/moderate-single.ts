import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { buildBlockNotice, buildRemovalNotice, MODERATION_MARKER } from "./lib/notice"
import { containsBannedWord, githubRest, graphql, loadBannedWords } from "./lib/moderation"

const ADMIN_USERS = (process.env.ADMIN_USERS ?? "HomewardBird")
  .split(",")
  .map((s) => s.trim().toLowerCase())
const RATE_LIMIT_WINDOW = 60 // 秒
const RATE_LIMIT_MAX = 3 // 时间窗口内最多违规次数
const MODERATOR_USERS = (
  process.env.MODERATOR_USERS ?? `github-actions[bot],${process.env.ADMIN_USERS ?? "HomewardBird"}`
)
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean)

async function deleteComment(commentId: string): Promise<void> {
  await graphql<unknown>(
    `
      mutation ($id: ID!) {
        deleteDiscussionComment(input: { id: $id }) {
          clientMutationId
        }
      }
    `,
    { id: commentId },
  )
}

async function replyToDiscussion(discussionId: string, body: string): Promise<void> {
  await graphql<unknown>(
    `
      mutation ($discussionId: ID!, $body: String!) {
        addDiscussionComment(input: { discussionId: $discussionId, body: $body }) {
          comment {
            id
          }
        }
      }
    `,
    { discussionId, body },
  )
}

interface CommentInfo {
  id: string
  author: string
  createdAt: string
  body: string
}

async function fetchRecentComments(discussionId: string): Promise<CommentInfo[]> {
  const data = await graphql<{
    node: {
      comments: {
        nodes: { id: string; author: { login: string } | null; createdAt: string; body: string }[]
      }
    }
  }>(
    `
      query ($id: ID!) {
        node(id: $id) {
          ... on Discussion {
            comments(first: 100, orderBy: { field: CREATED_AT, direction: DESC }) {
              nodes {
                id
                author {
                  login
                }
                createdAt
                body
              }
            }
          }
        }
      }
    `,
    { id: discussionId },
  )
  return data.node.comments.nodes.map((n) => ({
    id: n.id,
    author: n.author?.login ?? "unknown",
    createdAt: n.createdAt,
    body: n.body,
  }))
}

async function blockUser(username: string): Promise<boolean> {
  const res = await githubRest("PUT", `/user/blocks/${username}`)
  if (res.status === 204) return true
  if (res.status === 404) {
    console.log(`⚠️  Token 没有 user 权限，无法封禁 @${username}`)
    return false
  }
  console.error(`   封禁失败 (${res.status}): ${await res.text()}`)
  return false
}

function logHit(author: string, matched: string[], body: string, url: string, blocked: boolean) {
  const entry = {
    timestamp: new Date().toISOString(),
    author,
    matchedWords: matched,
    bodyOriginal: body.replace(/\s+/g, " ").slice(0, 200),
    commentUrl: url,
    blocked,
  }
  const logPath = resolve(import.meta.dirname ?? process.cwd(), "..", "moderation-log.jsonl")
  writeFileSync(logPath, JSON.stringify(entry) + "\n", { flag: "a" })
}

async function main() {
  const eventPath = process.env.GITHUB_EVENT_PATH
  if (!eventPath) {
    console.error("❌ 请在 GitHub Actions 中运行此脚本")
    process.exit(1)
  }

  const event = JSON.parse(readFileSync(eventPath, "utf-8"))
  if (event.action !== "created") {
    console.log(`⏭️  忽略事件: discussion_comment.${event.action}`)
    process.exit(0)
  }

  const comment = event.comment
  const commentId: string = comment.node_id
  const discussionId: string = comment.discussion_node_id
  const author: string = comment.user?.login ?? "unknown"
  const body: string = comment.body ?? ""
  const htmlUrl: string = comment.html_url ?? ""

  // 公开仓库的 Actions 日志所有人可见：不打印评论正文和命中的词，只打印数量。
  console.log(`👤 @${author}`)
  console.log(`💬 评论长度 ${body.length} 字符`)

  if (ADMIN_USERS.includes(author.toLowerCase())) {
    console.log(`👑 管理员 @${author}，跳过审核`)
    process.exit(0)
  }

  const patterns = loadBannedWords()
  const matched = containsBannedWord(body, patterns)

  if (matched.length === 0) {
    console.log("✅ 未检测到违禁词，放行")
    process.exit(0)
  }

  console.log(`🚫 命中 ${matched.length} 个违禁词`)

  // 速度限制：查询该作者在讨论中的近况
  const recent = await fetchRecentComments(discussionId)
  const now = Date.now()
  const authorComments = recent.filter((c) => c.author === author)
  const authorRecent = authorComments.filter(
    (c) => (now - new Date(c.createdAt).getTime()) / 1000 < RATE_LIMIT_WINDOW,
  )
  const recentViolations = recent.filter(
    (c) =>
      MODERATOR_USERS.includes(c.author.toLowerCase()) &&
      c.body.includes(MODERATION_MARKER) &&
      c.body.toLowerCase().includes(author.toLowerCase()) &&
      (now - new Date(c.createdAt).getTime()) / 1000 < RATE_LIMIT_WINDOW,
  )

  console.log(
    `📊 @${author} 近${RATE_LIMIT_WINDOW}秒发评 ${authorRecent.length} 条，已有警告 ${recentViolations.length} 次`,
  )

  const isSpam =
    authorRecent.length > RATE_LIMIT_MAX * 2 || recentViolations.length >= RATE_LIMIT_MAX

  await deleteComment(commentId)
  console.log("🗑️  评论已删除")

  let blocked = false
  if (isSpam) {
    blocked = await blockUser(author)
    if (blocked) console.log(`🚷 已封禁 @${author}`)
    await replyToDiscussion(discussionId, buildBlockNotice(author))
  } else {
    const warnCount = recentViolations.length + 1
    await replyToDiscussion(discussionId, buildRemovalNotice(author, warnCount))
  }
  console.log("💬 已回复")

  logHit(author, matched, body, htmlUrl, blocked)
  console.log("📝 日志已记录")
}

main().catch((err) => {
  console.error("💥 脚本异常:", err)
  process.exit(1)
})
