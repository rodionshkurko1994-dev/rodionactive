#!/usr/bin/env python3
"""Генератор етикетки банки Rodionactive Art #001 — Netflux.
Розгортка 2048x1000: x=512 — лицьова сторона, x=1536 — зворот, шов на x=0/2048."""
import random, sys

W, H = 2048, 1000
FX, BX = 512, 1536
random.seed(7)
RED, RED_D, RED_DD = "#ff2a36", "#a10d16", "#4a0408"
INK = "#0a0a0a"
out = []
a = out.append

a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
a('''<defs>
<radialGradient id="glowF" cx="512" cy="560" r="620" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="#ff3b3b" stop-opacity=".95"/><stop offset=".35" stop-color="#b00f18" stop-opacity=".75"/>
 <stop offset=".7" stop-color="#3a0306" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="glowB" cx="1536" cy="380" r="520" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="#7a0a12" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
 <circle cx="7" cy="7" r="2.6" fill="#000" fill-opacity=".55"/></pattern>
<pattern id="dotsR" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
 <circle cx="6" cy="6" r="2.2" fill="#ff4a52" fill-opacity=".35"/></pattern>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#050506"/><stop offset="1" stop-color="#14070a"/></linearGradient>
<linearGradient id="skin" x1="0" y1="0" x2="1" y2="1">
 <stop offset="0" stop-color="#f2b48a"/><stop offset="1" stop-color="#d98b5f"/></linearGradient>
<clipPath id="lbl"><rect width="2048" height="1000"/></clipPath>
</defs>''')
a(f'<g clip-path="url(#lbl)">')
a(f'<rect width="{W}" height="{H}" fill="url(#sky)"/>')
a(f'<rect width="{W}" height="{H}" fill="url(#glowF)"/>')
a(f'<rect width="{W}" height="{H}" fill="url(#glowB)"/>')

# Промені за назвою (комікс-сонце)
cx, cy = FX, 470
import math
for i in range(28):
    t0 = i * 2 * math.pi / 28
    t1 = t0 + math.pi / 28
    R = 900
    p = f"M{cx},{cy} L{cx+R*math.cos(t0):.1f},{cy+R*math.sin(t0):.1f} L{cx+R*math.cos(t1):.1f},{cy+R*math.sin(t1):.1f}Z"
    a(f'<path d="{p}" fill="#ff2a36" fill-opacity=".10"/>')
a(f'<rect width="{W}" height="{H}" fill="url(#dotsR)" opacity=".55"/>')

# Місто: два плани хмарочосів, безшовно по x
def skyline(base, hmin, hmax, wmin, wmax, fill, win_p, layer):
    x = -60
    while x < W + 60:
        w = random.randint(wmin, wmax)
        h = random.randint(hmin, hmax)
        for dx in (0, -W, W):
            bx = x + dx
            if bx > W or bx + w < 0:
                continue
            a(f'<rect x="{bx}" y="{base-h}" width="{w}" height="{h+200}" fill="{fill}" stroke="{INK}" stroke-width="4"/>')
            if random.random() < .25 and layer == 2:
                a(f'<rect x="{bx+w/2-3}" y="{base-h-40}" width="6" height="40" fill="{INK}"/>'
                  f'<circle cx="{bx+w/2}" cy="{base-h-42}" r="5" fill="{RED}"/>')
        rs = random.Random(x * 31 + layer)
        for wy in range(base - h + 18, base, 26):
            for wx in range(x + 10, x + w - 14, 20):
                if rs.random() < win_p:
                    col = rs.choice([RED, "#ffd6a0", "#ff8a8f", "#fff"])
                    for dx in (0, -W, W):
                        if -20 < wx + dx < W + 20:
                            a(f'<rect x="{wx+dx}" y="{wy}" width="9" height="12" fill="{col}" opacity="{rs.choice([.55,.8,1])}"/>')
        x += w + random.randint(0, 8)

skyline(860, 160, 360, 60, 130, "#1a0a0d", .22, 1)
skyline(900, 60, 210, 70, 150, "#0b0607", .30, 2)
a(f'<rect y="880" width="{W}" height="120" fill="{INK}"/>')
a(f'<rect width="{W}" height="{H}" fill="url(#dots)" opacity=".35"/>')

# ---------- ЛИЦЬОВА СТОРОНА ----------
# Плашка «Ви ще тут?» біля кришки
px, py = FX - 170, 36
a(f'''<g transform="translate({px},{py})">
<rect width="340" height="92" rx="14" fill="#141414" stroke="{INK}" stroke-width="6"/>
<rect x="4" y="4" width="332" height="84" rx="11" fill="none" stroke="#3a3a3a" stroke-width="2"/>
<text x="170" y="38" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="27" fill="#fff">ВИ ЩЕ ТУТ?</text>
<rect x="38" y="52" width="122" height="28" rx="6" fill="#fff"/>
<text x="99" y="73" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="15" fill="{INK}">ТАК, ЗВІСНО</text>
<rect x="178" y="52" width="122" height="28" rx="6" fill="none" stroke="#777" stroke-width="2"/>
<text x="239" y="73" text-anchor="middle" font-family="Montserrat" font-weight="700" font-size="17" fill="#bbb">ЩЕ СЕРІЮ</text>
</g>''')

# Стрічка-підзаголовок
a(f'''<g transform="translate({FX},212) rotate(-4)">
<rect x="-235" y="-30" width="470" height="56" fill="{INK}" transform="translate(7,7)"/>
<rect x="-235" y="-30" width="470" height="56" fill="{RED}" stroke="{INK}" stroke-width="6"/>
<text y="12" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="30" letter-spacing="2" fill="#fff">ЕНЕРГЕТИК «ЩЕ ОДНА»</text>
</g>''')

# Назва NETFLUX: чорний контур, червона 3D-екструзія, білий фейс
title = "NETFLUX"
ty = 445
tf = 'font-family="Anton" font-size="196" letter-spacing="4" text-anchor="middle"'
a(f'<g transform="translate({FX},{ty}) skewX(-9)">')
for d in range(22, 0, -2):
    a(f'<text x="{d*0.7:.1f}" y="{d}" {tf} fill="{RED_DD if d>12 else RED_D}" stroke="{INK}" stroke-width="16" stroke-linejoin="round">{title}</text>')
a(f'<text {tf} fill="{RED}" stroke="{INK}" stroke-width="18" stroke-linejoin="round">{title}</text>')
a(f'<text {tf} fill="#fff" stroke="#fff" stroke-width="2">{title}</text>')
# блік на літерах
a(f'<clipPath id="tclip"><text {tf}>{title}</text></clipPath>')
a(f'<rect x="-400" y="-60" width="800" height="70" fill="#ffd0d3" opacity=".35" clip-path="url(#tclip)"/>')
a('</g>')

a(f'''<text x="{FX}" y="530" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="25" letter-spacing="9" fill="#fff" stroke="{INK}" stroke-width="6" paint-order="stroke">BINGE · ENERGY · DRINK</text>''')

# Плашка рідкості по центру лицьової сторони
a(f'''<g transform="translate({FX},650) rotate(-6)">
<rect x="-89" y="-26" width="190" height="64" fill="{INK}"/>
<rect x="-95" y="-32" width="190" height="64" fill="#ffcc33" stroke="{INK}" stroke-width="6"/>
<text y="12" text-anchor="middle" font-family="Anton" font-size="34" letter-spacing="3" fill="{INK}">LEGENDARY</text>
</g>''')
a(f'''<text x="{FX}" y="740" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="30" fill="#fff" stroke="{INK}" stroke-width="7" paint-order="stroke">330 мл</text>''')

# ---------- ЗВОРОТ ----------
a(f'<g transform="translate({BX},0)">')
a(f'''<rect x="-330" y="60" width="660" height="700" rx="22" fill="#0b0b0c" fill-opacity=".82" stroke="{INK}" stroke-width="8"/>
<rect x="-318" y="72" width="636" height="676" rx="16" fill="none" stroke="{RED}" stroke-width="3" opacity=".8"/>''')
a(f'<text y="140" text-anchor="middle" font-family="Anton" font-size="54" letter-spacing="2" fill="#fff">ПРОГРЕС ПЕРЕГЛЯДУ</text>')
# прогрес-бар
a(f'''<rect x="-270" y="180" width="540" height="22" rx="11" fill="#3a3a3e"/>
<rect x="-270" y="180" width="300" height="22" rx="11" fill="{RED}"/>
<circle cx="30" cy="191" r="22" fill="{RED}" stroke="#fff" stroke-width="6"/>
<text x="-270" y="246" font-family="Montserrat" font-weight="700" font-size="24" fill="#bbb">S01 · E07</text>
<text x="270" y="246" text-anchor="end" font-family="Montserrat" font-weight="700" font-size="24" fill="#bbb">03:14 ночі</text>''')
# 0% сну
a(f'''<g transform="translate(0,350)">
<circle r="78" fill="{RED}" stroke="{INK}" stroke-width="8"/>
<circle r="64" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 8"/>
<text y="10" text-anchor="middle" font-family="Anton" font-size="60" fill="#fff">0%</text>
<text y="44" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="20" fill="#fff">СНУ</text>
</g>''')
ing = ["Газована вода «тільки подивлюсь»",
       "Екстракт «Пропустити інтро»",
       "Попкорновий ароматизатор",
       "Автоплей: 5… 4… 3…"]
a(f'<text x="-270" y="490" font-family="Montserrat" font-weight="900" font-size="26" fill="{RED}" letter-spacing="3">СКЛАД</text>')
for i, s in enumerate(ing):
    a(f'<text x="-270" y="{532+i*38}" font-family="Montserrat" font-weight="600" font-size="25" fill="#eee">— {s}</text>')
a(f'''<text x="0" y="720" text-anchor="middle" font-family="Montserrat" font-weight="700" font-size="21" fill="#999">Діє 1 сезон. Скасовує плани на вечір.</text>''')
a('</g>')

# ---------- БОКОВІ ШВИ: великий номер ----------
for sx in (1024, 0, 2048):
    a(f'''<g transform="translate({sx},470) rotate(-90)">
<text text-anchor="middle" y="40" font-family="Anton" font-size="120" fill="none" stroke="{RED}" stroke-width="4" opacity=".9">#001</text>
</g>''')

# ---------- НИЖНЯ СТРІЧКА КОЛЕКЦІЇ ----------
a(f'<rect y="902" width="{W}" height="98" fill="{INK}"/>')
a(f'<rect y="902" width="{W}" height="8" fill="{RED}"/>')
seg = "RODIONACTIVE ART  ·  #001  ·  NETFLUX  ·  "
a(f'<text x="0" y="972" font-family="Anton" font-size="44" letter-spacing="6" fill="#fff" textLength="{W}" lengthAdjust="spacing">{seg*2}</text>')
a('</g></svg>')

open(sys.argv[1], "w").write("\n".join(out))
