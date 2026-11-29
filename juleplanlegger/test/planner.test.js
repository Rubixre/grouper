import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { ageRule, describesChild, fitsAgeSpan, isChildListing, matchesCategoryTerm, withAgeQuery } from "../lib/age.js";
import { mergeSources, selectHits } from "../lib/filter.js";
import { visibleError } from "../lib/errors.js";
import { sanitizeListe, searchBlockers, suggestionBlockers } from "../lib/liste.js";
import { myShare, priceBand, totals } from "../lib/money.js";
import { defaultSettings } from "../lib/settings.js";
import { pickGifts, planGifts, suggestGifts } from "../src/assistant.js";
import { parseFinnHtml } from "../src/finn.js";
import { normalizePrisjaktNode } from "../src/prisjakt.js";
import { runSearch } from "../src/search.js";
import { start } from "../server.js";

const settings = { ...defaultSettings, year: 2026, childCategories: [...defaultSettings.childCategories] };

test("brutt kontakt med serveren forklares på norsk", () => {
  assert.match(visibleError(new TypeError("Failed to fetch")), /node server\.js/);
  assert.match(visibleError(new TypeError("NetworkError when attempting to fetch resource.")), /127\.0\.0\.1:8787/);
  assert.equal(visibleError(new Error("Listen kunne ikke leses.")), "Listen kunne ikke leses.");
});

test("lik del og tillegg følger spleisereglene", () => {
  assert.equal(myShare(600, { shareCount: 3, extraKr: 0 }), 200);
  assert.equal(myShare(600, { shareCount: 3, extraKr: 100 }), 300);
  assert.equal(myShare(400, { shareCount: 1, extraKr: 100 }), 400);
  assert.equal(myShare(500, { shareCount: 2, extraKr: 0 }), 250);
});

test("oversikten summerer budsjett og din del av valgte gaver", () => {
  const sum = totals([
    { budget: 400, shareCount: 1, extraKr: 0, chosen: { price: 350 } },
    { budget: 200, shareCount: 3, extraKr: 100, chosen: { price: 600 } },
    { budget: 150, shareCount: 1, extraKr: 0, chosen: null },
  ]);
  assert.equal(sum.budget, 750);
  assert.equal(sum.chosen, 650);
});

test("alder er nøyaktig det året personen fyller", () => {
  assert.deepEqual(ageRule(6, settings), { adult: false, span: 0, low: 6, high: 6 });
  assert.deepEqual(ageRule(8, settings), { adult: false, span: 0, low: 8, high: 8 });
  assert.deepEqual(ageRule(17, settings), { adult: false, span: 0, low: 17, high: 17 });
  assert.equal(ageRule(18, settings).adult, true);
  assert.equal(withAgeQuery("strikking", 2018, settings, 2026).query, "strikking");
  assert.equal(withAgeQuery("kaffe", 1986, settings, 2026).query, "kaffe");
  const childRule = ageRule(8, settings);
  assert.equal(fitsAgeSpan({ name: "Duplo", description: "0-2 år", category: "" }, childRule), false);
  assert.equal(fitsAgeSpan({ name: "Brettspill", description: "5-7 år", category: "" }, childRule), false);
  assert.equal(fitsAgeSpan({ name: "Brettspill", description: "6-10 år", category: "" }, childRule), true);
  assert.equal(fitsAgeSpan({ name: "Garn", description: "", category: "Hobby" }, childRule), true);
});

test("budsjett 300 gir verdibånd 270–350", () => {
  assert.deepEqual(priceBand(300), { low: 270, high: 350 });
  assert.deepEqual(priceBand(250), { low: 225, high: 292 });
  assert.deepEqual(priceBand(500), { low: 450, high: 583 });
});

test("barneleker gjenkjennes uten å treffe Babyliss", () => {
  assert.equal(matchesCategoryTerm("baby", "Babyliss krølltang"), false);
  assert.equal(matchesCategoryTerm("leker", "Barn & Familie / Leker / LEGO"), true);
  assert.equal(matchesCategoryTerm("leker", "barneleker til jul"), true);
  assert.equal(describesChild("Duplo fra 3 år", 18), true);
  assert.equal(describesChild("brettspill 6-10 år", 18), true);
  assert.equal(describesChild("fra 18 år", 18), false);
  assert.equal(isChildListing({ name: "LEGO Icons", category: "Barn & Familie / Leker", description: "" }, settings), true);
  assert.equal(isChildListing({ name: "Babyliss krølltang", category: "Hårpleie", description: "" }, settings), false);
  assert.equal(isChildListing({ name: "Ullsokker", category: "", description: "" }, settings), false);
});

test("treff filtreres på verdibånd, voksenregel og kilderekkefølge", () => {
  const adult = { name: "Ada", budget: 500, birthYear: 1980, shareCount: 1, extraKr: 50 };
  const hits = [
    { source: "prisjakt", name: "Dyr", url: "https://www.prisjakt.no/a", price: 800, category: "Kaffe", description: "" },
    { source: "prisjakt", name: "LEGO", url: "https://www.prisjakt.no/b", price: 400, category: "Leker", description: "" },
    { source: "prisjakt", name: "Uten pris", url: "https://www.prisjakt.no/c", price: null, category: "Kaffe", description: "" },
    { source: "prisjakt", name: "Kaffe", url: "https://www.prisjakt.no/d", price: 450, category: "Kaffe", description: "" },
    { source: "prisjakt", name: "Billig", url: "https://www.prisjakt.no/e", price: 50, category: "Kaffe", description: "" },
  ];
  const kept = selectHits(hits, adult, settings, {
    "https://www.prisjakt.no/c": { price: 499, name: "Uten pris" },
  }, 15);
  assert.deepEqual(kept.map((hit) => hit.name), ["Uten pris", "Kaffe"]);
  assert.equal(kept[0].fromSaved, true);
  assert.equal(kept[0].price, 499);

  const child = { name: "Bo", budget: 300, birthYear: 2018, shareCount: 3, extraKr: 0 };
  const childHits = [
    { source: "prisjakt", name: "Duplo", url: "https://www.prisjakt.no/duplo", price: 300, category: "Leker", description: "0-2 år" },
    { source: "prisjakt", name: "Brettspill", url: "https://www.prisjakt.no/spill", price: 280, category: "", description: "6-10 år" },
    { source: "prisjakt", name: "Sokker", url: "https://www.prisjakt.no/sokker", price: 50, category: "", description: "" },
    { source: "prisjakt", name: "LEGO", url: "https://www.prisjakt.no/lego", price: 300, category: "Leker", description: "" },
  ];
  const toys = selectHits(childHits, child, settings, {}, 15);
  assert.deepEqual(toys.map((hit) => hit.name), ["Brettspill", "LEGO"]);
  assert.equal(toys[1].myShare, 100);

  const merged = mergeSources(
    [{ source: "prisjakt", name: "Først", url: "https://www.prisjakt.no/1", price: 500, category: "", description: "" }],
    [{ source: "finn", name: "Så Finn", url: "https://www.finn.no/1", price: 500, category: "", description: "" }],
    adult,
    settings,
    {},
  );
  assert.deepEqual(merged.map((hit) => hit.source), ["prisjakt", "finn"]);
});

test("Finn-parseren beholder brukte annonser i kildens rekkefølge", () => {
  const html = `<script type="application/ld+json" id="seoStructuredData">${JSON.stringify({
    mainEntity: {
      itemListElement: [
        { item: { name: "Ullsokker", url: "https://www.finn.no/1", image: "https://images.finn.no/sokker.jpg", itemCondition: "https://schema.org/UsedCondition", offers: { price: "200" }, description: "Varme sokker" } },
        { item: { name: "Ny jakke", url: "https://www.finn.no/2", itemCondition: "https://schema.org/NewCondition", offers: { price: "50" } } },
        { item: { name: "Sykkel uten pris", url: "https://www.finn.no/3", itemCondition: "https://schema.org/UsedCondition" } },
      ],
    },
  })}</script>`;
  const hits = parseFinnHtml(html);
  assert.deepEqual(hits.map((hit) => [hit.name, hit.price, hit.image]), [
    ["Ullsokker", 200, "https://images.finn.no/sokker.jpg"],
    ["Sykkel uten pris", null, ""],
  ]);
});

test("Prisjakt-treff får kategori og lenke", () => {
  const hit = normalizePrisjaktNode({
    __typename: "Product",
    name: "Friele",
    pathName: "/product.php?p=1",
    category: { path: [{ name: "Matvarer" }, { name: "Kaffe" }] },
    priceSummary: { regular: 100 },
    media: { first: "https://cdn.pji.nu/product/standard/800/1.jpg" },
  });
  assert.equal(hit.url, "https://www.prisjakt.no/product.php?p=1");
  assert.equal(hit.category, "Matvarer / Kaffe");
  assert.equal(hit.price, 100);
  assert.equal(hit.image, "https://cdn.pji.nu/product/standard/800/1.jpg");
});

test("prisjakt bladde videre til verdibåndet har treff, og barnesøket er uten alder i teksten", async () => {
  const seen = [];
  const adult = await runSearch(
    { name: "Ada", budget: 300, birthYear: 1980, interests: ["kaffe"], shareCount: 1, extraKr: 0 },
    settings,
    {},
    "manual",
    "kaffe",
    {
      searchPrisjakt: async (_query, _fetchImpl, options) => {
        seen.push(options.offset);
        if (options.offset === 0) {
          return Array.from({ length: 60 }, (_, index) => ({
            source: "prisjakt",
            name: `Billig ${index}`,
            url: `https://www.prisjakt.no/c/${index}`,
            price: 40,
            category: "Kaffe",
            description: "",
          }));
        }
        return [{
          source: "prisjakt",
          name: "Rett",
          url: "https://www.prisjakt.no/rett",
          price: 300,
          image: "https://cdn.example/a.jpg",
          category: "Kaffe",
          description: "",
        }];
      },
      searchFinn: async () => [{
        source: "finn",
        name: "Billig finn",
        url: "https://www.finn.no/x",
        price: 50,
        category: "",
        description: "",
      }],
    },
  );
  assert.deepEqual(seen, [0, 60]);
  assert.equal(adult.groups[0].query, "kaffe");
  assert.deepEqual(adult.groups[0].results.map((hit) => hit.name), ["Rett"]);
  assert.equal(adult.groups[0].results[0].image, "https://cdn.example/a.jpg");

  const child = await runSearch(
    { name: "Bo", budget: 300, birthYear: 2018, interests: ["strikking"], shareCount: 1, extraKr: 0 },
    settings,
    {},
    "manual",
    "strikking",
    {
      searchPrisjakt: async () => [
        { source: "prisjakt", name: "Baby", url: "https://www.prisjakt.no/baby", price: 300, category: "", description: "0-2 år" },
        { source: "prisjakt", name: "Garn", url: "https://www.prisjakt.no/garn", price: 280, category: "Hobby", description: "" },
      ],
      searchFinn: async () => [],
    },
  );
  assert.equal(child.groups[0].query, "strikking");
  assert.deepEqual(child.groups[0].results.map((hit) => hit.name), ["Garn"]);
});

test("søk krever navn, budsjett og fødselsår, ikke stikkord", () => {
  assert.deepEqual(searchBlockers({ name: "Ada", budget: 100, birthYear: 1980, interests: [] }, 2026), []);
  assert.deepEqual(searchBlockers({ name: "", budget: null, birthYear: null }, 2026), ["navn", "budsjett", "fødselsår"]);
  assert.deepEqual(searchBlockers({ name: "Ada", budget: 100, birthYear: 2030 }, 2026), ["fødselsår"]);
  assert.deepEqual(suggestionBlockers({ name: "Ada", budget: 100, birthYear: 1980, gender: "kvinne" }, 2026), []);
  assert.deepEqual(suggestionBlockers({ name: "Ada", budget: 100, birthYear: 1980 }, 2026), ["kjønn"]);
});

test("assistenten bruker kjønn, alder og interesser, og holder seg i verdibåndet", async () => {
  const child = { name: "Agathe", budget: 300, birthYear: 2016, gender: "jente", interests: ["tegning"], shareCount: 2, extraKr: 0 };
  const ideas = pickGifts(child, settings);
  assert.deepEqual(ideas.map((hit) => hit.name), [
    "Staedtler pigment liner, 6 stk, og skissebok A4",
    "Caran d'Ache Fibralo, 15 tusjer",
  ]);
  assert.ok(ideas.every((hit) => hit.price >= 270 && hit.price <= 350));
  assert.equal(ideas[0].myShare, 149.5);
  assert.match(ideas[0].url, /^https:\/\/www\.google\.com\/search/);

  const boy = pickGifts({ name: "Bo", budget: 300, birthYear: 2018, gender: "gutt", interests: ["fotball"], shareCount: 1, extraKr: 0 }, settings);
  assert.equal(boy[0].name, "Select Numero 10 fotball, størrelse 4");
  assert.ok(boy.every((hit) => /fotball/i.test(hit.name)));
  const cheaper = pickGifts({ name: "Bo", budget: 250, birthYear: 2018, gender: "gutt", interests: ["fotball"], shareCount: 1, extraKr: 0 }, settings);
  assert.equal(cheaper[0].name, "Select Talento fotball, størrelse 4");
  assert.equal(cheaper.some((hit) => hit.price >= 270), false);

  const mixed = planGifts({ name: "Agathe", budget: 300, birthYear: 2016, gender: "jente", interests: ["tegning", "gaming", "dinosaurer"], shareCount: 1, extraKr: 0 }, settings);
  assert.deepEqual(mixed.hits.slice(0, 3).map((hit) => hit.name), [
    "Staedtler pigment liner, 6 stk, og skissebok A4",
    "Nintendo eShop gavekort, 300 kr",
    "Caran d'Ache Fibralo, 15 tusjer",
  ]);
  assert.deepEqual(mixed.misses, ["dinosaurer"]);
  const explained = await suggestGifts({ name: "Agathe", budget: 300, birthYear: 2016, gender: "jente", interests: ["tegning", "dinosaurer"], shareCount: 1, extraKr: 0 }, settings);
  assert.match(explained.errors[0], /dinosaurer/);
  assert.equal(explained.basis.includes("tegning, dinosaurer"), true);

  const farm = pickGifts({ name: "Bo", budget: 500, birthYear: 2020, gender: "gutt", interests: ["gård"], shareCount: 1, extraKr: 0 }, settings);
  assert.equal(farm[0].name, "Playmobil Country stor låve med dyr");
  assert.equal(farm.length, 4);
  assert.ok(farm.every((hit) => hit.price >= 450 && hit.price <= 583));
  assert.equal(farm.some((hit) => /fotball|skyline/i.test(hit.name)), false);

  const nine = pickGifts({ name: "Ida", budget: 250, birthYear: 2017, gender: "jente", interests: ["tegning"], shareCount: 1, extraKr: 0 }, settings);
  assert.equal(nine[0].name, "Faber-Castell Goldfaber Aqua, 12 tusjer");
  assert.equal(nine.some((hit) => hit.name.startsWith("Staedtler")), false);

  const adult = pickGifts({ name: "Ada", budget: 300, birthYear: 1980, gender: "kvinne", interests: [] }, settings);
  assert.ok(adult.length > 0);
  assert.ok(adult.every((hit) => hit.price >= 270 && hit.price <= 350));
  assert.equal(adult.some((hit) => /lego|duplo|fotball|tusj/i.test(hit.name)), false);
  assert.equal(adult.some((hit) => hit.name.startsWith("Proraso")), false);

  let called = false;
  const result = await runSearch(child, settings, {}, "interests", "", {
    searchPrisjakt: async () => { called = true; return []; },
    searchFinn: async () => { called = true; return []; },
  });
  assert.equal(called, false);
  assert.equal(result.error, null);
  assert.equal(result.groups[0].results[0].name, "Staedtler pigment liner, 6 stk, og skissebok A4");
  assert.equal(result.groups[0].source, "assistent");

  const stored = sanitizeListe({
    people: [{
      id: "person-03",
      name: "Ada",
      gender: "robot",
      budget: 300,
      birthYear: 1980,
      chosen: { name: "Bok", price: 250, url: "", source: "assistent", note: "Rolig lesing." },
    }],
  });
  assert.equal(stored.people[0].gender, "");
  assert.equal(stored.people[0].chosen.source, "assistent");
  assert.equal(stored.people[0].chosen.note, "Rolig lesing.");
  assert.equal((await suggestGifts(child, settings)).results[0].name, "Staedtler pigment liner, 6 stk, og skissebok A4");
  const migrated = sanitizeListe({ settings: { youngSpan: 1, olderSpan: 2, youngMaxAge: 6 } });
  assert.equal(migrated.settings.youngSpan, 0);
  assert.equal(migrated.settings.olderSpan, 0);
  const custom = sanitizeListe({ settings: { youngSpan: 1, olderSpan: 2, ageSpanVersion: 2 } });
  assert.equal(custom.settings.youngSpan, 1);
  assert.equal(custom.settings.olderSpan, 2);
});

test("listen saneres og serveren lagrer den", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "jule-"));
  process.env.JULELISTE_PATH = path.join(directory, "juleliste.json");
  const server = await start(0);
  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;
    const empty = await fetch(`${base}/api/liste`).then((response) => response.json());
    assert.equal(empty.people.length, 0);
    const saved = await fetch(`${base}/api/liste`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        people: [{
          id: "person-01",
          name: "  Ada  ",
          budget: "400",
          birthYear: 1986,
          interests: ["Kaffe", "kaffe"],
          status: "kjopt",
          shareCount: 3,
          extraKr: 100,
          chosen: null,
        }],
        savedPrices: { "https://www.finn.no/1": { price: 90, name: "Sokker" } },
        settings: { youngMaxAge: 30, adultAge: 18, childCategories: ["leker", "leker"] },
      }),
    }).then((response) => response.json());
    assert.equal(saved.people[0].name, "Ada");
    assert.equal(saved.people[0].interests.length, 1);
    assert.equal(saved.people[0].shareCount, 3);
    assert.equal(saved.settings.youngMaxAge, 17);
    assert.deepEqual(saved.settings.childCategories, ["leker"]);
    const file = JSON.parse(await readFile(process.env.JULELISTE_PATH, "utf8"));
    assert.equal(file.savedPrices["https://www.finn.no/1"].price, 90);
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    const v6 = await fetch(`http://[::1]:${port}/api/liste`).then((response) => response.json());
    assert.equal(v6.people[0].name, "Ada");
    assert.match(await page.text(), /Juleplanlegger/);
  } finally {
    server.close();
    delete process.env.JULELISTE_PATH;
  }
});

test("sanitizeListe kaster ikke bort en valgt gave med pris og lenke", () => {
  const liste = sanitizeListe({
    people: [{
      id: "person-02",
      name: "Bo",
      budget: 200,
      birthYear: 2018,
      interests: [],
      status: "ikke-kjopt",
      shareCount: 1,
      extraKr: 0,
      chosen: { name: "Bok", price: 150, url: "https://www.prisjakt.no/product.php?p=1", source: "prisjakt" },
    }],
  });
  assert.equal(liste.people[0].chosen.name, "Bok");
  assert.equal(liste.people[0].status, "ikke-kjopt");
});
