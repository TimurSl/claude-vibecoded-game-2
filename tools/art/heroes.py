"""Путники: бумажные куклы. Детали рисуются отдельно, кадры собираются по позам."""
from paint import *

W, H = 220, 250
G = 238            # земля


class Rig:
    def __init__(self, seed):
        self.seed = seed
        self.parts = {}      # имя -> (rgba, pivot)

    def part(self, name, pivot, fn, w=W, h=H):
        P = Paint(w, h, 2, self.seed * 31 + len(self.parts) * 7 + 1)
        fn(P)
        self.parts[name] = (P.rgba(0), pivot)


def fill(P, pts, col, r=22, sh='#4a3550', steps=((.42, .34), (.66, .4)), line=2.0, gaps=4, k=.8, n=10, edge=.45, clip=None, flow=.8):
    m = P.shape(pts, n)
    if clip is not None:
        m = m * clip
    P.base(m, .5)
    m = P.wash(m, col, k, edge=edge, warp=.5, flow=flow)
    s = P.form(m, r)
    P.glaze(m, s, sh, steps)
    if line:
        P.contour(pts, line, gaps=gaps, n=n)
    return m, s


def eye(P, x, y, s=4.2, look=.8):
    a = P.shape([(x - s, y), (x - s * .2, y - s * 1.35), (x + s, y - s * .3), (x + s * .5, y + s * 1.05), (x - s * .5, y + s)], 6)
    P.lines([spline([(x - s, y), (x - s * .2, y - s * 1.35), (x + s, y - s * .3), (x + s * .5, y + s * 1.05), (x - s * .5, y + s)], True, 5)], 1)
    P.a = np.maximum(P.a, a[..., None] * absorb(INK) * 1.1)
    h = P.shape([(x + look * .3 + 1.2, y - 2.4), (x + 2.6, y - 1.6), (x + 1.6, y - .3), (x + .2, y - 1.2)], 5)
    P.lift(h, 1)


def leg(boot, trou='#5b5148'):
    def f(x):
        def g(P):
            fill(P, [(x - 8, 184), (x + 8, 184), (x + 7, 212), (x + 6, 226), (x - 6, 226), (x - 7, 212)], trou, 10, line=1.6)
            fill(P, [(x - 8, 214), (x + 7, 213), (x + 8, 224), (x + 17, 229), (x + 19, 236), (x + 4, 238), (x - 9, 237), (x - 9, 226)], boot, 9, line=1.9)
            P.line([(x - 8, 219), (x, 221), (x + 7, 218)], 1.3)
        return g
    return f


def arm(col, paw, x=100, y=138, L=44, cuff=None):
    def g(P):
        fill(P, [(x - 9, y - 6), (x + 6, y - 9), (x + 11, y + 6), (x + 10, y + L * .62), (x + 9, y + L * .8), (x - 8, y + L * .82), (x - 11, y + L * .5), (x - 12, y + 8)], col, 11, line=1.9)
        if cuff:
            fill(P, [(x - 10, y + L * .68), (x + 11, y + L * .66), (x + 11, y + L * .84), (x - 10, y + L * .86)], cuff, 6, line=1.5)
        fill(P, [(x - 7, y + L * .82), (x + 8, y + L * .8), (x + 11, y + L * 1.0), (x + 5, y + L * 1.14), (x - 5, y + L * 1.12), (x - 9, y + L * .97)], paw, 8, line=1.7)
        P.lines([np.array([(x + 1, y + L * 1.02), (x + 2, y + L * 1.12)], np.float32), np.array([(x + 5, y + L * 1.0), (x + 7, y + L * 1.09)], np.float32)], 1.1)
    return g


def coat(P, col, sh, hem=206, wide=1.0, belt=None, buttons=None, collar=None, lining=None):
    pts = [(92, 116), (112, 112), (128, 118), (134, 140), (138 + 6 * wide, 172), (142 + 10 * wide, hem - 2, 1), (128, hem + 5), (108, hem + 2), (90, hem + 6), (70 - 10 * wide, hem, 1), (74 - 4 * wide, 172), (80, 138)]
    m, s = fill(P, pts, col, 34, sh, line=2.3)
    P.line([(118, 120), (124, 160), (127, hem + 3)], 1.7, taper=(.05, .3))
    folds = [[(90, 160), (84, 184), (82, hem)], [(104, 168), (102, 188), (103, hem - 2)], [(134, 168), (139, 188), (140, hem - 4)]]
    for f in folds:
        P.line(f, 1.3, k=.8, taper=(.5, .15))
    P.hatch(s * m, -62, 4.4, .9, th=.6, k=.55)
    if belt:
        fill(P, [(77, 162), (108, 168), (138, 161), (139, 170), (108, 177), (76, 171)], belt, 6, line=1.6)
        fill(P, [(114, 165), (124, 164), (124, 175), (114, 176)], '#d9a441', 5, line=1.4)
    if buttons:
        for y in (134, 150, 186):
            b = P.shape([(128 + (y - 134) * .06, y - 3), (131 + (y - 134) * .06, y), (128 + (y - 134) * .06, y + 3), (125 + (y - 134) * .06, y)], 6)
            P.base(b, 0); P.wash(b, buttons, 1, warp=0); P.contour([(128 + (y - 134) * .06, y - 3), (131 + (y - 134) * .06, y), (128 + (y - 134) * .06, y + 3), (125 + (y - 134) * .06, y)], 1.1, n=5)
    if collar:
        fill(P, [(88, 114), (110, 108), (132, 114), (136, 124), (122, 130), (112, 124), (98, 131), (86, 125)], collar, 9, line=1.8)
    return m


def strap(P, col='#6b4630'):
    fill(P, [(84, 124), (90, 119), (134, 172), (130, 178)], col, 4, line=1.4)


def pack(P, col, roll='#b9603c', extra=None):
    """Рюкзак за спиной."""
    fill(P, [(48, 132), (62, 118), (90, 118), (94, 150), (92, 186), (64, 190), (46, 178), (42, 154)], col, 24, line=2.2)
    P.line([(46, 150), (66, 156), (92, 152)], 1.6)
    fill(P, [(60, 148), (74, 150), (74, 166), (66, 169), (59, 163)], '#8a6240', 6, line=1.4)
    if roll:
        fill(P, [(42, 112), (60, 104), (92, 104), (96, 112), (92, 121), (60, 122), (44, 122)], roll, 9, line=1.9)
        P.line([(46, 112), (52, 116), (48, 120), (44, 117)], 1.2)
        for x in (62, 82):
            P.line([(x, 104), (x + 2, 112), (x, 121)], 2.2, '#4b3226')
    if extra:
        extra(P)


def furry(P, m, s, d, n, col, L=(4, 8), th=.25, w=.95, k=.75):
    P.fur(m, d, n, L, w, col, k, s, th, over=True)


# --- головы ---------------------------------------------------------------
def fox_head(P, closed=False):
    for e, c in (([(116, 48), (124, 6, 1), (142, 48), (130, 58)], '#c8602c'),):
        fill(P, e, c, 12); fill(P, [(121, 46), (125, 20, 1), (134, 46), (127, 52)], '#5a3a34', 8, line=0)
    out = [(78, 74), (92, 48), (116, 40), (138, 50), (150, 66), (170, 80), (182, 88), (178, 97), (160, 104), (140, 114), (112, 120), (88, 116), (70, 122, 1), (76, 106), (62, 104, 1), (74, 92)]
    m, s = fill(P, out, '#d2692f', 34, '#6b3040')
    w = P.shape([(182, 92), (160, 90), (142, 92), (128, 86), (112, 92), (94, 98), (72, 98), (60, 106), (76, 108), (70, 124), (90, 118), (114, 122), (142, 116), (164, 106)]) * m
    P.lift(P.warp(w, 2.4), .82); P.wash(w, '#8d7f9a', .3, edge=.3, grad=((0, 96), (0, 122), 0, 1))
    furry(P, m * (1 - w), s, lambda x, y: math.pi * .82 + (y - 80) * .008, 150, '#7a3420', (5, 9), .2)
    furry(P, w, s, lambda x, y: math.pi * .8, 50, '#6e5f66', (5, 9), .1)
    fill(P, [(84, 60), (88, 14, 1), (112, 44), (104, 58)], '#cf662e', 14); fill(P, [(90, 54), (92, 28, 1), (104, 48), (99, 56)], '#5a3a34', 8, line=0)
    P.fur(P.shape([(88, 56), (94, 40), (102, 52)]), lambda x, y: -1.9, 14, (6, 10), 1, '#f0dcc0', .3)
    fill(P, [(174, 82), (184, 84), (186, 91), (178, 95), (172, 90)], '#3a2a30', 6, line=1.4)
    if closed:
        P.line([(131, 76), (138, 80), (146, 77)], 2.2)
    else:
        eye(P, 138, 77, 4.8)
    P.line([(130, 66), (138, 63), (147, 67)], 1.8, k=.9)
    P.line([(178, 96), (166, 101), (152, 100)], 1.6)
    P.lines([spline(q, False, 5) for q in ([(166, 94), (158, 98), (150, 107)], [(168, 95), (163, 102), (159, 110)])], .8, k=.7)


def badger_head(P, closed=False):
    fill(P, [(88, 54), (84, 38), (96, 32), (108, 44), (102, 58)], '#4a4048', 10); P.lift(P.shape([(90, 46), (94, 38), (101, 44), (98, 52)]), .6)
    out = [(74, 80), (84, 54), (108, 42), (132, 48), (150, 66), (168, 82), (182, 92), (180, 102), (164, 108), (142, 116), (112, 122), (88, 116), (74, 104)]
    m, s = fill(P, out, '#e6dccb', 34, '#5a5068', k=.5)
    st = P.shape([(76, 92), (92, 70), (120, 62), (146, 74), (168, 90), (150, 94), (128, 92), (104, 98), (84, 108)]) * m
    P.wash(st, '#3b3038', 1.15, edge=.4, warp=1.2)
    top = P.shape([(76, 74), (88, 50), (108, 40), (118, 42), (100, 54), (84, 78)]) * m
    P.wash(top, '#4a4048', .9, warp=1.2)
    furry(P, m, s, lambda x, y: math.pi * .85, 170, '#4b414c', (5, 10), .12)
    fill(P, [(112, 50), (116, 34), (128, 34), (132, 48), (124, 58)], '#4a4048', 9); P.lift(P.shape([(117, 46), (120, 39), (126, 41), (125, 50)]), .6)
    fill(P, [(172, 84), (183, 86), (187, 95), (178, 100), (170, 94)], '#2e2428', 7, line=1.4)
    if closed:
        P.line([(131, 80), (138, 84), (145, 81)], 2.6, '#efe4cf')
    else:
        a = P.shape([(132, 80), (138, 74), (145, 79), (143, 86), (135, 87)]); P.lift(a, .9); eye(P, 139, 81, 4)
    P.line([(180, 101), (166, 106), (150, 104)], 1.6)
    # очки-пенсне
    P.line([(150, 80), (146, 71), (136, 68), (128, 75), (129, 86), (138, 92), (147, 89), (150, 80)], 1.8, '#a5742a', n=6, taper=(.01, .01), dry=0)
    P.line([(129, 79), (112, 74), (96, 70)], 1.3, '#a5742a', dry=0)


def hare_head(P, closed=False):
    fill(P, [(112, 52), (112, 20), (124, -6 + 10, 0), (136, 14), (132, 40), (126, 56)], '#b59a7c', 12); fill(P, [(118, 46), (119, 22), (125, 12), (130, 22), (126, 44)], '#c98a7e', 8, line=0)
    out = [(82, 84), (90, 60), (112, 48), (134, 54), (148, 70), (162, 82), (166, 94), (156, 106), (138, 116), (112, 120), (90, 112)]
    m, s = fill(P, out, '#bfa486', 32, '#5e4a5c')
    w = P.shape([(168, 92), (150, 88), (134, 96), (120, 108), (96, 112), (112, 124), (140, 120), (160, 108)]) * m
    P.lift(P.warp(w, 2), .75)
    furry(P, m, s, lambda x, y: math.pi * .85, 150, '#6a5144', (4, 9), .15)
    fill(P, [(84, 66), (66, 40), (54, 14), (62, 6), (78, 18), (94, 40), (102, 56)], '#b89d80', 12); fill(P, [(84, 56), (72, 38), (62, 18), (68, 14), (80, 28), (92, 48)], '#c98a7e', 8, line=0)
    fill(P, [(157, 84), (166, 83), (169, 89), (163, 94), (157, 90)], '#8a4a4a', 5, line=1.3)
    P.line([(163, 94), (161, 101), (152, 104)], 1.5); P.line([(161, 100), (165, 104)], 1.3)
    t = P.shape([(156, 103), (163, 103), (163, 111), (157, 110)], 4); P.base(t, 0); P.contour([(156, 103), (163, 103), (163, 111), (157, 110)], 1.1, n=4)
    if closed:
        P.line([(132, 78), (139, 82), (146, 79)], 2.2)
    else:
        eye(P, 139, 78, 5.2)
    P.line([(130, 65), (138, 61), (147, 65)], 1.6)
    P.lines([spline(q, False, 5) for q in ([(152, 95), (164, 100), (178, 101)], [(151, 98), (162, 106), (174, 111)], [(150, 92), (166, 93), (180, 90)])], .8, k=.7)


def toad_head(P, closed=False):
    out = [(72, 92), (82, 66), (104, 54), (128, 52), (152, 58), (172, 76), (178, 94), (166, 110), (136, 120), (104, 120), (80, 112)]
    m, s = fill(P, out, '#8d9a4a', 36, '#3f4a4c')
    b = P.shape([(178, 96), (150, 102), (110, 104), (76, 100), (84, 116), (110, 124), (142, 122), (168, 110)]) * m
    P.lift(P.warp(b, 2), .55); P.wash(b, '#d8c178', .4)
    for x, y, q in ((96, 72, 5), (112, 64, 4), (90, 86, 4), (118, 80, 5), (104, 90, 3.5), (150, 66, 3)):
        w = [(x - q, y), (x, y - q * .9), (x + q, y), (x, y + q * .8)]
        fill(P, w, '#717f3a', 5, line=1.2, gaps=2)
    P.line([(176, 97), (150, 104), (118, 104), (92, 96)], 2.2, taper=(.05, .2))
    P.line([(92, 96), (88, 91)], 1.6)
    fill(P, [(124, 60), (126, 42), (140, 36), (154, 42), (157, 58), (142, 66)], '#97a552', 14)
    e = P.shape([(131, 53), (134, 45), (143, 42), (151, 48), (151, 57), (141, 61)])
    if closed:
        P.line([(130, 54), (141, 58), (152, 54)], 2.2)
    else:
        P.lift(e, .95); P.wash(e, '#e0a63a', .8); P.contour([(131, 53), (134, 45), (143, 42), (151, 48), (151, 57), (141, 61)], 1.6)
        P.lines([np.array([(136, 52), (142, 51.4), (149, 52)], np.float32)], 5, taper=(.3, .3), dry=0)
    fill(P, [(96, 56), (99, 44), (108, 40), (116, 46), (116, 56)], '#8d9a4a', 10)
    P.lines([np.array([(171, 82), (173, 84)], np.float32)], 2.4)


def hedge_head(P, closed=False):
    r = P.rng
    sp = []
    for i in range(210):
        t = 1.9 + r.random() * 3.0
        q = r.random() ** .5
        x, y = 104 + math.cos(t) * 26 * q, 84 + math.sin(t) * 26 * q
        l = 20 + r.random() * 14
        a = t + (r.random() - .5) * .35 - .25
        sp.append(np.array([(x, y), (x + math.cos(a) * l * .5, y + math.sin(a) * l * .5), (x + math.cos(a + .1) * l, y + math.sin(a + .1) * l)], np.float32))
    s_, c = P._ctx()
    for z in sp:
        p = P._stroke_poly(z, 5, 0, .9, .1, 0); c.move_to(*map(float, p[0])); [c.line_to(*map(float, t)) for t in p[1:]]; c.close_path(); c.fill()
    m0 = P._arr(s_); P.base(m0, 0); P.wash(m0, '#7a5c46', .8, warp=0)
    P.lines(sp, 1.7, '#3d2a24', k=.85, taper=(.02, .9)); P.lines(sp[::5], 1.2, '#e8d3a8', k=0.0)
    out = [(96, 92), (100, 70), (118, 60), (136, 66), (150, 80), (170, 88), (178, 94), (172, 102), (152, 108), (130, 116), (108, 114)]
    m, s = fill(P, out, '#d8b58c', 26, '#6a4a54')
    furry(P, m, s, lambda x, y: math.pi * .85, 70, '#7a5a46', (4, 7), .2)
    fill(P, [(168, 86), (178, 86), (182, 93), (175, 98), (168, 94)], '#2e2428', 6, line=1.3)
    fill(P, [(98, 78), (100, 64), (112, 62), (116, 74), (108, 84)], '#c79f78', 9); 
    if closed:
        P.line([(130, 82), (137, 86), (144, 83)], 2.2)
    else:
        eye(P, 137, 83, 4.4)
    P.line([(174, 99), (162, 104), (150, 102)], 1.5)
    P.line([(129, 72), (136, 70), (143, 74)], 1.5)


# --- шапки и мелочи ---------------------------------------------------------
def rainhat(P):
    fill(P, [(62, 62), (84, 50), (92, 26), (116, 18), (134, 28), (138, 46), (158, 52), (162, 60), (130, 64), (96, 66), (70, 74)], '#d9a22f', 24, '#7a4a30', line=2.2)
    P.line([(86, 50), (110, 54), (138, 47)], 1.6)


def scarf(col):
    def g(P):
        fill(P, [(84, 116), (108, 110), (132, 112), (138, 122), (126, 131), (104, 132), (84, 128)], col, 9, '#5a2638', line=2)
        P.line([(88, 122), (108, 124), (132, 118)], 1.2)
    return g


def scarf_tail(col):
    def g(P):
        fill(P, [(86, 118), (92, 126), (76, 140), (58, 146), (40, 160, 1), (36, 148), (44, 136), (64, 126)], col, 9, '#5a2638', line=1.8)
        P.lines([np.array([(44, 152), (39, 158)], np.float32), np.array([(42, 146), (36, 151)], np.float32)], 1.2)
    return g


def tophat(P):
    fill(P, [(70, 60), (92, 54), (120, 52), (146, 56), (148, 62), (120, 66), (92, 68), (72, 68)], '#4a5a52', 8, '#26303a', line=2)
    fill(P, [(88, 58), (82, 20), (96, 13), (118, 12), (130, 18), (128, 56), (108, 60)], '#55675c', 22, '#26303a', line=2.2)
    fill(P, [(87, 46), (108, 50), (129, 45), (128, 55), (108, 60), (88, 57)], '#b5472f', 6, line=1.5)
    fill(P, [(120, 46), (122, 26), (132, 6, 1), (134, 28), (128, 46)], '#e8dcc0', 7, line=1.5); P.line([(124, 46), (128, 28), (132, 10)], 1)


def leafhat(P):
    fill(P, [(58, 60), (76, 36), (104, 24), (136, 28), (160, 44), (172, 58, 1), (150, 58), (120, 54), (90, 58)], '#5f8a4c', 22, '#244640', line=2.2)
    P.line([(172, 57), (130, 42), (92, 44), (62, 59)], 1.7)
    for a, b in (((112, 42), (120, 28)), ((128, 43), (142, 32)), ((92, 45), (92, 31)), ((112, 42), (116, 53)), ((132, 44), (140, 56)), ((90, 46), (80, 55))):
        P.line([a, ((a[0] + b[0]) / 2 + 2, (a[1] + b[1]) / 2), b], 1.1, k=.8)
    P.line([(62, 59), (50, 66), (44, 62)], 3, '#4a6a3a')


def teapot(P):
    fill(P, [(56, 96), (52, 84), (60, 76), (76, 74), (90, 80), (92, 92), (86, 102), (64, 103)], '#b86a3c', 16, '#5a2a34', line=2)
    fill(P, [(62, 77), (66, 70), (78, 69), (84, 77), (74, 80)], '#c97a48', 6, line=1.6)
    fill(P, [(70, 70), (72, 64), (77, 66), (77, 70)], '#5b3b2c', 4, line=1.2)
    P.line([(54, 92), (44, 88), (38, 78)], 4.4, '#a55c34', taper=(.02, .3)); P.line([(90, 82), (100, 82), (100, 94), (90, 97)], 2.8, '#5b3b2c')


def maptube(P):
    fill(P, [(40, 92), (52, 84), (98, 168), (86, 176)], '#8b6038', 9, '#4a2a34', line=2)
    fill(P, [(37, 92), (52, 82), (57, 90), (42, 100)], '#c79a4a', 6, line=1.6)


def lantern(P, x=100, y=184):
    P.line([(x, y), (x + 2, y + 8)], 1.8)
    fill(P, [(x - 8, y + 12), (x + 1, y + 6), (x + 11, y + 12), (x + 9, y + 30), (x - 6, y + 30)], '#e9b84a', 10, '#a4502a', line=1.9)
    P.line([(x + 1, y + 8), (x + 1, y + 30)], 1.4); P.line([(x - 9, y + 30), (x + 11, y + 30)], 2.6)


def tail_fox(P):
    m, s = fill(P, [(92, 186), (74, 196), (50, 190), (30, 164), (24, 136, 1), (42, 146), (60, 158), (80, 166), (96, 172)], '#d2692f', 18, '#6b3040')
    w = P.shape([(24, 134), (22, 150), (34, 170), (44, 160), (46, 150)]) * m; P.lift(P.warp(w, 2.4), .85)
    furry(P, m, s, lambda x, y: math.pi * 1.2, 130, '#7a3420', (6, 11), .15)


def tail_small(col, x=74, y=190, r=12, dark='#5a4a48'):
    def g(P):
        m, s = fill(P, [(x + r, y - r * .6), (x, y - r), (x - r, y), (x - r * .5, y + r * .9), (x + r * .8, y + r * .7)], col, 10, '#5a4a60')
        furry(P, m, s, lambda a, b: math.atan2(b - y, a - x), 50, dark, (4, 8), .1)
    return g


def hero(kind):
    if kind == 'fox':
        R = Rig(3); boot, trou, c = leg('#4f6b52', '#6d5a4a'), None, '#dba52f'
        R.part('tail', (92, 180), tail_fox)
        R.part('pack', (92, 150), lambda P: pack(P, '#7d6a45', '#4f7480'))
        R.part('legB', (98, 188), leg('#3f5a48', '#5a4a40')(98)); R.part('legF', (116, 188), leg('#4f6b52', '#6d5a4a')(116))
        R.part('armB', (122, 136), arm('#c18f28', '#3d2c2c', 122))
        R.part('body', (108, 200), lambda P: (coat(P, '#dba52f', '#7a4a30', belt=None, buttons='#5a3a2a', collar='#c8912a'), strap(P)))
        R.part('head', (112, 114), fox_head); R.part('headC', (112, 114), lambda P: fox_head(P, True)); R.part('hat', (112, 114), None or rainhat)
        R.part('armF', (98, 136), arm('#dba52f', '#3d2c2c', 98))
    elif kind == 'badger':
        R = Rig(5)
        R.part('tail', (80, 190), tail_small('#8d8490', 70, 192, 10))
        R.part('pack', (92, 150), lambda P: pack(P, '#8a5b3c', '#c9b48a', teapot))
        R.part('legB', (98, 188), leg('#4a3428', '#3e4658')(98)); R.part('legF', (116, 188), leg('#5d4030', '#4a5468')(116))
        R.part('armB', (122, 136), arm('#35506a', '#3a3038', 122))
        R.part('body', (108, 200), lambda P: (coat(P, '#41627f', '#232a48', hem=208, wide=1.25, buttons='#d9a441', collar='#c9b48a'),))
        R.part('head', (112, 114), badger_head); R.part('headC', (112, 114), lambda P: badger_head(P, True))
        R.part('armF', (98, 136), arm('#41627f', '#3a3038', 98, cuff='#c9b48a'))
    elif kind == 'hare':
        R = Rig(7)
        R.part('tail', (78, 190), tail_small('#efe4d2', 72, 190, 13, '#8d7a6c'))
        R.part('tube', (92, 150), maptube)
        R.part('stail', (88, 122), scarf_tail('#c0402f'))
        R.part('legB', (98, 188), leg('#7a5a40', '#8f7c60')(98)); R.part('legF', (116, 188), leg('#8f6a48', '#a08c6c')(116))
        R.part('armB', (122, 136), arm('#6f7f58', '#b59a7c', 122))
        R.part('body', (108, 200), lambda P: (coat(P, '#8a9a68', '#3c4650', hem=200, wide=.6, belt='#6b4630'), strap(P)))
        R.part('scarf', (108, 122), scarf('#c0402f'))
        R.part('head', (112, 114), hare_head); R.part('headC', (112, 114), lambda P: hare_head(P, True))
        R.part('armF', (98, 136), arm('#8a9a68', '#bfa486', 98))
    elif kind == 'toad':
        R = Rig(9); R.order = ['tail', 'pack', 'armB', 'legB', 'legF', 'body', 'hat', 'head', 'headC', 'armF']
        R.part('pack', (92, 150), lambda P: pack(P, '#8c7350', '#a24a5a'))
        R.part('legB', (98, 188), leg('#a08a3a', '#6d7a3c')(98)); R.part('legF', (116, 188), leg('#b89c40', '#7d8a44')(116))
        R.part('armB', (122, 136), arm('#7a3348', '#8d9a4a', 122))
        R.part('body', (108, 200), lambda P: (coat(P, '#94405a', '#3a2448', hem=206, wide=1.5, buttons='#e0c26a', collar='#e3d2a4'),))
        R.part('head', (112, 114), toad_head); R.part('headC', (112, 114), lambda P: toad_head(P, True)); R.part('hat', (112, 114), leafhat)
        R.part('armF', (98, 136), arm('#94405a', '#97a552', 98))
    else:
        R = Rig(11)
        def spines(P):
            r = P.rng; sp = []
            for i in range(170):
                y = 120 + r.random() * 72; x = 92 - r.random() * 14; l = 18 + r.random() * 14; a = math.pi * (.93 - (y - 150) * .003) + (r.random() - .5) * .4
                sp.append(np.array([(x, y), (x + math.cos(a) * l * .5, y + math.sin(a) * l * .5), (x + math.cos(a) * l, y + math.sin(a) * l + 2)], np.float32))
            s_, c = P._ctx()
            for z in sp:
                p = P._stroke_poly(z, 5, 0, .9, .1, 0); c.move_to(*map(float, p[0])); [c.line_to(*map(float, t)) for t in p[1:]]; c.close_path(); c.fill()
            m0 = P._arr(s_); P.base(m0, 0); P.wash(m0, '#7a5c46', .8, warp=0); P.lines(sp, 1.7, '#3d2a24', k=.85, taper=(.02, .9))
        R.part('pack', (92, 150), spines)
        R.part('legB', (98, 188), leg('#4a3a3a', '#6a5040')(98)); R.part('legF', (116, 188), leg('#5c4844', '#7a5c48')(116))
        R.part('armB', (122, 136), lambda P: (arm('#a08a64', '#c79f78', 122)(P), lantern(P, 124, 182)))
        R.part('body', (108, 200), lambda P: (coat(P, '#c0a878', '#5a4460', hem=202, wide=.9, belt='#7a4030', collar='#8a5c40'),))
        R.part('head', (112, 114), hedge_head); R.part('headC', (112, 114), lambda P: hedge_head(P, True)); R.part('hat', (112, 114), tophat)
        R.part('armF', (98, 136), arm('#c0a878', '#d8b58c', 98))
    return R


ORDER = ['tail', 'pack', 'tube', 'stail', 'armB', 'legB', 'legF', 'body', 'scarf', 'head', 'headC', 'hat', 'armF']


def compose(R, pose, S=2):
    out = np.zeros((H * S, W * S, 4), np.float32)
    gx, gy, grot, gs = pose.get('all', (0, 0, 0, 1))
    order = pose.get('order', R.order if hasattr(R, 'order') else ORDER)
    for n in order:
        if n not in R.parts or (n == 'headC') != (pose.get('blink', False)) and n in ('head', 'headC'):
            continue
        im, (px, py) = R.parts[n]
        key = 'head' if n in ('headC', 'hat') else n
        if key == 'pack' or key == 'tube' or key == 'scarf':
            key = 'body' if key not in pose else key
        dx, dy, rot = pose.get(key, (0, 0, 0))[:3]
        sy = pose.get('sq', 1)
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        M1 = np.array([[c, -s, px - c * px + s * py + dx], [s, c, py - s * px - c * py + dy], [0, 0, 1]])
        if key not in ('legB', 'legF'):
            M1 = np.array([[1, 0, 0], [0, sy, 200 * (1 - sy)], [0, 0, 1]]) @ M1
        c, s = math.cos(math.radians(grot)) * gs, math.sin(math.radians(grot)) * gs
        cx, cy = 108, G - 60 if grot else G
        M2 = np.array([[c, -s, cx - c * cx + s * cy + gx], [s, c, cy - s * cx - c * cy + gy], [0, 0, 1]])
        M = M2 @ M1
        M[:2, 2] *= S
        w = cv2.warpAffine(im, M[:2].astype(np.float32), (W * S, H * S), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
        a = w[..., 3:4]
        out[..., :3] = out[..., :3] * (1 - a) + w[..., :3] * a
        out[..., 3:4] = np.maximum(out[..., 3:4], a)
    return out


def cutout(im, border=3.2, S=2, seed=0):
    """Белая кромка вырезанной фигурки по общему силуэту."""
    h, w = im.shape[:2]
    rng = np.random.default_rng(seed)
    al = im[..., 3]
    d = cv2.distanceTransform((al < .5).astype(np.uint8), cv2.DIST_L2, 5) / S
    b = border * (.75 + .5 * fbm(rng, h, w, 40, 2))
    bm = np.clip((b - d) * S + .5, 0, 1)
    edge = PAPER * 1.02
    out = im.copy()
    out[..., :3] = im[..., :3] * al[..., None] + edge * (1 - al[..., None]) if False else np.where(al[..., None] > 0, im[..., :3] * al[..., None] + edge * (1 - al[..., None]), edge)
    out[..., 3] = np.maximum(al, bm)
    return np.clip(out, 0, 1)


def frames():
    """Набор поз: idle×6, walk×8, carry×8, down, cheer×2, write."""
    F = []
    for i in range(6):
        t = i / 6 * 6.283
        b = math.sin(t)
        F.append(('idle', dict(sq=1 + .012 * b, head=(0, .6 * b, -1 + 1.4 * math.sin(t + .6)), armF=(0, 0, 3 + 2 * b), armB=(0, 0, -4 - 2 * b), tail=(0, 0, 5 * math.sin(t + 1)), stail=(0, 0, 5 * math.sin(t + 2)), blink=i == 4)))
    for kind in ('walk', 'carry'):
        for i in range(8):
            t = i / 8 * 6.283
            s, c = math.sin(t), math.cos(t)
            up = abs(math.sin(t)) * -5 + 2
            f = dict(all=(0, up, 2.5, 1), body=(0, 0, 1.5 * c), legF=(0, -max(0, c) * 4, 27 * s * -1), legB=(0, -max(0, -c) * 4, 27 * s), head=(1, 1.2 * math.sin(2 * t), 2.5 * math.sin(2 * t + 1)),
                     tail=(0, 0, 9 * math.sin(t + 1)), stail=(0, 0, 14 + 12 * math.sin(2 * t)))
            if kind == 'walk':
                f.update(armF=(0, 0, 26 * s), armB=(0, 0, -26 * s))
            else:
                f.update(armF=(2, 2, -74 + 3 * c), armB=(0, 2, -80 + 3 * c))
            F.append((kind, f))
    F.append(('down', dict(all=(46, 8, -80, .84), blink=True, armF=(0, 0, 40), armB=(0, 0, -50), legF=(0, 0, -18), legB=(0, 0, 14), head=(0, 0, 8), stail=(0, 0, 30))))
    for i in range(2):
        F.append(('cheer', dict(all=(0, -9 * i, -3 + 6 * i, 1), armF=(2, 0, -96 + 14 * i), armB=(2, -4, -138 + 22 * i), head=(0, 0, -9), legF=(0, 0, -14 * i), legB=(0, 0, 12 * i), tail=(0, 0, 12 * i), stail=(0, 0, 25), blink=i == 0)))
    return F


KINDS = ['fox', 'badger', 'hare', 'toad', 'hedgehog']

if __name__ == '__main__':
    import time
    t = time.time()
    fr = frames()
    ims = []
    for k in KINDS:
        R = hero(k)
        for j in (0, 7, 16, 22, 24):
            ims.append(resize_rgba(cutout(compose(R, fr[j][1])), (W, H)))
    preview(ims, '/tmp/heroes.png', cols=5)
    print(time.time() - t)
