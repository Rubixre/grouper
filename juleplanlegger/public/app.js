import { ageSummary, calendarYear } from "/lib/age.js";
import { visibleError } from "/lib/errors.js";
import { searchBlockers, suggestionBlockers } from "/lib/liste.js";
import { aboveBand, formatKr, inPriceBand, myShare, priceBand, totals } from "/lib/money.js";
import { genderLabel, genders, statusLabel, statuses } from "/lib/settings.js";

const app = document.querySelector("#app");
let liste = null;
let draft = null;
let notice = "";

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "className") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value != null) node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function route() {
  const hash = location.hash || "#/";
  if (hash === "#/innstillinger") return { name: "settings" };
  if (hash === "#/ny") return { name: "edit", id: null };
  const match = hash.match(/^#\/person\/([^/]+)$/);
  if (match) return { name: "edit", id: decodeURIComponent(match[1]) };
  return { name: "home" };
}

async function loadListe() {
  const response = await fetch("/api/liste");
  if (!response.ok) throw new Error("Listen kunne ikke leses.");
  liste = await response.json();
}

async function saveListe() {
  const response = await fetch("/api/liste", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(liste),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Kunne ikke lagre.");
  liste = body;
}

function personById(id) {
  return liste.people.find((person) => person.id === id) ?? null;
}

function field(label, input) {
  return el("label", {}, [el("span", { text: label }), input]);
}

function renderHome() {
  const sum = totals(liste.people);
  const year = calendarYear();
  app.append(
    el("h1", { text: "Hvem som får gave" }),
    el("p", { className: "lede", text: "Budsjettet er omtrentlig verdi på gaven. 300 kroner viser gaver fra 270 til 350. Det du betaler kan være lavere når dere deler." }),
    el("section", { className: "totals" }, [
      el("div", { className: "total" }, [
        el("span", { text: "Omtrentlig gaveverdi" }),
        el("strong", { text: formatKr(sum.budget) }),
        el("small", { text: "Summen av budsjettene" }),
      ]),
      el("div", { className: "total" }, [
        el("span", { text: "Du betaler" }),
        el("strong", { text: formatKr(sum.chosen) }),
        el("small", { text: "Din del av valgte gaver" }),
      ]),
    ]),
    el("div", { className: "toolbar" }, [
      el("p", { className: "muted", text: liste.people.length === 1 ? "1 person" : `${liste.people.length} personer` }),
      el("a", { href: "#/ny", className: "chip", text: "Ny person" }),
    ]),
  );
  if (liste.people.length === 0) {
    app.append(el("div", { className: "card empty" }, [
      el("h2", { text: "Listen er tom" }),
      el("p", { text: "Legg inn den første personen. Fødselsår, budsjett og stikkord kan komme etter navnet." }),
    ]));
    return;
  }
  const list = el("div", { className: "people" });
  for (const person of liste.people) {
    const share = myShare(person.chosen?.price, person);
    const over = aboveBand(person.chosen?.price, person.budget);
    const age = person.birthYear == null ? "Alder ukjent" : `Fyller ${year - person.birthYear} år i ${year}`;
    const who = [genderLabel(person.gender), age].filter(Boolean).join(" · ");
    const band = priceBand(person.budget);
    list.append(el("a", { className: "card person", href: `#/person/${person.id}` }, [
      el("span", {}, [el("b", { text: person.name }), el("small", { text: who })]),
      el("span", {}, [
        el("small", { className: "meta", text: "Omtrentlig verdi" }),
        el("b", { text: person.budget == null ? "—" : formatKr(person.budget) }),
        el("small", { text: band ? `${formatKr(band.low)}–${formatKr(band.high)}` : " " }),
      ]),
      el("span", {}, [el("span", { className: person.status === "ikke-kjopt" ? "pill" : "pill done", text: statusLabel(person.status) })]),
      el("span", {}, [
        el("small", { className: "meta", text: "Du betaler" }),
        el("b", { text: share == null ? "—" : formatKr(share) }),
      ]),
      el("span", {}, [
        el("b", { text: person.chosen?.name ?? "Ingen valgt" }),
        over ? el("small", { className: "error", text: "Over verdibåndet" }) : el("small", { text: person.chosen ? "Din del av gaven" : " " }),
      ]),
    ]));
  }
  app.append(list);
}

function numberValue(input) {
  if (input.value.trim() === "") return null;
  const value = Number(input.value);
  return Number.isFinite(value) ? value : null;
}

function renderEdit(id) {
  const existing = id ? personById(id) : null;
  if (id && !existing) {
    app.append(el("h1", { text: "Fant ikke personen" }), el("a", { href: "#/", text: "Tilbake til oversikten" }));
    return;
  }
  if (!draft || draft.id !== id) {
    draft = existing
      ? structuredClone(existing)
      : {
          id: crypto.randomUUID(),
          name: "",
          budget: null,
          birthYear: null,
          interests: [],
          gender: "",
          status: "ikke-kjopt",
          shareCount: 1,
          extraKr: 0,
          chosen: null,
        };
  }
  const year = calendarYear();
  const name = el("input", { id: "person-name", value: draft.name, autocomplete: "name", required: "true" });
  const budget = el("input", { id: "person-budget", type: "number", min: "0", step: "1", value: draft.budget ?? "" });
  const budgetHint = el("p", { className: "hint" });
  const birthYear = el("input", { type: "number", min: "1900", max: "2100", step: "1", value: draft.birthYear ?? "" });
  const gender = el("select", {}, [
    el("option", { value: "", text: "Velg kjønn" }),
    ...genders.map((item) => el("option", {
      value: item.id,
      text: item.label,
      ...(item.id === draft.gender ? { selected: "selected" } : {}),
    })),
  ]);
  const shareCount = el("input", { type: "number", min: "1", step: "1", value: String(draft.shareCount) });
  const extra = el("input", { type: "number", min: "0", step: "1", value: String(draft.extraKr) });
  const status = el("select", {}, statuses.map((item) => el("option", { value: item.id, text: item.label, ...(item.id === draft.status ? { selected: "selected" } : {}) })));
  const interestInput = el("input", { placeholder: "For eksempel strikking" });
  const message = el("p", { className: "hint", id: "form-message" });
  if (notice) {
    message.textContent = notice;
    notice = "";
  }
  const ageLine = el("p", { className: "hint", text: draft.birthYear ? ageSummary(draft.birthYear, liste.settings, year) : "Fødselsår mangler." });
  const chips = el("div", { className: "chips" });
  const results = el("div", { id: "results" });
  const manual = el("input", { placeholder: "Skriv et søk" });

  function syncAge() {
    ageLine.textContent = draft.birthYear ? ageSummary(draft.birthYear, liste.settings, year) : "Fødselsår mangler.";
  }
  function syncBudget() {
    const band = priceBand(draft.budget);
    budgetHint.textContent = band
      ? `Søket viser gaver verdt ${formatKr(band.low)}–${formatKr(band.high)}. Det du betaler kan være lavere når dere deler.`
      : "Legg inn omtrentlig verdi på gaven.";
  }
  function drawChips() {
    chips.replaceChildren(...draft.interests.map((interest) => el("button", {
      type: "button",
      className: "chip",
      text: `${interest} ×`,
      onClick: () => {
        draft.interests = draft.interests.filter((item) => item !== interest);
        drawChips();
        results.replaceChildren();
      },
    })));
  }
  function addInterest() {
    const raw = interestInput.value.trim();
    if (!raw) return;
    for (const part of raw.split(/[,;]+/)) {
      const label = part.trim().slice(0, 40);
      if (!label) continue;
      if (!draft.interests.some((item) => item.toLowerCase() === label.toLowerCase())) draft.interests.push(label);
    }
    interestInput.value = "";
    drawChips();
    results.replaceChildren();
  }
  function readForm() {
    draft.name = name.value.trim();
    draft.budget = numberValue(budget);
    draft.birthYear = numberValue(birthYear) == null ? null : Math.trunc(numberValue(birthYear));
    draft.gender = gender.value;
    draft.shareCount = Math.max(1, Math.trunc(numberValue(shareCount) ?? 1));
    draft.extraKr = Math.max(0, numberValue(extra) ?? 0);
    draft.status = status.value;
    syncAge();
    syncBudget();
  }
  syncBudget();
  for (const input of [budget, birthYear, shareCount, extra]) {
    input.addEventListener("input", () => {
      readForm();
      results.replaceChildren();
    });
  }
  name.addEventListener("input", readForm);
  gender.addEventListener("change", readForm);
  status.addEventListener("change", readForm);
  drawChips();

  const chosen = el("div", { id: "chosen" });
  function drawChosen() {
    chosen.replaceChildren();
    if (!draft.chosen) {
      chosen.append(el("p", { className: "muted", text: "Ingen gave er valgt." }));
      return;
    }
    const share = myShare(draft.chosen.price, draft);
    const over = aboveBand(draft.chosen.price, draft.budget);
    chosen.append(
      el("h3", { text: draft.chosen.name }),
      el("p", {}, [
        document.createTextNode(`${draft.chosen.source === "assistent" ? "Anslått" : "I butikken"} ${formatKr(draft.chosen.price)}. Din del ${formatKr(share)}. `),
        draft.chosen.url
          ? el("a", { href: draft.chosen.url, target: "_blank", rel: "noopener noreferrer", text: draft.chosen.source === "assistent" ? "Søk etter gaven" : "Åpne annonsen" })
          : document.createTextNode(""),
      ]),
    );
    if (draft.chosen.note) chosen.append(el("p", { text: draft.chosen.note }));
    if (over) chosen.append(el("p", { className: "error", text: "Gaven koster mer enn verdibåndet. Den blir stående til du bytter eller fjerner den." }));
    chosen.append(el("button", { type: "button", className: "secondary", text: "Fjern valgt gave", onClick: async () => {
      draft.chosen = null;
      drawChosen();
      await persist();
    } }));
  }
  drawChosen();

  async function persist(options = {}) {
    addInterest();
    readForm();
    if (!draft.name) {
      message.textContent = "Skriv inn et navn før du lagrer.";
      message.className = "error";
      return false;
    }
    const wasNew = !personById(draft.id);
    const index = liste.people.findIndex((person) => person.id === draft.id);
    if (index === -1) liste.people.push(structuredClone(draft));
    else liste.people[index] = structuredClone(draft);
    try {
      await saveListe();
      if (options.resetAfterNew && wasNew) {
        notice = `${draft.name} er lagret. Skjemaet er klart for neste person.`;
        draft = null;
        window.scrollTo(0, 0);
        if ((location.hash || "#/") !== "#/ny") location.hash = "#/ny";
        else render();
        return true;
      }
      draft = structuredClone(personById(draft.id));
      if (!options.quiet) {
        message.textContent = "Lagret.";
        message.className = "hint";
      }
      const heading = document.querySelector("#page-title");
      if (heading) heading.textContent = draft.name;
      const next = `#/person/${draft.id}`;
      if (location.hash !== next) {
        if (options.replaceUrl) history.replaceState(null, "", next);
        else location.hash = next;
      }
      ensureDelete();
      return true;
    } catch (error) {
      if (wasNew) liste.people = liste.people.filter((person) => person.id !== draft.id);
      message.textContent = visibleError(error);
      message.className = "error";
      return false;
    }
  }

  function reveal(node) {
    requestAnimationFrame(() => node.scrollIntoView({ block: "start" }));
  }

  async function search(kind) {
    const waiting = kind === "manual" ? "Henter tilbud…" : "Henter forslag…";
    message.textContent = waiting;
    message.className = "hint";
    results.replaceChildren(el("p", { className: "hint", text: waiting }));
    reveal(results);
    let saved = false;
    try {
      saved = await persist({ quiet: true, replaceUrl: true });
    } catch (error) {
      message.textContent = visibleError(error);
      message.className = "error";
      results.replaceChildren();
      return;
    }
    if (!saved) {
      results.replaceChildren();
      return;
    }
    const missing = kind === "manual" ? searchBlockers(draft) : suggestionBlockers(draft);
    if (missing.length) {
      const text = `Fyll inn ${missing.join(", ")} før du søker.`;
      message.textContent = text;
      message.className = "error";
      results.replaceChildren(el("p", { className: "error", text }));
      reveal(message);
      return;
    }
    try {
      const response = await fetch("/api/sok", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ person: draft, kind, query: manual.value }),
      });
      const body = await response.json();
      results.replaceChildren();
      if (!response.ok || body.error) {
        const text = body.error || "Søket feilet.";
        message.textContent = text;
        message.className = "error";
        results.append(el("p", { className: "error", text }));
        reveal(message);
        return;
      }
      if (body.groups.length === 0) {
        message.textContent = "Ingen søk å kjøre.";
        message.className = "error";
        results.append(el("p", { text: "Ingen søk å kjøre." }));
        return;
      }
      const count = body.groups.reduce((sum, group) => sum + (group.results?.length ?? 0), 0);
      message.textContent = count === 1 ? "1 forslag under." : `${count} forslag under.`;
      message.className = "hint";
      for (const group of body.groups) {
        drawGroup(group, results, async () => {
          drawChosen();
          document.querySelector("#chosen")?.scrollIntoView({ behavior: "smooth", block: "center" });
          await persist();
        });
      }
      reveal(results);
    } catch (error) {
      message.textContent = visibleError(error);
      message.className = "error";
      results.replaceChildren();
    }
  }

  const budgetField = field("Budsjett, omtrentlig verdi", budget);
  budgetField.append(budgetHint);
  app.append(
    el("p", {}, [el("a", { href: "#/", text: "Tilbake til oversikten" })]),
    el("h1", { id: "page-title", text: existing ? draft.name || "Person" : "Ny person" }),
    el("form", { className: "panel grid", onSubmit: (event) => { event.preventDefault(); persist({ resetAfterNew: true }); } }, [
      field("Navn", name),
      budgetField,
      field("Fødselsår", birthYear),
      field("Kjønn", gender),
      field("Status", status),
      field("Antall som deler, inkludert deg", shareCount),
      field("Tillegg i kroner, bare ved spleis", extra),
      el("div", { className: "span-2" }, [
        el("span", { className: "muted", text: "Stikkord" }),
        el("div", { className: "search-row" }, [
          interestInput,
          el("button", { type: "button", className: "secondary", text: "Legg til", onClick: addInterest }),
        ]),
        chips,
      ]),
      el("div", { className: "span-2 actions" }, [
        el("button", { type: "submit", text: "Lagre" }),
        el("button", { type: "button", text: "Hent forslag", onClick: () => search("interests") }),
      ]),
      message,
      ageLine,
      el("p", { className: "hint", text: "Hvert stikkord gir egne forslag. Tekst som står i feltet tas med, også om du ikke har trykket Legg til. Endrer du budsjett, alder eller stikkord, trykk Hent forslag på nytt." }),
    ]),
    results,
    el("section", { className: "panel" }, [
      el("h2", { text: "Valgt gave" }),
      chosen,
    ]),
    el("section", { className: "panel" }, [
      el("h2", { text: "Eget søk" }),
      el("p", { className: "hint", text: "Eget søk går til Prisjakt og Finn, med samme aldersregel og verdibånd. Inntil 15 fra Prisjakt, deretter inntil 5 fra Finn." }),
      el("div", { className: "search-row" }, [
        manual,
        el("button", { type: "button", text: "Søk", onClick: () => search("manual") }),
      ]),
    ]),
  );
  interestInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addInterest();
    }
  });

  function ensureDelete() {
    if (document.querySelector("#delete-person")) return;
    const remove = el("button", { id: "delete-person", type: "button", className: "danger", text: "Slett person" });
    remove.addEventListener("click", async () => {
      if (remove.dataset.confirm !== "yes") {
        remove.dataset.confirm = "yes";
        remove.textContent = "Bekreft sletting";
        return;
      }
      liste.people = liste.people.filter((person) => person.id !== draft.id);
      await saveListe();
      draft = null;
      location.hash = "#/";
    });
    app.append(el("p", {}, [remove]));
  }
  if (existing) ensureDelete();
  if (!existing && !draft.name) document.querySelector("#person-name")?.focus();
}

function drawGroup(group, container, onChosen) {
  const section = el("section", { className: "group" });
  const band = priceBand(draft?.budget);
  const results = group.results ?? [];
  const priced = results.filter((hit) => hit.price != null);
  const fromPrisjakt = priced.filter((hit) => hit.source === "prisjakt").length;
  const fromFinn = priced.filter((hit) => hit.source === "finn").length;
  section.append(el("h2", { text: group.label }));
  if (group.source === "assistent") {
    const range = band ? ` Anslått verdi ${formatKr(band.low)}–${formatKr(band.high)}.` : "";
    section.append(el("p", { className: "hint", text: `${group.basis || "Forslagene følger kjønn og alder."}${range}` }));
  } else if (group.query) {
    const range = band ? ` Verdi ${formatKr(band.low)}–${formatKr(band.high)}.` : "";
    section.append(el("p", { className: "hint", text: `Søkte etter «${group.query}».${range} ${fromPrisjakt} fra Prisjakt, ${fromFinn} fra Finn.` }));
  }
  for (const error of group.errors ?? []) {
    section.append(el("p", { className: error.startsWith("Ingen «") ? "hint" : "error", text: error }));
  }
  if (results.length === 0 && !(group.errors ?? []).length) {
    section.append(el("p", { text: group.source === "assistent" ? "Assistenten hadde ingen forslag i verdibåndet." : "Ingen treff med verdi nær budsjettet." }));
  }
  for (const hit of results) section.append(drawHit(hit, onChosen));
  container.append(section);
}

function drawHit(hit, onChosen) {
  const row = el("article", { className: hit.image ? "result with-image" : "result" });
  if (hit.image) {
    row.append(el("img", { src: hit.image, alt: "", loading: "lazy" }));
  }
  const copy = el("div", {});
  copy.append(
    el("p", {}, [el("span", { className: "badge", text: hit.source === "finn" ? "Finn" : hit.source === "assistent" ? "Assistent" : "Prisjakt" })]),
    el("h3", {}, [el("a", { href: hit.url, target: "_blank", rel: "noopener noreferrer", text: hit.name })]),
  );
  if (hit.price == null) {
    const price = el("input", { type: "number", min: "0", step: "1", inputmode: "numeric", "aria-label": "Pris" });
    const save = el("button", { type: "button", className: "secondary", text: "Lagre pris" });
    save.addEventListener("click", async () => {
      const value = Number(price.value);
      if (!Number.isFinite(value) || value < 0) return;
      liste.savedPrices[hit.url] = { price: value, name: hit.name };
      await saveListe();
      const share = myShare(value, draft);
      if (!inPriceBand(value, draft.budget)) {
        row.replaceWith(el("p", { className: "hint", text: `${formatKr(value)} er utenfor verdibåndet, så annonsen vises ikke.` }));
        return;
      }
      hit.price = value;
      hit.myShare = share;
      hit.fromSaved = true;
      row.replaceWith(drawHit(hit, onChosen));
    });
    copy.append(el("p", { className: "muted", text: "Uten pris. Åpne annonsen og legg inn prisen hvis du finner den." }));
    copy.append(el("div", { className: "price-row" }, [price, save]));
    row.append(copy, el("button", { type: "button", disabled: "true", text: "Legg inn pris først" }));
    return row;
  }
  if (hit.description) copy.append(el("p", { className: "reason", text: hit.description }));
  const priceText = hit.source === "assistent"
    ? `Anslått ${formatKr(hit.price)}. Din del ${formatKr(hit.myShare)}.`
    : `${formatKr(hit.price)} i butikken. Din del ${formatKr(hit.myShare)}.`;
  copy.append(el("p", { text: priceText }));
  if (hit.fromSaved) copy.append(el("p", { className: "hint", text: "Pris du la inn." }));
  const choose = el("button", { type: "button", text: "Velg" });
  choose.addEventListener("click", () => {
    draft.chosen = { name: hit.name, price: hit.price, url: hit.url, source: hit.source, note: hit.description || "" };
    onChosen();
  });
  row.append(copy, choose);
  return row;
}

function renderSettings() {
  const settings = liste.settings;
  const youngMaxAge = el("input", { type: "number", min: "0", step: "1", value: String(settings.youngMaxAge) });
  const youngSpan = el("input", { type: "number", min: "0", step: "1", value: String(settings.youngSpan) });
  const olderSpan = el("input", { type: "number", min: "0", step: "1", value: String(settings.olderSpan) });
  const adultAge = el("input", { type: "number", min: "1", step: "1", value: String(settings.adultAge) });
  const cutoff = el("input", { type: "number", min: "1", step: "1", value: String(settings.childAgeCutoff) });
  const categories = el("textarea", { text: settings.childCategories.join("\n") });
  const message = el("p", { className: "hint" });
  app.append(
    el("h1", { text: "Innstillinger" }),
    el("p", { className: "lede", text: "Standard er nøyaktig alder. 6 år treffer bare varer for 6 år. Fra 18 år brukes ikke årsspenn, og barneleker skjules." }),
    el("form", { className: "panel grid", onSubmit: async (event) => {
      event.preventDefault();
      liste.settings = {
        ...liste.settings,
        youngMaxAge: Number(youngMaxAge.value),
        youngSpan: Number(youngSpan.value),
        olderSpan: Number(olderSpan.value),
        adultAge: Number(adultAge.value),
        childAgeCutoff: Number(cutoff.value),
        childCategories: categories.value.split(/\n+/).map((line) => line.trim()).filter(Boolean),
      };
      try {
        await saveListe();
        youngMaxAge.value = String(liste.settings.youngMaxAge);
        youngSpan.value = String(liste.settings.youngSpan);
        olderSpan.value = String(liste.settings.olderSpan);
        adultAge.value = String(liste.settings.adultAge);
        cutoff.value = String(liste.settings.childAgeCutoff);
        categories.value = liste.settings.childCategories.join("\n");
        message.textContent = "Lagret.";
        message.className = "hint";
      } catch (error) {
        message.textContent = visibleError(error);
        message.className = "error";
      }
    } }, [
      field("Smal aldersgrense, til og med", youngMaxAge),
      field("År til hver side under den grensen", youngSpan),
      field("År til hver side videre opp mot voksen", olderSpan),
      field("Voksen fra og med alder", adultAge),
      field("Skjul annonser med alder under", cutoff),
      el("label", { className: "span-2" }, [el("span", { text: "Barnekategorier, ett ord per linje" }), categories]),
      el("div", { className: "span-2 actions" }, [el("button", { type: "submit", text: "Lagre innstillinger" })]),
      message,
    ]),
  );
}

async function render() {
  app.replaceChildren(el("p", { text: "Laster…" }));
  try {
    if (!liste) await loadListe();
    app.replaceChildren();
    const page = route();
    if (page.name === "home") {
      draft = null;
      renderHome();
    } else if (page.name === "settings") renderSettings();
    else renderEdit(page.id);
  } catch (error) {
    const text = visibleError(error);
    const retry = el("button", { type: "button", text: "Prøv igjen", onClick: () => { liste = null; render(); } });
    app.replaceChildren(el("p", { className: "error", text }), retry);
  }
}

window.addEventListener("hashchange", () => {
  const page = route();
  if (page.name === "edit" && page.id && draft?.id === page.id) return;
  if (page.name !== "edit") draft = null;
  render();
});
render();
