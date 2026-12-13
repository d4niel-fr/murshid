# Procedural "film photographs" for the concept: dunes, skylines, sea, night.
# Original artwork, no third-party photos.
import numpy as np, math, random
from PIL import Image, ImageFilter

OUT = 'public/img/'

def lerp(a, b, t):
    return a + (b - a) * t

def hexc(h):
    h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], float)

def grad(h, w, stops):
    """vertical gradient, stops = [(pos, hex)]"""
    y = np.linspace(0, 1, h)[:, None]
    img = np.broadcast_to(hexc(stops[-1][1]), (h, w, 3)).copy()
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        m = (y >= p0) & (y <= p1)
        t = np.clip((y - p0) / max(p1 - p0, 1e-6), 0, 1)
        col = hexc(c0) * (1 - t) + hexc(c1) * t
        img = np.where(m[..., None], np.broadcast_to(col[:, None, :], (h, w, 3)) if col.ndim == 2 else col, img)
    return img

def ridge(w, base, amp, seed, octaves=3, freq=0.9):
    rnd = random.Random(seed)
    x = np.linspace(0, 1, w)
    y = np.full(w, base, float)
    for o in range(octaves):
        f = freq * (2 ** o); a = amp / (1.8 ** o); ph = rnd.random() * 6.28
        y += a * np.sin(x * f * 6.28 + ph) * (0.6 + 0.4 * np.sin(x * 3 + ph * 2))
    return y

def add_glow(img, cx, cy, r, col, strength):
    h, w, _ = img.shape
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
    g = np.exp(-d ** 2)[..., None] * strength
    return img * (1 - g) + hexc(col) * g

def finish(img, name, grain=7, blur=0.6, vignette=0.35):
    h, w, _ = img.shape
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    img = img * (1 - vignette * np.clip(d - 0.4, 0, 1)[..., None])
    img = img + np.random.normal(0, grain, img.shape)
    im = Image.fromarray(np.clip(img, 0, 255).astype('uint8'))
    if blur: im = im.filter(ImageFilter.GaussianBlur(blur))
    im.save(OUT + name, quality=84)
    print('wrote', name, im.size)

def dunes(name, w, h, sky, sun, layers, seed, sun_pos=(0.68, 0.42), haze='#f3d9b1'):
    img = grad(h, w, sky)
    if sun:
        img = add_glow(img, w * sun_pos[0], h * sun_pos[1], w * 0.35, haze, 0.55)
        img = add_glow(img, w * sun_pos[0], h * sun_pos[1], w * 0.03, sun, 1.0)
    yy = np.arange(h)[:, None]
    for i, (base, amp, top, bot, shade) in enumerate(layers):
        r = ridge(w, base * h, amp * h, seed + i * 7)
        mask = yy >= r[None, :]
        t = np.clip((yy - r[None, :]) / (h * 0.35), 0, 1)
        col = hexc(top) * (1 - t[..., None]) + hexc(bot) * t[..., None]
        # side lighting: slope of ridge
        sl = np.gradient(r); sl = np.convolve(sl, np.ones(9)/9, mode='same')
        sl = np.tanh(sl / (np.abs(sl).max() + 1e-6) * 2.2)[None, :, None]
        dd = np.clip((yy - r[None, :]) / (h * 0.025), 0, 1)[..., None]
        col = col * (0.9 + 0.1 * dd) + 18 * (1 - dd) * (1 - sl * 0.5)
        img = np.where(mask[..., None], col, img)
    finish(img, name)

def skyline(name, w, h, sky, tower, water, seed, lights='#ffd68a'):
    rnd = random.Random(seed)
    img = grad(h, w, sky)
    img = add_glow(img, w * 0.3, h * 0.6, w * 0.4, '#f6b98a', 0.35)
    horizon = int(h * 0.68)
    x = 0
    while x < w:
        bw = rnd.randint(int(w * 0.02), int(w * 0.06))
        bh = rnd.random() ** 2.2 * h * 0.55 + h * 0.05
        if rnd.random() < 0.06: bh = h * 0.62  # a tall tower
        top = int(horizon - bh)
        c = hexc(tower) * (0.85 + rnd.random() * 0.3)
        img[top:horizon, x:x + bw] = c
        # tapered spire
        if bh > h * 0.45:
            for k in range(int(h * 0.08)):
                half = max(1, int(bw / 2 * (1 - k / (h * 0.08))))
                cx = x + bw // 2
                img[top - k, cx - half:cx + half] = c
        for wy in range(top + 6, horizon - 4, 9):
            for wx in range(x + 3, x + bw - 3, 7):
                if rnd.random() < 0.18:
                    img[wy:wy + 3, wx:wx + 3] = hexc(lights) * (0.7 + rnd.random() * 0.3)
        x += bw + rnd.randint(0, 6)
    # water reflection
    refl = img[horizon - (h - horizon):horizon][::-1].copy()
    wat = grad(h - horizon, w, water)
    img[horizon:] = wat * 0.6 + refl[:h - horizon] * 0.4
    img[horizon:horizon + 2] = img[horizon:horizon + 2] * 1.15
    finish(img, name, blur=0.9)

def aerial(name, w, h, seed):
    rnd = random.Random(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    # sand / sea boundary along a wavy diagonal
    edge = (xx / w) * 0.9 + 0.08 * np.sin(yy / h * 9 + seed) + 0.05 * np.sin(yy / h * 23 + seed * 2)
    v = (yy / h) - edge + 0.35
    deep, shallow, foam, sand, dry = map(hexc, ['#0c4f6b', '#2f9aa3', '#e8efe6', '#d9bf8f', '#c7a46c'])
    t = np.clip(v * 4, -1, 1)
    sea = deep[None, None] * np.clip(-t, 0, 1)[..., None] + shallow[None, None] * (1 - np.abs(t))[..., None]
    land = sand * (1 - np.clip(v * 3, 0, 1))[..., None] + dry * np.clip(v * 3, 0, 1)[..., None]
    img = np.where((t < 0.05)[..., None], sea, land)
    foamband = np.exp(-((t - 0.05) / 0.025) ** 2)[..., None]
    img = img * (1 - foamband * 0.7) + foam * foamband * 0.7
    # ripples in sand
    img = img * (1 + 0.04 * np.sin(xx / 7 + np.sin(yy / 40) * 3))[..., None]
    finish(img, name, grain=6, blur=0.8, vignette=0.2)

def night(name, w, h, seed):
    rnd = random.Random(seed)
    img = grad(h, w, [(0, '#050a18'), (0.6, '#13224a'), (0.82, '#3b3554'), (1, '#1a1410')])
    for _ in range(int(w * h / 2500)):
        x, y = rnd.randrange(w), rnd.randrange(int(h * 0.75))
        b = rnd.random() ** 3
        img[y, x] = img[y, x] * (1 - b) + 255 * b
    # milky band glow
    img = add_glow(img, w * 0.55, h * 0.25, w * 0.45, '#5a6b9c', 0.25)
    yy = np.arange(h)[:, None]
    r = ridge(w, h * 0.8, h * 0.05, seed)
    img = np.where((yy >= r[None, :])[..., None], hexc('#0d0a08'), img)
    finish(img, name, grain=5)

def desk(name, w, h, seed):
    # warm study desk at golden hour: abstract paper + light shaft
    img = grad(h, w, [(0, '#3a2a1c'), (1, '#1f160f')])
    img = add_glow(img, w * 0.75, h * 0.2, w * 0.55, '#f2c28a', 0.55)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    # paper sheet (rotated rectangle)
    a = math.radians(-12); cx, cy = w * 0.48, h * 0.58
    u = (xx - cx) * math.cos(a) + (yy - cy) * math.sin(a)
    v = -(xx - cx) * math.sin(a) + (yy - cy) * math.cos(a)
    paper = (np.abs(u) < w * 0.22) & (np.abs(v) < h * 0.3)
    pc = hexc('#efe4cf')
    img = np.where(paper[..., None], pc * (0.85 + 0.15 * (1 - (v + h * 0.3) / (h * 0.6)))[..., None], img)
    lines = paper & (np.abs(np.mod(v, 22) - 11) < 0.8) & (u > -w * 0.18)
    img = np.where(lines[..., None], hexc('#a8b6c9'), img)
    # pencil
    a2 = math.radians(28); px, py = w * 0.62, h * 0.52
    u2 = (xx - px) * math.cos(a2) + (yy - py) * math.sin(a2)
    v2 = -(xx - px) * math.sin(a2) + (yy - py) * math.cos(a2)
    pen = (np.abs(u2) < w * 0.2) & (np.abs(v2) < 6)
    img = np.where(pen[..., None], hexc('#e3b23c'), img)
    finish(img, name, grain=8, blur=1.2)

np.random.seed(3)
W, H = 1800, 1125
dunes('dune-dawn.jpg', W, H, [(0, '#9fb4c7'), (0.45, '#f1d3b3'), (0.6, '#f6dcc0')], '#fff4dc',
      [(0.55, 0.05, '#d9a36a', '#b97a45', 18), (0.66, 0.06, '#c98a52', '#9a5e33', 22), (0.8, 0.07, '#b06f3c', '#7a4524', 26)], 11)
dunes('dune-noon.jpg', W, H, [(0, '#3f78b5'), (0.5, '#a9cbe6'), (0.62, '#e9e0cf')], None,
      [(0.6, 0.06, '#e8c48f', '#d2a165', 16), (0.72, 0.06, '#dcb075', '#b9844b', 20), (0.86, 0.05, '#c9955a', '#9e6b39', 24)], 21)
dunes('dune-dusk.jpg', W, H, [(0, '#2a2f5c'), (0.35, '#a8577a'), (0.55, '#f08e5a'), (0.62, '#f7b47a')], '#ffe1b0',
      [(0.6, 0.05, '#6b3a3e', '#4a2530', 20), (0.72, 0.06, '#4b2a33', '#2c1820', 24), (0.86, 0.05, '#2a171c', '#140b0e', 26)], 31, sun_pos=(0.3, 0.56), haze='#f7a36c')
dunes('dune-gold.jpg', 1000, 1250, [(0, '#c9a27a'), (0.5, '#f4c98f'), (0.6, '#f7d9a8')], '#fff2d0',
      [(0.55, 0.06, '#d08a47', '#a85f2a', 24), (0.7, 0.07, '#b86d33', '#83451c', 28), (0.85, 0.06, '#8e4f22', '#5a2e12', 30)], 41, sun_pos=(0.5, 0.45))
skyline('city-dusk.jpg', W, H, [(0, '#1e2a52'), (0.4, '#6c5a86'), (0.62, '#f2a77b'), (0.68, '#f6c08f')], '#141a2e', [(0, '#3a3560'), (1, '#0d1222')], 5)
skyline('city-blue.jpg', W, H, [(0, '#0b1631'), (0.5, '#203a6b'), (0.68, '#4a6aa0')], '#0a1124', [(0, '#1b2c55'), (1, '#060b18')], 9, lights='#ffe6a8')
aerial('coast.jpg', W, H, 2)
aerial('coast-2.jpg', 1000, 1250, 5)
night('night.jpg', W, H, 4)
desk('desk.jpg', W, H, 6)
desk('desk-2.jpg', 1000, 1250, 8)
