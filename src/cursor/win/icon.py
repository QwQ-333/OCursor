# 从 atlas.png 里裁他的头，画成各种大小的图标：python3 icon.py，出在 winres/。都是整数倍放大，一格还是一格。
# 然后 go run github.com/tc-hib/go-winres@latest make --arch amd64，把图标、版本、清单拼成 rsrc_windows_amd64.syso，go build 会自己带上。
import json; from PIL import Image
book, art = json.load(open('atlas.json')), Image.open('atlas.png').convert('RGBA'); at = book['moves']['look']['at'] + 3 * 8      # 正脸站着
x, y, w, h, ox, oy = book['rects'][at * 6:at * 6 + 6]; big = Image.new('RGBA', (64, 64)); big.paste(art.crop((x, y, x + w, y + h)), (32 + ox, 60 + oy))
box = big.getbbox(); top = box[1]; print('人占', box)
for n, cells, up in ((16, 16, 5), (20, 20, 3), (24, 24, 0), (32, 16, 5), (40, 20, 3), (48, 24, 0), (64, 32, 0), (128, 32, 0), (256, 32, 0)):
    cx = 32 - cells // 2 - (1 if cells < 32 else 0); c = big.crop((cx, top + up, cx + cells, top + up + cells)); c.resize((n, n), Image.NEAREST).save(f'winres/icon{n}.png')
