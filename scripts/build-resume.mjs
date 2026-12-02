// Builds the resume PDF from src/resume/resume.js into public/resume.pdf, the file the site's
// resume links download. It runs before every `npm run dev` and `npm run build`; run it yourself
// (npm run resume) to check an edit.
import { createServer } from "vite";

const out = process.argv[2] || "public/resume.pdf";
const vite = await createServer({ logLevel: "error", server: { middlewareMode: true }, appType: "custom" });

try {
  const { renderResumeToFile } = await vite.ssrLoadModule("/src/resume/renderToFile.js");
  await renderResumeToFile(out);
  console.log(`Wrote ${out}`);
} finally {
  await vite.close();
}
