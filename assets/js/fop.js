/* Rodionactive — «Документи для ФОП» (rodionactive.com/instrumenty/dokumenty-dlia-fop/).
   Рахунок на оплату, акт наданих послуг, договір про надання послуг і калькулятор податків ФОП-єдинника.
   Усе працює в браузері: реквізити зберігаються лише в localStorage цього пристрою й нікуди не надсилаються.
   Ставки й ліміти — в одному місці (RATES) нижче: щоб оновити на новий рік, змініть лише цей блок.
   window.RodionFop.mount(el) малює інструмент; util (сума прописом, IBAN, податки) доступний і в Node для тестів. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.RodionFop = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ===================== Ставки й ліміти (оновлювати щороку) ===================== */
  const RATES = {
    year: 2026,
    asOf: "16.12.2026",
    minWage: 8647,        // мінімальна зарплата на 1 січня, грн
    livingMin: 3328,      // прожитковий мінімум для працездатних осіб на 1 січня, грн
    esvPct: 22,           // ЄСВ «за себе», % від мінімальної зарплати
    war12Pct: 10,         // військовий збір ФОП 1–2 груп, % від мінімальної зарплати (фіксована сума)
    war3Pct: 1,           // військовий збір ФОП 3 групи, % від доходу
    ep1MaxPct: 10,        // ЄП 1 групи, макс. % від прожиткового мінімуму
    ep2MaxPct: 20,        // ЄП 2 групи, макс. % від мінімальної зарплати
    ep3Pct: 5,            // ЄП 3 групи без ПДВ, % від доходу
    ep3VatPct: 3,         // ЄП 3 групи з ПДВ, % від доходу
    limitMult: { 1: 167, 2: 834, 3: 1167 }, // ліміт річного доходу = коефіцієнт × мін. зарплата
    vatPct: 20,
  };

  /* ===================== Допоміжні функції ===================== */
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cents = n => Math.round((Number(n) || 0) * 100 + 1e-9);
  const round2 = n => cents(n) / 100;
  const NB = " ";
  function fmt(n) {
    const c = cents(n), neg = c < 0, a = Math.abs(c);
    const int = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
    return (neg ? "−" : "") + int + "," + String(a % 100).padStart(2, "0");
  }
  const num = v => { const n = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".")); return isFinite(n) ? n : 0; };

  /* ---- сума прописом ---- */
  const ONES_M = ["", "один", "два", "три", "чотири", "п'ять", "шість", "сім", "вісім", "дев'ять"];
  const ONES_F = ["", "одна", "дві", "три", "чотири", "п'ять", "шість", "сім", "вісім", "дев'ять"];
  const TEENS = ["десять", "одинадцять", "дванадцять", "тринадцять", "чотирнадцять", "п'ятнадцять", "шістнадцять", "сімнадцять", "вісімнадцять", "дев'ятнадцять"];
  const TENS = ["", "", "двадцять", "тридцять", "сорок", "п'ятдесят", "шістдесят", "сімдесят", "вісімдесят", "дев'яносто"];
  const HUND = ["", "сто", "двісті", "триста", "чотириста", "п'ятсот", "шістсот", "сімсот", "вісімсот", "дев'ятсот"];
  const SCALES = [null, ["тисяча", "тисячі", "тисяч", true], ["мільйон", "мільйони", "мільйонів", false], ["мільярд", "мільярди", "мільярдів", false], ["трильйон", "трильйони", "трильйонів", false]];
  function plural(n, one, few, many) {
    const m100 = n % 100, m10 = n % 10;
    if (m100 >= 11 && m100 <= 14) return many;
    if (m10 === 1) return one;
    if (m10 >= 2 && m10 <= 4) return few;
    return many;
  }
  function triad(n, fem) {
    const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), o = n % 10, out = [];
    if (h) out.push(HUND[h]);
    if (t === 1) out.push(TEENS[o]);
    else { if (t) out.push(TENS[t]); if (o) out.push((fem ? ONES_F : ONES_M)[o]); }
    return out.join(" ");
  }
  function intWords(n, femUnits) {
    n = Math.floor(n);
    if (n === 0) return "нуль";
    const parts = [];
    for (let i = 0; n > 0 && i < SCALES.length; i++, n = Math.floor(n / 1000)) {
      const tr = n % 1000;
      if (!tr) continue;
      if (i === 0) parts.unshift(triad(tr, femUnits));
      else { const [a, b, c, fem] = SCALES[i]; parts.unshift(triad(tr, fem) + " " + plural(tr, a, b, c)); }
    }
    return parts.join(" ");
  }
  function amountWords(amount) {
    const c = Math.abs(cents(amount)), h = Math.floor(c / 100), k = c % 100;
    const w = intWords(h, true) + " " + plural(h, "гривня", "гривні", "гривень");
    return w.charAt(0).toUpperCase() + w.slice(1) + " " + String(k).padStart(2, "0") + " " + plural(k, "копійка", "копійки", "копійок");
  }

  /* ---- перевірки реквізитів ---- */
  function ibanOk(s) {
    s = String(s || "").replace(/\s+/g, "").toUpperCase();
    if (!/^UA\d{27}$/.test(s)) return false;
    const r = s.slice(4) + s.slice(0, 4);
    let rem = 0;
    for (const ch of r) {
      const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
      for (const d of v) rem = (rem * 10 + Number(d)) % 97;
    }
    return rem === 1;
  }
  const fmtIban = s => String(s || "").replace(/\s+/g, "").toUpperCase().replace(/(.{4})/g, "$1 ").trim();
  const digitsOk = (s, len) => new RegExp(`^\\d{${len}}$`).test(String(s || "").trim());

  /* ---- дати ---- */
  const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  function isoToday() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
  function dateUa(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return "";
    return `${Number(m[3])}${NB}${MONTHS[Number(m[2]) - 1]}${NB}${m[1]}${NB}р.`;
  }
  function addDays(iso, n) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return "";
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  }

  /* ===================== Податки ФОП-єдинника ===================== */
  function limits() {
    const o = {};
    for (const g of [1, 2, 3]) o[g] = round2(RATES.limitMult[g] * RATES.minWage);
    return o;
  }
  /* group: "1" | "2" | "3" | "3v" (3 група з ПДВ); months: 1 | 3 | 12; income: дохід за період */
  function taxes({ group, months, income, epFix }) {
    const m = months || 1, inc = Math.max(0, Number(income) || 0);
    const esvMonth = round2(RATES.minWage * RATES.esvPct / 100);
    const esv = round2(esvMonth * m);
    let ep = 0, war = 0, epNote = "";
    if (group === "1" || group === "2") {
      const max = group === "1" ? round2(RATES.livingMin * RATES.ep1MaxPct / 100) : round2(RATES.minWage * RATES.ep2MaxPct / 100);
      const per = epFix > 0 ? Math.min(epFix, max) : max;
      ep = round2(per * m);
      war = round2(RATES.minWage * RATES.war12Pct / 100 * m);
      epNote = epFix > 0 ? "ставка, яку встановила ваша місцева рада" : "максимальна ставка (місцева рада може встановити меншу)";
    } else {
      const pct = group === "3v" ? RATES.ep3VatPct : RATES.ep3Pct;
      ep = round2(inc * pct / 100);
      war = round2(inc * RATES.war3Pct / 100);
      epNote = `${pct}% від доходу`;
    }
    const total = round2(ep + war + esv);
    return { ep, war, esv, total, net: round2(inc - total), epNote, share: inc > 0 ? total / inc : 0 };
  }

  /* ===================== Стан і збереження ===================== */
  const KEY = "rodionactive.fop.v1";
  const UNITS = ["послуга", "год.", "шт.", "дн.", "міс.", "компл.", "м²", "кг"];
  const defaults = () => ({
    me: { name: "", ipn: "", iban: "", bank: "", address: "", phone: "", email: "", group: "3", vat: false, vatIpn: "", place: "" },
    nums: { invoice: 1, act: 1, contract: 1 },
    clients: [],
  });
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.me) return { ...defaults(), ...s, me: { ...defaults().me, ...s.me }, nums: { ...defaults().nums, ...(s.nums || {}) } }; } catch {}
    return defaults();
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

  const blank = "________________";
  const v = (x, ph = blank) => (String(x ?? "").trim() ? esc(String(x).trim()) : /_/.test(ph) ? `<span class="fd-blank">${ph}</span>` : `<span class="fd-blank fd-hint">${ph}</span>`);
  const groupText = me => me.vat ? "платник єдиного податку 3 групи, зареєстрований платником ПДВ" : me.group === "gen" ? "перебуває на загальній системі оподаткування, без ПДВ" : `платник єдиного податку ${me.group} групи, без ПДВ`;

  /* ===================== Побудова документів ===================== */
  function itemsTotals(items, vat) {
    const rows = items.filter(i => i.name.trim() || num(i.price)).map(i => ({ ...i, sum: round2(num(i.qty) * num(i.price)) }));
    const sub = round2(rows.reduce((a, r) => a + r.sum, 0));
    const vatSum = vat ? round2(sub * RATES.vatPct / 100) : 0;
    return { rows, sub, vatSum, total: round2(sub + vatSum) };
  }
  function itemsTable(t, vat) {
    if (!t.rows.length) return `<p class="fd-blank">Перелік послуг не заповнено</p>`;
    return `<table class="fd-table"><thead><tr><th>№</th><th>Найменування послуг</th><th>Од.</th><th>К-сть</th><th>Ціна, грн</th><th>Сума, грн</th></tr></thead><tbody>${t.rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.name)}</td><td class="c">${esc(r.unit)}</td><td class="r">${esc(String(num(r.qty)).replace(".", ","))}</td><td class="r">${fmt(num(r.price))}</td><td class="r">${fmt(r.sum)}</td></tr>`).join("")}</tbody></table>
    <table class="fd-sum"><tbody>${vat ? `<tr><td>Разом без ПДВ:</td><td>${fmt(t.sub)}</td></tr><tr><td>ПДВ ${RATES.vatPct}%:</td><td>${fmt(t.vatSum)}</td></tr><tr class="b"><td>Всього з ПДВ:</td><td>${fmt(t.total)}</td></tr>` : `<tr class="b"><td>Разом:</td><td>${fmt(t.total)}</td></tr><tr><td>ПДВ:</td><td>без ПДВ</td></tr>`}</tbody></table>
    <p class="fd-words"><b>Всього: ${esc(amountWords(t.total))}</b>${vat ? ` (у тому числі ПДВ ${esc(fmt(t.vatSum))} грн)` : ", без ПДВ."}</p>`;
  }
  function partyLine(me) {
    const bits = [`ФОП ${v(me.name)}`, `РНОКПП ${v(me.ipn, "__________")}`];
    if (me.vat) bits.push(`ІПН ${v(me.vatIpn, "____________")}`);
    return bits.join(", ");
  }
  function clientLine(c) {
    if (c.type === "fop") return `ФОП ${v(c.name)}, РНОКПП ${v(c.code, "__________")}`;
    if (c.type === "person") return `${v(c.name)}${c.code ? `, РНОКПП ${esc(c.code)}` : ""}`;
    return `${v(c.name)}, код ЄДРПОУ ${v(c.code, "________")}`;
  }
  const clientRep = c => c.type === "company" ? `в особі ${v(c.repPos, "посади")} ${v(c.rep, "ПІБ")}, що діє на підставі ${v(c.basis || "Статуту", "Статуту")}` : c.type === "fop" ? "що діє на підставі виписки з ЄДР" : "що діє від власного імені";
  function requisites(who, p, isMe) {
    const rows = isMe
      ? [["ФОП", p.name], ["РНОКПП", p.ipn], p.vat ? ["ІПН", p.vatIpn] : null, ["IBAN", fmtIban(p.iban)], ["Банк", p.bank], ["Адреса", p.address], ["Телефон", p.phone], ["Email", p.email]]
      : [["Назва", (p.type === "fop" ? "ФОП " : "") + p.name], [p.type === "company" ? "Код ЄДРПОУ" : "РНОКПП", p.code], ["IBAN", fmtIban(p.iban)], ["Адреса", p.address], ["Телефон", p.phone], ["Email", p.email]];
    return `<div class="fd-req"><b>${who}</b>${rows.filter(Boolean).map(([k, x]) => `<p><span>${k}:</span> ${v(x, "____________")}</p>`).join("")}</div>`;
  }
  const docNo = (n) => v(n, "____");
  const two = (a, b, cls = "fd-two") => `<table class="${cls}"><tr><td>${a}</td><td>${b}</td></tr></table>`;
  const signs = (me, c) => two(`<b>Виконавець</b><br>ФОП ${v(me.name, "ПІБ")}<br><br><span class="fd-sigline"></span>`, `<b>Замовник</b><br>${esc((c.type === "fop" ? "ФОП " : "") + (c.name || "____________"))}<br><br><span class="fd-sigline"></span>${c.type === "company" && c.rep ? " " + esc(c.rep) : ""}`, "fd-two fd-signs");

  function buildInvoice(s) {
    const { me, client: c, inv } = s, t = itemsTotals(s.items, me.vat);
    const due = inv.dueDays > 0 ? dateUa(addDays(inv.date, inv.dueDays)) : "";
    const first = t.rows[0] ? t.rows[0].name.trim() : "послуги";
    const purpose = first.charAt(0).toLowerCase() + first.slice(1) + (t.rows.length > 1 ? " та ін." : "");
    return `<h2 class="fd-title">Рахунок на оплату № ${docNo(inv.no)}<br><small>від ${esc(dateUa(inv.date)) || blank}</small></h2>
    ${two(`<div class="fd-req"><b>Постачальник (виконавець)</b><p>${partyLine(me)}</p><p><span>IBAN:</span> ${v(fmtIban(me.iban), "UA____________________________")}</p><p><span>Банк:</span> ${v(me.bank, "____________")}</p><p><span>Адреса:</span> ${v(me.address, "____________")}</p>${me.phone ? `<p><span>Тел.:</span> ${esc(me.phone)}</p>` : ""}<p class="fd-note">${esc(groupText(me))}</p></div>`, `<div class="fd-req"><b>Платник (замовник)</b><p>${clientLine(c)}</p>${c.address ? `<p><span>Адреса:</span> ${esc(c.address)}</p>` : ""}</div>`)}
    ${inv.contract ? `<p class="fd-line">Підстава: договір № ${esc(inv.contract)}${inv.contractDate ? ` від ${esc(dateUa(inv.contractDate))}` : ""}</p>` : ""}
    ${itemsTable(t, me.vat)}
    <p class="fd-line"><b>Призначення платежу:</b> оплата за ${esc(purpose)} згідно з рахунком № ${esc(inv.no || "____")} від ${esc(dateUa(inv.date)) || "____"}${me.vat ? `, у т.ч. ПДВ ${RATES.vatPct}%` : ", без ПДВ"}.</p>
    ${due ? `<p class="fd-line"><b>Рахунок слід оплатити до:</b> ${esc(due)}</p>` : ""}
    ${inv.note ? `<p class="fd-line">${esc(inv.note).replace(/\n/g, "<br>")}</p>` : ""}
    <div class="fd-sign"><div>Виконавець:<br><br><span class="fd-sigline"></span> ${v(me.name, "ПІБ")}</div></div>`;
  }

  function buildAct(s) {
    const { me, client: c, act } = s, t = itemsTotals(s.items, me.vat);
    return `<h2 class="fd-title">Акт № ${docNo(act.no)}<br><small>здачі-приймання наданих послуг${act.contract ? ` за договором № ${esc(act.contract)}${act.contractDate ? ` від ${esc(dateUa(act.contractDate))}` : ""}` : ""}</small></h2>
    <p class="fd-place"><span>${esc(act.place) || "м. ____________"}</span><span>${esc(dateUa(act.date)) || blank}</span></p>
    <p class="fd-p">Ми, що нижче підписалися, Виконавець — ${partyLine(me)}, ${esc(groupText(me))}, з однієї сторони, та Замовник — ${clientLine(c)}, ${clientRep(c)}, з іншої сторони, склали цей акт про те, що Виконавець надав, а Замовник прийняв такі послуги:</p>
    ${itemsTable(t, me.vat)}
    <p class="fd-p">Послуги надано в повному обсязі та у встановлені строки. Замовник претензій до обсягу, якості та строків надання послуг не має.</p>
    <p class="fd-p">Цей акт складено у двох примірниках, по одному для кожної зі сторін, кожен з яких має однакову юридичну силу${act.email ? "; допускається обмін підписаними скан-копіями або електронними документами" : ""}.</p>
    ${signs(me, c)}`;
  }

  function buildContract(s) {
    const { me, client: c, con } = s, t = itemsTotals(s.items, me.vat);
    const total = t.rows.length ? `${fmt(t.total)}${NB}грн (${esc(amountWords(t.total).toLowerCase())})${me.vat ? `, у тому числі ПДВ ${RATES.vatPct}% — ${fmt(t.vatSum)}${NB}грн` : ", без ПДВ"}` : "";
    const pre = Number(con.prepay) || 0, pd = con.payDays || 5;
    let pay;
    if (pre <= 0) pay = `Замовник оплачує вартість послуг протягом ${pd} банківських днів після підписання акта наданих послуг.`;
    else if (pre >= 100) pay = `Замовник здійснює 100% передоплату протягом ${pd} банківських днів з дати виставлення рахунку.`;
    else pay = `Замовник здійснює передоплату в розмірі ${pre}% вартості послуг протягом ${pd} банківських днів з дати виставлення рахунку, а решту (${100 - pre}%) — протягом ${pd} банківських днів після підписання акта наданих послуг.`;
    let n = 0; const sec = t => `<h3>${++n}. ${t}</h3>`;
    const p = (sn, txt) => `<p class="fd-p">${sn} ${txt}</p>`;
    const secs = [];
    secs.push(`${sec("Предмет договору")}
      ${p(`${n}.1.`, `Виконавець зобов'язується надати Замовнику послуги: ${v(con.subject, "опис послуг")} (далі — Послуги), а Замовник зобов'язується прийняти та оплатити Послуги на умовах цього Договору.`)}
      ${p(`${n}.2.`, `Строк надання Послуг: ${v(con.term, "вкажіть строк")}.`)}
      ${t.rows.length ? p(`${n}.3.`, "Перелік, обсяг і вартість Послуг визначені у Специфікації (Додаток № 1), що є невід'ємною частиною Договору.") : ""}`);
    secs.push(`${sec("Вартість і порядок розрахунків")}
      ${p(`${n}.1.`, total ? `Загальна вартість Послуг за Договором становить ${total}.` : "Вартість Послуг визначається в рахунках та актах, які є невід'ємною частиною Договору.")}
      ${p(`${n}.2.`, pay)}
      ${p(`${n}.3.`, "Розрахунки здійснюються в безготівковій формі в гривнях шляхом перерахування коштів на рахунок Виконавця, вказаний у цьому Договорі.")}`);
    secs.push(`${sec("Права та обов'язки сторін")}
      ${p(`${n}.1.`, "Виконавець зобов'язується: надати Послуги якісно та в строк, визначений Договором; на запит Замовника інформувати його про хід надання Послуг.")}
      ${p(`${n}.2.`, "Замовник зобов'язується: своєчасно надати інформацію, матеріали, доступи та погодження, потрібні для надання Послуг; прийняти Послуги та оплатити їх у порядку, визначеному Договором.")}
      ${p(`${n}.3.`, "Якщо Замовник не надав необхідних матеріалів або погоджень вчасно, строк надання Послуг відповідно продовжується на період затримки.")}`);
    secs.push(`${sec("Порядок приймання Послуг")}
      ${p(`${n}.1.`, `Після надання Послуг Виконавець надсилає Замовнику акт наданих послуг. Замовник протягом ${con.acceptDays || 3} робочих днів підписує акт або надсилає мотивовану письмову відмову з переліком зауважень.`)}
      ${p(`${n}.2.`, "Якщо в зазначений строк Замовник не підписав акт і не надіслав мотивованої відмови, Послуги вважаються наданими належним чином і прийнятими.")}`);
    if (con.ip) secs.push(`${sec("Права на результат")}
      ${p(`${n}.1.`, "Майнові права на результат Послуг переходять до Замовника з моменту повної оплати вартості Послуг.")}
      ${con.portfolio ? p(`${n}.2.`, "Виконавець має право згадувати виконану роботу у своєму портфоліо, якщо Замовник письмово не заборонив цього.") : ""}`);
    else if (con.portfolio) secs.push(`${sec("Портфоліо")}${p(`${n}.1.`, "Виконавець має право згадувати виконану роботу у своєму портфоліо, якщо Замовник письмово не заборонив цього.")}`);
    if (con.conf) secs.push(`${sec("Конфіденційність")}
      ${p(`${n}.1.`, "Сторони зобов'язуються не розголошувати третім особам інформацію, отриману одна від одної в зв'язку з виконанням Договору, крім випадків, передбачених законодавством.")}
      ${p(`${n}.2.`, "Зобов'язання щодо конфіденційності діють протягом строку дії Договору та 3 років після його припинення.")}`);
    secs.push(`${sec("Відповідальність сторін")}
      ${p(`${n}.1.`, "За порушення зобов'язань за Договором сторони несуть відповідальність відповідно до законодавства України.")}
      ${Number(con.penalty) > 0 ? p(`${n}.2.`, `За прострочення оплати Замовник сплачує пеню в розмірі ${String(con.penalty).replace(".", ",")}% від суми прострочення за кожен день прострочення, але не більше подвійної облікової ставки НБУ, що діяла в період, за який нараховується пеня.`) : ""}
      ${p(`${n}.${Number(con.penalty) > 0 ? 3 : 2}.`, "Сукупна відповідальність Виконавця (крім випадків умислу) обмежується вартістю Послуг за цим Договором.")}`);
    secs.push(`${sec("Обставини непереборної сили")}
      ${p(`${n}.1.`, "Сторони звільняються від відповідальності за невиконання зобов'язань, якщо воно спричинене обставинами непереборної сили (форс-мажор), які сторона не могла передбачити чи запобігти, зокрема воєнними діями, запровадженням воєнного стану, стихійним лихом, масовими відключеннями електроенергії чи зв'язку.")}
      ${p(`${n}.2.`, "Сторона, яка не може виконати зобов'язання, повідомляє іншу сторону протягом 10 календарних днів. Наявність таких обставин підтверджується документом уповноваженого органу, зокрема Торгово-промислової палати України.")}`);
    secs.push(`${sec("Вирішення спорів")}
      ${p(`${n}.1.`, "Усі спори сторони намагаються вирішити шляхом переговорів. Якщо згоди не досягнуто, спір розглядається судом за законодавством України.")}`);
    secs.push(`${sec("Строк дії та припинення Договору")}
      ${p(`${n}.1.`, `Договір набирає чинності з моменту підписання і діє до ${v(con.until, "____________")}, а в частині розрахунків — до повного виконання сторонами своїх зобов'язань.`)}
      ${p(`${n}.2.`, "Кожна зі сторін може відмовитися від Договору, письмово попередивши іншу сторону не пізніше ніж за 10 календарних днів. У такому разі Замовник оплачує Послуги, фактично надані до дати відмови, та підтверджені витрати Виконавця.")}`);
    secs.push(`${sec("Інші умови")}
      ${p(`${n}.1.`, "Зміни та доповнення до Договору дійсні, якщо вчинені письмово й підписані обома сторонами.")}
      ${con.email ? p(`${n}.2.`, "Сторони мають право обмінюватися документами за Договором (рахунки, акти, додатки) електронною поштою за вказаними реквізитами чи в електронному вигляді з кваліфікованим електронним підписом. Підписані скан-копії мають юридичну силу до обміну оригіналами.") : ""}
      ${p(`${n}.${con.email ? 3 : 2}.`, "Договір складено українською мовою у двох примірниках, по одному для кожної зі сторін, що мають однакову юридичну силу.")}`);
    secs.push(`${sec("Реквізити та підписи сторін")}
      ${two(requisites("Виконавець", me, true), requisites("Замовник", c, false))}
      ${signs(me, c)}`);
    // спеціфікація
    const spec = t.rows.length ? `<div class="fd-pagebreak"></div><h2 class="fd-title">Додаток № 1<br><small>до Договору № ${docNo(con.no)} від ${esc(dateUa(con.date)) || blank}<br>Специфікація послуг</small></h2>${itemsTable(t, me.vat)}${two("<b>Виконавець</b><br><br><span class=\"fd-sigline\"></span>", "<b>Замовник</b><br><br><span class=\"fd-sigline\"></span>", "fd-two fd-signs")}` : "";
    return `<h2 class="fd-title">Договір № ${docNo(con.no)}<br><small>про надання послуг</small></h2>
    <p class="fd-place"><span>${esc(con.place) || "м. ____________"}</span><span>${esc(dateUa(con.date)) || blank}</span></p>
    <p class="fd-p">Фізична особа — підприємець ${partyLine(me).replace(/^ФОП /, "")}, ${esc(groupText(me))}, далі — «Виконавець», з однієї сторони, та ${clientLine(c)}, ${clientRep(c)}, далі — «Замовник», з іншої сторони, разом — «Сторони», уклали цей Договір про таке:</p>
    ${secs.join("\n")}${spec}`;
  }

  /* ===================== Інтерфейс ===================== */
  const DOC_TABS = [["invoice", "Рахунок"], ["act", "Акт"], ["contract", "Договір"], ["calc", "Податки ФОП 2026"]];
  const DOC_NAMES = { invoice: "Рахунок", act: "Акт", contract: "Договір" };

  function mount(el) {
    const store = load();
    const today = isoToday();
    const state = {
      tab: "invoice",
      me: store.me,
      client: { type: "company", name: "", code: "", address: "", rep: "", repPos: "директора", basis: "Статуту", iban: "", phone: "", email: "" },
      items: [{ name: "", unit: "послуга", qty: 1, price: "" }],
      inv: { no: String(store.nums.invoice), date: today, dueDays: 5, contract: "", contractDate: "", note: "" },
      act: { no: String(store.nums.act), date: today, place: store.me.place ? "м. " + store.me.place : "", contract: "", contractDate: "", email: true },
      con: { no: String(store.nums.contract), date: today, place: store.me.place ? "м. " + store.me.place : "", subject: "", term: "", prepay: 50, payDays: 5, acceptDays: 3, penalty: 0.1, until: dateUa(`${new Date().getFullYear()}-12-31`).replace(/ /g, " "), ip: true, portfolio: true, conf: false, email: true },
      calc: { group: "3", period: 3, income: "", epFix: "" },
    };
    const persist = () => { store.me = state.me; save(store); };

    el.classList.add("fop");
    el.innerHTML = `
    <div class="fop-tabs" role="tablist" aria-label="Тип документа">${DOC_TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === state.tab}">${l}</button>`).join("")}</div>
    <div class="fop-doc-view">
      <form class="fop-form" autocomplete="off" onsubmit="return false">
        <fieldset class="fop-sec" data-sec="me"><legend>Мої реквізити <small>зберігаються лише на цьому пристрої</small></legend>
          <div class="fop-grid">
            <label class="w2">ПІБ підприємця<input type="text" data-k="me.name" placeholder="Іваненко Іван Іванович"></label>
            <label>РНОКПП (ІПН)<input type="text" inputmode="numeric" data-k="me.ipn" maxlength="10" placeholder="10 цифр"><i class="fop-hint" data-hint="ipn"></i></label>
            <label>Система оподаткування<select data-k="me.group"><option value="1">Єдиний податок, 1 група</option><option value="2">Єдиний податок, 2 група</option><option value="3">Єдиний податок, 3 група</option><option value="gen">Загальна система</option></select></label>
            <label class="w2">IBAN<input type="text" data-k="me.iban" maxlength="34" placeholder="UA + 27 цифр"><i class="fop-hint" data-hint="iban"></i></label>
            <label>Банк<input type="text" data-k="me.bank" placeholder="АТ КБ «ПриватБанк»"></label>
            <label>Місто (для акта й договору)<input type="text" data-k="me.place" placeholder="Київ"></label>
            <label class="w2">Адреса<input type="text" data-k="me.address" placeholder="Місто, вулиця, будинок"></label>
            <label>Телефон<input type="tel" data-k="me.phone" placeholder="+380…"></label>
            <label>Email<input type="email" data-k="me.email" placeholder="name@example.com"></label>
            <label class="chk w2"><input type="checkbox" data-k="me.vat"> Я платник ПДВ (ціни в документі вказуються без ПДВ, ПДВ ${RATES.vatPct}% додається окремо)</label>
            <label class="w2" data-show="vat"><span>ІПН платника ПДВ</span><input type="text" inputmode="numeric" data-k="me.vatIpn" maxlength="12" placeholder="12 цифр"></label>
          </div>
        </fieldset>

        <fieldset class="fop-sec" data-sec="client"><legend>Замовник</legend>
          <div class="fop-grid">
            <label class="w2">Хто замовник<select data-k="client.type"><option value="company">Юридична особа (ТОВ, ПП тощо)</option><option value="fop">ФОП</option><option value="person">Фізична особа</option></select></label>
            <label class="w2"><span data-ph="cname">Назва організації</span><input type="text" data-k="client.name" placeholder="ТОВ «Ромашка»"></label>
            <label><span data-ph="ccode">Код ЄДРПОУ</span><input type="text" inputmode="numeric" data-k="client.code" maxlength="10" placeholder="8 цифр"></label>
            <label>Адреса<input type="text" data-k="client.address" placeholder="Місто, вулиця, будинок"></label>
            <label data-show="company">Посада представника (у родовому відмінку)<input type="text" data-k="client.repPos" placeholder="директора"></label>
            <label data-show="company">ПІБ представника<input type="text" data-k="client.rep" placeholder="Петренко Петро Петрович"></label>
            <label data-show="company" class="w2">Діє на підставі<input type="text" data-k="client.basis" placeholder="Статуту"></label>
            <label data-show="req" class="w2">IBAN замовника (для договору)<input type="text" data-k="client.iban" maxlength="34" placeholder="необов'язково"></label>
            <label data-show="req">Телефон<input type="tel" data-k="client.phone"></label>
            <label data-show="req">Email<input type="email" data-k="client.email"></label>
          </div>
          <div class="fop-recent" data-recent></div>
        </fieldset>

        <fieldset class="fop-sec" data-sec="meta"><legend data-ph="metaTitle">Дані документа</legend>
          <div class="fop-grid">
            <label>Номер<input type="text" data-k="DOC.no"></label>
            <label>Дата<input type="date" data-k="DOC.date"></label>
            <label data-show="invoice">Оплатити протягом, днів<input type="number" min="0" max="365" data-k="inv.dueDays"></label>
            <label data-show="actcon">Місце складання<input type="text" data-k="DOC.place" placeholder="м. Київ"></label>
            <label data-show="invact">За договором №<input type="text" data-k="DOC.contract" placeholder="необов'язково"></label>
            <label data-show="invact">Дата договору<input type="date" data-k="DOC.contractDate"></label>
            <label class="w2" data-show="invoice">Примітка (необов'язково)<textarea rows="2" data-k="inv.note" placeholder="Наприклад: послуга надається після оплати"></textarea></label>
            <label class="chk w2" data-show="act"><input type="checkbox" data-k="act.email"> Дозволити обмін підписаними скан-копіями та електронними документами</label>
          </div>
        </fieldset>

        <fieldset class="fop-sec" data-sec="con"><legend>Умови договору</legend>
          <div class="fop-grid">
            <label class="w2">Предмет договору (що саме ви робите)<textarea rows="3" data-k="con.subject" placeholder="розробка та налаштування сайту-візитки згідно з технічним завданням Замовника"></textarea></label>
            <label class="w2">Строк надання послуг<input type="text" data-k="con.term" placeholder="наприклад: до 31 січня 2027 р. або протягом 14 днів"></label>
            <label>Передоплата<select data-k="con.prepay"><option value="0">Без передоплати</option><option value="30">30%</option><option value="50">50%</option><option value="100">100%</option></select></label>
            <label>Строк оплати, банківських днів<input type="number" min="1" max="60" data-k="con.payDays"></label>
            <label>Строк приймання акта, робочих днів<input type="number" min="1" max="30" data-k="con.acceptDays"></label>
            <label>Пеня за прострочення, % за день<input type="number" step="0.01" min="0" max="1" data-k="con.penalty"></label>
            <label class="w2">Договір діє до<input type="text" data-k="con.until" placeholder="31 грудня 2026 р."></label>
            <label class="chk w2"><input type="checkbox" data-k="con.ip"> Права на результат переходять до Замовника після повної оплати</label>
            <label class="chk w2"><input type="checkbox" data-k="con.portfolio"> Виконавець може показувати роботу у своєму портфоліо</label>
            <label class="chk w2"><input type="checkbox" data-k="con.conf"> Додати розділ про конфіденційність</label>
            <label class="chk w2"><input type="checkbox" data-k="con.email"> Дозволити обмін документами електронною поштою</label>
          </div>
        </fieldset>

        <fieldset class="fop-sec" data-sec="items"><legend data-ph="itemsTitle">Послуги</legend>
          <div class="fop-items" data-items></div>
          <button type="button" class="btn ghost small" data-add>+ Додати рядок</button>
          <p class="fop-total" data-total></p>
        </fieldset>
        <p class="fop-reset"><button type="button" class="fop-link" data-reset>Очистити збережені реквізити</button></p>
      </form>

      <div class="fop-out">
        <div class="fop-bar">
          <button type="button" class="btn" data-print>Друк / зберегти PDF <span class="arr">→</span></button>
          <button type="button" class="btn ghost small" data-word>Завантажити для Word</button>
        </div>
        <p class="fop-tip">У вікні друку оберіть «Зберегти як PDF». Для чистого вигляду вимкніть «Колонтитули».</p>
        <div class="fop-paper"><article class="fd" data-doc aria-label="Попередній перегляд документа"></article></div>
        <p class="fop-legal">Зразок складений за загальними вимогами Цивільного кодексу та закону про бухоблік. Для складних угод перевірте текст у юриста чи бухгалтера.</p>
      </div>
    </div>

    <div class="fop-calc-view" hidden>
      <form class="fop-form" autocomplete="off" onsubmit="return false">
        <fieldset class="fop-sec"><legend>Калькулятор податків ФОП-єдинника на ${RATES.year} рік</legend>
          <div class="fop-grid">
            <label class="w2">Група<select data-c="group"><option value="1">1 група</option><option value="2">2 група</option><option value="3">3 група, 5% (без ПДВ)</option><option value="3v">3 група, 3% (платник ПДВ)</option></select></label>
            <label>За який період<select data-c="period"><option value="1">Місяць</option><option value="3" selected>Квартал</option><option value="12">Рік</option></select></label>
            <label>Дохід за період, грн<input type="text" inputmode="decimal" data-c="income" placeholder="0"></label>
            <label class="w2" data-calc-ep>Ставка ЄП від вашої місцевої ради, грн/міс (необов'язково)<input type="text" inputmode="decimal" data-c="epFix" placeholder="максимальна, якщо порожньо"></label>
          </div>
        </fieldset>
      </form>
      <div class="fop-calc-out" data-calc-out aria-live="polite"></div>
    </div>`;

    const $ = (s, r = el) => r.querySelector(s);
    const $$ = (s, r = el) => [...r.querySelectorAll(s)];
    const getPath = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
    const resolve = k => k.replace(/^DOC\./, (state.tab === "invoice" ? "inv" : state.tab === "act" ? "act" : "con") + ".");
    function setPath(path, val) { const ks = path.split("."); const last = ks.pop(); ks.reduce((o, k) => o[k], state)[last] = val; }

    /* значення → поля */
    function fillInputs() {
      $$("[data-k]").forEach(i => {
        const val = getPath(state, resolve(i.dataset.k));
        if (i.type === "checkbox") i.checked = !!val; else i.value = val ?? "";
      });
      $$("[data-c]").forEach(i => { i.value = state.calc[i.dataset.c] ?? ""; });
    }

    /* видимість блоків під тип документа */
    function layout() {
      const t = state.tab, isCalc = t === "calc";
      $(".fop-doc-view").hidden = isCalc;
      $(".fop-calc-view").hidden = !isCalc;
      $$(".fop-tabs [data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t));
      if (isCalc) return renderCalc();
      const c = state.client;
      $$("[data-show]").forEach(n => {
        const w = n.dataset.show;
        const ok = w === "invoice" ? t === "invoice" : w === "act" ? t === "act" : w === "invact" ? t !== "contract" : w === "actcon" ? t !== "invoice" : w === "vat" ? state.me.vat : w === "company" ? c.type === "company" && t !== "invoice" : w === "req" ? t === "contract" : true;
        n.hidden = !ok;
      });
      $('[data-sec="con"]').hidden = t !== "contract";
      $("[data-ph=metaTitle]").textContent = t === "invoice" ? "Дані рахунку" : t === "act" ? "Дані акта" : "Дані договору";
      $("[data-ph=itemsTitle]").textContent = t === "contract" ? "Специфікація послуг (необов'язково, але з нею договір точніший)" : "Послуги";
      $("[data-ph=cname]").textContent = c.type === "company" ? "Назва організації" : c.type === "fop" ? "ПІБ підприємця" : "ПІБ";
      $("[data-ph=ccode]").textContent = c.type === "company" ? "Код ЄДРПОУ" : "РНОКПП (ІПН)";
      fillInputs();
      renderItems(); renderRecent(); hints(); renderDoc();
    }

    function renderItems() {
      const box = $("[data-items]");
      box.innerHTML = state.items.map((it, i) => `<div class="fop-item" data-i="${i}">
        <label class="grow">Найменування<input type="text" data-it="name" value="${esc(it.name)}" placeholder="Розробка сайту"></label>
        <label>Од.<select data-it="unit">${UNITS.map(u => `<option${u === it.unit ? " selected" : ""}>${u}</option>`).join("")}</select></label>
        <label>К-сть<input type="text" inputmode="decimal" data-it="qty" value="${esc(it.qty)}"></label>
        <label>Ціна, грн<input type="text" inputmode="decimal" data-it="price" value="${esc(it.price)}" placeholder="0"></label>
        <button type="button" class="fop-del" data-del="${i}" aria-label="Видалити рядок"${state.items.length < 2 ? " disabled" : ""}>×</button>
      </div>`).join("");
      totals();
    }
    function totals() {
      const t = itemsTotals(state.items, state.me.vat);
      $("[data-total]").innerHTML = t.rows.length ? `Разом: <b>${fmt(t.total)} грн</b>${state.me.vat ? ` (з ПДВ ${fmt(t.vatSum)})` : ""}` : "";
    }
    function renderRecent() {
      const box = $("[data-recent]");
      if (!store.clients.length) { box.innerHTML = ""; return; }
      box.innerHTML = `<span>Раніше:</span>` + store.clients.map((c, i) => `<button type="button" class="fop-chip" data-client="${i}">${esc(c.name)}</button>`).join("");
    }
    function hints() {
      const set = (n, ok, msg) => { const h = $(`[data-hint="${n}"]`); if (h) { h.textContent = msg; h.className = "fop-hint" + (ok === false ? " bad" : ok ? " ok" : ""); } };
      const iban = state.me.iban.replace(/\s/g, "");
      set("iban", !iban ? null : ibanOk(iban), !iban ? "" : ibanOk(iban) ? "IBAN коректний" : "Перевірте IBAN: має бути UA і 27 цифр");
      const ipn = state.me.ipn.trim();
      set("ipn", !ipn ? null : digitsOk(ipn, 10), !ipn ? "" : digitsOk(ipn, 10) ? "" : "РНОКПП має містити 10 цифр");
    }
    function renderDoc() {
      const s = state;
      const fn = s.tab === "invoice" ? buildInvoice : s.tab === "act" ? buildAct : buildContract;
      $("[data-doc]").innerHTML = fn(s);
    }

    /* калькулятор */
    function renderCalc() {
      const c = state.calc, months = Number(c.period) || 1;
      const income = num(c.income);
      const g = c.group, grp = g === "3v" ? 3 : Number(g);
      $("[data-calc-ep]").hidden = grp === 3;
      $$("[data-c]").forEach(i => { if (document.activeElement !== i) i.value = c[i.dataset.c] ?? ""; });
      const r = taxes({ group: g, months, income, epFix: num(c.epFix) });
      const lim = limits()[grp], yearIncome = income * (12 / months);
      const used = lim ? Math.min(1, yearIncome / lim) : 0;
      const per = months === 1 ? "за місяць" : months === 3 ? "за квартал" : "за рік";
      const needIncome = grp === 3 && !income;
      $("[data-calc-out]").innerHTML = `
        <div class="fop-cards">
          <div class="fop-card"><span>Єдиний податок</span><b>${needIncome ? "—" : fmt(r.ep) + " грн"}</b><small>${esc(r.epNote)}</small></div>
          <div class="fop-card"><span>Військовий збір</span><b>${needIncome ? "—" : fmt(r.war) + " грн"}</b><small>${grp === 3 ? RATES.war3Pct + "% від доходу" : "фіксована сума: " + RATES.war12Pct + "% мінімальної зарплати"}</small></div>
          <div class="fop-card"><span>ЄСВ за себе</span><b>${fmt(r.esv)} грн</b><small>${RATES.esvPct}% мінімальної зарплати ${fmt(RATES.minWage)} грн на місяць</small></div>
          <div class="fop-card total"><span>Разом податків ${per}</span><b>${needIncome ? fmt(r.esv) + " грн + %" : fmt(r.total) + " грн"}</b><small>${income ? `${(r.share * 100).toFixed(1).replace(".", ",")}% від доходу · на руки приблизно ${fmt(r.net)} грн` : "введіть дохід, щоб порахувати все"}</small></div>
        </div>
        ${income ? `<div class="fop-limit"><div class="fop-limit-top"><span>Річний ліміт доходу ${grp} групи</span><b>${fmt(lim)} грн</b></div><div class="fop-bar-meter"><i style="width:${(used * 100).toFixed(1)}%"${used > .85 ? ' class="warn"' : ""}></i></div><small>${months === 12 ? "Ваш дохід" : "Ваш дохід у перерахунку на рік"}: ${fmt(yearIncome)} грн — ${(used * 100).toFixed(0)}% ліміту${yearIncome > lim ? ". Ліміт перевищено — потрібен перехід на іншу групу або загальну систему." : "."}</small></div>` : ""}
        <p class="fop-legal">Розрахунок орієнтовний, станом на ${RATES.asOf}: мінімальна зарплата ${fmt(RATES.minWage)} грн, прожитковий мінімум ${fmt(RATES.livingMin)} грн. Фактична ставка єдиного податку 1–2 груп встановлюється місцевою радою, а в окремих випадках є пільги (наприклад, для окремих категорій платників). Перед сплатою перевірте суми в електронному кабінеті платника на сайті ДПС.</p>`;
    }

    /* події */
    el.addEventListener("click", e => {
      const tab = e.target.closest("[data-tab]");
      if (tab) { state.tab = tab.dataset.tab; layout(); return; }
      if (e.target.closest("[data-add]")) { state.items.push({ name: "", unit: "послуга", qty: 1, price: "" }); renderItems(); renderDoc(); return; }
      const del = e.target.closest("[data-del]");
      if (del && state.items.length > 1) { state.items.splice(Number(del.dataset.del), 1); renderItems(); renderDoc(); return; }
      const ch = e.target.closest("[data-client]");
      if (ch) { Object.assign(state.client, store.clients[Number(ch.dataset.client)]); layout(); return; }
      if (e.target.closest("[data-reset]")) { if (confirm("Видалити збережені реквізити з цього пристрою?")) { try { localStorage.removeItem(KEY); } catch {} Object.assign(state.me, defaults().me); store.clients = []; store.nums = defaults().nums; layout(); } return; }
      if (e.target.closest("[data-print]")) return printDoc();
      if (e.target.closest("[data-word]")) return wordDoc();
    });
    el.addEventListener("input", e => {
      const t = e.target;
      if (t.dataset.k) {
        const k = resolve(t.dataset.k);
        let val = t.type === "checkbox" ? t.checked : t.value;
        if (["con.prepay", "con.payDays", "con.acceptDays", "inv.dueDays"].includes(k)) val = Number(val) || 0;
        if (k === "con.penalty") val = Math.max(0, Math.min(1, num(val)));
        if (k === "me.place") {
          const prev = state.me.place ? "м. " + state.me.place : "";
          ["act", "con"].forEach(d => { if (!state[d].place || state[d].place === prev) state[d].place = val ? "м. " + val : ""; });
        }
        setPath(k, val);
        if (k.startsWith("me.")) persist();
        if (k === "me.vat" || k === "client.type") { layout(); return; }
        if (k.endsWith(".no")) { const n = parseInt(val, 10); if (n > 0) { store.nums[state.tab === "invoice" ? "invoice" : state.tab === "act" ? "act" : "contract"] = n; save(store); } }
        hints(); totals(); renderDoc();
      } else if (t.dataset.it) {
        const i = Number(t.closest("[data-i]").dataset.i);
        state.items[i][t.dataset.it] = t.value;
        totals(); renderDoc();
      } else if (t.dataset.c) {
        state.calc[t.dataset.c] = t.value;
        renderCalc();
      }
    });

    /* друк: тимчасово ховаємо все, крім документа */
    function rememberClient() {
      const c = state.client;
      if (!c.name.trim()) return;
      store.clients = [{ ...c }, ...store.clients.filter(x => x.name !== c.name)].slice(0, 6);
      save(store);
    }
    function bumpNumber() {
      const key = state.tab === "invoice" ? "invoice" : state.tab === "act" ? "act" : "contract";
      const cur = parseInt(state[state.tab === "invoice" ? "inv" : state.tab === "act" ? "act" : "con"].no, 10);
      if (cur > 0) { store.nums[key] = cur + 1; save(store); }
    }
    function printDoc() {
      rememberClient();
      const root = document.documentElement;
      root.classList.add("fop-print");
      let finished = false;
      const done = () => { if (finished) return; finished = true; root.classList.remove("fop-print"); window.removeEventListener("afterprint", done); bumpNumber(); renderRecent(); };
      window.addEventListener("afterprint", done);
      setTimeout(() => { window.print(); setTimeout(done, 1500); }, 50);
    }
    const DOC_CSS = `body{font:12pt/1.45 "Times New Roman",serif;color:#000}h2{text-align:center;font-size:15pt;margin:0 0 14pt}h2 small{font-size:11pt;font-weight:normal}h3{font-size:12pt;margin:12pt 0 4pt}p{margin:0 0 6pt}table{border-collapse:collapse;width:100%}.fd-table th,.fd-table td{border:1px solid #000;padding:3pt 5pt;font-size:11pt}.fd-table th{background:#eee}.c{text-align:center}.r{text-align:right}.fd-sum{width:auto;margin:6pt 0 6pt auto}.fd-sum td{padding:1pt 6pt;text-align:right}.fd-two{width:100%}.fd-sigline{display:inline-block;width:160pt;border-bottom:1px solid #000}.fd-place{margin-bottom:10pt}.fd-blank{color:#888}.fd-hint{color:#fff;border-bottom:1px solid #000}`;
    function wordDoc() {
      rememberClient();
      const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="uk"><head><meta charset="utf-8"><title>${DOC_NAMES[state.tab]}</title><style>${DOC_CSS}</style></head><body>${$("[data-doc]").innerHTML}</body></html>`;
      const blob = new Blob(["﻿", html], { type: "application/msword" });
      const a = document.createElement("a");
      const no = (state.tab === "invoice" ? state.inv.no : state.tab === "act" ? state.act.no : state.con.no) || "";
      a.href = URL.createObjectURL(blob);
      a.download = `${DOC_NAMES[state.tab]}${no ? " " + no : ""}.doc`.replace(/[^\p{L}\p{N} ._-]/gu, "");
      document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1500);
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      bumpNumber();
    }

    layout();
  }

  return { mount, RATES, util: { amountWords, intWords, ibanOk, taxes, limits, fmt, itemsTotals, dateUa, addDays, round2, buildInvoice, buildAct, buildContract } };
});
