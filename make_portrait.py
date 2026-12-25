"""Rasmni gul nuqtalariga aylantiradi -> js/portrait-data.js

Ishlatish:  python tools/make_portrait.py RASM.JPG
Kerak:      pip install opencv-python numpy
CROP / FACE / EYES / LIPS qiymatlari shu rasmga moslangan (piksel).
Boshqa rasm qo'yilsa, ularni ham o'zgartirish kerak.
"""
import base64, sys
from pathlib import Path
import cv2
import numpy as np

W, H = 720, 1280
Y0, Y1 = 225, 1190
FACE = ((398, 625), (215, 305), 14)            # markaz, yarim o'qlar, burchak
FINE = [((312, 553), (62, 34), 14), ((497, 612), (62, 34), 14),   # ko'zlar
        ((325, 487), (80, 26), 12), ((522, 558), (76, 30), 22),   # qoshlar
        ((345, 775), (98, 52), 14), ((372, 690), (66, 44), 14)]   # lab, burun
LIPS = ((345, 775), (92, 48), 14)

rng = np.random.default_rng(7)
root = Path(__file__).resolve().parent.parent
img = cv2.resize(cv2.imread(sys.argv[1]), (W, H), interpolation=cv2.INTER_AREA)


def ell(e, soft=0):
    m = np.zeros((H, W), np.float32)
    cv2.ellipse(m, e[0], e[1], e[2], 0, 360, 1, -1)
    return cv2.GaussianBlur(m, (0, 0), soft) if soft else m


def noise(cell):
    n = rng.random((H // cell + 3, W // cell + 3)).astype(np.float32)
    n = cv2.resize(n, (W, H), interpolation=cv2.INTER_CUBIC)
    return np.clip((n - n.min()) / (n.max() - n.min()), 0, 1)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ramp(x, stops):
    xs = [s[0] for s in stops]
    cs = np.array([[int(s[1][i:i + 2], 16) for i in (0, 2, 4)] for s in stops], np.float32)
    return np.stack([np.interp(x, xs, cs[:, c]) for c in range(3)], -1)


# 1. odamni fondan ajratish
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
gc = np.full((H, W), cv2.GC_PR_BGD, np.uint8)
gc[gray < 110] = cv2.GC_FGD
gc[ell((FACE[0], (FACE[1][0] - 25, FACE[1][1] - 25), FACE[2])) > 0] = cv2.GC_FGD
gc[:235] = cv2.GC_BGD
gc[235:700, :100] = cv2.GC_BGD
gc[235:560, 690:] = cv2.GC_BGD
gc[960:, 60:560] = cv2.GC_FGD
cv2.fillPoly(gc, [np.array([(545, 965), (600, 1040), (652, 1150), (660, 1279), (400, 1279)])], cv2.GC_FGD)   # yelka
cv2.grabCut(img, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
person = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
person = cv2.morphologyEx(person, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
person = cv2.morphologyEx(person, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(person)
person = (lab == 1 + np.argmax(st[1:, 4])).astype(np.float32)

# 2. rang: yuz - shaftoli/pushti, soch - binafsha/pushti/ko'k gullar
L = cv2.createCLAHE(1.6, (6, 6)).apply(gray).astype(np.float32) / 255
raw = gray.astype(np.float32) / 255
skin = step(.40, .56, cv2.GaussianBlur(raw, (0, 0), 1.2)) * ell(FACE, 5)
face = ell(FACE, 6)
tone = np.clip(raw + (raw - cv2.GaussianBlur(raw, (0, 0), 5)) * .7, 0, 1)   # mayda detallar tiniqroq
lit = np.interp(tone, [.12, .26, .38, .50, .62, .74, .86], [0, .16, .38, .57, .72, .86, 1])
grain = rng.random((H, W)).astype(np.float32)
skin_rgb = ramp(lit + (grain - .5) * .05, [
    (0, '1a0820'), (.14, '3d0f35'), (.30, '8a2350'), (.46, 'd4486a'),
    (.62, 'f0805f'), (.76, 'fbab7c'), (.89, 'ffd0a6'), (1, 'fff0dc')])

a, b = noise(90), noise(46)
yg, xg = np.mgrid[0:H, 0:W].astype(np.float32)
dx, dy = xg - FACE[0][0], yg - FACE[0][1]
ca, sa = np.cos(np.radians(FACE[2])), np.sin(np.radians(FACE[2]))
ex, ey = (dx * ca + dy * sa) / FACE[1][0], (-dx * sa + dy * ca) / FACE[1][1]
rho = np.where(ey > 0, np.abs(ex) + .10 * ey, np.hypot(ex, ey))          # soch tolalari yuz bo'ylab pastga oqadi
bend = (a - .5) * .22
wave = .5 + .5 * np.sin((rho + bend) * 46 + b * 3)
wave = .65 * wave + .35 * (.5 + .5 * np.sin((rho + bend) * 101 + a * 5))
soft = cv2.GaussianBlur(raw, (0, 0), 2)
local = np.clip((soft - cv2.GaussianBlur(raw, (0, 0), 16)) * 7 + .5, 0, 1)
hl = np.clip(.62 * wave ** 1.5 + .45 * (local - .5) + .16 + (grain - .5) * .10, 0, 1)
shirt = np.zeros((H, W), np.float32)                                     # to'q kiyim: sochdan ajralib tursin
cv2.fillPoly(shirt, [np.array([(228, 885), (300, 912), (400, 912), (455, 925), (425, 1040), (330, 1200), (95, 1200), (120, 1050), (190, 940)])], 1)
shirt = cv2.GaussianBlur(shirt, (0, 0), 7)
hl = hl * (1 - shirt) + (.02 + .10 * grain) * shirt
hues = [(0, '3a5fd8'), (.25, '7a3fd6'), (.45, 'b32fb4'), (.62, 'e22f83'), (.80, 'f2604f'), (1, 'f7a13c')]
hair_rgb = ramp(np.clip((.55 * a + .25 * b + .32 * (.5 + .5 * np.sin((rho + bend) * 17)) - .05 + (grain - .5) * .14) * (1 - .8 * shirt), 0, 1), hues) * (.22 + 1.2 * hl)[..., None]
mix = np.clip(np.maximum(skin, face * step(.30, .42, raw)), 0, 1)[..., None]
dark_feature = (ell((FACE[0], (185, 250), 14), 8) * (1 - step(.30, .46, raw)))[..., None]
rgb = hair_rgb * (1 - mix) + skin_rgb * mix
rgb = rgb * (1 - dark_feature) + skin_rgb * dark_feature
lab_img = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
red = step(150, 162, cv2.GaussianBlur(lab_img[..., 1], (0, 0), 1.5)) * ell(LIPS, 4)
lip_rgb = ramp(lit, [(0, '4a0a28'), (.25, 'a81c44'), (.5, 'e63a5e'), (.75, 'ff7383'), (1, 'ffd0cc')])
rgb = rgb * (1 - red[..., None]) + lip_rgb * red[..., None]
rgb = np.clip(rgb, 0, 255)

# 3. chekkalar sochilib yo'qoladi
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
edge = (.5 - noise(24)) * 120
keep = person * (1 - step(1030, 1170, yy + edge + ((xx - 370) / 370) ** 2 * 90)) * step(0, 60, xx + edge * .4)

# 4. nuqtalar orasi: ko'z/lab - mayda, yuz - o'rta, soch - yirik
fine = np.max([ell(e, 5) for e in FINE], 0)
space = 7.4 - 3.2 * ell(FACE, 8)
space = space * (1 - fine) + 2.7 * fine
S = 4
busy = np.zeros((H * S, W * S), np.uint8)
order = rng.permutation(H * S * W * S)
pts = []
kf = keep.ravel()
for k in order:
    py, px = divmod(int(k), W * S)
    if busy[py, px]:
        continue
    y, x = py // S, px // S
    if keep[y, x] < .02 or grain[y, x] > keep[y, x] * 1.3:
        continue
    cv2.circle(busy, (px, py), max(1, int(space[y, x] * S * .92)), 1, -1)
    pts.append((px / S + rng.uniform(-.3, .3), py / S + rng.uniform(-.3, .3), *rgb[y, x], space[y, x]))
pts = np.array(pts, np.float32)

# 5. yozish: x,y (uint16) + r,g,b,o'lcham (uint8)
out = np.zeros(len(pts), np.dtype([('p', '<u2', 2), ('c', 'u1', 4)]))
out['p'][:, 0] = np.clip(pts[:, 0] / W, 0, 1) * 65535
out['p'][:, 1] = np.clip((pts[:, 1] - Y0) / (Y1 - Y0), 0, 1) * 65535
out['c'][:, :3] = pts[:, 2:5]
out['c'][:, 3] = pts[:, 5] * 20
(root / 'js/portrait-data.js').write_text(
    '// tools/make_portrait.py yaratgan, qo\'lda o\'zgartirilmaydi\n'
    f'window.PORTRAIT={{count:{len(pts)},aspect:{W / (Y1 - Y0):.5f},width:{W},'
    f'data:"{base64.b64encode(out.tobytes()).decode()}"}};\n', encoding='utf-8')
print(len(pts), 'nuqta')

if len(sys.argv) > 2:                          # tekshirish uchun rasm
    pv = np.zeros((H * 2, W * 2, 3), np.uint8)
    for x, y, r, g, b_, s in pts:
        cv2.circle(pv, (int(x * 2), int(y * 2)), int(s * 1.05), (int(b_), int(g), int(r)), -1, cv2.LINE_AA)
    cv2.imwrite(sys.argv[2], pv[Y0 * 2:Y1 * 2])
