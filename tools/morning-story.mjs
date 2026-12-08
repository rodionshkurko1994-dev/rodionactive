// «Дайджест Rodionactive» — щоденна сторіз 1080×1920 для Instagram, яку бот надсилає в Telegram.
// Блоки: дата й день тижня; топ-3 запити Google в Україні за добу; свіжі статті блогу за вчора з іконками
// обкладинок; курс долара (НБУ + monobank) і Bitcoin; англійське слово дня.
//
// Запуск: node tools/morning-story.mjs [--dry] [--out story.png] [--date 2026-12-08]
//   --dry   — лише зібрати картинку, нічого не надсилати
// Змінні: TELEGRAM_BOT_TOKEN; TELEGRAM_MORNING_CHAT — куди надсилати (id особистого чату). Якщо не задано,
//   бот бере останній особистий чат, з якого йому писали (напишіть боту будь-що й запустіть workflow).
//   WAIT_UNTIL=07:00 — дочекатися цього часу за Києвом перед надсиланням.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { DEFS, objectSvg, pickObject } from "./cover-objects.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const TZ = "Europe/Kiev";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const kyivDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
const WEEKDAYS = ["неділя", "понеділок", "вівторок", "середа", "четвер", "пʼятниця", "субота"];
const get = async (url, type = "json", opts = {}) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { "user-agent": "Mozilla/5.0 (compatible; RodionactiveMorning/1.0; +https://rodionactive.com)" }, ...opts });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return type === "json" ? r.json() : r.text();
};
const safe = async (name, fn) => { try { return await fn(); } catch (e) { console.warn(`⚠ ${name}: ${e.message}`); return null; } };
const num = (v, d = 2) => Number(v).toLocaleString("uk-UA", { minimumFractionDigits: d, maximumFractionDigits: d });

// ---------- дані ----------
// Російськомовні запити відсіюємо: літери ы э ъ ё без українських і/ї/є/ґ + кілька суто російських слів
const isRussian = t => {
  const s = t.toLowerCase();
  if (/[іїєґ]/.test(s)) return false;
  if (/[ыэъё]/.test(s)) return true;
  return /(^|\s)(что|как|это|где|когда|сегодня|сейчас|почему|который|россия|российск\w*|москва|москв\w*|путин\w*|смотреть|онлайн бесплатно|погода в|купить)(\s|$)/.test(s);
};
const parseVol = txt => {
  const m = String(txt).match(/(\d+(?:[.,]\d+)?)\s*([KkМмMm]?)\+?\s*(?:searches|пошук|запит)/i) || String(txt).match(/(\d+(?:[.,]\d+)?)\s*([KkМмMm])\+/);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(",", "."));
  return n * (/[Kk]/.test(m[2]) ? 1e3 : /[MmМм]/.test(m[2]) ? 1e6 : 1);
};
const pickTop = items => {
  const seen = new Set();
  return items.filter(x => x.title && !isRussian(x.title) && !seen.has(x.title.toLowerCase()) && seen.add(x.title.toLowerCase()))
    .sort((a, b) => b.n - a.n).slice(0, 3);
};

// Основне джерело — сторінка Google Trends «Trending now» (за 24 години) з реальними діапазонами обсягу (20K+, 100K+)
async function trendsPage() {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1800 }, locale: "en-US" });
    await page.goto("https://trends.google.com/trending?geo=UA&hl=en-US&hours=24", { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForSelector("tbody tr", { timeout: 25000 }).catch(async () => {
      const info = await page.evaluate(() => ({ url: location.href, title: document.title, tr: document.querySelectorAll("tr").length, role: document.querySelectorAll('[role="row"]').length, text: document.body.innerText.replace(/\s+/g, " ").slice(0, 500) }));
      console.log("Trends: сторінка без tbody tr →", JSON.stringify(info));
      throw new Error("немає рядків таблиці");
    });
    const all = [];
    for (let pg = 0; pg < 8; pg++) {
      const rows = await page.$$eval("tbody tr", trs => trs.map(tr => ({ cells: [...tr.querySelectorAll("td")].map(td => td.innerText.trim()) })));
      for (const r of rows) {
        const text = r.cells.join(" | ");
        const title = (r.cells.find(c => c) || "").split("\n")[0].trim();
        if (title) all.push({ title, n: parseVol(text), raw: text.replace(/\s+/g, " ").slice(0, 90) });
      }
      const next = await page.$('button[aria-label*="next" i]:not([disabled])');
      if (!next) break;
      await next.click().catch(() => {});
      await page.waitForTimeout(700);
    }
    console.log(`Trends (сторінка): ${all.length} рядків; зразок: ` + all.slice(0, 6).map(x => `${x.title} [${x.n}]`).join(" | "));
    if (!all.length || !all.some(x => x.n > 0)) throw new Error("не вдалося прочитати обсяги зі сторінки");
    return all;
  } finally { await browser.close(); }
}

async function trendsRss() {
  let xml = await get("https://trends.google.com/trending/rss?geo=UA&hours=24", "text").catch(() => "");
  if (!/<item>/.test(xml)) xml = await get("https://trends.google.com/trending/rss?geo=UA", "text");
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => {
    const t = (m[1].match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "";
    const traffic = (m[1].match(/<ht:approx_traffic>([\s\S]*?)<\/ht:approx_traffic>/) || [])[1] || "";
    const n = parseFloat(traffic.replace(/[^\d.,]/g, "").replace(",", ".")) * (/[KК]|тис/i.test(traffic) ? 1e3 : /[MМ]|млн/i.test(traffic) ? 1e6 : 1);
    const title = t.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
    return { title, n: n || 0 };
  }).filter(x => x.title);
  if (!items.length) throw new Error("порожній RSS");
  return items;
}

async function trends() {
  let items;
  try { items = await trendsPage(); } catch (e) { console.warn("⚠ Trends-сторінка:", e.message, "→ запасний RSS"); items = await trendsRss(); }
  const top = pickTop(items);
  console.log("Топ-3 запитів:", top.map(x => `${x.title} [${x.n}]`).join(" | "));
  if (!top.length) throw new Error("немає україномовних запитів");
  return top;
}

async function usd(date) {
  const ymd = d => d.replace(/-/g, "");
  const [today, prev] = await Promise.all([date, addDays(date, -1)].map(d => get(`https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=USD&date=${ymd(d)}&json`)));
  const rate = today && today[0] && today[0].rate, before = prev && prev[0] && prev[0].rate;
  if (!rate) throw new Error("немає курсу НБУ");
  const mono = await safe("monobank", async () => {
    const list = await get("https://api.monobank.ua/bank/currency");
    const x = list.find(r => r.currencyCodeA === 840 && r.currencyCodeB === 980);
    return x && x.rateBuy ? { buy: x.rateBuy, sell: x.rateSell } : null;
  });
  return { rate, delta: before ? rate - before : null, mono };
}

async function btc() {
  const j = await get("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true");
  if (!j.bitcoin || !j.bitcoin.usd) throw new Error("немає ціни");
  return { usd: j.bitcoin.usd, change: j.bitcoin.usd_24h_change };
}

function articles(date) {
  const data = JSON.parse(readFileSync(join(root, "data/posts.json"), "utf8"));
  const posts = (Array.isArray(data) ? data : data.posts || []).filter(p => !p.draft && p.date === addDays(date, -1));
  return posts.slice(0, 4).map(p => ({
    title: p.title, slug: p.slug,
    object: p.coverObject || pickObject({ title: p.title, lead: p.excerpt || "", text: p.body || "", tags: p.tags || [] }),
  }));
}

function word(date) {
  const f = join(root, `data/english/days/${date}.json`);
  if (!existsSync(f)) return null;
  const d = JSON.parse(readFileSync(f, "utf8"));
  return d.words[2] || d.words[0]; // слово середнього рівня (B1)
}

export async function collect(date = kyivDate()) {
  const [tr, u, b] = await Promise.all([safe("Google Trends", trends), safe("курс долара", () => usd(date)), safe("Bitcoin", btc)]);
  return { date, trends: tr, usd: u, btc: b, articles: articles(date), word: word(date) };
}

// ---------- картинка ----------
const font = f => "data:font/woff2;base64," + readFileSync(join(root, "tools/fonts", f)).toString("base64");
const arrow = (v, digits, suffix = "") => v === null || v === undefined || Math.abs(v) < Math.pow(10, -digits) / 2 ? `<span class="ch">без змін</span>`
  : `<span class="ch ${v > 0 ? "up" : "down"}">${v > 0 ? "▲" : "▼"} ${num(Math.abs(v), digits)}${suffix}</span>`;

export function storyHTML(d) {
  const [y, m, dd] = d.date.split("-").map(Number);
  const wd = WEEKDAYS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()];
  const block = (title, inner) => `<section class="card"><h2>${title}</h2>${inner}</section>`;
  const parts = [];
  if (d.usd || d.btc) parts.push(`<section class="rates">
    ${d.usd ? `<div class="rate"><span class="lbl">Долар · НБУ</span><b>${num(d.usd.rate)} <i>₴</i></b>${arrow(d.usd.delta, 2)}${d.usd.mono ? `<span class="sub">monobank: ${num(d.usd.mono.buy)} / ${num(d.usd.mono.sell)}</span>` : ""}</div>` : ""}
    ${d.btc ? `<div class="rate"><span class="lbl">Bitcoin</span><b><i>$</i>${num(d.btc.usd, 0)}</b>${arrow(d.btc.change, 1, "%")}<span class="sub">за добу</span></div>` : ""}
  </section>`);
  if (d.trends && d.trends.length) parts.push(block("Топ-3 запити в Google за добу", `<ol class="trends">${d.trends.map((t, i) => `<li><span class="n">${i + 1}</span><span class="t">${esc(t.title)}</span></li>`).join("")}</ol>`));
  if (d.articles && d.articles.length) parts.push(block("Свіжі статті", `<ul class="arts">${d.articles.slice(0, 3).map(a => `<li><span class="ic"><svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg"><defs>${DEFS}</defs>${objectSvg(a.object)}</svg></span><span class="t">${esc(a.title)}</span></li>`).join("")}</ul>`));
  if (d.word) parts.push(`<section class="word"><span class="lbl">Слово дня · ${esc(d.word.level)}</span><div class="w"><b>${esc(d.word.word)}</b><span class="ipa">${esc(d.word.ipa)}</span></div><span class="uk">${esc(d.word.uk)}</span></section>`);

  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:U;font-weight:600;src:url(${font("unbounded-cyrillic-600-normal.woff2")}) format("woff2");unicode-range:U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
@font-face{font-family:U;font-weight:600;src:url(${font("unbounded-latin-600-normal.woff2")}) format("woff2")}
@font-face{font-family:O;font-weight:500;src:url(${font("onest-cyrillic-500-normal.woff2")}) format("woff2");unicode-range:U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
@font-face{font-family:O;font-weight:500;src:url(${font("onest-latin-500-normal.woff2")}) format("woff2")}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;background:#383e65;color:#fff;font:500 34px/1.35 O,sans-serif;position:relative}
.deco1{position:absolute;right:-240px;top:90px;width:640px;height:640px;border-radius:50%;border:2px dashed rgba(255,110,39,.45)}
.deco2{position:absolute;left:-180px;bottom:180px;width:460px;height:460px;border-radius:50%;background:rgba(255,255,255,.04)}
main{position:relative;padding:210px 80px 0;display:flex;flex-direction:column;gap:26px}
.top{display:flex;justify-content:space-between;align-items:center}
.brand{font:600 39px U,sans-serif}.brand i{font-style:normal;color:#ff6e27}
.tag{font:600 25px U,sans-serif;letter-spacing:3px;background:#ff6e27;border-radius:999px;padding:10px 22px}
.date{margin-top:8px}.date b{display:block;font:600 119px/1.02 U,sans-serif;letter-spacing:-2px}.date span{display:block;margin-top:10px;font-size:46px;color:#ffb48f}
.rates{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.rate{background:#fff;color:#1a1d33;border-radius:32px;padding:24px 28px;display:grid;gap:4px;align-content:start}
.rate .lbl,.word .lbl{font-size:26px;color:#6b6f8e;text-transform:uppercase;letter-spacing:2px}
.rate b{font:600 57px U,sans-serif;color:#383e65;white-space:nowrap}.rate b i{font-style:normal;color:#ff6e27}
.ch{font-size:28px;color:#6b6f8e}.ch.up{color:#1d8a4f}.ch.down{color:#d23a2b}.sub{font-size:25px;color:#6b6f8e}
.card{background:rgba(255,255,255,.08);border:2px solid rgba(255,255,255,.14);border-radius:32px;padding:24px 28px}
.card h2{font:600 27px U,sans-serif;letter-spacing:2px;text-transform:uppercase;color:#ffb48f;margin-bottom:14px}
.trends{list-style:none;display:grid;gap:12px}.trends li{display:flex;gap:16px;align-items:center}
.trends .n{flex:none;width:46px;height:46px;border-radius:50%;background:#ff6e27;display:grid;place-items:center;font:600 27px U,sans-serif}
.trends .t{flex:1;font-size:36px;line-height:1.2;overflow:hidden;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical}
.trends .tr{flex:none;font-size:25px;color:#c7cbe6}
.arts{list-style:none;display:grid;gap:14px}.arts li{display:flex;gap:18px;align-items:center}
.arts .ic{flex:none;width:84px;height:84px;border-radius:22px;background:radial-gradient(circle at 50% 45%,rgba(255,110,39,.45),rgba(255,110,39,0) 70%),#2c3154;display:grid;place-items:center}
.arts .ic svg{width:74px;height:74px}
.arts .t{font-size:32px;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.word{background:#fff;color:#1a1d33;border-radius:32px;padding:24px 28px;display:grid;gap:4px}
.word .w{display:flex;align-items:baseline;gap:18px;flex-wrap:wrap}.word b{font:600 59px U,sans-serif;color:#383e65}.word .ipa{font-size:30px;color:#6b6f8e}
.word .uk{font-size:36px;color:#e2581f}
.foot{text-align:center;font-size:30px;color:#c7cbe6;margin-top:4px}
</style></head><body><div class="deco1"></div><div class="deco2"></div><main>
<div class="top"><span class="brand">Rodionactive<i>.</i></span><span class="tag">ДАЙДЖЕСТ</span></div>
<div class="date"><b>${dd} ${MONTHS[m - 1]}</b><span>${wd}</span></div>
${parts.join("\n")}
<p class="foot">rodionactive.com</p>
</main></body></html>`;
}

async function render(html, out) {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // якщо блоки не вмістилися — зменшуємо, щоб низ не зайшов під панель Instagram
  await page.evaluate(() => { const m = document.querySelector("main"), max = 1700; const h = m.scrollHeight; if (h > max) m.style.zoom = String(max / h); });
  const png = await page.screenshot({ type: "png" });
  await browser.close();
  if (out) writeFileSync(out, png);
  return png;
}

// ---------- Telegram ----------
async function tg(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, { method: "POST", body, signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram ${method}: ${j.description || r.status}`);
  return j.result;
}
async function chatId() {
  if (process.env.TELEGRAM_MORNING_CHAT) return process.env.TELEGRAM_MORNING_CHAT;
  const ups = await tg("getUpdates", new URLSearchParams({ allowed_updates: JSON.stringify(["message"]) }));
  const chats = ups.map(u => u.message && u.message.chat).filter(c => c && c.type === "private");
  const c = chats[chats.length - 1];
  if (!c) {
    const me = await tg("getMe", new URLSearchParams()).catch(() => null);
    throw new Error(`не знайдено особистого чату: напишіть боту ${me ? "@" + me.username : ""} будь-яке повідомлення (протягом доби) і запустіть workflow ще раз`);
  }
  console.log(`Особистий чат: ${c.id} (${c.first_name || ""} ${c.username ? "@" + c.username : ""}) — збережіть як змінну TELEGRAM_MORNING_CHAT`);
  return String(c.id);
}
function caption(d) {
  const lines = [`☀️ <b>Дайджест Rodionactive</b> · ${Number(d.date.slice(8))} ${MONTHS[+d.date.slice(5, 7) - 1]}`];
  if (d.articles.length) lines.push("", "📰 Свіжі статті:", ...d.articles.map(a => `• <a href="https://rodionactive.com/blog/${a.slug}/">${esc(a.title)}</a>`));
  if (d.word) lines.push("", `🇬🇧 Слово дня: <b>${esc(d.word.word)}</b> — ${esc(d.word.uk)}`, `<a href="https://rodionactive.com/anhliiska-shchodnia/">Ще 4 слова і 5 висловів →</a>`);
  const miss = [!d.trends && "запити Google", !d.usd && "курс долара", !d.btc && "Bitcoin"].filter(Boolean);
  if (miss.length) lines.push("", `⚠ Не вдалося отримати: ${miss.join(", ")} — блок пропущено.`);
  return lines.join("\n").slice(0, 1020);
}

async function waitUntil(hhmm) {
  if (!hhmm) return;
  const [h, mi] = hhmm.split(":").map(Number);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const g = t => +parts.find(p => p.type === t).value;
  const ms = ((h * 60 + mi) * 60 - (g("hour") * 3600 + g("minute") * 60 + g("second"))) * 1000;
  if (ms > 0 && ms < 3 * 3600 * 1000) { console.log(`Чекаю до ${hhmm} за Києвом (${Math.round(ms / 60000)} хв)…`); await new Promise(r => setTimeout(r, ms)); }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = n => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
  const dry = process.argv.includes("--dry");
  const date = arg("--date") || kyivDate();
  const data = await collect(date);
  console.log(JSON.stringify({ ...data, articles: data.articles.map(a => `${a.object}: ${a.title}`) }, null, 1));
  const png = await render(storyHTML(data), arg("--out") || (dry ? "morning-story.png" : null));
  if (dry) process.exit(0);
  if (!process.env.TELEGRAM_BOT_TOKEN) { console.error("Немає TELEGRAM_BOT_TOKEN"); process.exit(1); }
  const chat = await chatId();
  await waitUntil(process.env.WAIT_UNTIL);
  const fd = new FormData();
  fd.append("chat_id", chat);
  fd.append("photo", new Blob([png], { type: "image/png" }), `dajdzhest-${date}.png`);
  fd.append("caption", caption(data));
  fd.append("parse_mode", "HTML");
  await tg("sendPhoto", fd);
  // окремо файлом — без стиснення Telegram, щоб у сторіз була найкраща якість
  const fd2 = new FormData();
  fd2.append("chat_id", chat);
  fd2.append("document", new Blob([png], { type: "image/png" }), `dajdzhest-${date}.png`);
  fd2.append("caption", "Файл без стиснення — для сторіз");
  await tg("sendDocument", fd2);
  console.log("Надіслано в Telegram ✓");
}
