import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";

import App from "./App";
import "./index.css";

const root = document.getElementById("root");
const app = (
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// The production build ships the page as HTML (scripts/prerender.mjs), so React attaches to it.
// The dev server's page starts empty and is rendered from scratch.
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);

// The genie effect: each section leaves through a warp into its menu link (src/genie.js).
// It is fetched after the page itself, so the page never waits for it.
import("./genie.js");
