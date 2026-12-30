// Забирає обкладинки, згенеровані ШІ в Canva: tools/covers-inbox.json {id статті з черги: URL експорту}.
// Кладе їх у assets/uploads/ai-<id>.jpg ще ДО публікації статті (її бере publish-article.mjs з aiCover: true).
// data/posts.json не змінює, тому пости в Telegram і сторіз не запускаються.
import { readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";

const inbox = "tools/covers-inbox.json";
if (!existsSync(inbox)) process.exit(0);
const todo = JSON.parse(readFileSync(inbox, "utf8"));

for (const [id, url] of Object.entries(todo)) {
  try {
    if (!/^[a-z0-9_-]+$/i.test(id)) throw new Error("поганий id");
    const u = new URL(url);
    if (u.protocol !== "https:" || u.hostname !== "export-download.canva.com") throw new Error("дозволено лише експорт Canva");
    const res = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = Buffer.from(await res.arrayBuffer());
    if (data[0] !== 0xff || data[1] !== 0xd8 || data.length > 3_000_000) throw new Error("це не JPEG до 3 МБ");
    writeFileSync(`assets/uploads/ai-${id}.jpg`, data);
    delete todo[id];
  } catch (e) { console.log(`::warning::${id}: обкладинку не взято (${e.message})`); }
}
if (Object.keys(todo).length) writeFileSync(inbox, JSON.stringify(todo, null, 1));
else rmSync(inbox);
