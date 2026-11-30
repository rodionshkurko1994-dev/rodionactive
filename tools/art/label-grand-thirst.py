#!/usr/bin/env python3
"""Генератор етикетки банки Rodionactive Art #003 — Grand Thirst Auto VI.
Розгортка 2048x1000: x=512 — лицьова сторона, x=1536 — зворот, шов на x=0/2048.
Запуск: python3 tools/art/label-grand-thirst.py label.svg && rsvg-convert label.svg -o label.png
Потрібні шрифти Anton і Montserrat."""
import random, sys

W, H = 2048, 1000
FX, BX = 512, 1536
random.seed(23)
PINK, PINK_D, PINK_DD = "#ff3d9a", "#a0145c", "#3f0525"
TEAL = "#19e3d0"
ORANGE = "#ffb04d"
INK = "#0a0a0a"
out = []
a = out.append

a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
a(f'''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#0c0826"/><stop offset=".45" stop-color="#2a0f4a"/>
 <stop offset=".68" stop-color="#8a1f6e"/><stop offset=".78" stop-color="#ff5c8a"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#18325e"/><stop offset="1" stop-color="#050a1c"/></linearGradient>
<radialGradient id="glow" cx="{FX}" cy="430" r="620" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="{PINK}" stop-opacity=".45"/><stop offset="1" stop-color="{PINK}" stop-opacity="0"/></radialGradient>
<pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
 <circle cx="7" cy="7" r="2.4" fill="#000" fill-opacity=".5"/></pattern>
<filter id="neon" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" result="b"/>
 <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>''')
a(f'<rect width="{W}" height="{H}" fill="url(#sky)"/>')
a(f'<rect width="{W}" height="{H}" fill="url(#glow)"/>')

# зорі
rs = random.Random(5)
for _ in range(120):
    x, y = rs.randint(0, W), rs.randint(0, 420)
    a(f'<circle cx="{x}" cy="{y}" r="{rs.choice([1.2,1.8,2.4])}" fill="#fff" opacity="{rs.choice([.4,.7,1])}"/>')
# місяць
a(f'<circle cx="{FX-360}" cy="120" r="46" fill="#ffe9f3" opacity=".95"/><circle cx="{FX-340}" cy="108" r="40" fill="#2a0f4a" opacity=".9"/>')

# готелі ар-деко з неоновими контурами вздовж пляжу, безшовно
BASE = 700
def hotel(x, w, h, neon):
    for dx in (0, -W, W):
        bx = x + dx
        if bx > W + 10 or bx + w < -10:
            continue
        step = min(40, w // 5)
        d = (f"M{bx},{BASE} L{bx},{BASE-h} L{bx+step},{BASE-h} L{bx+step},{BASE-h-30} L{bx+w-step},{BASE-h-30} "
             f"L{bx+w-step},{BASE-h} L{bx+w},{BASE-h} L{bx+w},{BASE} Z")
        a(f'<path d="{d}" fill="#140a2c" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>')
        a(f'<path d="M{bx+8},{BASE-h+8} L{bx+step+8},{BASE-h+8} L{bx+step+8},{BASE-h-22} L{bx+w-step-8},{BASE-h-22} L{bx+w-step-8},{BASE-h+8} L{bx+w-8},{BASE-h+8}" fill="none" stroke="{neon}" stroke-width="4" filter="url(#neon)"/>')
        r2 = random.Random(x)
        for wy in range(BASE - h + 30, BASE - 14, 30):
            for wx in range(bx + 14, bx + w - 20, 24):
                if r2.random() < .38:
                    a(f'<rect x="{wx}" y="{wy}" width="11" height="14" fill="{r2.choice([ORANGE, "#ffd9ec", TEAL, "#fff"])}" opacity="{r2.choice([.5,.8,1])}"/>')
x = -40
i = 0
while x < W:
    w = random.randint(110, 190)
    h = random.randint(120, 260)
    hotel(x, w, h, PINK if i % 2 else TEAL)
    x += w + random.randint(14, 60)
    i += 1

# море з відблисками
a(f'<rect y="{BASE}" width="{W}" height="{H-BASE}" fill="url(#sea)"/>')
a(f'<rect y="{BASE}" width="{W}" height="5" fill="{INK}"/>')
r3 = random.Random(9)
for _ in range(90):
    y = r3.randint(BASE + 14, 890)
    x = r3.randint(0, W)
    ln = r3.randint(20, 90)
    a(f'<rect x="{x}" y="{y}" width="{ln}" height="4" rx="2" fill="{r3.choice([PINK, TEAL, ORANGE])}" opacity="{r3.choice([.35,.6,.85])}"/>')
a(f'<rect width="{W}" height="{H}" fill="url(#dots)" opacity=".22"/>')

# ---------- ЛИЦЬОВА СТОРОНА ----------
a(f'''<g transform="translate({FX-185},34)">
<rect width="370" height="96" rx="14" fill="#141414" stroke="{INK}" stroke-width="6"/>
<rect x="4" y="4" width="362" height="88" rx="11" fill="none" stroke="#3a3a3a" stroke-width="2"/>
<text x="185" y="38" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="25" fill="#fff">ЧЕКАЛИ 13 РОКІВ</text>
<rect x="34" y="54" width="302" height="14" rx="7" fill="{TEAL}"/>
<text x="185" y="88" text-anchor="middle" font-family="Montserrat" font-weight="700" font-size="14" fill="#bbb">завантажено 100% · можна пити</text>
</g>''')

a(f'''<g transform="translate({FX},178) rotate(-4)">
<rect x="-262" y="-30" width="524" height="56" fill="{INK}" transform="translate(7,7)"/>
<rect x="-262" y="-30" width="524" height="56" fill="{TEAL}" stroke="{INK}" stroke-width="6"/>
<text y="12" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="29" letter-spacing="2" fill="{INK}">ЕНЕРГЕТИК «ВЗЯВ ВІДГУЛ»</text>
</g>''')

def comic(text, y, size, face="#fff", ls=4):
    tf = f'font-family="Anton" font-size="{size}" letter-spacing="{ls}" text-anchor="middle"'
    a(f'<g transform="translate({FX},{y}) skewX(-9)">')
    depth = max(8, size // 10)
    for d in range(depth, 0, -2):
        a(f'<text x="{d*0.7:.1f}" y="{d}" {tf} fill="{PINK_DD if d>depth/2 else PINK_D}" stroke="{INK}" stroke-width="{size//12}" stroke-linejoin="round">{text}</text>')
    a(f'<text {tf} fill="{PINK}" stroke="{INK}" stroke-width="{size//11}" stroke-linejoin="round">{text}</text>')
    a(f'<text {tf} fill="{face}" stroke="{face}" stroke-width="2">{text}</text>')
    a('</g>')

comic("GRAND THIRST", 322, 104)
_FX = FX
FX = _FX - 95
comic("AUTO", 452, 108, ls=8)
FX = _FX
# велике VI поруч з AUTO
a(f'<g transform="translate({FX+150},462) rotate(-6)">')
tf = 'font-family="Anton" font-size="150" text-anchor="middle"'
for d in range(18, 0, -2):
    a(f'<text x="{d*0.7:.1f}" y="{d}" {tf} fill="{"#0b5f58" if d>9 else "#0f9c90"}" stroke="{INK}" stroke-width="14" stroke-linejoin="round">VI</text>')
a(f'<text {tf} fill="{TEAL}" stroke="{INK}" stroke-width="16" stroke-linejoin="round">VI</text>')
a(f'<text {tf} fill="{ORANGE}" stroke="{ORANGE}" stroke-width="2">VI</text>')
a('</g>')

# штамп «ПЕРЕНЕСЕНО»
a(f'''<g transform="translate({FX+322},96) rotate(12)" opacity=".95">
<rect x="-115" y="-30" width="230" height="60" rx="6" fill="#0a0a0a" fill-opacity=".35" stroke="#3ddc84" stroke-width="6"/>
<rect x="-107" y="-22" width="214" height="44" rx="3" fill="none" stroke="#3ddc84" stroke-width="2"/>
<text y="12" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="30" letter-spacing="4" fill="#3ddc84">ВИЙШЛО!</text>
</g>''')

a(f'''<text x="{FX}" y="530" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="24" letter-spacing="7" fill="#fff" stroke="{INK}" stroke-width="6" paint-order="stroke">NO SLEEP · NO PC · NO REGRETS</text>''')

a(f'''<g transform="translate({FX},610) rotate(-5)">
<rect x="-69" y="-26" width="140" height="64" fill="{INK}"/>
<rect x="-75" y="-32" width="140" height="64" fill="#b36bff" stroke="{INK}" stroke-width="6"/>
<text x="-5" y="12" text-anchor="middle" font-family="Anton" font-size="34" letter-spacing="4" fill="{INK}">EPIC</text>
</g>''')
a(f'''<text x="{FX}" y="694" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="30" fill="#fff" stroke="{INK}" stroke-width="7" paint-order="stroke">330 мл</text>''')

# ---------- ЗВОРОТ ----------
a(f'<g transform="translate({BX},0)">')
a(f'''<rect x="-330" y="60" width="660" height="700" rx="22" fill="#0b0b0c" fill-opacity=".86" stroke="{INK}" stroke-width="8"/>
<rect x="-318" y="72" width="636" height="676" rx="16" fill="none" stroke="{PINK}" stroke-width="3" opacity=".85"/>''')
a(f'<text y="140" text-anchor="middle" font-family="Anton" font-size="56" letter-spacing="3" fill="#fff">ЗАВАНТАЖЕНО</text>')
# смуга завантаження, що ніколи не доходить до кінця
a(f'''<rect x="-270" y="172" width="540" height="40" rx="8" fill="none" stroke="#fff" stroke-width="5"/>''')
for i in range(17):
    a(f'<rect x="{-262 + i*30}" y="180" width="20" height="24" rx="3" fill="{TEAL}"/>')
a(f'<text x="-270" y="252" font-family="Montserrat" font-weight="700" font-size="24" fill="#bbb">100% · після 13 років очікування</text>')
a(f'''<g transform="translate(0,370)">
<circle r="80" fill="{PINK}" stroke="{INK}" stroke-width="8"/>
<circle r="66" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 8"/>
<text y="-26" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="17" fill="#fff">ВІДГУЛ</text>
<text y="28" text-anchor="middle" font-family="Anton" font-size="58" fill="#fff">4</text>
<text y="52" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="18" fill="#fff">ДНІ</text>
</g>''')
ing = ["13 років очікування (нарешті розлито)",
       "Екстракт відгулу",
       "Тропічний неон і морський бриз",
       "Сік «ще одна місія»"]
a(f'<text x="-270" y="510" font-family="Montserrat" font-weight="900" font-size="26" fill="{TEAL}" letter-spacing="3">СКЛАД</text>')
for i, s in enumerate(ing):
    a(f'<text x="-270" y="{550+i*38}" font-family="Montserrat" font-weight="600" font-size="25" fill="#eee">— {s}</text>')
a(f'''<text x="0" y="725" text-anchor="middle" font-family="Montserrat" font-weight="700" font-size="21" fill="#999">Поки лише на консолях. Версія для ПК — колись.</text>''')
a('</g>')

for sx in (1024, 0, 2048):
    a(f'''<g transform="translate({sx},470) rotate(-90)">
<text text-anchor="middle" y="40" font-family="Anton" font-size="120" fill="none" stroke="{TEAL}" stroke-width="4" opacity=".9">#003</text>
</g>''')

a(f'<rect y="902" width="{W}" height="98" fill="{INK}"/>')
a(f'<rect y="902" width="{W}" height="8" fill="{PINK}"/>')
seg = "RODIONACTIVE ART  ·  #003  ·  GRAND THIRST AUTO VI"
for sx in (512, 1536):
    a(f'<text x="{sx}" y="972" text-anchor="middle" font-family="Anton" font-size="38" letter-spacing="4" fill="#fff">{seg}</text>')
for sx in (0, 1024, 2048):
    a(f'<text x="{sx}" y="972" text-anchor="middle" font-family="Anton" font-size="44" fill="{PINK}">·</text>')
a('</svg>')

open(sys.argv[1], "w").write("\n".join(out))
