// 默认预览，显式传入 --write 才写入。只补 description，不改标题或正文。
import { readFileSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { parse } from "yaml"

const descriptions = {
  "content/个人博客.md": "站内导航都在这：计算机入门指南、随笔与杂谈，挑个感兴趣的慢慢看。",
  "content/文章/安巢鸟二三事.md": "「安巢鸟」这网名哪来的？关于起名这件小事的一段碎碎念。",
  "content/文章/index.md": "随笔与杂谈，记录生活片段与日常思考。",
  "content/计算机入门指南/index.md":
    "从零开始的计算机入门教程：硬件、系统、软件、使用习惯，写给想用明白电脑的新手。",
  "content/计算机入门指南/01 基础入门/01 硬件相关知识.md":
    "从主板到电源，大白话讲清电脑各部件是干嘛的、怎么挑好坏，防止被奸商当肥羊宰。",
  "content/计算机入门指南/01 基础入门/02 你该知道的电脑认知.md":
    "商家为什么爱“骗人”？搞懂这些电脑认知，后面学什么都顺理成章。",
  "content/计算机入门指南/01 基础入门/03 哇，新电脑.md":
    "新电脑到手怎么开荒？激活、设置、避坑指南，一步步带你把新机玩明白。",
  "content/计算机入门指南/01 基础入门/04 从懂电脑到救电脑.md":
    "电脑卡慢自救手册：系统维护、良好习惯，让几千块的电脑发挥它该有的价值。",
  "content/计算机入门指南/01 基础入门/05 软件推荐.md":
    "GitHub 是什么？解压、下载、装机必备软件推荐，实用为主，新手友好。",
  "content/计算机入门指南/01 基础入门/06 结束感言.md":
    "基础篇完结：学完这几章，你已经掌握了大部分电脑知识和操作，够用了。",
  "content/计算机入门指南/01 基础入门/index.md":
    "电脑基础入门：组成、系统、常用软件与使用习惯，为用好电脑打下基础。",
  "content/计算机入门指南/02 知识分享/index.md":
    "电脑之外的电子产品使用心得：碰到问题怎么解决，欢迎一起讨论。",
}

export function withDescription(source, description) {
  const bom = source.startsWith("\uFEFF") ? "\uFEFF" : ""
  const text = source.slice(bom.length)
  const nl = text.match(/\r?\n/)?.[0] ?? "\n"
  const field = "description: " + JSON.stringify(description) + nl
  const start = /^---[ \t]*(?:\r?\n|$)/.exec(text)
  if (!start) return bom + "---" + nl + field + "---" + nl + nl + text

  const rest = text.slice(start[0].length)
  const end = /^---[ \t]*\r?$/m.exec(rest)
  if (!end) throw new Error("frontmatter 未闭合")
  const yaml = rest.slice(0, end.index)
  const data = parse(yaml)
  if (data && Object.hasOwn(data, "description")) return source
  // 校验插入结果，遇到不支持的 YAML 结构时停止，不重排已有字段和注释。
  if (parse(yaml + field)?.description !== description) throw new Error("无法添加 description")
  return bom + start[0] + yaml + field + rest.slice(end.index)
}

export function updateDescriptions(entries, write = false) {
  const pending = []
  for (const [file, description] of Object.entries(entries)) {
    const source = readFileSync(file, "utf8")
    try {
      const next = withDescription(source, description)
      if (next !== source) pending.push({ file, next })
    } catch (error) {
      throw new Error(file + "：" + error.message, { cause: error })
    }
  }
  for (const { file, next } of pending) {
    if (write) writeFileSync(file, next)
    console.log(write ? "已补充" : "待补充", file)
  }
  return pending.length
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  if (args.length && (args.length !== 1 || args[0] !== "--write"))
    throw new Error("用法：node scripts/add-descriptions.mjs [--write]")
  const write = args.includes("--write")
  const count = updateDescriptions(descriptions, write)
  console.log(write ? "已写入" : "仅预览，未写入", count, "/", Object.keys(descriptions).length)
}
