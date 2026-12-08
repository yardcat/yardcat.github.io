from PIL import Image
import os, io

def size_of(im, q, a, mode='RGBA'):
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=q, alpha_quality=a, method=6)
    return len(buf.getvalue()) / 1024

targets = [
    ('tree/animals.webp', [(82, 90), (80, 80), (78, 70), (78, 60), (76, 50), (74, 40)]),
    ('tree/shasha-frames/walk.webp', [(82, 90), (80, 80), (78, 70), (78, 60)]),
    ('tree/shasha-frames/dance.webp', [(82, 90), (80, 80), (78, 70), (78, 60)]),
    ('tree/shasha-frames/sing.webp', [(82, 90), (80, 80), (78, 70), (78, 60)]),
    ('tree/pet-skins/dog-suit.webp', [(82, 90), (78, 70)]),
]

for path, combos in targets:
    if not os.path.exists(path):
        continue
    orig = os.path.getsize(path) / 1024
    im = Image.open(path).convert('RGBA')
    print(f'\n{path}  {im.width}x{im.height}  原 {orig:.1f} KB')
    for q, a in combos:
        print(f'   q{q}/a{a}: {size_of(im, q, a):.1f} KB')