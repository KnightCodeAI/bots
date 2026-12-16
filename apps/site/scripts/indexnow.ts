import { SITE } from "@/lib/site";

const KEY = "6215dc1f13f093a2f44c03f379dc96b1";

const sitemap = await (await fetch(`${SITE.url}/sitemap.xml`)).text();
const urlList = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(SITE.url).host, key: KEY, keyLocation: `${SITE.url}/${KEY}.txt`, urlList }),
});
console.log(`IndexNow: ${response.status} for ${urlList.length} URLs`);
if (!response.ok) process.exit(1);
