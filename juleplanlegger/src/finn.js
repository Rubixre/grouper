const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

function imageUrl(image) {
  if (!image) return "";
  if (typeof image === "string") return /^https?:\/\//i.test(image) ? image : "";
  if (Array.isArray(image)) return imageUrl(image[0]);
  if (typeof image === "object") return imageUrl(image.url || image.contentUrl || "");
  return "";
}

export function parseFinnHtml(html) {
  const match = String(html ?? "").match(/<script type="application\/ld\+json" id="seoStructuredData">([\s\S]*?)<\/script>/);
  if (!match) return [];
  let data;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return [];
  }
  const list = data?.mainEntity?.itemListElement ?? [];
  const hits = [];
  for (const entry of list) {
    const item = entry?.item ?? entry;
    if (!item?.url || !item?.name) continue;
    const condition = String(item.itemCondition || item.offers?.itemCondition || "");
    if (condition && !condition.includes("UsedCondition")) continue;
    const raw = item.offers?.price;
    const price = raw == null || raw === "" ? null : Number(raw);
    hits.push({
      source: "finn",
      name: String(item.name).trim(),
      url: String(item.url),
      price: price != null && Number.isFinite(price) ? price : null,
      image: imageUrl(item.image),
      category: "",
      description: String(item.description ?? ""),
    });
  }
  return hits;
}

export async function searchFinn(query, fetchImpl = fetch) {
  const url = new URL("https://www.finn.no/recommerce/forsale/search");
  url.searchParams.set("q", query);
  const response = await fetchImpl(url, {
    headers: { accept: "text/html", "user-agent": USER_AGENT },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Finn svarte ${response.status}`);
  return parseFinnHtml(await response.text());
}
