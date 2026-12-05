import { createHash } from "node:crypto"
import { readFileSync, statSync } from "node:fs"
import { join } from "node:path"

const versionCache = new Map<string, { mtimeMs: number; version: string }>()

// 构建时读取 quartz 静态文件的内容哈希，作为 ?v= 参数自动破坏缓存：
// 更换背景图后 URL 自动变化，用户无需强刷即可看到新图。
function assetUrl(basePath: string, relPath: string): string {
  const filePath = join(process.cwd(), "quartz", relPath)
  try {
    const mtimeMs = statSync(filePath).mtimeMs
    const cached = versionCache.get(filePath)
    if (cached && cached.mtimeMs === mtimeMs) {
      return `${basePath}/${relPath}?v=${cached.version}`
    }
    const version = createHash("sha1").update(readFileSync(filePath)).digest("hex").slice(0, 8)
    versionCache.set(filePath, { mtimeMs, version })
    return `${basePath}/${relPath}?v=${version}`
  } catch {
    return `${basePath}/${relPath}`
  }
}

export function CustomElements({ basePath }: { basePath: string }) {
  return (
    <>
      <div id="page-loader" role="status" aria-live="polite">
        <div class="loader-glass">
          <div class="loader-orb"></div>
          <div class="loader-ring"></div>
        </div>
        <div class="loader-text">羽栖</div>
      </div>
      <div id="bg-image-light" class="bg-layer">
        <img
          class="bg-thumb"
          src={assetUrl(basePath, "static/blur/light_bg.webp")}
          alt=""
          loading="eager"
        />
        <img
          class="bg-full"
          src={assetUrl(basePath, "static/light_bg.webp")}
          alt=""
          loading="lazy"
          fetchPriority="high"
        />
      </div>
      <div id="bg-image-dark" class="bg-layer">
        <img
          class="bg-thumb"
          src={assetUrl(basePath, "static/blur/dark_bg.webp")}
          alt=""
          loading="eager"
        />
        <img
          class="bg-full"
          src={assetUrl(basePath, "static/dark_bg.webp")}
          alt=""
          loading="lazy"
          fetchPriority="high"
        />
      </div>
      <div id="bg-image-light-pc" class="bg-layer">
        <img
          class="bg-thumb"
          src={assetUrl(basePath, "static/blur/light.webp")}
          alt=""
          loading="eager"
        />
        <img
          class="bg-full"
          src={assetUrl(basePath, "static/light.webp")}
          alt=""
          loading="lazy"
          fetchPriority="high"
        />
      </div>
      <div id="bg-image-dark-pc" class="bg-layer">
        <img
          class="bg-thumb"
          src={assetUrl(basePath, "static/blur/dark.webp")}
          alt=""
          loading="eager"
        />
        <img
          class="bg-full"
          src={assetUrl(basePath, "static/dark.webp")}
          alt=""
          loading="lazy"
          fetchPriority="high"
        />
      </div>
      <div id="bg-overlay"></div>
      <div id="top-bar">
        <div class="top-bar-inner">
          <button
            id="nav-toggle-btn"
            class="tb-action-btn"
            aria-label="导航"
            aria-controls="quartz-body"
            aria-expanded="false"
            title="导航"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            >
              <line x1="3" y1="6" x2="15" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="15" y2="18" />
            </svg>
          </button>
          <button id="tb-search-btn" class="tb-action-btn" aria-label="搜索" title="搜索">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>
          <span class="top-bar-title">羽栖</span>
          <nav class="top-nav" aria-label="主导航">
            <a href="/" data-nav="home">首页</a>
            <a href="/计算机入门指南" data-nav="cs">计算机专栏</a>
            <a href="/随笔" data-nav="essay">随笔</a>
            <a href="/杂谈" data-nav="misc">杂谈</a>
            <a href="/留言" data-nav="guest">留言</a>
            <a href="/关于" data-nav="about">关于</a>
          </nav>
          <div class="top-bar-right">
            <button id="tb-theme-btn" class="tb-action-btn" aria-label="切换主题" title="切换主题">
              <svg
                class="icon-dark"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              >
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
              <svg
                class="icon-light"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              >
                <circle cx="12" cy="12" r="5" />
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
              </svg>
            </button>
            <button
              id="hamburger-btn"
              class="hamburger-btn"
              aria-label="设置"
              title="外观与设置"
              aria-expanded="false"
              aria-controls="hamburger-menu"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              >
                <line x1="4" y1="21" x2="4" y2="14" />
                <line x1="4" y1="10" x2="4" y2="3" />
                <line x1="12" y1="21" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12" y2="3" />
                <line x1="20" y1="21" x2="20" y2="16" />
                <line x1="20" y1="12" x2="20" y2="3" />
                <line x1="1" y1="14" x2="7" y2="14" />
                <line x1="9" y1="8" x2="15" y2="8" />
                <line x1="17" y1="16" x2="23" y2="16" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
