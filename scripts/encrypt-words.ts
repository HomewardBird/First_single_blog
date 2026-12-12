import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { resolve } from "node:path"
import { randomBytes, createCipheriv } from "node:crypto"

// 用法：
//   npx tsx scripts/encrypt-words.ts --gen-key                  只生成密钥并打印，不加密
//   set BANNED_WORDS_KEY=<密钥> && npx tsx scripts/encrypt-words.ts   用该密钥加密词库
//
// 密钥必须来自环境变量。没有密钥时脚本会直接退出，不会写入 .enc 文件：
// 如果这里临时随机生成一个密钥去加密，.enc 就会被一个 Actions 不知道的密钥锁住，
// 之后所有审核任务都无法解密词库。

const INPUT = resolve(import.meta.dirname ?? process.cwd(), "..", "GFW补充词库.txt")
const OUTPUT = INPUT + ".enc"
const ALGO = "aes-256-gcm"
const IV_LEN = 12
const KEY_RE = /^[0-9a-fA-F]{64}$/

if (process.argv.includes("--gen-key")) {
  console.log(randomBytes(32).toString("hex"))
  process.exit(0)
}

const keyHex = process.env.BANNED_WORDS_KEY?.trim()

if (!keyHex) {
  console.error("❌ 未设置环境变量 BANNED_WORDS_KEY")
  console.error("   生成密钥: npx tsx scripts/encrypt-words.ts --gen-key")
  console.error("   把密钥存入 GitHub Secret (BANNED_WORDS_KEY)，再设置同名环境变量后重新运行")
  process.exit(1)
}

if (!KEY_RE.test(keyHex)) {
  console.error("❌ BANNED_WORDS_KEY 格式错误，应为 64 位 hex 字符串")
  process.exit(1)
}

if (!existsSync(INPUT)) {
  console.error(`❌ 文件不存在: ${INPUT}`)
  process.exit(1)
}

console.log("🔑 使用环境变量 BANNED_WORDS_KEY 中的密钥")

const key = Buffer.from(keyHex, "hex")
const iv = randomBytes(IV_LEN)
const cipher = createCipheriv(ALGO, key, iv)

const plaintext = readFileSync(INPUT)
const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()])
const tag = cipher.getAuthTag()
const output = Buffer.concat([iv, tag, encrypted])

writeFileSync(OUTPUT, output)

console.log(`✅ 加密完成: ${OUTPUT} (${(output.length / 1024).toFixed(1)} KB)`)
