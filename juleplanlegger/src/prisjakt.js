import { PRISJAKT_PAGE } from "../lib/settings.js";

const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
const ENDPOINT = "https://www.prisjakt.no/_internal/bff";

const QUERY = `query searchPage($query: String!, $offset: Int, $limit: Int) {
  newSearch(query: $query) {
    errorOccured
    results {
      products(offset: $offset, limit: $limit, sort: popularity, order: desc) {
        nodes {
          ... on Product {
            __typename
            id
            name
            pathName
            category { path { name } }
            priceSummary { regular }
            media { first(width: _280) }
          }
          ... on Offer {
            __typename
            offerId: id
            name
            externalUri
            offerPrice { regular }
          }
        }
      }
    }
  }
}`;

export function normalizePrisjaktNode(node) {
  if (!node?.name) return null;
  if (node.__typename === "Product" && node.pathName) {
    const price = node.priceSummary?.regular;
    return {
      source: "prisjakt",
      name: String(node.name).trim(),
      url: node.pathName.startsWith("http") ? node.pathName : `https://www.prisjakt.no${node.pathName}`,
      price: price == null ? null : Number(price),
      image: typeof node.media?.first === "string" ? node.media.first : "",
      category: (node.category?.path ?? []).map((part) => part.name).filter(Boolean).join(" / "),
      description: "",
    };
  }
  if (node.__typename === "Offer" && node.externalUri) {
    const price = node.offerPrice?.regular;
    return {
      source: "prisjakt",
      name: String(node.name).trim(),
      url: String(node.externalUri),
      price: price == null ? null : Number(price),
      image: "",
      category: "",
      description: "",
    };
  }
  return null;
}

export async function searchPrisjakt(query, fetchImpl = fetch, options = {}) {
  const limit = typeof options === "number" ? options : (options.limit ?? PRISJAKT_PAGE);
  const offset = typeof options === "number" ? 0 : (options.offset ?? 0);
  const response = await fetchImpl(ENDPOINT, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "user-agent": USER_AGENT,
    },
    body: JSON.stringify({ query: QUERY, variables: { query, offset, limit } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Prisjakt svarte ${response.status}`);
  const body = await response.json();
  if (body.errors?.length) throw new Error("Prisjakt kunne ikke søke");
  const nodes = body.data?.newSearch?.results?.products?.nodes ?? [];
  return nodes.map(normalizePrisjaktNode).filter(Boolean);
}
