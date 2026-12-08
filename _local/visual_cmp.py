from PIL import Image
import io, os

os.makedirs('_local/cmp', exist_ok=True)

# 生成 animals.webp 在几种参数下的切片对比图：取狗狗那一格（0,0 到 250x200）
im = Image.open('tree/animals.webp').convert('RGBA')
cell = im.crop((0, 0, 250, 200)).resize((250 * 2, 200 * 2), Image.LANCZOS)  # 放大 2x 便于看清

def save_variant(img, q, a, name):
    buf = io.BytesIO()
    img.save(buf, 'WEBP', quality=q, alpha_quality=a, method=6)
    n = len(buf.getvalue())
    out = Image.open(io.BytesIO(buf.getvalue())).convert('RGBA')
    out.save(f'_local/cmp/{name}.png')
    return n / 1024

# 先按原尺寸编码再放大到同尺寸对比（公平比较）
cell_small = im.crop((0, 0, 250, 200))
rows = []
for q, a in [(82, 90), (78, 70), (76, 50)]:
    kb = save_variant(cell_small, q, a, f'a_{q}_{a}')
    rows.append((f'{q}/{a}', kb))
    print(f'q{q}/a{a}: {kb:.1f} KB')

# 拼一张横向对比图：原图 | q82 | q78 | q76
orig = cell_small.resize((500, 400), Image.LANCZOS)
cols = [Image.open('_local/cmp/a_82_90.png').resize((500, 400), Image.LANCZOS),
        Image.open('_local/cmp/a_78_70.png').resize((500, 400), Image.LANCZOS),
        Image.open('_local/cmp/a_76_50.png').resize((500, 400), Image.LANCZOS)]
sheet = Image.new('RGBA', (500 * 4, 400), (255, 255, 255, 255))
for i, c in enumerate([orig] + cols):
    sheet.paste(c, (i * 500, 0), c)
sheet.convert('RGB').save('_local/cmp/animals_compare.jpg', quality=95)
print('对比图: _local/cmp/animals_compare.jpg  顺序 = 原图 | q82/a90 | q78/a70 | q76/a50')