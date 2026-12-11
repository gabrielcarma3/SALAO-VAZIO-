# Gera versões "foto de celular" dos cardápios fictícios para a avaliação da IA.
# Uso: python3 scripts/degrade-menus.py
import cv2, numpy as np, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(root, "public/demo-menus")
out = os.path.join(root, "public/evals")
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(42)

def table_bg(h, w):
    # fundo de "mesa de madeira" simples
    base = np.zeros((h, w, 3), np.uint8); base[:] = (60, 92, 128)
    noise = rng.integers(0, 25, (h, w, 1), dtype=np.uint8)
    stripes = (np.sin(np.linspace(0, 60, w)) * 10 + 10).astype(np.uint8)[None, :, None]
    return cv2.add(cv2.add(base, np.repeat(noise, 3, 2)), np.repeat(np.repeat(stripes, h, 0), 3, 2))

def perspective(img):
    h, w = img.shape[:2]
    pad = int(w * 0.12)
    canvas = table_bg(h + 2 * pad, w + 2 * pad)
    s = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    d = np.float32([[pad + w * 0.06, pad + h * 0.02], [pad + w * 0.97, pad - h * 0.01], [pad + w * 1.02, pad + h * 0.99], [pad - w * 0.03, pad + h * 0.96]])
    M = cv2.getPerspectiveTransform(s, d)
    warped = cv2.warpPerspective(img, M, (canvas.shape[1], canvas.shape[0]))
    mask = cv2.warpPerspective(np.full((h, w), 255, np.uint8), M, (canvas.shape[1], canvas.shape[0]))
    canvas[mask > 0] = warped[mask > 0]
    # sombra diagonal (mão/celular)
    H, W = canvas.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    shadow = np.clip(1 - 0.45 * np.exp(-(((xx - W * 0.85) / (W * 0.35)) ** 2 + ((yy - H * 0.2) / (H * 0.3)) ** 2)), 0.55, 1)
    canvas = (canvas * shadow[..., None]).astype(np.uint8)
    return cv2.GaussianBlur(canvas, (3, 3), 0)

def low_light(img):
    dark = cv2.convertScaleAbs(img, alpha=0.55, beta=-10)
    warm = dark.copy(); warm[..., 0] = (warm[..., 0] * 0.8).astype(np.uint8)
    noise = rng.normal(0, 9, warm.shape)
    out = np.clip(warm + noise, 0, 255).astype(np.uint8)
    M = cv2.getRotationMatrix2D((img.shape[1] / 2, img.shape[0] / 2), 2.2, 1.0)
    out = cv2.warpAffine(out, M, (img.shape[1], img.shape[0]), borderValue=(30, 30, 30))
    return cv2.GaussianBlur(out, (3, 3), 0)

def far_blurry(img):
    h, w = img.shape[:2]
    small = cv2.resize(img, (int(w * 0.55), int(h * 0.55)), interpolation=cv2.INTER_AREA)
    k = np.zeros((7, 7)); k[3, :] = 1 / 7  # tremido horizontal
    small = cv2.filter2D(small, -1, k)
    ok, enc = cv2.imencode(".jpg", small, [cv2.IMWRITE_JPEG_QUALITY, 38])
    return cv2.imdecode(enc, cv2.IMREAD_COLOR)

for name in sorted(os.listdir(src)):
    if not name.endswith(".jpg"): continue
    img = cv2.imread(os.path.join(src, name))
    base = name[:-4]
    for tag, fn in [("inclinada", perspective), ("pouca-luz", low_light), ("tremida", far_blurry)]:
        res = fn(img)
        cv2.imwrite(os.path.join(out, f"{base}--{tag}.jpg"), res, [cv2.IMWRITE_JPEG_QUALITY, 80])
        print("ok", base, tag, res.shape)
