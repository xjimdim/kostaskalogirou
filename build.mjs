#!/usr/bin/env node
// Builds the static site into docs/. No dependencies; needs Node 18 or newer.
//   node build.mjs
// Settings live in site.config.json, all text in content/el.json and content/en.json.

import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, "docs");
const json = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));

const cfg = json("site.config.json");
const el = json("content/el.json");
const en = json("content/en.json");

// Absolute address of the site, or "" when it is not known yet. Tags that need a
// fixed address (canonical, hreflang, og:url, sitemap) are only written when it is set.
const BASE = (cfg.baseUrl || "").trim().replace(/\/+$/, "");
const abs = (dir) => `${BASE}/${dir}`;
const LINKS = (cfg.links || []).filter((l) => l && l.url);
const UPDATED = cfg.updated || new Date().toISOString().slice(0, 10);

const DIR = { el: "", en: "en/", events: "ekdiloseis/" };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const href = (from, to, hash = "") => (from ? "../" : "") + to + hash || "./";
const count = (years) => years.reduce((n, y) => n + y.events.length, 0);

const EVENT_KEYS = ["mikrasiatikos", "trovadouroi", "perdikkas"];
const TOTAL_EVENTS = EVENT_KEYS.reduce((n, k) => n + count(el.events[k]), 0);

const MONTHS_EL = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function longDate(iso, lang) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${(lang === "el" ? MONTHS_EL : MONTHS_EN)[m - 1]} ${y}`;
}

const T = {
  el: {
    skip: "Μετάβαση στο περιεχόμενο",
    nav: { short: "Βιογραφικό", works: "Συνθέσεις", events: "Εκδηλώσεις" },
    other: "English",
    stations: "Σταθμοί",
    glance: "Με μια ματιά",
    short: "Σύντομο βιογραφικό",
    full: "Αναλυτικό βιογραφικό",
    works: "Κατάλογος συνθέσεων",
    worksNote: (n) => `Μουσική σε όλα τα έργα: Κωνσταντίνος Καλογήρου. Σύνολο: ${n} συνθέσεις.`,
    colTitle: "Τίτλος",
    colBy: "Στίχοι / ποίηση",
    poetry: "ποίηση",
    instrumental: "ορχηστρικό",
    events: "Εκδηλώσεις",
    eventsIntro: (n) => `Το χρονολόγιο καταγράφει ${n} εκδηλώσεις και δραστηριότητες των τριών χορωδιών, από το 2000 έως το 2026.`,
    eventsLink: (n) => `Χρονολόγιο εκδηλώσεων (${n})`,
    entries: (n) => (n === 1 ? "1 εκδήλωση" : `${n} εκδηλώσεις`),
    links: "Σύνδεσμοι",
    source: "Το κείμενο βασίζεται στο βιογραφικό σημείωμα που συνέταξε ο ίδιος ο μαέστρος.",
    updated: "Τελευταία ενημέρωση",
  },
  en: {
    skip: "Skip to content",
    nav: { short: "Biography", works: "Compositions", events: "Events" },
    other: "Ελληνικά",
    stations: "Milestones",
    glance: "At a glance",
    short: "Short biography",
    full: "Full biography",
    works: "List of compositions",
    worksNote: (n) => `Music for all works by Konstantinos Kalogirou. Total: ${n} compositions. Titles are given in Greek with a literal English translation.`,
    colTitle: "Title",
    colBy: "Lyrics / poetry",
    poetry: "poetry",
    instrumental: "instrumental",
    events: "Events",
    eventsIntro: (n) => `A year-by-year chronology lists ${n} appearances and activities of the three choirs, from 2000 to 2026. It is available in Greek.`,
    eventsLink: (n) => `Chronology of events, in Greek (${n})`,
    entries: (n) => (n === 1 ? "1 event" : `${n} events`),
    links: "Links",
    source: "This text is based on the biographical note written by the conductor himself.",
    updated: "Last updated",
  },
};

// ---------------------------------------------------------------- styles

const css = (up) => `
@font-face{font-family:"GFS Didot";font-weight:400;font-display:swap;src:url(${up}assets/fonts/gfs-didot-greek-400-normal.woff2) format("woff2");unicode-range:U+0370-03FF}
@font-face{font-family:"GFS Didot";font-weight:400;font-display:swap;src:url(${up}assets/fonts/gfs-didot-latin-400-normal.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122}
@font-face{font-family:"Commissioner";font-weight:100 900;font-display:swap;src:url(${up}assets/fonts/commissioner-greek-wght-normal.woff2) format("woff2");unicode-range:U+0370-03FF}
@font-face{font-family:"Commissioner";font-weight:100 900;font-display:swap;src:url(${up}assets/fonts/commissioner-latin-wght-normal.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122}
:root{
  --paper:#F3F6F8;--ink:#12283B;--text:#2A3F52;--muted:#5A6E80;--line:#B9C8D4;--rule:#DCE4EA;--brass:#8A5F0C;
  --display:"GFS Didot","Didot","Bodoni MT",Georgia,"Times New Roman",serif;
  --body:"Commissioner",system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
  --rail:0rem;
}
@media (prefers-color-scheme:dark){:root{--paper:#0E1B27;--ink:#EDF2F6;--text:#C6D3DE;--muted:#8DA1B2;--line:#35506A;--rule:#1E3245;--brass:#DDB862}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--paper);color:var(--text);font:400 1.0625rem/1.68 var(--body);font-variant-numeric:lining-nums}
a{color:inherit;text-decoration-color:var(--brass);text-decoration-thickness:1.5px;text-underline-offset:.2em}
a:hover{color:var(--brass)}
:focus-visible{outline:2px solid var(--brass);outline-offset:3px}
.skip{position:absolute;left:-999rem}.skip:focus{left:1rem;top:1rem;background:var(--paper);padding:.5rem .75rem;z-index:2}
.page{max-width:60rem;margin:0 auto;padding:0 1.25rem 4rem}
.top{display:flex;flex-wrap:wrap;gap:.4rem 1.4rem;align-items:baseline;padding:1.1rem 0;font-size:.86rem;font-weight:500;letter-spacing:.01em;border-bottom:1px solid var(--rule)}
.top a{text-decoration:none}.top a:hover{text-decoration:underline}
.top .lang{margin-left:auto}
h1,h2,h3,h4{font-family:var(--display);font-weight:400;color:var(--ink);margin:0}
h2,h3,h4{letter-spacing:-.012em;word-spacing:-.14em}
h1{font-size:clamp(2.7rem,10.5vw,5.4rem);line-height:.98;letter-spacing:-.012em;margin-top:clamp(2.2rem,7vw,4.5rem)}
h1 span{display:block}
.tagline{font-size:clamp(1.02rem,2.6vw,1.22rem);color:var(--muted);margin:1.1rem 0 0;max-width:34rem}

/* The staff: one note per milestone, spaced in proportion to the years between them.
   It fades out to the right instead of ending on a double bar, because the work goes on. */
.staff{--gap:12px;--top:26px;position:relative;list-style:none;margin:2.4rem 0 0;padding:0;height:118px}
.staff::before{content:"";position:absolute;left:0;right:0;top:var(--top);height:calc(var(--gap)*4 + 1px);
  background:repeating-linear-gradient(to bottom,var(--line) 0 1px,transparent 1px var(--gap));
  -webkit-mask-image:linear-gradient(to right,#000 84%,transparent);mask-image:linear-gradient(to right,#000 84%,transparent);
  transform-origin:left;animation:draw .9s cubic-bezier(.2,.7,.2,1) both}
.staff::after{content:"";position:absolute;left:0;top:var(--top);width:3px;height:calc(var(--gap)*4 + 1px);background:var(--ink)}
.staff li{position:absolute;top:0;bottom:0;width:0;left:calc(1.7rem + (100% - 4.4rem)*var(--x));animation:note .5s both;animation-delay:calc(.45s + var(--i)*.15s)}
.staff svg{position:absolute;left:-10px;top:calc(var(--top) + var(--s)*var(--gap)/2 - 50px);width:24px;height:60px;color:var(--brass)}
.staff .down svg{transform:rotate(180deg);transform-origin:10px 50px}
.staff span{position:absolute;left:0;top:calc(var(--top) + var(--gap)*4 + 20px);transform:translateX(-50%);font-size:.76rem;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}
@media (max-width:34rem){.staff{height:134px}.staff .near span{top:calc(var(--top) + var(--gap)*4 + 37px)}}
@keyframes draw{from{transform:scaleX(0)}}
@keyframes note{from{opacity:0;transform:translateY(7px)}}
@media (prefers-reduced-motion:reduce){.staff::before,.staff li{animation:none}html{scroll-behavior:auto}}
.stations{list-style:none;margin:.4rem 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr));gap:.3rem 2rem;font-size:.9rem;color:var(--muted)}
.stations b{color:var(--ink);font-weight:600;margin-right:.5em;font-variant-numeric:tabular-nums}

main{margin-top:3.2rem}
section{margin-top:3.6rem}
h2{font-size:clamp(1.65rem,4.6vw,2.15rem);line-height:1.15;padding-top:1.1rem;border-top:2px solid var(--ink)}
h3{font-size:1.5rem;line-height:1.22;margin-top:2.6rem}
h4{font-size:1.26rem;line-height:1.28;margin-top:2rem}
p{margin:.9rem 0 0;max-width:42rem}
.lead{font-size:1.2rem;line-height:1.6;color:var(--ink)}
.note{color:var(--muted);font-size:.95rem}

/* Year marks, boxed like rehearsal marks in a score. */
.mark{display:block;width:fit-content;margin-bottom:.6rem;padding:.42em .6em .38em;border:1.5px solid currentColor;color:var(--ink);font:600 .76rem/1 var(--body);letter-spacing:.04em;white-space:nowrap;font-variant-numeric:tabular-nums}
.more{font-size:.95rem;font-weight:500}

dl{margin:1.4rem 0 0;display:grid;grid-template-columns:1fr;max-width:46rem}
dt{font-size:.8rem;font-weight:600;letter-spacing:.03em;color:var(--muted);padding-top:.85rem;border-top:1px solid var(--rule)}
dd{margin:0;padding:.1rem 0 .85rem;color:var(--ink)}

table{width:100%;max-width:46rem;border-collapse:collapse;margin-top:1.4rem}
th{font:600 .8rem/1.3 var(--body);letter-spacing:.03em;color:var(--muted);text-align:left;padding:0 .8rem .55rem 0;border-bottom:1px solid var(--line)}
td{padding:.55rem .8rem .55rem 0;border-bottom:1px solid var(--rule);vertical-align:top}
td:first-child,th:first-child{width:2.6rem;color:var(--muted);font-variant-numeric:tabular-nums}
td:nth-child(2){color:var(--ink);font-weight:500}
td:last-child{padding-right:0;font-size:.95rem}
.gloss{display:block;font-weight:400;font-size:.9rem;color:var(--muted)}
.kind{color:var(--muted)}

.years{display:flex;flex-wrap:wrap;gap:.3rem .9rem;margin:1rem 0 0;padding:0;list-style:none;font-size:.9rem;font-weight:500;font-variant-numeric:tabular-nums}
.legend{display:flex;flex-wrap:wrap;gap:.3rem 1.6rem;font-size:.9rem;color:var(--muted);margin-top:1rem}
.star{color:var(--brass);white-space:nowrap}
.year{margin-top:2.4rem}
.year h3{margin:0;font:400 .9rem/1.4 var(--body);letter-spacing:0;word-spacing:normal;color:var(--muted);display:flex;align-items:center;gap:.8rem}
.year .mark{margin:0;font-size:.86rem}
.events{list-style:none;margin:.7rem 0 0;padding:0;max-width:46rem}
.events li{display:grid;grid-template-columns:1fr;gap:.05rem 1.2rem;padding:.6rem 0;border-top:1px solid var(--rule);font-size:.98rem;line-height:1.55}
.events .d{font-weight:600;color:var(--ink)}

footer{margin-top:4.5rem;padding-top:1.2rem;border-top:1px solid var(--rule);font-size:.88rem;color:var(--muted)}
footer p{margin:.3rem 0 0}

@media (min-width:36rem){
  dl{grid-template-columns:12rem 1fr}
  dt{padding:.85rem 1rem .85rem 0}
  dd{padding:.75rem 0 .85rem;border-top:1px solid var(--rule)}
  .events li{grid-template-columns:9.5rem 1fr}
}
@media (min-width:62rem){
  :root{--rail:11rem}
  .page{padding-inline:2rem}
  main{margin-left:var(--rail)}
  .rail{position:relative}
  .rail>.mark,.rail h3>.mark{position:absolute;left:calc(-1*var(--rail));top:.3em;margin:0}
  .year h3{min-height:1.9rem}
}
@media print{.top,.skip{display:none}body{background:#fff;font-size:11pt}.staff::before,.staff li{animation:none}}
`;

// ---------------------------------------------------------------- shared pieces

const FAVICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#12283B"/><ellipse cx="13" cy="22" rx="6" ry="4.3" transform="rotate(-22 13 22)" fill="#E2BE6A"/><path d="M18.5 21V6" stroke="#E2BE6A" stroke-width="2"/></svg>'
  );

const NOTE = '<svg viewBox="0 0 24 60" aria-hidden="true"><ellipse cx="10" cy="50" rx="8.2" ry="5.8" transform="rotate(-22 10 50)" fill="currentColor"/><path d="M17.6 48.2V5" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>';

function staff(c) {
  const first = c.stations[0].year;
  const span = Number(UPDATED.slice(0, 4)) - first;
  // Staff positions in half-steps below the top line: a line that rises with the years.
  const steps = [8, 6, 5, 3, 2, 0];
  const notes = c.stations
    .map((s, i) => {
      const step = steps[Math.min(i, steps.length - 1)];
      const x = (s.year - first) / span;
      // Two milestones close together: on narrow screens the second year label drops a line.
      const near = i > 0 && x - (c.stations[i - 1].year - first) / span < 0.15 ? " near" : "";
      return `<li class="${step > 4 ? "up" : "down"}${near}" style="--x:${x.toFixed(4)};--s:${step};--i:${i}">${NOTE}<span>${s.year}</span></li>`;
    })
    .join("");
  const list = c.stations.map((s) => `<li><b>${s.year}</b>${esc(s.text)}</li>`).join("\n      ");
  return `<ol class="staff" aria-hidden="true">${notes}</ol>
    <ol class="stations" aria-label="${esc(T[c.lang].stations)}">
      ${list}
    </ol>`;
}

function head({ lang, dir, title, description, alternates, ld }) {
  const up = dir ? "../" : "";
  const tags = [];
  if (BASE) {
    tags.push(`<link rel="canonical" href="${abs(dir)}">`);
    for (const [hl, d] of Object.entries(alternates || {})) tags.push(`<link rel="alternate" hreflang="${hl}" href="${abs(d)}">`);
    tags.push(`<meta property="og:url" content="${abs(dir)}">`);
  }
  // Ownership tags for Google Search Console and Bing Webmaster Tools.
  // One code per Google account that should have access; a single string also works.
  for (const code of [cfg.googleSiteVerification].flat().filter(Boolean)) tags.push(`<meta name="google-site-verification" content="${esc(code)}">`);
  if (cfg.bingSiteVerification) tags.push(`<meta name="msvalidate.01" content="${esc(cfg.bingSiteVerification)}">`);
  const subset = lang === "el" ? "greek" : "latin";
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="${esc(lang === "el" ? el.name : en.name)}">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
${tags.join("\n")}
<meta property="og:type" content="profile">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:locale" content="${lang === "el" ? "el_GR" : "en_GB"}">
<meta name="twitter:card" content="summary">
<link rel="icon" href="${FAVICON}">
<link rel="preload" as="font" type="font/woff2" crossorigin href="${up}assets/fonts/gfs-didot-${subset}-400-normal.woff2">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>${css(up)}</style>
</head>`;
}

function footer(lang) {
  const t = T[lang];
  return `<footer>
    <p>${esc(t.source)}</p>
    <p>${esc(t.updated)}: <time datetime="${UPDATED}">${longDate(UPDATED, lang)}</time></p>
  </footer>`;
}

// ---------------------------------------------------------------- structured data

const personId = BASE ? `${abs(DIR.el)}#kalogirou` : "#kalogirou";

function personLd(c) {
  const greek = c.lang === "el";
  const person = {
    "@type": "Person",
    "@id": personId,
    name: c.name,
    givenName: c.givenName,
    familyName: c.familyName,
    alternateName: c.alternateNames,
    description: c.description,
    birthDate: "1952-11-25",
    birthPlace: { "@type": "Place", name: greek ? "Καλλονή Λέσβου" : "Kalloni, Lesbos", address: { "@type": "PostalAddress", addressLocality: greek ? "Καλλονή" : "Kalloni", addressRegion: greek ? "Λέσβος" : "Lesbos", addressCountry: "GR" } },
    workLocation: { "@type": "Place", name: greek ? "Πτολεμαΐδα" : "Ptolemaida", address: { "@type": "PostalAddress", addressLocality: greek ? "Πτολεμαΐδα" : "Ptolemaida", addressCountry: "GR" } },
    jobTitle: c.tagline,
    hasOccupation: (greek ? ["Μαέστρος χορωδίας", "Συνθέτης", "Μουσικός"] : ["Choir conductor", "Composer", "Musician"]).map((name) => ({ "@type": "Occupation", name })),
  };
  if (BASE) person.url = abs(DIR[c.lang]);
  if (LINKS.length) person.sameAs = LINKS.map((l) => l.url);

  const groups = ["trovadouroi", "perdikkas"].map((k) => ({
    "@type": "MusicGroup",
    name: c.choirs[k].ldName,
    foundingDate: c.choirs[k].founded,
    founder: { "@id": personId },
  }));

  const works = {
    "@type": "ItemList",
    name: T[c.lang].works,
    numberOfItems: el.works.length,
    itemListElement: el.works.map((w, i) => {
      const item = { "@type": "MusicComposition", name: w.title, inLanguage: "el", composer: { "@id": personId } };
      if (!greek) item.alternateName = en.works[i].gloss;
      const by = greek ? w.by : en.works[i].by;
      if (by) item.lyricist = by === c.name ? { "@id": personId } : { "@type": "Person", name: by };
      return { "@type": "ListItem", position: i + 1, item };
    }),
  };

  const page = { "@type": "ProfilePage", name: c.title, inLanguage: c.lang, dateModified: UPDATED, mainEntity: { "@id": personId } };
  if (BASE) page.url = abs(DIR[c.lang]);
  return { "@context": "https://schema.org", "@graph": [page, person, ...groups, works] };
}

// ---------------------------------------------------------------- biography page (el, en)

function bioPage(c) {
  const lang = c.lang;
  const t = T[lang];
  const dir = DIR[lang];
  const otherDir = lang === "el" ? DIR.en : DIR.el;
  const eventsHref = (key = "") => href(dir, DIR.events, key ? `#${key}` : "");

  // Full biography. Its headings sit one level below the page's section headings.
  const blocks = [];
  let pending = null;
  const flush = () => {
    if (!pending) return;
    blocks.push(`<p class="more"><a href="${eventsHref(pending)}">${esc(t.eventsLink(count(el.events[pending])))}</a></p>`);
    pending = null;
  };
  for (const b of c.full) {
    if (b.type === "p") {
      blocks.push(`<p>${esc(b.text)}</p>`);
      continue;
    }
    flush();
    const tag = b.type === "h2" ? "h3" : "h4";
    const mark = b.mark ? `<span class="mark">${esc(b.mark)}</span> ` : "";
    blocks.push(`<${tag} id="${b.id}" class="rail">${mark}${esc(b.text)}</${tag}>`);
    if (b.events) pending = b.events;
  }
  flush();

  const glance = c.glance.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v.replace("{works}", el.works.length))}</dd>`).join("\n      ");

  const rows = el.works
    .map((w, i) => {
      const title = lang === "el" ? esc(w.title) : `<span lang="el">${esc(w.title)}</span><span class="gloss">${esc(en.works[i].gloss)}</span>`;
      const by = lang === "el" ? w.by : en.works[i].by;
      const cell = w.kind === "instrumental" ? `<span class="kind">${t.instrumental}</span>` : esc(by) + (w.kind === "poetry" ? ` <span class="kind">(${t.poetry})</span>` : "");
      return `<tr><td>${i + 1}</td><td>${title}</td><td>${cell}</td></tr>`;
    })
    .join("\n        ");

  const choirLinks = EVENT_KEYS.map((k) => `<li><a href="${eventsHref(k)}">${esc(c.choirs[k].name)}</a>, ${c.choirs[k].years}: ${t.entries(count(el.events[k]))}</li>`).join("\n        ");

  const links = LINKS.length
    ? `<section id="links">
      <h2>${t.links}</h2>
      <ul>
        ${LINKS.map((l) => `<li><a rel="me noopener" href="${esc(l.url)}">${esc(l.label || l.url)}</a></li>`).join("\n        ")}
      </ul>
    </section>`
    : "";

  const [given, family] = [c.givenName, c.familyName];
  return `${head({ lang, dir, title: c.title, description: c.description, alternates: { el: DIR.el, en: DIR.en, "x-default": DIR.el }, ld: personLd(c) })}
<body>
<a class="skip" href="#main">${t.skip}</a>
<div class="page">
  <nav class="top" aria-label="${lang === "el" ? "Πλοήγηση" : "Navigation"}">
    <a href="#short">${t.nav.short}</a>
    <a href="#works">${t.nav.works}</a>
    <a href="${eventsHref()}">${t.nav.events}</a>
    <a class="lang" href="${href(dir, otherDir)}" lang="${lang === "el" ? "en" : "el"}" hreflang="${lang === "el" ? "en" : "el"}">${t.other}</a>
  </nav>

  <header>
    <h1><span>${esc(given)}</span> <span>${esc(family)}</span></h1>
    <p class="tagline">${esc(c.tagline)}</p>
    ${staff(c)}
  </header>

  <main id="main">
    <section id="glance" style="margin-top:0">
      <h2>${t.glance}</h2>
      <dl>
      ${glance}
      </dl>
    </section>

    <section id="short">
      <h2>${t.short}</h2>
      ${c.short.map((p, i) => `<p${i === 0 ? ' class="lead"' : ""}>${esc(p)}</p>`).join("\n      ")}
    </section>

    <section id="full">
      <h2>${t.full}</h2>
      ${blocks.join("\n      ")}
    </section>

    <section id="works">
      <h2>${t.works}</h2>
      <p class="note">${esc(t.worksNote(el.works.length))}</p>
      <table>
        <thead><tr><th scope="col">#</th><th scope="col">${t.colTitle}</th><th scope="col">${t.colBy}</th></tr></thead>
        <tbody>
        ${rows}
        </tbody>
      </table>
    </section>

    <section id="events">
      <h2>${t.events}</h2>
      <p>${esc(t.eventsIntro(TOTAL_EVENTS))}</p>
      <ul>
        ${choirLinks}
      </ul>
    </section>

    ${links}
    ${footer(lang)}
  </main>
</div>
</body>
</html>
`;
}

// ---------------------------------------------------------------- events page (el)

function eventsPage() {
  const dir = DIR.events;
  const title = "Χρονολόγιο εκδηλώσεων χορωδιών, 2000–2026 | Κωνσταντίνος Καλογήρου";
  const description = `Χρονολόγιο ${TOTAL_EVENTS} εκδηλώσεων των χορωδιών που δίδαξε και διηύθυνε ο μαέστρος Κωνσταντίνος Καλογήρου: Μικρασιατικός Σύλλογος Πτολεμαΐδας, Σύλλογος Τροβαδούρων Πτολεμαΐδας και Μικτή Χορωδία «Ο Περδίκκας» Εορδαίας.`;
  const one = "ξεχωριστή καλλιτεχνική εμφάνιση";
  const two = "συμμετοχή σε πανελλήνιο ή διεθνές φεστιβάλ";
  const dateRe = new RegExp(`^(\\d{1,2}) (${MONTHS_EL.join("|")})$`);

  const item = (year, e) => {
    const m = e.date.match(dateRe);
    const iso = m ? `${year}-${String(MONTHS_EL.indexOf(m[2]) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
    const date = iso ? `<time class="d" datetime="${iso}">${esc(e.date)}</time>` : `<span class="d">${esc(e.date)}</span>`;
    const star = e.stars ? ` <span class="star" role="img" aria-label="${e.stars === 2 ? two : one}">${"★".repeat(e.stars)}</span>` : "";
    return `<li>${date}<span>${esc(e.text)}${star}</span></li>`;
  };

  const sections = EVENT_KEYS.map((key) => {
    const years = el.events[key];
    const nav = years.map((y) => `<li><a href="#${key}-${y.year}">${y.year}</a></li>`).join("");
    const body = years
      .map(
        (y) => `<div class="year" id="${key}-${y.year}">
        <h3 class="rail"><span class="mark">${y.year}</span> ${T.el.entries(y.events.length)}</h3>
        <ol class="events">
          ${y.events.map((e) => item(y.year, e)).join("\n          ")}
        </ol>
      </div>`
      )
      .join("\n      ");
    return `<section id="${key}">
      <h2>${esc(el.choirs[key].name)}</h2>
      <p class="note">${el.choirs[key].years} · ${T.el.entries(count(years))}</p>
      <ul class="years" aria-label="Έτη">${nav}</ul>
      ${body}
    </section>`;
  }).join("\n\n    ");

  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    inLanguage: "el",
    dateModified: UPDATED,
    about: { "@type": "Person", "@id": personId, name: el.name },
  };
  if (BASE) ld.url = abs(dir);

  return `${head({ lang: "el", dir, title, description, ld })}
<body>
<a class="skip" href="#main">${T.el.skip}</a>
<div class="page">
  <nav class="top" aria-label="Πλοήγηση">
    <a href="${href(dir, DIR.el)}">← ${T.el.nav.short}</a>
    ${EVENT_KEYS.map((k) => `<a href="#${k}">${k === "mikrasiatikos" ? "Μικρασιατικός" : k === "trovadouroi" ? "Τροβαδούροι" : "«Ο Περδίκκας»"}</a>`).join("\n    ")}
  </nav>

  <header>
    <h1 style="font-size:clamp(2.2rem,7.5vw,3.8rem)"><span>Χρονολόγιο</span> <span>εκδηλώσεων</span></h1>
    <p class="tagline">${TOTAL_EVENTS} εκδηλώσεις και δραστηριότητες των χορωδιών που δίδαξε και διηύθυνε ο <a href="${href(dir, DIR.el)}">Κωνσταντίνος Καλογήρου</a>, από το 2000 έως το 2026.</p>
    <p class="legend"><span><span class="star">★</span> ${one}</span><span><span class="star">★★</span> ${two}</span></p>
  </header>

  <main id="main" style="margin-top:.5rem">
    ${sections}

    ${footer("el")}
  </main>
</div>
</body>
</html>
`;
}

// ---------------------------------------------------------------- write everything

rmSync(OUT, { recursive: true, force: true });
for (const d of ["", DIR.en, DIR.events, "assets/fonts/"]) mkdirSync(join(OUT, d), { recursive: true });

writeFileSync(join(OUT, "index.html"), bioPage(el));
writeFileSync(join(OUT, DIR.en, "index.html"), bioPage(en));
writeFileSync(join(OUT, DIR.events, "index.html"), eventsPage());
for (const f of readdirSync(join(ROOT, "fonts"))) copyFileSync(join(ROOT, "fonts", f), join(OUT, "assets/fonts", f));
writeFileSync(join(OUT, ".nojekyll"), "");

// robots.txt only takes effect at the root of a domain. Everything is allowed;
// the named entries make the welcome to AI crawlers explicit.
const bots = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot"];
writeFileSync(
  join(OUT, "robots.txt"),
  `User-agent: *\nAllow: /\n\n${bots.map((b) => `User-agent: ${b}\nAllow: /\n`).join("\n")}${BASE ? `\nSitemap: ${abs("sitemap.xml")}\n` : ""}`
);

// Custom domain: GitHub Pages reads the domain from a CNAME file in the published folder.
// It is written whenever baseUrl is not a github.io address.
if (BASE) {
  const host = new URL(BASE).hostname;
  if (!host.endsWith(".github.io")) writeFileSync(join(OUT, "CNAME"), host);
}

// IndexNow: the key file proves control of the site when telling Bing and
// the other participating search engines that a page has changed.
const INDEXNOW = /^[A-Za-z0-9-]{8,128}$/.test(cfg.indexNowKey || "") ? cfg.indexNowKey : "";
if (INDEXNOW) writeFileSync(join(OUT, `${INDEXNOW}.txt`), INDEXNOW);

if (BASE) {
  const url = (dir, alt) =>
    `  <url>\n    <loc>${abs(dir)}</loc>\n    <lastmod>${UPDATED}</lastmod>${alt ? `\n    <xhtml:link rel="alternate" hreflang="el" href="${abs(DIR.el)}"/>\n    <xhtml:link rel="alternate" hreflang="en" href="${abs(DIR.en)}"/>` : ""}\n  </url>`;
  writeFileSync(
    join(OUT, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${url(DIR.el, true)}\n${url(DIR.en, true)}\n${url(DIR.events, false)}\n</urlset>\n`
  );
}

console.log(`Built docs/ (${el.works.length} works, ${TOTAL_EVENTS} events)${BASE ? ` for ${BASE}/` : " without a fixed address: set baseUrl in site.config.json to add canonical, hreflang and sitemap"}`);
