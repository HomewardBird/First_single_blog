import { i18n } from "../i18n"
import { FullSlug, getFileExtension, joinSegments, pathToRoot } from "../util/path"
import {
  CSSResourceToStyleElement,
  JSResourceToScriptElement,
  localizeResource,
} from "../util/resources"
import { googleFontHref, googleFontSubsetHref } from "../util/theme"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { unescapeHTML } from "../util/escape"
import { CustomOgImagesEmitterName } from "../../.quartz/plugins"
import { assetUrl } from "./CustomElements"
export default (() => {
  const Head: QuartzComponent = ({
    cfg,
    fileData,
    externalResources,
    ctx,
  }: QuartzComponentProps) => {
    const titleSuffix = cfg.pageTitleSuffix ?? ""
    const title =
      (fileData.frontmatter?.title ?? i18n(cfg.locale).propertyDefaults.title) + titleSuffix
    const description =
      fileData.frontmatter?.socialDescription ??
      fileData.frontmatter?.description ??
      unescapeHTML(fileData.description?.trim() ?? i18n(cfg.locale).propertyDefaults.description)

    const { css, js, additionalHead } = externalResources

    const url = new URL(`https://${cfg.baseUrl ?? "example.com"}`)
    const path = url.pathname as FullSlug
    const baseDir = fileData.slug === "404" ? path : pathToRoot(fileData.slug!)
    const iconPath = joinSegments(baseDir, "static/icon.png")
    const appleIconPath = joinSegments(baseDir, "static/pwa-icon-192-v19.png")

    // Url of current page
    const socialUrl =
      fileData.slug === "404" ? url.toString() : joinSegments(url.toString(), fileData.slug!)

    const usesCustomOgImage = ctx.cfg.plugins.emitters.some(
      (e) => e.name === CustomOgImagesEmitterName,
    )
    const ogImageDefaultPath = `https://${cfg.baseUrl}/static/og-image.png`

    // 背景图在 <head> 就预加载当前主题 + 屏幕尺寸对应的一张全图，
    // 避免等 custom.js 跑完才把 lazy 图提权，导致首屏背景晚约 1s 才清晰。
    // 只预加载一张，绝不加载被 CSS 隐藏的其他三张。
    const basePath =
      ctx.argv.serve || !cfg.baseUrl
        ? ""
        : new URL(`https://${cfg.baseUrl}`).pathname.replace(/\/$/, "")
    const bgUrls = {
      light: assetUrl(basePath, "static/light.webp"),
      dark: assetUrl(basePath, "static/dark.webp"),
      lightMobile: assetUrl(basePath, "static/light_bg.webp"),
      darkMobile: assetUrl(basePath, "static/dark_bg.webp"),
    }

    return (
      <head>
        <title>{title}</title>
        <meta charSet="utf-8" />
        {cfg.theme.cdnCaching && cfg.theme.fontOrigin === "googleFonts" && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" />
            <link rel="stylesheet" href={googleFontHref(cfg.theme)} />
            {cfg.theme.typography.title && (
              <link rel="stylesheet" href={googleFontSubsetHref(cfg.theme, cfg.pageTitle)} />
            )}
          </>
        )}
        <link rel="dns-prefetch" href="//giscus.app" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />

        <meta name="og:site_name" content={cfg.pageTitle}></meta>
        <meta property="og:title" content={title} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta property="og:description" content={description} />
        <meta property="og:image:alt" content={description} />

        {!usesCustomOgImage && (
          <>
            <meta property="og:image" content={ogImageDefaultPath} />
            <meta property="og:image:url" content={ogImageDefaultPath} />
            <meta name="twitter:image" content={ogImageDefaultPath} />
            <meta
              property="og:image:type"
              content={`image/${getFileExtension(ogImageDefaultPath) ?? "png"}`}
            />
          </>
        )}

        {cfg.baseUrl && (
          <>
            <meta property="twitter:domain" content={cfg.baseUrl}></meta>
            <meta property="og:url" content={socialUrl}></meta>
            <meta property="twitter:url" content={socialUrl}></meta>
          </>
        )}

        <link rel="icon" href={iconPath} />
        <link rel="apple-touch-icon" href={appleIconPath} />
  <link rel="manifest" href={joinSegments(baseDir, "static/site.webmanifest")} />
  <meta name="theme-color" content="#faf8f8" />
        <meta name="description" content={description} />
        <meta name="generator" content="Quartz" />

        {css.map((resource) =>
          CSSResourceToStyleElement(
            { ...resource, content: localizeResource(resource.content) },
            true,
          ),
        )}
        {js
          .filter((resource) => resource.loadTime === "beforeDOMReady")
          .map((res) =>
            res.contentType === "external"
              ? JSResourceToScriptElement({ ...res, src: localizeResource(res.src) }, true)
              : JSResourceToScriptElement(res, true),
          )}
        {fileData.slug === "index" ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{var d=document.documentElement.getAttribute('saved-theme')==='dark';var m=window.matchMedia('(max-width:768px)').matches;var l=document.createElement('link');l.rel='preload';l.as='image';l.setAttribute('fetchpriority','high');l.href=m?('/static/'+(d?'dark':'light')+'.webp?v=hero1'):('/static/'+(d?'hero-dark':'hero-light')+'.webp?v=hero2');document.head.appendChild(l);}catch(e){}})();`,
            }}
          />
        ) : (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{var u=${JSON.stringify(bgUrls)};var d=document.documentElement.getAttribute('saved-theme')==='dark';var m=window.matchMedia('(max-width:768px)').matches;var l=document.createElement('link');l.rel='preload';l.as='image';l.setAttribute('fetchpriority','high');l.href=m?(d?u.darkMobile:u.lightMobile):(d?u.dark:u.light);document.head.appendChild(l);}catch(e){}})();`,
            }}
          />
        )}
        {additionalHead.map((resource) => {
          if (typeof resource === "function") {
            return resource(fileData)
          } else {
            return resource
          }
        })}
      </head>
    )
  }

  return Head
}) satisfies QuartzComponentConstructor
