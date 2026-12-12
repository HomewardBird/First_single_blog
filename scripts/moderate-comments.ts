import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
// 兼容旧脚本；新部署应调用 moderate-single.ts。
import { containsBannedWord, getRepository, graphql, loadBannedWords } from "./lib/moderation"

const { owner: REPO_OWNER, name: REPO_NAME } = getRepository()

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

// 结果变量带显式类型标注：游标在循环里会被回写，只靠推断会让 TypeScript 陷入循环并得到隐式 any。
interface PageInfo {
  hasNextPage: boolean
  endCursor: string | null
}

interface DiscussionPage {
  nodes: { id: string; number: number; title: string; url: string; body: string }[]
  pageInfo: PageInfo
}

interface CommentPage {
  nodes: { id: string; body: string; url: string; author: { login: string } | null }[]
  pageInfo: PageInfo
}

interface DeletionRecord {
  discussionTitle: string
  discussionUrl: string
  commentUrl: string
  author: string
  matchedWords: string[]
  bodyPreview: string
}

async function main() {
  const dryRun = process.argv.includes("--dry-run")
  if (dryRun) console.log("🔍 DRY RUN 模式 - 不会真正删除\n")

  const patterns = loadBannedWords()
  console.log(`🔗 仓库: ${REPO_OWNER}/${REPO_NAME}\n`)

  const deletions: DeletionRecord[] = []
  let totalComments = 0
  let discussionCursor: string | null = null
  let discussionPage = 0

  discussionLoop: while (true) {
    discussionPage++
    const discussionsResult: DiscussionPage = await graphql<{
      repository: { discussions: DiscussionPage }
    }>(
      `
        query ($owner: String!, $repo: String!, $cursor: String) {
          repository(owner: $owner, name: $repo) {
            discussions(
              first: 100
              after: $cursor
              orderBy: { field: CREATED_AT, direction: DESC }
            ) {
              pageInfo {
                hasNextPage
                endCursor
              }
              nodes {
                id
                number
                title
                url
                body
              }
            }
          }
        }
      `,
      { owner: REPO_OWNER, repo: REPO_NAME, cursor: discussionCursor },
    ).then((d) => d.repository.discussions)
    const { nodes: discussions, pageInfo: discPage } = discussionsResult

    for (const disc of discussions) {
      const discMatched = containsBannedWord(disc.body, patterns)
      if (discMatched.length > 0) {
        console.log(
          `⚠️  讨论帖 #${disc.number} "${disc.title}" 含违禁词: [${discMatched.join(", ")}]`,
        )
        console.log(`   讨论帖无法通过 API 删除，请手动处理: ${disc.url}`)
      }

      let commentCursor: string | null = null
      while (true) {
        const commentsResult: CommentPage = await graphql<{
          node: { comments: CommentPage }
        }>(
          `
            query ($id: ID!, $cursor: String) {
              node(id: $id) {
                ... on Discussion {
                  comments(first: 100, after: $cursor) {
                    pageInfo {
                      hasNextPage
                      endCursor
                    }
                    nodes {
                      id
                      body
                      url
                      author {
                        login
                      }
                    }
                  }
                }
              }
            }
          `,
          { id: disc.id, cursor: commentCursor },
        ).then((d) => d.node.comments)
        const { nodes: comments, pageInfo: comPage } = commentsResult
        totalComments += comments.length

        for (const comment of comments) {
          const body = comment.body || ""
          const matched = containsBannedWord(body, patterns)
          if (matched.length > 0) {
            const author = comment.author?.login ?? "unknown"
            const preview = body.replace(/\s+/g, " ").slice(0, 80)
            console.log(
              `🗑️  ${dryRun ? "[DRY-RUN] " : ""}删除 @${author}: [${matched.join(", ")}] → ${preview}...`,
            )

            if (!dryRun) {
              try {
                await deleteComment(comment.id)
                console.log(`   ✅ 已删除: ${comment.url}`)
              } catch (err) {
                console.error(`   ❌ 删除失败: ${err instanceof Error ? err.message : err}`)
              }
            }

            deletions.push({
              discussionTitle: disc.title,
              discussionUrl: disc.url,
              commentUrl: comment.url,
              author,
              matchedWords: matched,
              bodyPreview: preview,
            })
          }
        }

        if (!comPage.hasNextPage) break
        commentCursor = comPage.endCursor
      }
    }

    if (!discPage.hasNextPage) break discussionLoop
    discussionCursor = discPage.endCursor
    console.log(`  📄 已翻页 ${discussionPage}...`)
  }

  console.log(
    `\n========================================\n` +
      `📊 审核完成\n` +
      `   扫描评论总数: ${totalComments}\n` +
      `   命中违禁词:   ${deletions.length}`,
  )

  if (dryRun && deletions.length > 0) {
    console.log(`\n   使用 --dry-run 仅预览，去掉 --dry-run 以执行删除。`)
  }

  if (deletions.length > 0) {
    const logPath = resolve(
      import.meta.dirname ?? process.cwd(),
      "..",
      `moderate-log-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
    )
    writeFileSync(logPath, JSON.stringify(deletions, null, 2), "utf-8")
    console.log(`📝 审计日志: ${logPath}`)
  }
}

main().catch((err) => {
  console.error("💥 脚本异常:", err)
  process.exit(1)
})
