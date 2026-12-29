// Сторіз 1080×1920 для кожної нової статті блогу: бот надсилає картинку власнику в особистий чат у Telegram,
// щоб її лишилося опублікувати в Instagram із стікером-посиланням.
//
// Дані сторіз беруться з data/stories/<slug>.json (їх кладе в той самий коміт автопублікація статей).
// Немає файлу — збирається спрощена сторіз із заголовка й анонсу статті.
// Формат data/stories/<slug>.json:
//   { "tag": "#AI · бізнес",                       // теги над заголовком
//     "headline": "43 тисячі ШІ-агентів в Anthropic",
//     "accent": "ШІ-агентів",                      // частина заголовка, яку виділено кольором (необовʼязково)
//     "summary": "1–2 речення, про що стаття",
//     "big": { "value": "8×", "caption": "більше агентів, ніж людей" },       // необовʼязково
//     "cards": [ { "value": "90%+", "label": "..." }, { "value": "200×", "label": "..." } ],  // 0–2
//     "callout": { "title": "Є застереження", "text": "..." } }               // необовʼязково
//
// Запуск: node tools/article-story.mjs [--dry] [--out dir] [--slug slug]
// Змінні: TELEGRAM_BOT_TOKEN; TELEGRAM_CHAT — id особистого чату (як у дайджесті; якщо не задано, бот бере
//   останній особистий чат, з якого йому писали); BEFORE — попередній коміт (які статті нові); SLUG — одна стаття.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { DEFS, objectSvg, pickObject } from "./cover-objects.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const SITE = "https://rodionactive.com";
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clip = (s, n) => { s = String(s ?? "").trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; };

// ---------- дані ----------
const live = list => list.filter(p => p && p.slug && !p.draft);
function readPosts() {
  const d = JSON.parse(readFileSync(join(root, "data/posts.json"), "utf8"));
  return live(Array.isArray(d) ? d : d.posts || []);
}

function storyData(post) {
  const f = join(root, "data/stories", `${post.slug}.json`);
  let s = null;
  if (existsSync(f)) { try { s = JSON.parse(readFileSync(f, "utf8")); } catch (e) { console.warn(`⚠ ${f}: ${e.message}`); } }
  else console.warn(`⚠ Немає ${f} — спрощена сторіз із заголовка й анонсу.`);
  const tags = (post.tags || []).map(t => "#" + t).join(" · ");
  const o = s || {};
  const cards = (Array.isArray(o.cards) ? o.cards : []).filter(c => c && c.value && c.label).slice(0, 2)
    .map(c => ({ value: clip(c.value, 10), label: clip(c.label, 70) }));
  return {
    slug: post.slug,
    simple: !s,
    tag: clip(o.tag || tags, 40),
    headline: clip(o.headline || post.title, 90),
    accent: o.accent || "",
    summary: clip(o.summary || post.excerpt || post.description, 230),
    big: o.big && o.big.value ? { value: clip(o.big.value, 8), caption: clip(o.big.caption, 60) } : null,
    cards,
    callout: o.callout && o.callout.text ? { title: clip(o.callout.title || "", 40), text: clip(o.callout.text, 150) } : null,
    object: post.coverObject || pickObject({ title: post.title, lead: post.excerpt || "", text: post.body || "", tags: post.tags || [] }),
  };
}

// ---------- картинка ----------
const ACCENT = "#C8F25A";
export function storyHTML(d) {
  let head = esc(d.headline);
  if (d.accent && d.headline.includes(d.accent)) head = esc(d.headline).replace(esc(d.accent), `<span style="color:${ACCENT}">${esc(d.accent)}</span>`);
  const bigSize = d.big ? Math.min(190, Math.floor(560 / (0.92 * [...d.big.value].length))) : 0;
  const cardSize = v => Math.min(62, Math.floor(360 / (0.92 * [...v].length)));
  const icon = `<div class="ic"><svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg"><defs>${DEFS}</defs>${objectSvg(d.object)}</svg></div>`;
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700;800&family=Manrope:wght@500;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;background:#14162B;color:#F3F1EA;font-family:Manrope,sans-serif}
main{width:1080px;height:1920px;padding:250px 88px 300px 88px;display:flex;flex-direction:column;gap:30px}
.top{display:flex;align-items:center;gap:20px}
.pill{background:${ACCENT};color:#14162B;font:700 28px Unbounded,sans-serif;padding:14px 26px;border-radius:999px;letter-spacing:.02em}
.tag{font-size:30px;font-weight:700;color:#A9ABC9}
h1{font:800 70px/1.04 Unbounded,sans-serif;letter-spacing:-.03em}
.sum{font-size:30px;font-weight:500;line-height:1.35;color:#C9CBE3;margin-top:-6px}
.bigrow{display:flex;align-items:center;gap:28px}
.big{font:800 ${bigSize}px/.95 Unbounded,sans-serif;letter-spacing:-.05em;color:${ACCENT}}
.cap{font-size:36px;font-weight:700;line-height:1.25;flex:1 1 0;min-width:0}
.big{white-space:nowrap}
.ic{flex:none;width:96px;height:96px;border-radius:26px;background:radial-gradient(circle at 50% 45%,rgba(200,242,90,.22),rgba(200,242,90,0) 70%),#1E2140;border:3px solid #383E65;display:grid;place-items:center;margin-left:auto}
.ic svg{width:72px;height:72px}
.grid{display:grid;grid-template-columns:repeat(${Math.max(d.cards.length, 1)},minmax(0,1fr));gap:24px}
.card{border:3px solid #383E65;border-radius:32px;padding:28px 32px;display:flex;flex-direction:column;gap:10px}
.card b{font:700 62px Unbounded,sans-serif;letter-spacing:-.03em}.card:first-child b{color:${ACCENT}}
.card span{font-size:30px;font-weight:500;line-height:1.3;color:#C9CBE3}
.call{border:3px solid ${ACCENT};border-radius:32px;padding:26px 34px;display:flex;flex-direction:column;gap:10px}
.call b{font:700 34px/1.15 Unbounded,sans-serif}.call span{font-size:30px;font-weight:500;line-height:1.3;color:#C9CBE3}
</style></head><body><main>
<div class="top"><div class="pill">НОВА СТАТТЯ</div><div class="tag">${esc(d.tag)}</div>${icon}</div>
<h1>${head}</h1>
${d.summary ? `<p class="sum">${esc(d.summary)}</p>` : ""}
${d.big ? `<div class="bigrow"><div class="big">${esc(d.big.value)}</div><div class="cap">${esc(d.big.caption)}</div></div>` : ""}
${d.cards.length ? `<div class="grid">${d.cards.map(c => `<div class="card"><b style="font-size:${cardSize(c.value)}px;white-space:nowrap">${esc(c.value)}</b><span>${esc(c.label)}</span></div>`).join("")}</div>` : ""}
${d.callout ? `<div class="call">${d.callout.title ? `<b>${esc(d.callout.title)}</b>` : ""}<span>${esc(d.callout.text)}</span></div>` : ""}
</main></body></html>`;
}

async function render(html) {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await page.setContent(html, { waitUntil: "networkidle", timeout: 60000 }).catch(() => page.setContent(html, { waitUntil: "load" }));
    await page.evaluate(() => document.fonts.ready);
    // якщо контент вищий за безпечну зону (1370 px між верхом і низом інтерфейсу Instagram) — стискаємо до неї
    const fit = await page.evaluate(() => {
      const m = document.querySelector("main"), box = 1370;
      const kids = [...m.children]; const top = kids[0].getBoundingClientRect().top, bot = kids[kids.length - 1].getBoundingClientRect().bottom;
      const h = bot - top; if (h > box) { m.style.zoom = String(box / h); }
      return { h: Math.round(h), zoom: h > box ? +(box / h).toFixed(3) : 1 };
    });
    const over = await page.evaluate(() => [...document.querySelectorAll("main *")].filter(e => e.getBoundingClientRect().right > 1080 - 88 + 2).map(e => e.className || e.tagName).slice(0, 5));
    if (over.length) console.warn("⚠ Елементи виходять за правий край:", over.join(", "));
    console.log(`Висота контенту ${fit.h}px, масштаб ${fit.zoom}`);
    return await page.screenshot({ type: "png" });
  } finally { await browser.close(); }
}

// ---------- Telegram ----------
async function tg(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, { method: "POST", body, signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram ${method}: ${j.description || r.status}`);
  return j.result;
}
let fallbackChat = false;
async function chatId() {
  if (process.env.TELEGRAM_CHAT) return process.env.TELEGRAM_CHAT;
  const ups = await tg("getUpdates", new URLSearchParams({ allowed_updates: JSON.stringify(["message"]) }));
  const chats = ups.map(u => u.message && u.message.chat).filter(c => c && c.type === "private");
  const c = chats[chats.length - 1];
  if (!c) throw new Error("не знайдено особистого чату: задайте змінну TELEGRAM_CHAT або напишіть боту будь-що (/start) і запустіть ще раз");
  fallbackChat = true; // id не логуємо (журнал може бути публічним) — він піде в підписі до сторіз
  return String(c.id);
}

// ---------- запуск ----------
const arg = n => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const dry = process.argv.includes("--dry");
const outDir = arg("--out");
const posts = readPosts();
const onlySlug = (arg("--slug") || process.env.SLUG || "").trim();
let fresh;
if (onlySlug) {
  fresh = posts.filter(p => p.slug === onlySlug);
  if (!fresh.length) { console.error("Статтю не знайдено: " + onlySlug); process.exit(1); }
} else {
  const before = process.env.BEFORE || "";
  let known = new Set();
  try {
    if (!/^[0-9a-f]{40}$/.test(before) || /^0+$/.test(before)) throw new Error("немає попереднього коміту");
    known = new Set(live(JSON.parse(execFileSync("git", ["show", `${before}:data/posts.json`], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }))).map(p => p.slug));
  } catch (e) { console.log("Не вдалося прочитати попередню версію статей (" + e.message.split("\n")[0] + ") — нічого не роблю."); process.exit(0); }
  fresh = posts.filter(p => !known.has(p.slug)).reverse().slice(-3);
}
if (!fresh.length) { console.log("Нових статей немає."); process.exit(0); }
if (!dry && !process.env.TELEGRAM_BOT_TOKEN) { console.error("Немає секрету TELEGRAM_BOT_TOKEN"); process.exit(1); }

const chat = dry ? null : await chatId();
let failed = 0;
for (const post of fresh) {
  try {
    const d = storyData(post);
    const png = await render(storyHTML(d));
    if (outDir) { mkdirSync(outDir, { recursive: true }); writeFileSync(join(outDir, `${post.slug.slice(0, 60)}.png`), png); }
    if (dry) { console.log("Готово (dry): " + post.title); continue; }
    const link = `${SITE}/blog/${post.slug}/?utm_source=ig&utm_medium=story`;
    const caption = [`📱 <b>Сторіз до статті</b>`, esc(post.title), "", `Посилання для стікера: ${esc(link)}`, d.simple ? "\n⚠ Спрощена версія: для цієї статті немає окремих даних сторіз." : "", fallbackChat ? `\nℹ️ Щоб сторіз надходили завжди, додайте змінну TELEGRAM_CHAT = ${chat} (GitHub → Settings → Secrets and variables → Actions → Variables).` : ""].join("\n").slice(0, 1020);
    const fd = new FormData();
    fd.append("chat_id", chat);
    fd.append("photo", new Blob([png], { type: "image/png" }), `${post.slug.slice(0, 50)}.png`);
    fd.append("caption", caption); fd.append("parse_mode", "HTML");
    await tg("sendPhoto", fd);
    const fd2 = new FormData();
    fd2.append("chat_id", chat);
    fd2.append("document", new Blob([png], { type: "image/png" }), `${post.slug.slice(0, 50)}.png`);
    fd2.append("caption", "Файл без стиснення — для сторіз");
    await tg("sendDocument", fd2);
    console.log("Сторіз надіслано: " + post.title);
  } catch (e) { console.error(`Помилка для «${post.title}»: ${e.message}`); failed++; }
}
process.exit(failed ? 1 : 0);
