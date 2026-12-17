// The newest posts of the SIGMOD Blog (https://blog.sigmod.org/), read from its Atom feed at build time
// and shown on the home page. If the feed cannot be read, the list is empty and the box is not shown.
// The feed has one <author> per person, in byline order.
const FEED = "https://blog.sigmod.org/feed.xml";
const COUNT = 3;

const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/<[^>]+>/g, "")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
  .replace(/\s+/g, " ").trim();

// An old combined byline can still hold several people in one name, separated by ",", " - " or
// "and", so each name is split as well. Up to MAX_AUTHORS names are listed ("A, B and C"); more
// become "A et al.".
const MAX_AUTHORS = 3;
const splitNames = (names) => names
  .flatMap((n) => n.split(/\s+-\s+|\s*,\s*(?:and\s+)?|\s+and\s+|\s*&\s*/))
  .map((n) => n.trim()).filter(Boolean);
const byline = (names) => names.length > MAX_AUTHORS ? `${names[0]} et al.`
  : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join("");

const pick = (entry, re) => (entry.match(re) || [])[1] || "";

export default async function () {
  try {
    const res = await fetch(FEED, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
      const names = [...e.matchAll(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/g)].map((m) => decode(m[1]));
      return {
        title: decode(pick(e, /<title[^>]*>([\s\S]*?)<\/title>/)),
        url: pick(e, /<link[^>]*rel="alternate"[^>]*href="([^"]+)"/) || pick(e, /<link[^>]*href="([^"]+)"/),
        date: new Date(pick(e, /<published>([^<]+)<\/published>/)),
        authors: byline(splitNames(names)),
      };
    })
      .filter((p) => p.title && p.url && !isNaN(p.date))
      .sort((a, b) => b.date - a.date)
      .slice(0, COUNT);
  } catch (err) {
    console.warn(`[blogPosts] could not read ${FEED}: ${err.message}`);
    return [];
  }
}
