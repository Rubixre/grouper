import { calendarYear, withAgeQuery } from "../lib/age.js";
import { mergeSources, pricedHitCount } from "../lib/filter.js";
import { searchBlockers, suggestionBlockers } from "../lib/liste.js";
import { PRISJAKT_PAGE, PRISJAKT_PAGES, PRISJAKT_SHOW } from "../lib/settings.js";
import { suggestGifts } from "./assistant.js";
import { searchFinn } from "./finn.js";
import { searchPrisjakt } from "./prisjakt.js";

async function sourceHits(search, query) {
  try {
    return { hits: await search(query), error: null };
  } catch (error) {
    return { hits: [], error: error instanceof Error ? error.message : "Søket feilet" };
  }
}

async function collectPrisjakt(search, query, person, rules, savedPrices) {
  let hits = [];
  for (let page = 0; page < PRISJAKT_PAGES; page += 1) {
    let batch;
    try {
      batch = await search(query, undefined, { offset: page * PRISJAKT_PAGE, limit: PRISJAKT_PAGE });
    } catch (error) {
      if (page === 0) return { hits: [], error: error instanceof Error ? error.message : "Søket feilet" };
      break;
    }
    hits = hits.concat(batch);
    const enough = pricedHitCount(hits, person, rules, savedPrices) >= PRISJAKT_SHOW;
    if (enough || batch.length < PRISJAKT_PAGE) break;
  }
  return { hits, error: null };
}

export async function runSearch(person, settings, savedPrices, kind, manualQuery, deps = {}) {
  const year = calendarYear();
  const missing = kind === "manual" ? searchBlockers(person, year) : suggestionBlockers(person, year);
  if (missing.length) {
    return { error: `Fyll inn ${missing.join(", ")} før du søker.`, groups: [] };
  }
  const rules = { ...settings, year };
  if (kind !== "manual") {
    try {
      const suggest = deps.suggestGifts ?? suggestGifts;
      return { error: null, groups: [await suggest(person, rules)] };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Assistenten feilet.", groups: [] };
    }
  }
  const prisjakt = deps.searchPrisjakt ?? searchPrisjakt;
  const finn = deps.searchFinn ?? searchFinn;
  const phrases = [{ label: "Eget søk", text: manualQuery }];

  const groups = [];
  for (const phrase of phrases) {
    const built = withAgeQuery(phrase.text, person.birthYear, settings, year);
    if (!built.query) {
      groups.push({ label: phrase.label, query: "", ageText: "", results: [], errors: ["Søket er tomt."] });
      continue;
    }
    const [fromPrisjakt, fromFinn] = await Promise.all([
      collectPrisjakt(prisjakt, built.query, person, rules, savedPrices),
      sourceHits(finn, built.query),
    ]);
    const errors = [fromPrisjakt.error, fromFinn.error].filter(Boolean);
    groups.push({
      label: phrase.label,
      query: built.query,
      age: built.age,
      adult: built.rule.adult,
      ageText: built.rule.adult ? "" : `${built.rule.low}–${built.rule.high} år`,
      results: mergeSources(fromPrisjakt.hits, fromFinn.hits, person, rules, savedPrices),
      errors,
    });
  }
  return { error: null, groups };
}
