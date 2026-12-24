"""Та сторона листа: сам Картограф, его рука, его пустота, и знаки, которые он видит вместо предметов."""
from paint import *
from heroes import fill
from nature import blob


def ring(cx, cy, r, n=24, sq=1.0): return [(cx + math.cos(t) * r, cy + math.sin(t) * r * sq) for t in np.linspace(0, 6.283, n + 1)[:-1]]


# --- знаки: четыре семейства по четыре нарочно похожих --------------------------
FISH = [(12, 30), (30, 48), (54, 68), (86, 50), (54, 32), (30, 52), (12, 70)]
ALM = [(8, 50), (28, 30), (52, 25), (76, 32), (92, 50), (74, 68), (50, 74), (26, 68), (8, 50)]
mx = lambda q: [(100 - x, y) for x, y in q]
my = lambda q: [(x, 100 - y) for x, y in q]


def spir(turns=2.4, d=1, r1=36, cx=50, cy=50, a0=0): return [(cx + math.cos(a0 + d * t) * (4 + (r1 - 4) * t / (turns * 6.283)), cy + math.sin(a0 + d * t) * (4 + (r1 - 4) * t / (turns * 6.283))) for t in np.linspace(0, turns * 6.283, 34)]


LEGS = [[(42, 66), (38, 84), (30, 88)], [(56, 68), (56, 86), (48, 91)], [(68, 63), (73, 82), (66, 88)]]
TRI = [[(50, 92), (50, 12)], [(20, 14), (22, 42), (50, 52), (78, 42), (80, 14)]]
SIGNS = [
    ([FISH], [(68, 46)]), ([FISH] + LEGS, [(68, 46)]), ([mx(FISH)] + [mx(q) for q in LEGS], [(32, 46)]), ([mx(FISH), [(38, 30), (36, 14)], [(52, 30), (52, 12)], [(66, 36), (70, 20)]], [(32, 46)]),
    ([ALM, ring(50, 50, 10, 10) + [(60, 50)], [(28, 26), (20, 10)], [(50, 20), (50, 4)], [(72, 26), (80, 10)]], []), ([ALM, ring(50, 50, 10, 10) + [(60, 50)], [(28, 74), (20, 90)], [(50, 80), (50, 96)], [(72, 74), (80, 90)]], []),
    ([ALM, ring(50, 50, 10, 10) + [(60, 50)], [(50, 78), (42, 90), (50, 97), (58, 90), (50, 78)]], []), ([ALM, [(50, 6), (50, 94)], [(28, 26), (20, 10)], [(72, 26), (80, 10)]], []),
    (TRI, []), ([my(q) for q in TRI], []), ([[(50, 66), (50, 12)], TRI[1], ring(50, 80, 13, 10) + [(63, 80)]], []), (TRI + [[(28, 72), (72, 72)]], []),
    ([spir() + [(88, 62), (94, 84)]], []), ([mx(spir()) + [(12, 62), (6, 84)]], []), ([spir(2.1, 1, 32, 46, 56) + [(86, 72), (95, 58)], [(92, 56), (86, 40)], [(95, 57), (98, 40)]], []), ([spir(1.5, 1, 22, 29, 50)[::-1] + [(50, 50)] + [(100 - x, 100 - y) for x, y in spir(1.5, 1, 22, 29, 50)]], []),
]


def strokes(P, i, ox, oy, k, w, col, base=False, kk=1.0):
    ls, dots = SIGNS[i]; ps = []
    for l in ls: q = spline(l, False, 7); ps.append(np.stack([ox + q[:, 0] * k, oy + q[:, 1] * k], 1).astype(np.float32))
    if base:
        s, c = P._ctx(); c.set_line_width(w * 1.15); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
        for q in ps:
            c.move_to(*map(float, q[0])); [c.line_to(*map(float, z)) for z in q[1:]]; c.stroke()
        for x, y in dots: c.new_sub_path(); c.arc(ox + x * k, oy + y * k, w * .8, 0, 6.3); c.fill()
        P.al = np.maximum(P.al, P._arr(s))
    P.lines(ps, w, col, taper=(.05, .16), wob=.45, dry=.3, k=kk)
    if dots: P.dabs([(ox + x * k, oy + y * k) for x, y in dots], w * .8, col, 1.6, aspect=.95)


def sign(i, col='#8a1f1a'):
    """Знак сам по себе: так его видит картограф."""
    P = Paint(116, 116, 3, 300 + i); strokes(P, i, 8, 8, 1, 7.5, col, True); return P


def stele(i):
    """Камень с тем же знаком: так его видят путники."""
    P = Paint(150, 210, 2.4, 330 + i); G = 198; r = P.rng
    b = [(26, G - 4), (20, 120), (28, 58), (50, 24), (82, 14), (112, 30), (126, 66), (128, 126), (124, G - 2), (98, G + 2), (52, G + 1)]
    m, s = fill(P, b, '#b5a998', 34, '#3e3f58', line=2.6, flow=1.1); P.hatch(s, -56, 5, 1, th=.52)
    P.wash(m, '#77884a', .6, edge=0, flow=1.8, grad=((0, 130), (0, G), 0, 1.1), warp=5)
    strokes(P, i, 30, 44, .88, 8.5, '#9c2418'); P.dabs([(34 + r.random() * 80, 20 + r.random() * 12) for _ in range(16)], 4, '#7a8c40', .7, base=False)
    from places import grass_foot
    grass_foot(P, 14, 138, G + 5, 46); return P


def tag(i):
    """Знак зверя: обрывок бумаги над головой."""
    P = Paint(130, 130, 2.6, 360 + i); r = P.rng
    b = [(65 + math.cos(t) * (56 + r.random() * 6), 65 + math.sin(t) * (55 + r.random() * 6), 1 if r.random() < .5 else 0) for t in np.linspace(0, 6.283, 17)[:-1]]
    m = P.shape(b, 4); P.base(m, .3); P.wash(m, '#ecd6a4', .3, edge=.9); P.contour(b, 1.7, n=4, gaps=3); strokes(P, i, 17, 17, .96, 8, '#17131f'); return P


# --- Картограф -----------------------------------------------------------------
ROBE, RSH, GOLD = '#33376a', '#0f0c22', '#dba940'


def stars(P, m, n, big=.12):
    r = P.rng; ys, xs = np.nonzero(m > .6); s, c = P._ctx()
    for _ in range(n):
        k = r.integers(0, len(xs)); x, y = xs[k] / P.S, ys[k] / P.S; q = .7 + r.random() * 1.1
        if r.random() < big:
            for a in range(4): t = a * 1.5708; c.move_to(x + math.cos(t) * q * 5, y + math.sin(t) * q * 5); c.line_to(x + math.cos(t + .78) * q, y + math.sin(t + .78) * q); c.line_to(x + math.cos(t - .78) * q, y + math.sin(t - .78) * q); c.close_path(); c.fill()
        else: c.new_sub_path(); c.arc(x, y, q, 0, 6.3); c.fill()
    P.lift(P._arr(s) * m, .92, '#f6dfa0')


def goldline(P, pts, w=2.2, clip=None, closed=False):
    q = spline(pts, closed, 10); s, c = P._ctx(); c.set_line_width(w); c.move_to(*map(float, q[0])); [c.line_to(*map(float, z)) for z in q[1:]]
    if closed: c.close_path()
    c.stroke(); m = P._arr(s); P.lift(P.warp(m if clip is None else m * clip, .5), .95, GOLD)


def face(P, cx, cy, R):
    """Лицо — роза ветров, посередине глаз."""
    d = ring(cx, cy, R, 28); m = P.shape(d); P.base(m, .3); P.wash(m, '#e9cf98', .55, edge=1.0, flow=1.1); P.wash(m, '#7a4a2a', .6, edge=0, grad=((cx - R * .3, cy - R * .5), (cx + R, cy + R), 0, 1)); P.contour(d, 3)
    P.contour(ring(cx, cy, R * .86, 28), 1.4)
    for i in range(32): a = i / 32 * 6.283; k = .78 if i % 4 else .72; P.line([(cx + math.cos(a) * R * k, cy + math.sin(a) * R * k), (cx + math.cos(a) * R * .85, cy + math.sin(a) * R * .85)], 1.3, curve=False)
    for lv, (L, b, c1, c2) in enumerate(((.62, .26, '#c98f3a', '#7a3a2a'), (.80, .24, '#efd9a4', '#22284a'))):
        for i in range(4):
            a = i * 1.5708 + (.785 if lv == 0 else 0) - 1.5708
            for sg, col in ((-1, c1), (1, c2)):
                p = [(cx + math.cos(a) * R * L, cy + math.sin(a) * R * L, 1), (cx + math.cos(a + sg * .55) * R * b, cy + math.sin(a + sg * .55) * R * b, 1), (cx, cy, 1)]; q = P.shape(p, 3); P.a *= (1 - q)[..., None]; P.wash(q, col, .95, warp=.2); P.contour(p, 1.3, n=3)
    e = [(cx - R * .34, cy), (cx - R * .14, cy - R * .20), (cx + R * .14, cy - R * .20), (cx + R * .34, cy), (cx + R * .14, cy + R * .20), (cx - R * .14, cy + R * .20)]; q = P.shape(e); P.a *= (1 - q)[..., None]; P.wash(q, '#f3e8cc', .5, edge=.6); P.contour(e, 2.4)
    q = P.shape(ring(cx, cy, R * .165, 14)); P.a *= (1 - q)[..., None]; P.wash(q, '#3f8fa8', 1.0, edge=.9); P.contour(ring(cx, cy, R * .165, 14), 1.8); q = P.shape(ring(cx, cy, R * .08, 10)); P.a = np.maximum(P.a, q[..., None] * absorb('#0d0a16')); P.lift(P.shape(ring(cx - R * .05, cy - R * .06, R * .035, 8)), 1)


def glove(P, x, y, k=1.0, flip=1):
    """Кисть в тёмной перчатке, щепоть вниз-влево."""
    pt = lambda a, b: (x + a * k * flip, y + b * k); col, sh = '#4a4f86', '#120f26'
    fill(P, [pt(22, -34), pt(52, -52), pt(78, -36), pt(76, -4), pt(50, 14), pt(26, 8)], col, 22 * k, sh, line=2.2)
    for f in ([(48, 4), (28, 22), (6, 34), (-6, 30), (0, 20), (20, 8), (36, -8)], [(34, -4), (14, 6), (-6, 20), (-15, 15), (-8, 5), (10, -8), (28, -18)], [(30, -18), (10, -10), (-10, 4), (-18, -3), (-8, -14), (12, -26), (32, -34)]):
        fill(P, [pt(a, b) for a, b in f], col, 9 * k, sh, line=2.0)
    for a, b in ((14, -16), (12, -1), (22, 16)): P.line([pt(a, b), pt(a + 6, b + 5)], 1.3)


def pawface(P, cx, cy, R):
    """Лицо Следопыта: медная пластина с отпечатком лапы."""
    d = ring(cx, cy, R, 28); m = P.shape(d); P.base(m, .3); P.wash(m, '#c98a4a', .8, edge=1.0, flow=1.2); P.wash(m, '#4a2434', .7, edge=0, grad=((cx - R * .3, cy - R * .5), (cx + R, cy + R), 0, 1)); P.contour(d, 3); P.contour(ring(cx, cy, R * .84, 28), 1.6)
    for i in range(24): a = i / 24 * 6.283; P.line([(cx + math.cos(a) * R * .87, cy + math.sin(a) * R * .87), (cx + math.cos(a + .07) * R * .96, cy + math.sin(a + .07) * R * .96)], 1.6, curve=False)
    for x, y, a, b in ((0, .24, .38, .30), (-.52, -.12, .15, .19), (-.2, -.42, .16, .21), (.2, -.42, .16, .21), (.52, -.12, .15, .19)): q = ring(cx + x * R, cy + y * R, a * R, 14, b / a); k = P.shape(q); P.a *= (1 - k)[..., None]; P.wash(k, '#1c1430', 1.6, edge=.6); P.contour(q, 2.2)
    for x in (-.14, .14): e = P.shape(ring(cx + x * R, cy + .22 * R, R * .07, 10)); P.a *= (1 - e)[..., None]; P.wash(e, '#ffd24a', .5)


def moonface(P, cx, cy, R):
    """Лицо Смотрителя: горящая луна."""
    d = ring(cx, cy, R, 28); m = P.shape(d); P.base(m, .3); P.wash(m, '#241c4a', 1.6, edge=.8); P.contour(d, 3); stars(P, m, 26, .3)
    for i in range(16): a = i / 16 * 6.283; k = .98 if i % 2 else .86; q = [(cx + math.cos(a - .1) * R * .62, cy + math.sin(a - .1) * R * .62, 1), (cx + math.cos(a) * R * k, cy + math.sin(a) * R * k, 1), (cx + math.cos(a + .1) * R * .62, cy + math.sin(a + .1) * R * .62, 1)]; z = P.shape(q, 3); P.a *= (1 - z)[..., None]; P.wash(z, '#e8a23c', .9, warp=.2); P.contour(q, 1.4, n=3)
    q = ring(cx, cy, R * .64, 24); z = P.shape(q); P.a *= (1 - z)[..., None]; P.wash(z, '#ffe08a', .7, edge=1.1); P.wash(z, '#c0621f', .6, edge=0, grad=((cx - R * .2, cy - R * .4), (cx + R * .6, cy + R * .7), 0, 1)); P.contour(q, 2.6)
    for sg in (-1, 1): x = cx + sg * R * .25; e = P.shape([(x - R * .15, cy - R * .06), (x, cy - R * .17), (x + R * .15, cy - R * .06), (x, cy + R * .03)]); P.a = np.maximum(P.a, e[..., None] * absorb('#17101f'))
    P.line([(cx - R * .26, cy + R * .26), (cx, cy + R * .36), (cx + R * .26, cy + R * .26)], 3.4)


def cartographer(w=460, h=470, kind='scribe'):
    P = Paint(w, h, 2, 401); r = P.rng; cx = 230; ROBE, RSH = {'scribe': (globals()['ROBE'], globals()['RSH']), 'tracker': ('#3f5a3c', '#10201c'), 'lamp': ('#5a2f52', '#1c0d24')}[kind]
    # воротник из свёрнутых карт
    for i, (a, L) in enumerate(((-2.78, 196), (-2.46, 214), (-.68, 214), (-.36, 196))):
        x0, y0 = cx + math.cos(a) * 60, 292 + math.sin(a) * 40; x1, y1 = cx + math.cos(a) * L, 292 + math.sin(a) * L; nx, ny = -math.sin(a) * 13, math.cos(a) * 13
        fill(P, [(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], '#d9bd84', 11, '#5a3a4a', line=2.1, n=5); fill(P, ring(x1, y1, 13, 12, .9), '#ecd6a4', 8, line=1.9); P.contour(ring(x1, y1, 7, 10, .9), 1.3); fill(P, [(x0 + (x1 - x0) * .6 + nx, y0 + (y1 - y0) * .6 + ny), (x0 + (x1 - x0) * .7 + nx, y0 + (y1 - y0) * .7 + ny), (x0 + (x1 - x0) * .7 - nx, y0 + (y1 - y0) * .7 - ny), (x0 + (x1 - x0) * .6 - nx, y0 + (y1 - y0) * .6 - ny)], '#a5321f', 6, line=1.3, n=4)
    robe = [(cx - 58, 262), (cx + 58, 262), (cx + 128, 292), (cx + 176, 352), (cx + 196, 430), (cx + 202, h + 8), (cx - 202, h + 8), (cx - 196, 430), (cx - 176, 352), (cx - 128, 292)]
    m, s = fill(P, robe, ROBE, 90, RSH, ((.34, .5), (.58, .55)), line=3, k=1.15); P.hatch(s, -60, 5, 1, th=.6)
    for f in ([(cx - 60, 300), (cx - 92, 370), (cx - 104, 466)], [(cx + 62, 300), (cx + 96, 370), (cx + 106, 466)], [(cx - 8, 300), (cx + 4, 380), (cx - 4, 466)]): P.line(f, 2.4, taper=(.1, .1))
    stars(P, m, 120); goldline(P, [(cx - 170, 372), (cx - 96, 336), (cx, 326), (cx + 96, 336), (cx + 170, 372)], 2.6, m); goldline(P, [(cx - 188, 424), (cx - 100, 384), (cx, 374), (cx + 100, 384), (cx + 188, 424)], 1.6, m)
    for a in (.35, .62, .9): q = ring(cx - 188 + 376 * a, 424 - 50 * math.sin(a * 3.14), 7, 10); mm = P.shape(q) * m; P.lift(mm, 1, GOLD); P.contour(q, 1.5)
    hood = [(cx + 128, 66, 1), (cx + 96, 52), (cx + 76, 60), (cx + 114, 116), (cx + 122, 176), (cx + 104, 244), (cx + 62, 286), (cx, 298), (cx - 62, 286), (cx - 104, 244), (cx - 122, 176), (cx - 112, 104), (cx - 74, 46), (cx - 14, 14), (cx + 58, 8), (cx + 108, 30)]
    m, s = fill(P, hood, ROBE, 60, RSH, ((.34, .5), (.58, .55)), line=3.2, k=1.15); stars(P, m, 50, .1)
    fill(P, ring(cx + 130, 74, 9, 12), GOLD, 8, '#5a2434', line=2.2); P.line([(cx + 60, 54), (cx + 20, 34), (cx - 20, 34)], 1.8)
    q = [(cx, 48), (cx + 52, 60), (cx + 92, 112), (cx + 101, 176), (cx + 86, 236), (cx + 50, 270), (cx, 279), (cx - 50, 270), (cx - 86, 236), (cx - 101, 176), (cx - 92, 112), (cx - 52, 60)]; mm = P.shape(q); P.a *= (1 - mm)[..., None]; P.wash(mm, '#120f24', 1.8, edge=.4); goldline(P, q, 3, None, True)
    {'scribe': face, 'tracker': pawface, 'lamp': moonface}[kind](P, cx, 170, 82); return P


def hand(w=470, h=600):
    """Рука с пером приходит в мир сверху: рукав растворяется в воздухе."""
    from places import quill
    Q = quill(); P = Paint(w, h, 2, 411); q = Q.rgba(0); q = cv2.warpAffine(q, np.float32([[1, 0, 0], [0, 1, -20 * 2]]), (P.W, P.H), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
    P.al = q[..., 3].copy(); P.a = -np.log(np.clip(q[..., :3] / PAPER, .004, 1)) * (P.al[..., None] > .01)
    sl = [(118, 470), (160, 434), (250, 440), (330, 420), (420, 392), (474, 372), (474, 520), (420, 536), (330, 552), (250, 552), (170, 536), (128, 506)]
    m, s = fill(P, sl, ROBE, 50, RSH, ((.34, .5), (.6, .55)), line=3, k=1.15); stars(P, m, 90); goldline(P, [(176, 434), (162, 480), (182, 538)], 5, m); goldline(P, [(196, 434), (184, 484), (202, 546)], 2, m)
    for f in ([(260, 446), (330, 470), (430, 462)], [(256, 540), (330, 520), (440, 514)]): P.line(f, 2.2, taper=(.1, .4))
    glove(P, 60, 482, 1.22); k = smooth(470, 300, P.xx / P.S) if False else 1 - smooth(290, 462, P.xx / P.S); n = P.flow
    P.al *= np.clip(k * 1.5 - (1 - k) * n * 1.2, 0, 1) * (P.xx / P.S > 236) + (P.xx / P.S <= 236); return P


def void(w=1920, h=1200):
    """Где он сидит: чернильная пустота, звёзды и золотые орбиты."""
    P = Paint(w, h, 1, 421); r = P.rng; P.al[:] = 1; one = np.ones((h, w), np.float32); n = [fbm(r, h, w, c, 5) for c in (520, 260, 90)]
    P.wash(one, '#2c316a', 1.15, edge=0, gran=.3, flow=.5, warp=0); P.add(smooth(.42, .72, n[0]) * .9, '#3a2150'); P.add(smooth(.45, .75, n[1]) * .55, '#1d4a62'); P.add(smooth(.5, .2, n[2]) * 0 + (1 - smooth(.2, .55, n[2])) * .5, '#0b0818'); P.lift(smooth(.58, .82, n[1] * .6 + n[2] * .4) * .28, 1, '#5a5fa8')
    s, c = P._ctx()
    for _ in range(1500): q = r.random() ** 6 * 2.2 + .5; c.new_sub_path(); c.arc(r.random() * w, r.random() * h, q, 0, 6.3); c.fill()
    P.lift(P._arr(s), .8, '#f3e2b4')
    for cx, cy, R0 in ((190, 1010, 120), (1730, 210, 90), (980, 600, 640)):
        for k in range(4 if R0 < 200 else 2):
            R = R0 + k * (46 if R0 < 200 else 70); goldline(P, ring(cx, cy, R, 60, .96), 1.3 if k % 2 else 2, None, True); a = r.random() * 6.28; q = ring(cx + math.cos(a) * R, cy + math.sin(a) * R * .96, 6 + r.random() * 9, 14); m = P.shape(q); P.lift(m, 1, ['#dba940', '#a5402c', '#5fa0a8'][k % 3]); P.glaze(m, P.form(m, 10), '#1a1028'); P.contour(q, 1.8, '#0b0818')
    for _ in range(9):  # созвездия
        x, y = r.random() * w, r.random() * h; pts = [(x, y)]
        for _ in range(3 + int(r.random() * 3)): x += (r.random() - .5) * 190; y += (r.random() - .5) * 150; pts.append((x, y))
        s, c = P._ctx(); c.set_line_width(1); c.move_to(*pts[0]); [c.line_to(*q) for q in pts[1:]]; c.stroke()
        for q in pts:
            for a in range(4): t = a * 1.5708; c.move_to(q[0] + math.cos(t) * 8, q[1] + math.sin(t) * 8); c.line_to(q[0] + math.cos(t + .78) * 1.6, q[1] + math.sin(t + .78) * 1.6); c.line_to(q[0] + math.cos(t - .78) * 1.6, q[1] + math.sin(t - .78) * 1.6); c.close_path(); c.fill()
        P.lift(P._arr(s), .75, '#f3e2b4')
    P.add(smooth(.34, .8, np.hypot((P.xx - w / 2) / w, (P.yy - h / 2) / h)) * .8, '#0b0818'); return P


def gear():
    P = Paint(110, 110, 3, 431); pts = []
    for i in range(8):
        a = i / 8 * 6.283
        for d, R in ((-.24, 36), (-.17, 49), (.17, 49), (.24, 36)): pts.append((55 + math.cos(a + d) * R, 55 + math.sin(a + d) * R, 1))
    m, s = fill(P, pts, '#c98f3a', 22, '#5a2434', line=2.8, n=4); q = P.shape(ring(55, 55, 14, 14)); P.a *= (1 - q)[..., None]; P.wash(q, '#3a2430', 1.4); P.contour(ring(55, 55, 14, 14), 2.4); P.contour(ring(55, 55, 26, 18), 1.5); return P


if __name__ == '__main__':
    preview([sign(i).rgba(0, out=(116, 116)) for i in range(16)] + [stele(i).rgba(3, out=(150, 210)) for i in (1, 5, 10, 14)] + [tag(i).rgba(2.4, out=(130, 130)) for i in (2, 6, 13)] + [gear().rgba(2.4, out=(110, 110))], '/tmp/signs.png', cols=8, cell=(154, 212))
    a = cartographer().rgba(4, out=(460, 470)); b = hand().rgba(3, out=(470, 600)); preview([a, b], '/tmp/carto.png', cols=2); save_png('/tmp/void.png', cv2.resize(void().rgba()[..., :3], (960, 600)))
