"""렌더한 PNG 에 제목을 얹고 효과음과 함께 MP4 로 묶는다.   python tools/reel_video.py out/reel.json out/frames out/reel.wav out/reel.mp4 <붓글씨.ttf> <본문.ttf>"""
import json
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

meta, frames, wav, out, brush, body = sys.argv[1:7]
M = json.load(open(meta))
F = lambda p, s: ImageFont.truetype(p, s)
big, mid, small, head = F(brush, 118), F(body, 23), F(body, 19), F(brush, 92)
ease = lambda x: 1 - (1 - max(0, min(1, x))) ** 3


def tint(h):
    c = [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    return tuple(int(v * .62 + 255 * .38) for v in c)


def text(im, items, a, dx=0):
    """그림자 → 글자. a: 불투명도 0..1"""
    if a <= 0:
        return im
    L = Image.new('RGBA', im.size)
    d = ImageDraw.Draw(L)
    for (x, y), s, f, c in items:
        d.text((x + dx, y), s, font=f, fill=(*c, 255), anchor='ls')
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
    sh.putalpha(L.getchannel('A').filter(ImageFilter.GaussianBlur(7)))
    for l in (sh, sh, L):
        l = l.copy()
        l.putalpha(l.getchannel('A').point(lambda v: int(v * a)))
        im = Image.alpha_composite(im, l)
    return im


p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1280x720', '-r', '30', '-i', '-', '-i', wav, '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
bone, n = (239, 227, 203), 0
for f in range(1, M['end'] + 1):
    im, rep = Image.open(f'{frames}/{f:04d}.png').convert('RGBA'), 1
    if f <= M['wall']:
        im = text(im, [((56, 640), '서른다섯 개의 지팡이', head, bone)], min(ease((f - 34) / 12), (M['wall'] - f) / 8), -24 * (1 - ease((f - 34) / 14)))
        im = Image.blend(Image.new('RGBA', im.size, (0, 0, 0, 255)), im, min(1, f / 10))
    else:
        c = next(c for c in reversed(M['cuts']) if f >= c['f0'])
        t, left = c['t0'] + f - c['f0'], c['f0'] + c['t1'] - c['t0'] - f
        rep = 2 if c['H'] < t <= c['H'] + 3 else 1             # 명중 순간을 늘린다
        a = min(ease((t - c['F'] + 2) / 5), left / 6)
        im = text(im, [((54, 632), c['name'], big, tint(c['c1'])), ((60, 672), c['sub'], mid, bone), ((60, 520), f"{c['school']}  {c['id']}/70   ·   {c['wand']}", small, (205, 179, 164))], a, -30 * (1 - ease((t - c['F'] + 2) / 7)))
        if f > M['end'] - 14:
            im = Image.blend(Image.new('RGBA', im.size, (0, 0, 0, 255)), im, (M['end'] - f) / 14)
    p.stdin.write(im.convert('RGB').tobytes() * rep)
    n += rep
p.stdin.close()
p.wait()
print('프레임', n, '길이', round(n / 30, 2), '초')
