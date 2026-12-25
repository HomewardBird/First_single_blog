import sharp from "sharp"

// 手机沿用原来的横幅构图，覆盖 430px 宽、3 倍像素密度的屏幕。
for (const theme of ["light", "dark"]) {
  const info = await sharp(`quartz/static/${theme}.webp`)
    .resize({ width: 1320, withoutEnlargement: true })
    .webp({ quality: 85, effort: 6 })
    .toFile(`quartz/static/hero-mobile-${theme}.webp`)

  console.log(`${theme}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KiB`)
}
