"""Звуки: шумы (бумага, перо, вода, шаги) делаем фолеем из отфильтрованного шума, всё остальное играет оркестр.
У каждого зверя свой инструмент: медведь — туба и контрабас, цапля — гобой, волк — виолончель."""
from music import *
r = np.random.default_rng(21)
bf = lambda x, lo, hi, o=2: sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)
lpf = lambda x, f, o=2: sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x, axis=0)
white = lambda s: r.standard_normal((int(s * SR), 2)).astype(np.float32)


def curve(s, pts): t = np.linspace(0, 1, int(s * SR)); return np.interp(t, [p[0] for p in pts], [p[1] for p in pts]).astype(np.float32)[:, None]


def grains(sec, n, lo, hi, dmin, dmax, amp=1.0, tpow=1.0):
    """Россыпь коротких щелчков: треск, хруст, шорох."""
    y = np.zeros((int(sec * SR), 2), np.float32)
    for _ in range(n):
        d = dmin + r.random() * (dmax - dmin); g = bf(white(d + .002), lo * (.7 + r.random() * .6), min(hi * (.7 + r.random() * .6), 19000)); e = np.exp(-np.arange(len(g)) / (d * SR * .25))[:, None]; i = int(r.random() ** tpow * (len(y) - len(g) - 1)); p = r.random(); y[i:i + len(g)] += g * e * np.array([1 - p * .6, .4 + p * .6]) * amp * (.2 + r.random() ** 2)
    return y


def paper(sec=.35, k=1.0): e = curve(sec, [(0, 0), (.1, 1), (.35, .35), (.55, .8), (1, 0)]); return (bf(white(sec), 1800, 9000) * e * .16 + grains(sec, int(80 * sec / .35), 2500, 12000, .002, .012, .5)) * k


def splash(sec=.7, k=1.0):
    y = bf(white(sec), 500, 5200) * curve(sec, [(0, 0), (.04, 1), (.2, .4), (1, 0)]) * .35
    for _ in range(int(26 * sec / .7)):       # пузырьки
        d = .03 + r.random() * .05; t = np.arange(int(d * SR)) / SR; f = 380 + r.random() * 900; b = np.sin(6.283 * (f * t + f * 3 * t * t)) * np.exp(-t * 60) * .16; i = int(r.random() ** .8 * (len(y) - len(b) - 1)); y[i:i + len(b)] += b[:, None] * np.array([r.random(), r.random()])
    return y * k


def loopify(y, x=.5): n = int(x * SR); a = np.linspace(0, 1, n)[:, None]; z = y[:-n].copy(); z[:n] = z[:n] * np.sqrt(a) + y[-n:] * np.sqrt(1 - a); return z


def glide(ins, midi, dur, pts, vel=.7):
    """Глиссандо живого сэмпла."""
    y = ins.note(midi, dur * 1.6, vel); n = int(dur * SR); k = 2 ** (np.interp(np.linspace(0, 1, n), [p[0] for p in pts], [p[1] for p in pts]) / 12); p = np.minimum(np.cumsum(k), len(y) - 2); i = p.astype(int); f = (p - i)[:, None]; return (y[i] * (1 - f) + y[i + 1] * f) * curve(dur, [(0, 0), (.06, 1), (.75, .9), (1, 0)])


def mk(name, sec, fn, peak=.8, rev=.8, hp=40, q=5): M = Mix(sec); fn(M); save(f'{OUT}/{name}.mp3', M.out(peak, rev=rev, hp=hp), q)


def run(M, ins, notes, dt, d, vel=.5, t0=.02, send=.35): [M.play(ins, n, t0 + i * dt, d, vel, send, .004) for i, n in enumerate(notes)]


def birds(sec):
    y = np.zeros((int(sec * SR), 2), np.float32); pc = Inst(W + 'Piccolo/Stac/*.wav', .5) if glob.glob(os.path.join(LIB, W + 'Piccolo/Stac/*.wav')) else fl
    for _ in range(int(sec * .75)):
        t = r.random() * (sec - 2); p = r.random(); b = 92 + r.integers(0, 9); g = .05 + r.random() * .09
        for k in range(r.integers(2, 6)):
            z = glide(pc, 84 + r.integers(0, 3), .07 + r.random() * .05, [(0, b - 84 + r.random() * 3), (.5, b - 84 + 3 + r.random() * 3), (1, b - 84 - 1)], .5); i = int((t + k * (.11 + r.random() * .03)) * SR); L = min(len(z), len(y) - i); y[i:i + L] += z[:L] * g * np.array([1 - p, .25 + p])
    return y


def wind(sec): n = white(sec); a = lpf(bf(n, 120, 900), 700); m = np.interp(np.arange(len(n)), np.linspace(0, len(n), 12), .3 + r.random(12) * .7)[:, None]; return a * m * .5 + bf(n, 2200, 6000) * m ** 3 * .05


if __name__ == '__main__':
    mk('ui_click', .5, lambda M: (M.put(hit('LogDrumHi_MedM_v1*'), .005, 0, .1, .9), M.put(paper(.08), 0, 0, .05, .6)), .5, .3)
    mk('ui_open', .9, lambda M: (M.put(paper(.42), 0, 0, .1), run(M, harp, (74, 81), .07, .6, .3)), .5, .5)
    mk('tool', .9, lambda M: (M.play(vnp, 74, .005, .5, .5), M.put(paper(.1), 0, 0, .05, .5)), .45, .5)
    mk('deny', .8, lambda M: (M.play(bs, 45, .01, .14, .6), M.play(bs, 44, .15, .2, .6)), .5, .4)
    mk('note_in', 1.6, lambda M: ([M.put(lpf(white(.09), 900) * curve(.09, [(0, 0), (.3, 1), (1, 0)]) * .9, .02 + i * .115, .2, .15, .8) for i in range(4)], M.put(paper(.3), .5, 0, .1, .8), run(M, vnp, (69, 74, 77), .09, .3, .6, .52)), .7, .6)
    mk('note_send', 1.3, lambda M: (M.put(paper(.25), 0, 0, .1, .8), run(M, fl, (74, 77, 81), .075, .09, .5, .12), [M.put(lpf(white(.08), 1000) * curve(.08, [(0, 0), (.3, 1), (1, 0)]) * (1 - i * .17), .32 + i * .11, .3 + i * .1, .2, .5) for i in range(5)]), .6, .6)
    mk('pick_shard', 2.6, lambda M: (run(M, harp, (62, 66, 69, 74, 78, 81, 86, 90, 93), .045, 1.5, .55), run(M, gl, (86, 93, 98), .13, 1.4, .5, .35), M.put(hit('Triangle*Hit*') if glob.glob(os.path.join(LIB, P + 'Triangle*Hit*')) else hit('BellTree*'), .3, .3, .3, .3)), .75)
    mk('place_shard', 4.2, lambda M: (M.put(hit('BDrumNewhit_v5*'), .02, 0, .3, 1), [M.play(i, n, .02, 1.8, .7) for i, n in ((hn, 50), (hn, 57), (hn, 62), (tb, 38), (vn, 74), (va, 66), (vc, 57))], M.put(hit('BellTree*'), .1, .3, .3, .5), run(M, harp, (62, 66, 69, 74, 78, 81, 86), .06, 1.8, .5, .1)), .85)
    mk('pick_ink', 1.6, lambda M: (M.put(hit('LogDrumLo_MedM_v2*'), .01, 0, .2, .5), run(M, gl, (81, 86), .08, 1, .5), M.put(splash(.3), .06, 0, .1, .4)), .6, .7)
    mk('hurt', 1.4, lambda M: (M.put(hit('BDrumNewhit_v6*'), .005, 0, .25, 1), M.play(spc, 41, .01, .2, .9), M.play(spc, 47, .012, .2, .9), M.play(spv, 71, .01, .15, .8), M.put(paper(.2), .01, 0, .1, .9)), .85, .7)
    mk('down', 3, lambda M: (run(M, cl, (69, 65, 62, 57), .22, .24, .6), run(M, vcp, (45, 41, 38), .3, .5, .6, .1), M.play(tim, 41, .9, 1.4, .6)), .75)
    mk('revive', 2.2, lambda M: (run(M, harp, (57, 62, 65, 69, 74, 77), .07, 1.2, .55), M.play(fl, 81, .4, .8, .5)), .7)
    mk('bear', 2.2, lambda M: (M.put(glide(tb, 34, 1.3, [(0, 2), (.25, 0), (.6, 1.4), (1, -4)], .9), .01, 0, .3, 1), M.put(glide(vc, 38, 1.3, [(0, 1), (.4, -1), (1, -5)], .9), .02, .1, .3, .8), M.put(hit('bassdrum_rub*', 1), .0, 0, .2, .8)), .9, .7)
    mk('heron', 1.7, lambda M: (M.put(glide(ob, 68, .26, [(0, 0), (.3, 4), (1, -3)], .9), .01, .1, .3), M.put(glide(ob, 65, .5, [(0, 1), (.25, 6), (1, -4)], .9), .33, .1, .35), M.put(hit('Guiro-Fast*'), .3, 0, .2, .5)), .75, .7)
    mk('wolf', 3, lambda M: (M.put(glide(vc, 57, 2.0, [(0, -3), (.3, 5), (.7, 5.4), (1, 0)], .8), .01, -.2, .6), M.put(glide(va, 64, 1.7, [(0, -4), (.35, 4), (.7, 4), (1, -2)], .6), .3, .3, .6, .7)), .75, 1.2)
    mk('mount', 2.4, lambda M: (M.put(load(sorted(glob.glob(os.path.join(LIB, P + 'Timpani/Rolls/Timpani1*')))[-1])[:int(1.5 * SR)] * curve(1.5, [(0, .1), (.6, 1), (1, 0)])[:int(1.5 * SR)], 0, 0, .3, 1.6), M.put(grains(1.3, 90, 90, 900, .02, .09, 2.2, .7), 0, 0, .2), M.put(hit('BDrumNewhit_v4*'), .9, 0, .3, .8)), .85, .7)
    mk('river', 1.8, lambda M: (M.put(splash(1.1), 0, 0, .25), run(M, harp, (86, 81, 77, 74, 69, 65, 62), .055, .9, .4, .05)), .7)
    mk('forest', 1.7, lambda M: (M.put(grains(1.0, 260, 1400, 8000, .004, .03, .5, .8), 0, 0, .2), run(M, mar, (57, 62, 64, 69, 74), .085, .4, .55, .05)), .7)
    mk('road', 1.3, lambda M: ([M.put(hit('LogDrum%s_MedM_v2*' % ('Hi' if i % 2 else 'Lo')), .01 + i * .11, (i - 2) * .15, .15, .7) for i in range(5)], M.put(grains(.6, 60, 400, 3000, .01, .04, .5), 0, 0, .1)), .65, .5)
    mk('fire', 2, lambda M: (M.put(bf(white(.9), 150, 1600) * curve(.9, [(0, 0), (.18, 1), (1, 0)]) * .6, 0, 0, .2), M.put(grains(1.5, 70, 900, 9000, .002, .014, 1.1), .1, 0, .15), run(M, hn, (62, 69), .1, .4, .4, .05)), .7)
    mk('erase', .7, lambda M: M.put(bf(white(.5), 700, 4200) * (np.abs(np.sin(np.linspace(0, 12.5, int(.5 * SR))))[:, None] ** 1.5) * .4, 0, 0, .1), .4, .3)
    for i in range(3): mk(f'step{i}', .3, lambda M: (M.put(grains(.16, 26, 500, 5200, .006, .03, .8), 0, 0, .04), M.put(lpf(white(.07), 190) * curve(.07, [(0, 1), (1, 0)]) * 2.4, 0, 0, .04)), .34, .2)
    for i in range(2): mk(f'wood{i}', .4, lambda M: (M.put(hit('LogDrumLo_MedM_v1*', i)[:int(.2 * SR)] * curve(.2, [(0, 1), (1, 0)])[:int(.2 * SR)], 0, 0, .06), M.put(grains(.05, 8, 900, 4000, .004, .01, .4), 0)), .4, .2)
    for i in range(2): mk(f'wade{i}', .6, lambda M: M.put(splash(.42), 0, 0, .1), .4, .3)
    mk('start', 4, lambda M: (run(M, hn, (57, 62, 69), .32, .34, .7), M.play(hn, 74, .98, 1.6, .8), M.play(hn, 65, .98, 1.6, .6), M.play(tim, 50, .98, 1.6, .8), M.put(hit('susCymb1-hit_mp*'), .98, .2, .3, .5), M.put(paper(.5), 0, 0, .1, .7)), .8)
    mk('tick', .6, lambda M: M.play(tim, 41, .01, .5, .4), .6, .4)
    q = np.zeros((int(2.6 * SR), 2), np.float32); t = 0
    while t < 2.35: d = .05 + r.random() * .11; n = int(d * SR); z = bf(white(d), 2300 + r.random() * 1500, 7500) * curve(d, [(0, 0), (.15, 1), (.7, .6), (1, 0)]) + grains(d, int(d * 240), 3000, 12000, .001, .005, .5); i = int(t * SR); q[i:i + len(z)] += z * (.4 + r.random() * .6); t += d * (.85 + r.random() * .35)
    save(f'{OUT}/quill_loop.mp3', loopify(q, .2) / np.abs(q).max() * .4, 6)
    y = loopify(birds(26.5) + wind(26.5) * .16, 1.5); save(f'{OUT}/wild_loop.mp3', y / np.abs(y).max() * .5, 7)
    y = loopify(grains(6.5, 260, 700, 9000, .002, .02, 1) + bf(white(6.5), 90, 500) * .12, .6); save(f'{OUT}/fire_loop.mp3', y / np.abs(y).max() * .55, 7)
    y = loopify(sum(np.concatenate([np.zeros((int(k * .33 * SR), 2)), splash(1.2, .5), np.zeros((int((6.5 - 1.2 - k * .33) * SR) + 8, 2))])[:int(6.4 * SR)] for k in range(15)) + bf(white(6.5), 350, 2600)[:int(6.4 * SR)] * .16, .7); save(f'{OUT}/water_loop.mp3', y / np.abs(y).max() * .4, 7)
    b_ = np.zeros((int(9 * SR), 2), np.float32)
    for i, (f, o) in enumerate((('susCymb1-bow-1*', 0), ('susCymb1-bow-2*', 2.4), ('bassdrum_rub1*', 1), ('bassdrum_rub3*', 4.4), ('gongscrape_pp*', 3))): z = lpf(hit(f), 1500)[:int((9 - o) * SR)]; k = int(o * SR); b_[k:k + len(z)] += z
    b_ += sum(cb_ for cb_ in [np.pad(vc.note(38, 6, .5), ((0, 0), (0, 0)))[:len(b_)] if len(vc.note(38, 6, .5)) >= len(b_) else np.vstack([vc.note(38, 6, .5), np.zeros((len(b_) - len(vc.note(38, 6, .5)), 2), np.float32)])]) * .5
    y = loopify(b_, 1.5); save(f'{OUT}/blot_loop.mp3', y / np.abs(y).max() * .6, 7)
