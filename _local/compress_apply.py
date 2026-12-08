from PIL import Image
import io, os
import numpy as np

# q78/a70：体积降幅最大且 PSNR 仍在 35 dB 以上的档位（经验阈值：>=34 dB 屏幕上肉眼不可见）
TARGETS = [
    'tree/animals.webp',
    'tree/shasha-frames/walk.webp',
    'tree/shasha-frames/dance.webp',
    'tree/shasha-frames/sing.webp',
    'tree/treasure-atlas.webp',
]
Q, A = 78, 70

def encode(im):
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=Q, alpha_quality=A, method=6)
    return buf.getvalue()

total_before = total_after = 0
report = []
for path in TARGETS:
    if not os.path.exists(path):
        print(f'跳过（不存在）: {path}')
        continue
    before = os.path.getsize(path)
    orig = Image.open(path).convert('RGBA')
    data = encode(orig)
    after = len(data)
    # 像素误差（只算不透明区 RGB，alpha 单独看）
    dec = Image.open(io.BytesIO(data)).convert('RGBA')
    a = np.asarray(orig, dtype=np.float32)
    b = np.asarray(dec, dtype=np.float32)
    d = np.abs(a - b)
    mask = a[..., 3] > 200
    mse = (d[..., :3][mask] ** 2).mean() if mask.any() else 0
    psnr = 10 * np.log10(255 ** 2 / mse) if mse > 0 else 99
    alpha_err = d[..., 3].mean()
    if psnr < 34:
        print(f'拒绝写入 {path}: PSNR {psnr:.1f} dB 太低')
        continue
    with open(path, 'wb') as f:
        f.write(data)
    total_before += before
    total_after += after
    report.append((path, before, after, psnr, alpha_err))

print(f'\n{"文件":<38}{"原":>9}{"新":>9}{"省":>7}  PSNR   alpha误差')
for path, b, a2, psnr, ae in report:
    print(f'{path:<38}{b/1024:>8.1f}K{a2/1024:>8.1f}K{(1-a2/b)*100:>6.0f}%  {psnr:>4.1f}dB  {ae:.2f}')
print(f'\n合计 {total_before/1024:.0f} KB → {total_after/1024:.0f} KB，省 {(total_before-total_after)/1024:.0f} KB（{(1-total_after/total_before)*100:.0f}%）')