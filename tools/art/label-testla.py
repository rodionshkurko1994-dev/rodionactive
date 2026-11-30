#!/usr/bin/env python3
"""Генератор етикетки банки Rodionactive Art #002 — Testla.
Розгортка 2048x1000: x=512 — лицьова сторона, x=1536 — зворот, шов на x=0/2048.
Запуск: python3 tools/art/label-testla.py label.svg && rsvg-convert label.svg -o label.png
Потрібні шрифти Anton і Montserrat."""
import math, random, sys

W, H = 2048, 1000
FX, BX = 512, 1536
random.seed(11)
RED, RED_D, RED_DD = "#ff2b3a", "#9c0f1c", "#3d0309"
INK = "#0a0a0a"
SUN = (FX, 600)
out = []
a = out.append

a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
a(f'''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#140c2e"/><stop offset=".38" stop-color="#5a1f5e"/>
 <stop offset=".62" stop-color="#e2475f"/><stop offset=".74" stop-color="#ff9a5c"/><stop offset="1" stop-color="#ffd27a"/></linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#fff3a8"/><stop offset=".55" stop-color="#ffb347"/><stop offset="1" stop-color="#ff4e6a"/></linearGradient>
<radialGradient id="haze" cx="{SUN[0]}" cy="{SUN[1]}" r="700" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="#ffcf7a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
<linearGradient id="road" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#2a1630"/><stop offset="1" stop-color="#0c0710"/></linearGradient>
<linearGradient id="car" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#f4f4f6"/><stop offset=".55" stop-color="#b9bcc6"/><stop offset="1" stop-color="#6b6e7a"/></linearGradient>
<pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
 <circle cx="7" cy="7" r="2.4" fill="#000" fill-opacity=".5"/></pattern>
<clipPath id="sunclip"><circle cx="{SUN[0]}" cy="{SUN[1]}" r="250"/></clipPath>
</defs>''')
a(f'<rect width="{W}" height="{H}" fill="url(#sky)"/>')
a(f'<rect width="{W}" height="{H}" fill="url(#haze)"/>')

# сонце в смужку (вечір у дусі Vice City)
a(f'<g clip-path="url(#sunclip)"><rect x="{SUN[0]-260}" y="{SUN[1]-260}" width="520" height="520" fill="url(#sun)"/>')
for i in range(9):
    y = SUN[1] + 10 + i * 26
    a(f'<rect x="{SUN[0]-260}" y="{y}" width="520" height="{4 + i*1.6:.1f}" fill="#e2475f" opacity=".9"/>')
a('</g>')

# гори на горизонті
def ridge(base, amp, col, seed):
    rs = random.Random(seed)
    pts, x = [], 0
    while x <= W:
        pts.append((x, base - rs.randint(0, amp)))
        x += rs.randint(60, 140)
    pts[-1] = (W, pts[0][1])  # безшовно
    d = "M0,1000 " + " ".join(f"L{x},{y}" for x, y in pts) + f" L{W},1000Z"
    a(f'<path d="{d}" fill="{col}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
ridge(660, 70, "#7a2b62", 3)
ridge(690, 40, "#4a1a48", 5)

# дорога з розміткою
a(f'<rect y="700" width="{W}" height="300" fill="url(#road)"/>')
a(f'<rect y="700" width="{W}" height="6" fill="{INK}"/>')
a(f'<rect y="742" width="{W}" height="4" fill="#ffb347" opacity=".7"/>')
for x in range(0, W, 120):
    a(f'<rect x="{x}" y="800" width="70" height="8" rx="3" fill="#fff" opacity=".85"/>')

# пальми (силуети), безшовно
def palm(x, base, h, lean, s=1.0):
    top = (x + lean, base - h)
    a(f'<path d="M{x-9},{base} Q{x+lean*0.3},{base-h*0.5} {top[0]-5},{top[1]} L{top[0]+5},{top[1]} Q{x+lean*0.3+12},{base-h*0.5} {x+9},{base}Z" fill="{INK}"/>')
    for ang, ln in ((-160, 120), (-130, 135), (-95, 90), (-60, 135), (-25, 120), (10, 95), (-200, 95)):
        t = math.radians(ang)
        ex, ey = top[0] + math.cos(t) * ln * s, top[1] + math.sin(t) * ln * s + 40 * s
        mx, my = top[0] + math.cos(t) * ln * s * 0.5, top[1] + math.sin(t) * ln * s * 0.5 - 22 * s
        a(f'<path d="M{top[0]},{top[1]} Q{mx:.0f},{my:.0f} {ex:.0f},{ey:.0f} Q{mx:.0f},{my+18*s:.0f} {top[0]},{top[1]+8}Z" fill="{INK}"/>')
for px, ph, pl, sc in ((90, 430, 40, 1.05), (250, 330, -30, .85), (840, 360, 35, .9), (990, 450, -45, 1.1),
                       (1180, 300, 25, .8), (1900, 380, -35, .95), (2030, 300, 20, .8)):
    for dx in (0, -W, W):
        if -200 < px + dx < W + 200:
            palm(px + dx, 712, ph, pl, sc)

# спортивне електроавто (власний силует) на дорозі під назвою
cx, cy = FX + 40, 742
a(f'''<g transform="translate({cx},{cy})" stroke="{INK}" stroke-width="7" stroke-linejoin="round">
 <ellipse cx="0" cy="44" rx="250" ry="16" fill="#000" opacity=".45" stroke="none"/>
 <path d="M-235,30 C-238,0 -225,-14 -190,-20 L-120,-30 C-80,-70 -30,-86 30,-86 C90,-86 140,-64 175,-34 L222,-24 C240,-20 246,-4 244,22 L240,36 L-232,38 Z" fill="url(#car)"/>
 <path d="M-100,-32 C-66,-64 -26,-76 24,-76 C76,-76 120,-58 150,-34 Z" fill="#1d2236"/>
 <path d="M-40,-70 L-56,-34 M70,-72 L78,-34" stroke-width="5"/>
 <path d="M-210,-6 L120,-12" stroke="#fff" stroke-width="3" opacity=".8"/>
 <circle cx="-140" cy="34" r="34" fill="#16161a"/><circle cx="-140" cy="34" r="15" fill="#8d919b"/>
 <circle cx="150" cy="34" r="34" fill="#16161a"/><circle cx="150" cy="34" r="15" fill="#8d919b"/>
 <path d="M226,-14 L244,-10 L244,4 L226,2 Z" fill="#fff6c9"/>
 <path d="M-236,-4 L-222,-6 L-222,8 L-236,10 Z" fill="{RED}"/>
</g>''')
# швидкісні лінії за авто
for i, (y, ln) in enumerate(((700, 160), (724, 230), (752, 120))):
    a(f'<rect x="{cx-260-ln}" y="{y}" width="{ln}" height="6" rx="3" fill="#fff" opacity="{.75-i*.15:.2f}"/>')

a(f'<rect width="{W}" height="{H}" fill="url(#dots)" opacity=".22"/>')

# ---------- ЛИЦЬОВА СТОРОНА ----------
# плашка «оновлення» біля кришки
a(f'''<g transform="translate({FX-185},34)">
<rect width="370" height="96" rx="14" fill="#141414" stroke="{INK}" stroke-width="6"/>
<rect x="4" y="4" width="362" height="88" rx="11" fill="none" stroke="#3a3a3a" stroke-width="2"/>
<text x="185" y="38" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="25" fill="#fff">ОНОВЛЕННЯ v12.4</text>
<rect x="34" y="56" width="302" height="14" rx="7" fill="#3a3a3e"/>
<rect x="34" y="56" width="296" height="14" rx="7" fill="{RED}"/>
<text x="185" y="88" text-anchor="middle" font-family="Montserrat" font-weight="700" font-size="14" fill="#bbb">встановлюється… 99% (вже 3 дні)</text>
</g>''')

a(f'''<g transform="translate({FX},212) rotate(-4)">
<rect x="-262" y="-30" width="524" height="56" fill="{INK}" transform="translate(7,7)"/>
<rect x="-262" y="-30" width="524" height="56" fill="{RED}" stroke="{INK}" stroke-width="6"/>
<text y="12" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="29" letter-spacing="2" fill="#fff">ЕЛЕКТРОЛІТИК «АВТОПІЛОТ»</text>
</g>''')

title = "TESTLA"
tf = 'font-family="Anton" font-size="204" letter-spacing="6" text-anchor="middle"'
a(f'<g transform="translate({FX},445) skewX(-9)">')
for d in range(22, 0, -2):
    a(f'<text x="{d*0.7:.1f}" y="{d}" {tf} fill="{RED_DD if d>12 else RED_D}" stroke="{INK}" stroke-width="16" stroke-linejoin="round">{title}</text>')
a(f'<text {tf} fill="{RED}" stroke="{INK}" stroke-width="18" stroke-linejoin="round">{title}</text>')
a(f'<text {tf} fill="#fff" stroke="#fff" stroke-width="2">{title}</text>')
a('</g>')
# блискавка-розряд біля назви
a(f'''<path transform="translate({FX+292},250) rotate(14) scale(1.1)" d="M20,0 L-14,62 L8,62 L-10,120 L40,44 L16,44 L34,0 Z" fill="#ffe14d" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>''')

a(f'''<text x="{FX}" y="530" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="24" letter-spacing="7" fill="#fff" stroke="{INK}" stroke-width="6" paint-order="stroke">FULL SELF-DRINKING · BETA</text>''')

# рідкість і об'єм
a(f'''<g transform="translate({FX+318},600) rotate(-6)">
<rect x="-69" y="-26" width="140" height="64" fill="{INK}"/>
<rect x="-75" y="-32" width="140" height="64" fill="#3db7ff" stroke="{INK}" stroke-width="6"/>
<text x="-5" y="12" text-anchor="middle" font-family="Anton" font-size="34" letter-spacing="4" fill="{INK}">RARE</text>
</g>''')
a(f'''<text x="{FX+318}" y="688" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="30" fill="#fff" stroke="{INK}" stroke-width="7" paint-order="stroke">330 мл</text>''')

# ---------- ЗВОРОТ ----------
a(f'<g transform="translate({BX},0)">')
a(f'''<rect x="-330" y="60" width="660" height="700" rx="22" fill="#0b0b0c" fill-opacity=".86" stroke="{INK}" stroke-width="8"/>
<rect x="-318" y="72" width="636" height="676" rx="16" fill="none" stroke="{RED}" stroke-width="3" opacity=".8"/>''')
a(f'<text y="140" text-anchor="middle" font-family="Anton" font-size="56" letter-spacing="3" fill="#fff">РІВЕНЬ ЗАРЯДУ</text>')
# батарея
a(f'''<rect x="-250" y="172" width="470" height="78" rx="14" fill="none" stroke="#fff" stroke-width="7"/>
<rect x="224" y="194" width="22" height="34" rx="5" fill="#fff"/>''')
for i in range(8):
    a(f'<rect x="{-238 + i*56}" y="184" width="46" height="54" rx="6" fill="{"#3ddc84" if i < 6 else "#2b2b30"}"/>')
a(f'''<text x="-250" y="290" font-family="Montserrat" font-weight="700" font-size="24" fill="#bbb">80% · до 100% не заряджати</text>''')
# 0→100 за 2,1 с
a(f'''<g transform="translate(0,385)">
<circle r="80" fill="{RED}" stroke="{INK}" stroke-width="8"/>
<circle r="66" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 8"/>
<text y="-8" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="22" fill="#fff">0 → 100</text>
<text y="34" text-anchor="middle" font-family="Anton" font-size="46" fill="#fff">2,1 с</text>
</g>''')
ing = ["Електроліти (дуже багато електролітів)",
       "Full Self-Drinking (Beta)",
       "Смак, що оновлюється «по повітрю»",
       "Аромат «новий салон»"]
a(f'<text x="-270" y="520" font-family="Montserrat" font-weight="900" font-size="26" fill="{RED}" letter-spacing="3">СКЛАД</text>')
for i, s in enumerate(ing):
    a(f'<text x="-270" y="{560+i*38}" font-family="Montserrat" font-weight="600" font-size="25" fill="#eee">— {s}</text>')
a(f'''<text x="0" y="730" text-anchor="middle" font-family="Montserrat" font-weight="700" font-size="21" fill="#999">Тримайте руки на банці. Автопілот — у бета-версії.</text>''')
a('</g>')

for sx in (1024, 0, 2048):
    a(f'''<g transform="translate({sx},470) rotate(-90)">
<text text-anchor="middle" y="40" font-family="Anton" font-size="120" fill="none" stroke="#fff" stroke-width="4" opacity=".85">#002</text>
</g>''')

a(f'<rect y="902" width="{W}" height="98" fill="{INK}"/>')
a(f'<rect y="902" width="{W}" height="8" fill="{RED}"/>')
seg = "RODIONACTIVE ART  ·  #002  ·  TESTLA"
for sx in (512, 1536):
    a(f'<text x="{sx}" y="972" text-anchor="middle" font-family="Anton" font-size="44" letter-spacing="6" fill="#fff">{seg}</text>')
for sx in (0, 1024, 2048):
    a(f'<text x="{sx}" y="972" text-anchor="middle" font-family="Anton" font-size="44" fill="{RED}">·</text>')
a('</svg>')

open(sys.argv[1], "w").write("\n".join(out))
