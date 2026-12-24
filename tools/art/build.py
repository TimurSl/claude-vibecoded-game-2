"""Собирает все рисунки в атласы assets/img/*.webp и описание sprites.json.
Запуск: python3 tools/art/build.py  (нужны numpy, opencv-python, cairocffi, Pillow, fonttools, brotli)"""
import json, os, sys, time
from PIL import Image
from paint import *
import nature, heroes, beasts, places, sheets, beyond, hunt, more

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'img')


def trim(im, ax, ay):
    """Обрезка пустоты; (ax, ay) — точка опоры в пикселях."""
    ys, xs = np.nonzero(im[..., 3] > .02)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    return im[y0:y1, x0:x1], ax - x0, ay - y0


class Atlas:
    def __init__(self, name, width=2048, pad=6):
        self.name, self.W, self.pad, self.items = name, width, pad, []

    def add(self, name, im, ax, ay, upp):
        """upp — мировых единиц на пиксель."""
        im, ax, ay = trim(im, ax, ay)
        self.items.append((name, im, ax, ay, upp))

    def pack(self, meta, quality=88):
        its = sorted(self.items, key=lambda i: -i[1].shape[0])
        x = y = self.pad; row = 0; pos = {}
        for it in its:
            h, w = it[1].shape[:2]
            if x + w + self.pad > self.W: x = self.pad; y += row + self.pad * 2; row = 0
            pos[it[0]] = (x, y); x += w + self.pad * 2; row = max(row, h)
        H = y + row + self.pad; H = (H + 3) // 4 * 4
        sheet = np.zeros((H, self.W, 4), np.float32); sheet[..., :3] = PAPER
        for n, im, ax, ay, upp in its:
            px, py = pos[n]; h, w = im.shape[:2]; sheet[py:py + h, px:px + w] = im
            meta['s'][n] = [self.name, px, py, w, h, round(float(ax), 1), round(float(ay), 1), round(float(upp), 5)]
        meta['a'][self.name] = [self.W, H]
        # подкрасить прозрачные пиксели бумагой, чтобы мип-уровни не темнели
        Image.fromarray(to8(sheet), 'RGBA').save(os.path.join(OUT, self.name + '.webp'), quality=quality, method=5, exact=True, alpha_quality=92)
        print(self.name, self.W, H, len(its), os.path.getsize(os.path.join(OUT, self.name + '.webp')) // 1024, 'КБ')


def main():
    t = time.time(); os.makedirs(OUT, exist_ok=True); meta = {'a': {}, 's': {}, 'anim': {}}
    A = Atlas('nature')
    for i, p in enumerate(nature.all_trees()):
        k = 1.25; A.add(f'tree{i}', p.rgba(2.6, out=(int(p.w * k), int(p.h * k))), p.w / 2 * k, (p.h - 9) * k, 8.6 / 230 / k)
    for i, p in enumerate(nature.all_mountains()):
        k = 1.45; A.add(f'mount{i}', p.rgba(3, out=(int(p.w * k), int(p.h * k))), p.w / 2 * k, (p.h - 14) * k, 15.5 / 250 / k)
    for i, p in enumerate(nature.all_props()):
        k = 1.7; A.add(f'prop{i}', p.rgba(1.8, out=(int(p.w * k), int(p.h * k))), p.w / 2 * k, (p.h - 5) * k, 1.9 / 60 / k)
    A.pack(meta)

    A = Atlas('places')
    for n, f in places.LAND:
        p = f(); k = 1.5; A.add(n, p.rgba(3.2, out=(int(p.w * k), int(p.h * k))), p.w / 2 * k, (p.h - 14) * k, (17 if n != 'altar' else 12) / 330 / k * (1 if n != 'altar' else 1.35))
    for i in range(5):
        p = hunt.soul(i); k = 1.5; A.add(f'soul{i}', p.rgba(2.6, out=(int(p.w * k), int(p.h * k))), 55 * k, 122 * k, 3.4 / 130 / k)
        p = hunt.crystal(i); k = 1.6; A.add(f'crystal{i}', p.rgba(2.8, out=(int(p.w * k), int(p.h * k))), 65 * k, 119 * k, 4.4 / 130 / k)
    p = hunt.fist(); k = 1.15; A.add('fist', p.rgba(3, out=(int(p.w * k), int(p.h * k))), 150 * k, 574 * k, 34 / 600 / k)
    p = hunt.ripple(); k = 1; A.add('ripple', p.rgba(0, out=(300, 300)), 150, 150, 2 / 264)
    p = sheets.rose(); A.add('rose', p.rgba(2.4, out=(300, 300)), 150, 150, 1 / 300)
    for i in range(3):
        p = places.blot(i); k = 1; A.add(f'blot{i}', p.rgba(0, out=(int(p.w * k), int(p.h * k))), 70 * k, 70 * k, 3 / 140 / k)
        p = places.puff(i); k = 1.2; A.add(f'puff{i}', p.rgba(1.4, out=(int(p.w * k), int(p.h * k))), 50 * k, 60 * k, 2.4 / 100 / k)
    for i in range(16):
        p = beyond.sign(i); k = 1.3; A.add(f'sign{i}', p.rgba(0, out=(int(p.w * k), int(p.h * k))), 58 * k, 58 * k, 13 / 116 / k)
        p = beyond.stele(i); k = 1.25; A.add(f'stele{i}', p.rgba(2.6, out=(int(p.w * k), int(p.h * k))), 75 * k, 199 * k, 7.2 / 210 / k)
    p = beyond.hand(); k = 1.2; A.add('hand', p.rgba(2.4, out=(int(p.w * k), int(p.h * k))), 8 * k, 594 * k, 29 / 600 / k)
    for n, p, k, ax, ay, u in (('rbell', more.rbell(), 1.5, 44, 176, 7.4 / 190), ('menhir', more.menhir(), 1.5, 85, 204, 9 / 220), ('mound', more.mound(), 1.3, 75, 78, 4.6 / 150), ('mark', more.splash(), 1, 64, 64, 2.4 / 130), ('trap0', more.trap(), 1.3, 95, 104, 4.6 / 190), ('trap1', more.trap(True), 1.3, 95, 100, 4.6 / 190), ('lantern', more.lantern(), 1.4, 85, 318, 13 / 330), *((f'track{i}', more.track(i), .6, 50, 50, 1.5 / 100) for i in range(3)), *((f'ball{i}', more.ball(i), 1.2, 65, 104, 3.9 / 116) for i in range(2)), *((f'fly{i}', more.heron_fly(i), 1, 200, 210, 13 / 400) for i in range(3)), *((f'raven{i}', places.raven(i), 1, 100, 130, 5.4 / 200) for i in range(4))):
        A.add(n, p.rgba(0 if n[:5] in ('track', 'mark') else 2.6, out=(int(p.w * k), int(p.h * k))), ax * k, ay * k, u / k)
    A.pack(meta)

    A = Atlas('heroes')
    fr = heroes.frames(); k = 1.12
    for h in heroes.KINDS:
        R = heroes.hero(h); an = {}
        for i, (n, pose) in enumerate(fr):
            im = heroes.cutout(heroes.compose(R, pose), seed=i)
            A.add(f'{h}{i}', resize_rgba(im, (int(heroes.W * k), int(heroes.H * k))), 106 * k, 237 * k, 4.7 / 250 / k); an.setdefault(n, []).append(i)
        meta['anim'][h] = an
        # портрет крупно
        im = heroes.cutout(heroes.compose(R, fr[0][1]), 4, seed=99)
        save_png(os.path.join(OUT, f'_{h}.png'), im); Image.open(os.path.join(OUT, f'_{h}.png')).save(os.path.join(OUT, f'hero_{h}.webp'), quality=90, method=5); os.remove(os.path.join(OUT, f'_{h}.png'))
    A.pack(meta, 86)

    A = Atlas('beasts')
    for b, (hgt, ax, k) in {'bear': (6.4, 168, .95), 'heron': (10.4, 146, .92), 'wolf': (4.9, 150, .9)}.items():
        R, F = beasts.BEASTS[b](); an = {}; pl, pt, pr = R.pad
        for i, (n, pose) in enumerate(F):
            im = heroes.cutout(R.compose(pose), 3.4, seed=i); w, h = im.shape[1] // 2, im.shape[0] // 2
            A.add(f'{b}{i}', resize_rgba(im, (int(w * k), int(h * k))), (ax + pl) * k, (pt + {'bear': 256, 'heron': 386, 'wolf': 206}[b]) * k, hgt / R.h / k); an.setdefault(n, []).append(i)
        meta['anim'][b] = an
    A.pack(meta, 86)

    def web(name, im, q=88):
        Image.fromarray(to8(im)).save(os.path.join(OUT, name + '.webp'), quality=q, method=5); print(name, im.shape, os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'КБ')
    p = sheets.title(); web('title', p.rgba(4, out=(1180, 330)), 92)
    web('parchment', sheets.parchment().rgba()[..., :3], 84); web('void', beyond.void().rgba()[..., :3], 80)
    for n, p, k in (('ico_river', sheets.ico_river(), 1.6), ('ico_erase', sheets.ico_bread(), 1.6), ('ico_mount', nature.mountain(9, 350, 265, '#9c8578', peaks=2), .6), ('ico_strike', places.quill(), .5), ('ico_stomp', hunt.ico_stomp(), 1.5),
                    ('panel', sheets.panel(), 1.5), ('btn_red', sheets.button(), 1.3), ('btn_blue', sheets.button('#3f6f80', 203), 1.3), ('btn_ochre', sheets.button('#c9973f', 205), 1.3), ('note1', sheets.note(1), 1.3), ('note2', sheets.note(2), 1.3),
                    ('rose', sheets.rose(), 1.5), ('inkpot', places.inkpot(), 2.2), ('quill', places.quill(), .8), ('gear', beyond.gear(), 1.2), ('carto', beyond.cartographer(), 1.5), *((f'soul{i}', hunt.soul(i), 1.7) for i in range(5)), *((f'crystal{i}', hunt.crystal(i), 1.3) for i in range(5))):
        web(n, trim(p.rgba(3, out=(int(p.w * k), int(p.h * k))), 0, 0)[0], 90)
    for n in ('bear', 'heron', 'wolf'):
        R, F = beasts.BEASTS[n](); im = trim(heroes.cutout(R.compose(F[8][1]), 4), 0, 0)[0]; web('beast_' + n, resize_rgba(im, (im.shape[1] // 2, im.shape[0] // 2)), 90)
    for n, p, k in (('altar_i', places.altar(), 1.5), ('rbell', more.rbell(), 1.3), ('menhir', more.menhir(), 1.1), ('ico_paw', more.ico_paw(), 1), ('ico_crown', more.ico_crown(), 1.2), ('ico_eye', more.ico_eye(), 1.3), ('ico_bite', more.ico_bite(), 1.3), ('mark', more.splash(), 1), *((n, p, 1.5) for n, p in more.portraits().items())):
        web(n, trim(p.rgba(3, out=(int(p.w * k), int(p.h * k))), 0, 0)[0], 90)
    for n, im in {**more.cards(), **more.icons()}.items(): im = im if n[:2] in ('ri', 'la', 'ca') else im.crop(im.getbbox()); im.thumbnail((380, 420)); im.save(os.path.join(OUT, n + '.webp'), quality=88, method=5)
    g = sheets.ground()          # каналы раскладываем в два RGB-файла: альфа в webp портит данные
    web('ground', g[..., :3], 90); web('ground2', np.dstack([g[..., 3], g[..., 0], g[..., 4]]), 90)
    json.dump(meta, open(os.path.join(OUT, 'sprites.json'), 'w'), separators=(',', ':'))
    print('готово за', round(time.time() - t), 'с')


if __name__ == '__main__':
    main()
