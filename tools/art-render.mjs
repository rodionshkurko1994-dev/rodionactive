// Rodionactive Art: обкладинка банки (cover.webp, прозорий фон) і картинка для соцмереж (og.jpg 1200×630).
// Запуск: node tools/art-render.mjs [slug]   (потрібен playwright; свій Chrome — через CHROME_PATH)
// Банку малює той самий код, що й на сайті (assets/js/art-can.js), тож картинки збігаються з 3D.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { ART, pad, files, rarityColor } = require(join(root, "assets/js/art.js"));
const { chromium } = require("playwright");
const only = process.argv[2];

const TYPES = { ".js": "text/javascript", ".jpg": "image/jpeg", ".png": "image/png", ".html": "text/html", ".woff2": "font/woff2" };
const STAGE = `<!doctype html><html><head><style>html,body{margin:0;background:transparent}</style>
<script type="importmap">{"imports":{"three":"/assets/js/vendor/three/three.module.min.js"}}</script></head><body>
<script type="module">
import { renderCanImage } from '/assets/js/art-can.js';
window.draw = async (label, accent) => {
  const c = await renderCanImage(label, { width: 900, height: 1240, accent });
  document.body.innerHTML = ''; document.body.appendChild(c);
  return c.toDataURL('image/webp', 0.9);
};
window.ready = true;
</script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split("?")[0]);
  if (path === "/__stage.html") { res.writeHead(200, { "content-type": "text/html" }); return res.end(STAGE); }
  const f = join(root, path);
  if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" });
  res.end(readFileSync(f));
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;

const font = f => "data:font/woff2;base64," + readFileSync(join(root, "tools/fonts", f)).toString("base64");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ogHTML = (a, cover) => `<html><head><style>
@font-face{font-family:U;src:url(${font("unbounded-cyrillic-600-normal.woff2")});unicode-range:U+0400-04FF}
@font-face{font-family:U;src:url(${font("unbounded-latin-600-normal.woff2")})}
@font-face{font-family:O;src:url(${font("onest-cyrillic-500-normal.woff2")});unicode-range:U+0400-04FF}
@font-face{font-family:O;src:url(${font("onest-latin-500-normal.woff2")})}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;font-family:O,sans-serif;color:#fff;
 background:radial-gradient(48% 70% at 74% 55%,${a.accent}cc 0%,${a.dark} 58%,#070607 100%)}
body:before{content:"";position:absolute;inset:0;background:radial-gradient(circle,rgba(0,0,0,.45) 1.8px,transparent 2.2px) 0 0/14px 14px;opacity:.6}
.brand{position:absolute;left:70px;top:62px;font:600 26px U;letter-spacing:.18em}
.no{position:absolute;left:70px;top:150px;display:flex;gap:14px;align-items:center;font:500 24px O;letter-spacing:.1em}
.r{background:${rarityColor(a.rarity)};color:#000;border:3px solid #000;box-shadow:4px 4px 0 #000;padding:4px 14px;transform:rotate(-3deg);font:600 22px U;letter-spacing:.06em}
.t{position:absolute;left:66px;top:212px;width:620px;display:grid;gap:18px}
h1{font:600 ${a.name.length > 12 ? 72 : a.name.length > 8 ? 92 : 112}px/1.02 U;letter-spacing:-.02em;text-shadow:6px 6px 0 #000,10px 10px 0 ${a.accent}}
.k{padding-left:4px;font:500 30px/1.3 O}
.url{position:absolute;left:70px;bottom:58px;font:500 22px O;padding:12px 22px;border-radius:999px;background:rgba(255,255,255,.12)}
img{position:absolute;right:120px;top:22px;height:600px}
.sh{position:absolute;right:150px;bottom:6px;width:380px;height:40px;background:radial-gradient(closest-side,rgba(0,0,0,.8),transparent)}
</style></head><body>
<div class="brand">RODIONACTIVE ART</div>
<div class="no">#${pad(a.num)} <span class="r">${esc(a.rarity.toUpperCase())}</span></div>
<div class="t"><h1>${esc(a.name)}</h1><div class="k">${esc(a.kind)}</div></div>
<div class="url">rodionactive.com/art/${esc(a.slug)}</div>
<div class="sh"></div><img src="${cover}"></body></html>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 1240 } });
await page.goto(base + "/__stage.html");
await page.waitForFunction("window.ready");
const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });

for (const a of ART.filter(x => !only || x.slug === only)) {
  const f = files(a);
  const dataUrl = await page.evaluate(([l, c]) => window.draw(l, c), [f.label, a.accent]);
  writeFileSync(join(root, f.cover.slice(1)), Buffer.from(dataUrl.split(",")[1], "base64"));
  await og.setContent(ogHTML(a, dataUrl));
  await og.evaluate(() => document.fonts.ready);
  await og.screenshot({ path: join(root, f.og.slice(1)), type: "jpeg", quality: 88 });
  console.log(`✓ ${a.slug}: ${f.cover}, ${f.og}`);
}
await browser.close();
server.close();
