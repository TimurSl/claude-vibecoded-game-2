"""Большие листы: пергамент карты, стол, заголовок, текстуры земли, иконки инструментов."""
import os
from paint import *
from heroes import fill
from nature import tuft, tree_round, GREENS, mountain, tree_spruce

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'fonts', 'kurale-cyrillic-400-normal.woff2')


def wrap_noise(rng, n, cell, octv=4, gain=.55):
    out = np.zeros((n, n), np.float32); amp = 1; tot = 0
    for _ in range(octv):
        k = max(2, int(round(n / cell)))
        g = rng.random((k, k)).astype(np.float32); g = np.pad(g, 3, mode='wrap')
        s = n / k
        big = cv2.resize(g, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC); o = int(round(3 * s))
        out += amp * cv2.resize(big, (int(round(k * s)) + 2 * o,) * 2)[o:o + n, o:o + n]; tot += amp; amp *= gain; cell /= 2
    out /= tot
    return (out - out.min()) / (out.max() - out.min())


def ground(n=1024):
    """R — пятна акварели, G — штрихи пером, B — зерно, A — вторые пятна с кромкой."""
    r = np.random.default_rng(4)
    a = wrap_noise(r, n, 210, 5); b = wrap_noise(r, n, 5, 2)
    c = wrap_noise(r, n, 150, 4)
    # акварельные кромки: контуры уровней шума темнее
    ed = np.zeros_like(c)
    for l in (.38, .5, .62): ed += np.exp(-np.abs(c - l) / .006) * .5 + np.exp(-np.maximum(0, c - l) / .03) * (c > l) * .3
    c2 = np.clip(c * .55 + ed * .5, 0, 1)
    s = cairo.ImageSurface(cairo.FORMAT_A8, n, n); x = cairo.Context(s); x.set_line_cap(cairo.LINE_CAP_ROUND)
    def tick(px, py, L, ang, w):
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                if -40 < px + ox < n + 40 and -40 < py + oy < n + 40:
                    x.set_line_width(w); x.move_to(px + ox, py + oy); x.curve_to(px + ox + math.cos(ang) * L * .4, py + oy + math.sin(ang) * L * .4, px + ox + math.cos(ang + .3) * L * .7, py + oy + math.sin(ang + .3) * L * .7, px + ox + math.cos(ang + .35) * L, py + oy + math.sin(ang + .35) * L); x.stroke()
    for _ in range(330):
        px, py = r.random() * n, r.random() * n; q = r.random()
        if q < .62:
            for k in range(3 + int(r.random() * 3)): tick(px + k * 5 - 8, py + r.random() * 3, 9 + r.random() * 11, -1.57 + (k - 2) * .28 + (r.random() - .5) * .2, 1.6)
        elif q < .85:
            for k in range(3): tick(px + r.random() * 26, py + k * 5, 12 + r.random() * 16, .1 + r.random() * .2, 1.3)
        else:
            for k in range(6): x.arc(px + (r.random() - .5) * 26, py + (r.random() - .5) * 18, .8 + r.random() * 1.4, 0, 6.3); x.fill()
    s.flush(); g = np.frombuffer(bytes(s.get_data()), np.uint8).reshape(n, s.get_stride())[:, :n].astype(np.float32) / 255
    # рябь: лежачие запятые волн
    s = cairo.ImageSurface(cairo.FORMAT_A8, n, n); x = cairo.Context(s); x.set_line_cap(cairo.LINE_CAP_ROUND)
    for _ in range(170):
        px, py = r.random() * n, r.random() * n; L = 16 + r.random() * 30; h = 3 + r.random() * 4; k = 1 + int(r.random() * 2.6)
        for q in range(k):
            for ox in (-n, 0, n):
                for oy in (-n, 0, n):
                    X, Y = px + ox + q * (L * .5), py + oy + q * 9
                    if -80 < X < n + 80 and -40 < Y < n + 40: x.set_line_width(1.5 + r.random() * .9); x.move_to(X, Y); x.curve_to(X + L * .25, Y - h, X + L * .4, Y - h, X + L * .55, Y); x.curve_to(X + L * .7, Y + h * .4, X + L * .85, Y + h * .2, X + L, Y - h * .3); x.stroke()
    s.flush(); wv = np.frombuffer(bytes(s.get_data()), np.uint8).reshape(n, s.get_stride())[:, :n].astype(np.float32) / 255
    return np.dstack([a, g, b, c2, wv])


def text_path(txt, size, P, x, y, font=FONT, spacing=0):
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    f = TTFont(font); gs = f.getGlyphSet(); cm = f.getBestCmap(); k = size / f['head'].unitsPerEm
    s, c = P._ctx(); c.set_fill_rule(cairo.FILL_RULE_WINDING); xs = []
    for ch in txt:
        g = gs[cm[ord(ch)]]; pen = DecomposingRecordingPen(gs); g.draw(pen); xs.append(x); cur = (0, 0)
        for op, a in pen.value:
            pt = [(x + p[0] * k, y - p[1] * k) for p in a if p is not None]
            if op == 'moveTo': c.move_to(*pt[0]); cur = pt[0]
            elif op == 'lineTo': c.line_to(*pt[0]); cur = pt[0]
            elif op == 'curveTo': c.curve_to(*pt[0], *pt[1], *pt[2]); cur = pt[2]
            elif op == 'qCurveTo':
                for i in range(len(pt) - 1):
                    q = pt[i]; e = pt[i + 1] if i == len(pt) - 2 else ((pt[i][0] + pt[i + 1][0]) / 2, (pt[i][1] + pt[i + 1][1]) / 2)
                    c.curve_to(cur[0] + 2 / 3 * (q[0] - cur[0]), cur[1] + 2 / 3 * (q[1] - cur[1]), e[0] + 2 / 3 * (q[0] - e[0]), e[1] + 2 / 3 * (q[1] - e[1]), *e); cur = e
            elif op == 'closePath': c.close_path()
        x += g.width * k + spacing
    c.fill()
    return P._arr(s), xs, x


def title():
    P = Paint(1180, 330, 2, 131); r = P.rng
    m, xs, end = text_path('Картограф', 222, P, 60, 206, spacing=2)
    m = P.warp(m, .9)
    P.base(np.clip(cv2.GaussianBlur(m, (0, 0), 6) * 6, 0, 1), 0)
    P.wash(m, '#2f5f6e', .95, edge=.7, warp=0, flow=1.2)
    P.wash(m, '#1c2440', 1.0, edge=0, warp=0, grad=((0, 110), (0, 215), 0, 1.1))
    P.wash(m, '#c9702c', .8, edge=0, warp=4, flow=1.6, grad=((0, 120), (0, 50), 0, .8))
    e = cv2.morphologyEx((m > .5).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)).astype(np.float32)
    e = cv2.GaussianBlur(e, (0, 0), 1.0) * (1.1 + P.flow); P.a = np.maximum(P.a, np.clip(e, 0, 1)[..., None] * absorb(INK))
    P.hatch(P.form(m, 14) * m, -58, 5, 1.1, th=.5, k=.6)
    # росчерк под словом
    sw = [spline([(70, 258), (210, 240), (380, 262), (560, 246), (720, 258), (880, 240), (1010, 254), (1090, 236), (1112, 210), (1090, 196), (1076, 214), (1094, 228)], False, 14), spline([(120, 274), (320, 268), (520, 276), (760, 268), (930, 274)], False, 12), spline([(70, 258), (44, 262), (30, 246), (42, 232), (56, 242), (48, 252)], False, 10)]
    s, c = P._ctx(); c.set_line_width(9)
    for q in sw: c.move_to(*map(float, q[0])); [c.line_to(*map(float, z)) for z in q[1:]]; c.stroke()
    P.al = np.maximum(P.al, P._arr(s))
    P.lines(sw, [6, 2.4, 4], taper=(.1, .35), wob=.6)
    for i in range(16):
        x = 150 + i * 52 + r.random() * 16; y = 290 + r.random() * 16; P.dabs([(x, y)], 1.6 + r.random() * 2.4, INK, 1.6, base=True)
    return P


def parchment(w=1680, h=1160, m=84):
    """Лист карты с рамкой. Поле 240×160 единиц ложится внутрь рамки."""
    P = Paint(w, h, 1, 141); r = P.rng
    n = [fbm(r, h, w, c, 4) for c in (420, 150, 40)]
    P.al[:] = 1
    P.wash(np.ones((h, w), np.float32), '#e9cf98', .34, edge=0, gran=.5, flow=1.4, warp=0)
    d = np.minimum.reduce([P.xx, P.yy, w - P.xx, h - P.yy])
    P.add(np.exp(-(d + (n[1] - .5) * 60) / 46).clip(0, 1.2), '#a8743c')
    P.add(np.exp(-(d + (n[2] - .5) * 26) / 14).clip(0, 1.4) * .8, '#5e3a22')
    for _ in range(9):   # пятна
        x, y, q = r.random() * w, r.random() * h, 30 + r.random() * 90; dd = np.hypot(P.xx - x, P.yy - y) + (n[1] - .5) * 40
        P.add((smooth(q, q - 6, dd) * .07 + np.exp(-np.abs(dd - q) / 3) * .11), '#8a5a2c')
    for x in (w / 3, 2 * w / 3): P.add(np.exp(-np.abs(P.xx - x - (n[2] - .5) * 5) / 2.2) * .22 + np.exp(-np.abs(P.xx - x) / 26) * .08, '#6a4426')
    P.add(np.exp(-np.abs(P.yy - h / 2 - (n[2] - .5) * 5) / 2.2) * .2 + np.exp(-np.abs(P.yy - h / 2) / 26) * .08, '#6a4426')
    def rect(o, lw, seg=26):
        a, b, c, e = m - o, m - o, w - m + o, h - m + o; L = []
        for p, q in (((a, b), (c, b)), ((c, b), (c, e)), ((c, e), (a, e)), ((a, e), (a, b))):
            k = int(math.hypot(q[0] - p[0], q[1] - p[1]) / seg); L.append(np.array([(p[0] + (q[0] - p[0]) * i / k + (r.random() - .5) * 1.1, p[1] + (q[1] - p[1]) * i / k + (r.random() - .5) * 1.1) for i in range(k + 1)], np.float32))
        P.lines(L, lw, taper=(0, 0), wob=.45)
    rect(3, 2.6); rect(9, 1.1); rect(30, 1.1); rect(36, 3.2)
    N = 24     # градусная шкала
    for i in range(N * 2):
        a0 = m - 9; a1 = w - m + 9; st = (a1 - a0) / (N * 2)
        if i % 2 == 0:
            for y in (m - 29, h - m + 10): b = P.poly(np.array([(a0 + st * i, y), (a0 + st * (i + 1), y), (a0 + st * (i + 1), y + 19), (a0 + st * i, y + 19)], np.float32)); P.wash(b, '#7a3a2a' if (i // 2) % 2 else '#33424a', .85, warp=.5, edge=.4)
    N = 16
    for i in range(N * 2):
        a0 = m - 9; a1 = h - m + 9; st = (a1 - a0) / (N * 2)
        if i % 2 == 0:
            for x in (m - 29, w - m + 10): b = P.poly(np.array([(x, a0 + st * i), (x + 19, a0 + st * i), (x + 19, a0 + st * (i + 1)), (x, a0 + st * (i + 1))], np.float32)); P.wash(b, '#7a3a2a' if (i // 2) % 2 else '#33424a', .85, warp=.5, edge=.4)
    for x, y in ((m - 20, m - 20), (w - m + 20, m - 20), (m - 20, h - m + 20), (w - m + 20, h - m + 20)):   # уголки-розетки
        b = P.shape([(x + math.cos(t) * 26, y + math.sin(t) * 26) for t in np.linspace(0, 6.283, 13)[:-1]]); P.a *= (1 - b * .85)[..., None]; P.wash(b, '#c98f3a', .6)
        for k in range(8):
            a = k / 8 * 6.283; L = 25 if k % 2 == 0 else 16; p = [(x + math.cos(a) * L, y + math.sin(a) * L, 1), (x + math.cos(a + .4) * 7, y + math.sin(a + .4) * 7, 1), (x, y, 1), (x + math.cos(a - .4) * 7, y + math.sin(a - .4) * 7, 1)]
            q = P.shape(p, 3); P.wash(q, '#7a3a2a' if k % 2 else '#22303c', .9, warp=.3); P.contour(p, 1, n=3)
        P.contour([(x + math.cos(t) * 26, y + math.sin(t) * 26) for t in np.linspace(0, 6.283, 13)[:-1]], 2.2)
    return P


def rose():
    P = Paint(300, 300, 2, 151); c = 150
    for q, w in ((132, 2.2), (124, 1), (74, 1.4)): P.contour([(c + math.cos(t) * q, c + math.sin(t) * q) for t in np.linspace(0, 6.283, 25)[:-1]], w, n=6)
    for lv, (L, wd) in enumerate(((78, .2), (104, .28), (138, .36))):
        n = 16 if lv == 0 else 8 if lv == 1 else 4
        for k in range(n):
            a = (k + (.5 if lv < 2 else 0)) / n * 6.283 - 1.5708
            if lv == 1 and k % 2 == 1 and False: continue
            tip = (c + math.cos(a) * L, c + math.sin(a) * L, 1); b = 22 + lv * 5
            for sg, col in ((-1, '#e2c27c'), (1, ['#6b7f7c', '#8a4a34', '#22303c'][lv])):
                p = [tip, (c + math.cos(a + sg * wd * 1.6) * b, c + math.sin(a + sg * wd * 1.6) * b, 1), (c, c, 1)]
                m = P.shape(p, 3); P.a *= (1 - m)[..., None]; P.al = np.maximum(P.al, m); P.wash(m, col, .85, warp=.2); P.contour(p, 1.2, n=3)
    P.al = np.maximum(P.al, np.clip(P.a.max(2) * 1.2, 0, 1))
    return P


def desk(w=1920, h=1200):
    P = Paint(w, h, 1, 161); r = P.rng; P.al[:] = 1
    one = np.ones((h, w), np.float32)
    P.wash(one, '#8a5836', .95, edge=0, gran=.3, flow=.8, warp=0)
    nb = 6; y0 = 0
    for i in range(nb):
        y1 = h * (i + 1) / nb + (r.random() - .5) * 26 if i < nb - 1 else h + 9
        b = smooth(y0 - 1, y0 + 1, P.yy) * smooth(y1 + 1, y1 - 1, P.yy); P.add(b * r.random() * .35, '#6a3a28')
        gr = cv2.resize(r.random((int((y1 - y0) / 3) + 2, 9)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
        yy = P.yy + (P.flow - .5) * 60
        rg = np.sin(yy * .11 + np.interp(yy, np.linspace(0, h, 60), r.random(60) * 9).astype(np.float32)); P.add(b * smooth(.55, 1, rg) * .3, '#4a2820')
        ps = []
        for _ in range(60):
            x = r.random() * w; y = y0 + 6 + r.random() * (y1 - y0 - 12); L = 80 + r.random() * 300; k = r.random() * 6; ps.append(spline([(x + L * u, y + 5 * math.sin(k + u * 4)) for u in np.linspace(0, 1, 6)], False, 8))
        P.lines(ps, 1.3, '#38201a', k=.75, taper=(.3, .5), wob=.9)
        if r.random() < .8:
            x, y = r.random() * w, (y0 + y1) / 2
            for q in range(5): P.contour([(x + math.cos(t) * (8 + q * 9), y + math.sin(t) * (4 + q * 4.4)) for t in np.linspace(0, 6.28, 11)[:-1]], 1.5, '#38201a', gaps=2, n=6)
        P.lines([np.array([(x, y1 + math.sin(x * .01 + i) * 1.6) for x in range(-10, w + 20, 24)], np.float32)], 5, '#22120f', taper=(0, 0)); P.add(np.exp(-np.abs(P.yy - y1) / 12) * .5, '#2e1812')
        y0 = y1
    dd = np.hypot((P.xx - w / 2) / w, (P.yy - h / 2) / h); P.add(smooth(.3, .8, dd) * .9, '#2a1626')
    return P


def ico_river():
    P = Paint(130, 110, 2.5, 171)
    b = [(8, 40), (34, 26), (62, 38), (84, 62), (122, 60), (124, 88), (84, 94), (56, 76), (36, 58), (12, 68)]
    fill(P, b, '#4f8ea6', 18, '#1f3a5a', line=2.6, k=.9)
    for q in ([(20, 50), (34, 42), (46, 48)], [(54, 58), (68, 64), (76, 76)], [(88, 76), (100, 70), (114, 76)], [(30, 34), (42, 36), (54, 46)]): P.line(q, 2.2, '#f2ead2', k=0); P.line(q, 1.6, k=.8)
    return P


def ico_road():
    P = Paint(130, 110, 2.5, 173); r = P.rng
    b = [(4, 102), (18, 82), (46, 70), (56, 56), (42, 42), (46, 24), (66, 12), (74, 20), (64, 34), (72, 48), (84, 62), (74, 80), (56, 90), (48, 104)]
    m, s = fill(P, b, '#d2ac6c', 16, '#6a4434', line=2.6, k=.85)
    for _ in range(26): x, y = 10 + r.random() * 70, 16 + r.random() * 84; P.contour([(x, y), (x + 4, y - 2), (x + 8, y), (x + 4, y + 3)], 1.1, clip=m, n=4)
    fill(P, [(97, 106), (96, 22), (104, 22), (105, 106)], '#7a5638', 4, line=2.1, n=4)
    fill(P, [(80, 26, 1), (112, 24, 1), (125, 34, 1), (113, 45, 1), (81, 43, 1)], '#a57a50', 9, '#4a2c34', line=2.2, n=4)
    fill(P, [(120, 52, 1), (90, 50, 1), (77, 60, 1), (90, 70, 1), (120, 68, 1)], '#b5754a', 9, '#4a2c34', line=2.2, n=4)
    return P


def ico_bread():
    P = Paint(130, 110, 2.5, 175); r = P.rng
    m, s = fill(P, [(10, 74), (16, 44), (44, 24), (82, 22), (112, 42), (120, 72), (104, 90), (62, 96), (24, 92)], '#c08442', 34, '#5a2c2a', line=2.8, k=.95)
    i = [(20, 72), (26, 50), (50, 36), (80, 34), (102, 50), (108, 72), (92, 82), (60, 86), (30, 84)]; q = P.shape(i) * m; P.lift(P.warp(q, 1), .85); P.wash(q, '#ecd2a0', .5); P.contour(i, 1.5, gaps=3)
    for _ in range(22): x, y = 30 + r.random() * 68, 44 + r.random() * 34; P.dabs([(x, y)], 1.6 + r.random() * 2.4, '#c09a62', .8)
    for x, y in ((14, 100), (30, 104), (112, 98), (122, 90)): P.dabs([(x, y)], 3.4, '#d8b27a', .8, base=True)
    return P


def note(i):
    """Клочок бумаги под записку."""
    P = Paint(420, 120, 2, 181 + i); r = P.rng
    top = [(8 + (404 * k / 14), 8 + r.random() * 5, k in (0, 14)) for k in range(15)]; bot = [(412 - 404 * k / 26, 108 + (r.random() - .5) * 13, 1) for k in range(27)]
    pts = top + [(413 + r.random() * 3, 40), (410 + r.random() * 4, 78)] + bot + [(6 + r.random() * 4, 80), (10, 44)]
    m = P.shape(pts, 5); P.base(m, .4); P.wash(m, '#ecd6a4', .32, edge=.8, flow=1.4); P.wash(m, '#a8743c', .3, edge=.5, grad=((0, 60), (0, 118), 0, 1)); P.contour(pts, 1.3, '#7a5a3c', gaps=6, n=5)
    P.add(P.warp(np.exp(-np.abs(P.xx / 2 - 210) / 1.6), 0) * m * .2, '#6a4426'); return P


def panel():
    """Рамка-лист для окон: растягивается через border-image."""
    P = Paint(480, 480, 2, 191); r = P.rng; e = lambda a: (r.random() - .5) * a
    pts = [(12 + 456 * k / 24, 12 + e(7)) for k in range(25)] + [(468 + e(7), 12 + 456 * k / 24) for k in range(1, 25)] + [(468 - 456 * k / 24, 468 + e(7)) for k in range(1, 25)] + [(12 + e(7), 468 - 456 * k / 24) for k in range(1, 24)]
    m = P.shape(pts, 5); P.base(m, .4); P.wash(m, '#ecd6a4', .3, edge=1.0, flow=.25, gran=.25, esz=4); P.contour(pts, 1.5, '#6a4a34', gaps=8, n=5)
    for o, w in ((30, 2.6), (37, 1)):
        L = [np.array([(a[0] + (b[0] - a[0]) * u + e(1.2), a[1] + (b[1] - a[1]) * u + e(1.2)) for u in np.linspace(0, 1, 22)], np.float32) for a, b in (((o, o), (480 - o, o)), ((480 - o, o), (480 - o, 480 - o)), ((480 - o, 480 - o), (o, 480 - o)), ((o, 480 - o), (o, o)))]
        P.lines(L, w, taper=(0, 0))
    for x, y in ((33, 33), (447, 33), (33, 447), (447, 447)):
        b = P.shape([(x + math.cos(t) * 15, y + math.sin(t) * 15) for t in np.linspace(0, 6.28, 9)[:-1]]); P.a *= (1 - b)[..., None]; P.wash(b, '#c98f3a', .7)
        for k in range(4):
            a = k / 4 * 6.283; p = [(x + math.cos(a) * 14, y + math.sin(a) * 14, 1), (x + math.cos(a + .6) * 4, y + math.sin(a + .6) * 4, 1), (x, y, 1), (x + math.cos(a - .6) * 4, y + math.sin(a - .6) * 4, 1)]; q = P.shape(p, 3); P.wash(q, '#7a3a2a', 1)
        P.contour([(x + math.cos(t) * 15, y + math.sin(t) * 15) for t in np.linspace(0, 6.28, 9)[:-1]], 2)
    return P


def button(col='#b5402c', seed=201):
    P = Paint(420, 110, 2, seed); r = P.rng; e = lambda a: (r.random() - .5) * a
    pts = [(14 + 392 * k / 16, 12 + e(5)) for k in range(17)] + [(410 + e(4), 36), (411, 74)] + [(406 - 392 * k / 16, 98 + e(5)) for k in range(17)] + [(10 + e(4), 74), (9, 36)]
    m, s = fill(P, pts, col, 26, '#3a1430', ((.4, .22), (.7, .3)), line=2.8, k=.9, flow=1.1); P.lift(P.warp(P.shape([(24, 22), (200, 17), (396, 21), (394, 28), (200, 26), (26, 30)]), 1), .3)
    P.contour([(q[0] * .955 + 9.5, q[1] * .84 + 9) for q in pts], 1.3, '#f3e2b8', k=.25, gaps=6); return P


if __name__ == '__main__':
    import time
    t = time.time()
    save_png('/tmp/title.png', title().rgba(4)); save_png('/tmp/parch.png', parchment().rgba()[..., :3]); print(time.time() - t)
    save_png('/tmp/desk.png', desk().rgba()[..., :3]); print(time.time() - t)
    preview([resize_rgba(p.rgba(2.5), (p.w, p.h)) for p in (rose(), ico_river(), ico_road(), ico_bread(), note(0), button(), panel())], '/tmp/ui.png', cols=3)
    g = ground(); cv2.imwrite('/tmp/ground.png', np.hstack([to8(g[..., i]) for i in range(5)])[::2, ::2]); print(time.time() - t)
