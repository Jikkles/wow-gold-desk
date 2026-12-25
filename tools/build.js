// Builds index.html from src/. The desk still ships as that one file (GitHub Pages serves it, and
// it opens straight from disk), but nobody edits it by hand: edit src/, then run this.
//   node tools/build.js           write index.html
//   node tools/build.js --check   exit 1 if index.html is not what src/ builds
//
// src/index.html is the shell. A line holding only /*@include path*/ is replaced by that file
// (path relative to src/); /*@datauri x.svg*/ becomes that picture as a data: address. Every script shares one scope, so the order of the includes matters.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const INDEX = path.join(ROOT, "index.html");
const HEADER = "<!-- Built from src/ by tools/build.js. Edit the files there, then run: node tools/build.js -->\n";

const read = f => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const fill = text => text.replace(/^\/\*@include ([\w./-]+)\*\/$/gm, (m, rel) => read(path.join(SRC, rel)).replace(/\n$/, ""))
  .replace(/\/\*@datauri ([\w./-]+\.svg)\*\//g, (m, rel) => "data:image/svg+xml;base64," + Buffer.from(read(path.join(SRC, rel))).toString("base64"));

function build() {
  const html = fill(read(path.join(SRC, "index.html")));
  const nl = html.indexOf("\n") + 1;
  return html.slice(0, nl) + HEADER + html.slice(nl);
}

if (require.main === module) {
  const html = build();
  if (process.argv.includes("--check")) {
    if (!fs.existsSync(INDEX) || read(INDEX) !== html) {
      console.error("index.html does not match src/. Run: node tools/build.js\n(Edited index.html itself? Make the change in src/ instead; the next build overwrites it.)");
      process.exit(1);
    }
    console.log("index.html matches src/");
  } else {
    fs.writeFileSync(INDEX, html);
    console.log(`index.html built from src/ (${Math.round(html.length / 1024)} KB)`);
  }
}
module.exports = { ROOT, INDEX, build };
