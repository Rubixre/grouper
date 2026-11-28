import { PRISJAKT_SCAN } from "../lib/settings.js";

const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
const ENDPOINT = "https://www.prisjakt.no/_internal/bff";

const QUERY = `query searchPage($query: String!, $offset: Int, $limit: Int) {
  newSearch(query: $query) {
    errorOccured
    results {
      products(offset: $offset, limit: $limit) {
        nodes {
          ... on Product {
            __typename
            id
            name
            pathName
            category { path { name } }
            priceSummary { regular }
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
      category: "",
      description: "",
    };
  }
  return null;
}

export async function searchPrisjakt(query, fetchImpl = fetch, limit = PRISJAKT_SCAN) {
  const response = await fetchImpl(ENDPOINT, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "user-agent": USER_AGENT,
    },
    body: JSON.stringify({ query: QUERY, variables: { query, offset: 0, limit } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Prisjakt svarte ${response.status}`);
  const body = await response.json();
  if (body.errors?.length) throw new Error("Prisjakt kunne ikke søke");
  const nodes = body.data?.newSearch?.results?.products?.nodes ?? [];
  return nodes.map(normalizePrisjaktNode).filter(Boolean);
}
