import { assetUrl } from "./CustomElements"
import bannerPreloads from "../styles/banner-preloads.json"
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

    // Pages turns plain preload links into HTTP Link headers for Early Hints.
    // Resolve from the site root so extensionless nested URLs use the same assets.
    const assets = ctx?.hashedResourceNames
    const mobileQuery = "(max-width: 768px)"
    // 普通屏与高分屏平板/笔记本（≤1600 CSS 像素、≤2.5 倍屏）复用同构图的 2560 图，超宽屏或更高分辨率保留 3840 原图。
    const standardQuery =
      "(max-width: 1920px) and (max-resolution: 1.25dppx), (max-width: 2560px) and (max-resolution: 1dppx), (max-width: 1600px) and (max-resolution: 2.5dppx)"
    const hero = {
      standard: {
        light: assetUrl("", "static/light.webp"),
        dark: assetUrl("", "static/dark.webp"),
      },
      desktop: {
        light: assetUrl("", "static/hero-light.webp"),
        dark: assetUrl("", "static/hero-dark.webp"),
      },
      mobile: {
        light: assetUrl("", "static/hero-mobile-light.webp"),
        dark: assetUrl("", "static/hero-mobile-dark.webp"),
      },
    }
    const heroVars = ({ light, dark }: typeof hero.desktop) =>
      `:root{--hero-light:url("${light}");--hero-dark:url("${dark}")}`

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

        {assets && (
          <>
            <link rel="preload" as="style" href={joinSegments(path, assets["index.css"])} />
            <link rel="preload" as="script" href={joinSegments(path, assets["prescript.js"])} />
          </>
        )}
        {/* CSS、首次加载与 SPA 返回首页共用地址和断点。 */}
        <style
          data-persist="true"
          dangerouslySetInnerHTML={{
            __html: `${heroVars(hero.desktop)}@media ${standardQuery}{${heroVars(hero.standard)}}@media ${mobileQuery}{${heroVars(hero.mobile)}}`,
          }}
        />
        <script
          data-persist="true"
          dangerouslySetInnerHTML={{
            __html: `window.__hbHeroSrc = function (opposite) {
  var root = document.documentElement;
  var theme = root.getAttribute("saved-theme");
  if (!theme) {
    try { theme = localStorage.getItem("theme"); } catch (_) {}
  }
  var dark = theme ? theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches;
  if (opposite) dark = !dark;
  var images = ${JSON.stringify(hero)};
  var size = matchMedia("${mobileQuery}").matches ? "mobile"
    : matchMedia("${standardQuery}").matches ? "standard" : "desktop";
  return images[size][dark ? "dark" : "light"];
};
${
  fileData.slug === "index"
    ? `(function () {
  var link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.fetchPriority = "high";
  link.href = window.__hbHeroSrc();
  document.head.appendChild(link);
})();`
    : ""
}`,
          }}
        />
        {fileData.slug === "index" &&
          bannerPreloads.map((file) => (
            <link
              key={file}
              rel="preload"
              as="font"
              type="font/woff2"
              crossOrigin="anonymous"
              href={`/static/fonts/${file}`}
            />
          ))}
        {/* WebKit 和 Firefox 对 fetch 型 preload 会重复下载。首页直接发起一次请求并交给引言模块。 */}
        {fileData.slug === "index" && (
          <script
            data-persist="true"
            dangerouslySetInnerHTML={{
              __html: `window.__hbQuoteRequest = fetch(${JSON.stringify(joinSegments(baseDir, "quotes.json"))}, { signal: AbortSignal.timeout?.(5000) }).catch(() => null)`,
            }}
          />
        )}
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
