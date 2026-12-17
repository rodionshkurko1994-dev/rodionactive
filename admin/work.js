/* Rodionactive — вкладка «Робота»: законопроекти, сповіщення, статті, примітки, переклад.
   Дані лежать у ПРИВАТНОМУ репозиторії rodionactive-data (цей репозиторій публічний, сюди їх класти не можна).
   Доступ — тим самим токеном, що й у блогу. Файли: work/{bills,alerts,articles,notes}.json */
(function () {
  "use strict";
  const REPO = "rodionactive-data";
  const q = s => document.querySelector(s);
  const root = q("#work"), dash = q("#dash");
  const views = { bills: "Законопроекти", alerts: "Сповіщення", articles: "Статті", notes: "Примітки", translate: "Переклад" };
  const empty = { bills: { items: [] }, alerts: { items: [] }, articles: { items: [], used: {} }, notes: { text: "" } };
  let view = "bills", data = null, error = null, openId = null, loading = false, noteTimer = null, noteDirty = false, armed = null;

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const when = iso => { const d = new Date(iso); return iso && !isNaN(d) ? d.toLocaleString("uk-UA", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""; };
  const safeUrl = u => /^https?:\/\//i.test(u || "") ? u : "";

  async function api(path, opts = {}) {
    const r = await fetch(`https://api.github.com/repos/${state.cfg.owner}/${REPO}${path}`, {
      cache: "no-store", ...opts,
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${state.cfg.token}`, "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (!r.ok) {
      const e = new Error({ 401: "Токен недійсний або прострочений.", 403: "Токен не має права запису в rodionactive-data.", 404: "Немає доступу до rodionactive-data." }[r.status] || `GitHub відповів ${r.status}`);
      e.status = r.status; throw e;
    }
    return r.json();
  }
  async function read(kind) {
    let r;
    try { r = await api(`/contents/work/${kind}.json`); }
    catch (e) { if (e.status === 404) return { value: structuredClone(empty[kind]), sha: null }; throw e; }
    const b64 = r.content || (await api(`/git/blobs/${r.sha}`)).content;
    return { value: { ...structuredClone(empty[kind]), ...JSON.parse(fromB64(b64)) }, sha: r.sha };
  }
  // Зміна завжди накладається на свіжу версію файлу: у ці ж файли пишуть автоматизації.
  let queue = Promise.resolve();
  function mutate(kind, fn) {
    const run = async () => {
      for (let i = 0; i < 4; i++) {
        const { value, sha } = await read(kind);
        fn(value);
        try {
          await api(`/contents/work/${kind}.json`, { method: "PUT", body: JSON.stringify({ message: `Адмінка: ${views[kind].toLowerCase()}`, content: toB64(JSON.stringify(value, null, 1) + "\n"), ...(sha ? { sha } : {}) }) });
          data[kind] = value; return value;
        } catch (e) { if (e.status !== 409 && e.status !== 422) throw e; }
      }
      throw new Error("Файл постійно змінюється, спробуйте за хвилину.");
    };
    const p = queue.then(run); queue = p.catch(() => {}); return p;
  }

  async function load() {
    if (loading) return;
    error = null;
    if (!state.cfg.token) { error = { status: 0 }; return render(); }
    loading = true; if (!data) render();
    try {
      await api("");
      const kinds = Object.keys(empty), all = await Promise.all(kinds.map(read));
      data = Object.fromEntries(kinds.map((k, i) => [k, all[i].value]));
    } catch (e) { error = e; }
    loading = false; render();
  }

  const row = (k, id, top, text, mark) => `<button type="button" class="db-row${mark ? " db-new" : ""}" data-go="${k}" data-id="${esc(id)}"><small>${top}</small><span>${esc(text)}</span></button>`;
  const al = q("#alerts"), alBtn = al.querySelector(".al-btn"), alMenu = q("#al-menu");
  function renderAlerts() {
    const n = fresh(), badge = alBtn.querySelector(".st-badge");
    badge.hidden = !n; badge.textContent = n;
    let html = `<span class="muted">${error ? esc(error.status === 0 ? "Підключіть GitHub у «Налаштуваннях»." : error.message) : "Завантаження…"}</span>`;
    if (data && !error) html = data.alerts.items.slice().sort((x, y) => String(y.createdAt || "").localeCompare(String(x.createdAt || ""))).map(a => row("alerts", a.id, `№ ${esc(a.number)}${(a.steps || []).length ? ` · крок ${esc(a.steps.map(s => s.step).join(", "))}` : ""}`, a.title, !a.seen)).join("") || `<span class="muted">Сповіщень немає.</span>`;
    const top = (alMenu.querySelector(".al-list") || {}).scrollTop || 0;
    alMenu.innerHTML = `<div class="al-h"><b>Нові законопроекти</b><button type="button" data-go="alerts">Усі →</button></div><div class="al-list">${html}</div>`;
    alMenu.querySelector(".al-list").scrollTop = top;
  }
  const toggleAlerts = open => { alMenu.hidden = !open; alBtn.setAttribute("aria-expanded", open); };
  alBtn.addEventListener("click", () => { toggleAlerts(alMenu.hidden); if (!data && !loading) load(); });
  document.addEventListener("click", e => { if (!alMenu.hidden && e.composedPath().indexOf(al) < 0) toggleAlerts(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") toggleAlerts(false); });

  const fresh = () => data ? data.alerts.items.filter(a => !a.seen).length : 0;
  function renderDash() {
    const card = (k, title, meta, html) => `<div class="panel db-card"><div class="db-h"><b>${title}</b>${meta}<button type="button" data-go="${k}">Усі →</button></div><div class="db-body" data-body="${k}">${html}</div></div>`;
    let b, ar;
    if (error || !data) b = ar = `<span class="muted">${error ? esc(error.status === 0 ? "Підключіть GitHub у «Налаштуваннях»." : error.message) : "Завантаження…"}</span>`;
    else {
      b = data.bills.items.slice().sort((x, y) => (x.order ?? 1e9) - (y.order ?? 1e9)).map(x => row("bills", x.id, `№ ${esc(x.number)}${x.step ? ` · крок ${esc(x.step)}` : ""}`, x.error || x.status || x.lastStage || "Ще не перевірено", x.changedAt && Date.now() - new Date(x.changedAt) < 3 * 864e5)).join("") || `<span class="muted">Законопроектів поки немає.</span>`;
      const posted = new Set((window.__adminPosts() || []).map(p => p.sourceId).filter(Boolean));
      ar = (data.articles.items || []).map(a => {
        const done = posted.has(a.id), wait = !done && pending()[a.id];
        const btn = done || data.articles.used[a.id] ? `<span class="db-done">✓ опубліковано</span>`
          : `<button type="button" class="btn small db-pub" data-pub="${esc(a.id)}"${wait ? " disabled" : ""}>${wait ? "Публікується…" : "Опублікувати"}</button>`;
        return `<div class="db-art">${row("articles", a.id, esc(a.topic), a.title)}${btn}</div>`;
      }).join("") || `<span class="muted">Нових статей поки немає.</span>`;
    }
    const scroll = {}; dash.querySelectorAll("[data-body]").forEach(x => scroll[x.dataset.body] = x.scrollTop);
    let stats = dash.querySelector("#db-stats");
    const mini = dash.querySelector(".db-mini"), focused = mini && mini.contains(document.activeElement) && document.activeElement;
    dash.innerHTML = `<div class="db-col">${card("bills", "Законопроекти", "", b)}${card("articles", "Статті", "", ar)}</div>
      <div class="db-col"><div class="panel db-card"><div class="db-h"><b>Відвідування</b><small>7 днів</small><button type="button" data-go="stats">Детальніше →</button></div><div class="db-body db-stats" id="db-stats"></div></div></div>
      <div class="db-col db-mini">
        <div class="panel db-card"><div class="db-h"><b>Примітки</b><small id="wk-notes-msg"></small></div><div class="db-body"><textarea id="wk-notes" placeholder="Номери, дзвінки, думки…" disabled></textarea></div></div>
        <div class="panel db-card"><div class="db-h"><b>Переклад</b><button type="button" data-tr="dir"></button></div><div class="db-body">
          <textarea id="wk-tr-in" placeholder="Встав або напиши текст…"></textarea>
          <div class="wk-out" id="wk-tr-out" hidden></div><small id="wk-tr-msg"></small>
          <div class="wk-row"><button class="btn small" type="button" data-tr="run">Перекласти</button><button class="btn small ghost" type="button" data-tr="copy" hidden>Копіювати</button><a class="btn small ghost" id="wk-tr-g" target="_blank" rel="noopener" title="Відкрити в Google Перекладачі">Google ↗</a></div>
        </div></div></div>`;
    dash.querySelectorAll("[data-body]").forEach(x => x.scrollTop = scroll[x.dataset.body] || 0);
    if (stats) dash.querySelector("#db-stats").replaceWith(stats);
    if (mini) { dash.querySelector(".db-mini").replaceWith(mini); if (focused) focused.focus(); }
    const ta = q("#wk-notes");
    if (data && !error) { ta.disabled = false; if (!noteDirty && document.activeElement !== ta) ta.value = data.notes.text || ""; }
    else ta.disabled = true;
    trUi();
  }

  // ---------- публікація статті кнопкою: запускає GitHub Action, далі чекаємо появи статті в posts.json ----------
  const PEND = "rodionactive-publishing", WAIT = 10 * 60e3;
  function pending() {
    try { return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(PEND) || "{}")).filter(x => Date.now() - x[1] < WAIT)); } catch { return {}; }
  }
  function setPending(id, on) {
    const p = pending(); if (on) p[id] = Date.now(); else delete p[id];
    try { localStorage.setItem(PEND, JSON.stringify(p)); } catch {}
  }
  let pollTimer = null;
  function poll() {
    if (pollTimer || !Object.keys(pending()).length) return;
    pollTimer = setTimeout(async () => {
      try {
        const posts = await readFile("posts");
        state.data.posts = posts;
        for (const id of Object.keys(pending())) {
          const p = posts.find(x => x.sourceId === id);
          if (p) { setPending(id, false); toast(`Опубліковано: ${p.title}`); }
        }
      } catch {}
      pollTimer = null; renderDash(); poll();
    }, 15000);
  }
  async function publishArticle(id) {
    const a = data.articles.items.find(x => x.id === id); if (!a || pending()[id]) return;
    setPending(id, true); renderDash();
    const { title, lead, metaDescription, tags, text, sources } = a;
    try {
      await gh(`/dispatches`, { method: "POST", body: JSON.stringify({ event_type: "publish-article", client_payload: { article: { id, title, lead, metaDescription, tags, text, sources } } }) });
      toast("Публікацію запущено. За 3–5 хвилин стаття буде в блозі й у Telegram.");
      poll();
    } catch (e) { setPending(id, false); renderDash(); toast("Не вдалося запустити публікацію: " + e.message, true); }
  }
  dash.addEventListener("click", e => {
    const b = e.target.closest("[data-pub]"); if (b) publishArticle(b.dataset.pub);
  });

  function render() {
    renderDash();
    poll();
    renderAlerts();
    if (error) {
      root.innerHTML = `<div class="panel st-msg"><b>${error.status === 0 ? "Спершу підключіть GitHub у «Налаштуваннях»." : esc(error.message)}</b>
        ${error.status === 404 || error.status === 403 ? `<span>1. Створіть приватний репозиторій <a href="https://github.com/new?name=${REPO}&visibility=private" target="_blank" rel="noopener">${REPO}</a> (з README).<br>2. Додайте його до токена адмінки: <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">налаштування токенів</a> → Edit → Repository access. Contents: Read and write.</span>` : ""}
        <div><button class="btn small" type="button" data-w="reload">Перевірити ще раз</button></div></div>`;
      return;
    }
    if (!data) { root.innerHTML = `<div class="panel st-msg">Завантаження…</div>`; return; }
    root.innerHTML = `<div class="st-views" role="tablist">${Object.entries(views).filter(([k]) => k !== "notes" && k !== "translate").map(([k, n]) =>
      `<button type="button" role="tab" data-view-w="${k}" aria-selected="${k === view}">${n}${k === "alerts" && fresh() ? `<span class="st-badge">${fresh()}</span>` : ""}</button>`).join("")}
      <span class="spacer"></span><button class="btn small ghost" type="button" data-w="reload">Оновити</button></div>
      <div class="wk">${({ bills, alerts, articles })[view]()}</div>`;
  }

  function bills() {
    const list = data.bills.items.slice().sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9));
    return `<div><button class="btn small" type="button" data-w="bill-new">+ Додати законопроект</button></div>
    ${openId === "new" ? `<div class="panel wk-card">${billForm({})}</div>` : ""}
    ${list.map((x, i) => `<div class="panel wk-card">
      <div class="wk-top"><b>№ ${esc(x.number)}</b>${x.step ? `<span class="ld-tag">Крок ${esc(x.step)}</span>` : ""}${x.changedAt && Date.now() - new Date(x.changedAt) < 3 * 864e5 ? `<span class="st-badge">Новий стан</span>` : ""}
        <span class="spacer"></span>
        <button class="btn small ghost" type="button" data-w="bill-move" data-id="${esc(x.id)}" data-d="-1" ${i ? "" : "disabled"} aria-label="Вище">↑</button>
        <button class="btn small ghost" type="button" data-w="bill-move" data-id="${esc(x.id)}" data-d="1" ${i < list.length - 1 ? "" : "disabled"} aria-label="Нижче">↓</button>
        <button class="btn small ghost" type="button" data-w="bill-open" data-id="${esc(x.id)}">${openId === x.id ? "Згорнути" : "Відкрити"}</button></div>
      ${x.status || x.lastStage ? `<div class="wk-status">${esc(x.status || x.lastStage)}</div>` : ""}
      ${x.error ? `<div class="st-warn">${esc(x.error)}</div>` : ""}
      <small class="wk-muted">${[x.lastStageDate && esc(x.lastStageDate), x.checkedAt && "перевірено " + when(x.checkedAt)].filter(Boolean).join(" · ")}</small>
      ${openId === x.id ? `${x.title ? `<p class="wk-p">${esc(x.title)}</p>` : ""}
        ${x.prevStatus && x.changedAt ? `<small class="wk-muted">Було: ${esc(x.prevStatus)} · змінено ${when(x.changedAt)}</small>` : ""}
        ${billForm(x)}
        ${(x.history || []).length ? `<div><div class="wk-lbl">Дати та стан проходження</div><table class="st-table wk-hist">${x.history.map(h => `<tr><td>${esc(h.date)}</td><td>${esc(h.stage)}</td></tr>`).join("")}</table></div>` : ""}` : ""}
    </div>`).join("") || `<p class="wk-muted">Законопроектів поки немає.</p>`}`;
  }
  function billForm(x) {
    const link = safeUrl(x.url || x.foundUrl);
    return `<form class="wk-form" data-bill="${esc(x.id || "")}">
      <div class="row"><label class="field"><span class="lbl">Номер</span><input type="text" name="number" value="${esc(x.number)}" required></label>
      <label class="field"><span class="lbl">Крок Плану України</span><input type="text" name="step" value="${esc(x.step)}"></label></div>
      <label class="field"><span class="lbl">Посилання на картку на сайті Ради</span><input type="url" name="url" value="${esc(x.url)}" placeholder="https://itd.rada.gov.ua/billInfo/Bills/Card/…">${link ? `<small><a href="${esc(link)}" target="_blank" rel="noopener">Відкрити картку ↗</a></small>` : ""}</label>
      <label class="field"><span class="lbl">Позиція ЄК</span><textarea name="ecPosition" class="wk-ta">${esc(x.ecPosition)}</textarea></label>
      <div class="wk-row"><button class="btn small">${x.id ? "Зберегти" : "Додати"}</button>${x.id ? `<button class="btn small danger" type="button" data-w="bill-del" data-id="${esc(x.id)}">${armed === x.id ? "Точно видалити?" : "Видалити"}</button>` : `<button class="btn small ghost" type="button" data-w="bill-new">Скасувати</button>`}</div>
    </form>`;
  }

  function alerts() {
    const list = data.alerts.items.slice().sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return `${fresh() ? `<div><button class="btn small" type="button" data-w="alerts-seen">Позначити всі прочитаними</button></div>` : ""}
    ${list.map(a => `<div class="panel wk-card${a.seen ? "" : " wk-new"}">
      <div class="wk-top"><b>№ ${esc(a.number)}</b>${a.regDate ? `<small class="wk-muted">від ${esc(a.regDate)}</small>` : ""}${(a.steps || []).map(s => `<span class="ld-tag" title="${esc(s.name)}">Крок ${esc(s.step)}</span>`).join("")}<span class="spacer"></span>
        <button class="btn small danger" type="button" data-w="alert-del" data-id="${esc(a.id)}">${armed === a.id ? "Точно видалити?" : "Видалити"}</button></div>
      <p class="wk-p">${esc(a.title)}</p>
      ${a.reason ? `<small class="wk-muted">${esc(a.reason)}</small>` : ""}
      <small class="wk-muted">${esc(a.initiator)} ${safeUrl(a.url) ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">Картка на сайті Ради ↗</a>` : ""}</small>
    </div>`).join("") || `<p class="wk-muted">Сповіщень немає. Нові законопроекти перевіряються по буднях о 09:00 і 12:00.</p>`}`;
  }

  const plain = a => (a.title ? a.title + "\n\n" : "") + String(a.text || "").replace(/^##\s*/gm, "");
  function articles() {
    const d = data.articles, posted = new Set((window.__adminPosts() || []).map(p => p.sourceId).filter(Boolean));
    return `${d.updatedAt ? `<small class="wk-muted">Оновлено ${when(d.updatedAt)}</small>` : ""}
    ${(d.items || []).map(a => { const done = posted.has(a.id) || d.used[a.id]; return `<div class="panel wk-card">
      <div class="wk-top"><span class="ld-tag">${esc(a.topic)}</span>${done ? `<span class="ld-tag ok">Опубліковано</span>` : ""}</div>
      <b>${esc(a.title)}</b><p class="wk-p wk-muted">${esc(a.lead)}</p>
      <div class="wk-row"><button class="btn small" type="button" data-w="art-open" data-id="${esc(a.id)}">${openId === a.id ? "Згорнути" : "Читати"}</button>
        <button class="btn small ghost" type="button" data-w="art-copy" data-id="${esc(a.id)}">Копіювати текст</button>
        ${posted.has(a.id) ? "" : `<button class="btn small ghost" type="button" data-w="art-used" data-id="${esc(a.id)}">${d.used[a.id] ? "Зняти позначку" : "Позначити опублікованою"}</button>`}</div>
      ${openId === a.id ? `<div class="prose wk-body">${DOMPurify.sanitize(marked.parse(String(a.text || "")))}</div>
        ${(a.sources || []).length ? `<div><div class="wk-lbl">Джерела</div><ol>${a.sources.filter(s => safeUrl(s.url)).map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name || s.url)}</a></li>`).join("")}</ol></div>` : ""}` : ""}
    </div>`; }).join("") || `<p class="wk-muted">Нових статей поки немає. Вони готуються о 12:00 і 19:00.</p>`}`;
  }

  async function saveNotes() {
    clearTimeout(noteTimer); noteTimer = null;
    const text = data.notes.text, msg = () => q("#wk-notes-msg");
    try {
      await mutate("notes", v => { v.text = text; v.updatedAt = new Date().toISOString(); });
      noteDirty = !!noteTimer;
      if (noteTimer) data.notes.text = q("#wk-notes").value;
      if (msg()) msg().textContent = "Збережено";
    } catch (e) { if (msg()) msg().textContent = "Не збережено: " + e.message; }
  }

  let dir = "uk-en", trOut = "";
  function trUi() {
    const [s, t] = dir.split("-");
    dash.querySelector('[data-tr="dir"]').textContent = dir === "uk-en" ? "UA → EN ⇄" : "EN → UA ⇄";
    q("#wk-tr-g").href = `https://translate.google.com/?sl=${s}&tl=${t}&op=translate`;
    q("#wk-tr-out").hidden = dash.querySelector('[data-tr="copy"]').hidden = !trOut;
    q("#wk-tr-out").textContent = trOut;
  }
  async function runTranslate() {
    const msg = q("#wk-tr-msg"), text = q("#wk-tr-in").value;
    if (!text.trim()) return;
    if (!("Translator" in self)) { msg.textContent = "Цей браузер не має вбудованого перекладача, натисни «Google»."; return; }
    const [sourceLanguage, targetLanguage] = dir.split("-");
    msg.textContent = "Перекладаю…";
    try {
      const t = await Translator.create({ sourceLanguage, targetLanguage });
      const parts = [];
      for (const line of text.split("\n")) parts.push(line.trim() ? await t.translate(line) : "");
      trOut = parts.join("\n"); msg.textContent = ""; trUi();
    } catch (e) { msg.textContent = "Перекладач не спрацював, натисни «Google»."; }
  }
  dash.addEventListener("click", async e => {
    const b = e.target.closest("[data-tr]"); if (!b) return;
    if (b.dataset.tr === "dir") { dir = dir === "uk-en" ? "en-uk" : "uk-en"; trOut = ""; trUi(); }
    if (b.dataset.tr === "run") runTranslate();
    if (b.dataset.tr === "copy") { try { await navigator.clipboard.writeText(trOut); toast("Скопійовано"); } catch { toast("Не вдалося скопіювати", true); } }
  });
  dash.addEventListener("input", e => {
    if (e.target.id === "wk-tr-in") { trOut = ""; return trUi(); }
    if (e.target.id !== "wk-notes" || !data) return;
    data.notes.text = e.target.value; noteDirty = true;
    q("#wk-notes-msg").textContent = "Зберігаю…";
    clearTimeout(noteTimer); noteTimer = setTimeout(saveNotes, 1500);
  });

  // ---------- спливаюче вікно з деталями (дашборд) ----------
  const modal = document.createElement("dialog");
  modal.className = "db-modal";
  document.body.appendChild(modal);
  let shown = null; // { kind, id }
  function modalHtml(kind, id) {
    const x = data && data[kind].items.find(i => i.id === id); if (!x) return null;
    const link = u => safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">Картка на сайті Ради ↗</a>` : "";
    const del = w => `<button class="btn small danger" type="button" data-w="${w}" data-id="${esc(id)}">${armed === id ? "Точно видалити?" : "Видалити"}</button>`;
    let title, body;
    if (kind === "bills") {
      title = `Законопроект № ${esc(x.number)}`;
      body = `${x.step ? `<div><span class="ld-tag">Крок ${esc(x.step)}</span></div>` : ""}
        ${x.title ? `<p class="wk-p">${esc(x.title)}</p>` : ""}
        ${x.status || x.lastStage ? `<div class="wk-status">${esc(x.status || x.lastStage)}</div>` : ""}
        ${x.error ? `<div class="st-warn">${esc(x.error)}</div>` : ""}
        <small class="wk-muted">${[x.lastStageDate && esc(x.lastStageDate), x.checkedAt && "перевірено " + when(x.checkedAt)].filter(Boolean).join(" · ")}</small>
        ${x.prevStatus && x.changedAt ? `<small class="wk-muted">Було: ${esc(x.prevStatus)} · змінено ${when(x.changedAt)}</small>` : ""}
        ${billForm(x)}
        ${(x.history || []).length ? `<div><div class="wk-lbl">Дати та стан проходження</div><table class="st-table wk-hist">${x.history.map(h => `<tr><td>${esc(h.date)}</td><td>${esc(h.stage)}</td></tr>`).join("")}</table></div>` : ""}`;
    } else if (kind === "alerts") {
      title = `Новий законопроект № ${esc(x.number)}`;
      body = `<div class="wk-top">${x.regDate ? `<small class="wk-muted">від ${esc(x.regDate)}</small>` : ""}${(x.steps || []).map(s => `<span class="ld-tag">Крок ${esc(s.step)}${s.name ? ` · ${esc(s.name)}` : ""}</span>`).join("")}</div>
        <p class="wk-p">${esc(x.title)}</p>
        ${x.reason ? `<div><div class="wk-lbl">Чому це важливо</div><p class="wk-p">${esc(x.reason)}</p></div>` : ""}
        ${x.initiator ? `<div><div class="wk-lbl">Ініціатор</div><p class="wk-p">${esc(x.initiator)}</p></div>` : ""}
        <div class="wk-row">${link(x.url)}<span class="spacer"></span>${del("alert-del")}</div>`;
    } else {
      const posted = (window.__adminPosts() || []).some(p => p.sourceId === id), used = data.articles.used[id];
      title = esc(x.title);
      body = `<div class="wk-top"><span class="ld-tag">${esc(x.topic)}</span>${posted || used ? `<span class="ld-tag ok">Опубліковано</span>` : ""}</div>
        ${x.lead ? `<p class="wk-p wk-muted">${esc(x.lead)}</p>` : ""}
        <div class="prose wk-body">${DOMPurify.sanitize(marked.parse(String(x.text || "")))}</div>
        ${(x.sources || []).length ? `<div><div class="wk-lbl">Джерела</div><ol>${x.sources.filter(s => safeUrl(s.url)).map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name || s.url)}</a></li>`).join("")}</ol></div>` : ""}
        <div class="wk-row"><button class="btn small" type="button" data-w="art-copy" data-id="${esc(id)}">Копіювати текст</button>
        ${posted ? "" : `<button class="btn small ghost" type="button" data-w="art-used" data-id="${esc(id)}">${used ? "Зняти позначку" : "Позначити опублікованою"}</button>`}</div>`;
    }
    return `<div class="db-mh"><h3>${title}</h3><button type="button" data-close aria-label="Закрити">✕</button></div><div class="db-mb">${body}</div>`;
  }
  function renderModal() {
    if (!shown) return;
    const html = modalHtml(shown.kind, shown.id);
    if (!html) return modal.close();
    const top = (modal.querySelector(".db-mb") || {}).scrollTop || 0;
    modal.innerHTML = html;
    modal.querySelector(".db-mb").scrollTop = top;
  }
  function openModal(kind, id) {
    shown = { kind, id }; armed = null;
    modal.innerHTML = "";
    renderModal();
    if (shown && !modal.open) modal.showModal();
    const a = kind === "alerts" && data.alerts.items.find(i => i.id === id);
    if (a && !a.seen) act(() => mutate("alerts", d => d.items.forEach(x => { if (x.id === id) x.seen = true; })));
  }
  modal.addEventListener("close", () => { shown = null; armed = null; });

  async function act(fn) { try { await fn(); } catch (e) { toast(e.message, true); } render(); renderModal(); }
  function confirmed(id) {
    if (armed === id) { armed = null; return true; }
    armed = id; render(); renderModal(); setTimeout(() => { if (armed === id) { armed = null; if (view !== "notes") render(); renderModal(); } }, 3500); return false;
  }
  const onClick = async e => {
    if (e.currentTarget === modal && (e.target === modal || e.target.closest("[data-close]"))) return modal.close();
    const v = e.target.closest("[data-view-w]");
    if (v) { view = v.dataset.viewW; openId = null; armed = null; return render(); }
    const b = e.target.closest("[data-w]"); if (!b) return;
    const id = b.dataset.id, w = b.dataset.w;
    if (w === "reload") { if (noteDirty) await saveNotes(); return load(); }
    if (w === "bill-new") { openId = openId === "new" ? null : "new"; return render(); }
    if (w === "bill-open" || w === "art-open") { openId = openId === id ? null : id; return render(); }
    if (w === "bill-del") { if (confirmed(id)) act(() => mutate("bills", d => { d.items = d.items.filter(x => x.id !== id); })); return; }
    if (w === "alert-del") { if (confirmed(id)) act(() => mutate("alerts", d => { d.items = d.items.filter(x => x.id !== id); })); return; }
    if (w === "alerts-seen") return act(() => mutate("alerts", d => d.items.forEach(x => { x.seen = true; })));
    if (w === "bill-move") return act(() => mutate("bills", d => {
      d.items.sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9));
      const i = d.items.findIndex(x => x.id === id), j = i + Number(b.dataset.d);
      if (i < 0 || j < 0 || j >= d.items.length) return;
      [d.items[i], d.items[j]] = [d.items[j], d.items[i]];
      d.items.forEach((x, n) => { x.order = (n + 1) * 10; });
    }));
    if (w === "art-used") return act(() => mutate("articles", d => { if (d.used[id]) delete d.used[id]; else d.used[id] = new Date().toISOString(); }));
    if (w === "art-copy") {
      try { await navigator.clipboard.writeText(plain(data.articles.items.find(a => a.id === id))); toast("Скопійовано"); } catch { toast("Не вдалося скопіювати", true); }
    }
  };
  root.addEventListener("click", onClick);
  modal.addEventListener("click", onClick);
  const onSubmit = e => {
    const f = e.target.closest("[data-bill]"); if (!f) return;
    e.preventDefault();
    const fd = new FormData(f), id = f.dataset.bill;
    const patch = { number: fd.get("number").trim(), step: fd.get("step").trim(), url: fd.get("url").trim(), ecPosition: fd.get("ecPosition") };
    if (!patch.number) return toast("Вкажіть номер законопроекту", true);
    if (patch.url && !/^https?:\/\/([^/\s]+\.)?rada\.gov\.ua\//i.test(patch.url)) return toast("Посилання має вести на сайт rada.gov.ua", true);
    f.querySelector("button").disabled = true;
    act(async () => {
      await mutate("bills", d => {
        const x = d.items.find(b => b.id === id);
        if (id && x) { if (patch.url !== (x.url || "")) { x.error = ""; x.checkedAt = ""; } Object.assign(x, patch); }
        else if (!id) d.items.push({ id: uid(), ...patch, created: new Date().toISOString(), order: Math.max(0, ...d.items.map(b => b.order || 0)) + 10 });
      });
      if (!id) openId = null;
      toast("Збережено");
    });
  };
  root.addEventListener("submit", onSubmit);
  modal.addEventListener("submit", onSubmit);
  const onGo = e => {
    const b = e.target.closest("[data-go]"); if (!b) return;
    toggleAlerts(false);
    const k = b.dataset.go;
    if (b.dataset.id) return openModal(k, b.dataset.id);
    q(`.tab[data-tab="${k === "stats" ? "stats" : "work"}"]`).click();
    if (k !== "stats") {
      view = k; openId = null; render();
      document.querySelectorAll(".a-top [data-tab]").forEach(x => x.setAttribute("aria-selected", x.dataset.tab === "dash"));
    }
  };
  dash.addEventListener("click", onGo);
  alMenu.addEventListener("click", onGo);

  addEventListener("beforeunload", e => { if (noteDirty) { e.preventDefault(); e.returnValue = ""; } });

  window.AdminWork = { show: () => { if (!noteDirty) load(); else render(); } };
  function showDash() {
    document.documentElement.style.setProperty("--top-h", document.querySelector(".a-top").offsetHeight + "px");
    AdminWork.show();
    const box = dash.querySelector("#db-stats");
    if (box && window.AdminStats) AdminStats.mini(box);
  }
  AdminWork.dash = showDash;
  if (!dash.hidden) { render(); showDash(); }
})();
