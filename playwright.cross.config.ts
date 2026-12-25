import { defineConfig } from "@playwright/test"
import base from "./playwright.config"

// 复用本机只读测试服务。历史截图和 Chrome 专用转场检查由 visual:test 负责。
export default defineConfig({
  ...base,
  use: { ...base.use, channel: undefined },
  testIgnore: ["**/visual.spec.ts", "**/interactions.spec.ts", "**/transitions.spec.ts"],
  projects: [
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
})
