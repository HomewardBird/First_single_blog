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
        {/* Share the CSS breakpoint and theme choice with SPA home navigation. */}
        <script
          data-persist="true"
          dangerouslySetInnerHTML={{
            __html: `window.__hbHeroSrc = function () {
  var root = document.documentElement;
  var theme = root.getAttribute("saved-theme");
  if (!theme) {
    try { theme = localStorage.getItem("theme"); } catch (_) {}
  }
  var dark = theme ? theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches;
  var width = matchMedia("(max-width: 768px)").matches ? 1280 : 1920;
  return "/static/hero-" + (dark ? "dark" : "light") + "-" + width + ".webp?v=hero3";
};
${fileData.slug === "index" ? `(function () {
  var link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.fetchPriority = "high";
  link.href = window.__hbHeroSrc();
  document.head.appendChild(link);
})();` : ""}`,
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
        <link
          rel="preload"
          as="fetch"
          crossOrigin="anonymous"
          href={joinSegments(baseDir, "static/contentIndexSlim.json")}
        />
        {fileData.slug === "index" && (
          <link
            rel="preload"
            as="fetch"
            crossOrigin="anonymous"
            href={joinSegments(baseDir, "quotes.json")}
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
