// Забирає обкладинки, згенеровані ШІ в Canva: tools/covers-inbox.json {slug статті: URL експорту}.
// Кладе їх у assets/uploads/<дата>-<slug>-ai.jpg. Статті (data/posts.json) не змінює,
// тому пости в Telegram і сторіз не запускаються.
import { readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";

const inbox = "tools/covers-inbox.json";
if (!existsSync(inbox)) process.exit(0);
const todo = JSON.parse(readFileSync(inbox, "utf8"));
const posts = JSON.parse(readFileSync("data/posts.json", "utf8"));

for (const [slug, url] of Object.entries(todo)) {
  try {
    const post = posts.find(p => p.slug === slug);
    if (!post) throw new Error("немає такої статті");
    const u = new URL(url);
    if (u.protocol !== "https:" || u.hostname !== "export-download.canva.com") throw new Error("дозволено лише експорт Canva");
    const res = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = Buffer.from(await res.arrayBuffer());
    if (data[0] !== 0xff || data[1] !== 0xd8 || data.length > 3_000_000) throw new Error("це не JPEG до 3 МБ");
    writeFileSync(`assets/uploads/${post.date.replace(/-/g, "")}-${slug.slice(0, 50)}-ai.jpg`, data);
    delete todo[slug];
  } catch (e) { console.log(`::warning::${slug}: обкладинку не взято (${e.message})`); }
}
if (Object.keys(todo).length) writeFileSync(inbox, JSON.stringify(todo, null, 1));
else rmSync(inbox);
