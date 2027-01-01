"""Business_Female_04 wears a low-cut top. This paints a plain white blouse over the skin inside the jacket,
darkens the hair a little, and makes the eyes brown.
usage: blouse.py shapes.json body_color.tga head_color.tga out_body.png out_head.png"""
import json, sys
import numpy as np
from PIL import Image, ImageFilter
shapes, out = json.load(open(sys.argv[1])), sys.argv[4:6]
for part, src, dst in zip(('body', 'head'), sys.argv[2:4], out):
    im = np.asarray(Image.open(src).convert('RGB')).astype(float) / 255; H, W = im.shape[:2]
    sh = shapes[part]; P = np.array(sh['p']).reshape(-1, 3) / 100; U = np.array(sh['uv']).reshape(-1, 2) * [W, -H] + [0, H]; I = np.array(sh['i']).reshape(-1, 3)
    mask = np.zeros((H, W))
    for t in I:
        p, u = P[t], U[t]
        if p[:, 1].max() < 1.1 or np.abs(p[:, 0]).min() > .12 or p[:, 1].min() > 1.53: continue
        x0, y0 = np.maximum(np.floor(u.min(0)).astype(int) - 2, 0); x1, y1 = np.minimum(np.ceil(u.max(0)).astype(int) + 3, [W, H])
        if x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        d = (u[1, 1] - u[2, 1]) * (u[0, 0] - u[2, 0]) + (u[2, 0] - u[1, 0]) * (u[0, 1] - u[2, 1])
        if abs(d) < 1e-9: continue
        a = ((u[1, 1] - u[2, 1]) * (X - u[2, 0]) + (u[2, 0] - u[1, 0]) * (Y - u[2, 1])) / d; b = ((u[2, 1] - u[0, 1]) * (X - u[2, 0]) + (u[0, 0] - u[2, 0]) * (Y - u[2, 1])) / d; c = 1 - a - b
        e = 1.5 / max(np.ptp(u, 0).max(), 1); wx = a * p[0, 0] + b * p[1, 0] + c * p[2, 0]; wy = a * p[0, 1] + b * p[1, 1] + c * p[2, 1]
        inside = (a > -e) & (b > -e) & (c > -e) & (np.abs(wx) < .12)
        m = np.clip((1.455 + np.abs(wx) * .5 - wy) / .002, 0, 1) * inside
        mask[y0:y1, x0:x1] = np.maximum(mask[y0:y1, x0:x1], m)
    skin = np.clip((im[..., 0] - im[..., 2] - .08) / .08, 0, 1) * np.clip((im[..., 0] - .35) / .1, 0, 1)
    lum = im.mean(-1); k = (mask * skin)[..., None]
    shade = np.clip(1 + (lum - lum[mask > .5].mean() if (mask > .5).any() else lum * 0) * .25, .9, 1.04)[..., None]
    r = im * (1 - k) + np.array([.89, .9, .925]) * shade * k
    if part == 'head':  # positions are for this model's picture, as a share of its size
        y, x = np.mgrid[0:H, 0:W] / [[[H]], [[W]]]; L = r.mean(-1)
        chest = (y > .598) & (x > .195) & (x < .805) & (y < .85) & ((r.sum(-1) > .5) & (y < .6 + .25 * (1 - np.abs(x - .5) / .31)) | (k[..., 0] > .1))
        r[chest] = np.where((L[chest] < .86)[:, None], [.885, .895, .92], r[chest])  # covers the necklace and the skin at the edge
        hair = (y < .56) & ~((x > .3) & (x < .7) & (y > .2)); r *= np.where(hair | ((x > .47) & (y > .6) & ~chest), .55 + .45 * np.clip((L - .28) / .15, 0, 1), 1)[..., None]
        for cx in (.432, .568):  # calmer eye shadow
            f = np.exp(-((x - cx) / .04) ** 4 - ((y - .277) / .03) ** 4) * .75; g = np.clip(r[..., 0] - r[..., 1] - .13, 0, 1) * f; r[..., 1] += g * .8; r[..., 2] += g * .6
        iris = np.hypot(x - .263, y - .932) < .0175; r[iris] = r[iris] * [.75, .55, .4]  # brown eyes
    print(part, int((k > .5).sum()), 'pixels painted'); Image.fromarray((np.clip(r, 0, 1) * 255).astype('uint8')).save(dst)
