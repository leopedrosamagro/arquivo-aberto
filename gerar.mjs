#!/usr/bin/env node
// Arquivo Aberto — gerador v2 (Node): monta index.html, 1 página por matéria,
// sitemap.xml e robots.txt a partir de template-home.html + materias/*.json.
// Roda local (node gerar.mjs) e no build da Vercel (buildCommand).
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const BASE = "https://arquivo-aberto-black.vercel.app";

const template = readFileSync(join(DIR, "template-home.html"), "utf-8");
const CSS = template.match(/<style>([\s\S]*?)<\/style>/)[1];
const GA = template.match(/<!-- Google Analytics \(GA4\) -->[\s\S]*?<\/script>/)[0];
const EVENTS = template.match(/<script>\n\/\/ Arquivo Aberto — eventos GA4[\s\S]*?<\/script>/)[0];

const materias = readdirSync(join(DIR, "materias"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(join(DIR, "materias", f), "utf-8")))
  .sort(
    (a, b) =>
      Number(b.destaque) - Number(a.destaque) ||
      b.data.localeCompare(a.data) ||
      b.hora.localeCompare(a.hora) ||
      a.ordem - b.ordem
  );

function unescapeHtml(s) {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}
const stripTags = (s) => s.replace(/<[^>]+>/g, "");
function escapeAttr(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}
function desc(text, n = 158) {
  const t = unescapeHtml(stripTags(text));
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  return cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

function shareX(m) {
  const title = unescapeHtml(stripTags(m.titulo));
  const url =
    `${BASE}/${m.slug}.html?utm_source=x&utm_medium=share&utm_campaign=materia`;
  const intent =
    `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}` +
    `&url=${encodeURIComponent(url)}&via=ArquivoAbertoNW`;
  return `\n          <a class="btn ghost" href="${escapeAttr(intent)}" target="_blank" rel="noopener">Compartilhar no X</a>`;
}

// ---------- blocos da home ----------
function blocoHome(m) {
  const player = m.video
    ? `<video controls preload="metadata" poster="${m.poster}" playsinline>\n          <source src="${m.video}" type="video/mp4">\n        </video>`
    : `<img src="${m.poster}" alt="${m.img_alt}">`;
  const extra = m.links_extra ? "\n" + m.links_extra : "";
  return `<article class="materia${m.destaque ? " destaque" : ""}">
      <div class="player">
        ${player}
      </div>
      <div>
        <div class="kicker">${m.kicker}</div>
        <h2>${m.titulo}</h2>
        <p>${m.resumo}</p>
        <div class="meta">${m.meta}</div>
        <div class="links">
          <a class="btn" href="${m.slug}.html">Ler a matéria completa</a>${extra}${shareX(m)}
        </div>
      </div>
    </article>`;
}

const home = template.replace("<!-- MATERIAS -->", materias.map(blocoHome).join("\n\n    "));
writeFileSync(join(DIR, "index.html"), home);
console.log("index.html gerado");

// ---------- página individual ----------
function pagina(m, others) {
  const url = `${BASE}/${m.slug}.html`;
  const title = unescapeHtml(stripTags(m.titulo));
  const d = desc(m.resumo);
  const posterUrl = `${BASE}/${m.poster}`;
  const quando = `${m.data}T${m.hora}:00-03:00`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: title,
    description: d,
    image: [posterUrl],
    datePublished: quando,
    dateModified: quando,
    articleSection: m.editoria,
    inLanguage: "pt-BR",
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: { "@type": "Organization", name: "Arquivo Aberto", url: BASE + "/" },
    publisher: {
      "@type": "Organization", name: "Arquivo Aberto", url: BASE + "/",
      logo: { "@type": "ImageObject", url: BASE + "/favicon.png" },
    },
  };
  if (m.video) {
    ld.video = {
      "@type": "VideoObject", name: title, description: d,
      thumbnailUrl: [posterUrl], uploadDate: quando,
      contentUrl: m.video, duration: m.duracao,
    };
  }
  const crumbs = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Arquivo Aberto", item: BASE + "/" },
      { "@type": "ListItem", position: 2, name: m.editoria, item: BASE + "/" },
      { "@type": "ListItem", position: 3, name: title, item: url },
    ],
  };
  const player = m.video
    ? `<video controls preload="metadata" poster="${m.poster}" playsinline>\n          <source src="${m.video}" type="video/mp4">\n        </video>`
    : `<img src="${m.poster}" alt="${escapeAttr(title)}">`;
  const mais = others
    .map((o) => `          <li><a href="${o.slug}.html">${o.titulo}</a></li>`)
    .join("\n");
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${m.titulo} | Arquivo Aberto</title>
<meta name="description" content="${escapeAttr(d)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/png" href="favicon.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Arquivo Aberto">
<meta property="og:title" content="${escapeAttr(title)}">
<meta property="og:description" content="${escapeAttr(d)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${posterUrl}">
<meta property="article:published_time" content="${quando}">
<meta property="article:section" content="${escapeAttr(m.editoria)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeAttr(title)}">
<meta name="twitter:description" content="${escapeAttr(d)}">
<meta name="twitter:image" content="${posterUrl}">
<script type="application/ld+json">
${JSON.stringify(ld, null, 2)}
</script>
<script type="application/ld+json">
${JSON.stringify(crumbs, null, 2)}
</script>
${GA}
<style>${CSS}
  main{max-width:880px}
  article.materia{grid-template-columns:1fr;padding:30px;gap:20px}
  .player{max-width:460px;margin:0 auto;width:100%}
  article.materia h2{font-size:clamp(26px,4.6vw,38px)}
  article.materia p{font-size:17.5px;line-height:1.7}
  @media (max-width:760px){ article.materia{padding:18px} .player{max-width:100%} }
  .crumbs{font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:16px}
  .crumbs a{text-decoration:none} .crumbs a:hover{color:var(--red)}
  .mais{margin-top:26px;border-top:1px solid var(--line);padding-top:16px}
  .mais h4{font-family:Arial,Helvetica,sans-serif;font-size:13px;letter-spacing:.16em;text-transform:uppercase;margin-bottom:10px}
  .mais li{margin:6px 0 6px 18px} .mais a{text-decoration:none} .mais a:hover{color:var(--red)}
</style>
</head>
<body>
  <div class="topbar">
    <span>Edição contínua</span>
    <span>São Paulo, Brasil</span>
    <span>Fontes sempre linkadas</span>
  </div>
  <header class="masthead">
    <img class="logo" src="logo-aa.png" alt="Logotipo do Arquivo Aberto — dois As entrelaçados">
    <h1><a href="index.html" style="text-decoration:none">Arquivo <span class="red">Aberto</span></a></h1>
    <p class="tag">Informação que estava espalhada pelas redes, reunida, organizada e arquivada.</p>
  </header>
  <main>
    <div class="crumbs"><a href="index.html">Início</a> › ${m.editoria} › Matéria</div>
    <article class="materia">
      <div class="player">
        ${player}
      </div>
      <div>
        <div class="kicker">${m.kicker}</div>
        <h2>${m.titulo}</h2>
        <p>${m.resumo}</p>
        <div class="meta">${m.meta}</div>
        <div class="links">
          <a class="btn" href="${m.slug}.html">Ler a matéria completa</a>${m.links_extra ? "\n" + m.links_extra : ""}${shareX(m)}
        </div>
        <div class="mais">
          <h4>Mais matérias</h4>
          <ul>
${mais}
          </ul>
        </div>
      </div>
    </article>
  </main>
  <footer>
    ARQUIVO ABERTO · Informação reunida e arquivada · Conteúdo atribuído aos autores originais ·
    <a href="index.html">Página inicial</a>
  </footer>
${EVENTS}
</body>
</html>
`;
}

materias.forEach((m, i) => {
  const others = materias.filter((_, j) => j !== i).slice(0, 3);
  writeFileSync(join(DIR, m.slug + ".html"), pagina(m, others));
  console.log("pagina:", m.slug);
});

// ---------- sitemap + robots ----------
const newest = materias.map((m) => m.data).sort().at(-1);
const items = [
  `  <url>\n    <loc>${BASE}/</loc>\n    <lastmod>${newest}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
  ...materias.map(
    (m) =>
      `  <url>\n    <loc>${BASE}/${m.slug}.html</loc>\n    <lastmod>${m.data}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>`
  ),
];
writeFileSync(
  join(DIR, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    items.join("\n") +
    "\n</urlset>\n"
);
writeFileSync(join(DIR, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
console.log("sitemap + robots ok;", materias.length, "matérias");
