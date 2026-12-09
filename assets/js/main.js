/* Rodionactive — спільний код сайту */

// ===== Налаштування сайту (зміни під себе) =====
const SITE = {
  name: "Rodionactive",
  email: "",                                 // додай пошту, якщо хочеш показувати її на сайті
  telegram: "https://t.me/rodionactive",
  instagram: "https://www.instagram.com/rodionactive.io",
  freelancehunt: "https://freelancehunt.com/freelancer/rodionactive_com.html",
};

document.documentElement.classList.add("js");

// ----- шапка й підвал -----
// На згенерованих сторінках шапка й підвал уже є в HTML (так їх бачить Google).
// Якщо сторінка без них (404, переадресації), будуємо їх тут.
const page = document.body.dataset.page || "";
const NAV = [["/services/", "Послуги", "services"], ["/instrumenty/", "Інструменти", "tools"], ["/portfolio/", "Портфоліо", "portfolio"], ["/blog/", "Блог", "blog"], ["/#contact", "Контакти", "contact"]];
const logoMarkup = () => [...SITE.name].map(c => `<span>${c}</span>`).join("") + '<span class="dot" aria-hidden="true"></span>';

const header = document.querySelector("[data-site-header]");
if (header && !header.children.length) {
  header.className = "site-header";
  header.innerHTML = `
    <div class="wrap bar">
      <a class="logo" href="/" aria-label="${SITE.name} — на головну">${logoMarkup()}</a>
      <nav class="nav" id="nav">
        ${NAV.map(([href, label, key]) => `<a href="${href}"${key === page ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
        <a class="nav-cta link" href="${SITE.telegram}" target="_blank" rel="noopener">Обговорити проєкт →</a>
      </nav>
      <div class="header-actions">
        <a class="btn small header-cta" href="${SITE.telegram}" target="_blank" rel="noopener">Обговорити проєкт <span class="arr">→</span></a>
      </div>
      <button class="menu-btn" type="button" aria-label="Меню" aria-expanded="false" aria-controls="nav"><i></i><i></i><i></i></button>
    </div>
    <div class="progress" aria-hidden="true"></div>`;
}
if (header) {
  const btn = header.querySelector(".menu-btn");
  btn && btn.addEventListener("click", () => {
    const open = document.body.classList.toggle("nav-open");
    btn.setAttribute("aria-expanded", open);
  });
  header.querySelectorAll(".nav a").forEach(a => a.addEventListener("click", () => document.body.classList.remove("nav-open")));
}

const footer = document.querySelector("[data-site-footer]");
if (footer && !footer.children.length) {
  footer.className = "site-footer";
  footer.innerHTML = `
    <div class="wrap row">
      <a class="logo" href="/">${logoMarkup()}</a>
      <nav>
        <a class="link" href="/portfolio/">Портфоліо</a>
        <a class="link" href="/blog/">Блог</a>
        <a class="link" href="${SITE.telegram}" target="_blank" rel="noopener">Telegram</a>
        <a class="link" href="${SITE.instagram}" target="_blank" rel="noopener">Instagram</a>
        <a class="link" href="${SITE.freelancehunt}" target="_blank" rel="noopener">Freelancehunt</a>
      </nav>
      <small>© <span data-year></span> ${SITE.name} · Київ</small>
    </div>`;
}
document.querySelectorAll("[data-year]").forEach(el => el.textContent = new Date().getFullYear());

// ----- прогрес прокрутки та тінь шапки -----
const progress = document.querySelector(".progress");
function onScroll() {
  const h = document.documentElement;
  const max = h.scrollHeight - h.clientHeight;
  if (progress) progress.style.setProperty("--p", max > 0 ? (h.scrollTop / max).toFixed(4) : 0);
  header && header.classList.toggle("is-scrolled", h.scrollTop > 8);
}
addEventListener("scroll", onScroll, { passive: true });
onScroll();

// ----- поява блоків при прокрутці -----
const io = "IntersectionObserver" in window
  ? new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" })
  : null;
function observeReveal(scope = document) {
  scope.querySelectorAll(".reveal:not(.in)").forEach(el => io ? io.observe(el) : el.classList.add("in"));
}
observeReveal();

// ----- фільтри в блозі й портфоліо -----
document.querySelectorAll("[data-filter-group]").forEach(group => {
  const kind = group.dataset.filterGroup;
  const list = document.querySelector(`[data-filter-list="${kind}"]`);
  const count = document.querySelector("[data-count]");
  if (!list) return;
  const items = [...list.children].filter(el => el.matches("a"));
  const plural = n => n % 10 === 1 && n % 100 !== 11 ? "проєкт" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "проєкти" : "проєктів";
  const apply = value => {
    let n = 0;
    group.querySelectorAll("[data-filter]").forEach(b => b.setAttribute("aria-pressed", b.dataset.filter === value));
    items.forEach(el => {
      const values = kind === "tags" ? (el.dataset.tags || "").split("|") : [el.dataset.cat];
      const show = !value || values.includes(value);
      el.hidden = !show;
      if (show) { n++; el.classList.add("in"); }
    });
    if (count && kind === "cat") count.textContent = `${n} ${plural(n)}`;
  };
  group.addEventListener("click", e => {
    const b = e.target.closest("[data-filter]");
    if (b) apply(b.dataset.filter);
  });
  let fromHash = "";
  try { fromHash = decodeURIComponent(location.hash.slice(1)); } catch {}
  if (fromHash && group.querySelector(`[data-filter="${CSS.escape(fromHash)}"]`)) apply(fromHash);
});

// ----- пошук по блогу -----
(() => {
  const box = document.querySelector("[data-blog-search]");
  const list = document.querySelector('[data-filter-list="tags"]');
  if (!box || !list) return;
  const input = box.querySelector("[data-bs-input]"), clear = box.querySelector("[data-bs-clear]"), status = box.querySelector("[data-bs-status]");
  const empty = document.querySelector("[data-bs-empty]");
  const rows = [...list.children].filter(el => el.matches("a"));
  const original = rows.slice();
  const norm = s => String(s || "").toLowerCase().replace(/ё/g, "е").replace(/[’ʼ`']/g, "'").replace(/[^\p{L}\p{N}']+/gu, " ").trim();
  // грубий «корінь»: у словах з відмінками обрізаємо закінчення, щоб «статті» знаходило «стаття»
  const stem = w => w.length > 5 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w;
  const plural = n => n % 10 === 1 && n % 100 !== 11 ? "статтю" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "статті" : "статей";
  rows.forEach(el => { el._s = " " + norm(el.dataset.s); el._t = " " + norm((el.querySelector("h3") || {}).textContent); el._x = ""; });
  let index = null, loading = null;
  const load = () => loading || (loading = fetch("/blog/search.json").then(r => r.json()).then(j => {
    const byUrl = new Map(j.map(x => [x.u, x.x]));
    rows.forEach(el => { el._x = " " + norm(byUrl.get(new URL(el.href, location.href).pathname) || ""); });
    index = true; run();
  }).catch(() => {}));
  const run = () => {
    const q = norm(input.value), words = q.split(" ").filter(Boolean).map(stem);
    clear.hidden = !input.value;
    let shown = 0;
    const scored = rows.map(el => {
      if (!words.length) return { el, score: 0, hit: true };
      let score = 0;
      for (const w of words) {
        const k = " " + w; if (el._t.includes(k)) score += 6; else if (el._s.includes(k)) score += 3; else if (el._x.includes(k)) score += 1; else return { el, score: 0, hit: false };
      }
      if (el._t.includes(" " + q)) score += 5;
      return { el, score, hit: true };
    });
    scored.forEach(r => { r.el.toggleAttribute("data-miss", !r.hit); if (r.hit && !r.el.hidden) { shown++; r.el.classList.add("in"); } });
    // при пошуку — спершу найвлучніші, без запиту — повертаємо звичайний порядок (за датою)
    (words.length ? scored.filter(r => r.hit).sort((a, b) => b.score - a.score || original.indexOf(a.el) - original.indexOf(b.el)).map(r => r.el) : original)
      .forEach(el => list.appendChild(el));
    status.hidden = !words.length;
    if (words.length) status.textContent = shown ? `Знайдено ${shown} ${plural(shown)}` : "";
    if (empty) empty.hidden = !(words.length && !shown);
    try { const u = new URL(location.href); words.length ? u.searchParams.set("q", input.value.trim()) : u.searchParams.delete("q"); history.replaceState(null, "", u); } catch {}
  };
  input.addEventListener("focus", load, { once: true });
  input.addEventListener("input", () => { load(); run(); });
  clear.addEventListener("click", () => { input.value = ""; run(); input.focus(); });
  box.addEventListener("keydown", e => { if (e.key === "Escape" && input.value) { input.value = ""; run(); } });
  document.addEventListener("keydown", e => {
    if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); input.focus(); }
  });
  document.querySelector("[data-bs-reset]") && document.querySelector("[data-bs-reset]").addEventListener("click", () => { input.value = ""; run(); document.querySelector('[data-filter=""]') && document.querySelector('[data-filter=""]').click(); });
  // фільтр за тегом змінює видимість і лічильник
  document.querySelectorAll("[data-filter-group='tags']").forEach(g => g.addEventListener("click", () => setTimeout(run, 0)));
  const q0 = new URLSearchParams(location.search).get("q");
  if (q0) { input.value = q0; load(); run(); }
})();

// ----- герой: слово, що перекладається -----
const swap = document.querySelector("[data-swap]");
if (swap) {
  const words = [["Привіт", "UA"], ["Hello", "EN"], ["Привет", "RU"]];
  const langs = document.querySelectorAll("[data-lang]");
  let i = 0;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const show = () => {
    const [w, l] = words[i];
    swap.innerHTML = [...w].map((c, k) => `<span class="ch" style="--i:${k}">${c}</span>`).join("");
    langs.forEach(x => x.toggleAttribute("data-on", x.dataset.lang === l));
    langs.forEach(x => x.innerHTML = x.dataset.lang === l ? `<b>${x.dataset.lang}</b>` : x.dataset.lang);
  };
  show();
  if (!reduce) setInterval(() => { i = (i + 1) % words.length; show(); }, 2600);
}

// ----- контакти -----
document.querySelectorAll("[data-email]").forEach(a => {
  if (!SITE.email) { a.hidden = true; return; }
  a.href = "mailto:" + SITE.email; a.querySelector("b").textContent = SITE.email;
});
document.querySelectorAll("[data-telegram]").forEach(a => { a.href = SITE.telegram; const b = a.querySelector("b"); if (b) b.textContent = "@" + SITE.telegram.split("/").pop(); });
document.querySelectorAll("[data-instagram]").forEach(a => { a.href = SITE.instagram; const b = a.querySelector("b"); if (b) b.textContent = "@" + SITE.instagram.replace(/\/$/, "").split("/").pop(); });

// ----- лічильники в цифрах -----
(function () {
  const els = document.querySelectorAll("[data-count-to]");
  if (!els.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  els.forEach(el => {
    const to = +el.dataset.countTo, t0 = performance.now(), dur = 1400;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(to * e) + "+";
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
})();

// ----- превʼю інших статей справа: стільки, скільки вміщується поруч із текстом -----
(function () {
  const asides = document.querySelectorAll("[data-fit-aside]");
  if (!asides.length) return;
  const fit = () => asides.forEach(aside => {
    const prose = aside.parentElement.querySelector(".prose");
    const cards = [...aside.querySelectorAll(".aside-card")];
    if (!prose || getComputedStyle(aside).display === "none") return;
    cards.forEach(c => c.hidden = false);
    const limit = prose.getBoundingClientRect().bottom;
    let shown = 0;
    cards.forEach(c => {
      const fits = c.getBoundingClientRect().bottom <= limit + 1;
      if (!fits && shown > 0) c.hidden = true; else shown++;
    });
  });
  let t;
  const later = () => { clearTimeout(t); t = setTimeout(fit, 120); };
  fit();
  addEventListener("resize", later);
  addEventListener("load", fit);
  document.fonts && document.fonts.ready.then(fit);
  document.querySelectorAll(".prose img, .aside-card img").forEach(img => img.complete || img.addEventListener("load", later));
})();

// ----- HUD: київський час у «реакторі» на першому екрані -----
(function () {
  const el = document.querySelector("[data-hud-clock]");
  if (!el) return;
  const fmt = new Intl.DateTimeFormat("uk-UA", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" });
  const tick = () => { el.textContent = fmt.format(new Date()); };
  tick();
  setInterval(tick, 15000);
})();

// ----- висота шапки для першого екрана на всю висоту вікна -----
(function () {
  const h = document.querySelector(".site-header");
  if (!h) return;
  const m = document.querySelector(".marquee");
  const set = () => {
    document.documentElement.style.setProperty("--header-h", h.offsetHeight + "px");
    if (m) document.documentElement.style.setProperty("--marquee-h", m.offsetHeight + "px");
  };
  set();
  addEventListener("resize", set);
})();

// ----- власний лічильник відвідувань (Supabase, без сторонніх сервісів) -----
(function(){try{
  var S="rodionactive.com";
  if(navigator.webdriver||/bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(navigator.userAgent))return;
  var ls=window.localStorage;if(ls.getItem("skipgc")==="t"||ls.getItem("sv_skip")==="t")return;
  var v=ls.getItem("sv_vid");if(!v||!/^[a-z0-9]{8,40}$/.test(v)){v=(Math.random().toString(36).slice(2)+Date.now().toString(36)).replace(/[^a-z0-9]/g,"").slice(0,24);ls.setItem("sv_vid",v);}
  var K="sb_publishable_buC6-JQeE4-VQO_S1Ml0Sw_xIrxjKjT";
  fetch("https://pvxjbnxuwtuvvpmvylhv.supabase.co/rest/v1/rpc/track_visit",{method:"POST",keepalive:true,headers:{"apikey":K,"Authorization":"Bearer "+K,"Content-Type":"application/json"},body:JSON.stringify({p_site:S,p_vid:v})}).catch(function(){});
}catch(e){}})();

/* «Скопіювати посилання» в кінці статті */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-copy-link]");
  if (!b) return;
  const done = () => { const t = b.textContent; b.textContent = "Скопійовано ✓"; b.classList.add("ok"); setTimeout(() => { b.textContent = t; b.classList.remove("ok"); }, 1800); };
  const url = b.dataset.copyLink;
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(() => {});
  else { const i = document.createElement("input"); i.value = url; document.body.appendChild(i); i.select(); try { document.execCommand("copy"); done(); } catch {} i.remove(); }
});
