// Gera as imagens dos cardápios fictícios a partir de src/lib/demo/menus.ts.
// Uso: npx tsx scripts/render-menus.ts  (precisa do Chromium do Playwright)
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DEMO_MENUS, type DemoMenu } from "../src/lib/demo/menus.ts";

const root = path.resolve(import.meta.dirname, "..");
const font = (pkg: string, file: string) =>
  `data:font/woff2;base64,${readFileSync(path.join(root, "node_modules/@fontsource", pkg, "files", file)).toString("base64")}`;

const FONTS = `
@font-face { font-family: Playfair; src: url(${font("playfair-display", "playfair-display-latin-700-normal.woff2")}); font-weight: 700; }
@font-face { font-family: Playfair; src: url(${font("playfair-display", "playfair-display-latin-400-italic.woff2")}); font-style: italic; }
@font-face { font-family: Caveat; src: url(${font("caveat", "caveat-latin-700-normal.woff2")}); font-weight: 700; }
@font-face { font-family: Caveat; src: url(${font("caveat", "caveat-latin-400-normal.woff2")}); font-weight: 400; }
@font-face { font-family: DMSerif; src: url(${font("dm-serif-display", "dm-serif-display-latin-400-normal.woff2")}); }
`;

const price = (p: number | null) => (p == null ? "" : p.toFixed(2).replace(".", ","));

const THEMES: Record<DemoMenu["theme"], { css: string }> = {
  cantina: {
    css: `body{background:#f6eedd;color:#3b2a1a;font-family:Georgia,serif}
      .sheet{border:3px double #8a5a2b;padding:56px 64px}
      h1{font-family:Playfair;font-size:64px;text-align:center;margin:0;color:#7a2e12}
      .tag{text-align:center;font-style:italic;font-family:Playfair;font-size:22px;margin:6px 0 30px}
      h2{font-family:Playfair;font-size:30px;border-bottom:1px solid #8a5a2b;padding-bottom:6px;margin:30px 0 12px;color:#7a2e12}
      .row{display:flex;justify-content:space-between;gap:16px;font-size:23px;margin:12px 0}
      .row .n{font-weight:700}.row .d{display:block;font-style:italic;font-size:18px;color:#6b5443;font-weight:400}
      .row .p{white-space:nowrap;font-weight:700}.row .p:before{content:"R$ "}
      .foot{margin-top:36px;text-align:center;font-style:italic;font-size:18px}`,
  },
  pizzaria: {
    css: `body{background:#1f2420;color:#f2efe6;font-family:Caveat,cursive}
      .sheet{border:14px solid #5a3d24;padding:48px 60px;background:radial-gradient(circle at 30% 20%,#2c332e,#1b1f1c)}
      h1{font-size:84px;text-align:center;margin:0;font-weight:700;color:#ffd27a}
      .tag{text-align:center;font-size:30px;margin:0 0 24px;color:#d9d3c3}
      h2{font-size:44px;margin:26px 0 8px;color:#ff8f6b;font-weight:700}
      .row{display:flex;justify-content:space-between;gap:16px;font-size:36px;margin:6px 0;line-height:1.05}
      .row .n{font-weight:700}.row .d{display:block;font-size:26px;color:#cfc9b8;font-weight:400}
      .row .p{white-space:nowrap;font-weight:700;color:#ffd27a}
      .foot{margin-top:28px;text-align:center;font-size:28px;color:#d9d3c3}`,
  },
  cafe: {
    css: `body{background:#fffaf2;color:#2d3a2e;font-family:'Helvetica Neue',Arial,sans-serif}
      .sheet{padding:56px 64px;border-radius:28px;background:#fffaf2;box-shadow:inset 0 0 0 2px #e9c46a}
      h1{font-family:DMSerif;font-size:66px;margin:0;color:#b5651d}
      .tag{font-size:20px;letter-spacing:.08em;text-transform:uppercase;color:#7a8b6f;margin:6px 0 26px}
      h2{font-family:DMSerif;font-size:32px;margin:28px 0 10px;color:#2d3a2e}
      .row{display:grid;grid-template-columns:1fr auto;gap:4px 18px;font-size:22px;margin:12px 0;padding-bottom:10px;border-bottom:1px dashed #e0d2b8}
      .row .n{font-weight:600}.row .d{display:block;font-size:17px;color:#7a8b6f;font-weight:400}
      .row .p{font-weight:700;color:#b5651d}
      .foot{margin-top:30px;font-size:17px;color:#7a8b6f}`,
  },
};

function html(menu: DemoMenu) {
  const t = THEMES[menu.theme];
  const sections = menu.sections
    .map(
      (s) => `<h2>${s.title}</h2>${s.items
        .map(
          (it) =>
            `<div class="row"><span class="n">${it.name}${it.description ? `<span class="d">${it.description}</span>` : ""}</span><span class="p">${price(it.price)}</span></div>`,
        )
        .join("")}`,
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
    *{box-sizing:border-box}html,body{margin:0}body{padding:40px;width:1000px}${t.css}</style></head>
    <body><div class="sheet"><h1>${menu.restaurant}</h1><p class="tag">${menu.tagline}</p>${sections}
    ${menu.footer ? `<p class="foot">${menu.footer}</p>` : ""}</div></body></html>`;
}

const outDir = path.join(root, "public/demo-menus");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 1 });
for (const menu of DEMO_MENUS) {
  await page.setContent(html(menu), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(outDir, `${menu.id}.jpg`);
  await page.screenshot({ path: file, fullPage: true, type: "jpeg", quality: 88 });
  console.log("ok", file);
}
await browser.close();
