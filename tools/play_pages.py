#!/usr/bin/env python3
# play_pages.py -- one small page per demo for links on X and other sites (2026-12-10, the author):
#   web/play/<name>.html carries the game's own title and picture for the link card (X reads only the page's
#   meta tags: it ignores the #name and runs no script), and sends the visitor on to ../#<name> at once.
#   web/img/card/<name>.png is the card's picture (1200 x 630), made from the demo strip's picture (img/demo/).
#   The list is DEMOS in web/js/ui.js; run this again after adding a demo:  python3 tools/play_pages.py
import os, re, html
from PIL import Image, ImageDraw, ImageFont

BASE = 'https://nezipop.github.io/mzplayer/'    # the public page (the card's picture needs a whole address)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
MODEL = {'mz2000': 'MZ-2000', 'mz2200': 'MZ-2200', 'mz80b': 'MZ-80B', 'mz80k': 'MZ-80K', 'mz700': 'MZ-700'}

def demos():
    src = open(os.path.join(ROOT, 'js', 'ui.js'), encoding='utf-8').read()
    block = src[src.index('const DEMOS = ['):]
    block = block[:block.index('];')]
    for line in block.splitlines():
        m = re.search(r"title: '([^']+)', img: '([a-z0-9_]+)'", line)
        if not m: continue
        mm = re.search(r"model: '([a-z0-9]+)'", line)
        yield {'title': m.group(1), 'key': m.group(2), 'model': MODEL[mm.group(1) if mm else 'mz2000']}

def card(d):
    W, H = 1200, 630
    im = Image.new('RGB', (W, H), (14, 16, 19))
    shot = Image.open(os.path.join(ROOT, 'img', 'demo', d['key'] + '.jpg')).convert('RGB').resize((640, 480), Image.NEAREST)
    im.paste(shot, (60, 75))
    g = ImageDraw.Draw(im)
    g.rectangle((59, 74, 700, 555), outline=(90, 101, 117))
    f = lambda n: ImageFont.truetype(FONT, n)
    x = 740
    size = 64
    while size > 30 and g.textlength(d['title'], font=f(size)) > W - x - 40: size -= 4
    g.text((x, 150), d['title'], font=f(size), fill=(240, 240, 240))
    g.text((x, 150 + size + 30), d['model'], font=f(38), fill=(123, 224, 160))
    g.text((x, 360), 'ブラウザですぐ遊べます', font=f(32), fill=(210, 214, 220))
    g.text((x, 405), 'ダウンロード不要', font=f(32), fill=(210, 214, 220))
    g.text((x, 505), 'MZ-2K Player', font=f(30), fill=(150, 158, 170))
    os.makedirs(os.path.join(ROOT, 'img', 'card'), exist_ok=True)
    im.save(os.path.join(ROOT, 'img', 'card', d['key'] + '.png'), optimize=True)

def page(d):
    e = lambda s: html.escape(s, quote=True)
    title = d['title'] + ' — MZ-2K Player'
    desc = d['model'] + ' のゲーム「' + d['title'] + '」を、ダウンロードなしでブラウザで遊べます。'
    url, img, to = BASE + 'play/' + d['key'] + '.html', BASE + 'img/card/' + d['key'] + '.png', '../#' + d['key']
    out = f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="MZ-2K Player">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{e(url)}">
<meta property="og:image" content="{e(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{e(img)}">
<meta http-equiv="refresh" content="0; url={e(to)}">
<link rel="icon" href="../icons/icon-192.png">
<style>body {{ background: #0e1013; color: #ddd; font-family: sans-serif; text-align: center; padding-top: 30vh; }} a {{ color: #7be0a0; }}</style>
</head>
<body>
<p><a href="{e(to)}">{e(d['title'])} を開く</a></p>
<script>location.replace({to!r});</script>
</body>
</html>
'''
    os.makedirs(os.path.join(ROOT, 'play'), exist_ok=True)
    open(os.path.join(ROOT, 'play', d['key'] + '.html'), 'w', encoding='utf-8').write(out)

if __name__ == '__main__':
    n = 0
    for d in demos(): card(d); page(d); n += 1
    print('made', n, 'pages in web/play/ and pictures in web/img/card/')
