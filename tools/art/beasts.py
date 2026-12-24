"""Звери: медведь-пригорок, цапля-великан, чернильный волк."""
from paint import *
from heroes import fill, furry, eye, cutout


class Rig:
    def __init__(self, w, h, seed):
        self.w, self.h, self.seed, self.parts, self.order = w, h, seed, {}, []

    def part(self, name, pivot, fn):
        P = Paint(self.w, self.h, 2, self.seed * 31 + len(self.parts) * 7 + 1)
        fn(P)
        self.parts[name] = (P.rgba(0), pivot)
        self.order.append(name)

    pad = (0, 0, 0)      # поля слева, сверху, справа: чтобы выпад не обрезался

    def compose(self, pose):
        S = 2
        pl, pt, pr = self.pad
        W, H = (self.w + pl + pr) * S, (self.h + pt) * S
        out = np.zeros((H, W, 4), np.float32)
        G = pose.get('all', (0, 0, 0))
        gp = pose.get('gp', (self.w / 2, self.h - 12))
        for n in self.order:
            if n in pose.get('hide', ()):
                continue
            im, (px, py) = self.parts[n]
            M = np.eye(3)
            # цепочка родителей: деталь наследует поворот корпуса
            chain = [(n, (px, py))]
            par = pose.get('parent', {}).get(n) or self.parent.get(n)
            while par:
                chain.append((par, self.parts[par][1])); par = self.parent.get(par)
            for nm, (x, y) in chain:
                dx, dy, r = pose.get(nm, (0, 0, 0))
                M = mat(x, y, dx, dy, r) @ M
            M = mat(gp[0], gp[1], *G) @ M
            M = mat(0, 0, pl, pt, 0) @ M
            M[:2, 2] *= S
            w = cv2.warpAffine(im, M[:2].astype(np.float32), (W, H), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
            a = w[..., 3:4]
            out[..., :3] = out[..., :3] * (1 - a) + w[..., :3] * a
            out[..., 3:4] = np.maximum(out[..., 3:4], a)
        return out
    parent = {}


def mat(x, y, dx, dy, r):
    c, s = math.cos(math.radians(r)), math.sin(math.radians(r))
    return np.array([[c, -s, x - c * x + s * y + dx], [s, c, y - s * x - c * y + dy], [0, 0, 1]])


def minispruce(P, x, y, h, col='#4f7a56'):
    P.line([(x, y + 3), (x, y - h * .3)], 3, '#5a3c2c')
    for i in range(4):
        t = i / 4
        yb = y - h * .18 - h * .2 * i; w = h * .3 * (1 - t * .75)
        fill(P, [(x, yb - h * .32, 1), (x + w * .5, yb - h * .08), (x + w, yb + 2, 1), (x + w * .4, yb - 1), (x, yb + 3), (x - w * .4, yb - 1), (x - w, yb + 2, 1), (x - w * .5, yb - h * .08)], col, 7, '#1f3a3a', line=1.3, gaps=2, n=5)


# --- медведь ----------------------------------------------------------------
BR, BRD, BRS = '#8d6042', '#3a241c', '#3f2836'


def bear():
    R = Rig(360, 270, 21)
    G = 256

    def bleg(x, w, col, back=False):
        def g(P):
            pts = [(x - w, 160), (x + w * .9, 158), (x + w * .85, 200), (x + w * .7, 226), (x + w * 1.15, 238), (x + w * 1.2, G - 3), (x - w * .6, G), (x - w * .95, 238), (x - w * .75, 205)]
            m, s = fill(P, pts, col, 20, BRS)
            furry(P, m, s, lambda a, b: math.pi * .56, 170, BRD, (6, 12), .15, 1.1)
            for i in range(4):
                X = x + w * (.05 + i * .32)
                fill(P, [(X - 3, G - 9), (X + 3, G - 9), (X + 5.5, G - 1, 1), (X - 1, G - 2)], '#e9dcc0', 3, line=1.2, n=5)
            P.al[int((G + 1) * 2):] = 0
        return g

    R.pad = (10, 34, 24)
    R.part('legB2', (92, 180), bleg(96, 19, '#704833'))
    R.part('legF2', (230, 180), bleg(232, 17, '#704833'))

    def body(P):
        pts = [(48, 150), (60, 112), (98, 88), (140, 84), (180, 70), (222, 62), (258, 82), (280, 118), (276, 160), (250, 194), (200, 204), (150, 208), (100, 212), (64, 200), (46, 176)]
        m, s = fill(P, pts, BR, 62, BRS, ((.34, .3), (.56, .36), (.8, .3)), line=2.6)
        furry(P, m, s, lambda x, y: math.pi * (.9 - (y - 130) * .0035), 1100, BRD, (8, 17), .22, 1.2)
        furry(P, m, s, lambda x, y: math.pi * .9, 160, '#c4946a', (7, 13), .0, 1.0, .35)
        # моховая спина
        ms = [(62, 118), (76, 98), (110, 82), (142, 78), (178, 64), (216, 56), (246, 68), (250, 82), (228, 88), (214, 100), (196, 90), (174, 100), (150, 98), (134, 112), (112, 104), (92, 118), (76, 122)]
        mm, _ = fill(P, ms, '#8a9a45', 18, '#33492f', line=0)
        r = P.rng
        pts2 = [(70 + r.random() * 176, 0) for _ in range(150)]
        pts2 = [(x, np.interp(x, [62, 110, 178, 216, 250], [112, 88, 72, 64, 78]) + r.random() * 16) for x, _ in pts2]
        P.dabs(pts2, 3.4, '#6d8038', .6); P.dabs(pts2[::2], 2.8, '#b5bf5e', .6, base=True)
        P.contour(ms, 1.3, gaps=12)
        minispruce(P, 118, 88, 44); minispruce(P, 150, 82, 30, '#5f8a5a'); minispruce(P, 206, 62, 38, '#457056')
        for x, y in ((178, 70), (92, 98), (232, 66)):
            P.dabs([(x + math.cos(t) * 3, y - 6 + math.sin(t) * 3) for t in np.linspace(0, 6.28, 6)[:-1]], 2.6, '#e8e0f0', .4, base=True); P.dabs([(x, y - 6)], 1.7, '#d99a2f', 1)
    R.part('body', (160, 190), body)

    def head(P):
        for e in ([(262, 76), (256, 54), (272, 48), (284, 62), (278, 78)],):
            fill(P, e, '#7d5238', 10, BRS)
        pts = [(240, 104), (250, 78), (276, 66), (300, 74), (314, 94), (336, 108), (346, 118), (342, 130), (322, 138), (300, 146), (274, 154), (248, 146), (236, 126)]
        m, s = fill(P, pts, BR, 32, BRS, line=2.5)
        furry(P, m, s, lambda x, y: math.pi * .85, 330, BRD, (6, 13), .2, 1.1)
        mz = P.shape([(312, 100), (334, 108), (346, 118), (342, 130), (322, 136), (306, 126)]) * m
        P.lift(P.warp(mz, 2), .45); P.wash(mz, '#c79a6c', .4)
        fill(P, [(334, 104), (346, 108), (350, 116), (341, 121), (332, 113)], '#2a1c20', 7, line=1.4)
        P.line([(343, 122), (330, 133), (312, 134), (302, 128)], 2)
        fill(P, [(322, 133), (328, 132), (327, 141, 1)], '#f0e4c8', 3, line=1.1, n=4)
        eye(P, 302, 95, 4.6); P.line([(290, 88), (302, 84), (312, 90)], 2.8)
        fill(P, [(250, 82), (240, 60), (256, 50), (270, 62), (268, 82)], '#8d6042', 11, BRS); fill(P, [(253, 76), (248, 63), (257, 58), (264, 67), (262, 78)], '#5a3a34', 7, line=0)
    R.part('legB1', (76, 180), bleg(78, 21, BR))
    R.part('head', (250, 124), head)
    R.part('legF1', (252, 178), bleg(254, 19, BR))
    R.parent = {'head': 'body'}
    F = []
    for i in range(8):
        t = i / 8 * 6.283
        s, c = math.sin(t), math.cos(t)
        q = lambda p: (0, -max(0, math.cos(t + p)) * 7, -22 * math.sin(t + p))
        F.append(('walk', dict(all=(0, -2 - 2 * math.cos(2 * t), 0), body=(0, 0, 2 * math.sin(2 * t)), head=(0, 2 * s, 4 * math.sin(2 * t + 1)), legB1=q(0), legF1=q(math.pi * .55), legB2=q(math.pi), legF2=q(math.pi * 1.55))))
    for i in range(4):
        t = i / 4 * 6.283
        F.append(('idle', dict(body=(0, 1.4 * math.sin(t), 0), head=(0, 1.5 * math.sin(t + .7), 5 + 4 * math.sin(t + 1)))))
    F.append(('attack', dict(all=(-14, 0, -16), gp=(80, 250), head=(0, 0, -12), legF1=(0, -10, -46), legF2=(0, -6, -24))))
    F.append(('attack', dict(all=(6, 0, -6), gp=(80, 250), head=(6, 4, 14), legF1=(6, -12, -74), legF2=(0, 0, -30))))
    F.append(('attack', dict(all=(10, 2, 3), head=(8, 10, 18), legF1=(6, 0, -18), legF2=(4, 0, -10), legB1=(-6, 0, 14))))
    return R, F


# --- цапля -------------------------------------------------------------------
def heron():
    R = Rig(320, 400, 23)
    G = 386
    HB, HD = '#8ea3b5', '#2f3a52'

    def hleg(x):
        def g(P):
            P.lines([spline([(x, 222), (x + 4, 268), (x - 6, 300)], False, 8)], 9, '#3f3128', taper=(0, 0), wob=.2)
            fill(P, [(x - 6, 220), (x + 8, 220), (x + 9, 266), (x + 4, 300), (x - 4, 300), (x + 1, 266)], '#b98a4a', 6, '#5a3430', line=1.7)
            fill(P, [(x - 6, 296), (x + 4, 294), (x + 6, 302), (x + 2, 372), (x - 4, 372), (x - 7, 306)], '#b98a4a', 6, '#5a3430', line=1.7)
            for a, b in ((20, -3), (14, 4), (-12, 1)):
                P.lines([spline([(x - 1, 370), (x + a * .6, 376 + b * .3), (x + a, G - 4 + b * .4)], False, 6)], 5, '#8a5f34', taper=(0, .6))
            P.base(P.warp(P.poly(spline([(x - 14, G), (x - 6, 370), (x + 4, 370), (x + 22, G - 4), (x + 4, G - 8)], True, 5)), .3) * 0)
            for y in range(312, 368, 7):
                P.line([(x - 5, y), (x + 2, y + 1)], .9, k=.7)
        def h(P):
            g(P)
            s, c = P._ctx(); c.set_line_width(5.5)
            for a, b in ((20, -3), (14, 4), (-12, 1)):
                c.move_to(x - 1, 370); c.line_to(x + a * .6, 376 + b * .3); c.line_to(x + a, G - 4 + b * .4); c.stroke()
            P.al = np.maximum(P.al, P._arr(s))
        return h
    R.pad = (0, 0, 100)
    R.part('leg2', (150, 226), hleg(152))

    def body(P):
        # хвост и корпус
        pts = [(36, 226, 1), (60, 196), (92, 172), (130, 156), (168, 156), (196, 172), (204, 194), (190, 218), (160, 236), (120, 242), (80, 236), (54, 238)]
        m, s = fill(P, pts, HB, 44, HD, line=2.4)
        r = P.rng
        # перья слоями
        for row in range(5):
            for i in range(9):
                x = 184 - i * 15 - row * 6 + r.random() * 5; y = 170 + row * 13 + i * 1.6 + r.random() * 4
                if x < 44: continue
                l = 26 + row * 5
                f = [(x, y, 1), (x - l * .4, y - 5), (x - l, y + 5, 1), (x - l * .45, y + 8)]
                fill(P, f, ['#8199ae', '#6f879f', '#9db0be', '#56697f'][(row + i) % 4], 7, HD, line=1.2, gaps=2, n=5)
                P.line([(x, y + 1), (x - l * .8, y + 4)], .8, k=.7)
        for i in range(8):
            y = 222 + i * 2.2; x = 100 - i * 3
            fill(P, [(x, y - 4, 1), (x - 34, y - 2), (x - 66 + i * 3, y + 6 + i * 2, 1), (x - 32, y + 8)], '#3b4a63' if i % 2 else '#4c5e78', 7, '#1c2238', line=1.3, gaps=2, n=5)
        for i in range(9):   # нагрудная бахрома
            x = 186 + r.random() * 16; y = 186 + r.random() * 16; l = 26 + r.random() * 20
            P.lines([spline([(x, y), (x - 2, y + l * .6), (x - 8, y + l)], False, 5)], 3.4, '#e4dccb', k=.4, taper=(.05, .9))
        # тростник и мох на спине
        for i in range(7):
            x = 104 + i * 9 + r.random() * 5; yb = 164 - i * 1.0; l = 22 + r.random() * 24; a = (r.random() - .6) * 14
            fill(P, [(x - 2, yb), (x + a * .4 - 1, yb - l * .6), (x + a, yb - l, 1), (x + a * .4 + 2, yb - l * .6), (x + 3, yb)], '#7c8f4a', 4, '#33492f', line=1.1, n=4)
            if i % 2: fill(P, [(x + a - 3, yb - l - 8), (x + a, yb - l - 14), (x + a + 3, yb - l - 8), (x + a + 2, yb - l + 6), (x + a - 2, yb - l + 6)], '#6b4128', 4, line=1.2, n=5)
    R.part('body', (150, 220), body)

    def neck(P):
        pts = [(176, 176), (190, 158), (206, 138), (206, 112), (192, 92), (190, 66), (206, 48), (222, 52), (214, 72), (214, 92), (228, 112), (230, 144), (212, 172), (196, 196), (180, 196)]
        m, s = fill(P, pts, '#b9c5cc', 13, HD, line=2.2)
        r = P.rng
        for i in range(26):
            t = i / 26; y = 70 + t * 110; x = np.interp(y, [66, 92, 112, 144, 172], [206, 206, 221, 221, 202])
            P.line([(x, y), (x - 1.4, y + 6)], 2.2, k=.8, taper=(.1, .7))
        furry(P, m, s, lambda x, y: math.pi * .55, 90, HD, (6, 11), .2, .9)
    R.part('neck', (186, 180), neck)

    def head(P):
        for i, (dx, dy) in enumerate(((-54, 6), (-46, -4), (-38, 16))):   # хохолок
            P.lines([spline([(202, 38), (202 + dx * .5, 34 + dy * .3), (202 + dx, 40 + dy)], False, 8)], 5, '#1f2436', taper=(.02, .9))
            s, c = P._ctx(); c.set_line_width(4); c.move_to(202, 38); c.line_to(202 + dx * .5, 34 + dy * .3); c.line_to(202 + dx * .85, 40 + dy * .8); c.stroke(); P.al = np.maximum(P.al, P._arr(s))
        fill(P, [(188, 50), (190, 34), (206, 24), (224, 28), (234, 40), (230, 52), (214, 60), (198, 60)], '#e2dfd4', 16, HD)
        cap = P.shape([(186, 40), (194, 26), (208, 20), (226, 26), (232, 36), (214, 34), (200, 40)]); P.wash(cap, '#1f2436', 1.4, warp=.8); P.base(cap * 0)
        fill(P, [(228, 34), (258, 40), (306, 62, 1), (262, 52), (230, 47)], '#d9a03c', 8, '#7a3a24', line=1.9, n=6)
        fill(P, [(226, 46), (258, 53), (300, 66, 1), (256, 62), (226, 55)], '#c4862f', 7, '#7a3a24', line=1.7, n=6)
        eye(P, 217, 42, 4.6); P.lines([spline([(209, 36), (217, 33), (226, 37)], False, 5)], 2)
    R.part('head', (206, 52), head)
    R.part('leg1', (136, 228), hleg(136))
    R.parent = {'neck': 'body', 'head': 'neck'}
    F = []
    for i in range(8):
        t = i / 8 * 6.283
        q = lambda p: (0, -max(0, math.cos(t + p)) * 22, -24 * math.sin(t + p))
        F.append(('walk', dict(all=(0, -3 * abs(math.sin(t)), 0), body=(0, 0, 2 * math.sin(2 * t)), neck=(0, 0, 7 * math.sin(2 * t)), head=(0, 0, -7 * math.sin(2 * t)), leg1=q(0), leg2=q(math.pi))))
    for i in range(4):
        t = i / 4 * 6.283
        F.append(('idle', dict(body=(0, math.sin(t), 0), neck=(0, 0, 4 * math.sin(t)), head=(0, 0, -6 * math.sin(t + .5)), leg1=(0, -14, 16))))
    F.append(('attack', dict(body=(0, 0, -8), neck=(-6, 0, -34), head=(0, 0, 22))))
    F.append(('attack', dict(body=(6, 0, 16), neck=(8, 4, 42), head=(0, 0, -8))))
    F.append(('attack', dict(body=(8, 4, 22), neck=(10, 8, 62), head=(0, 0, -18))))
    return R, F


# --- волк ---------------------------------------------------------------------
def wolf():
    R = Rig(330, 220, 27)
    G = 206
    WC, WD, WS = '#5d6785', '#171a2c', '#20183a'

    def wleg(x, w, col, hind):
        def g(P):
            if hind:
                pts = [(x - w * 1.3, 116), (x + w * 1.3, 114), (x + w * 1.2, 140), (x + w * .1, 158), (x + w * .5, 184), (x + w * 1.4, 198), (x + w * 1.4, G), (x - w * .4, G), (x - w * .7, 188), (x - w * 1.0, 162), (x - w * 1.2, 142)]
            else:
                pts = [(x - w, 112), (x + w, 112), (x + w * .8, 150), (x + w * .55, 184), (x + w * 1.4, 198), (x + w * 1.4, G), (x - w * .5, G), (x - w * .6, 184), (x - w * .8, 150)]
            m, s = fill(P, pts, col, 11, WS, line=2)
            furry(P, m, s, lambda a, b: math.pi * .55, 90, WD, (6, 12), .15, 1.1)
            for i in range(3):
                P.line([(x + w * (.2 + i * .42), G - 5), (x + w * (.35 + i * .42), G)], 1.6)
            P.al[int((G + 1) * 2):] = 0
        return g
    R.pad = (46, 44, 26)
    R.part('legB2', (92, 126), wleg(96, 10, '#434b66', True)); R.part('legF2', (204, 126), wleg(204, 9, '#434b66', False))

    def tail(P):
        pts = [(80, 98), (56, 92), (30, 104), (6, 130, 1), (22, 128), (14, 146, 1), (38, 136), (62, 124), (84, 116)]
        m, s = fill(P, pts, '#4b5472', 15, WS)
        furry(P, m, s, lambda x, y: math.pi * .85, 220, WD, (8, 18), .05, 1.4)
        r = P.rng
        P.dabs([(8 + r.random() * 26, 130 + r.random() * 26) for _ in range(12)], 2.6, WD, 1.4, base=True)
    R.part('tail', (82, 104), tail)

    def body(P):
        pts = [(66, 112), (78, 90), (112, 84), (150, 82), (186, 70), (214, 66), (234, 84), (236, 112), (216, 138), (180, 144), (150, 136), (118, 138), (92, 146), (70, 136)]
        m, s = fill(P, pts, WC, 38, WS, ((.32, .34), (.54, .42)), line=2.4)
        furry(P, m, s, lambda x, y: math.pi * (.93 - (y - 100) * .003), 700, WD, (8, 18), .2, 1.25)
        furry(P, m, s, lambda x, y: math.pi * .92, 90, '#b7c0d8', (7, 13), 0, .9, .3)
        r = P.rng; sp = []
        for i in range(70):
            x = 96 + r.random() * 120; y = np.interp(x, [66, 112, 150, 186, 220], [100, 84, 82, 70, 66]) + 4; l = 14 + r.random() * 14
            sp.append(spline([(x, y), (x - l * .5, y - l * .55), (x - l, y - l * .7)], False, 4))
        P.lines(sp, 2.2, WD, taper=(.02, .9)); s2, c = P._ctx(); c.set_line_width(2)
        for q in sp: c.move_to(*map(float, q[0])); c.line_to(*map(float, q[len(q) // 2])); c.stroke()
        P.al = np.maximum(P.al, P._arr(s2))
        for _ in range(7):   # чернила стекают с брюха
            x = 100 + r.random() * 110; l = 8 + r.random() * 20
            fill(P, [(x - 3, 134), (x + 3, 134), (x + 1.6, 134 + l * .7), (x + 2.6, 136 + l), (x, 140 + l), (x - 2.6, 136 + l), (x - 1.4, 134 + l * .7)], WD, 3, line=0, k=1.4, n=5)
    R.part('body', (150, 120), body)
    R.part('legB1', (84, 126), wleg(82, 11, WC, True))

    def head(P):
        fill(P, [(238, 62), (246, 26, 1), (260, 54), (252, 66)], '#434b66', 9, WS)
        pts = [(214, 104), (218, 74), (238, 56), (258, 58), (272, 72), (296, 84), (308, 90), (306, 98), (290, 104), (270, 110), (250, 122), (230, 130, 1), (228, 120), (212, 124, 1)]
        m, s = fill(P, pts, WC, 26, WS, line=2.3)
        w = P.shape([(306, 94), (284, 92), (262, 92), (244, 104), (228, 114), (230, 128), (252, 122), (276, 108), (296, 102)]) * m
        P.lift(P.warp(w, 2), .6); P.wash(w, '#aab2c8', .4)
        furry(P, m, s, lambda x, y: math.pi * .82, 240, WD, (7, 15), .18, 1.1)
        fill(P, [(299, 82), (309, 85), (312, 92), (304, 96), (297, 90)], '#14121c', 6, line=1.3)
        P.line([(305, 97), (290, 103), (268, 103)], 2)
        for x in (296, 287, 278): fill(P, [(x - 2.5, 100), (x + 2.5, 99.5), (x + .5, 107, 1)], '#f0e8d8', 2, line=1, n=4)
        e = P.shape([(258, 78), (266, 74), (273, 80), (264, 83)]); P.lift(e, 1); P.wash(e, '#f0b23a', .9, warp=0); P.contour([(258, 78), (266, 74), (273, 80), (264, 83)], 1.6); P.lines([np.array([(266, 76), (266.6, 82)], np.float32)], 2.4, taper=(.1, .1), dry=0)
        P.line([(252, 74), (264, 69), (276, 77)], 2.6)
        fill(P, [(222, 74), (222, 32, 1), (244, 56), (242, 72)], WC, 11, WS); fill(P, [(228, 68), (227, 46, 1), (238, 60), (236, 70)], '#3a2a3a', 7, line=0)
    R.part('head', (222, 100), head)
    R.part('legF1', (216, 124), wleg(216, 10, WC, False))
    R.parent = {'head': 'body', 'tail': 'body'}
    F = []
    for i in range(8):     # галоп
        t = i / 8 * 6.283
        q = lambda p, a: (0, -max(0, math.cos(t + p)) * 12, -a * math.sin(t + p))
        F.append(('walk', dict(all=(0, -7 * max(0, math.sin(t)), 0), body=(0, 0, 5 * math.cos(t)), head=(0, 2, -6 * math.cos(t) + 6), tail=(0, 0, 14 * math.sin(t)), legB1=q(0, 34), legB2=q(.7, 34), legF1=q(2.6, 36), legF2=q(3.3, 36))))
    for i in range(4):
        t = i / 4 * 6.283
        F.append(('idle', dict(body=(0, 1.2 * math.sin(t), 0), head=(0, 1, 6 + 3 * math.sin(t)), tail=(0, 0, 8 * math.sin(t)))))
    F.append(('attack', dict(all=(-10, 4, 5), body=(0, 4, 0), head=(0, 0, -8), legF1=(0, 0, 14), legF2=(0, 0, 10))))
    F.append(('attack', dict(all=(6, -8, -16), gp=(90, 200), head=(6, 0, 4), legF1=(4, -8, -58), legF2=(4, -8, -40), tail=(0, 0, 24))))
    F.append(('attack', dict(all=(12, -2, -2), head=(8, 6, 14), legF1=(6, 0, -40), legF2=(6, 0, -22), legB1=(-4, 0, 26), legB2=(-4, 0, 18))))
    return R, F


BEASTS = {'bear': bear, 'heron': heron, 'wolf': wolf}

if __name__ == '__main__':
    import time
    from heroes import frames, hero, compose, KINDS
    t = time.time(); ims = []
    for k, f in BEASTS.items():
        R, F = f()
        for j in (0, 3, 8, 13):
            im = cutout(R.compose(F[j][1])); ims.append(resize_rgba(im, (im.shape[1] // 2, im.shape[0] // 2)))
    preview(ims, '/tmp/beasts.png', cols=4)
    fr = frames(); ims = []
    for k in KINDS:
        R = hero(k)
        for j in (16, 22, 24):
            ims.append(resize_rgba(cutout(compose(R, fr[j][1])), (220, 250)))
    preview(ims, '/tmp/heroes.png', cols=6)
    print(time.time() - t)
