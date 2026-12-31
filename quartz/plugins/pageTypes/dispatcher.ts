import headingSlugs from "../../heading-slugs.json"
import { openPageCache, type PageCache } from "./pageCache"
import { QuartzEmitterPlugin, QuartzPageTypePluginInstance, TreeTransform } from "../types"
import { QuartzComponent, QuartzComponentProps } from "../../components/types"
import { pageResources, renderPage } from "../../components/renderPage"
import { FullPageLayout } from "../../cfg"
import { FilePath, FullSlug, pathToRoot } from "../../util/path"
import { ProcessedContent, defaultProcessedContent } from "../vfile"
import { write } from "../emitters/helpers"
import { BuildCtx, trieFromAllFiles } from "../../util/ctx"
import { StaticResources } from "../../util/resources"
import { render } from "preact-render-to-string"
import { fromHtml } from "hast-util-from-html"
import { Root as HtmlRoot } from "hast"

function getPageTypes(ctx: BuildCtx): QuartzPageTypePluginInstance[] {
  return (ctx.cfg.plugins.pageTypes ?? []) as unknown as QuartzPageTypePluginInstance[]
}

function resolveLayout(
  pageType: QuartzPageTypePluginInstance,
  sharedDefaults: Partial<FullPageLayout>,
  byPageType: Record<string, Partial<FullPageLayout>>,
): FullPageLayout {
  const overrides = byPageType[pageType.layout] ?? {}
  // Frame priority: config override > page type declaration > default
  const frame = overrides.frame ?? pageType.frame ?? "default"
  return {
    head: overrides.head ?? sharedDefaults.head!,
    header: overrides.header ?? sharedDefaults.header ?? [],
    beforeBody: overrides.beforeBody ?? sharedDefaults.beforeBody ?? [],
    pageBody: pageType.body(undefined),
    afterBody: overrides.afterBody ?? sharedDefaults.afterBody ?? [],
    left: overrides.left ?? sharedDefaults.left ?? [],
    right: overrides.right ?? sharedDefaults.right ?? [],
    footer: overrides.footer ?? sharedDefaults.footer!,
    frame,
  }
}

function collectComponents(
  pageTypes: QuartzPageTypePluginInstance[],
  sharedDefaults: Partial<FullPageLayout>,
  byPageType: Record<string, Partial<FullPageLayout>>,
): QuartzComponent[] {
  const seen = new Set<QuartzComponent>()
  for (const pt of pageTypes) {
    const layout = resolveLayout(pt, sharedDefaults, byPageType)
    const all = [
      layout.head,
      ...layout.header,
      ...layout.beforeBody,
      layout.pageBody,
      ...layout.afterBody,
      ...layout.left,
      ...layout.right,
      layout.footer,
    ]
    for (const c of all) {
      if (c) seen.add(c)
    }
  }
  return [...seen]
}

interface DispatcherOptions {
  defaults: Partial<FullPageLayout>
  byPageType: Record<string, Partial<FullPageLayout>>
}

// 中文 slug 仍是目录、搜索和反向链接的主键。英文路径只负责公开访问。
type PageData = ProcessedContent[1]["data"]
declare module "vfile" {
  interface DataMap {
    publicSlug?: FullSlug
  }
}

// 在取出渲染缓存之后改写，目标文章改网址时，引用它的旧页面也会同步更新。
const publicLinks = new WeakMap<PageData[], Map<string, FullSlug>>()
function linkPages(html: string, files: PageData[], slug: FullSlug, target?: FullSlug) {
  const links = publicLinks.get(files)
  if (!links?.size) return html
  const prefix = pathToRoot(slug)
  return html.replace(/ (href|src)="([^"]+)"/g, (attr, key, url: string) => {
    if (!url.startsWith("/") && !url.startsWith(prefix + "/")) return attr
    const path = url.startsWith("/") ? url.slice(1) : url.slice(prefix.length + 1)
    const [name] = path.split(/[?#]/, 1)
    const english = key === "href" && links.get(name)
    if (english) return ' href="/' + english + path.slice(name.length) + '"'
    if (!target || url.startsWith("/")) return attr
    return ' ' + key + '="' + pathToRoot(target) + "/" + path + '"'
  })
}

// 同步标题、目录和复制链接。旧中文锚点留在原位，兼容历史分享。
function linkHeadings(html: string) {
  const used = new Set(Array.from(html.matchAll(/ id="([^"]+)"/g), (m) => m[1]))
  const aliases = new Map<string, string>()
  const names: Record<string, string> = headingSlugs
  html = html.replace(/<h2 id="([^"]+)"([^>]*)>/g, (tag, id: string, attrs) => {
    const base = names[id] ?? names[id.replace(/-\d+$/, "")]
    if (typeof base !== "string" || !/^[a-z][a-z0-9-]*$/.test(base)) return tag
    let name = base
    for (let i = 2; used.has(name); i++) name = base + "-" + i
    used.add(name)
    aliases.set(id, name)
    return '<h2 id="' + name + '"' + attrs + '><span id="' + id + '" aria-hidden="true"></span>'
  })
  return html.replace(/ (href="#|data-for=")([^"]+)"/g, (attr, prefix, id) => {
    const name = aliases.get(id)
    return name ? " " + prefix + name + '"' : attr
  })
}

function assignPublicPaths(files: PageData[]) {
  const links = new Map<string, FullSlug>()
  publicLinks.set(files, links)
  const occupied = new Set(files.map((file) => file.slug?.toLowerCase()))
  for (const file of files) {
    delete file.publicSlug
    const slug = file.slug
    if (!slug || slug.endsWith("/index")) continue
    const prefix = slug.startsWith("文章/") ? "posts" : slug.startsWith("计算机入门指南/") ? "guide" : ""
    if (!prefix) continue
    const englishTitle = file.frontmatter?.englishTitle
    const name = file.frontmatter?.englishSlug ?? (typeof englishTitle === "string"
      ? englishTitle.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      : undefined)
    if (name === undefined) continue
    if (typeof name !== "string" || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name) || name === "index")
      throw new Error(`无效的 englishSlug：${slug}，请用小写英文单词和连字符`)
    const path = `${prefix}/${name}` as FullSlug
    if (occupied.has(path) || occupied.has(path + "/index"))
      throw new Error(`英文网址冲突：${path}（${slug}）`)
    occupied.add(path)
    links.set(slug, path)
    file.publicSlug = path
  }
}

async function emitPage(
  ctx: BuildCtx,
  slug: FullSlug,
  tree: ProcessedContent[0],
  fileData: ProcessedContent[1]["data"],
  allFiles: ProcessedContent[1]["data"][],
  layout: FullPageLayout,
  resources: StaticResources,
  treeTransforms?: TreeTransform[],
  cache?: PageCache,
) {
  const cfg = ctx.cfg.configuration
  // For the 404 page, use an absolute base path so assets resolve correctly
  // when the hosting provider serves 404.html from any URL depth.
  // During local dev (--serve), the dev server strips baseDir itself and
  // serves files from root, so the 404 page must use "/" to avoid requesting
  // assets under a path prefix that the dev server doesn't serve.
  const baseDir =
    slug === "404"
      ? ((ctx.argv.serve
          ? "/"
          : new URL(`https://${cfg.baseUrl ?? "example.com"}`).pathname) as FullSlug)
      : pathToRoot(slug)
  const externalResources = pageResources(baseDir, resources, ctx)
  const componentData: QuartzComponentProps = {
    ctx,
    fileData,
    externalResources,
    cfg,
    children: [],
    tree,
    allFiles,
  }

  const raw = renderPage(cfg, slug, componentData, layout, externalResources, treeTransforms, cache)
  const html = linkPages(fileData.publicSlug ? linkHeadings(raw) : raw, allFiles, slug, fileData.publicSlug)
  if (!fileData.publicSlug) return write({ ctx, content: html, slug, ext: ".html" })

  const target = "/" + fileData.publicSlug
  await write({ ctx, content: html, slug: fileData.publicSlug, ext: ".html" })
  const redirect = `<!doctype html><meta charset="utf-8"><link rel="canonical" href="${target}"><script>location.replace("${target}"+location.search+location.hash)</script><meta http-equiv="refresh" content="0;url=${target}"><a href="${target}">阅读原文</a>`
  return write({ ctx, content: redirect, slug, ext: ".html" })
}

/**
 * Render each virtual page's Body component to HTML and parse it to a hast tree,
 * populating both the ProcessedContent tree and vfile.data.htmlAst so that
 * transclusion (e.g. ![[file.canvas]]) can inline the virtual page's content.
 */
function populateVirtualPageHtmlAst(
  virtualEntries: Array<{
    tree: ProcessedContent[0]
    vfile: ProcessedContent[1]
    layout: FullPageLayout
    vpSlug: FullSlug
  }>,
  ctx: BuildCtx,
  allFiles: ProcessedContent[1]["data"][],
  resources: StaticResources,
) {
  const cfg = ctx.cfg.configuration
  for (const ve of virtualEntries) {
    const BodyComponent = ve.layout.pageBody
    const externalResources = pageResources(pathToRoot(ve.vpSlug), resources, ctx)
    const componentData: QuartzComponentProps = {
      ctx,
      fileData: ve.vfile.data,
      externalResources,
      cfg,
      children: [],
      tree: ve.tree,
      allFiles,
    }
    try {
      const htmlString = render(BodyComponent(componentData))
      const htmlAst = fromHtml(htmlString, { fragment: true }) as HtmlRoot
      ve.vfile.data.htmlAst = htmlAst
    } catch {
      // Body rendering failed — leave htmlAst empty so transclusion falls
      // back to the default title-only display.
    }
  }
}

export const PageTypeDispatcher: QuartzEmitterPlugin<Partial<DispatcherOptions>> = (userOpts) => {
  const defaults = userOpts?.defaults ?? {}
  const byPageType = userOpts?.byPageType ?? {}

  return {
    name: "PageTypeDispatcher",
    getQuartzComponents(ctx) {
      const pageTypes = getPageTypes(ctx)
      return collectComponents(pageTypes, defaults, byPageType)
    },
    async *emit(ctx, content, resources) {
      const pageTypes = [...getPageTypes(ctx)].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
      const cfg = ctx.cfg.configuration
      const allFiles = content.map((c) => c[1].data)

      // Collect tree transforms from all page type plugins
      const treeTransforms: TreeTransform[] = pageTypes.flatMap(
        (pt) => pt.treeTransforms?.(ctx) ?? [],
      )

      // Ensure trie is available for components that need folder hierarchy (e.g. FolderContent)
      ctx.trie ??= trieFromAllFiles(allFiles)

      // Phase 1: Generate all virtual pages first so their data is available in allFiles
      // for transclude resolution in renderPage (e.g. ![[file.canvas]], ![[file.base]])
      const virtualEntries: Array<{
        tree: ProcessedContent[0]
        vfile: ProcessedContent[1]
        layout: FullPageLayout
        vpSlug: FullSlug
      }> = []
      for (const pt of pageTypes) {
        if (!pt.generate) continue
        const virtualPages = pt.generate({ content, cfg, ctx })
        const layout = resolveLayout(pt, defaults, byPageType)
        for (const vp of virtualPages) {
          const vpSlug = vp.slug as FullSlug
          const vpRelativePath = (vpSlug + ".md") as FilePath
          const [tree, vfile] = defaultProcessedContent({
            slug: vpSlug,
            relativePath: vpRelativePath,
            frontmatter: { title: vp.title, tags: [] },
            ...vp.data,
          })
          if (vpSlug !== "404") {
            ctx.virtualPages.push([tree, vfile])
          }
          virtualEntries.push({ tree, vfile, layout, vpSlug })
        }
      }

      // Merge virtual page data into allFiles before populating htmlAst so that
      // Body components rendered during populateVirtualPageHtmlAst can resolve
      // cross-virtual-page embeds (e.g. a .base file embedded in a .canvas file).
      // The vfile.data objects are shared by reference, so htmlAst set on earlier
      // entries becomes visible to later entries in the same pass.
      const allFilesWithVirtual = [...allFiles, ...virtualEntries.map((ve) => ve.vfile.data)]

      // Render Body components to populate htmlAst for transclusion
      assignPublicPaths(allFilesWithVirtual)
      populateVirtualPageHtmlAst(virtualEntries, ctx, allFilesWithVirtual, resources)

      const cache = await openPageCache(ctx, allFilesWithVirtual)
      // Phase 2: Emit regular pages (with virtual page data available for transclusion)
      for (const [tree, file] of content) {
        const slug = file.data.slug!
        const fileData = file.data
        for (const pt of pageTypes) {
          if (pt.match({ slug, fileData, cfg })) {
            const layout = resolveLayout(pt, defaults, byPageType)
            yield emitPage(
              ctx,
              slug,
              tree,
              fileData,
              allFilesWithVirtual,
              layout,
              resources,
              treeTransforms,
              pt.name === "ContentPage" ? cache : undefined,
            )
            break
          }
        }
      }

      await cache?.save()

      // Phase 3: Emit virtual pages
      for (const ve of virtualEntries) {
        yield emitPage(
          ctx,
          ve.vpSlug,
          ve.tree,
          ve.vfile.data,
          allFilesWithVirtual,
          ve.layout,
          resources,
          treeTransforms,
        )
      }
    },
    async *partialEmit(ctx, content, resources, changeEvents) {
      const pageTypes = [...getPageTypes(ctx)].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
      const cfg = ctx.cfg.configuration
      const allFiles = content.map((c) => c[1].data)

      // Collect tree transforms from all page type plugins
      const treeTransforms: TreeTransform[] = pageTypes.flatMap(
        (pt) => pt.treeTransforms?.(ctx) ?? [],
      )

      // Rebuild trie on partial emit to reflect file changes
      ctx.trie = trieFromAllFiles(allFiles)

      const changedSlugs = new Set<string>()
      for (const changeEvent of changeEvents) {
        if (!changeEvent.file) continue
        if (changeEvent.type === "add" || changeEvent.type === "change") {
          changedSlugs.add(changeEvent.file.data.slug!)
        }
      }

      // Phase 1: Generate all virtual pages first so their data is available in allFiles
      const virtualEntries: Array<{
        tree: ProcessedContent[0]
        vfile: ProcessedContent[1]
        layout: FullPageLayout
        vpSlug: FullSlug
      }> = []
      for (const pt of pageTypes) {
        if (!pt.generate) continue
        const virtualPages = pt.generate({ content, cfg, ctx })
        const layout = resolveLayout(pt, defaults, byPageType)
        for (const vp of virtualPages) {
          const vpSlug = vp.slug as FullSlug
          const vpRelativePath = (vpSlug + ".md") as FilePath
          const [tree, vfile] = defaultProcessedContent({
            slug: vpSlug,
            relativePath: vpRelativePath,
            frontmatter: { title: vp.title, tags: [] },
            ...vp.data,
          })
          if (vpSlug !== "404") {
            ctx.virtualPages.push([tree, vfile])
          }
          virtualEntries.push({ tree, vfile, layout, vpSlug })
        }
      }

      const allFilesWithVirtual = [...allFiles, ...virtualEntries.map((ve) => ve.vfile.data)]

      // Render Body components to populate htmlAst for transclusion
      assignPublicPaths(allFilesWithVirtual)
      populateVirtualPageHtmlAst(virtualEntries, ctx, allFilesWithVirtual, resources)

      // Phase 2: Emit changed regular pages
      for (const [tree, file] of content) {
        const slug = file.data.slug!
        if (!changedSlugs.has(slug)) continue

        const fileData = file.data
        for (const pt of pageTypes) {
          if (pt.match({ slug, fileData, cfg })) {
            const layout = resolveLayout(pt, defaults, byPageType)
            yield emitPage(
              ctx,
              slug,
              tree,
              fileData,
              allFilesWithVirtual,
              layout,
              resources,
              treeTransforms,
            )
            break
          }
        }
      }

      // Phase 3: Emit virtual pages
      for (const ve of virtualEntries) {
        yield emitPage(
          ctx,
          ve.vpSlug,
          ve.tree,
          ve.vfile.data,
          allFilesWithVirtual,
          ve.layout,
          resources,
          treeTransforms,
        )
      }
    },
  }
}
