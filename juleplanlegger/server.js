import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeListe } from "./lib/liste.js";
import { emptyListe } from "./lib/settings.js";
import { runSearch } from "./src/search.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, "public");
const libDir = path.join(root, "lib");

function dataPath() {
  return process.env.JULELISTE_PATH || path.join(root, "data", "juleliste.json");
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

async function readListe() {
  try {
    const raw = await readFile(dataPath(), "utf8");
    return sanitizeListe(JSON.parse(raw));
  } catch (error) {
    if (error && error.code === "ENOENT") {
      const liste = emptyListe();
      await writeListe(liste);
      return liste;
    }
    throw error;
  }
}

async function writeListe(liste) {
  const file = dataPath();
  await mkdir(path.dirname(file), { recursive: true });
  const clean = sanitizeListe(liste);
  await writeFile(file, `${JSON.stringify(clean, null, 2)}\n`);
  return clean;
}

function send(response, status, body, type = "application/json; charset=utf-8") {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  response.writeHead(status, {
    "content-type": type,
    "cache-control": "no-store",
  });
  response.end(payload);
}

function resolveStatic(base, name) {
  const file = path.resolve(base, name);
  const root = base.endsWith(path.sep) ? base : `${base}${path.sep}`;
  if (file !== base && !file.startsWith(root)) return null;
  return file;
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error("For stor forespørsel");
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function createHandler() {
  return async function handle(request, response) {
    try {
      const url = new URL(request.url, "http://127.0.0.1");
      if (request.method === "GET" && url.pathname === "/api/liste") {
        send(response, 200, await readListe());
        return;
      }
      if (request.method === "PUT" && url.pathname === "/api/liste") {
        const clean = await writeListe(await readBody(request));
        send(response, 200, clean);
        return;
      }
      if (request.method === "POST" && url.pathname === "/api/sok") {
        const body = await readBody(request);
        const liste = await readListe();
        const person = sanitizeListe({ people: [body.person] }).people[0];
        if (!person) {
          send(response, 400, { error: "Personen mangler et navn." });
          return;
        }
        const result = await runSearch(person, liste.settings, liste.savedPrices, body.kind, body.query);
        send(response, 200, result);
        return;
      }
      if (request.method === "GET" && url.pathname === "/favicon.ico") {
        const body = await readFile(path.join(publicDir, "favicon.svg"));
        send(response, 200, body, "image/svg+xml");
        return;
      }
      if (request.method === "GET") {
        const relative = url.pathname === "/" ? "/index.html" : url.pathname;
        const base = relative.startsWith("/lib/") ? libDir : publicDir;
        const name = relative.startsWith("/lib/") ? relative.slice("/lib/".length) : relative.slice(1);
        const file = resolveStatic(base, name);
        if (!file) {
          send(response, 404, { error: "Fant ikke siden." });
          return;
        }
        try {
          const body = await readFile(file);
          send(response, 200, body, types[path.extname(file)] || "application/octet-stream");
        } catch (error) {
          if (error?.code === "ENOENT") {
            send(response, 404, { error: "Fant ikke siden." });
            return;
          }
          throw error;
        }
        return;
      }
      send(response, 404, { error: "Fant ikke siden." });
    } catch (error) {
      const message = error instanceof SyntaxError ? "Listen kunne ikke leses." : "Noe gikk galt på denne maskinen.";
      send(response, 500, { error: message });
    }
  };
}

export function start(port = Number(process.env.PORT || 8787)) {
  const server = createServer(createHandler());
  const v6 = createServer(createHandler());
  return new Promise((resolve, reject) => {
    const fail = (error) => {
      server.close();
      v6.close();
      reject(error);
    };
    server.once("error", fail);
    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", fail);
      const actual = server.address().port;
      server.on("close", () => v6.close());
      v6.once("error", () => resolve(server));
      v6.listen(actual, "::1", () => resolve(server));
    });
  });
}

if (process.argv[1] && process.argv[1].endsWith("server.js")) {
  start().then((server) => {
    const { port } = server.address();
    console.log(`Juleplanleggeren kjører på http://127.0.0.1:${port}`);
  }).catch((error) => {
    console.error(error.code === "EADDRINUSE"
      ? `Port ${process.env.PORT || 8787} er opptatt. Stopp den andre serveren før du starter på nytt.`
      : error.message);
    process.exit(1);
  });
}
