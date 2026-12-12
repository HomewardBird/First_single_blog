import test from "node:test"
import assert from "node:assert"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { buildBlockNotice, buildRemovalNotice, MODERATION_MARKER } from "./notice"

const moderatorSource = readFileSync(
  fileURLToPath(new URL("../moderate-single.ts", import.meta.url)),
  "utf8",
)

test("moderate-single.ts 不再把命中的词写进公开回复或运行日志", () => {
  // 回复文本只能来自 notice.ts；脚本里不再出现这两处旧的泄露写法。
  assert.ok(!moderatorSource.includes("matched.join("))
  assert.ok(!moderatorSource.includes("body.slice(0, 100)"))
})

test("buildRemovalNotice 不列出命中的词", () => {
  // 旧版本的回复里有一行“命中的违禁词: …”，把词表泄露给了所有人。
  const notice = buildRemovalNotice("alice", 1)
  assert.ok(!notice.includes("命中的违禁词"))
})

test("buildRemovalNotice 包含机器人识别标记", () => {
  const notice = buildRemovalNotice("alice", 2)
  assert.ok(notice.includes(MODERATION_MARKER))
})

test("buildRemovalNotice 点名评论者并保留用于识别警告的关键词", () => {
  const notice = buildRemovalNotice("alice", 1)
  assert.ok(notice.includes("@alice"))
  // moderate-single.ts 靠“违禁词”三个字识别机器人自己的警告回复。
  assert.ok(notice.includes("违禁词"))
})

test("buildRemovalNotice 第一次违规不显示警告次数，之后显示", () => {
  assert.ok(!buildRemovalNotice("alice", 1).includes("次警告"))
  assert.ok(buildRemovalNotice("alice", 2).includes("第 2 次警告"))
})

test("buildRemovalNotice 对异常的次数做下限保护", () => {
  assert.ok(!buildRemovalNotice("alice", 0).includes("次警告"))
  assert.ok(!buildRemovalNotice("alice", Number.NaN).includes("次警告"))
})

test("buildBlockNotice 只包含用户名与固定文案", () => {
  const notice = buildBlockNotice("bob")
  assert.ok(notice.includes("@bob"))
  assert.ok(notice.includes("永久封禁"))
})
