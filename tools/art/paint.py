"""Акварельно-чернильный движок: заливки с кромкой, лессировки, перо, штриховка, мех.

Цвет хранится как оптическая плотность (absorbance): слои краски складываются,
как настоящая акварель на бумаге, а не перекрывают друг друга.
"""
import math
import numpy as np
import cv2
import cairocffi as cairo

PAPER = np.array([246, 234, 207], np.float32) / 255
INK = (43, 31, 26)


def hexc(c):
    if isinstance(c, str):
        c = c.lstrip('#')
        return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
    return c


def absorb(c):
    c = np.clip(np.array(hexc(c), np.float32) / 255, 0.02, 0.995)
    return -np.log(c)


def fbm(rng, h, w, cell, octaves=3, gain=0.5):
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for _ in range(octaves):
        gh, gw = max(3, int(h / cell) + 3), max(3, int(w / cell) + 3)
        g = rng.random((gh, gw)).astype(np.float32)
        out += amp * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
        tot += amp
        amp *= gain
        cell = max(1.5, cell / 2.1)
    return np.clip(out / tot, 0, 1)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def spline(pts, closed=False, n=10):
    """Catmull-Rom. Точка (x, y, 1) — острый угол."""
    P = [(p[0], p[1]) for p in pts]
    sharp = [len(p) > 2 and p[2] for p in pts]
    N = len(P)
    out = []
    rngi = range(N if closed else N - 1)
    for i in rngi:
        p1, p2 = P[i], P[(i + 1) % N]
        p0 = P[(i - 1) % N] if (closed or i > 0) else p1
        p3 = P[(i + 2) % N] if (closed or i + 2 < N) else p2
        if sharp[i]:
            p0 = p1
        if sharp[(i + 1) % N]:
            p3 = p2
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2
                                    + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3) for a in (0, 1)))
    if not closed:
        out.append(P[-1])
    return np.array(out, np.float32)


class Paint:
    def __init__(self, w, h, S=2.0, seed=1):
        self.w, self.h, self.S = w, h, S
        self.W, self.H = int(round(w * S)), int(round(h * S))
        self.rng = np.random.default_rng(seed)
        self.a = np.zeros((self.H, self.W, 3), np.float32)
        self.al = np.zeros((self.H, self.W), np.float32)
        r = self.rng
        self.tex = fbm(r, self.H, self.W, 3.2 * S / 2, 2)            # зерно бумаги
        self.flow = fbm(r, self.H, self.W, 46 * S / 2, 3, 0.6)       # потёки пигмента
        k = 14 * S / 2
        self.wx = (fbm(r, self.H, self.W, k, 3) - .5) * 2
        self.wy = (fbm(r, self.H, self.W, k, 3) - .5) * 2
        yy, xx = np.mgrid[0:self.H, 0:self.W].astype(np.float32)
        self.xx, self.yy = xx, yy

    # --- маски -----------------------------------------------------------
    def _ctx(self):
        s = cairo.ImageSurface(cairo.FORMAT_A8, self.W, self.H)
        c = cairo.Context(s)
        c.scale(self.S, self.S)
        c.set_source_rgba(1, 1, 1, 1)
        return s, c

    def _arr(self, s):
        s.flush()
        st = s.get_stride()
        return np.frombuffer(bytes(s.get_data()), np.uint8).reshape(self.H, st)[:, :self.W].astype(np.float32) / 255

    def poly(self, paths):
        """Маска из одного или нескольких замкнутых контуров (массивы точек)."""
        if isinstance(paths, np.ndarray):
            paths = [paths]
        s, c = self._ctx()
        for p in paths:
            c.move_to(*map(float, p[0]))
            for q in p[1:]:
                c.line_to(float(q[0]), float(q[1]))
            c.close_path()
            c.fill()
        return self._arr(s)

    def shape(self, pts, n=10):
        return self.poly(spline(pts, True, n))

    def warp(self, m, amp=2.0):
        if amp <= 0:
            return m
        a = amp * self.S
        return cv2.remap(m, self.xx + self.wx * a, self.yy + self.wy * a, cv2.INTER_LINEAR, borderValue=0)

    # --- краска ----------------------------------------------------------
    def base(self, m, warp=1.2):
        """Непрозрачная бумажная подложка: спрайт перекрывает всё за собой."""
        m = self.warp(m, warp)
        self.a *= (1 - m)[..., None]
        self.al = np.maximum(self.al, m)

    def add(self, dens, color):
        self.a += dens[..., None] * absorb(color)

    def wash(self, m, color, k=1.0, edge=.55, gran=.35, flow=.75, warp=1.2, grad=None, esz=2.6):
        m = self.warp(m, warp)
        d = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 3) / self.S
        dens = k * (1 - flow / 2 + flow * self.flow)
        if edge:
            dens = dens + edge * k * np.exp(-d / esz) + edge * .35 * k * np.exp(-d / (esz * 4))
        dens = dens * (1 + gran * (self.tex - .5) * 2)
        if grad:
            (x0, y0), (x1, y1), g0, g1 = grad
            dx, dy = x1 - x0, y1 - y0
            t = ((self.xx / self.S - x0) * dx + (self.yy / self.S - y0) * dy) / (dx * dx + dy * dy)
            dens = dens * (g0 + (g1 - g0) * smooth(0, 1, t))
        self.add(m * np.maximum(dens, 0), color)
        return m

    def form(self, m, round_=30, light=(-.55, -.8), bump=0.0):
        """Псевдообъём: надуваем силуэт и считаем тень. 0 — свет, 1 — тень."""
        d = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5) / self.S
        t = np.clip(d / round_, 0, 1)
        z = np.sqrt(np.maximum(0, 1 - (1 - t) ** 2)) * round_
        z = cv2.GaussianBlur(z, (0, 0), max(1, round_ * .16 * self.S))
        if bump:
            z = z + (self.flow - .5) * bump
        gx = cv2.Sobel(z, cv2.CV_32F, 1, 0, ksize=3) / 8 * self.S
        gy = cv2.Sobel(z, cv2.CV_32F, 0, 1, ksize=3) / 8 * self.S
        nz = 1 / np.sqrt(gx * gx + gy * gy + 1)
        lx, ly = light
        lz = .75
        ln = math.sqrt(lx * lx + ly * ly + lz * lz)
        lam = (-gx * lx - gy * ly + lz) * nz / ln
        return np.clip(1 - lam, 0, 1.4) * m

    def glaze(self, m, sh, color, steps=((.38, .55), (.62, .6)), soft=.06, warp=1.5, gran=.3):
        """Тень двумя-тремя прозрачными слоями с акварельной кромкой."""
        sh2 = self.warp(sh, warp) + (self.flow - .5) * .22
        for th, k in steps:
            g = smooth(th - soft, th + soft, sh2) * m
            e = cv2.GaussianBlur(g, (0, 0), 1.6 * self.S)
            rim = np.clip(g - e, 0, 1) * 1.1
            self.add((g * k + rim * k) * (1 + gran * (self.tex - .5) * 2), color)

    def lift(self, m, k=.8, color=None):
        """Снять краску (блик) или положить гуашь."""
        self.a *= (1 - m * k)[..., None]
        if color is not None:
            self.a += (m * k)[..., None] * absorb(color)

    # --- перо ------------------------------------------------------------
    def _stroke_poly(self, p, w, t0, t1, wob, shade):
        p = np.asarray(p, np.float32)
        if len(p) < 2:
            return None
        d = np.gradient(p, axis=0)
        L = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-4)
        nx, ny = -d[:, 1] / L, d[:, 0] / L
        n = len(p)
        t = np.linspace(0, 1, n)
        ww = np.full(n, w, np.float32)
        if t0 > 0:
            ww *= np.clip(t / t0, 0, 1) ** .6 * .85 + .15
        if t1 > 0:
            ww *= np.clip((1 - t) / t1, 0, 1) ** .6 * .85 + .15
        r = self.rng
        k = max(4, n // 7)
        no = np.interp(t, np.linspace(0, 1, k), r.random(k))
        ww *= (1 - wob / 2 + wob * no)
        if shade:
            ww *= .62 + .85 * np.clip(nx * .55 + ny * .8, 0, 1) if shade > 0 else .62 + .85 * np.clip(-nx * .55 - ny * .8, 0, 1)
        j = np.interp(t, np.linspace(0, 1, k), r.random(k) - .5) * wob * .9
        q = p + np.stack([nx * j, ny * j], 1)
        a = q + np.stack([nx * ww / 2, ny * ww / 2], 1)
        b = q - np.stack([nx * ww / 2, ny * ww / 2], 1)
        return np.concatenate([a, b[::-1]])

    def lines(self, plist, w=1.6, color=INK, k=1.0, taper=(.18, .3), wob=.5, shade=0, dry=.35, clip=None):
        """Пачка штрихов пером за один проход."""
        s, c = self._ctx()
        c.set_fill_rule(cairo.FILL_RULE_WINDING)
        for i, p in enumerate(plist):
            wi = w[i] if isinstance(w, (list, np.ndarray)) else w
            q = self._stroke_poly(p, wi, taper[0], taper[1], wob, shade)
            if q is None:
                continue
            c.move_to(float(q[0, 0]), float(q[0, 1]))
            for x, y in q[1:]:
                c.line_to(float(x), float(y))
            c.close_path()
            c.fill()
        m = self._arr(s)
        if clip is not None:
            m = m * clip
        if dry:
            m = m * (1 - dry * smooth(.52, .8, self.tex))
        ab = absorb(color) * k
        cur = self.a
        self.a = np.maximum(cur, cur * (1 - m[..., None]) + (ab + cur * .15) * m[..., None])
        return m

    def line(self, pts, w=1.6, color=INK, curve=True, n=8, **kw):
        p = spline(pts, False, n) if curve else np.array(pts, np.float32)
        return self.lines([p], w, color, **kw)

    def contour(self, pts, w=2.0, color=INK, n=10, gaps=0, **kw):
        """Обводка замкнутой формы: толще с теневой стороны, с разрывами."""
        p = spline(pts, True, n) if not isinstance(pts, np.ndarray) else pts
        p = np.concatenate([p, p[:6]])
        ar = np.sum(p[:-1, 0] * p[1:, 1] - p[1:, 0] * p[:-1, 1])
        kw.setdefault('shade', -1 if ar > 0 else 1)
        kw.setdefault('taper', (.02, .02))
        segs = [p]
        if gaps:
            cut = sorted(self.rng.integers(6, len(p) - 6, gaps))
            segs, a = [], 0
            for g in cut:
                if g - a > 5:
                    segs.append(p[a:g])
                a = g + self.rng.integers(1, 4)
            segs.append(p[a:])
            kw['taper'] = (.06, .1)
        return self.lines(segs, w, color, **kw)

    def hatch(self, dens, ang=-50, gap=5, w=1.0, color=INK, k=.8, th=.45, cross=False, bend=4, jit=.35):
        """Штриховка только там, где плотность тени выше порога."""
        a = math.radians(ang)
        dx, dy = math.cos(a), math.sin(a)
        R = math.hypot(self.w, self.h)
        cx, cy = self.w / 2, self.h / 2
        ps = []
        o = -R / 2
        while o < R / 2:
            o += gap * (1 + (self.rng.random() - .5) * jit * 2)
            t = -R / 2
            while t < R / 2:
                L = 14 + self.rng.random() * 26
                b = (self.rng.random() - .5) * bend
                q = []
                for u in np.linspace(0, 1, 7):
                    s = t + L * u
                    q.append((cx + dx * s - dy * (o + b * math.sin(u * math.pi)), cy + dy * s + dx * (o + b * math.sin(u * math.pi))))
                x, y = q[3]
                if -4 < x < self.w + 4 and -4 < y < self.h + 4:
                    X, Y = min(self.W - 1, max(0, int(x * self.S))), min(self.H - 1, max(0, int(y * self.S)))
                    if dens[Y, X] > th * .7:
                        ps.append(np.array(q, np.float32))
                t += L + 2 + self.rng.random() * 5
        clip = smooth(th - .07, th + .1, dens + (self.flow - .5) * .2)
        self.lines(ps, w, color, k=k, clip=clip, taper=(.2, .5), dry=.5)
        if cross:
            self.hatch(dens, ang + 62, gap * 1.1, w, color, k, th + .2, False, bend)

    def fur(self, m, dirf, n=400, L=(6, 13), w=1.1, color=INK, k=.7, dens=None, th=0, over=True, curve=.25):
        """Мех: короткие мазки по полю направлений dirf(x, y) -> угол."""
        ys, xs = np.nonzero(m > .5)
        if len(xs) == 0:
            return
        idx = self.rng.integers(0, len(xs), n)
        ps, ws = [], []
        for i in idx:
            X, Y = xs[i], ys[i]
            if dens is not None and dens[Y, X] < th * self.rng.random() * 2:
                continue
            x, y = X / self.S, Y / self.S
            a = dirf(x, y) + (self.rng.random() - .5) * .7
            l = L[0] + self.rng.random() * (L[1] - L[0])
            c = (self.rng.random() - .5) * curve * 2
            q = [(x + math.cos(a + c * u) * l * u, y + math.sin(a + c * u) * l * u) for u in np.linspace(0, 1, 6)]
            ps.append(np.array(q, np.float32))
            ws.append(w * (.6 + self.rng.random() * .8))
        self.lines(ps, ws, color, k=k, taper=(.1, .8), clip=None if over else m, dry=.4)
        if over:
            s, c = self._ctx()
            for q in ps:
                c.set_line_width(w * 1.4)
                c.move_to(*map(float, q[0]))
                for z in q[1:]:
                    c.line_to(*map(float, z))
                c.stroke()
            self.al = np.maximum(self.al, self._arr(s) * .95)

    def dabs(self, pts, size, color, k=.8, ang=None, jit=.5, var=.35, aspect=.55, base=False):
        """Листва/мазки: пачка маленьких неправильных пятен."""
        s, c = self._ctx()
        r = self.rng
        for i, (x, y) in enumerate(pts):
            sz = size * (1 - var + 2 * var * r.random())
            a = (ang if ang is not None else r.random() * 6.28) + (r.random() - .5) * jit * 2
            nseg = 7
            q = []
            for j in range(nseg):
                t = j / nseg * 6.283
                rr = 1 + (r.random() - .5) * .5
                q.append((math.cos(t) * sz * rr, math.sin(t) * sz * aspect * rr))
            q = spline([(x + math.cos(a) * u - math.sin(a) * v, y + math.sin(a) * u + math.cos(a) * v) for u, v in q], True, 4)
            c.move_to(float(q[0, 0]), float(q[0, 1]))
            for u, v in q[1:]:
                c.line_to(float(u), float(v))
            c.close_path()
            c.fill()
        m = self._arr(s)
        if base:
            self.base(m, 0)
        self.wash(m, color, k, edge=.5, esz=1.4, warp=.6)
        return m

    # --- результат -------------------------------------------------------
    def rgba(self, border=0.0, border_noise=.8, out=None):
        """border — белая кромка вырезанной бумаги в логических единицах."""
        rgb = np.exp(-self.a) * PAPER
        al = self.al.copy()
        if border > 0:
            d = cv2.distanceTransform((al < .5).astype(np.uint8), cv2.DIST_L2, 5) / self.S
            b = border * (1 + (self.flow - .5) * border_noise)
            bm = smooth(b + .5, b - .5, d) if False else np.clip((b - d) * self.S + .5, 0, 1)
            edge = PAPER * (1.03 - .05 * self.tex[..., None])
            rgb = rgb * al[..., None] + edge * (1 - al[..., None])
            al = np.maximum(al, bm)
        res = np.dstack([np.clip(rgb, 0, 1), al])
        if out:
            res = resize_rgba(res, out)
        return res


def resize_rgba(im, size):
    """Уменьшение с премультипликацией, чтобы не было каймы."""
    pm = im.copy()
    pm[..., :3] *= pm[..., 3:4]
    pm = cv2.resize(pm, size, interpolation=cv2.INTER_AREA)
    a = np.maximum(pm[..., 3:4], 1e-4)
    pm[..., :3] = np.where(pm[..., 3:4] > .003, pm[..., :3] / a, PAPER)
    return pm


def to8(im):
    return (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)


def save_png(path, im):
    im = to8(im)
    cv2.imwrite(path, cv2.cvtColor(im, cv2.COLOR_RGBA2BGRA if im.shape[2] == 4 else cv2.COLOR_RGB2BGR))


def preview(ims, path, bg=(196, 190, 150), cols=6, cell=None):
    ims = [to8(i) for i in ims]
    ch = max(i.shape[0] for i in ims) if not cell else cell[1]
    cw = max(i.shape[1] for i in ims) if not cell else cell[0]
    rows = (len(ims) + cols - 1) // cols
    out = np.full((rows * ch, min(cols, len(ims)) * cw, 3), bg, np.uint8)
    for n, im in enumerate(ims):
        y, x = (n // cols) * ch, (n % cols) * cw
        y += ch - im.shape[0]
        a = im[..., 3:4].astype(np.float32) / 255
        r = out[y:y + im.shape[0], x:x + im.shape[1]]
        r[:] = (r * (1 - a) + im[..., :3] * a).astype(np.uint8)
    cv2.imwrite(path, out[..., ::-1])
