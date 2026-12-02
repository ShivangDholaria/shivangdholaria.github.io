// Fills dist/index.html with the page's HTML, so the text paints before the JavaScript arrives.
// Last step of `npm run build`; in the browser, src/main.jsx attaches React to that HTML.
import { readFile, rm, writeFile } from "node:fs/promises";
import { build } from "vite";

process.env.NODE_ENV = "production"; // so the imports below load production React

const file = "dist/index.html";
const empty = '<div id="root"></div>';

try {
  // Build the page for Node with the same settings as the site, then render it to a string.
  await build({ logLevel: "warn", build: { ssr: "src/App.jsx", outDir: "dist-ssr" } });
  const { default: App } = await import("../dist-ssr/App.js");
  const { createElement } = await import("react");
  const { renderToString } = await import("react-dom/server");

  const html = await readFile(file, "utf8");
  if (!html.includes(empty)) throw new Error(`${file}: ${empty} not found`);
  await writeFile(file, html.replace(empty, () => `<div id="root">${renderToString(createElement(App))}</div>`));
  console.log(`Prerendered ${file}`);
} finally {
  await rm("dist-ssr", { recursive: true, force: true });
}
