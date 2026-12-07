import glob, os, colorsys
from PIL import Image
from collections import Counter
for p in sorted(glob.glob(r"C:\Users\tukha\gymbook\docs\research\raw\shots\*.jpg")):
    im = Image.open(p).convert("RGB")
    w,h = im.size
    small = im.resize((120, int(120*h/w)))
    px = list(small.getdata())
    n=len(px)
    lum = sum((0.2126*r+0.7152*g+0.0722*b) for r,g,b in px)/n
    dark = sum(1 for r,g,b in px if (0.2126*r+0.7152*g+0.0722*b)<40)/n
    q = Counter(((r//24)*24,(g//24)*24,(b//24)*24) for r,g,b in px)
    top = ", ".join(f"#{r:02x}{g:02x}{b:02x}({c*100//n}%)" for (r,g,b),c in q.most_common(4))
    # saturated accent pixels
    sat = [(r,g,b) for r,g,b in px if max(r,g,b)-min(r,g,b) > 70 and max(r,g,b)>90]
    acc=""
    if sat:
        aq=Counter(((r//32)*32,(g//32)*32,(b//32)*32) for r,g,b in sat)
        acc=", ".join(f"#{r:02x}{g:02x}{b:02x}({c*100//len(sat)}%)" for (r,g,b),c in aq.most_common(3))
    print(f"{os.path.basename(p):16s} {w}x{h} lum={lum:5.1f} dark%={dark*100:4.1f} top={top} accents={acc}")