/* Rodionactive — генератор статичних сторінок для пошукових систем.
   Працює і в браузері (адмінка), і в Node (node tools/build.mjs).
   Кожна стаття й проєкт отримують окрему HTML-сторінку з повним текстом,
   мета-тегами, Open Graph, schema.org; також генеруються sitemap.xml і RSS. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./services.js"), require("./tools.js"), require("./art.js"));
  else root.SiteBuild = factory(root.SiteServices, root.SiteTools, root.SiteArt);
})(typeof self !== "undefined" ? self : this, function (SiteServices, SiteTools, SiteArt) {
  "use strict";

  const ASSET_V = "202612301500";
  const SITE = {
    indexnow: "12cba8b8fd8282671bc005a053c7c109",
    name: "Rodionactive",
    url: "https://rodionactive.com",
    locale: "uk_UA",
    description: "Сайти під ключ, графічний дизайн, автоматизація на базі Claude і переклади UA, EN, RU. 50+ запущених сайтів, 8+ років досвіду.",
    shortDescription: "Сайти під ключ, графічний дизайн, автоматизація з Claude і переклади UA · EN · RU.",
    image: "/assets/img/og-image.png",
    logo: "/assets/img/logo-512.png",
    telegram: "https://t.me/rodionactive",
    channel: "https://t.me/rodionactive_online",
    instagram: "https://www.instagram.com/rodionactive.io",
    freelancehunt: "https://freelancehunt.com/freelancer/rodionactive_com.html",
    city: "Київ",
  };
  const FONTS = "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Onest:wght@400;500;600&family=Unbounded:wght@500;600;700&display=swap";

  // ---------- допоміжні ----------
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const xml = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
  const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const fmtDate = d => { if (!d) return ""; const [y, m, day] = d.split("-").map(Number); return `${day} ${MONTHS[m - 1]} ${y} р.`; };
  const abs = p => !p ? "" : /^https?:/.test(p) ? p : SITE.url + "/" + p.replace(/^\//, "");
  const rel = p => !p ? "" : /^(https?:|data:)/.test(p) ? p : "/" + p.replace(/^\//, "");
  const postUrl = p => `/blog/${p.slug}/`;
  const projectUrl = p => `/portfolio/${p.slug}/`;
  const visible = list => (list || []).filter(x => !x.draft && x.slug).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const stripMd = md => String(md || "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[#>*_`~-]+/g, " ").replace(/\s+/g, " ").trim();
  // внутрішні посилання між статтями: [слова](/blog/<slug>/).
  // Посилання на статтю, якої вже немає (видалена чи чернетка), перетворюється на звичайний текст;
  // absolute=true — повна адреса (для RSS).
  function blogLinks(md, posts, absolute) {
    const live = new Set((posts || []).map(x => x.slug));
    return String(md || "").replace(/(!?)\[([^\]]+)\]\(\/blog\/([a-z0-9-]+)\/?\)/g, (m, img, label, slug) =>
      img ? m : live.has(slug) ? `[${label}](${absolute ? SITE.url : ""}/blog/${slug}/)` : label);
  }
  function clip(text, n = 158) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    if (t.length <= n) return t;
    const cut = t.slice(0, n - 1);
    return cut.slice(0, Math.max(cut.lastIndexOf(" "), n * 0.6)).replace(/[\s,.;:—–-]+$/, "") + "…";
  }
  const rfc822 = d => new Date((d || "2026-01-01") + "T09:00:00+03:00").toUTCString();
  const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

  // ---------- спільні шматки сторінки ----------
  const NAV = [["/services/", "Послуги", "services"], ["/instrumenty/", "Інструменти", "tools"], ["/anhliiska-shchodnia/", "Англійська", "english"], ["/portfolio/", "Портфоліо", "portfolio"], ["/art/", "Art", "art"], ["/blog/", "Блог", "blog"], ["/#contact", "Контакти", "contact"]];
  const logo = () => [...SITE.name].map(c => `<span>${c}</span>`).join("") + '<span class="dot" aria-hidden="true"></span>';

  function headerHTML(page) {
    return `<header class="site-header" data-site-header>
  <div class="wrap bar">
    <a class="logo" href="/" aria-label="${SITE.name} — на головну">${logo()}</a>
    <nav class="nav" id="nav" aria-label="Головне меню">
      ${NAV.map(([href, label, key]) => `<a href="${href}"${key === page ? ' aria-current="page"' : ""}>${label}</a>`).join("\n      ")}
      <a class="nav-cta link" href="${SITE.telegram}" target="_blank" rel="noopener">Обговорити проєкт →</a>
    </nav>
    <div class="header-actions">
      <a class="btn small header-cta" href="${SITE.telegram}" target="_blank" rel="noopener">Обговорити проєкт <span class="arr">→</span></a>
    </div>
    <button class="menu-btn" type="button" aria-label="Меню" aria-expanded="false" aria-controls="nav"><i></i><i></i><i></i></button>
  </div>
  <div class="progress" aria-hidden="true"></div>
</header>`;
  }

  function footerHTML() {
    return `<footer class="site-footer" data-site-footer>
  <div class="wrap row">
    <a class="logo" href="/">${logo()}</a>
    <nav aria-label="Посилання в підвалі">
      <a class="link" href="/services/">Послуги</a>
      <a class="link" href="/instrumenty/">Інструменти</a>
      <a class="link" href="/portfolio/">Портфоліо</a>
      <a class="link" href="/art/">Rodionactive Art</a>
      <a class="link" href="/blog/">Блог</a>
      <a class="link" href="${SITE.telegram}" target="_blank" rel="noopener">Telegram</a>
      <a class="link" href="${SITE.instagram}" target="_blank" rel="noopener">Instagram</a>
      <a class="link" href="${SITE.freelancehunt}" target="_blank" rel="noopener">Freelancehunt</a>
    </nav>
    <small>© <span data-year>${new Date().getFullYear()}</span> ${SITE.name} · ${SITE.city}</small>
  </div>
</footer>`;
  }

  function headHTML({ title, description, path, type = "website", image, jsonld = [], extra = "", robots = "index, follow, max-image-preview:large, max-snippet:-1" }) {
    const url = SITE.url + path;
    const img = abs(image || SITE.image);
    return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${robots}">
<meta name="google-site-verification" content="32UPPDQ_Ts-Mc-xpi0cvKzvlzNxCqrRBnDDTLUDRvx0">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:locale" content="${SITE.locale}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(img)}">
${extra}<link rel="alternate" type="application/rss+xml" title="Блог ${SITE.name}" href="/blog/feed.xml">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/img/favicon-48.png" type="image/png" sizes="48x48">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<meta name="theme-color" content="#383e65">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="/assets/css/style.css?v=${ASSET_V}">
<script src="/assets/js/analytics.js" defer></script>
${jsonld.map(ld).join("\n")}`;
  }

  function page({ head, page, body, scripts = [] }) {
    return `<!doctype html>
<html lang="uk">
<head>
${head}
</head>
<body data-page="${page}" data-root="/">
${headerHTML(page)}

<main class="wrap">
${body}
</main>

${footerHTML()}

<script src="/assets/js/main.js?v=${ASSET_V}"></script>
${scripts.map(src => `<script src="${src}"></script>`).join("\n")}${scripts.length ? "\n" : ""}</body>
</html>
`;
  }

  // ---------- schema.org ----------
  const ORG_ID = SITE.url + "/#org";
  const orgRef = { "@id": ORG_ID };
  function orgLD() {
    return {
      "@type": ["Organization", "ProfessionalService"],
      "@id": ORG_ID,
      name: SITE.name,
      url: SITE.url + "/",
      logo: { "@type": "ImageObject", url: abs(SITE.logo), width: 512, height: 512 },
      image: abs(SITE.image),
      description: SITE.description,
      address: { "@type": "PostalAddress", addressLocality: SITE.city, addressCountry: "UA" },
      areaServed: ["UA", "Worldwide"],
      knowsLanguage: ["uk", "en", "ru"],
      sameAs: [SITE.telegram, SITE.channel, SITE.instagram, SITE.freelancehunt],
    };
  }
  const crumbs = items => ({
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE.url + path })),
  });

  // ---------- картки (та сама розмітка, що й у main.js) ----------
  function postRow(p) {
    return `<a class="post-row reveal" href="${postUrl(p)}" data-tags="${esc((p.tags || []).join("|"))}" data-s="${esc([p.title, p.excerpt, (p.tags || []).join(" ")].join(" ").toLowerCase())}">
      <time datetime="${esc(p.date)}">${fmtDate(p.date)}</time>
      <div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.excerpt)}</p>
        ${p.tags && p.tags.length ? `<div class="tags">${p.tags.map(t => `<span class="chip">#${esc(t)}</span>`).join("")}</div>` : ""}
      </div>
      <span class="arrow" aria-hidden="true">→</span>
    </a>`;
  }

  function projectCard(p) {
    return `<a class="project reveal" href="${projectUrl(p)}" data-cat="${esc(p.category)}">
      <div class="cover">
        ${p.cover ? `<img src="${esc(rel(p.cover))}" alt="${esc(p.title)} — ${esc(p.summary || p.category)}" loading="lazy" decoding="async">` : ""}
        <span class="badge">${esc(p.category)}</span>
        <span class="view" aria-hidden="true">↗</span>
      </div>
      <div class="meta"><h3>${esc(p.title)}</h3><span class="year">${esc(p.year || "")}</span></div>
      <p>${esc(p.summary)}</p>
    </a>`;
  }

  function asideCard(p, hidden) {
    return `<a class="aside-card" href="${postUrl(p)}"${hidden ? " hidden" : ""}>
          ${p.cover ? `<span class="aside-thumb"><img src="${esc(rel(p.cover))}" alt="" loading="lazy" decoding="async"></span>` : ""}
          <time datetime="${esc(p.date)}">${fmtDate(p.date)}</time>
          <span class="aside-title">${esc(p.title)}</span>
        </a>`;
  }

  // ---------- сторінка статті ----------
  function renderPost(p, posts, md) {
    const html = md(blogLinks(p.body, posts));
    const text = stripMd(p.body);
    const description = clip(p.description || p.excerpt || text);
    const modified = p.updated || p.date;
    const idx = posts.indexOf(p);
    const next = posts[idx + 1];
    const related = posts.filter(x => x !== p && x !== next && (x.tags || []).some(t => (p.tags || []).includes(t))).slice(0, 3);
    // превʼю справа від тексту: спершу статті з тими самими темами, потім найсвіжіші.
    // Кількість підганяє main.js під висоту тексту; тут лише орієнтовна для показу без JS.
    const sameTopic = x => (x.tags || []).some(t => (p.tags || []).includes(t));
    const aside = [...posts.filter(x => x !== p && sameTopic(x)), ...posts.filter(x => x !== p && !sameTopic(x))].slice(0, 12);
    const asideVisible = Math.max(1, Math.min(aside.length, Math.floor(String(p.body || "").length / 900)));
    const path = postUrl(p);
    // якщо анонс дослівно повторює початок статті, не показуємо його двічі
    const norm = t => String(t || "").replace(/\s+/g, " ").trim().slice(0, 80);
    const leadRepeats = !!p.excerpt && norm(p.body).startsWith(norm(p.excerpt));
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "BlogPosting",
          "@id": SITE.url + path + "#article",
          mainEntityOfPage: SITE.url + path,
          headline: p.title.slice(0, 110),
          description,
          image: p.cover ? [abs(p.cover)] : [abs(SITE.image)],
          datePublished: p.date,
          dateModified: modified,
          inLanguage: "uk",
          author: orgRef,
          publisher: orgRef,
          keywords: (p.tags || []).join(", "),
          articleSection: (p.tags || [])[0] || "Блог",
          wordCount: text.split(/\s+/).filter(Boolean).length,
          isPartOf: { "@id": SITE.url + "/blog/#blog" },
        },
        crumbs([["Головна", "/"], ["Блог", "/blog/"], [p.title, path]]),
      ],
    }];
    const extra = `<meta property="article:published_time" content="${esc(p.date)}">
<meta property="article:modified_time" content="${esc(modified)}">
${(p.tags || []).map(t => `<meta property="article:tag" content="${esc(t)}">`).join("\n")}${(p.tags || []).length ? "\n" : ""}`;
    const head = headHTML({ title: `${p.title} | ${SITE.name}`, description, path, type: "article", image: p.cover, jsonld, extra });
    const body = `  <article>
    <header class="article-head post-head">
      <a class="back rise" href="/blog/"><span>←</span> Усі статті</a>
      <div class="info rise" style="--d:1"><time datetime="${esc(p.date)}">${fmtDate(p.date)}</time>${(p.tags || []).map(t => `<a class="chip" href="/blog/#${encodeURIComponent(t)}">#${esc(t)}</a>`).join("")}</div>
      <h1 class="rise" style="--d:2">${esc(p.title)}</h1>
      ${p.excerpt && !leadRepeats ? `<p class="lead rise" style="--d:3">${esc(p.excerpt)}</p>` : ""}
    </header>
    <div class="post-layout">
      <div class="post-main">
      ${p.cover ? `<figure class="article-cover${p.coverCredit ? " art-ai" : ""} rise" style="--d:4"><img src="${esc(rel(p.cover))}" alt="${esc(p.title)}" fetchpriority="high" decoding="async"></figure>${p.coverCredit ? `<p class="cover-credit">${esc(p.coverCredit)}</p>` : ""}` : ""}
      <div class="prose">
${html}
        ${postEnd(p)}
      </div>
      </div>
      ${aside.length ? `<aside class="post-aside" aria-labelledby="aside-title" data-fit-aside>
        <h2 id="aside-title" class="eyebrow">Інші статті</h2>
        ${aside.map((x, i) => asideCard(x, i >= asideVisible)).join("\n        ")}
      </aside>` : ""}
    </div>
  </article>
  ${next ? `<nav aria-label="Наступна стаття"><a class="post-row reveal" href="${postUrl(next)}" style="border-top:1px solid var(--ink)"><span class="eyebrow">Далі</span><div><h3>${esc(next.title)}</h3></div><span class="arrow" aria-hidden="true">→</span></a></nav>` : ""}
  ${related.length ? `<section class="related" aria-labelledby="related-title" style="padding-block:48px 0">
    <h2 id="related-title" class="eyebrow" style="font-family:var(--f-mono);font-size:var(--step--1);font-weight:400;margin-bottom:16px">Читайте також</h2>
    <div class="posts">
      ${related.map(postRow).join("\n      ")}
    </div>
  </section>` : ""}`;
    return page({ head, page: "blog", body });
  }

  // ---------- сторінка проєкту ----------
  function renderProject(p, projects, md) {
    const html = md(p.body || "");
    const description = clip(p.summary && p.summary.length < 110 ? `${p.summary}${/[.!?]$/.test(p.summary) ? "" : "."} ${(p.tags || []).length ? "Напрями: " + p.tags.slice(0, 4).join(", ") + ". " : ""}Проєкт із портфоліо ${SITE.name}.` : (p.summary || stripMd(p.body)));
    const path = projectUrl(p);
    const showCover = p.cover && !(p.body || "").includes(p.cover);
    const others = projects.filter(x => x !== p).slice(0, 3);
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "CreativeWork",
          "@id": SITE.url + path + "#work",
          name: p.title,
          headline: p.title,
          description,
          url: SITE.url + path,
          image: p.cover ? abs(p.cover) : abs(SITE.image),
          genre: p.category,
          keywords: (p.tags || []).join(", "),
          dateCreated: p.date,
          inLanguage: "uk",
          creator: orgRef,
          ...(p.url ? { sameAs: p.url } : {}),
        },
        crumbs([["Головна", "/"], ["Портфоліо", "/portfolio/"], [p.title, path]]),
      ],
    }];
    const head = headHTML({ title: `${p.title} — ${p.category ? p.category.toLowerCase() + " · " : ""}портфоліо ${SITE.name}`, description, path, type: "article", image: p.cover, jsonld });
    const body = `  <article>
    <header class="article-head">
      <a class="back rise" href="/portfolio/"><span>←</span> Усі проєкти</a>
      <div class="info rise" style="--d:1"><span class="chip lang">${esc(p.category)}</span>${p.year ? `<span>${esc(p.year)}</span>` : ""}${(p.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join("")}</div>
      <h1 class="rise" style="--d:2">${esc(p.title)}</h1>
      <p class="lead rise" style="--d:3;max-width:52ch">${esc(p.summary)}</p>
      ${p.url ? `<div class="rise" style="--d:4"><a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">Відкрити сайт <span class="arr">↗</span></a></div>` : ""}
    </header>
    ${showCover ? `<figure class="article-cover rise" style="--d:4"><img src="${esc(rel(p.cover))}" alt="${esc(p.title)}" fetchpriority="high" decoding="async"></figure>` : ""}
    <div class="prose">
${html}
    </div>
  </article>
  ${others.length ? `<section aria-labelledby="more-title" style="padding-block:24px 0">
    <h2 id="more-title" class="eyebrow" style="font-family:var(--f-mono);font-size:var(--step--1);font-weight:400;margin-bottom:24px">Інші проєкти</h2>
    <div class="grid-projects">
      ${others.map(projectCard).join("\n      ")}
    </div>
  </section>` : ""}`;
    return page({ head, page: "portfolio", body });
  }

  // ---------- список статей ----------
  function renderBlog(posts) {
    const tags = [...new Set(posts.flatMap(p => p.tags || []))];
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "Blog",
          "@id": SITE.url + "/blog/#blog",
          name: `Блог ${SITE.name}`,
          description: "Статті про штучний інтелект, технології, маркетинг і вивчення англійської.",
          url: SITE.url + "/blog/",
          inLanguage: "uk",
          publisher: orgRef,
          potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: SITE.url + "/blog/?q={search_term_string}" }, "query-input": "required name=search_term_string" },
          blogPost: posts.map(p => ({ "@type": "BlogPosting", headline: p.title.slice(0, 110), url: SITE.url + postUrl(p), datePublished: p.date, image: p.cover ? abs(p.cover) : undefined })),
        },
        crumbs([["Головна", "/"], ["Блог", "/blog/"]]),
      ],
    }];
    const head = headHTML({ title: `Блог ${SITE.name}: AI, технології, маркетинг і англійська`, description: "Статті Rodionactive про штучний інтелект, технології, SEO й маркетинг, а також поради з вивчення англійської мови.", path: "/blog/", jsonld });
    const fresh = posts.slice(0, 3);
    const ticker = posts.slice(0, 8).map(p => `<a href="${postUrl(p)}">${esc(p.title)}</a>`).join("");
    const plane = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M21.5 3.5 2.8 10.7c-.9.4-.9 1.6 0 1.9l4.6 1.6 1.8 5.6c.2.7 1.1.9 1.6.4l2.6-2.4 4.6 3.4c.6.4 1.4.1 1.6-.6l3.1-15.1c.2-.9-.7-1.6-1.6-1.4Z" fill="currentColor"/><path d="m7.6 14 10.6-7.4-8.4 9.1-.4 3.2" fill="none" stroke="var(--navy)" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
    const banner = `<aside class="blog-banner rise" aria-label="Telegram-канал Rodionactive | Tech">
      <div class="bb-grid" aria-hidden="true"></div>
      <div class="bb-orb" aria-hidden="true"></div>
      <span class="bb-corner tl" aria-hidden="true"></span><span class="bb-corner tr" aria-hidden="true"></span>
      <div class="bb-main">
        <p class="eyebrow"><span class="bb-live">Live</span> Telegram · Rodionactive | Tech</p>
        <h2>Новини AI і технологій — <em>щодня</em> у Telegram</h2>
        <p class="bb-lead">Нові статті з блогу приходять у канал одразу після публікації. Коротко, з прев'ю, без спаму.</p>
        <div class="bb-actions">
          <a class="btn" href="${SITE.channel}" target="_blank" rel="noopener">Підписатися <span class="arr">→</span></a>
          <span class="bb-count"><b>${posts.length}</b> ${posts.length % 10 === 1 && posts.length % 100 !== 11 ? "стаття" : [2, 3, 4].includes(posts.length % 10) && ![12, 13, 14].includes(posts.length % 100) ? "статті" : "статей"} уже в блозі</span>
        </div>
      </div>
      ${fresh.length ? `<div class="bb-chat" aria-hidden="true">
        <div class="bb-chat-head"><span class="bb-ava">${plane}</span><div><b>Rodionactive | Tech</b><small>канал · онлайн</small></div></div>
        ${fresh.map((p, i) => `<div class="bb-msg" style="--i:${i}"><span>${esc(p.title)}</span><small>${fmtDate(p.date)} · Rodionactive</small></div>`).join("\n        ")}
        <div class="bb-typing"><i></i><i></i><i></i></div>
      </div>` : ""}
      ${ticker ? `<div class="bb-ticker"><div class="bb-track">${ticker}${ticker.replace(/<a /g, '<a tabindex="-1" aria-hidden="true" ')}</div></div>` : ""}
    </aside>`;
    const body = `  <section class="article-head blog-head" style="padding-bottom:0">
    ${banner}
    <p class="eyebrow rise">Блог</p>
    <h1 class="rise" style="--d:1;font-size:var(--step-4)">Статті</h1>
    <p class="lead rise" style="--d:2">Про штучний інтелект, технології, маркетинг і вивчення англійської.</p>
  </section>

  <section style="padding-top:40px">
    <div class="bsearch" data-blog-search>
      <label class="bsearch-box">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <span class="sr-only">Пошук по блогу</span>
        <input type="search" name="q" placeholder="Пошук по ${posts.length} статтях: наприклад, «штучний інтелект»" autocomplete="off" enterkeyhint="search" data-bs-input>
        <kbd aria-hidden="true">/</kbd>
        <button type="button" class="bsearch-clear" aria-label="Очистити пошук" data-bs-clear hidden>×</button>
      </label>
      <p class="bsearch-status" role="status" aria-live="polite" data-bs-status hidden></p>
    </div>
    ${tags.length ? `<div class="filters" role="group" aria-label="Фільтр за темою" data-filter-group="tags" style="margin-bottom:28px">
      <button class="filter" type="button" aria-pressed="true" data-filter="">Усі</button>
      ${tags.map(t => `<button class="filter" type="button" aria-pressed="false" data-filter="${esc(t)}">#${esc(t)}</button>`).join("\n      ")}
    </div>` : ""}
    <div class="posts" data-filter-list="tags">
      ${posts.length ? posts.map(postRow).join("\n      ") : `<p class="empty">Перші статті вже в роботі.</p>`}
    </div>
    <div class="bsearch-empty" data-bs-empty hidden>
      <p><b>Нічого не знайшлося.</b> Спробуйте коротше слово або іншу форму, наприклад «сайт» замість «сайтів».</p>
      <button class="filter" type="button" data-bs-reset>Показати всі статті</button>
    </div>
  </section>`;
    return page({ head, page: "blog", body });
  }

  // ---------- список проєктів ----------
  function renderPortfolio(projects) {
    const cats = [...new Set(projects.map(p => p.category).filter(Boolean))];
    const n = projects.length;
    const word = n % 10 === 1 && n % 100 !== 11 ? "проєкт" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "проєкти" : "проєктів";
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "CollectionPage",
          name: `Портфоліо ${SITE.name}`,
          url: SITE.url + "/portfolio/",
          inLanguage: "uk",
          about: orgRef,
          mainEntity: { "@type": "ItemList", itemListElement: projects.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE.url + projectUrl(p), name: p.title })) },
        },
        crumbs([["Головна", "/"], ["Портфоліо", "/portfolio/"]]),
      ],
    }];
    const head = headHTML({ title: `Портфоліо ${SITE.name}: сайти під ключ і дизайн`, description: clip(`Приклади робіт Rodionactive: ${projects.slice(0, 5).map(p => p.title).join(", ")}. Сайти під ключ на Weblium, дизайн і переклади.`), path: "/portfolio/", jsonld });
    const body = `  <section class="article-head" style="padding-bottom:0">
    <p class="eyebrow rise">Портфоліо</p>
    <h1 class="rise" style="--d:1;font-size:var(--step-4)">Роботи</h1>
    <p class="lead rise" style="--d:2">Сайти, розроблені на Weblium, та інші проєкти. Відкрийте проєкт, щоб побачити деталі.</p>
  </section>

  <section style="padding-top:40px">
    <div class="section-head" style="margin-bottom:28px">
      ${cats.length > 1 ? `<div class="filters" role="group" aria-label="Фільтр за категорією" data-filter-group="cat">
        <button class="filter" type="button" aria-pressed="true" data-filter="">Усі</button>
        ${cats.map(c => `<button class="filter" type="button" aria-pressed="false" data-filter="${esc(c)}">${esc(c)}</button>`).join("\n        ")}
      </div>` : "<div></div>"}
      <span class="eyebrow" data-count>${n} ${word}</span>
    </div>
    <div class="grid-projects" data-filter-list="cat">
      ${projects.length ? projects.map(projectCard).join("\n      ") : `<p class="empty">Проєкти скоро з'являться.</p>`}
    </div>
  </section>`;
    return page({ head, page: "portfolio", body });
  }

  // ---------- головна: оновлюємо лише позначені блоки ----------
  function replaceBlock(html, name, content) {
    const re = new RegExp(`(<!--build:${name}-->)[\\s\\S]*?(<!--/build:${name}-->)`);
    if (!re.test(html)) throw new Error(`У index.html немає блоку build:${name}`);
    return html.replace(re, (_, a, b) => `${a}\n${content}\n${b}`);
  }

  function renderIndex(html, posts, projects) {
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", "@id": SITE.url + "/#website", name: SITE.name, url: SITE.url + "/", inLanguage: "uk", publisher: orgRef },
        {
          ...orgLD(),
          makesOffer: SERVICES.length ? SERVICES.map(x => ({ "@type": "Offer", url: SITE.url + serviceUrl(x), itemOffered: { "@type": "Service", name: x.name, description: x.description, url: SITE.url + serviceUrl(x), provider: orgRef } })) : [
            ["Розробка сайтів", "Лендінги, багатосторінкові сайти, онлайн-магазини та портфоліо на Weblium або Claude+GitHub під ключ: дизайн, верстка, інтеграції, SEO, домен."],
            ["Графічний дизайн", "Логотипи, фірмовий стиль, креативи для соцмереж, поліграфія та упаковка."],
            ["Автоматизація процесів", "Автоматизації на базі Claude: автопостинг і контент, звіти й моніторинг, обробка документів і даних, інтеграції з Gmail, Google Drive і Telegram."],
            ["Переклад", "Переклад текстів, документів, сайтів і презентацій: українська, англійська, російська."],
          ].map(([name, description]) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name, description, provider: orgRef } })),
        },
      ],
    }];
    const head = headHTML({ title: `${SITE.name} — сайти, дизайн, автоматизація, переклади`, description: SITE.description, path: "/", jsonld });
    html = replaceBlock(html, "head", head);
    html = replaceBlock(html, "header", headerHTML("home"));
    html = replaceBlock(html, "footer", footerHTML());
    html = replaceBlock(html, "home-projects", "      " + (projects.slice(0, 3).map(projectCard).join("\n      ") || `<p class="empty">Проєкти скоро з'являться.</p>`));
    html = replaceBlock(html, "home-posts", "      " + (posts.slice(0, 3).map(postRow).join("\n      ") || `<p class="empty">Перші статті вже в роботі.</p>`));
    html = html.replace(/(style\.css|main\.js)\?v=\d+/g, `$1?v=${ASSET_V}`);
    return html;
  }

  // Кінець статті: «Поділитися» і підписка на Telegram-канал
  function postEnd(p) {
    const url = SITE.url + postUrl(p);
    const u = encodeURIComponent(url), t = encodeURIComponent(p.title);
    const links = [
      ["Telegram", `https://t.me/share/url?url=${u}&text=${t}`],
      ["Threads", `https://www.threads.net/intent/post?text=${t}%20${u}`],
      ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ];
    return `<div class="post-end">
          <div class="share" aria-label="Поділитися статтею">
            <span class="share-label">Поділитися</span>
            ${links.map(([n, h]) => `<a class="share-btn" href="${h}" target="_blank" rel="noopener nofollow">${n}</a>`).join("\n            ")}
            <button class="share-btn" type="button" data-copy-link="${esc(url)}">Скопіювати посилання</button>
          </div>
          <aside class="subscribe" aria-label="Telegram-канал">
            <div>
              <p class="subscribe-title">Нові статті — у Telegram</p>
              <p class="subscribe-text">Технології, ШІ та бізнес простими словами. Кожна нова стаття одразу з'являється в каналі.</p>
            </div>
            <a class="btn" href="${SITE.channel}" target="_blank" rel="noopener">Підписатися <span class="arr">→</span></a>
          </aside>
        </div>`;
  }

  // ---------- сторінки послуг ----------
  const { SERVICES, ILLU, NICHES = [] } = SiteServices || { SERVICES: [], ILLU: {} };
  const SERVICES_UPDATED = "2026-11-19";
  const NICHES_UPDATED = "2026-11-19";
  const nicheUrl = n => `/services/rozrobka-saitiv/${n.slug}/`;
  const serviceUrl = x => `/services/${x.slug}/`;
  const serviceImg = x => `assets/img/services/${x.slug}.png`;

  function serviceCTA(title, text) {
    return `<section class="svc-cta reveal" aria-label="Замовити">
      <div>
        <p class="eyebrow">Обговоримо?</p>
        <h2>${title}</h2>
        <p>${text}</p>
      </div>
      <div class="svc-cta-actions">
        <a class="btn" href="${SITE.telegram}" target="_blank" rel="noopener">Написати в Telegram <span class="arr">→</span></a>
        <a class="link" href="${SITE.instagram}" target="_blank" rel="noopener">або в Instagram</a>
      </div>
    </section>`;
  }

  function renderService(x, posts, projects) {
    const path = serviceUrl(x);
    const works = projects.filter(x.portfolio || (() => false)).slice(0, 3);
    const related = posts.filter(p => !p.sourceId && (p.tags || []).some(t => (x.postTags || []).includes(t))).slice(0, 4);
    const others = SERVICES.filter(s => s !== x);
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "Service",
          "@id": SITE.url + path + "#service",
          name: x.h1,
          serviceType: x.name,
          description: x.description,
          url: SITE.url + path,
          image: abs(serviceImg(x)),
          provider: orgRef,
          areaServed: [{ "@type": "Country", name: "Україна" }, "Worldwide"],
          availableLanguage: ["uk", "en", "ru"],
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: x.name,
            itemListElement: x.included.map(([name, description]) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name, description } })),
          },
        },
        {
          "@type": "FAQPage",
          "@id": SITE.url + path + "#faq",
          mainEntity: x.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        },
        crumbs([["Головна", "/"], ["Послуги", "/services/"], [x.name, path]]),
      ],
    }];
    const head = headHTML({ title: `${x.seoTitle || x.title} | ${SITE.name}`, description: x.description, path, image: serviceImg(x), jsonld });
    const body = `  <nav class="crumbs rise" aria-label="Навігація"><a href="/">Головна</a><span>/</span><a href="/services/">Послуги</a><span>/</span><span aria-current="page">${esc(x.name)}</span></nav>
  <header class="svc-hero">
    <div class="svc-hero-text">
      <p class="eyebrow rise" style="--d:1">${esc(x.code)}</p>
      <h1 class="rise" style="--d:2">${esc(x.h1)}</h1>
      <p class="lead rise" style="--d:3">${esc(x.lead)}</p>
      ${x.pairs ? `<div class="pairs rise" style="--d:4">${x.pairs.map(p => `<span class="pair">${esc(p).replace("⇄", "<i>⇄</i>")}</span>`).join("")}</div>`
        : `<ul class="svc-chips rise" style="--d:4">${x.chips.map(c => `<li class="chip">${esc(c)}</li>`).join("")}</ul>`}
      <div class="svc-actions rise" style="--d:5">
        <a class="btn" href="${SITE.telegram}" target="_blank" rel="noopener">Обговорити задачу <span class="arr">→</span></a>
        <a class="btn ghost" href="#faq">Часті питання</a>
      </div>
    </div>
    <figure class="svc-illu rise" style="--d:3">${ILLU[x.illu] || ""}</figure>
  </header>

  <section class="svc-section" aria-labelledby="inc-title">
    <div class="section-head"><div><p class="eyebrow">Що входить</p><h2 id="inc-title">Що входить у послугу</h2></div></div>
    <div class="svc-grid">
      ${x.included.map(([t, d], i) => `<article class="svc-card reveal"><span class="svc-num">${String(i + 1).padStart(2, "0")}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></article>`).join("\n      ")}
    </div>
  </section>

  ${x.kinds ? `<section class="svc-section" aria-labelledby="kinds-title">
    <div class="section-head"><div><p class="eyebrow">Детальніше</p><h2 id="kinds-title">${esc(x.kinds.title)}</h2></div></div>
    <div class="svc-kinds">
      ${x.kinds.items.map(([t, d]) => `<div class="svc-kind reveal"><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("\n      ")}
    </div>
  </section>` : ""}

  ${x.compare ? `<section class="svc-section" aria-labelledby="cmp-title">
    <div class="section-head"><div><p class="eyebrow">Порівняння</p><h2 id="cmp-title">${esc(x.compare.title)}</h2></div></div>
    <p class="svc-intro">${esc(x.compare.intro)}</p>
    <div class="svc-table-wrap reveal"><table class="svc-table">
      <thead><tr>${x.compare.cols.map((c, i) => i ? `<th scope="col">${esc(c)}</th>` : `<td></td>`).join("")}</tr></thead>
      <tbody>
        ${x.compare.rows.map(r => `<tr><th scope="row">${esc(r[0])}</th>${r.slice(1).map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("\n        ")}
      </tbody>
    </table></div>
  </section>` : ""}

  <section class="svc-section" aria-labelledby="steps-title">
    <div class="section-head"><div><p class="eyebrow">Процес</p><h2 id="steps-title">Як проходить робота</h2></div></div>
    <ol class="svc-steps">
      ${x.steps.map(([t, d]) => `<li class="reveal"><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join("\n      ")}
    </ol>
  </section>

  ${x.slug === "rozrobka-saitiv" && NICHES.length ? `<section class="svc-section" aria-labelledby="niches-title">
    <div class="section-head"><div><p class="eyebrow">Галузі</p><h2 id="niches-title">Сайти для вашої галузі</h2></div></div>
    <div class="svc-kinds">
      ${NICHES.map(n => `<a class="svc-kind reveal" href="${nicheUrl(n)}"><h3>${esc(n.h1)} →</h3><p>${esc(n.chips.join(" · "))}</p></a>`).join("\n      ")}
    </div>
  </section>` : ""}

  ${works.length ? `<section class="svc-section" aria-labelledby="works-title">
    <div class="section-head"><div><p class="eyebrow">Портфоліо</p><h2 id="works-title">Приклади робіт</h2></div><a class="link" href="/portfolio/">Усі проєкти →</a></div>
    <div class="grid-projects">
      ${works.map(projectCard).join("\n      ")}
    </div>
  </section>` : ""}

  <section class="svc-section" id="faq" aria-labelledby="faq-title">
    <div class="section-head"><div><p class="eyebrow">FAQ</p><h2 id="faq-title">Часті питання</h2></div></div>
    <div class="svc-faq">
      ${x.faq.map(([q, a], i) => `<details class="reveal"${i === 0 ? " open" : ""}><summary><h3>${esc(q)}</h3><span class="plus" aria-hidden="true"></span></summary><p>${esc(a)}</p></details>`).join("\n      ")}
    </div>
  </section>

  ${related.length ? `<section class="svc-section" aria-labelledby="posts-title">
    <div class="section-head"><div><p class="eyebrow">Блог</p><h2 id="posts-title">Корисно почитати</h2></div><a class="link" href="/blog/">Усі статті →</a></div>
    <div class="posts">
      ${related.map(postRow).join("\n      ")}
    </div>
  </section>` : ""}

  ${serviceCTA(`Розкажіть про <em>задачу</em>`, "Опишіть кількома реченнями, що потрібно, — я відповім протягом дня з ідеями, вартістю і термінами.")}

  <nav class="svc-others" aria-label="Інші послуги">
    <p class="eyebrow">Інші послуги</p>
    <div>${others.map(s => `<a class="svc-other" href="${serviceUrl(s)}"><span>${esc(s.code)}</span><b>${esc(s.name)}</b><i aria-hidden="true">→</i></a>`).join("")}</div>
  </nav>`;
    return page({ head, page: "services", body });
  }

  // Сторінка «сайт для ніші»: /services/rozrobka-saitiv/<slug>/
  function renderNiche(n, projects) {
    const web = SERVICES.find(s => s.slug === "rozrobka-saitiv");
    const path = nicheUrl(n);
    const works = projects.filter(n.portfolio || (() => false)).slice(0, 3);
    const others = NICHES.filter(o => o !== n);
    const faq = [...n.faq, ...(web ? web.faq.filter(([q]) => /сам змінювати|домен|потрібно від мене/.test(q)) : [])];
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "Service",
          "@id": SITE.url + path + "#service",
          name: n.h1,
          serviceType: "Розробка сайтів",
          description: n.description,
          url: SITE.url + path,
          image: abs(web ? serviceImg(web) : SITE.image),
          provider: orgRef,
          audience: { "@type": "BusinessAudience", name: n.name },
          areaServed: [{ "@type": "Country", name: "Україна" }, "Worldwide"],
          availableLanguage: ["uk", "en", "ru"],
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: n.h1,
            itemListElement: n.blocks.map(([name, description]) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name, description } })),
          },
        },
        {
          "@type": "FAQPage",
          "@id": SITE.url + path + "#faq",
          mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        },
        crumbs([["Головна", "/"], ["Послуги", "/services/"], ["Розробка сайтів", "/services/rozrobka-saitiv/"], [n.name, path]]),
      ],
    }];
    const head = headHTML({ title: `${n.title} | ${SITE.name}`, description: n.description, path, image: web ? serviceImg(web) : SITE.image, jsonld });
    const body = `  <nav class="crumbs rise" aria-label="Навігація"><a href="/">Головна</a><span>/</span><a href="/services/">Послуги</a><span>/</span><a href="/services/rozrobka-saitiv/">Розробка сайтів</a><span>/</span><span aria-current="page">${esc(n.name)}</span></nav>
  <header class="svc-hero">
    <div class="svc-hero-text">
      <p class="eyebrow rise" style="--d:1">&lt;/&gt; WEB</p>
      <h1 class="rise" style="--d:2">${esc(n.h1)}</h1>
      <p class="lead rise" style="--d:3">${esc(n.lead)}</p>
      <ul class="svc-chips rise" style="--d:4">${n.chips.map(c => `<li class="chip">${esc(c)}</li>`).join("")}</ul>
      <div class="svc-actions rise" style="--d:5">
        <a class="btn" href="${SITE.telegram}" target="_blank" rel="noopener">Обговорити сайт <span class="arr">→</span></a>
        <a class="btn ghost" href="/instrumenty/kalkuliator-vartosti-saitu/">Порахувати вартість</a>
      </div>
    </div>
    <figure class="svc-illu rise" style="--d:3">${ILLU.web || ""}</figure>
  </header>

  <section class="svc-section" aria-labelledby="inc-title">
    <div class="section-head"><div><p class="eyebrow">Структура</p><h2 id="inc-title">Що буде на сайті</h2></div></div>
    <div class="svc-grid">
      ${n.blocks.map(([t, d], i) => `<article class="svc-card reveal"><span class="svc-num">${String(i + 1).padStart(2, "0")}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></article>`).join("\n      ")}
    </div>
  </section>

  <section class="svc-section" aria-labelledby="why-title">
    <div class="section-head"><div><p class="eyebrow">Навіщо</p><h2 id="why-title">Що дає власний сайт</h2></div></div>
    <div class="svc-kinds">
      ${n.why.map(([t, d]) => `<div class="svc-kind reveal"><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("\n      ")}
    </div>
  </section>

  ${web ? `<section class="svc-section" aria-labelledby="steps-title">
    <div class="section-head"><div><p class="eyebrow">Процес</p><h2 id="steps-title">Як проходить робота</h2></div></div>
    <ol class="svc-steps">
      ${web.steps.map(([t, d]) => `<li class="reveal"><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join("\n      ")}
    </ol>
  </section>` : ""}

  ${works.length ? `<section class="svc-section" aria-labelledby="works-title">
    <div class="section-head"><div><p class="eyebrow">Портфоліо</p><h2 id="works-title">Приклади робіт</h2></div><a class="link" href="/portfolio/">Усі проєкти →</a></div>
    <div class="grid-projects">
      ${works.map(projectCard).join("\n      ")}
    </div>
  </section>` : ""}

  <section class="svc-section" id="faq" aria-labelledby="faq-title">
    <div class="section-head"><div><p class="eyebrow">FAQ</p><h2 id="faq-title">Часті питання</h2></div></div>
    <div class="svc-faq">
      ${faq.map(([q, a], i) => `<details class="reveal"${i === 0 ? " open" : ""}><summary><h3>${esc(q)}</h3><span class="plus" aria-hidden="true"></span></summary><p>${esc(a)}</p></details>`).join("\n      ")}
    </div>
  </section>

  ${serviceCTA(`Обговоримо <em>ваш</em> сайт?`, "Напишіть кількома реченнями про ваш бізнес — я відповім протягом дня з ідеями, вартістю і термінами.")}

  <nav class="svc-others" aria-label="Сайти для інших галузей">
    <p class="eyebrow">Інші галузі</p>
    <div>${others.map(o => `<a class="svc-other" href="${nicheUrl(o)}"><span>WEB</span><b>${esc(o.name)}</b><i aria-hidden="true">→</i></a>`).join("")}<a class="svc-other" href="/services/rozrobka-saitiv/"><span>&lt;/&gt; WEB</span><b>Розробка сайтів під ключ</b><i aria-hidden="true">→</i></a></div>
  </nav>`;
    return page({ head, page: "services", body });
  }

  function renderServices(posts) {
    const path = "/services/";
    const description = "Послуги Rodionactive: розробка сайтів під ключ, графічний дизайн і фірмовий стиль, автоматизація процесів з ШІ Claude, переклади UA · EN · RU.";
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "CollectionPage",
          "@id": SITE.url + path + "#page",
          name: "Послуги",
          description,
          url: SITE.url + path,
          inLanguage: "uk",
          isPartOf: { "@id": SITE.url + "/#website" },
          mainEntity: {
            "@type": "ItemList",
            itemListElement: SERVICES.map((x, i) => ({ "@type": "ListItem", position: i + 1, url: SITE.url + serviceUrl(x), name: x.h1 })),
          },
        },
        crumbs([["Головна", "/"], ["Послуги", path]]),
      ],
    }];
    const head = headHTML({ title: `Послуги: сайти, дизайн, автоматизація | ${SITE.name}`, description, path, jsonld });
    const body = `  <header class="article-head">
    <p class="eyebrow rise">Послуги</p>
    <h1 class="rise" style="--d:1">Що я можу зробити <span style="color:var(--orange)">для вас</span></h1>
    <p class="lead rise" style="--d:2;max-width:60ch">Сайти під ключ, дизайн, автоматизація процесів з Claude і переклади трьома мовами. Оберіть послугу, щоб дізнатися, що входить, як проходить робота і відповіді на часті питання.</p>
  </header>
  <div class="svc-list">
    ${SERVICES.map((x, i) => `<a class="svc-tile reveal" href="${serviceUrl(x)}" style="--i:${i}">
      <span class="svc-tile-illu" aria-hidden="true">${(ILLU[x.illu] || "").replace(/ role="img" aria-label="[^"]*"/, "")}</span>
      <span class="svc-tile-body">
        <span class="code">${esc(x.code)}</span>
        <h2>${esc(x.h1)}</h2>
        <p>${esc(x.description)}</p>
        <span class="link">Детальніше <span class="arr">→</span></span>
      </span>
    </a>`).join("\n    ")}
  </div>
  ${serviceCTA(`Не знаєте, з чого <em>почати</em>?`, "Напишіть, яку задачу хочете вирішити, — підкажу, яка послуга підійде і скільки це коштуватиме.")}`;
    return page({ head, page: "services", body });
  }

  // ---------- розділ «Інструменти» ----------
  const { TOOLS, ILLU: TOOL_ILLU } = SiteTools || { TOOLS: [], ILLU: {} };
  const TOOLS_UPDATED = "2026-12-16";
  const toolUrl = t => `/instrumenty/${t.slug}/`;
  const toolImg = t => `assets/img/tools/${t.slug}.png`;

  function renderTool(t) {
    const path = toolUrl(t);
    const svc = SERVICES.find(s => s.slug === t.service);
    const others = TOOLS.filter(x => x !== t);
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "WebApplication",
          "@id": SITE.url + path + "#app",
          name: t.h1,
          alternateName: t.name,
          description: t.description,
          url: SITE.url + path,
          image: abs(toolImg(t)),
          applicationCategory: t.appCategory,
          operatingSystem: "Any",
          browserRequirements: "Requires JavaScript",
          inLanguage: "uk",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "UAH" },
          featureList: t.features,
          creator: orgRef,
          provider: orgRef,
        },
        {
          "@type": "FAQPage",
          "@id": SITE.url + path + "#faq",
          mainEntity: t.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        },
        crumbs([["Головна", "/"], ["Інструменти", "/instrumenty/"], [t.name, path]]),
      ],
    }];
    const head = headHTML({ title: `${t.seoTitle || t.title} | ${SITE.name}`, description: t.description, path, image: toolImg(t), jsonld });
    const body = `  <nav class="crumbs rise" aria-label="Навігація"><a href="/">Головна</a><span>/</span><a href="/instrumenty/">Інструменти</a><span>/</span><span aria-current="page">${esc(t.name)}</span></nav>
  <header class="tool-head">
    <p class="eyebrow rise" style="--d:1">${esc(t.code)} · безкоштовно</p>
    <h1 class="rise" style="--d:2">${esc(t.h1)}</h1>
    <p class="lead rise" style="--d:3">${esc(t.lead)}</p>
    <ul class="tool-feats rise" style="--d:4">${t.features.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
  </header>

  <section class="tool-app rise" style="--d:5" aria-label="${esc(t.name)}" data-tool-app="${t.app}" data-tg="${SITE.telegram}">
    <noscript><p>Щоб скористатися інструментом, увімкніть JavaScript у браузері.</p></noscript>
  </section>

  <section class="svc-section" aria-labelledby="how-title">
    <div class="section-head"><div><p class="eyebrow">Як користуватися</p><h2 id="how-title">Як це працює</h2></div></div>
    <ol class="svc-steps tool-steps">
      ${t.steps.map(([a, b]) => `<li class="reveal"><h3>${esc(a)}</h3><p>${esc(b)}</p></li>`).join("\n      ")}
    </ol>
  </section>

  <section class="svc-section tool-text" aria-label="Корисно знати">
    ${t.sections.map(([h, p]) => `<div class="reveal"><h2>${esc(h)}</h2><p>${esc(p)}</p></div>`).join("\n    ")}
  </section>

  <section class="svc-section" id="faq" aria-labelledby="faq-title">
    <div class="section-head"><div><p class="eyebrow">FAQ</p><h2 id="faq-title">Часті питання</h2></div></div>
    <div class="svc-faq">
      ${t.faq.map(([q, a], i) => `<details class="reveal"${i === 0 ? " open" : ""}><summary><h3>${esc(q)}</h3><span class="plus" aria-hidden="true"></span></summary><p>${esc(a)}</p></details>`).join("\n      ")}
    </div>
  </section>

  ${svc ? `<section class="svc-cta reveal" aria-label="Послуга">
      <div>
        <p class="eyebrow">Послуга</p>
        <h2>${esc(svc.h1)}</h2>
        <p>${esc(t.serviceText)}</p>
      </div>
      <div class="svc-cta-actions">
        <a class="btn" href="${serviceUrl(svc)}">Детальніше про послугу <span class="arr">→</span></a>
        <a class="link" href="${SITE.telegram}" target="_blank" rel="noopener">або напишіть у Telegram</a>
      </div>
    </section>` : ""}

  <nav class="svc-others" aria-label="Інші інструменти">
    <p class="eyebrow">Інші інструменти</p>
    <div>${others.map(s => `<a class="svc-other" href="${toolUrl(s)}"><span>${esc(s.code)}</span><b>${esc(s.name)}</b><i aria-hidden="true">→</i></a>`).join("")}${RATING_ON ? `<a class="svc-other" href="${RATING_PATH}"><span>РЕЙТИНГ</span><b>Рейтинг швидкості сайтів України</b><i aria-hidden="true">→</i></a>` : ""}<a class="svc-other" href="/services/"><span>ПОСЛУГИ</span><b>Сайти, дизайн, автоматизація</b><i aria-hidden="true">→</i></a></div>
  </nav>`;
    const scripts = (t.app === "qr" ? ["/assets/js/vendor/qr-code-styling.js"] : t.app === "builder" ? [`/assets/js/builder.js?v=${ASSET_V}`] : t.app === "fop" ? [`/assets/js/fop.js?v=${ASSET_V}`] : []).concat([`/assets/js/tools-app.js?v=${ASSET_V}`]);
    return page({ head, page: "tools", body, scripts });
  }

  function renderTools() {
    const path = "/instrumenty/";
    const description = "Безкоштовні інструменти: конструктор сайту-візитки, аудит сайту, документи для ФОП, QR-коди, вартість сайту, статус сервісів і індекс ринку фрілансу.";
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "CollectionPage",
          "@id": SITE.url + path + "#page",
          name: "Безкоштовні інструменти",
          description,
          url: SITE.url + path,
          inLanguage: "uk",
          isPartOf: { "@id": SITE.url + "/#website" },
          mainEntity: { "@type": "ItemList", itemListElement: TOOLS.map((t, i) => ({ "@type": "ListItem", position: i + 1, url: SITE.url + toolUrl(t), name: t.h1 })) },
        },
        crumbs([["Головна", "/"], ["Інструменти", path]]),
      ],
    }];
    const head = headHTML({ title: `Безкоштовні онлайн-інструменти для сайтів | ${SITE.name}`, description, path, jsonld });
    const body = `  <header class="article-head">
    <p class="eyebrow rise">Інструменти</p>
    <h1 class="rise" style="--d:1">Безкоштовні <span style="color:var(--orange)">інструменти</span></h1>
    <p class="lead rise" style="--d:2;max-width:60ch">Корисні інструменти для бізнесу: працюють прямо в браузері, без реєстрації й безкоштовно. Зберіть превʼю свого сайту-візитки, перевірте швидкість і SEO свого сайту, створіть QR-код, дізнайтеся вартість сайту, перевірте, чи працюють популярні сервіси, або подивіться, що зараз замовляють на ринку фрілансу.</p>
  </header>
  <div class="svc-list tool-list">
    ${TOOLS.map((t, i) => `<a class="svc-tile reveal" href="${toolUrl(t)}" style="--i:${i}">
      <span class="svc-tile-illu" aria-hidden="true">${(TOOL_ILLU[t.illu] || "").replace(/ role="img" aria-label="[^"]*"/, "")}</span>
      <span class="svc-tile-body">
        <span class="code">${esc(t.code)}</span>
        <h2>${esc(t.h1)}</h2>
        <p>${esc(t.short)}</p>
        <span class="link">Відкрити <span class="arr">→</span></span>
      </span>
    </a>`).join("\n    ")}${RATING_ON ? `
    <a class="svc-tile reveal" href="${RATING_PATH}" style="--i:${TOOLS.length}">
      <span class="svc-tile-illu" aria-hidden="true">${(TOOL_ILLU.rating || "").replace(/ role="img" aria-label="[^"]*"/, "")}</span>
      <span class="svc-tile-body">
        <span class="code">★ РЕЙТИНГ</span>
        <h2>Рейтинг швидкості сайтів України</h2>
        <p>Як швидко відкриваються на телефоні сайти банків, магазинів, доставки, медіа й держсервісів. Оновлюється щомісяця.</p>
        <span class="link">Дивитися рейтинг <span class="arr">→</span></span>
      </span>
    </a>` : ""}
  </div>
  ${serviceCTA(`Потрібно щось <em>своє</em>?`, "Калькулятор для вашого сайту, квіз чи автоматизація під ваші процеси — напишіть, і я підкажу, як це зробити.")}`;
    return page({ head, page: "tools", body });
  }


  // ---------- Rodionactive Art: колекція арт-банок ----------
  const { ART = [], UPDATED: ART_UPDATED = "", pad: artPad = n => String(n).padStart(3, "0"), files: artFiles = () => ({}), rarityColor = () => "#ffcc33" } = SiteArt || {};
  const ART_PATH = "/art/";
  const artUrl = a => `${ART_PATH}${a.slug}/`;
  const artNo = a => `#${artPad(a.num)}`;
  const artHead = () => `<link rel="modulepreload" href="/assets/js/vendor/three/three.module.min.js">
<script type="importmap">{"imports":{"three":"/assets/js/vendor/three/three.module.min.js"}}</script>
`;
  const artStyle = a => `--accent:${a.accent || "#ff2a36"};--dark:${a.dark || "#14070a"};--rarity:${rarityColor(a.rarity)}`;

  function artTile(a, i) {
    const f = artFiles(a);
    return `<a class="art-tile reveal" href="${artUrl(a)}" style="--i:${i};${artStyle(a)}">
      <span class="art-tile-stage"><img src="${f.cover}" alt="Банка ${esc(a.name)} — Rodionactive Art ${artNo(a)}" width="900" height="1240" loading="lazy"></span>
      <span class="art-tile-body">
        <span class="art-tile-meta"><span>${artNo(a)}</span><span class="art-rarity">${esc(a.rarity)}</span></span>
        <h2>${esc(a.name)}</h2>
        <p>${esc(a.kind)}</p>
      </span>
    </a>`;
  }


  // банери замовлення: банка для бренду і подарункова банка
  function artOffers() {
    const covers = ART.slice(0, 2).map((a, i) => `<img src="${artFiles(a).cover}" alt="" width="900" height="1240" loading="lazy" style="--r:${i ? 9 : -9}deg;--x:${i ? 34 : -34}px">`).join("");
    return `<section class="art-offers" aria-label="Замовити свою банку">
    <article class="art-offer art-offer-brand reveal">
      <div class="art-offer-text">
        <p class="eyebrow">Для бізнесу</p>
        <h2>Банка для вашого бренду</h2>
        <p>Кавʼярня, барбершоп, IT-компанія чи блогер — намалюю вашу банку в стилі колекції: з вашим брендом, жартами про вас і смаком, який пасує саме вам. Такий контент клієнти самі хочуть розшарити.</p>
        <ul><li>Етикетка в стилі GTA</li><li>Сторінка з 3D-банкою</li><li>Картинки для сторіз і соцмереж</li></ul>
        <a class="btn" href="${SITE.telegram}" target="_blank" rel="noopener">Обговорити в Telegram <span class="arr">→</span></a>
      </div>
      <div class="art-offer-pic art-offer-cans" aria-hidden="true">${covers}</div>
    </article>
    <article class="art-offer art-offer-gift reveal" style="--i:1">
      <div class="art-offer-text">
        <p class="eyebrow">Подарунок</p>
        <h2>Банка про людину</h2>
        <p>«Сашко Energy — 0% лінощів, 100% дедлайнів». Персональна банка з іменем, жартами й смаком про того, кого вітаєте: на день народження, для колеги чи всієї команди.</p>
        <ul><li>Імʼя та жарти про людину</li><li>Сторінка з 3D-банкою</li><li>Картинка для сторіз</li></ul>
        <a class="btn" href="${SITE.telegram}" target="_blank" rel="noopener">Замовити подарунок <span class="arr">→</span></a>
      </div>
      <div class="art-offer-pic" aria-hidden="true">
        <div class="gift-can"><span class="gift-bow"><i></i><i></i></span><span class="gift-label"><small>Rodionactive Art</small><b>САШКО</b><em>ENERGY</em><span>0% лінощів</span></span></div>
      </div>
    </article>
  </section>`;
  }

  function renderArtGallery() {
    const path = ART_PATH;
    const description = "Rodionactive Art — колекція цифрових арт-обʼєктів: банки напоїв у стилі GTA з пародіями на відомі бренди. Кожну банку можна покрутити в 3D і поділитися в Instagram-сторіз.";
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "CollectionPage",
          "@id": SITE.url + path + "#page",
          name: "Rodionactive Art — колекція арт-банок",
          description,
          url: SITE.url + path,
          inLanguage: "uk",
          isPartOf: { "@id": SITE.url + "/#website" },
          mainEntity: { "@type": "ItemList", itemListElement: ART.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: SITE.url + artUrl(a), name: `${a.name} ${artNo(a)}` })) },
        },
        crumbs([["Головна", "/"], ["Rodionactive Art", path]]),
      ],
    }];
    const first = ART[0];
    const head = headHTML({ title: `Rodionactive Art — колекція арт-банок у стилі GTA | ${SITE.name}`, description, path, image: first ? artFiles(first).og : undefined, jsonld });
    const next = ART.length + 1;
    const body = `  <header class="article-head art-head">
    <p class="eyebrow rise">Rodionactive Art</p>
    <h1 class="rise" style="--d:1">Колекція <span style="color:var(--orange)">арт-банок</span></h1>
    <p class="lead rise" style="--d:2;max-width:60ch">Цифрові арт-обʼєкти в стилі GTA: кожна банка — жартівлива пародія на відомий бренд зі своїм смаком, складом і побічними ефектами. Банки пронумеровані, їх можна покрутити в 3D і поділитися в Instagram-сторіз.</p>
  </header>
  <div class="art-grid">
    ${ART.map(artTile).join("\n    ")}
    <div class="art-tile art-tile-soon reveal" style="--i:${ART.length}" aria-label="Наступна банка готується">
      <span class="art-tile-stage"><span class="art-soon-can" aria-hidden="true">?</span></span>
      <span class="art-tile-body">
        <span class="art-tile-meta"><span>#${artPad(next)}</span><span class="art-rarity">Скоро</span></span>
        <h2>Наступна банка</h2>
        <p>Готується. Стежте в <a class="link" href="${SITE.instagram}" target="_blank" rel="noopener">Instagram</a>.</p>
      </span>
    </div>
  </div>
  ${artOffers()}
  <p class="art-disclaimer">Усі банки — вигадані арт-обʼєкти й пародії. Вони не є продукцією, рекламою чи офіційним дизайном брендів, які пародіюють, і не продаються.</p>`;
    return page({ head, page: "art", body });
  }

  function renderArtItem(a) {
    const path = artUrl(a), f = artFiles(a);
    const description = clip(`${a.name} ${artNo(a)} — ${a.kind}. ${a.tagline} Арт-банка з колекції Rodionactive Art: покрути в 3D і поділись у сторіз.`);
    const others = ART.filter(x => x !== a);
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "VisualArtwork",
          "@id": SITE.url + path + "#art",
          name: `${a.name} — Rodionactive Art ${artNo(a)}`,
          description: `${a.tagline} ${a.taste.join(" ")}`,
          url: SITE.url + path,
          image: abs(f.cover),
          artform: "Цифровий 3D-арт-обʼєкт",
          artMedium: "Цифрова ілюстрація, 3D",
          dateCreated: a.date,
          inLanguage: "uk",
          isPartOf: { "@id": SITE.url + ART_PATH + "#page" },
          position: a.num,
          creator: orgRef,
          copyrightHolder: orgRef,
          copyrightYear: Number(String(a.date).slice(0, 4)),
        },
        crumbs([["Головна", "/"], ["Rodionactive Art", ART_PATH], [a.name, path]]),
      ],
    }];
    const data = { num: a.num, slug: a.slug, name: a.name, kind: a.kind, rarity: a.rarity, rarityColor: rarityColor(a.rarity), accent: a.accent, dark: a.dark, label: f.label };
    const extra = artHead() + `<link rel="preload" href="${f.label}" as="image">
<script type="module" src="/assets/js/art-page.js?v=${ASSET_V}"></script>
`;
    const head = headHTML({ title: `${a.name} ${artNo(a)} — ${a.kind} | Rodionactive Art`, description, path, image: f.og, jsonld, extra });
    const list = (title, items) => `<div class="art-block reveal"><h2>${title}</h2><ul>${items.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
    const body = `  <nav class="crumbs rise" aria-label="Навігація"><a href="/">Головна</a><span>/</span><a href="${ART_PATH}">Rodionactive Art</a><span>/</span><span aria-current="page">${esc(a.name)}</span></nav>
  <section class="art-hero" style="${artStyle(a)}">
    <div class="art-stage rise" data-art-stage>
      <img class="art-stage-img" src="${f.cover}" alt="Банка ${esc(a.name)} — Rodionactive Art ${artNo(a)}" width="900" height="1240">
      <span class="art-hint" aria-hidden="true">↻ Покрути банку</span>
    </div>
    <div class="art-info">
      <p class="art-tile-meta rise" style="--d:1"><span>Rodionactive Art ${artNo(a)}</span><span class="art-rarity">${esc(a.rarity)}</span></p>
      <h1 class="rise" style="--d:2">${esc(a.name)}</h1>
      <p class="art-kind rise" style="--d:3">${esc(a.kind)}</p>
      <p class="lead rise" style="--d:4">${esc(a.tagline)}</p>
      <div class="art-actions rise" style="--d:5">
        <button class="btn art-story-btn" type="button" data-story><b>Розмістити в сторіз</b> <span class="arr">→</span></button>
        <p>Картинка 1080×1920 з банкою й авторським підписом — для Instagram-історії.</p>
      </div>
      <dl class="art-facts rise" style="--d:6">
        <div><dt>Номер</dt><dd>${artNo(a)}</dd></div>
        <div><dt>Рідкість</dt><dd>${esc(a.rarity)}</dd></div>
        <div><dt>Обʼєм</dt><dd>330 мл</dd></div>
        <div><dt>Дата</dt><dd>${String(a.date).split("-").reverse().join(".")}</dd></div>
      </dl>
    </div>
  </section>

  <section class="art-text" aria-label="Опис напою">
    <div class="art-block art-taste reveal"><h2>Смак</h2>${a.taste.map(p => `<p>${esc(p)}</p>`).join("")}</div>
    ${list("Склад", a.ingredients)}
    ${list("Властивості та побічні ефекти", a.effects)}
  </section>

  <p class="art-disclaimer">${esc(a.name)} — вигаданий арт-обʼєкт і пародія${a.parodyOf ? ` на ${esc(a.parodyOf)}` : ""}. Не є продукцією, рекламою чи офіційним дизайном бренду. © ${String(a.date).slice(0, 4)} Rodionactive Art.</p>

  <nav class="svc-others" aria-label="Колекція">
    <p class="eyebrow">Колекція</p>
    <div>${others.map(x => `<a class="svc-other" href="${artUrl(x)}"><span>${artNo(x)}</span><b>${esc(x.name)}</b><i aria-hidden="true">→</i></a>`).join("")}<a class="svc-other" href="${ART_PATH}"><span>ГАЛЕРЕЯ</span><b>Усі банки Rodionactive Art</b><i aria-hidden="true">→</i></a></div>
  </nav>

  <dialog class="art-dialog" data-story-dialog aria-label="Картинка для сторіз">
    <img alt="Картинка для Instagram-сторіз: ${esc(a.name)}" width="1080" height="1920">
    <div class="art-dialog-side">
      <h2>Готово для сторіз</h2>
      <p class="art-dialog-share">Натисніть «Поділитися» і виберіть Instagram → Історія.</p>
      <p class="art-dialog-save">Збережіть картинку і додайте її в Instagram-історію з галереї.</p>
      <button class="btn" type="button" data-share>Поділитися <span class="arr">→</span></button>
      <a class="btn ghost" data-save href="#">Зберегти картинку</a>
      <button class="link art-dialog-close" type="button" data-close>Закрити</button>
    </div>
  </dialog>
  <script type="application/json" id="art-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
    return page({ head, page: "art", body });
  }

  // ---------- рейтинг швидкості сайтів України (дані: data/rating/latest.json) ----------
  const RATING_PATH = "/reitynh-saitiv/";
  let RATING_ON = false; // чи є дані рейтингу в поточній збірці (для посилань з інших сторінок)
  const RATING_IMG = "assets/img/rating-og.png";
  const MONTHS_NOM = ["січень", "лютий", "березень", "квітень", "травень", "червень", "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"];
  const ratingMonth = m => { const [y, mo] = String(m || "").split("-").map(Number); return y && mo ? `${MONTHS_NOM[mo - 1]} ${y}` : ""; };
  const sec = ms => typeof ms === "number" ? (ms / 1000).toFixed(1).replace(".", ",") + " с" : "—";
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  const tone = v => typeof v !== "number" ? "" : v >= 90 ? "good" : v >= 50 ? "mid" : "bad";
  const auditLink = u => `/instrumenty/audyt-saitu/?url=${encodeURIComponent(u)}`;
  const avg = xs => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0;
  const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? b : c; };

  function ratingStats(r) {
    const ok = (r.sites || []).filter(s => s.ok && typeof s.perf === "number")
      .sort((a, b) => b.perf - a.perf || (a.lcp ?? 1e9) - (b.lcp ?? 1e9));
    ok.forEach((s, i) => { s.rank = i + 1; });
    const cats = [...new Set(ok.map(s => s.cat))].map(cat => {
      const xs = ok.filter(s => s.cat === cat);
      return { cat, n: xs.length, avg: avg(xs.map(s => s.perf)), leader: xs[0], last: xs[xs.length - 1] };
    }).sort((a, b) => b.avg - a.avg);
    const lcps = ok.map(s => s.lcp).filter(x => typeof x === "number").sort((a, b) => a - b);
    return {
      ok, cats,
      failed: (r.sites || []).filter(s => !s.ok || typeof s.perf !== "number"),
      avgPerf: avg(ok.map(s => s.perf)),
      green: ok.filter(s => s.perf >= 90).length,
      red: ok.filter(s => s.perf < 50).length,
      medLcp: lcps.length ? lcps[Math.floor(lcps.length / 2)] : null,
      fastLcp: ok.filter(s => typeof s.lcp === "number" && s.lcp <= 2500).length,
    };
  }

  const RATING_FAQ = [
    ["Як складається рейтинг швидкості сайтів?", "Головну сторінку кожного сайту тричі перевіряє Google Lighthouse через PageSpeed Insights у режимі мобільного телефону, і в рейтинг іде медіанний результат. Сайти впорядковано за оцінкою швидкості від 0 до 100, а за однакової оцінки вище той, у якого швидше з'являється головний вміст (LCP)."],
    ["Чому перевіряється саме мобільна версія?", "Більшість відвідувачів в Україні заходить із телефону, і Google оцінює сайти для пошуку переважно за мобільною версією. Lighthouse імітує телефон середнього класу з повільним мобільним інтернетом, тому оцінки нижчі, ніж на комп'ютері, — але саме так сайт бачить значна частина клієнтів."],
    ["Чому деяких відомих сайтів немає в рейтингу?", "Перевірка виконується з серверів Google за межами України. Частина сайтів, особливо державних, блокує такі запити або не відкривається з-за кордону — їх перелічено окремо внизу сторінки. Список сайтів поступово розширюється."],
    ["Наскільки точні оцінки?", "Це лабораторне вимірювання: оцінка залежить від навантаження на сервер сайту й мережі в момент тесту і може коливатися на кілька балів. Саме тому кожен сайт перевіряється тричі й береться медіана. Реальна швидкість для конкретного відвідувача може відрізнятися."],
    ["Як часто оновлюється рейтинг?", "Щомісяця, на початку місяця. Біля кожного сайту показано, як змінилася його оцінка порівняно з попереднім рейтингом."],
    ["Як перевірити свій сайт так само?", "Скористайтеся безкоштовним аудитом сайту на Rodionactive: той самий движок Google Lighthouse, оцінки швидкості, SEO, доступності та якості й зрозумілий список того, що виправити."],
  ];

  function renderRating(r) {
    const path = RATING_PATH, st = ratingStats(r), label = ratingMonth(r.month);
    const title = `Рейтинг швидкості сайтів — ${label}`;
    const description = clip(`Наскільки швидко відкриваються на телефоні сайти банків, магазинів, доставки, медіа й держсервісів. ${st.ok.length} сайтів, оцінки Google Lighthouse, ${label}. Оновлюється щомісяця.`, 160);
    const top = st.ok.slice(0, 10), bottom = st.ok.slice(-10).reverse();
    const date = (r.generated || "").slice(0, 10);
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "Dataset",
          "@id": SITE.url + path + "#dataset",
          name: "Рейтинг швидкості сайтів України",
          description: `Щомісячні оцінки Google Lighthouse (мобільна версія) для ${st.ok.length} відомих українських сайтів: швидкість, SEO, доступність, якість, Core Web Vitals.`,
          url: SITE.url + path,
          inLanguage: "uk",
          isAccessibleForFree: true,
          license: "https://creativecommons.org/licenses/by/4.0/",
          creator: orgRef,
          dateModified: date,
          temporalCoverage: r.month,
          spatialCoverage: { "@type": "Country", name: "Україна" },
          variableMeasured: ["Оцінка швидкості Lighthouse", "Largest Contentful Paint", "SEO", "Доступність", "Найкращі практики"],
          distribution: { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: SITE.url + "/data/rating/latest.json" },
        },
        {
          "@type": "ItemList",
          "@id": SITE.url + path + "#top",
          name: `Найшвидші сайти України — ${label}`,
          itemListElement: top.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.name, url: s.url })),
        },
        {
          "@type": "FAQPage",
          "@id": SITE.url + path + "#faq",
          mainEntity: RATING_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        },
        crumbs([["Головна", "/"], ["Інструменти", "/instrumenty/"], ["Рейтинг швидкості сайтів", path]]),
      ],
    }];
    const head = headHTML({ title: `${title} | ${SITE.name}`, description, path, image: RATING_IMG, jsonld });
    const delta = s => typeof s.prev !== "number" ? `<span class="rt-d new" title="Немає даних за попередній місяць">—</span>`
      : s.perf === s.prev ? `<span class="rt-d">0</span>`
      : `<span class="rt-d ${s.perf > s.prev ? "up" : "down"}" title="Попередній місяць: ${s.prev}">${s.perf > s.prev ? "▲" : "▼"} ${Math.abs(s.perf - s.prev)}</span>`;
    const badge = v => `<b class="rt-s ${tone(v)}">${typeof v === "number" ? v : "—"}</b>`;
    const mini = (s, i) => `<li><span class="rt-n">${i + 1}</span><span class="rt-site"><b>${esc(s.name)}</b><small>${esc(host(s.url))} · ${esc(s.cat)}</small></span>${badge(s.perf)}</li>`;
    const body = `  <nav class="crumbs rise" aria-label="Навігація"><a href="/">Головна</a><span>/</span><a href="/instrumenty/">Інструменти</a><span>/</span><span aria-current="page">Рейтинг швидкості сайтів</span></nav>
  <header class="tool-head">
    <p class="eyebrow rise" style="--d:1">РЕЙТИНГ · ${esc(label)}</p>
    <h1 class="rise" style="--d:2">Рейтинг швидкості сайтів <span style="color:var(--orange)">України</span></h1>
    <p class="lead rise" style="--d:3;max-width:62ch">Як швидко відкриваються на телефоні сайти, якими щодня користуються українці: банки, магазини, доставка, медіа, держсервіси. ${st.ok.length} ${plural(st.ok.length, "сайт", "сайти", "сайтів")} у ${st.cats.length} категоріях, оцінки Google Lighthouse. Оновлюється щомісяця.</p>
  </header>

  <section class="rt-kpis rise" style="--d:4" aria-label="Підсумки">
    <div><b>${st.ok.length}</b><span>${plural(st.ok.length, "сайт перевірено", "сайти перевірено", "сайтів перевірено")}</span></div>
    <div><b class="${tone(st.avgPerf)}">${st.avgPerf}<small>/100</small></b><span>середня оцінка швидкості</span></div>
    <div><b class="good">${st.green}</b><span>${plural(st.green, "сайт має", "сайти мають", "сайтів мають")} «зелену» оцінку 90+</span></div>
    <div><b>${sec(st.medLcp)}</b><span>медіанний час до появи головного вмісту (норма Google — до 2,5 с)</span></div>
  </section>

  <section class="svc-section rt-tops" aria-label="Лідери й аутсайдери">
    <div class="reveal"><h2>Найшвидші</h2><ol class="rt-mini">${top.map(mini).join("")}</ol></div>
    <div class="reveal"><h2>Найповільніші</h2><ol class="rt-mini slow">${bottom.map((s, i) => mini(s, i).replace(`<span class="rt-n">${i + 1}</span>`, `<span class="rt-n">${s.rank}</span>`)).join("")}</ol></div>
  </section>

  <section class="svc-section" aria-labelledby="rt-cats-title">
    <div class="section-head"><div><p class="eyebrow">Категорії</p><h2 id="rt-cats-title">Хто швидший: за галузями</h2></div></div>
    <div class="rt-cats">
      ${st.cats.map(c => `<div class="reveal"><p class="rt-cat-name">${esc(c.cat)}</p><b class="rt-cat-avg ${tone(c.avg)}">${c.avg}</b><p class="rt-cat-meta">середня оцінка · ${c.n} ${plural(c.n, "сайт", "сайти", "сайтів")}</p><p class="rt-cat-lead">Лідер: <b>${esc(c.leader.name)}</b> (${c.leader.perf})</p></div>`).join("\n      ")}
    </div>
  </section>

  <section class="svc-section" id="tablytsia" aria-labelledby="rt-table-title">
    <div class="section-head"><div><p class="eyebrow">Повний рейтинг</p><h2 id="rt-table-title">Усі сайти</h2></div></div>
    <div class="rt-filter" role="group" aria-label="Категорія">
      <button type="button" data-cat="" aria-pressed="true">Усі</button>${st.cats.slice().sort((a, b) => a.cat.localeCompare(b.cat, "uk")).map(c => `<button type="button" data-cat="${esc(c.cat)}" aria-pressed="false">${esc(c.cat)}</button>`).join("")}
    </div>
    <div class="rt-wrap">
      <table class="rt-table">
        <thead><tr>
          <th scope="col" data-sort="rank" aria-sort="ascending">#</th>
          <th scope="col">Сайт</th>
          <th scope="col" data-sort="perf">Швидкість</th>
          <th scope="col" data-sort="lcp" title="Largest Contentful Paint — час до появи головного вмісту">Головний вміст</th>
          <th scope="col" data-sort="seo">SEO</th>
          <th scope="col" data-sort="a11y">Доступність</th>
          <th scope="col" data-sort="bp">Якість</th>
          <th scope="col" data-sort="delta" title="Зміна оцінки швидкості порівняно з попереднім рейтингом">За місяць</th>
          <th scope="col"><span class="sr-only">Перевірити</span></th>
        </tr></thead>
        <tbody>
${st.ok.map(s => `          <tr data-cat="${esc(s.cat)}" data-rank="${s.rank}" data-perf="${s.perf}" data-lcp="${s.lcp ?? 999999}" data-seo="${s.seo ?? -1}" data-a11y="${s.a11y ?? -1}" data-bp="${s.bp ?? -1}" data-delta="${typeof s.prev === "number" ? s.perf - s.prev : -999}">
            <td class="rt-n">${s.rank}</td>
            <td class="rt-site"><b>${esc(s.name)}</b><small>${esc(host(s.url))} · ${esc(s.cat)}</small></td>
            <td>${badge(s.perf)}</td>
            <td class="rt-lcp ${s.lcp <= 2500 ? "good" : s.lcp <= 4000 ? "mid" : "bad"}">${sec(s.lcp)}</td>
            <td>${badge(s.seo)}</td>
            <td>${badge(s.a11y)}</td>
            <td>${badge(s.bp)}</td>
            <td>${delta(s)}</td>
            <td><a class="rt-check" href="${auditLink(s.url)}" aria-label="Перевірити ${esc(s.name)} аудитом">Аудит →</a></td>
          </tr>`).join("\n")}
        </tbody>
      </table>
    </div>
    <p class="rt-note">Оцінки 90–100 — добре, 50–89 — потребує уваги, нижче 50 — погано. Головний вміст (LCP): до 2,5 с — добре, понад 4 с — погано. Дані перевірки: ${esc(fmtDate(date))}${r.lighthouse ? `, Lighthouse ${esc(r.lighthouse)}` : ""}.</p>
    ${st.failed.length ? `<details class="rt-failed"><summary>Не вдалося перевірити: ${st.failed.length} ${plural(st.failed.length, "сайт", "сайти", "сайтів")}</summary><p>Ці сайти не відкрилися для перевірки з серверів Google (блокують автоматичні запити, недоступні з-за кордону або відповідали надто довго), тому в рейтинг не потрапили:</p><p>${st.failed.map(s => `${esc(s.name)} (${esc(host(s.url))})`).join(", ")}.</p></details>` : ""}
  </section>

  <section class="svc-cta reveal" aria-label="Перевірити свій сайт">
    <div>
      <p class="eyebrow">Ваш сайт</p>
      <h2>А як швидко відкривається <em>ваш</em> сайт?</h2>
      <p>Той самий движок Google Lighthouse: оцінки швидкості, SEO й мобільної версії за 30 секунд і конкретні поради, що виправити. Безкоштовно.</p>
    </div>
    <div class="svc-cta-actions">
      <a class="btn" href="/instrumenty/audyt-saitu/">Перевірити свій сайт <span class="arr">→</span></a>
      <a class="link" href="${SITE.telegram}" target="_blank" rel="noopener">або замовити пришвидшення в Telegram</a>
    </div>
  </section>

  <section class="svc-section tool-text" aria-label="Методика">
    <div class="reveal"><h2>Як ми вимірюємо</h2><p>Головну сторінку кожного сайту перевіряє Google Lighthouse через PageSpeed Insights у режимі мобільного телефону: емуляція смартфона середнього класу й повільного мобільного інтернету. Кожен сайт перевіряється ${r.runs || 3} рази, у рейтинг іде медіанний результат. Сайти впорядковано за оцінкою швидкості; за однакової оцінки вище той, у кого швидше з'являється головний вміст.</p></div>
    <div class="reveal"><h2>Що означають показники</h2><p>Швидкість — зведена оцінка Lighthouse від 0 до 100: як швидко сторінка показує вміст, чи не «стрибає» під час завантаження і чи не гальмує на натискання. Головний вміст (Largest Contentful Paint) — за скільки секунд з'являється найбільший елемент першого екрана; Google вважає нормою до 2,5 секунди. SEO, доступність і якість — технічні перевірки тієї ж сторінки.</p></div>
    <div class="reveal"><h2>Незалежність</h2><p>Рейтинг складає Rodionactive автоматично за публічними даними Google; компанії зі списку не платять за участь і не впливають на результати. Перевірки виконуються з-за кордону, тож деякі сайти недоступні для тесту. Хочете додати сайт до рейтингу або помітили помилку — напишіть у Telegram.</p></div>
  </section>

  <section class="svc-section" id="faq" aria-labelledby="faq-title">
    <div class="section-head"><div><p class="eyebrow">FAQ</p><h2 id="faq-title">Часті питання</h2></div></div>
    <div class="svc-faq">
      ${RATING_FAQ.map(([q, a], i) => `<details class="reveal"${i === 0 ? " open" : ""}><summary><h3>${esc(q)}</h3><span class="plus" aria-hidden="true"></span></summary><p>${esc(a)}</p></details>`).join("\n      ")}
    </div>
  </section>

  <nav class="svc-others" aria-label="Інструменти">
    <p class="eyebrow">Інструменти</p>
    <div>${TOOLS.slice(0, 4).map(s => `<a class="svc-other" href="${toolUrl(s)}"><span>${esc(s.code)}</span><b>${esc(s.name)}</b><i aria-hidden="true">→</i></a>`).join("")}</div>
  </nav>`;
    return page({ head, page: "tools", body, scripts: [`/assets/js/rating.js?v=${ASSET_V}`] });
  }

  // ---------- Англійська щодня (дані: data/english/days/<дата>.json) ----------
  const EN_PATH = "/anhliiska-shchodnia/";
  const EN_IMG = "assets/img/english-og.png";
  const WEEKDAYS = ["неділя", "понеділок", "вівторок", "середа", "четвер", "пʼятниця", "субота"];
  const kyivToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kiev", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const dayLabel = d => { const [y, m, dd] = d.split("-").map(Number); return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]}, ${dd} ${MONTHS[m - 1]}`; };
  const POS_UK = { noun: "іменник", verb: "дієслово", adjective: "прикметник", adverb: "прислівник", "phrasal verb": "фразове дієслово", preposition: "прийменник", conjunction: "сполучник" };

  // та сама розмітка, що й у assets/js/english.js (оновлення опівночі в браузері)
  function enWords(day) {
    return day.words.map(w => `<article class="en-card">
        <div class="en-top"><h3 lang="en">${esc(w.word)}</h3><span class="en-lvl">${esc(w.level)}</span></div>
        <p class="en-ipa"><span lang="en">${esc(w.ipa)}</span> · ${esc(POS_UK[w.pos] || w.pos)} <button type="button" class="en-say" data-say="${esc(w.word)}" aria-label="Послухати вимову: ${esc(w.word)}">🔊</button></p>
        <p class="en-uk">${esc(w.uk)}</p>
        <p class="en-ex"><span lang="en">${esc(w.example)}</span><em>${esc(w.example_uk)}</em></p>
      </article>`).join("\n      ");
  }
  function enPhrases(day) {
    return day.phrases.map(p => `<article class="en-card en-phrase">
        <div class="en-top"><h3 lang="en">${esc(p.phrase)}</h3><span class="en-lvl">${esc(p.level)}</span></div>
        <p class="en-uk">${esc(p.uk)} <button type="button" class="en-say" data-say="${esc(p.phrase)}" aria-label="Послухати вимову">🔊</button></p>
        <p class="en-use">${esc(p.usage)}</p>
        <p class="en-ex"><span lang="en">${esc(p.example)}</span><em>${esc(p.example_uk)}</em></p>
      </article>`).join("\n      ");
  }

  function renderEnglish(E, date, isArchive) {
    const day = E.days[date];
    const path = isArchive ? `${EN_PATH}${date}/` : EN_PATH;
    const [y, m, d] = date.split("-").map(Number);
    const full = `${d} ${MONTHS[m - 1]} ${y}`;
    const title = isArchive ? `Англійська на ${full}: 5 слів і 5 висловів з перекладом` : "Англійська щодня: 5 слів і 5 висловів";
    const words = day.words.map(w => w.word).join(", ");
    const description = clip(isArchive
      ? `Слова дня ${full}: ${words}. Плюс 5 розмовних висловів з перекладом, транскрипцією і прикладами.`
      : `Щодня опівночі — 5 корисних англійських слів і 5 розмовних висловів з перекладом, транскрипцією і прикладами. Сьогодні: ${words}.`, 160);
    const past = E.dates.filter(x => x !== date && x <= kyivToday()).slice(-30).reverse();
    const jsonld = [{
      "@context": "https://schema.org",
      "@graph": [
        orgLD(),
        {
          "@type": "DefinedTermSet",
          "@id": SITE.url + path + "#words",
          name: `Англійські слова дня — ${full}`,
          inLanguage: ["en", "uk"],
          hasDefinedTerm: day.words.map(w => ({ "@type": "DefinedTerm", name: w.word, description: w.uk, inDefinedTermSet: SITE.url + path + "#words" })),
        },
        crumbs(isArchive ? [["Головна", "/"], ["Англійська щодня", EN_PATH], [full, path]] : [["Головна", "/"], ["Англійська щодня", EN_PATH]]),
      ],
    }];
    const head = headHTML({ title: `${title} | ${SITE.name}`, description, path, image: EN_IMG, jsonld });
    const body = `  <nav class="crumbs rise" aria-label="Навігація"><a href="/">Головна</a><span>/</span>${isArchive ? `<a href="${EN_PATH}">Англійська щодня</a><span>/</span><span aria-current="page">${esc(full)}</span>` : `<span aria-current="page">Англійська щодня</span>`}</nav>
  <header class="tool-head">
    <p class="eyebrow rise" style="--d:1">АНГЛІЙСЬКА ЩОДНЯ · <span data-en-label>${esc(dayLabel(date))}</span></p>
    <h1 class="rise" style="--d:2">${isArchive ? `Англійська на ${esc(full)}` : `Англійська <span style="color:var(--orange)">щодня</span>`}</h1>
    <p class="lead rise" style="--d:3;max-width:60ch">${isArchive ? "Слова й вислови цього дня з перекладом, транскрипцією і прикладами. Нові — щодня опівночі на головній сторінці розділу." : "Щодня опівночі — 5 корисних слів і 5 розмовних висловів з перекладом, транскрипцією та прикладами. Від простіших до складніших: кожен знайде щось нове. 5 хвилин на день — і за місяць у вас +300 фраз."}</p>
  </header>

  <section class="en" data-en${isArchive ? ' data-en-archive' : ""} data-date="${date}" aria-label="Слова й вислови дня">
    <div class="en-bar">
      <label class="en-quiz"><input type="checkbox" data-en-quiz> Перевір себе <small>(сховати переклад)</small></label>
      ${isArchive ? `<a class="link" href="${EN_PATH}">Слова на сьогодні →</a>` : `<p class="en-next" data-en-next hidden>Нові слова через <b data-en-timer>—</b></p>`}
    </div>
    <h2 class="en-h">5 слів дня</h2>
    <div class="en-grid" data-en-words>
      ${enWords(day)}
    </div>
    <h2 class="en-h">5 висловів дня</h2>
    <div class="en-grid" data-en-phrases>
      ${enPhrases(day)}
    </div>
  </section>

  ${past.length ? `<section class="svc-section" aria-labelledby="en-archive-title">
    <div class="section-head"><div><p class="eyebrow">Архів</p><h2 id="en-archive-title">Попередні дні</h2></div></div>
    <ul class="en-archive">${past.map(x => `<li><a href="${EN_PATH}${x}/"><b>${esc(dayLabel(x))}</b><span lang="en">${esc((E.days[x] ? E.days[x].words.map(w => w.word).join(", ") : ""))}</span></a></li>`).join("")}</ul>
  </section>` : ""}

  <section class="svc-section tool-text" aria-label="Як це працює">
    <div class="reveal"><h2>Як займатися</h2><p>Прочитайте слова й вислови вголос — кнопка 🔊 підкаже вимову. Потім увімкніть «Перевір себе»: переклад сховається, і ви перевірите, що запам'ятали (натисніть на картку, щоб побачити відповідь). Спробуйте скласти власне речення з кожним словом — так воно запам'ятається найкраще.</p></div>
    <div class="reveal"><h2>Що за рівні A2, B1, B2</h2><p>Це рівні за загальноєвропейською шкалою: A2 — базові повсякденні слова, B1 — впевнене спілкування на звичні теми, B2 — вільніша мова для роботи й складніших розмов. Щодня — два простіших слова, два середніх і одне складніше.</p></div>
  </section>

  <section class="svc-cta reveal" aria-label="Переклад">
    <div>
      <p class="eyebrow">Потрібна допомога з англійською?</p>
      <h2>Переклад текстів і <em>документів</em></h2>
      <p>Перекладаю між українською, англійською та російською: тексти, документи, сайти й презентації.</p>
    </div>
    <div class="svc-cta-actions">
      <a class="btn" href="/services/pereklady/">Детальніше про переклад <span class="arr">→</span></a>
      <a class="link" href="${SITE.telegram}" target="_blank" rel="noopener">або напишіть у Telegram</a>
    </div>
  </section>`;
    return page({ head, page: "english", body, scripts: [`/assets/js/english.js?v=${ASSET_V}`] });
  }

  // ---------- переадресації зі сторінок, яких більше немає ----------
  // GitHub Pages не вміє серверних редиректів, тож на старій адресі лишається легка сторінка,
  // яка одразу веде на нову (Google трактує миттєвий meta refresh як переадресацію).
  const REDIRECTS = {
    "/instrumenty/kalkuliator-avtomatyzatsii/": "/services/avtomatyzatsiia-z-claude/", // калькулятор рутини прибрано 25.11.2026
  };
  function redirectPage(from, to) {
    return `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<title>Сторінку перенесено | ${SITE.name}</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${SITE.url}${to}">
<meta http-equiv="refresh" content="0; url=${to}">
<script>location.replace(${JSON.stringify(to)} + location.hash);</script>
</head>
<body>
<p>Сторінку перенесено: <a href="${to}">${SITE.url}${to}</a></p>
</body>
</html>
`;
  }

  // ---------- sitemap і RSS ----------
  function sitemap(posts, projects, rating, enToday) {
    const latest = (list, k = "date") => list.map(x => x.updated || x[k] || "").sort().pop() || "";
    const all = [
      ["/", latest([...posts, ...projects]), "weekly", "1.0"],
      ["/blog/", latest(posts), "weekly", "0.9"],
      ["/portfolio/", latest(projects), "monthly", "0.8"],
      ["/services/", SERVICES_UPDATED, "monthly", "0.9"],
      ["/instrumenty/", TOOLS_UPDATED, "monthly", "0.8"],
      ...TOOLS.map(t => [toolUrl(t), TOOLS_UPDATED, "monthly", "0.8", toolImg(t)]),
      ...(ART.length ? [[ART_PATH, ART_UPDATED, "monthly", "0.7", artFiles(ART[0]).og]] : []),
      ...ART.map(a => [artUrl(a), a.date, "yearly", "0.6", artFiles(a).cover]),
      ...(rating ? [[RATING_PATH, (rating.generated || "").slice(0, 10), "monthly", "0.9", RATING_IMG]] : []),
      ...(enToday ? [[EN_PATH, enToday, "daily", "0.8", EN_IMG]] : []),
      ...SERVICES.map(x => [serviceUrl(x), SERVICES_UPDATED, "monthly", "0.9", serviceImg(x)]),
      ...NICHES.map(n => [nicheUrl(n), NICHES_UPDATED, "monthly", "0.8"]),
      ...posts.map(p => [postUrl(p), p.updated || p.date, "monthly", "0.7", p.cover]),
      ...projects.map(p => [projectUrl(p), p.updated || p.date, "yearly", "0.6", p.cover]),
    ];
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${all.map(([loc, mod, freq, pr, img]) => `  <url>
    <loc>${xml(SITE.url + loc)}</loc>${mod ? `\n    <lastmod>${xml(mod)}</lastmod>` : ""}
    <changefreq>${freq}</changefreq>
    <priority>${pr}</priority>${img ? `\n    <image:image><image:loc>${xml(abs(img))}</image:loc></image:image>` : ""}
  </url>`).join("\n")}
</urlset>
`;
  }

  function feed(posts, md) {
    const items = posts.slice(0, 30);
    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
  <title>Блог ${SITE.name}</title>
  <link>${SITE.url}/blog/</link>
  <atom:link href="${SITE.url}/blog/feed.xml" rel="self" type="application/rss+xml"/>
  <description>Статті про штучний інтелект, технології, маркетинг і вивчення англійської.</description>
  <language>uk</language>${items[0] ? `\n  <lastBuildDate>${rfc822(items[0].updated || items[0].date)}</lastBuildDate>` : ""}
${items.map(p => `  <item>
    <title>${xml(p.title)}</title>
    <link>${SITE.url}${postUrl(p)}</link>
    <guid isPermaLink="true">${SITE.url}${postUrl(p)}</guid>
    <pubDate>${rfc822(p.date)}</pubDate>
    <description>${xml(p.excerpt || clip(stripMd(p.body), 300))}</description>
${(p.tags || []).map(t => `    <category>${xml(t)}</category>`).join("\n")}${(p.tags || []).length ? "\n" : ""}    <content:encoded><![CDATA[${(p.cover ? `<p><img src="${abs(p.cover)}" alt=""></p>` : "") + md(blogLinks(p.body, posts, true)).replace(/]]>/g, "]]]]><![CDATA[>")}]]></content:encoded>
  </item>`).join("\n")}
</channel>
</rss>
`;
  }

  // llms.txt — короткий опис сайту для ШІ-асистентів (ChatGPT, Claude, Perplexity, Gemini)
  function llmsTxt(posts, projects, rating, enToday) {
    const line = (title, url, desc) => `- [${title}](${SITE.url}${url})${desc ? `: ${desc}` : ""}`;
    const own = posts.filter(p => !p.sourceId).slice(0, 15);
    return `# ${SITE.name}

> ${SITE.name} — фрілансер з Києва (Україна): сайти під ключ, графічний дизайн, автоматизація бізнес-процесів на базі ШІ Claude і переклади українською, англійською та російською. 50+ запущених сайтів, 8+ років досвіду. Працює з клієнтами з України та з-за кордону, віддалено.

Мови спілкування: українська, англійська, російська. Замовлення і питання — в Telegram: ${SITE.telegram}. Ціни й терміни називаються після короткого брифу; орієнтовну вартість сайту можна порахувати в калькуляторі на сайті.

## Послуги

${SERVICES.map(x => line(x.h1, serviceUrl(x), x.description)).join("\n")}

## Сайти для конкретних галузей

${NICHES.map(n => line(n.h1, nicheUrl(n), n.description)).join("\n")}

## Безкоштовні інструменти

${TOOLS.map(t => line(t.name, toolUrl(t), t.description)).join("\n")}
${enToday ? `\n## Навчання\n\n${line("Англійська щодня", EN_PATH, "Щодня опівночі — 5 корисних англійських слів і 5 розмовних висловів з перекладом, транскрипцією і прикладами (рівні A2–B2).")}\n` : ""}${rating ? `\n## Дослідження\n\n${line("Рейтинг швидкості сайтів України", RATING_PATH, `Щомісячний рейтинг швидкості мобільних версій ${ratingStats(rating).ok.length} відомих українських сайтів (банки, магазини, доставка, медіа, держсервіси) за оцінками Google Lighthouse.`)}\n` : ""}
${ART.length ? `## Rodionactive Art

${line("Колекція арт-банок", ART_PATH, "Цифрові арт-обʼєкти: банки напоїв у стилі GTA з пародіями на відомі бренди, 3D-перегляд і картинки для сторіз.")}
${ART.map(a => line(`${a.name} ${artNo(a)}`, artUrl(a), `${a.kind}. ${a.tagline}`)).join("\n")}

` : ""}## Портфоліо

${projects.map(p => line(p.title, projectUrl(p), [p.url, clip(p.summary || p.excerpt || p.description || stripMd(String(p.body || "").replace(/^#+.*$/gm, "")), 160)].filter(Boolean).join(" — "))).join("\n")}

## Блог

${own.map(p => line(p.title, postUrl(p), clip(p.excerpt || p.description || "", 160))).join("\n")}
- [Усі статті (RSS)](${SITE.url}/blog/feed.xml)

## Контакти

- Telegram (замовлення): ${SITE.telegram}
- Telegram-канал Rodionactive | Tech: ${SITE.channel}
- Instagram: ${SITE.instagram}
- Freelancehunt (відгуки): ${SITE.freelancehunt}
`;
  }

  // ---------- усе разом ----------
  // input: { posts, projects, indexHtml?, markdown(md) -> html }
  // output: { files: {path: content}, postPaths: [...], projectPaths: [...] }
  function build({ posts, projects, indexHtml, markdown, rating, english }) {
    const P = visible(posts), J = visible(projects);
    const R = rating && Array.isArray(rating.sites) && rating.sites.some(x => x.ok) ? rating : null;
    RATING_ON = !!R;
    const files = {};
    P.forEach(p => { files[`blog/${p.slug}/index.html`] = renderPost(p, P, markdown); });
    J.forEach(p => { files[`portfolio/${p.slug}/index.html`] = renderProject(p, J, markdown); });
    files["blog/index.html"] = renderBlog(P);
    // повнотекстовий індекс для пошуку по блогу (вантажиться, коли користувач торкається пошуку)
    files["blog/search.json"] = JSON.stringify(P.map(p => ({ u: postUrl(p), t: p.title, x: stripMd(p.body).slice(0, 2500).toLowerCase() })));
    files["portfolio/index.html"] = renderPortfolio(J);
    files["services/index.html"] = renderServices(P);
    files["instrumenty/index.html"] = renderTools();
    if (ART.length) {
      files["art/index.html"] = renderArtGallery();
      ART.forEach(a => { files[`${artUrl(a).slice(1)}index.html`] = renderArtItem(a); });
    }
    if (R) files["reitynh-saitiv/index.html"] = renderRating(R);
    // Англійська щодня: головна сторінка — останній день не пізніше сьогоднішнього за Києвом;
    // архівні сторінки — для всіх минулих днів, дані яких передано (у адмінці — лише головна)
    const E = english && english.days && Object.keys(english.days).length ? english : null;
    let enToday = null;
    if (E) {
      E.dates = (E.dates || Object.keys(E.days)).slice().sort();
      enToday = E.dates.filter(x => x <= kyivToday() && E.days[x]).pop() || null;
      if (enToday) {
        files["anhliiska-shchodnia/index.html"] = renderEnglish(E, enToday, false);
        E.dates.filter(x => x < enToday && E.days[x] && !english.mainOnly).forEach(x => { files[`anhliiska-shchodnia/${x}/index.html`] = renderEnglish(E, x, true); });
      }
    }
    Object.entries(REDIRECTS).forEach(([from, to]) => { files[`${from.slice(1)}index.html`] = redirectPage(from, to); });
    TOOLS.forEach(t => { files[`${toolUrl(t).slice(1)}index.html`] = renderTool(t); });
    SERVICES.forEach(x => { files[`${serviceUrl(x).slice(1)}index.html`] = renderService(x, P, J); });
    NICHES.forEach(n => { files[`${nicheUrl(n).slice(1)}index.html`] = renderNiche(n, J); });
    files["llms.txt"] = llmsTxt(P, J, R, enToday);
    files["blog/feed.xml"] = feed(P, markdown);
    files["sitemap.xml"] = sitemap(P, J, R, enToday);
    if (indexHtml) files["index.html"] = renderIndex(indexHtml, P, J);
    return { files, postPaths: P.map(p => `blog/${p.slug}/index.html`), projectPaths: J.map(p => `portfolio/${p.slug}/index.html`) };
  }

  // які згенеровані сторінки треба видалити (запис прибрали, перейменували або зробили чернеткою)
  function stalePaths(prevPosts, prevProjects, result) {
    const keep = new Set(Object.keys(result.files));
    const old = [
      ...(prevPosts || []).filter(x => x.slug).map(p => `blog/${p.slug}/index.html`),
      ...(prevProjects || []).filter(x => x.slug).map(p => `portfolio/${p.slug}/index.html`),
    ];
    return [...new Set(old)].filter(p => !keep.has(p));
  }

  return { build, stalePaths, ASSET_V, SITE };
});
