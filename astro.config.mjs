// The entry page of abap2UI5 - one static page at the root of
// https://abap2ui5.github.io/, published by GitHub Pages
// (.github/workflows/pages.yml). The sites it points at (/docs/, /why/,
// /playground/, /layout-editor/) are built in their own repositories.
//
// Static HTML with local scripts only. See src/layouts/Page.astro.
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://abap2ui5.github.io",
  base: "/",
  trailingSlash: "ignore",
  build: {
    format: "directory",
    assets: "assets",
    // one stylesheet file, cached, rather than a <style> per page
    inlineStylesheets: "never",
  },
  devToolbar: { enabled: false },
  markdown: { syntaxHighlight: false },
});
