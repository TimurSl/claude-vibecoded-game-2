"""Ориентиры, алтарь, костёр, осколки, чернила, перо, ворон."""
from paint import *
from heroes import fill, furry, eye
from nature import blob, cloud, tree_round, GREENS, shroom, tuft


def grass_foot(P, x0, x1, y, n=60, col='#5d7034'):
    r = P.rng; ps = []
    for _ in range(n):
        x = x0 + r.random() * (x1 - x0); a = (r.random() - .5) * 8; l = 7 + r.random() * 9
        ps.append(np.array([(x, y), (x + a * .3, y - l * .5), (x + a, y - l)], np.float32))
    s, c = P._ctx(); c.set_line_width(2)
    for q in ps: c.move_to(*map(float, q[0])); c.line_to(*map(float, q[2])); c.stroke()
    P.al = np.maximum(P.al, P._arr(s))
    P.lines(ps, 2.3, col, taper=(.02, .8), k=.9, dry=.1)
    P.lines(ps[::3], 1.0, taper=(.02, .8), k=.7)


BONE, BSH = '#e3d5b4', '#6a5a66'


def whale():
    P = Paint(400, 230, 2, 41); G = 214
    # дальние рёбра
    for i in range(8):
        x = 116 + i * 25; h = 112 * math.sin((i + 1.6) / 10 * 3.0)
        fill(P, [(x, G - h * .92), (x + 13, G - h * .7), (x + 15, G - h * .3), (x + 6, G - 4), (x + 1, G - 4), (x + 7, G - h * .3), (x + 6, G - h * .66), (x - 3, G - h * .84)], '#b9a68c', 6, BSH, line=1.4)
    # позвоночник
    for i in range(19):
        t = i / 18; x = 108 + t * 270; y = G - 118 * math.sin((t * .93 + .16) * 2.72) + 4; s = 11 * (1 - t * .62)
        fill(P, [(x - s, y - s * .6), (x - s * .2, y - s * 1.5), (x + s * .5, y - s * .8), (x + s, y - s * .4), (x + s * .9, y + s * .6), (x - s * .8, y + s * .7)], BONE, s, BSH, line=1.5, gaps=1, n=5)
    for sg in (-1, 1):
        fill(P, [(372, G - 30), (386, G - 34 + sg * 9), (398, G - 38 + sg * 20), (384, G - 26 + sg * 15), (370, G - 22)], BONE, 6, BSH, line=1.5)
    # череп
    sk = [(8, G - 8), (18, G - 44), (52, G - 84), (92, G - 102), (118, G - 92), (126, G - 62), (114, G - 34), (96, G - 26), (62, G - 24), (34, G - 14)]
    m, s = fill(P, sk, BONE, 32, BSH, line=2.4)
    P.hatch(s, -55, 4.6, .9, th=.5)
    fill(P, [(84, G - 64), (98, G - 72), (108, G - 62), (102, G - 48), (88, G - 50)], '#3a2c34', 9, line=1.8, k=1.2)
    fill(P, [(4, G - 2), (40, G - 14), (84, G - 22), (118, G - 34), (124, G - 24), (96, G - 8), (50, G + 1), (14, G + 3)], '#d6c6a2', 10, BSH, line=2)
    P.line([(20, G - 40), (58, G - 62), (96, G - 86)], 1.3); P.line([(26, G - 30), (60, G - 44)], 1.1)
    for i in range(9):
        x = 126 + i * 25; h = 118 * math.sin((i + 1.2) / 10.6 * 3.0)
        m, s = fill(P, [(x, G - h), (x + 15, G - h * .84), (x + 22, G - h * .45), (x + 12, G + 1), (x + 5, G + 1), (x + 12, G - h * .42), (x + 7, G - h * .74), (x - 5, G - h * .9)], BONE, 7, BSH, line=1.8)
    r = P.rng
    for x, y in ((60, G - 78), (150, G - 106), (240, G - 116), (300, G - 84)):
        for k in range(5):
            a = -1.57 + (k - 2) * .4; fill(P, [(x, y), (x + math.cos(a) * 9 - 2, y + math.sin(a) * 9), (x + math.cos(a) * 17, y + math.sin(a) * 17, 1), (x + math.cos(a) * 9 + 3, y + math.sin(a) * 9)], '#7c9046', 4, line=1, n=4)
    grass_foot(P, 6, 392, G + 4, 120)
    return P


def mill():
    P = Paint(260, 330, 2, 43); G = 316
    body = [(92, 132), (168, 126), (178, 190), (190, G - 6), (174, G), (100, G + 1), (74, G - 5), (84, 200)]
    m, s = fill(P, body, '#d8c7a0', 46, '#5a4a62', line=2.5)
    P.hatch(s, -58, 5, 1, th=.52)
    r = P.rng
    for _ in range(34):
        x = 84 + r.random() * 96; y = 150 + r.random() * 158
        w = 9 + r.random() * 8; h = 5 + r.random() * 4
        P.contour([(x, y), (x + w, y + r.random() * 2), (x + w, y + h), (x, y + h)], .9, n=4, k=.6, gaps=2)
    fill(P, [(116, G - 2), (115, G - 50), (130, G - 64), (146, G - 50), (148, G - 2)], '#7a4c30', 12, line=2)
    for x in (124, 132, 140): P.line([(x, G - 54), (x, G - 4)], 1.1)
    fill(P, [(120, 196), (120, 180), (131, 173), (142, 180), (142, 197)], '#e8b04a', 8, '#8a3a24', line=1.8); P.line([(131, 174), (131, 197)], 1.4); P.line([(120, 186), (142, 186)], 1.4)
    roof = [(76, 138), (92, 96), (124, 52), (146, 62), (174, 100), (188, 132), (160, 140), (120, 144)]
    m, s = fill(P, roof, '#a5472f', 34, '#3f2038', line=2.5)
    for k in range(5):
        y = 78 + k * 13
        P.lines(scallops(P, 96 - k * 3, 168 + k * 2, y, 8), 1.2, clip=m, k=.8)
    P.hatch(s, -58, 5, 1, th=.6)
    # рваные крылья
    cx, cy = 126, 112
    for i, a in enumerate((.42, 1.95, 3.60, 5.12)):
        L = 112 if i != 2 else 74
        ca, sa = math.cos(a), math.sin(a); nx, ny = -sa, ca
        pt = lambda u, v: (cx + ca * u + nx * v, cy + sa * u + ny * v)
        sail = [pt(24, 2), pt(L, 2), pt(L - 6, 20), pt(L * .8, 27), pt(L * .62, 22), pt(L * .45, 30), pt(26, 24)]
        fill(P, sail, '#ece0c2', 13, '#6a5a70', line=1.6, k=.4)
        for u in np.linspace(28, L - 6, 6): P.line([pt(u, 0), pt(u + 1, 25)], 1.3)
        P.line([pt(26, 13), pt(L - 4, 13)], 1.1)
        fill(P, [pt(0, -3), pt(L + 4, -2.4), pt(L + 4, 2.4), pt(0, 3)], '#6b4630', 3, line=1.5, n=4)
    fill(P, blob(r, cx, cy, 10, 10, 8, .06), '#8a5c3a', 8, line=1.9)
    grass_foot(P, 62, 204, G + 4, 70)
    return P


def scallops(P, x0, x1, y, w):
    return [np.array([(x, y), (x + w * .5, y + 5), (x + w, y)], np.float32) for x in np.arange(x0, x1, w)]


def stonehead():
    P = Paint(270, 300, 2, 45); G = 286
    pts = [(58, G), (50, 220), (56, 150), (72, 92), (108, 56), (156, 48), (192, 66), (206, 100), (208, 134), (230, 168), (238, 184), (218, 196), (214, 210), (220, 222), (206, 238), (198, 262), (196, G)]
    m, s = fill(P, pts, '#a89c8c', 70, '#3e3f58', ((.36, .32), (.6, .4)), line=2.8, flow=1.1)
    P.hatch(s, -56, 5, 1.05, th=.5, cross=True)
    P.wash(m, '#6f8a5a', .45, edge=0, flow=2, grad=((0, 200), (0, G), 0, 1.2), warp=6)
    fill(P, [(148, 132), (172, 120), (196, 126), (190, 142), (164, 146)], '#4a4452', 9, line=2.2, k=1)
    fill(P, [(138, 122), (166, 106), (204, 112), (206, 122), (172, 118), (146, 132)], '#a89c8c', 8, '#3e3f58', line=2.2)
    P.line([(206, 134), (222, 166), (236, 184), (214, 190), (202, 186)], 2.6)
    P.line([(218, 204), (196, 208), (178, 204)], 2.8); P.line([(212, 222), (196, 224)], 1.7)
    fill(P, [(92, 134), (108, 126), (118, 142), (114, 168), (100, 174), (90, 158)], '#978b7e', 11, '#3e3f58', line=2.2); P.line([(98, 138), (108, 146), (104, 164)], 1.6)
    for q in ([(74, 96), (88, 118), (80, 142), (90, 160)], [(150, 50), (146, 72), (156, 88), (150, 104)], [(60, 200), (82, 212), (92, 236), (112, 246)], [(180, 240), (166, 252), (170, 270)]):
        P.line(q, 2, wob=.9)
    r = P.rng
    ms = [(66, 104), (92, 62), (130, 44), (170, 44), (196, 62), (200, 80), (178, 70), (160, 84), (140, 70), (120, 88), (102, 82), (86, 108), (76, 126)]
    mm, _ = fill(P, ms, '#8a9a45', 18, '#33492f', line=1.4)
    p2 = [(76 + r.random() * 116, 0) for _ in range(90)]; p2 = [(x, np.interp(x, [70, 100, 140, 190], [98, 66, 50, 58]) + r.random() * 18) for x, _ in p2]
    P.dabs(p2, 3.8, '#6d8038', .6); P.dabs(p2[::2], 3.2, '#b5bf5e', .6, base=True)
    for i in range(7):  # плющ
        x, y = 62 + r.random() * 34, 140 + i * 18
        P.dabs([(x + r.random() * 16, y + r.random() * 12) for _ in range(6)], 4.6, '#5a7a3c', .8, base=True)
    grass_foot(P, 40, 214, G + 4, 80)
    return P


def ship():
    P = Paint(380, 330, 2, 47); G = 312
    for x0, y0, x1, y1, w in ((196, 206, 176, 30, 6), (282, 200, 300, 96, 5)):
        fill(P, [(x0 - w, y0), (x0 + w, y0), (x1 + w * .5, y1), (x1 - w * .5, y1)], '#7a5638', 5, line=2, n=5)
    for y, l, a in ((70, 58, -.12), (120, 72, -.1)):
        fill(P, [(182 - l, y - l * a), (182 + l, y + l * a - 1), (182 + l, y + l * a + 4), (182 - l, y - l * a + 5)], '#6b4630', 3, line=1.5, n=4)
    sail = [(122, 80), (180, 73), (238, 66), (246, 110), (232, 134, 1), (224, 116), (210, 140, 1), (196, 122), (180, 152, 1), (164, 126), (146, 148, 1), (130, 122)]
    m, s = fill(P, sail, '#e6d8b6', 34, '#6a5570', line=2, k=.55); P.hatch(s, -60, 5, .9, th=.5)
    for x in (150, 180, 210): P.line([(x, 76), (x + 3, 104), (x, 124)], 1, k=.6)
    P.lines([spline([(178, 32), (120, 100), (70, 196)], False, 8), spline([(178, 32), (238, 92), (298, 98)], False, 8), spline([(300, 98), (330, 150), (352, 196)], False, 8)], 1.5)
    fill(P, [(178, 30), (206, 22), (232, 34, 1), (212, 38), (230, 48, 1), (200, 48), (177, 42)], '#b5402c', 9, line=1.7)
    hull = [(22, 186), (60, 206), (130, 216), (220, 214), (300, 200), (356, 168), (366, 178), (346, 236), (312, 286), (250, G), (150, G + 1), (84, 292), (44, 246)]
    m, s = fill(P, hull, '#96694a', 52, '#33203a', line=2.7); P.hatch(s, -58, 5, 1, th=.6)
    for k in range(6):
        y = 220 + k * 16; P.line([(34 + k * 9, y - 14 + k), (130, y + 4), (240, y + 2), (354 - k * 8, y - 26 + k * 2)], 1.6, clip=m, wob=.7)
    r = P.rng
    for _ in range(24):
        x = 60 + r.random() * 260; y = 222 + r.random() * 74; P.line([(x, y), (x + 1, y + 12)], 1.2, clip=m)
    fill(P, [(148, 246), (166, 236), (200, 242), (214, 262), (196, 290), (164, 288), (150, 272)], '#241a24', 14, line=2.4, k=1.3)
    for a, b in (((150, 252), (176, 258)), ((212, 262), (186, 268)), ((166, 286), (174, 266))): P.line([a, b], 5, '#7a5638', taper=(0, .4))
    P.line([(20, 184), (60, 202), (130, 211), (220, 209), (300, 195), (358, 164)], 6, '#7a5638', taper=(.02, .02)); P.line([(20, 187), (60, 206), (130, 215), (220, 213), (300, 199), (358, 168)], 1.8)
    fill(P, [(350, 172), (352, 148), (366, 134), (378, 140), (374, 152), (364, 160), (364, 178)], '#c79a4a', 9, line=1.9)
    grass_foot(P, 60, 330, G + 6, 110)
    return P


def oak():
    P = Paint(340, 380, 2, 49); r = P.rng; G = 364
    tr = [(118, G), (134, 316), (132, 250), (116, 206), (134, 196), (152, 214), (166, 180), (186, 180), (196, 212), (222, 190), (234, 204), (212, 250), (214, 312), (236, G), (204, G - 6), (172, G + 2), (146, G - 6)]
    m, s = fill(P, tr, '#8b6a4c', 40, '#38283a', line=2.7); P.hatch(s, -70, 4.6, 1, th=.5)
    for _ in range(46):
        x = 134 + r.random() * 78; y = 216 + r.random() * 140; P.line([(x, y), (x + (r.random() - .5) * 5, y - 14), (x + (r.random() - .5) * 6, y - 26)], 1.2, clip=m, k=.8)
    fill(P, [(154, G - 4), (152, 322), (160, 302), (174, 294), (188, 302), (196, 322), (194, G - 5)], '#9c4a30', 16, '#3a1c2a', line=2.4)
    for x in (163, 174, 185): P.line([(x, 304), (x, G - 6)], 1.2)
    fill(P, blob(r, 187, 334, 3, 3, 6, .05), '#e0b04a', 3, line=1.2)
    fill(P, [(160, 262), (162, 246), (173, 240), (184, 247), (185, 263)], '#f0bd56', 8, '#a04a24', line=2); P.line([(173, 241), (173, 263)], 1.4); P.line([(161, 253), (185, 253)], 1.4)
    fill(P, [(204, 232), (230, 225), (252, 229), (252, 234), (230, 232), (206, 243)], '#7a5a42', 4, line=1.6, n=5); P.line([(247, 232), (247, 238)], 1.8)
    fill(P, [(238, 240), (247, 236), (256, 241), (254, 258), (240, 258)], '#f0bd56', 8, '#a04a24', line=1.7); P.line([(237, 240), (257, 241)], 2.2)
    bl = [(76, 150, 46), (124, 104, 50), (186, 78, 56), (246, 112, 50), (276, 164, 40), (216, 150, 46), (150, 156, 48), (96, 186, 32), (258, 192, 30), (184, 122, 46)]
    bl.sort(key=lambda b: -b[1] + b[2] * .3); cols = GREENS[1]
    for bx, by, br in bl:
        c = cloud(r, bx, by, br, br * .78, int(8 + br / 6)); m = P.warp(P.poly(c), .6); P.base(m, 0)
        P.wash(m, cols[0], .55, edge=.3, flow=1.1, warp=0); P.wash(m, '#c9c265', .45, edge=0, grad=((bx + br * .2, by + br * .1), (bx - br * .6, by - br * .8), 0, .95))
        l = P.form(m, br * .95); P.glaze(m, l, cols[2], ((.3, .32), (.52, .38)), warp=2.6); P.glaze(m, l, cols[4], ((.78, .4),), warp=2.6)
        pts = [(bx + math.cos(t) * br * q, by + math.sin(t) * br * .78 * q) for t, q in ((r.random() * 6.28, math.sqrt(r.random())) for _ in range(70))]
        P.dabs([p for p in pts if (p[0] - bx) * .5 + p[1] - by > 0], 3.2, cols[2], .55)
        P.contour(c, 2.1, gaps=5, taper=(.1, .2), wob=.8); P.hatch(l, -58, 4.4, .9, th=.62, k=.6)
    grass_foot(P, 100, 252, G + 6, 70)
    return P


def teapot():
    P = Paint(340, 270, 2, 51); r = P.rng; G = 254
    P.line([(246, 124), (292, 112), (312, 150), (288, 196), (242, 200)], 17, '#8a4a34', taper=(.01, .01), wob=.15)
    s_, c = P._ctx(); q = spline([(246, 124), (292, 112), (312, 150), (288, 196), (242, 200)], False, 10); c.set_line_width(18); c.move_to(*map(float, q[0])); [c.line_to(*map(float, z)) for z in q[1:]]; c.stroke()
    hm = P._arr(s_); P.a *= (1 - hm)[..., None]; P.al = np.maximum(P.al, hm); P.wash(hm, '#a8553c', .85, warp=.4); P.glaze(hm, P.form(hm, 9), '#40203a'); P.contour(np.concatenate([q + [-3, -9], (q + [3, 9])[::-1]]), 0.01)
    e = cv2.Canny((hm * 255).astype(np.uint8), 50, 150); P.a = np.maximum(P.a, (cv2.GaussianBlur(e.astype(np.float32) / 255, (0, 0), 1.1) * 1.8).clip(0, 1)[..., None] * absorb(INK))
    fill(P, [(100, 178), (64, 160), (44, 118), (22, 92), (34, 80), (54, 92), (74, 124), (104, 136)], '#a8553c', 16, '#40203a', line=2.5)
    b = [(92, 174), (98, 122), (134, 90), (186, 84), (232, 104), (254, 150), (244, 204), (210, G - 4), (130, G - 2), (102, 220)]
    m, s = fill(P, b, '#b8603f', 66, '#40203a', ((.36, .32), (.6, .4)), line=2.8); P.hatch(s, -56, 5, 1, th=.52)
    # роспись
    band = P.shape([(90, 158), (170, 176), (258, 152), (256, 184), (172, 210), (92, 192)]) * m; P.lift(P.warp(band, 1), .8); P.wash(band, '#e7d6ae', .4)
    P.wash(band * np.clip(s, 0, 1), '#5a4668', .7, edge=0)
    P.line([(92, 160), (170, 177), (254, 154)], 2, clip=m); P.line([(94, 192), (172, 209), (250, 184)], 2, clip=m)
    for i in range(7):
        x = 110 + i * 22; y = 178 + 8 * math.sin((i + .5) / 7 * 3.14) + 3
        P.dabs([(x + math.cos(t) * 5, y + math.sin(t) * 5) for t in np.linspace(0, 6.28, 6)[:-1]], 4, '#3f6f8f', .9); P.dabs([(x, y)], 2.4, '#d8922f', 1)
    fill(P, [(124, 98), (136, 78), (164, 68), (196, 72), (214, 90), (204, 104), (160, 108)], '#c26a46', 16, '#40203a', line=2.3)
    fill(P, [(158, 70), (156, 54), (168, 46), (180, 54), (178, 70)], '#e0b04a', 8, '#6a2a2a', line=2)
    P.line([(140, 116), (132, 132), (142, 150), (134, 160)], 1.8, wob=.9); P.line([(224, 126), (214, 140), (224, 156)], 1.6, wob=.9)
    P.dabs([(100 + r.random() * 130, G - 26 + r.random() * 20) for _ in range(46)], 4.4, '#6d8038', .7, base=True)
    fill(P, [(196, 90), (190, 70), (200, 78), (206, 60, 1), (210, 78), (222, 68, 1), (214, 90)], '#7c9046', 6, line=1.3)
    grass_foot(P, 86, 262, G + 6, 80)
    return P


def bell():
    P = Paint(250, 300, 2, 53); r = P.rng; G = 286
    for x0, x1 in ((40, 66), (210, 184)):
        fill(P, [(x0 - 9, G), (x1 - 8, 46), (x1 + 8, 44), (x0 + 10, G)], '#7a5638', 9, line=2.3, n=5)
        for _ in range(10): t = r.random(); P.line([(x0 + (x1 - x0) * t, G - (G - 46) * t), (x0 + (x1 - x0) * (t + .08), G - (G - 46) * (t + .08))], 1.1)
    fill(P, [(38, 58), (124, 46), (214, 56), (214, 72), (124, 63), (38, 74)], '#8a6240', 8, line=2.4)
    fill(P, [(26, 50), (124, 12), (226, 48), (214, 56), (124, 28), (38, 58)], '#5f7a5a', 8, '#22363f', line=2.3)
    b = [(108, 84), (124, 70), (142, 84), (156, 116), (166, 168), (186, 200), (178, 210), (124, 216), (70, 211), (62, 201), (84, 168), (92, 116)]
    m, s = fill(P, b, '#b98a3c', 44, '#3f2c3c', ((.34, .32), (.58, .42)), line=2.8); P.hatch(s, -58, 4.6, 1, th=.5)
    P.wash(m, '#5f9a8a', .22, edge=.1, flow=2, warp=5)
    for y, w in ((108, 34), (118, 37), (180, 52), (190, 58)): P.line([(124 - w, y), (124, y + 6), (124 + w, y)], 1.8, clip=m)
    for i in range(5): x = 98 + i * 13; P.contour([(x, 142), (x + 4, 134), (x + 8, 142), (x + 4, 158)], 1.4, n=6)
    fill(P, blob(r, 124, 224, 11, 11, 8, .06), '#6a4a3a', 9, line=2); P.line([(118, 68), (112, 60), (124, 54), (136, 60), (130, 70)], 4.5, '#5b3b2c')
    P.line([(150, 176), (146, 190), (154, 202), (150, 213)], 2.2, wob=1)
    P.lines([spline([(124, 234), (128, 256), (122, 276)], False, 8)], 3, '#a08a5a'); 
    grass_foot(P, 20, 232, G + 6, 80)
    return P


def shrooms():
    P = Paint(280, 270, 2, 55); r = P.rng; G = 256
    for x, h, w, col in ((196, 130, 58, '#c98f3a'), (62, 98, 44, '#a5472f'), (128, 206, 92, '#b5402c')):
        t = G - h
        st = [(x - w * .13, t + 24), (x + w * .13, t + 24), (x + w * .12, G - h * .35), (x + w * .24, G + 2), (x, G + 5), (x - w * .26, G + 2), (x - w * .14, G - h * .35)]
        m, s = fill(P, st, '#e4d3ac', w * .22, '#5f4a64', line=2.4, k=.55); P.hatch(s, -75, 4, .9, th=.45)
        und = [(x - w * .86, t + 26), (x, t + 14), (x + w * .86, t + 26), (x + w * .5, t + 42), (x, t + 46), (x - w * .5, t + 42)]
        m, _ = fill(P, und, '#cbb48c', 14, '#4a3450', line=1.8)
        P.lines([spline([(x + u * w * .16, t + 22), (x + u * w * .5, t + 34), (x + u * w * .8, t + 32)], False, 4) for u in np.linspace(-1, 1, 21)], 1.1, clip=m, k=.8)
        cap = [(x - w, t + 28), (x - w * .92, t + 2), (x - w * .56, t - 24 - w * .1), (x, t - 36 - w * .16), (x + w * .56, t - 24 - w * .1), (x + w * .92, t + 2), (x + w, t + 28), (x + w * .5, t + 20), (x, t + 17), (x - w * .5, t + 20)]
        m, s = fill(P, cap, col, w * .6, '#3a1c38', ((.34, .32), (.58, .42)), line=2.7, k=.95); P.hatch(s, -56, 5, 1, th=.6)
        for i in range(int(w / 7)):
            a = r.random() * 3.14; q = .25 + r.random() * .6; X = x - math.cos(a) * w * .85 * q; Y = t + 12 - math.sin(a) * (36 + w * .12) * q
            z = w * (.05 + r.random() * .07); b = blob(r, X, Y, z * 1.2, z * .8, 7, .2); mm = P.shape(b) * m; P.lift(mm, .9); P.wash(mm, '#8a6a7a', .25); P.contour(b, 1.2, gaps=2, n=5)
    fill(P, [(116, G - 2), (116, G - 30), (126, G - 40), (137, G - 30), (138, G - 2)], '#6f4a34', 8, line=1.9); fill(P, blob(r, 128, G - 74, 8, 8, 8, .05), '#f0bd56', 7, '#a04a24', line=1.8)
    P.line([(128, G - 82), (128, G - 66)], 1.2); P.line([(120, G - 74), (136, G - 74)], 1.2)
    grass_foot(P, 40, 240, G + 6, 90)
    return P


def altar():
    P = Paint(260, 210, 2, 57); r = P.rng; G = 196
    for y, w, h, c in ((G - 2, 116, 30, '#9c9184'), (G - 28, 92, 28, '#aca092'), (G - 54, 66, 40, '#b8ac9c')):
        b = [(130 - w, y - h * .5), (130 - w * .7, y - h), (130, y - h * 1.12), (130 + w * .7, y - h), (130 + w, y - h * .5), (130 + w * .96, y - 2), (130 + w * .5, y + 6), (130, y + 8), (130 - w * .5, y + 6), (130 - w * .96, y - 2)]
        m, s = fill(P, b, c, 26, '#3e3f58', line=2.4, flow=1.1); P.hatch(s, -56, 4.6, .95, th=.48)
        top = P.shape([(130 - w * .97, y - h * .5), (130 - w * .7, y - h * .98), (130, y - h * 1.1), (130 + w * .7, y - h * .98), (130 + w * .97, y - h * .5), (130 + w * .5, y - h * .22), (130, y - h * .14), (130 - w * .5, y - h * .22)]) * m
        P.lift(top, .35); P.line([(130 - w * .97, y - h * .48), (130 - w * .5, y - h * .2), (130, y - h * .12), (130 + w * .5, y - h * .2), (130 + w * .97, y - h * .48)], 1.8)
        for _ in range(5):
            x = 130 + (r.random() - .5) * w * 1.7; P.line([(x, y - h * .16), (x + 2, y - 2), (x - 1, y + 5)], 1.4, clip=m)
        P.dabs([(130 + (r.random() - .5) * w * 1.9, y - r.random() * 7) for _ in range(20)], 3.6, '#7a8c40', .7, base=False)
    # чаша-роза ветров
    cx, cy = 130, 112
    pl = P.shape([(cx + math.cos(t) * 52, cy + math.sin(t) * 19) for t in np.linspace(0, 6.283, 17)[:-1]]); P.base(pl, .3); P.wash(pl, '#4a5268', .9, edge=.6); P.contour([(cx + math.cos(t) * 52, cy + math.sin(t) * 19) for t in np.linspace(0, 6.283, 17)[:-1]], 2.4)
    for i in range(8):
        a = i / 8 * 6.283; L = 1 if i % 2 == 0 else .62
        p = [(cx + math.cos(a) * 46 * L, cy + math.sin(a) * 16.5 * L, 1), (cx + math.cos(a + .4) * 11, cy + math.sin(a + .4) * 4, 1), (cx, cy, 1), (cx + math.cos(a - .4) * 11, cy + math.sin(a - .4) * 4, 1)]
        fill(P, p, '#e0b04a' if i % 2 == 0 else '#c98a4a', 4, line=1.2, n=3, gaps=1)
    for sx in (-1, 1):
        x = 130 + sx * 92
        b = [(x - 13, G - 2), (x - 10, 80), (x - 4, 64), (x + 6, 60), (x + 12, 74), (x + 14, G - 2)]
        m, s = fill(P, b, '#a89c8c', 14, '#3e3f58', line=2.4, flow=1.1); P.hatch(s, -56, 4.4, .95, th=.45)
        P.contour([(x - 4, 96), (x + 2, 86), (x + 8, 96), (x + 2, 108)], 1.6, n=5); P.line([(x + 2, 116), (x + 2, 138)], 1.6); P.line([(x - 4, 126), (x + 8, 124)], 1.6)
        P.dabs([(x - 8 + r.random() * 18, 60 + r.random() * 9) for _ in range(12)], 3.6, '#7a8c40', .8, base=True)
    grass_foot(P, 14, 246, G + 6, 80)
    return P


def fire(i):
    P = Paint(110, 130, 2.5, 60); G = 120
    r0 = np.random.default_rng(5)
    for a, b in (((24, G - 4), (82, G - 18)), ((86, G - 4), (28, G - 18)), ((40, G), (66, G - 22))):
        d = 6
        fill(P, [(a[0], a[1] - d), (b[0], b[1] - d + 2), (b[0] + 2, b[1] + d - 2), (a[0], a[1] + 3)], '#6b4430', 6, line=1.9, n=6)
    t = i / 6 * 6.283
    for w, h, c, k in ((30, 92, '#d8532a', 0), (21, 68, '#ec9a30', 1), (11, 40, '#fbe08a', 2)):
        s = lambda p: math.sin(t + p + k)
        f = [(55 - w, G - 22), (55 - w * .95 + 3 * s(0), G - 22 - h * .35), (55 - w * .5 + 5 * s(1), G - 22 - h * .52), (55 - w * .4 + 7 * s(2), G - 22 - h * .86, 1), (55 - w * .02 + 3 * s(1.6), G - 22 - h * .62), (55 + w * .16 + 8 * s(2.6), G - 22 - h * (1 + .08 * s(1)), 1), (55 + w * .42 + 4 * s(3.4), G - 22 - h * .56), (55 + w * .8 + 6 * s(4.2), G - 22 - h * .7, 1), (55 + w * .95 + 2 * s(5), G - 22 - h * .3), (55 + w * .7, G - 20), (55, G - 14), (55 - w * .7, G - 18)]
        m = P.shape(f, 8); P.base(m, .4); P.wash(m, c, .85, edge=.5, warp=.8, flow=.9)
        if k < 2: P.contour(f, 1.5, '#7a2418' if k == 0 else '#b5501e', gaps=5, n=8)
    r = np.random.default_rng(i)
    for _ in range(5): x, y = 30 + r.random() * 50, 4 + r.random() * 50; P.dabs([(x, y)], 2, '#f0a030', .9, base=True)
    for x in (20, 34, 50, 66, 82, 92):
        b = blob(r0, x, G + 1, 9, 6.5, 7, .18); m, s = fill(P, b, '#978c80', 6, '#3e3f58', line=1.6)
    return P


def shard(i):
    P = Paint(90, 110, 3, 70 + i); r = P.rng
    ol = [[(44, 6, 1), (66, 30), (74, 60, 1), (58, 84), (40, 102, 1), (26, 74), (16, 52, 1), (30, 34)],
          [(30, 8, 1), (58, 20), (80, 26, 1), (70, 56), (66, 92, 1), (44, 82), (18, 78, 1), (26, 44)],
          [(50, 6, 1), (62, 40), (82, 48, 1), (64, 66), (54, 104, 1), (38, 74), (12, 66, 1), (34, 44)]][i]
    m, s = fill(P, ol, ['#e0a63a', '#d9943a', '#e5b550'][i], 22, '#7a2f3a', ((.4, .32), (.66, .4)), line=2.6)
    cx, cy = 45, 55
    P.line([ol[0][:2], (cx, cy), ol[4][:2]], 1.7); P.line([ol[2][:2], (cx, cy), ol[6][:2]], 1.7)
    d = P.shape([ol[0], ol[2], (cx, cy, 1)], 3) * m; P.wash(d, '#7a3a34', .45, edge=.2)
    d = P.shape([ol[4], ol[6], (cx, cy, 1)], 3) * m; P.wash(d, '#fff0b8', .2)
    P.contour([(cx + math.cos(t) * 9, cy + math.sin(t) * 9) for t in np.linspace(0, 6.28, 9)[:-1]], 1.6); g = P.shape([(cx + math.cos(t) * 8, cy + math.sin(t) * 8) for t in np.linspace(0, 6.28, 9)[:-1]]); P.lift(g, 1); P.wash(g, ['#c0402f', '#3f7f8f', '#5f8a4c'][i], 1)
    P.lift(P.shape([(36, 26), (42, 20), (44, 28), (38, 36)]) * m, .75)
    return P


def inkpot():
    P = Paint(90, 100, 3, 77); G = 92
    b = [(20, G - 34), (30, G - 50), (36, G - 60), (56, G - 60), (62, G - 50), (72, G - 34), (74, G - 10), (62, G), (30, G), (18, G - 10)]
    m, s = fill(P, b, '#9fc0c4', 26, '#22304a', line=2.6, k=.6)
    ink = P.shape([(19, G - 32), (46, G - 28), (73, G - 33), (74, G - 10), (62, G - 1), (30, G - 1), (19, G - 10)]) * m; P.wash(ink, '#232445', 1.6, edge=.4)
    P.lift(P.shape([(26, G - 30), (30, G - 40), (33, G - 30), (28, G - 14)]), .8)
    fill(P, [(32, G - 60), (32, G - 72), (60, G - 72), (60, G - 60)], '#b98a5a', 7, line=2.2, n=5); fill(P, [(30, G - 58), (46, G - 55), (62, G - 58), (62, G - 63), (30, G - 63)], '#c0402f', 4, line=1.6)
    lb = [(30, G - 26), (62, G - 27), (63, G - 10), (31, G - 9)]; fill(P, lb, '#efe2c0', 7, line=1.5, n=4, k=.4); P.line([(36, G - 20), (44, G - 22), (50, G - 18), (57, G - 21)], 1.6); P.line([(37, G - 14), (54, G - 15)], 1.3)
    return P


def quill():
    """Исполинское перо, которым картограф рисует мир."""
    P = Paint(330, 620, 2, 79); r = P.rng
    ax = lambda t: (28 + 170 * t ** 1.15 + 60 * t ** 3, 606 - 580 * t)       # ось от кончика вверх
    R_, L_ = [], []
    for i in range(23):
        t = .26 + .74 * i / 22; x, y = ax(t); w = 58 * math.sin(min(1, (t - .24) / .5) * 1.57) * (1 - max(0, t - .72) ** 1.4 * 4.6) + 3
        n = (r.random() - .5) * 8; sh = 1 if r.random() < .3 else 0
        R_.append((x + w * .8 + n, y + w * .42, sh)); L_.append((x - w + n, y + w * .1 - 6, sh))
    pts = L_ + [(ax(1)[0] + 12, 14, 1)] + R_[::-1]
    m, s = fill(P, pts, '#e9ddc3', 40, '#5d5676', ((.4, .3), (.66, .36)), line=2.3, k=.5, n=5)
    P.wash(m, '#8a4a34', .8, edge=.2, grad=((0, 240), (0, 40), 0, 1.1), flow=1.2); P.wash(m, '#3a2838', .7, edge=.1, grad=((0, 120), (0, 20), 0, 1.1))
    bs = []
    for i in range(230):
        t = .27 + .72 * r.random(); x, y = ax(t); sg = 1 if r.random() < .5 else -1; w = 60 * (1 if sg < 0 else .85)
        bs.append(spline([(x, y), (x + sg * w * .5, y - 2 - w * .32), (x + sg * w, y - w * .25 - 6)], False, 6))
    P.lines(bs, 1.05, clip=m, k=.7, taper=(.05, .4))
    for t, sg in ((.42, 1), (.55, -1), (.7, 1), (.36, -1), (.82, -1)):
        x, y = ax(t); cut = P.shape([(x + sg * 22, y - 12, 1), (x + sg * 90, y - 26, 1), (x + sg * 90, y - 10, 1)], 3); P.al *= (1 - cut); 
    q = np.array([ax(t) for t in np.linspace(.03, .98, 40)], np.float32)
    P.lines([q], 11, '#4a3a34', taper=(.0, .8), wob=.1); s_, c = P._ctx(); c.set_line_width(10); c.move_to(*map(float, q[0])); [c.line_to(*map(float, z)) for z in q[1:16]]; c.stroke(); P.al = np.maximum(P.al, P._arr(s_))
    P.lines([q + [-1.5, 0]], 5, '#e8d8b0', k=0, taper=(0, .8)); hl = P._ctx()
    s2, c = P._ctx(); c.set_line_width(4); c.move_to(*map(float, q[0] + [-1, 0])); [c.line_to(*map(float, z + [-1, 0])) for z in q[1:34]]; c.stroke(); P.lift(P._arr(s2), .7, '#e0cfa6')
    nib = [(8, 614, 1), (16, 584), (26, 562), (38, 556), (42, 570), (34, 592)]
    fill(P, nib, '#c79a4a', 9, '#4a2434', line=2.4); P.line([(9, 612), (28, 576)], 1.7); dk = P.shape([(8, 614, 1), (14, 592), (28, 588), (30, 598)], 5); P.wash(dk, '#15121f', 1.8)
    return P


def raven(i):
    P = Paint(200, 170, 2, 83); r = P.rng
    a = [-34, 4, 34, 6][i]
    K, KS = '#3a3f5a', '#100e1c'
    def wing(far):
        x, y = (96, 84) if far else (88, 86); L = 84; c = math.radians(-90 - 20 + a) if False else math.radians(-125 + a * 1.5 + (14 if far else 0))
        ca, sa = math.cos(c), math.sin(c); nx, ny = -sa, ca; sg = -1 if sa < 0 else -1
        pt = lambda u, v: (x + ca * u + nx * v * sg, y + sa * u + ny * v * sg)
        out = [pt(-6, 10), pt(L * .3, 13), pt(L * .7, 10), pt(L, 0, ) + (1,)]
        for k in range(6):
            u = L * (.98 - k * .15); out += [pt(u - 4, -16 - k * 3) + (1,), pt(u - 11, -8 - k * 2)]
        out.append(pt(0, -18))
        fill(P, out, '#2c3048' if far else K, 14, KS, line=2, n=5)
        for k in range(6): P.line([pt(L * (.9 - k * .14), 2), pt(L * (.94 - k * .15) - 6, -14 - k * 2.4)], 1.1, '#0d0b16')
    wing(True)
    fill(P, [(40, 96), (14, 88, 1), (6, 98, 1), (12, 104, 1), (8, 112, 1), (44, 110)], K, 9, KS, line=2)
    m, s = fill(P, [(36, 100), (58, 84), (92, 76), (122, 74), (134, 84), (128, 98), (104, 112), (70, 118), (46, 114)], K, 20, KS, line=2.2)
    furry(P, m, s, lambda x, y: math.pi * .95, 90, '#0d0b16', (6, 11), .1)
    fill(P, [(116, 78), (122, 62), (138, 56), (152, 62), (154, 76), (144, 88), (126, 92)], K, 15, KS, line=2.1)
    fill(P, [(150, 64), (166, 66), (180, 76, 1), (164, 78), (150, 78)], '#23202c', 6, line=1.8); P.line([(151, 72), (172, 74)], 1.4)
    e = P.shape(blob(r, 142, 69, 3.2, 3.2, 7, .02)); P.lift(e, 1); P.wash(e, '#f0c050', .8, warp=0)
    fill(P, [(76, 116), (100, 114), (104, 132), (82, 135)], '#f2e6c6', 9, '#7a5a5a', line=1.7, k=.3, n=5); P.line([(82, 122), (96, 121)], 1.2); P.line([(84, 128), (94, 127)], 1.2); P.line([(88, 114), (90, 134)], 2.4, '#c0402f')
    wing(False)
    return P


def plank(i):
    P = Paint(120, 30, 3, 90 + i); r = P.rng
    b = [(4, 6 + r.random() * 3, 1), (60, 4 + r.random() * 2), (116, 5 + r.random() * 4, 1), (117, 23 + r.random() * 3, 1), (60, 25 + r.random() * 2), (3, 24 + r.random() * 3, 1)]
    m, s = fill(P, b, ['#a57a50', '#96694a', '#b0885a'][i], 11, '#4a2c34', line=2.2, n=6)
    for _ in range(9): y = 7 + r.random() * 16; x = 8 + r.random() * 60; P.line([(x, y), (x + 20, y + 1.4), (x + 40, y - .6)], 1.0, clip=m)
    for x in (12, 108): P.dabs([(x, 14)], 2, INK, 1.6)
    return P


def cross():
    P = Paint(110, 110, 3, 95)
    for q in ([(16, 18), (46, 48), (60, 60), (94, 92)], [(92, 14), (66, 44), (48, 62), (18, 94)]):
        P.lines([spline(q, False, 12)], 13, '#b5321f', taper=(.12, .25), wob=.7, dry=.5, k=1); s, c = P._ctx(); c.set_line_width(12); z = spline(q, False, 12); c.move_to(*map(float, z[0])); [c.line_to(*map(float, t)) for t in z[1:]]; c.stroke()
        P.al = np.maximum(P.al, P._arr(s) * np.clip(P.a.max(2) * 3, 0, 1))
    return P


def blot(i, col='#17131f'):
    P = Paint(140, 140, 2, 100 + i); r = P.rng
    pts = []
    n = 15
    for k in range(n):
        a = k / n * 6.283; q = 30 + r.random() * 12 + (22 * r.random() if k % 3 == 0 else 0); pts.append((70 + math.cos(a) * q, 70 + math.sin(a) * q))
    m = P.shape(pts); s, c = P._ctx()
    for _ in range(12):
        a = r.random() * 6.283; q = 44 + r.random() * 22; c.new_sub_path(); c.arc(70 + math.cos(a) * q, 70 + math.sin(a) * q, 1 + r.random() * 4, 0, 6.3); c.fill()
    m = np.maximum(m, P._arr(s)); P.base(m, .8); P.wash(m, col, 1.7, edge=.5); return P


def puff(i):
    P = Paint(100, 90, 2, 110 + i); r = P.rng
    for x, y, q in ((34, 56, 20), (64, 58, 22), (50, 38, 22)):
        c = cloud(r, x, y, q, q * .8, 7); m = P.poly(c); P.base(m, 0); P.wash(m, '#c9b48c', .35, edge=.7); P.glaze(m, P.form(m, q), '#7a6a72', ((.5, .3),)); P.contour(c, 1.4, gaps=5)
    return P


def bang():
    P = Paint(60, 110, 3, 120)
    fill(P, [(20, 10), (40, 8), (44, 24), (34, 72), (26, 72), (16, 26)], '#c0321f', 12, '#5a1428', line=2.4, k=1); fill(P, [(22, 86), (32, 80), (40, 90), (32, 102), (22, 98)], '#c0321f', 8, '#5a1428', line=2.2, k=1); return P


def heart(full=True):
    P = Paint(90, 84, 3, 121)
    h = [(45, 78, 1), (20, 56), (8, 32), (18, 12), (34, 12), (45, 26, 1), (56, 12), (72, 11), (82, 30), (72, 55)]
    if full:
        fill(P, h, '#c23a2c', 24, '#4a1030', line=2.8, k=.95); P.lift(P.shape([(20, 30), (24, 20), (32, 20), (26, 32)]), .75)
    else:
        m = P.shape(h); P.base(m); P.wash(m, '#8a7a72', .35, edge=.6); P.contour(h, 2.2, gaps=7)
    return P


LAND = [('whale', whale), ('mill', mill), ('head', stonehead), ('ship', ship), ('oak', oak), ('teapot', teapot), ('bell', bell), ('shrooms', shrooms), ('altar', altar)]

if __name__ == '__main__':
    import time
    t = time.time()
    preview([f().rgba(3) [::2, ::2] for _, f in LAND], '/tmp/land.png', cols=3)
    ims = [fire(0), fire(2), shard(0), shard(1), shard(2), inkpot(), raven(0), raven(1), raven(2), cross(), blot(0), blot(1), puff(0), bang(), heart(), heart(False), plank(0), plank(1)]
    preview([resize_rgba(p.rgba(2.5), (p.w * 3 // 2, p.h * 3 // 2)) for p in ims], '/tmp/items.png', cols=6)
    preview([quill().rgba(3)], '/tmp/quill.png')
    print(time.time() - t)
