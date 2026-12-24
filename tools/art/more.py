"""Ритуалы, законы острова, способности: колокольчики, камни, следы, ворон, цапля в полёте, карты и значки."""
import os
from PIL import Image, ImageFilter
from paint import *
from heroes import fill, furry
from nature import blob, mountain
from places import grass_foot, raven
from beyond import ring, stars, goldline, spir, cartographer, ROBE, RSH, GOLD
import beasts, sheets

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'img')


# --- предметы ритуалов -----------------------------------------------------------
def rbell():
    """Колокольчик на кривой рогатине."""
    P = Paint(120, 190, 2.4, 611); r = P.rng; G = 176
    fill(P, [(34, G), (38, 110), (32, 60), (40, 26), (56, 14), (80, 16), (92, 30), (88, 38), (76, 28), (58, 27), (50, 38), (46, 64), (52, 112), (50, G)], '#7a5638', 9, '#3a2a3c', line=2.4)
    for y in (52, 84, 120, 150): P.line([(38, y), (44, y + 9), (42, y + 18)], 1.3)
    P.line([(86, 34), (84, 46), (86, 58)], 3.4, '#a08a5a')
    m, s = fill(P, [(70, 72), (76, 58), (86, 54), (97, 58), (103, 72), (107, 94), (116, 108), (112, 115), (86, 119), (60, 115), (57, 108), (66, 94)], '#d3a043', 24, '#5a2c3c', ((.36, .34), (.6, .42)), line=2.6)
    P.hatch(s, -58, 4.4, 1, th=.5); P.line([(66, 92), (86, 97), (107, 92)], 1.6, clip=m); P.line([(63, 100), (86, 105), (110, 100)], 1.6, clip=m); P.lift(P.shape([(76, 70), (81, 64), (82, 84), (76, 90)]), .7)
    fill(P, blob(r, 87, 124, 7, 7, 8, .06), '#6a4a3a', 6, line=2); grass_foot(P, 14, 76, G + 5, 30); return P


def menhir():
    """Камень, вокруг которого встают."""
    P = Paint(170, 220, 2.2, 613); r = P.rng; G = 204
    m, s = fill(P, [(46, G), (36, 150), (42, 84), (56, 36), (78, 14), (104, 22), (122, 58), (130, 120), (132, 170), (126, G), (86, G + 5)], '#a59a8b', 40, '#3e3f58', ((.38, .36), (.62, .42)), line=2.8, flow=1.1); P.hatch(s, -56, 4.6, 1, th=.48)
    q = [(48 + x * .72, 50 + y * .72) for x, y in spir(2.3, 1, 44)]; P.lines([spline(q, False, 6)], 8, '#6a2fb0', k=.9, taper=(0, .2));
    for _ in range(7): x, y = 50 + r.random() * 70, 40 + r.random() * 140; P.line([(x, y), (x + 7 * r.random(), y + 9), (x + 3, y + 17)], 1.3, clip=m)
    P.dabs([(40 + r.random() * 88, G - r.random() * 26) for _ in range(34)], 4, '#7a8c40', .8, base=False); P.dabs([(66 + r.random() * 44, 18 + r.random() * 12) for _ in range(12)], 3.6, '#7a8c40', .8, base=True)
    for i in range(7): a = i / 7 * 3.14; x, y = 85 + math.cos(a) * 72, G + math.sin(a) * 9; fill(P, blob(r, x, y, 7, 5, 7, .12), '#8f8578', 6, '#3e3f58', line=1.7)
    grass_foot(P, 12, 160, G + 9, 36); return P


def heron_fly(i):
    """Цапля в полёте: крылья вверх и вниз."""
    P = Paint(400, 330, 2, 620 + i); a = (-46, -8, 34, -2)[i]; HB, HD = '#8ea3b5', '#2f3a52'; cx, cy = 200, 180
    def wing(far):
        x, y = (212, 168) if far else (196, 172); L = 170; c = math.radians(-120 + (18 if far else 0) - a * -1.35); ca, sa = math.cos(c), math.sin(c); nx, ny = sa, -ca
        pt = lambda u, v: (x + ca * u - nx * v, y + sa * u - ny * v); o = [pt(-8, 12), pt(L * .3, 18), pt(L * .68, 14), pt(L, 0) + (1,)]
        for k in range(8): u = L * (.97 - k * .115); o += [pt(u - 6, -30 - k * 3.2) + (1,), pt(u - 15, -17 - k * 2.4)]
        o.append(pt(0, -26)); m, s = fill(P, o, '#56697f' if far else HB, 24, HD, line=2.3, n=5)
        for k in range(8): P.line([pt(L * (.9 - k * .11), 4), pt(L * (.94 - k * .115) - 8, -27 - k * 2.8)], 1.3, HD)
        for k in range(9): u = L * (.1 + k * .085); fill(P, [pt(u + 9, 12), pt(u, 15), pt(u - 13, -4), pt(u - 3, -9), pt(u + 7, 1)], ('#9db0be', '#8199ae')[k % 2], 6, HD, line=1.2, n=5)
    for d in (0, 7): P.lines([spline([(138, 190 + d), (92, 200 + d), (44, 204 + d * 1.6), (26, 200 + d * 2)], False, 6)], 6, '#8a5f34', taper=(0, .4)); P.base(P.shape([(140, 186 + d), (90, 196 + d), (30, 199 + d * 1.6), (30, 206 + d * 1.6), (90, 205 + d), (140, 196 + d)]) * .0)
    s, c = P._ctx(); c.set_line_width(6); [(c.move_to(138, 190 + d), c.curve_to(110, 198 + d, 70, 206 + d, 28, 201 + d * 1.8), c.stroke()) for d in (0, 7)]; P.al = np.maximum(P.al, P._arr(s))
    wing(True); m, s = fill(P, [(110, 188), (134, 170), (176, 160), (222, 160), (250, 170), (256, 184), (236, 200), (190, 210), (146, 208), (118, 200)], HB, 28, HD, line=2.4); furry(P, m, s, lambda x, y: math.pi * .97, 130, HD, (7, 13), .15, .9)
    fill(P, [(236, 166), (262, 158), (282, 166), (292, 156), (288, 140), (300, 130), (314, 138), (308, 160), (292, 184), (262, 194), (240, 194)], '#b9c5cc', 12, HD, line=2.2)
    fill(P, [(288, 142), (290, 126), (306, 118), (322, 122), (330, 134), (324, 146), (306, 150)], '#e2dfd4', 13, HD, line=2.1); q = P.shape([(286, 134), (294, 120), (308, 113), (324, 119), (328, 128), (308, 128)]); P.wash(q, '#1f2436', 1.4, warp=.8)
    for d in (0, 8): P.lines([spline([(294, 126 + d), (268, 122 + d), (246, 128 + d * 1.4)], False, 6)], 4.4, '#1f2436', taper=(.02, .9))
    fill(P, [(324, 126), (352, 132), (394, 148, 1), (352, 146), (325, 142)], '#d9a03c', 8, '#7a3a24', line=1.9, n=6); P.line([(328, 134), (384, 147)], 1.3)
    e = P.shape(ring(313, 134, 3.6, 8)); P.a = np.maximum(P.a, e[..., None] * absorb('#0d0a16')); P.lift(P.shape(ring(314.4, 132.6, 1.2, 6)), 1); wing(False); return P


def ball(i):
    """Ёж свернулся: клубок иголок."""
    P = Paint(130, 116, 2.6, 630); r = P.rng; cx, cy, R = 65, 64, 42; a0 = i * .5
    pts = []
    for k in range(30): t = k / 30 * 6.283 + a0 * .3; j = .9 + r.random() * .16; pts += [(cx + math.cos(t) * R * .92, cy + math.sin(t) * R * .88), (cx + math.cos(t + .10) * R * 1.22 * j, cy + math.sin(t + .10) * R * 1.16 * j, 1)]
    m, s = fill(P, pts, '#8a6446', 38, '#33243a', ((.36, .36), (.6, .45)), line=2.2, n=4)
    for k in range(120): t = r.random() * 6.283; q = R * math.sqrt(r.random()) * .95; x, y = cx + math.cos(t) * q, cy + math.sin(t) * q; L = 11 + r.random() * 6; P.line([(x, y), (x + math.cos(t + .25) * L, y + math.sin(t + .25) * L)], 2, '#2b1f1a' if k % 3 else '#e9d3a0', taper=(.05, .85), clip=m)
    x, y = cx + 25, cy + 22; fill(P, [(x - 13, y - 6), (x, y - 12), (x + 11, y - 3), (x + 9, y + 8), (x - 6, y + 9)], '#d8b58a', 9, line=1.8); fill(P, ring(x + 10, y + 1, 3.6, 8), '#2b1f1a', 3, line=1.2); P.line([(x - 6, y - 1), (x - 1, y + 2), (x + 3, y - 1)], 1.8); return P


def mound():
    P = Paint(150, 90, 2.4, 640); r = P.rng; G = 78
    m, s = fill(P, [(10, G), (24, 58), (44, 42), (60, 30), (84, 27), (104, 40), (124, 56), (140, G), (76, G + 5)], '#8a6547', 26, '#352436', line=2.4); P.hatch(s, -56, 4.4, 1, th=.5)
    q = P.shape([(50, 44), (62, 35), (84, 33), (98, 44), (88, 53), (62, 54)]); P.wash(q, '#1a1220', 1.7, warp=.8); P.contour([(50, 44), (62, 35), (84, 33), (98, 44), (88, 53), (62, 54)], 1.6)
    for _ in range(16): x = 12 + r.random() * 126; y = G - r.random() * 26 * (1 - abs(x - 75) / 80); fill(P, blob(r, x, y, 3 + r.random() * 4, 3 + r.random() * 3, 7, .15), '#a07a56', 4, '#352436', line=1.4)
    return P


PADS = [[(50, 62, 19, 15), (24, 40, 8, 10), (41, 24, 8, 11), (61, 24, 8, 11), (78, 40, 8, 10)], None, None]


def track(i):
    """След: лапа, птица, перепонка. Мажется тушью, смотрит вверх."""
    P = Paint(100, 100, 2, 650 + i); r = P.rng; K = '#2a1c28'; m = np.zeros_like(P.al)
    if i == 0:
        for x, y, a, b in PADS[0]: m = np.maximum(m, P.shape(blob(r, x, y, a, b, 9, .08)))
    else:
        s, c = P._ctx(); c.set_line_width(8 if i == 1 else 6); c.set_line_cap(1)
        for t in (-.62, 0, .62): c.move_to(50, 74); c.line_to(50 + math.sin(t) * 56, 74 - math.cos(t) * 56)
        if i == 1: c.move_to(50, 74); c.line_to(50, 92)
        c.stroke(); m = P._arr(s)
        if i == 2: m = np.maximum(m, P.shape([(50, 76), (17, 30), (34, 34), (50, 18), (66, 34), (83, 30)]) * .6)
    m = P.warp(m, 1.6) * np.clip(.82 + P.flow * .4, 0, 1); P.al = np.maximum(P.al, m); P.a = np.maximum(P.a, m[..., None] * absorb(K)); return P


def splash():
    """Чернильная метка."""
    P = Paint(130, 130, 2.4, 660); r = P.rng; pts = []
    for k in range(13): t = k / 13 * 6.283; q = 30 + r.random() * 7; w = 49 + r.random() * 11; pts += [(64 + math.cos(t) * q, 64 + math.sin(t) * q), (64 + math.cos(t + .2) * w, 64 + math.sin(t + .2) * w)]
    m = np.maximum(P.shape(pts), sum(P.shape(ring(64 + math.cos(t) * q, 64 + math.sin(t) * q, z, 8)) for t, q, z in ((.4, 60, 3.6), (2.3, 59, 4.4), (4.4, 61, 3))).clip(0, 1)); P.al = np.maximum(P.al, m); P.a = np.maximum(P.a, m[..., None] * absorb('#241a44')); P.lift(P.shape([(44, 48), (54, 38), (66, 38), (54, 46), (46, 58)]), .5); return P


def trap(shut=False):
    """Капкан Следопыта: раскрытый лежит в траве, захлопнутый стоит зубами вверх."""
    P = Paint(190, 130, 2.4, 670 + shut); r = P.rng; cx, G = 95, 92; IR, IS = '#7d8496', '#1f2136'
    P.lines([spline([(cx + 58, G + 4), (cx + 74, G + 14), (cx + 88, G + 6)], False, 6)], 5, '#4a4a5a')
    for k in range(3): fill(P, ring(cx + 62 + k * 10, G + 8 + (k % 2) * 4, 5.4, 9), '#5d6070', 4, IS, line=1.7)
    def jaw(sg):
        N = 13; out, inn = [], []; H = 74 if shut else 30
        for k in range(N): t = math.pi * k / (N - 1); out.append((cx - math.cos(t) * 62, G - sg * math.sin(t) * H * (1 if shut else 1))); inn.append((cx - math.cos(t) * 51, G - sg * math.sin(t) * (H - 9)))
        for k in range(1, N - 1):
            t = math.pi * k / (N - 1); x, y = inn[k]; L = 17 if shut else 15; dx, dy = (cx - x) / 60, (G - y) / max(H, 1); tip = (x + dx * L * .7, y + (sg * L if not shut else L)) if not shut else (x + dx * L, y + L * .8); fill(P, [(x - 4.6, y - 1), (tip[0], tip[1], 1), (x + 4.6, y - 1)], '#d9dbe0', 5, '#3e3f58', line=1.5, n=4)
        m, s = fill(P, out + inn[::-1], IR, 12, IS, line=2.4, n=4); P.dabs([(cx + (r.random() - .5) * 110, G - sg * r.random() * H) for _ in range(12)], 3.4, '#a8562a', .7)
    if shut:
        jaw(1); fill(P, [(cx - 64, G - 4), (cx + 64, G - 4), (cx + 60, G + 9), (cx - 60, G + 9)], IR, 7, IS, line=2.2)
    else:
        jaw(1); fill(P, ring(cx, G, 17, 14, .42), '#a8562a', 8, '#3a1620', line=2); fill(P, [(cx - 62, G - 3), (cx + 62, G - 3), (cx + 62, G + 4), (cx - 62, G + 4)], '#5d6070', 5, IS, line=1.8); jaw(-1)
    for x in (cx - 62, cx + 62): fill(P, ring(x, G, 8, 10), '#5d6070', 6, IS, line=2)
    grass_foot(P, 16, 174, G + (14 if shut else 34), 26); return P


def lantern():
    """Фонарь Смотрителя: висит с неба, за стеклом горит маленькое солнце."""
    P = Paint(170, 330, 2.2, 680); r = P.rng; cx = 85; BR, BS = '#b98a3c', '#3a1c34'
    P.lines([[(cx + math.sin(y / 11) * 1.6, y) for y in range(0, 112, 6)]], 4, '#6a4a3a', taper=(0, 0)); s, c = P._ctx(); c.set_line_width(6); c.move_to(cx, 0); c.line_to(cx, 112); c.stroke(); P.al = np.maximum(P.al, P._arr(s) * smooth(0, 60, P.yy / P.S))
    fill(P, ring(cx, 118, 13, 14), BR, 6, BS, line=2.4); q = P.shape(ring(cx, 118, 6.5, 10)); P.al *= 1 - q
    fill(P, [(cx - 16, 146), (cx - 8, 128), (cx + 8, 128), (cx + 16, 146), (cx + 48, 166), (cx - 48, 166)], BR, 16, BS, line=2.6)
    g = [(cx - 40, 168), (cx + 40, 168), (cx + 52, 216), (cx + 40, 276), (cx - 40, 276), (cx - 52, 216)]; m = P.shape(g); P.base(m, .3); P.wash(m, '#ffd670', .8, edge=.5); P.wash(m, '#e0702a', .7, edge=0, grad=((cx, 214), (cx + 58, 262), 0, 1)); P.contour(g, 2.6)
    for i in range(12): a = i / 12 * 6.283; k = 34 if i % 2 else 28; t = [(cx + math.cos(a - .16) * 17, 222 + math.sin(a - .16) * 17, 1), (cx + math.cos(a) * k, 222 + math.sin(a) * k, 1), (cx + math.cos(a + .16) * 17, 222 + math.sin(a + .16) * 17, 1)]; z = P.shape(t, 3) * m; P.a *= (1 - z)[..., None]; P.wash(z, '#fff0b0', .5); P.contour(t, 1.2, n=3)
    q = ring(cx, 222, 18, 16); z = P.shape(q); P.a *= (1 - z)[..., None]; P.wash(z, '#fff6cc', .4, edge=.6); P.contour(q, 1.8)
    for x in (-6, 6): e = P.shape(ring(cx + x, 220, 2.4, 7, .8)); P.a = np.maximum(P.a, e[..., None] * absorb('#2a1420'))
    for x in (-46, 0, 46): P.line([(cx + x * .84, 168), (cx + x * 1.1, 218), (cx + x * .84, 276)], 4 if x else 1.4, '#6a3a24')
    fill(P, [(cx - 50, 274), (cx + 50, 274), (cx + 44, 296), (cx + 14, 304), (cx, 318), (cx - 14, 304), (cx - 44, 296)], BR, 14, BS, line=2.6); return P


# --- значки -------------------------------------------------------------------
def arcs(P, x, y, a, rs=(16, 26, 36), sp=.55, col='#a8341f', w=4.4):
    for R in rs: P.lines([[(x + math.cos(t) * R, y + math.sin(t) * R) for t in np.linspace(a - sp, a + sp, 9)]], w, col, taper=(.2, .2)); s, c = P._ctx(); c.set_line_width(w + 1); c.arc(x, y, R, a - sp, a + sp); c.stroke(); P.al = np.maximum(P.al, P._arr(s))


def arrow(P, pts, w=9, col='#a8341f', head=17):
    q = spline(pts, False, 12); (x0, y0), (x1, y1) = q[-4][:2], q[-1][:2]; a = math.atan2(y1 - y0, x1 - x0); L, R = [], []
    for k in range(len(q)):
        x, y = q[k][:2]; u, v = q[min(k + 1, len(q) - 1)][:2], q[max(k - 1, 0)][:2]; t = math.atan2(u[1] - v[1], u[0] - v[0]); h = w * (.35 + .65 * k / len(q)) / 2; L.append((x - math.sin(t) * h, y + math.cos(t) * h)); R.append((x + math.sin(t) * h, y - math.cos(t) * h))
    tip = [(x1 + math.cos(a) * head, y1 + math.sin(a) * head, 1)]; w2 = head * .75; fill(P, L[::3] + [(L[-1][0], L[-1][1], 1), (x1 - math.sin(a) * w2, y1 + math.cos(a) * w2, 1)] + tip + [(x1 + math.sin(a) * w2, y1 - math.cos(a) * w2, 1), (R[-1][0], R[-1][1], 1)] + R[::-3], col, 6, '#4a1430', line=2, n=3)


def blank(seed=700, w=150, h=130): return Paint(w, h, 2.4, seed)


def ico_eye():
    """Глаз предателя."""
    P = blank(701); e = [(14, 66), (42, 38), (76, 28), (110, 38), (137, 66), (110, 92), (76, 101), (42, 92)]; fill(P, e, '#f0e2bc', 34, '#6a3a4a', line=3); fill(P, ring(76, 65, 27, 16), '#c0321f', 20, '#3a1020', line=2.5); q = P.shape([(76, 40), (83, 65), (76, 90), (69, 65)]); P.a = np.maximum(P.a, q[..., None] * absorb('#0d0a16')); P.lift(P.shape(ring(67, 55, 4.4, 8)), 1)
    for x, d in ((30, -14), (54, -6), (76, 0), (98, 6), (122, 14)): P.line([(x, 42 - abs(x - 76) * -.18), (x + d, 14 + abs(x - 76) * .22)], 3.4)
    return P


def ico_bite():
    P = blank(702); 
    for sg, y in ((1, 24), (-1, 106)):
        pts = [(12, y), (138, y), (132, y + sg * 15)]; 
        for k in range(5): x = 124 - k * 25; pts += [(x, y + sg * 14), (x - 11, y + sg * (42 if k in (0, 4) else 31), 1), (x - 22, y + sg * 14)]
        fill(P, pts, '#f3e8cc', 14, '#6a4a5a', line=2.6, n=4); fill(P, [(8, y - sg * 12), (76, y - sg * 18), (142, y - sg * 12), (140, y + sg * 6), (76, y + sg * 9), (10, y + sg * 6)], '#b5402c', 12, '#4a1430', line=2.4)
    return P


def ico_crown():
    P = blank(703); m, s = fill(P, [(18, 104), (10, 40, 1), (44, 68), (75, 20, 1), (106, 68), (140, 40, 1), (132, 104), (75, 112)], '#e0b04a', 26, '#7a3a2a', line=2.8, n=6)
    for x, y in ((10, 36), (75, 17), (140, 36)): fill(P, ring(x, y, 7, 10), '#d8486e', 6, line=1.8)
    P.line([(22, 92), (75, 99), (128, 92)], 2, clip=m); fill(P, ring(75, 82, 8, 8), '#2fa6a0', 6, line=1.8); return P


def ico_paw():
    P = blank(704); r = P.rng
    for x, y, a, b in ((75, 82, 32, 25), (30, 50, 12, 16), (57, 27, 13, 18), (93, 27, 13, 18), (120, 50, 12, 16)): fill(P, blob(r, x, y, a, b, 10, .05), '#b5703c', 16, '#4a2434', line=2.6)
    return P


# --- картинки-сборки: берём готовые рисунки и складываем на карту ----------------------
def load(n): return Image.open(os.path.join(OUT, n + '.webp')).convert('RGBA')
def pil(P, border=3.0): return Image.fromarray(to8(P.rgba(border)))


def put(dst, im, cx, by, h, flip=False, rot=0, a=1.0, tint=None):
    """Поставить картинку: центр по x, низ по y, высота h."""
    bb = im.getbbox(); im = im.crop(bb); im = im.resize((max(1, round(im.width * h / im.height)), round(h)), Image.LANCZOS)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if rot: im = im.rotate(rot, Image.BICUBIC, True)
    if tint: x = np.asarray(im).astype(np.float32); x[..., :3] *= np.array(tint, np.float32); im = Image.fromarray(x.clip(0, 255).astype(np.uint8))
    if a < 1: im.putalpha(im.getchannel('A').point(lambda v: int(v * a)))
    dst.alpha_composite(im, (max(0, round(cx - im.width / 2)), max(0, round(by - im.height)))) if cx - im.width / 2 >= 0 and by - im.height >= 0 else dst.paste(im, (round(cx - im.width / 2), round(by - im.height)), im)


CW, CH = 300, 400
def card(seed, tone='#ecd6a4', dark=False):
    """Пустая карта: лист с рамкой."""
    P = Paint(CW, CH, 1.7, seed); r = P.rng; o = [(12, 12), (100, 8), (200, 11), (288, 10), (291, 130), (288, 260), (290, 390), (190, 392), (90, 389), (10, 391), (8, 260), (11, 130)]
    m = P.shape(o, 4); P.base(m, .8); P.wash(m, tone, .3 if not dark else 1.7, edge=.9, flow=.9 if not dark else 1.5); P.wash(m, '#c79a5e' if not dark else '#0e0c22', .22 if not dark else .35, edge=1.6, flow=1 if not dark else 2, warp=3); P.contour(o, 2.2, n=4)
    i = [(26, 26, 1), (274, 26, 1), (274, 374, 1), (26, 374, 1)]
    if dark: P.contour(i, 2.4, '#e0b04a', n=2)
    else: P.contour(i, 2.4, '#7a3a2a', n=2); P.contour([(32, 32, 1), (268, 32, 1), (268, 368, 1), (32, 368, 1)], 1.1, '#7a3a2a', n=2)
    for x, y in ((26, 26), (274, 26), (274, 374), (26, 374)): fill(P, ring(x, y, 7, 10), '#e0b04a', 6, '#5a2434', line=1.8)
    return P


def cards():
    """name → картинка PIL."""
    S = 1.7; Z = lambda P: Image.fromarray(to8(P.rgba(0))); H = {k: load('hero_' + k) for k in ('fox', 'badger', 'hare', 'toad', 'hedgehog')}; B = {k: load('beast_' + k) for k in ('bear', 'heron', 'wolf')}; soul = [load(f'soul{i}') for i in range(5)]; cr = [load(f'crystal{i}') for i in range(5)]; altar = load('altar_i'); bell = pil(rbell()); men = pil(menhir()); R = {}
    q = lambda *v: [x * S for x in v]
    def new(seed, draw=None, **k):
        P = card(seed, **k); draw and draw(P); return Z(P)
    c = new(710); put(c, altar, *q(150, 356, 168)); [put(c, cr[i], *q(150 + math.cos(-2.75 + i * .59) * 92, 190 + math.sin(-2.75 + i * .59) * 88, 74)) for i in range(5)]; R['rite_crystals'] = c
    c = new(711, lambda P: (arcs(P, 88, 176, -2.2, (52, 66), .4), arcs(P, 212, 176, -.95, (52, 66), .4))); put(c, bell, *q(92, 300, 172)); put(c, bell, *q(208, 300, 172), flip=True); put(c, soul[0], *q(62, 356, 76)); put(c, soul[1], *q(238, 356, 76)); R['rite_bells'] = c
    c = new(712, lambda P: P.contour(ring(150, 290, 100, 30, .36), 5, '#7a3fc0')); put(c, soul[3], *q(150, 262, 74)); put(c, men, *q(150, 306, 212)); put(c, soul[0], *q(66, 338, 90)); put(c, soul[2], *q(234, 338, 90)); R['rite_circle'] = c
    c = new(713, lambda P: arrow(P, [(60, 88), (120, 64), (196, 76), (226, 118)], 15, head=26)); put(c, altar, *q(196, 236, 120)); put(c, H['toad'], *q(56, 346, 74)); put(c, H['hare'], *q(112, 350, 100)); put(c, H['badger'], *q(172, 354, 98)); put(c, H['fox'], *q(234, 358, 108)); R['rite_herd'] = c

    def night(P): fill(P, [(170, 70), (128, 92), (110, 132), (128, 174), (172, 194), (138, 200), (96, 180), (78, 134), (96, 88), (134, 66)], '#f0d489', 22, '#7a4a5a', line=2); stars(P, P.shape([(34, 34, 1), (266, 34, 1), (266, 230, 1), (34, 230, 1)]), 90, .3); [fill(P, ring(x + d, y, z, 12), '#ffd24a', 6, '#c0621f', line=0) for x, y, z in ((92, 268, 8), (206, 256, 10), (150, 322, 11), (240, 338, 7), (66, 340, 7)) for d in (-z * 1.7, z * 1.7)]; [P.wash(P.shape([(x + d, y - z * .8), (x + d + 2, y), (x + d, y + z * .8), (x + d - 2, y)]), '#120f24', 3, warp=0) for x, y, z in ((92, 268, 8), (206, 256, 10), (150, 322, 11), (240, 338, 7), (66, 340, 7)) for d in (-z * 1.7, z * 1.7)]
    R['law_night'] = new(714, night, dark=True, tone='#232a5c')

    def rain(P): fill(P, [(60, 130), (48, 104), (72, 82), (100, 84), (118, 58), (160, 54), (184, 76), (218, 74), (244, 98), (238, 128), (200, 138), (100, 140)], '#8f9fb0', 34, '#2f3a52', line=3); [fill(P, [(x, y), (x + 5, y + 13), (x, y + 21), (x - 6, y + 13)], '#4f8fa8', 5, '#22405a', line=1.6, n=5) for x, y in ((84, 160), (124, 172), (168, 158), (210, 174), (104, 206), (190, 208), (148, 196))]
    c = new(715, rain, tone='#cfd6c4'); tr = Image.fromarray(to8(track(0).rgba(0))); [put(c, tr, *q(x, y, 44), rot=-34) for x, y in ((66, 352), (118, 330), (122, 372 - 6), (174, 300), (182, 340), (232, 276), (242, 314))]; R['law_rain'] = c
    c = new(716, lambda P: arrow(P, [(46, 96), (120, 74), (190, 84), (226, 92)], 20, head=32)); [put(c, im, *q(x, y, h)) for im, x, y, h in ((B['heron'], 196, 262, 122), (H['hare'], 84, 262, 80), (B['wolf'], 88, 316, 62), (H['fox'], 156, 312, 86), (B['bear'], 210, 356, 96), (H['toad'], 72, 362, 60), (H['hedgehog'], 124, 362, 72))]; R['law_flock'] = c

    def turn(P): m, s = fill(P, [(84, 134, 1), (214, 122, 1), (222, 262, 1), (92, 274, 1)], '#f0deae', 30, '#7a5a4a', line=2.6, n=2); P.line([(98, 236), (132, 214), (158, 226), (206, 186)], 7, '#4f8fa8'); [fill(P, [(x - 13, y), (x, y - 24, 1), (x + 13, y)], '#9c8578', 8, line=1.8, n=3) for x, y in ((124, 180), (142, 188), (182, 254))]; P.contour(ring(182, 152, 9, 10), 2.4, '#a8341f'); arrow(P, [(60, 214), (46, 150), (82, 84), (150, 62), (212, 74)], 15, head=26); arrow(P, [(244, 184), (256, 246), (218, 316), (150, 336), (90, 324)], 15, head=26)
    R['law_turn'] = new(717, turn)
    c = new(718); [put(c, H['badger'], *q(x, y, h), flip=f, a=1) for x, y, h, f in ((94, 188, 116, 0), (206, 186, 116, 1), (150, 268, 128, 0), (82, 356, 138, 0), (216, 356, 138, 1))]; R['law_kin'] = c

    def spy(P): stars(P, P.shape([(34, 34, 1), (266, 34, 1), (266, 366, 1), (34, 366, 1)]), 120, .2)
    c = new(719, spy, dark=True, tone='#5a1a2a'); put(c, soul[2], *q(150, 330, 230)); M = Paint(200, 150, 1.7, 720); fill(M, [(14, 70), (30, 36), (70, 30), (100, 42), (130, 30), (170, 36), (186, 70), (168, 104), (128, 102), (100, 86), (72, 102), (32, 104)], '#1d1a30', 26, '#07060f', line=3)
    for x in (62, 138): e = M.shape([(x - 24, 70), (x, 54), (x + 24, 70), (x, 84)]); M.a *= (1 - e)[..., None]; M.wash(e, '#ffd24a', .9); M.a = np.maximum(M.a, M.shape(ring(x, 69, 8, 10))[..., None] * absorb('#0d0a16'))
    put(c, Image.fromarray(to8(M.rgba(2))), *q(150, 262, 92)); R['card_spy'] = c
    return R


def icons():
    H = lambda k: load('hero_' + k); B = lambda k: load('beast_' + k); W, h = 340, 300; R = {}; new = lambda: Image.new('RGBA', (W, h))
    def over(im, P): im.alpha_composite(pil(P, 2.4).resize((W, h), Image.LANCZOS)); return im
    P = lambda seed: Paint(170, 150, 2, seed)
    c = new(); m = pil(mountain(9, 350, 265, '#9c8578', peaks=2)); put(c, m, 170, 292, 250); p = P(730); [fill(p, [(x, 40), (x + 9, 74), (x - 1, 108), (x + 5, 140), (x - 8, 108), (x + 1, 74), (x - 6, 46)], '#a8341f', 5, '#4a1430', line=1.6, n=5) for x in (62, 86, 110)]; R['ab_bear'] = over(c, p)
    c = new(); put(c, pil(heron_fly(2)), 168, 262, 186); R['ab_heron'] = c
    c = new(); put(c, pil(ball(0)), 170, 285, 260); R['ab_hedgehog'] = c
    c = new(); put(c, B('wolf'), 130, 290, 170, rot=16); p = P(731); arcs(p, 122, 60, -.7, (18, 32, 46), .6, w=6); R['ab_wolf'] = over(c, p)
    c = new(); p = P(732); arrow(p, [(16, 132), (40, 58), (92, 34), (136, 70)], 12, head=20); over(c, p); put(c, H('hare'), 160, 290, 190); R['ab_hare'] = c
    c = new(); put(c, H('toad'), 100, 290, 210); p = P(733); fill(p, [(66, 84), (96, 74), (128, 64), (140, 50), (154, 50), (160, 62), (150, 74), (132, 74), (100, 86), (68, 93)], '#e0607a', 7, '#6a1a3a', line=2.2); R['ab_toad'] = over(c, p)
    c = new(); put(c, H('badger'), 170, 232, 210); put(c, pil(mound()), 170, 292, 150); R['ab_badger'] = c
    c = new(); put(c, H('fox'), 235, 276, 210, a=.45); put(c, H('fox'), 110, 292, 250, flip=True); R['ab_fox'] = c
    c = new(); put(c, load('soul1'), 90, 286, 170); put(c, H('hare'), 262, 292, 150, a=.95); p = P(734); arrow(p, [(48, 46), (74, 18), (108, 18), (126, 46)], 11, head=19); R['ico_jump'] = over(c, p)
    c = new(); put(c, pil(raven(1)), 130, 282, 200); p = P(735); arcs(p, 122, 78, -.35, (20, 33), .6, w=6); R['ico_caw'] = over(c, p)
    c = new(); p = P(736); [p.contour(ring(85, 78, r_, 24), 6, '#7a3fc0') for r_ in (62, 40)]; s, x = p._ctx(); x.set_line_width(7); [(x.new_sub_path(), x.arc(85, 78, r_, 0, 6.3)) and None for r_ in (62, 40)]; x.stroke(); p.al = np.maximum(p.al, p._arr(s)); over(c, p); put(c, pil(raven(3)), 165, 240, 150); R['ico_lie'] = c
    c = new(); put(c, H('hare'), 150, 296, 270); x = pil(splash(), 0); put(c, x, 158, 250, 128); R['ico_mark'] = c
    c = new(); put(c, pil(trap()), 170, 280, 206); R['ico_trap'] = c
    c = new(); L = pil(lantern()); put(c, L.crop((0, int(L.height * .33), L.width, L.height)), 170, 292, 270); R['ico_lure'] = c
    c = new(); put(c, load('carto'), 122, 268, 250); put(c, B('bear'), 236, 296, 108); p = P(737); arrow(p, [(124, 14), (134, 44), (132, 70)], 13, head=20); R['ico_down'] = over(c, p)
    return R


def portraits(): return {'carto_tracker': cartographer(kind='tracker'), 'carto_lamp': cartographer(kind='lamp')}


def sheet(ims, path, cols=5, cell=(300, 300), bg=(196, 190, 150)):
    rows = (len(ims) + cols - 1) // cols; o = Image.new('RGBA', (cell[0] * cols, cell[1] * rows), (*bg, 255))
    for i, im in enumerate(ims): k = im.copy(); k.thumbnail(cell); o.alpha_composite(k, (i % cols * cell[0] + (cell[0] - k.width) // 2, i // cols * cell[1] + (cell[1] - k.height) // 2))
    o.convert('RGB').save(path, quality=86)


if __name__ == '__main__':
    sheet([pil(p) for p in (trap(), trap(True), lantern(), rbell(), menhir(), heron_fly(0), heron_fly(1), heron_fly(2), ball(0), mound(), track(0), track(1), track(2), splash(), ico_eye(), ico_bite(), ico_crown(), ico_paw())], '/tmp/m1.jpg')
    if not os.path.exists(os.path.join(OUT, 'altar_i.webp')): import places; pil(places.altar()).save(os.path.join(OUT, 'altar_i.webp'))
    sheet(list(cards().values()), '/tmp/m2.jpg', 5, (300, 400)); sheet([*icons().values(), *map(pil, portraits().values())], '/tmp/m3.jpg', 5, (300, 280), (60, 56, 80))
