/**
 * 首页 hero 图优化（已废弃）：
 *
 * 之前会从 hero-dark.webp / hero-light.webp / dark.webp / light.webp
 * 派生 1920/1280 等压缩版本，导致线上 hero 图发糊。
 *
 * 现在直接在 CSS 里引用 4 张原图（hero-dark/hero-light 3840 宽、
 * dark/light 2560 宽），不再生成派生文件，避免仓库冗余 + 保证绝对清晰。
 *
 * 此脚本保留为空壳，是为了让 `npm run site:build` 不报错；
 * 如果以后要重新派生压缩图，把 variants 数组恢复即可。
 */
export {}
