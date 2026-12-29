// Turns site/ into a website.
//
//   node tools/build.mjs            dist/ for the public site: a page, a script, a stylesheet and a font
//   node tools/build.mjs --single   dist/single.html, everything in one file
//   node tools/build.mjs --serve    build, then serve dist/ at http://localhost:8000
import { build } from "esbuild";
import { createReadStream } from "node:fs";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { basename, extname, join } from "node:path";

// The sign-in service. Its key only identifies the project and is meant to be public: what a
// visitor may read or change is decided by the rules in database/accounts.sql.
const accounts = JSON.parse(await readFile("site/account-service.json", "utf8"));

const OUT = "dist";

const OPTIONS = {
  entryPoints: { app: "site/src/main.js", styles: "site/styles/index.css" },
  bundle: true,
  charset: "utf8",
  legalComments: "none",
  outdir: OUT,
  // Older browsers get nested styles rewritten into flat ones.
  target: ["chrome111", "edge111", "firefox114", "safari16.4"],
};

/**
 * What the public page may load. Even if someone got markup into a headline, the
 * browser would refuse to run it, and there is nowhere for it to send anything.
 */
const SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self' https://www.tradingview-widget.com",
  "style-src 'self' 'unsafe-inline'", // charts set widths and team colors on their elements
  "font-src 'self'",
  "img-src 'self' data:",
  `connect-src 'self' ${accounts.url}`.trim(),
  "frame-src https://www.tradingview-widget.com",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

/** JSON inside a page can't hold "<", or "</script>" in a headline would end the block early. */
const embeddable = (json) => json.trim().replaceAll("<", "\\u003c");

/** Puts the icon, the data and the given tags into site/index.html. */
const fillPage = async (head, script) => {
  const [page, data, icon] = await Promise.all([
    readFile("site/index.html", "utf8"),
    readFile("build/site-data.json", "utf8"),
    readFile("site/icon.svg", "utf8"),
  ]);
  // The replacements are functions because "$&" in the script would mean something to replace().
  return page
    .replace("{{icon}}", () => `data:image/svg+xml,${encodeURIComponent(icon.trim())}`)
    .replace("{{data}}", () => embeddable(data))
    .replace("<!-- head -->", () => head)
    .replace("<!-- script -->", () => script);
};

/** File names include a hash of what's inside, so browsers can keep them until they change. */
const buildPublicSite = async () => {
  await rm(OUT, { recursive: true, force: true });
  const { metafile } = await build({
    ...OPTIONS,
    minify: true,
    metafile: true,
    format: "esm",
    splitting: true, // so the sign-in library is its own file, fetched only when needed
    chunkNames: "[name].[hash]",
    entryNames: "[name].[hash]",
    assetNames: "[name].[hash]",
    loader: { ".woff2": "file" },
  });
  const files = Object.keys(metafile.outputs).map((path) => basename(path));
  const [script, styles, font] = [/^app\..*js$/, /css$/, /woff2$/].map((name) =>
    files.find((file) => name.test(file)),
  );
  const service = accounts.url
    ? `<meta name="account-service" content="${JSON.stringify(accounts).replaceAll('"', "&quot;")}" />`
    : "";
  const head = `<meta http-equiv="Content-Security-Policy" content="${SECURITY_POLICY}" />
    ${service}
    <link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="${styles}" />
    <script type="module" src="${script}"></script>`; // up here so it downloads alongside the data in the body
  await writeFile(join(OUT, "index.html"), await fillPage(head, ""));
  for (const file of ["live.json", "social.png"]) await cp(join("site", file), join(OUT, file));
};

/** Left readable, because whoever opens this file has no other copy of the code. */
const buildSingleFile = async () => {
  const { outputFiles } = await build({
    ...OPTIONS,
    write: false,
    loader: { ".woff2": "dataurl" },
    external: ["@supabase/auth-js"], // only the public site has accounts of its own
  });
  const textOf = (type) => outputFiles.find(({ path }) => path.endsWith(type)).text;
  await mkdir(OUT, { recursive: true });
  const page = await fillPage(`<style>${textOf(".css")}</style>`, `<script>${textOf(".js")}</script>`);
  await writeFile(join(OUT, "single.html"), page);
};

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
};

const serve = (port = 8000) => {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    const file = basename(pathname) || "index.html"; // dist/ has no folders, so nothing outside it can be asked for
    const stream = createReadStream(join(OUT, file));
    stream.on("error", () => response.writeHead(404).end("Not found"));
    stream.once("open", () => {
      response.writeHead(200, { "Content-Type": TYPES[extname(file)] || "text/plain" });
      stream.pipe(response);
    });
  });
  server.listen(port, () => console.log(`http://localhost:${port}`));
};

if (process.argv.includes("--single")) await buildSingleFile();
else await buildPublicSite();
if (process.argv.includes("--serve")) serve();
