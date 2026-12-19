# 字体子集化：content/fonts 下的 TTF -> woff2
#
# 字符集 = content/ 全部 Markdown 实际用到的字符
#        + GB2312 一级字库（3755 个常用汉字，按拼音序的那段）
#        + ASCII / 全角 ASCII / 常用中文标点 / 拉丁扩展 / 常见符号
# 以后新文章用到的字若超出范围，重新跑一次本脚本即可自动纳入。
#
# 用法：py scripts/subset-fonts.py
# 依赖：pip install fonttools brotli
#
# 跑完会把新文件的实际字节数打印出来，需同步更新到
# quartz/static-src/custom/index.js 的 fontOptions.bytes（进度条分母用）。

import os
import sys
import unicodedata

from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "content")
FONTS_DIR = os.path.join(CONTENT, "fonts")

FONTS = [
    "LXGWWenKai-Regular.ttf",
    "Noto-Sans-SC-Variable.ttf",
]


def content_chars():
    chars = set()
    for dirpath, dirnames, filenames in os.walk(CONTENT):
        # 跳过 Obsidian 配置与隐藏目录
        dirnames[:] = [d for d in dirnames if not d.startswith(".")]
        for name in filenames:
            if not name.lower().endswith((".md", ".mdx", ".canvas")):
                continue
            path = os.path.join(dirpath, name)
            try:
                with open(path, "r", encoding="utf-8", errors="ignore") as f:
                    chars.update(f.read())
            except OSError:
                pass
    return chars


def gb2312_level1():
    # GB2312 编码 0xB0A1-0xD7F9 区间即一级字库 3755 字
    chars = set()
    for hi in range(0xB0, 0xD8):
        for lo in range(0xA1, 0xFF):
            try:
                chars.add(bytes([hi, lo]).decode("gb2312"))
            except UnicodeDecodeError:
                pass
    return chars


def extra_ranges():
    chars = set()
    ranges = [
        (0x0020, 0x007E),  # ASCII 可打印字符
        (0x00A0, 0x00FF),  # Latin-1 补充（é、°、± 等）
        (0x0100, 0x017F),  # Latin Extended-A（拼音声调 ā á ǎ à 等）
        (0x0370, 0x03FF),  # 希腊字母（数学符号常用 α β π 等）
        (0x2000, 0x206F),  # 常用标点（— – “ ” ‘ ’ … ‰ ′ ″ 等）
        (0x2190, 0x21FF),  # 箭头
        (0x2200, 0x221E),  # 常用数学符号（≠ ≤ ≥ ≈ ∞ ∑ ∏ √ ∫ 等）
        (0x2460, 0x24FF),  # 带圈数字
        (0x3000, 0x303F),  # CJK 标点（。、「」【】《》〔〕 等）
        (0xFF00, 0xFFEF),  # 全角 ASCII 与半角片假名
    ]
    for start, end in ranges:
        for cp in range(start, end + 1):
            ch = chr(cp)
            if unicodedata.category(ch) != "Co":  # 排除私用区
                chars.add(ch)
    chars.update("★☆✓✔✗✘♥♡●○◆◇■□▲△▼▽※→←↑↓℃℉")
    return chars


def main():
    charset = content_chars() | gb2312_level1() | extra_ranges()
    charset = {c for c in charset if ord(c) >= 0x20 or c in "\n\t"}
    print(f"字符集大小：{len(charset)}")

    charset_path = os.path.join(FONTS_DIR, ".subset-charset.txt")
    with open(charset_path, "w", encoding="utf-8") as f:
        f.write("".join(sorted(charset)))

    for font_name in FONTS:
        src = os.path.join(FONTS_DIR, font_name)
        if not os.path.exists(src):
            print(f"跳过（不存在）：{src}")
            continue
        dst = os.path.splitext(src)[0] + ".woff2"
        options = subset.Options()
        options.flavor = "woff2"
        options.layout_features = ["*"]      # 保留全部 OpenType 特性
        options.name_IDs = ["*"]             # 保留 name 表（字体管理器可见原名）
        options.hinting = False              # 去掉 hinting，web 端无感
        options.notdef_glyph = True
        options.notdef_outline = True
        options.recommended_glyphs = True
        font = subset.load_font(src, options)
        subsetter = subset.Subsetter(options)
        subsetter.populate(text="".join(sorted(charset)))
        subsetter.subset(font)
        font.save(dst)
        src_mb = os.path.getsize(src) / 1024 / 1024
        dst_bytes = os.path.getsize(dst)
        print(f"{font_name}: {src_mb:.1f}MB -> {dst_bytes / 1024 / 1024:.2f}MB "
              f"(woff2, {dst_bytes} bytes)")
    print(f"\n字符集文件：{charset_path}（可删，留着可增量排查）")


if __name__ == "__main__":
    sys.exit(main())
