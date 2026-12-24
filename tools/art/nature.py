"""Природа: деревья, горы, трава, камни."""
from paint import *


def blob(rng, cx, cy, rx, ry, n=9, j=.16):
    return [(cx + math.cos(i / n * 6.283) * rx * (1 + (rng.random() - .5) * 2 * j),
             cy + math.sin(i / n * 6.283) * ry * (1 + (rng.random() - .5) * 2 * j)) for i in range(n)]


def scallop(rng, cx, cy, rx, ry, a0, a1, bumps):
    """Кудрявый край кроны: дуги-скобочки."""
    out = []
    for i in range(bumps):
        t0 = a0 + (a1 - a0) * i / bumps
        t1 = a0 + (a1 - a0) * (i + .92) / bumps
        q = []
        for u in np.linspace(0, 1, 7):
            t = t0 + (t1 - t0) * u
            b = 1 + .13 * math.sin(u * math.pi) * (0.7 + rng.random() * .1)
            q.append((cx + math.cos(t) * rx * b, cy + math.sin(t) * ry * b))
        out.append(np.array(q, np.float32))
    return out


def trunk(P, x, y0, y1, w0, w1, lean=0, col='#8b6a4c'):
    r = P.rng
    L, R = [], []
    for i in range(7):
        t = i / 6
        y = y0 + (y1 - y0) * t
        cx = x + lean * t * t + math.sin(t * 5 + r.random()) * w0 * .12
        w = w0 + (w1 - w0) * t ** .6 + (w0 * .7 * max(0, 1 - t * 5))
        L.append((cx - w / 2, y)); R.append((cx + w / 2, y))
    pts = L + R[::-1]
    m = P.shape(pts); P.base(m)
    P.wash(m, col, .7)
    P.wash(m, '#4b3a34', .7, grad=((x - w0 / 2, 0), (x + w0 / 2, 0), 0, 1.2), edge=0)
    P.contour(pts, 1.5, gaps=2)
    for _ in range(9):
        t = r.random() * .9
        yy = y0 + (y1 - y0) * t
        xx = x + lean * t * t + (r.random() - .4) * w0 * .7
        P.line([(xx, yy), (xx + (r.random() - .5) * 2, yy - 7 - r.random() * 9)], .8, k=.7)


def cloud(rng, cx, cy, rx, ry, bumps, amp=.13):
    """Кудрявый силуэт: облако из дуг разной величины."""
    out = []
    t = rng.random() * 6.28
    ends = np.cumsum(.6 + rng.random(bumps)); ends = ends / ends[-1] * 6.283
    p = 0
    for e in ends:
        for u in np.linspace(0, 1, 9)[:-1]:
            q = t + p + (e - p) * u
            k = 1 + amp * (math.sin(u * math.pi) ** .7) * (e - p) * bumps / 6.283
            out.append((cx + math.cos(q) * rx * k, cy + math.sin(q) * ry * k))
        p = e
    return np.array(out, np.float32)


def tree_round(seed, cols, w=190, h=230, birch=False, spread=1.0, lobes=8, tall=1.0):
    P = Paint(w, h, 2, seed); r = P.rng
    cx = w / 2
    lean = (r.random() - .5) * 26
    trunk(P, cx, h - 8, h * .36, 17 if not birch else 10, 7, lean, '#8b6a4c' if not birch else '#d9cfb8')
    if birch:
        for _ in range(12):
            y = h * .5 + r.random() * h * .42
            P.line([(cx - 5 + r.random() * 4, y), (cx + 1 + r.random() * 4, y + 1)], 2.4, k=.9)
    blobs = []
    R = w * .185 * spread
    for i in range(lobes):
        t = i / lobes * 6.283 + r.random() * .6
        q = .75 + r.random() * .4
        blobs.append((cx + lean * .8 + math.cos(t) * w * .27 * spread * q, h * .34 + math.sin(t) * h * .165 * q * tall, R * (.78 + r.random() * .5)))
    blobs.append((cx + lean, h * .33, R * 1.25))
    blobs.append((cx + lean - R * .2, h * .22, R * 1.1))
    for bx, by, br in blobs[:lobes]:
        if by > h * .36:
            P.line([(cx + lean * .3, h * .66), ((cx + bx) / 2, (h * .66 + by) / 2 + 6), (bx, by + br * .4)], 3.4, '#4b3a34', taper=(.02, .7))
    blobs.sort(key=lambda b: -b[1] + b[2] * .3)       # нижние сзади, верхние шапки спереди
    allm = np.zeros((P.H, P.W), np.float32)
    shapes = []
    for bx, by, br in blobs:
        c = cloud(r, bx, by, br, br * .8, int(7 + br / 7))
        shapes.append(c)
        allm = np.maximum(allm, P.poly(c))
    big = P.form(allm, R * 2.2)
    P.base(allm, .6)
    for (bx, by, br), c in zip(blobs, shapes):
        m = P.warp(P.poly(c), .6)
        P.base(m, 0)
        P.wash(m, cols[0], .55, edge=.3, flow=1.1, warp=0)
        P.wash(m, cols[1], .4, edge=.0, flow=1.2, warp=3)
        P.wash(m, cols[3], .5, edge=0, grad=((bx + br * .2, by + br * .1), (bx - br * .6, by - br * .8), 0, .95))
        lit = P.form(m, br * .95)
        P.glaze(m, lit, cols[2], ((.3, .32), (.52, .38)), warp=2.6)
        P.glaze(m, lit, cols[4], ((.78, .4),), warp=2.6)
        k = int(30 * br / 30)
        pts = []
        for _ in range(k * 3):
            t, q = r.random() * 6.283, math.sqrt(r.random())
            pts.append((bx + math.cos(t) * br * q, by + math.sin(t) * br * .8 * q))
        dk = [p for p in pts if (p[0] - bx) * .5 + (p[1] - by) > br * .05]
        lt = [p for p in pts if (p[0] - bx) * .5 + (p[1] - by) < -br * .15]
        P.dabs(dk, 2.9, cols[2], .55)
        P.dabs(lt[:k // 2], 2.6, cols[2], .3)
        # перо: тень под шапкой жирнее, на свету почти теряется
        P.contour(c, 1.9, gaps=5, taper=(.1, .2), wob=.8)
        for q in (.62, .34):
            a0 = r.random() * .8 - .3
            P.lines(scallop(r, bx + br * .1, by + br * .1, br * q, br * q * .8, a0, a0 + 2.1, 5), .95, taper=(.3, .4), k=.75)
        P.hatch(lit, -58, 4.2, .85, th=.62, k=.6)
    P.glaze(allm, big, cols[4], ((.62, .22),), warp=3)
    e = []
    for bx, by, br in blobs:
        for _ in range(5):
            t = r.random() * 6.283
            e.append((bx + math.cos(t) * br * 1.13, by + math.sin(t) * br * .95))
    P.dabs(e, 2.6, cols[2], .55, base=True)
    return P


def tree_spruce(seed, cols, w=150, h=250):
    P = Paint(w, h, 2, seed); r = P.rng
    cx = w / 2 + (r.random() - .5) * 6
    trunk(P, cx, h - 6, h * .7, 11, 8, 0, '#7a5b44')
    tiers = 7
    for i in range(tiers):
        t = 1 - i / tiers                      # снизу вверх, верх перекрывает низ
        yb = h * (.12 + .76 * t)
        yt = yb - h * (.17 + .08 * t)
        W = w * (.07 + .40 * t) * (1 + (r.random() - .5) * .12)
        pts = [(cx + (r.random() - .5) * 3, yt, 1)]
        n = 6
        right = []
        for k in range(1, n + 1):
            u = k / n
            right.append((cx + W * u ** .85 + 0, yt + (yb - yt) * u ** 1.25 - 3))
        pts += right
        pts.append((cx + W * 1.07, yb + 3, 1))
        m_ = 7
        for k in range(m_):
            u = 1 - (k + .5) / m_ * 2
            pts.append((cx + W * u, yb - 6 + (1 - abs(u)) * 7 - r.random() * 3))
            u = 1 - (k + 1) / m_ * 2
            pts.append((cx + W * u, yb + 5 + (1 - abs(u)) * 8 + r.random() * 5, 1))
        for q in right[::-1]:
            pts.append((2 * cx - q[0], q[1]))
        m = P.shape(pts, 6); P.base(m, 1)
        P.wash(m, cols[0], .7, edge=.45, flow=.9)
        P.wash(m, cols[2], .75, edge=0, grad=((cx - W * .4, yt), (cx + W * .7, yb), 0, 1.15))
        P.wash(m, cols[4], .55, edge=0, grad=((0, yt + (yb - yt) * .55), (0, yt), 0, 1))
        ps = []
        for _ in range(int(34 * (t + .4))):
            u = (r.random() * 2 - 1)
            y = yt + (yb - yt) * (.25 + r.random() * .7)
            ww = W * ((y - yt) / (yb - yt)) ** .9
            x = cx + u * ww
            l = 6 + r.random() * 9
            ps.append(spline([(x, y), (x + u * l * .8, y + l * .55), (x + u * l * 1.2, y + l * .9)], False, 4))
        P.lines(ps, 1.3, k=.85, taper=(.1, .7))
        ed = spline(pts, True, 6)
        P.contour(ed, 1.6, gaps=5)
    return P


def mountain(seed, w=330, h=250, rock='#a08a78', cold='#5d6070', snow=True, peaks=1):
    P = Paint(w, h, 2, seed); r = P.rng
    base = h - 14
    specs = [(w * (.5 + (r.random() - .5) * .1), h * (.07 + r.random() * .05), w * .46)]
    if peaks > 1:
        s = 1 if r.random() < .5 else -1
        specs.insert(0, (w * (.5 + s * .24), h * (.3 + r.random() * .1), w * .26))
    if peaks > 2:
        specs.append((w * (.5 - s * .27), h * (.5 + r.random() * .08), w * .2))
    for (px, py, hw) in specs:
        def side(sg):
            q = []
            n = 7
            x, y = px, py
            for i in range(1, n + 1):
                t = i / n
                tx = px + sg * hw * (t ** 1.05)
                ty = py + (base - py) * (t ** .82)
                q.append((tx + (r.random() - .5) * hw * .10, ty + (r.random() - .5) * 14, 1 if r.random() < .6 else 0))
            q[-1] = (px + sg * hw * 1.0, base, 0)
            return q
        Rr, Ll = side(1), side(-1)
        foot = [(px + hw * .5, base + 7), (px + 0, base + 3), (px - hw * .5, base + 8)]
        out = [(px, py, 1)] + Rr + foot + Ll[::-1]
        # хребет: ломаная от вершины вниз
        rid = [(px, py, 1)]
        x = px
        for i in range(1, 8):
            t = i / 7
            x += (r.random() - .36) * hw * .17
            rid.append((x, py + (base - py) * t, 1 if i % 2 else 0))
        m = P.shape(out, 6); P.base(m, .8)
        shade = P.shape(rid + [(rid[-1][0], base + 9)] + [(px + hw * 1.2, base + 20), (px + hw * 1.3, py), (px + hw * .1, py - 6)], 5) * m
        light = np.clip(m - shade, 0, 1)
        P.wash(m, rock, .42, edge=.4, flow=1.1, warp=1.6)
        P.wash(light, '#d9b98a', .22, edge=.2, flow=1.2, warp=2.5)
        P.wash(shade, cold, .5, edge=.5, flow=.9, warp=1.0)
        P.wash(shade, '#3f3a52', .22, edge=0, grad=((0, py), (0, base), 1.1, .15))
        P.wash(m, '#7d8a4c', .55, edge=.1, flow=1.4, grad=((0, base - h * .24), (0, base), 0, 1.1), warp=4)
        # второстепенные рёбра
        ribs = []
        for i in range(9):
            t = .12 + r.random() * .6
            k = min(6, int(t * 7))
            sx = rid[k][0] + (rid[k + 1][0] - rid[k][0]) * .5
            sy = rid[k][1] + (rid[k + 1][1] - rid[k][1]) * .5
            sg = 1 if i % 2 else -1
            q = [(sx, sy, 1)]
            L = hw * (.25 + r.random() * .4)
            for j in range(1, 5):
                q.append((sx + sg * L * j / 4 + (r.random() - .5) * 8, sy + L * .95 * j / 4 * (1.1 if sg > 0 else 1.2) + (r.random() - .5) * 8, 1 if r.random() < .5 else 0))
            ribs.append(spline(q, False, 4))
            fm = P.poly(np.concatenate([ribs[-1], [(q[-1][0] - 14, q[-1][1] + 16), (q[0][0] - 5, q[0][1] + 26)]])) * m
            P.wash(fm, cold if sg > 0 else '#94765a', .34, edge=.25, warp=1.2)
        P.lines(ribs, 1.5, clip=m, taper=(.05, .6), wob=.8)
        P.line(rid, 2.3, n=4, taper=(.04, .5), wob=.9)
        # штрихи по падению склона
        hs = []
        for _ in range(170):
            t = r.random() ** .8
            y = py + (base - py) * t
            k = min(6, int(t * 7)); f = t * 7 - k
            rx = rid[k][0] + (rid[k + 1][0] - rid[k][0]) * f
            u = r.random()
            x = rx + u * (px + hw * t - rx) * .98
            l = 9 + r.random() * 20
            hs.append(np.array([(x, y), (x + l * .22, y + l * .5), (x + l * .5, y + l)], np.float32))
        P.lines(hs, 1.05, clip=shade, k=.8, taper=(.15, .7))
        hl = []
        for _ in range(38):
            t = .25 + r.random() * .7
            y = py + (base - py) * t
            x = px - hw * t * r.random() * .9
            l = 7 + r.random() * 13
            hl.append(np.array([(x, y), (x - l * .3, y + l * .5), (x - l * .62, y + l)], np.float32))
        P.lines(hl, .9, clip=light, k=.6, taper=(.15, .7))
        if snow:
            sc = []
            yl = py + (base - py) * .3
            n = 11
            sc.append((px, py - 3, 1))
            sc.append((px + hw * .5, yl, 1))
            for i in range(n):
                u = 1 - 2 * i / (n - 1)
                sc.append((px + u * hw * .36, yl + (14 if i % 2 else -12) + r.random() * 16, 1))
            sc.append((px - hw * .5, yl, 1))
            sm = P.shape(sc, 3) * m
            P.lift(P.warp(sm, 1), .86)
            P.wash(sm * shade, '#8fa3bd', .5, edge=.35)
            P.lines([spline(sc[2:-1], False, 3)], 1.0, clip=m, k=.7, wob=.9)
            P.line(rid[:4], 1.8, n=4)
        P.contour(out, 2.4, n=6, gaps=4, wob=.8)
    # осыпь и трава у подножия
    st = []
    for _ in range(9):
        x = w * (.1 + r.random() * .8); y = base + 2 + r.random() * 6
        s = 4 + r.random() * 6
        b = blob(r, x, y - s * .4, s, s * .7, 7, .25)
        m = P.shape(b, 5); P.base(m, .3); P.wash(m, '#8d8478', .6); P.contour(b, 1.2, n=5)
    ps = []
    for _ in range(60):
        x = w * (.05 + r.random() * .9); y = base + 5 + r.random() * 6
        a = (r.random() - .5) * 8
        ps.append(np.array([(x, y - 3), (x + a * .3, y - 7), (x + a, y - 11 - r.random() * 6)], np.float32))
    P.lines(ps, 1.2, '#4f5a2c', taper=(.05, .8))
    s_, c = P._ctx()
    for q in ps:
        c.set_line_width(1.5); c.move_to(*map(float, q[0])); c.line_to(*map(float, q[2])); c.stroke()
    P.al = np.maximum(P.al, P._arr(s_))
    return P



# --- мелочь ----------------------------------------------------------------
def tuft(seed, col='#6d7c36', w=70, h=54, n=22, flowers=None):
    P = Paint(w, h, 2.5, seed); r = P.rng
    ps, ws = [], []
    for i in range(n):
        x = w * .5 + (r.random() - .5) * w * .5
        a = (x - w * .5) * .6 + (r.random() - .5) * 14
        l = h * (.35 + r.random() * .5)
        ps.append(spline([(x, h - 4), (x + a * .25, h - 4 - l * .55), (x + a, h - 4 - l)], False, 6)); ws.append(2.2 + r.random() * 2)
    s, c = P._ctx()
    for q, wd in zip(ps, ws):
        p = P._stroke_poly(q, wd * 1.3, .02, .8, .2, 0)
        c.move_to(*map(float, p[0])); [c.line_to(*map(float, z)) for z in p[1:]]; c.close_path(); c.fill()
    m = P._arr(s); P.base(m, 0)
    P.wash(m, col, .85, warp=0, edge=.3)
    P.wash(m, '#2f3d28', .6, warp=0, edge=0, grad=((0, h * .5), (0, h), 0, 1))
    P.lines(ps[::2], .9, k=.75, taper=(.1, .6))
    if flowers:
        for i in range(5):
            q = ps[i * 3 % len(ps)][-1]
            x, y = float(q[0]), float(q[1])
            pts = [(x + math.cos(t) * 3.6, y + math.sin(t) * 3.2) for t in np.linspace(0, 6.28, 6)[:-1]]
            P.dabs(pts, 3.1, flowers, .8, base=True); P.dabs([(x, y)], 1.8, '#5b3b1c', 1.2)
    return P


def stone(seed, w=80, h=56):
    P = Paint(w, h, 2.5, seed); r = P.rng
    for x, y, s in [(w * .36, h * .62, h * .36), (w * .68, h * .74, h * .22)]:
        b = blob(r, x, y, s * 1.15, s * .85, 8, .18)
        m = P.shape(b); P.base(m, .4); P.wash(m, '#a59a8a', .6, flow=1.1)
        sh = P.form(m, s * .7); P.glaze(m, sh, '#565468'); P.wash(m, '#7f8b45', .5, edge=0, flow=2, grad=((0, y), (0, y - s), 0, 1))
        P.contour(b, 1.7, gaps=2); P.hatch(sh, -50, 3.6, .8, th=.5)
    return P


def reeds(seed, w=64, h=90):
    P = Paint(w, h, 2.5, seed); r = P.rng
    ps = []
    for i in range(12):
        x = w / 2 + (r.random() - .5) * 26; a = (x - w / 2) * .7 + (r.random() - .5) * 8; l = h * (.5 + r.random() * .38)
        ps.append(spline([(x, h - 4), (x + a * .3, h - l * .55), (x + a, h - 4 - l)], False, 6))
    s, c = P._ctx()
    for q in ps:
        p = P._stroke_poly(q, 4, .02, .8, .2, 0); c.move_to(*map(float, p[0])); [c.line_to(*map(float, z)) for z in p[1:]]; c.close_path(); c.fill()
    m = P._arr(s); P.base(m, 0); P.wash(m, '#7c8f4a', .85, warp=0); P.lines(ps, .9, k=.7)
    for q in ps[:5]:
        x, y = map(float, q[-4]); b = [(x - 2.6, y - 8), (x, y - 11), (x + 2.6, y - 8), (x + 2.4, y + 5), (x, y + 7), (x - 2.4, y + 5)]
        m = P.shape(b); P.base(m, 0); P.wash(m, '#6b4128', 1.0, warp=0); P.contour(b, 1.1)
    return P


def shroom(seed, w=60, h=54, col='#b5402c'):
    P = Paint(w, h, 2.5, seed); r = P.rng
    for x, y, s in [(w * .62, h - 6, 11), (w * .36, h - 5, 17)]:
        st = [(x - s * .22, y - s), (x + s * .22, y - s), (x + s * .3, y), (x, y + 1.5), (x - s * .3, y)]
        m = P.shape(st); P.base(m, .2); P.wash(m, '#dcc9a2', .5); P.wash(m, '#6d5a50', .5, edge=0, grad=((x - 3, 0), (x + 5, 0), 0, 1)); P.contour(st, 1.2)
        c = [(x - s, y - s * .95), (x - s * .75, y - s * 1.65), (x, y - s * 2), (x + s * .75, y - s * 1.65), (x + s, y - s * .95), (x + s * .4, y - s * .82), (x - s * .4, y - s * .82)]
        m = P.shape(c); P.base(m, .3); P.wash(m, col, .9); P.glaze(m, P.form(m, s * .8), '#5a2430'); 
        sp = [(x + (r.random() - .5) * s * 1.3, y - s * (1.1 + r.random() * .6)) for _ in range(6)]
        s2, cc = P._ctx()
        for u, v in sp: cc.new_sub_path(); cc.arc(u, v, 1.5, 0, 6.3); cc.fill()
        P.lift(P.warp(P._arr(s2) * m, .6), .9); P.contour(c, 1.6)
    return P


def fern(seed, w=84, h=60):
    P = Paint(w, h, 2.5, seed); r = P.rng
    for i in range(6):
        a = (i - 2.5) * .42 + (r.random() - .5) * .2; L = h * (.75 + r.random() * .2)
        st = spline([(w / 2, h - 4), (w / 2 + math.sin(a) * L * .6, h - 4 - math.cos(a * .7) * L * .7), (w / 2 + math.sin(a) * L * 1.05, h - 4 - math.cos(a) * L * .72)], False, 8)
        lv = []
        for k in range(2, len(st) - 1):
            d = st[k] - st[k - 1]; an = math.atan2(d[1], d[0]); q = 10 * (1 - k / len(st)) + 3
            for sg in (-1, 1):
                b = an + sg * 1.05; x, y = st[k]
                lv.append(np.array([(x, y), (x + math.cos(b) * q * .55, y + math.sin(b) * q * .55 + .5), (x + math.cos(b) * q, y + math.sin(b) * q + 1.5)], np.float32))
        s, c = P._ctx()
        for z in lv + [st]:
            p = P._stroke_poly(z, 3.4, .1, .6, .2, 0); c.move_to(*map(float, p[0])); [c.line_to(*map(float, t)) for t in p[1:]]; c.close_path(); c.fill()
        m = P._arr(s); P.base(m, 0); P.wash(m, ['#5f7f42', '#77934a', '#4c6d44'][i % 3], .85, warp=0); P.line(st, 1.1, k=.8)
    return P


def all_props():
    return [tuft(1), tuft(2, '#8b8f3e', n=16), tuft(3, '#5d7a40', 60, 40), tuft(4, '#7d8a3c', flowers='#d8623a'), tuft(5, '#6d7c36', flowers='#e9e2f0'),
            tuft(6, '#75853f', flowers='#4f73a8'), stone(7), stone(8, 64, 44), reeds(9), reeds(10), shroom(11), shroom(12, col='#c98f3a'), fern(13), fern(14)]

GREENS = [
    ['#9aa84f', '#a9b55c', '#5f7a3c', '#e0b84c', '#33503f'],
    ['#7f9a56', '#93ab62', '#46683f', '#c9c265', '#2a4742'],
    ['#c79a3c', '#d9ad4b', '#9a6a2c', '#e8c25a', '#5b4636'],
    ['#b8683a', '#cb7d45', '#8a4030', '#e2a04c', '#4f3038'],
]


def all_trees():
    return [tree_round(11, GREENS[0]), tree_round(24, GREENS[1], 200, 240, spread=1.08), tree_round(37, GREENS[2]),
            tree_round(45, GREENS[0], 150, 235, birch=True, spread=.9), tree_round(58, GREENS[3], 180, 220),
            tree_spruce(5, ['#6d8a5a', '', '#3d5f4c', '', '#23403f']),
            tree_spruce(8, ['#7c9460', '', '#476a4a', '', '#264540'], 160, 235),
            tree_spruce(17, ['#5e8272', '', '#35595a', '', '#22393f'], 135, 262)]


def all_mountains():
    return [mountain(3), mountain(9, 350, 265, '#9c8578', peaks=2), mountain(14, 380, 230, peaks=3),
            mountain(21, 260, 200, '#a78c72', '#6a6468', snow=False), mountain(29, 300, 285, '#94898c', '#4f5a70'),
            mountain(33, 240, 150, '#ab9276', '#6e6660', snow=False, peaks=2)]


if __name__ == '__main__':
    import time
    t = time.time()
    preview([p.rgba(3, out=(p.w, p.h)) for p in all_trees()], '/tmp/trees.png', cols=4)
    preview([p.rgba(2, out=(p.w*2, p.h*2)) for p in all_props()], '/tmp/props.png', cols=7)
    print(time.time() - t)
    preview([p.rgba(3, out=(p.w, p.h)) for p in all_mountains()], '/tmp/mount.png', cols=3)
    print(time.time() - t)
