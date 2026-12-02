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

// ===== GTA 6-деталі =====
(function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- банер внизу екрана («Нова місія», «Чит активовано») ---
  let toast, toastTimer;
  function showToast(label, text, ms = 3400) {
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "gta-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    clearTimeout(toastTimer);
    toast.classList.remove("on");
    toast.innerHTML = "<small></small><b></b>";
    toast.firstChild.textContent = label;
    toast.lastChild.textContent = text;
    toast.style.setProperty("--hold", ms + "ms");
    void toast.offsetWidth; // перезапуск анімації
    toast.classList.add("on");
    toastTimer = setTimeout(() => toast.classList.remove("on"), ms);
  }

  // кнопки «Обговорити проєкт» / «Замовити» → місія
  document.addEventListener("click", e => {
    const a = e.target.closest("a[href]");
    if (!a || a.href.replace(/\/$/, "") !== SITE.telegram) return;
    showToast("Нова місія", "Обговорити проєкт — у Telegram");
  });

  // --- «рівень розшуку»: п'ять зірок у першому екрані ---
  const lang = document.querySelector(".hero-copy .hero-lang");
  if (lang && !document.querySelector(".gta-wanted")) {
    const w = document.createElement("div");
    w.className = "gta-wanted";
    w.setAttribute("aria-hidden", "true");
    w.innerHTML = '<span class="stars">' + [0, 1, 2, 3, 4].map(i => `<i style="--i:${i}"></i>`).join("") + "</span><small>Freelancehunt · 200+ відгуків</small>";
    lang.after(w);
  }

  // --- «Press E» на картках послуг і проєктів ---
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let cur = null;
    document.querySelectorAll(".service, .project").forEach(card => {
      const key = document.createElement("span");
      key.className = "gta-key";
      key.setAttribute("aria-hidden", "true");
      key.innerHTML = card.matches(".service") ? "<kbd>E</kbd>" : "<kbd>E</kbd><span>Відкрити</span>";
      (card.querySelector(".cover") || card).appendChild(key);
      card.addEventListener("mouseenter", () => { cur = card; });
      card.addEventListener("mouseleave", () => { if (cur === card) cur = null; });
    });
    addEventListener("keydown", e => {
      if (!cur || e.code !== "KeyE" || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const link = cur.matches("a[href]") ? cur : cur.querySelector("a[href]");
      if (link) { e.preventDefault(); link.click(); }
    });
  }

  // --- підвал: сонце сідає між двома пальмами ---
  const foot = document.querySelector(".site-footer");
  if (foot && !document.querySelector(".gta-skyline")) {
    const sun = '<svg viewBox="0 0 160 80" aria-hidden="true"><defs><linearGradient id="gtaSun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6e27"/><stop offset="1" stop-color="#ff4f8b"/></linearGradient><mask id="gtaSunMask"><rect width="160" height="80" fill="#fff"/><g fill="#000"><rect y="44" width="160" height="2"/><rect y="54" width="160" height="3"/><rect y="64" width="160" height="4"/><rect y="74" width="160" height="6"/></g></mask></defs><circle cx="80" cy="80" r="64" fill="url(#gtaSun)" mask="url(#gtaSunMask)"/></svg>';
    const sky = document.createElement("div");
    sky.className = "gta-skyline";
    sky.setAttribute("aria-hidden", "true");
    sky.innerHTML = `<div class="wrap in-wrap"><span class="sun">${sun}</span></div>`;
    foot.before(sky);
    if ("IntersectionObserver" in window && !reduce) {
      const o = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { sky.classList.add("in"); o.disconnect(); } }), { threshold: 0.35 });
      o.observe(sky);
    } else sky.classList.add("in");
  }

  // --- чит-код: набери HESOYAM у будь-якому місці сторінки ---
  let buf = "";
  addEventListener("keydown", e => {
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (!/^Key[A-Z]$/.test(e.code)) return;
    buf = (buf + e.code.slice(3)).slice(-7);
    if (buf !== "HESOYAM") return;
    buf = "";
    let f = document.querySelector(".gta-flash");
    if (!f) { f = document.createElement("div"); f.className = "gta-flash"; f.setAttribute("aria-hidden", "true"); document.body.appendChild(f); }
    f.classList.remove("on"); void f.offsetWidth; f.classList.add("on");
    showToast("Чит активовано", "HESOYAM · здоров'я і гроші на місці", 3800);
  });

  const home = page === "home";
  const isArticle = !!document.querySelector(".prose");

  // --- A. екран завантаження: раз за сесію, лише на головній ---
  (function () {
    if (!home || reduce) return;
    try { if (sessionStorage.getItem("gta_load")) return; sessionStorage.setItem("gta_load", "1"); } catch { return; }
    const tips = ["Порада: наведи на картку й натисни E", "Порада: набери HESOYAM — і подивись, що буде", "Завантаження: Rodionactive · Київ", "Порада: усі зірки довіри вже на місці"];
    const el = document.createElement("div");
    el.className = "gta-load";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<div class="inner"><div class="brand">Rodionactive<i>.</i></div><div class="bar"><b></b></div><div class="tip"></div></div>';
    el.querySelector(".tip").textContent = tips[Math.floor(Math.random() * tips.length)];
    document.body.appendChild(el);
    document.documentElement.style.overflow = "hidden";
    setTimeout(() => {
      el.classList.add("out");
      document.documentElement.style.overflow = "";
      setTimeout(() => el.remove(), 1400);
    }, 1900);
  })();

  // --- B. сонце на першому екрані, що ледь рухається за мишею ---
  (function () {
    const hero = document.querySelector(".hero");
    if (!hero) return;
    const sunEl = document.createElement("div");
    sunEl.className = "gta-hero-sun";
    sunEl.setAttribute("aria-hidden", "true");
    sunEl.innerHTML = "<i></i>";
    hero.prepend(sunEl);
    if (reduce || !matchMedia("(hover: hover)").matches) return;
    addEventListener("pointermove", e => {
      sunEl.style.setProperty("--mx", (e.clientX / innerWidth - 0.5).toFixed(3));
      sunEl.style.setProperty("--my", (e.clientY / innerHeight - 0.5).toFixed(3));
    }, { passive: true });
  })();

  // --- C. заголовки розділів ---
  (function () {
    const hs = document.querySelectorAll(".section-head h2");
    if (!hs.length) return;
    if (!("IntersectionObserver" in window)) { hs.forEach(h => h.classList.add("gta-in")); return; }
    const o = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("gta-in"); o.unobserve(en.target); } }), { rootMargin: "0px 0px -10% 0px" });
    hs.forEach(h => o.observe(h));
  })();

  // --- F. мінікарта + назва локації (не на сторінках статей) ---
  (function () {
    if (isArticle || reduce) return;
    const roads = '<svg viewBox="0 0 200 200" aria-hidden="true"><rect width="200" height="200" fill="#eef0f7"/><path d="M-10 150C40 120 60 150 110 110S180 60 215 80" fill="none" stroke="#b9c6ea" stroke-width="16"/><g stroke="#fff" stroke-width="7" fill="none"><path d="M0 40H200M0 100H200M0 160H200M40 0V200M100 0V200M160 0V200"/></g><g stroke="#ff6e27" stroke-width="3" fill="none" opacity=".85"><path d="M0 100H200M100 0V200"/></g><g fill="#dfe2ef"><rect x="48" y="48" width="44" height="44" rx="4"/><rect x="108" y="108" width="44" height="44" rx="4"/><rect x="168" y="48" width="26" height="44" rx="4"/><rect x="6" y="108" width="28" height="44" rx="4"/></g></svg>';
    const map = document.createElement("div");
    map.className = "gta-map";
    map.setAttribute("aria-hidden", "true");
    map.innerHTML = `<div class="roads">${roads}</div><i class="me"></i><b class="n">N</b>`;
    const dist = document.createElement("div");
    dist.className = "gta-district";
    dist.setAttribute("aria-hidden", "true");
    dist.innerHTML = "<small>Локація</small><b></b>";
    document.body.append(map, dist);
    const rd = map.querySelector(".roads");
    let ticking = false;
    const upd = () => {
      ticking = false;
      const y = scrollY;
      rd.style.transform = `rotate(${(-y / 9).toFixed(1)}deg) translate(${(-Math.sin(y / 300) * 14).toFixed(1)}px, ${(y / 10 % 100).toFixed(1)}px)`;
      map.classList.toggle("on", y > 120);
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();

    const ft = document.querySelector(".site-footer");
    if (ft && "IntersectionObserver" in window) new IntersectionObserver(es => es.forEach(en => { map.classList.toggle("hide", en.isIntersecting); dist.classList.toggle("hide", en.isIntersecting); })).observe(ft);

    let t, last = "";
    const label = dist.querySelector("b");
    const names = [...document.querySelectorAll("main > section, main > .wrap > section")].map(sec => {
      const h = sec.querySelector("h2, h1");
      return h ? [sec, h.textContent.trim().replace(/\s+/g, " ").slice(0, 26)] : null;
    }).filter(Boolean);
    if (!("IntersectionObserver" in window)) return;
    const o = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting || scrollY < 200) return;
      const n = names.find(x => x[0] === en.target);
      if (!n || n[1] === last) return;
      last = n[1];
      label.textContent = n[1];
      dist.classList.add("on");
      clearTimeout(t);
      t = setTimeout(() => dist.classList.remove("on"), 2600);
    }), { rootMargin: "-45% 0px -45% 0px" });
    names.forEach(x => o.observe(x[0]));
  })();

  // --- G. «Завдання виконано», коли дійшов до блоку контактів ---
  (function () {
    const c = document.querySelector(".contact");
    if (!c || reduce || !("IntersectionObserver" in window)) return;
    const pass = document.createElement("div");
    pass.className = "gta-pass";
    pass.setAttribute("aria-hidden", "true");
    pass.innerHTML = "<b>Завдання виконано</b><small>Ви дійшли до контактів · час для нової місії</small>";
    document.body.appendChild(pass);
    const o = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting && scrollY > 600) { pass.classList.add("on"); o.disconnect(); setTimeout(() => pass.remove(), 3800); }
    }), { threshold: 0.6 });
    o.observe(c);
  })();

  // --- H. телефон: сповіщення «Telegram» через кілька секунд, раз за сесію ---
  (function () {
    if (!home) return;
    try { if (sessionStorage.getItem("gta_phone")) return; } catch { return; }
    setTimeout(() => {
      if (document.querySelector(".gta-load")) return;
      try { sessionStorage.setItem("gta_phone", "1"); } catch {}
      const a = document.createElement("a");
      a.className = "gta-phone";
      a.href = SITE.telegram; a.target = "_blank"; a.rel = "noopener";
      a.innerHTML = '<span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 3.2 2.9 10.4c-1.1.4-1.1 1.1-.2 1.4l4.8 1.5 1.8 5.6c.2.6.1.8.7.8.5 0 .7-.2 1-.5l2.3-2.3 4.8 3.5c.9.5 1.5.2 1.8-.8l3.1-14.7c.3-1.3-.5-1.9-1.5-1.5Zm-3.6 3.6-8.5 7.7-.3 3.3-1.4-4.4L17.9 6.8Z"/></svg></span><span><small>Telegram · щойно</small><b>Rodionactive</b><span class="t">Є проєкт чи ідея? Напиши — відповім протягом дня.</span></span><button class="x" type="button" aria-label="Закрити">×</button>';
      a.querySelector(".x").addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); a.classList.remove("on"); setTimeout(() => a.remove(), 800); });
      a.addEventListener("click", e => { if (!e.target.closest(".x")) showToast("Нова місія", "Обговорити проєкт — у Telegram"); });
      document.body.appendChild(a);
      requestAnimationFrame(() => requestAnimationFrame(() => { a.classList.add("on"); setTimeout(() => !reduce && a.classList.add("buzz"), 700); }));
      setTimeout(() => { a.classList.remove("on"); setTimeout(() => a.remove(), 900); }, 11000);
    }, 9000);
  })();

  try { console.log("%cпсс… у цього сайту є чит-код. Набери його на клавіатурі: HESOYAM", "color:#ff6e27;font:600 12px monospace"); } catch {}
})();
