/* Rodionactive Art — колекція арт-банок (пародії на відомі бренди в стилі GTA).
   Використовується генератором assets/js/build.js (Node і адмінка) і сторінками /art/.
   Нова банка: етикетка 2048×1000 у assets/art/<slug>/label.jpg, запис нижче,
   потім node tools/art-render.mjs (обкладинка й картинка для соцмереж) і npm run build. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SiteArt = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const ART = [
    {
      num: 1,
      slug: "netflux",
      name: "Netflux",
      date: "2026-11-28",
      rarity: "Legendary",
      kind: "Енергетик «ще одна серія»",
      parodyOf: "Netflix",
      accent: "#ff2a36",
      dark: "#14070a",
      tagline: "Енергетик, після якого ти дивишся ще одну серію о 3-й ночі.",
      taste: [
        "Netflux смакує як «ще одна серія» о 03:14 ночі. Перший ковток — інтро, яке ти все одно пропускаєш.",
        "Середина — несподіваний поворот сюжету з нотками попкорну й легкої провини. Післясмак — автоматичне ввімкнення наступного епізоду через 5… 4… 3…",
      ],
      ingredients: [
        "Газована вода зі смаком «я тільки подивлюсь, про що там»",
        "Екстракт клацання «Пропустити інтро»",
        "0% сну",
        "Попкорновий ароматизатор, ідентичний натуральному дивану",
      ],
      effects: [
        "Скасовує всі плани на вечір",
        "Діє 8–10 серій (один сезон)",
        "Може викликати фразу «та ну, ще одну»",
        "Не рекомендовано пити перед роботою о 9:00",
      ],
    },
    {
      num: 2,
      slug: "testla",
      name: "Testla",
      date: "2026-11-30",
      rarity: "Rare",
      kind: "Електролітик «Автопілот»",
      parodyOf: "Tesla",
      accent: "#ff4e6a",
      dark: "#1a0c2e",
      tagline: "Електролітик з автопілотом — пʼєш сам, руки можна не тримати.",
      taste: [
        "Перший ковток тихий — ніякого гулу двигуна. Потім розгін до 100 за 2,1 секунди.",
        "Післясмак оновлюється «по повітрю» щоночі, тож завтра він може бути зовсім іншим.",
      ],
      ingredients: [
        "Електроліти (дуже багато електролітів)",
        "Full Self-Drinking (Beta)",
        "Смак з оновленнями «по повітрю»",
        "Аромат «новий салон»",
      ],
      effects: [
        "Заряджає до 80% за 15 хвилин",
        "Іноді різко гальмує перед тінню",
        "Відкривається лише через застосунок",
        "Ціна банки змінюється без попередження",
      ],
    },
    {
      num: 3,
      slug: "grand-thirst",
      name: "Grand Thirst Auto VI",
      date: "2026-11-30",
      rarity: "Epic",
      kind: "Енергетик «Взяв відгул»",
      parodyOf: "Grand Theft Auto VI",
      accent: "#ff3d9a",
      dark: "#120a2e",
      tagline: "13 років чекали — тепер можна пити. Сон опційно.",
      taste: [
        "Перший ковток — як перші хвилини після запуску: ти не віриш, що це нарешті сталося.",
        "Далі тропічний неон і морський бриз. Післясмак — «ще одна місія», і раптом уже ранок.",
      ],
      ingredients: [
        "13 років очікування (нарешті розлито)",
        "Екстракт відгулу",
        "Тропічний неон і морський бриз",
        "Сік «ще одна місія»",
      ],
      effects: [
        "4 дні відгулу — це мінімум",
        "Сон стає опційним",
        "Версії для ПК поки немає",
        "Може спричинити купівлю нової консолі",
      ],
    },
  ];

  // колір плашки рідкості
  const RARITY = { Common: "#cfd3dc", Rare: "#3db7ff", Epic: "#b36bff", Legendary: "#ffcc33" };
  const rarityColor = r => RARITY[r] || RARITY.Legendary;

  const UPDATED = ART.map(a => a.date).sort().pop();
  const pad = n => String(n).padStart(3, "0");
  const files = a => ({
    label: `/assets/art/${a.slug}/label.jpg`,
    cover: `/assets/art/${a.slug}/cover.webp`,
    og: `/assets/art/${a.slug}/og.jpg`,
  });

  return { ART, UPDATED, pad, files, rarityColor };
});
