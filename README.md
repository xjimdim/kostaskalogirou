# Konstantinos Kalogirou: biography site

A small static site with three pages. Everything GitHub Pages needs is in `docs/`.

| Address | Page |
|---|---|
| `/` | Greek biography: summary, short bio, full bio, list of compositions |
| `/en/` | English biography |
| `/ekdiloseis/` | Greek chronology of the choirs' events, 2000–2026 |

No JavaScript, no external requests. Fonts are self-hosted.

## Publish

**GitHub Pages:** push this folder to a repository, then Settings → Pages → Deploy from a branch → `main`, folder `/docs`.

**Cloudflare Pages:** no build command, output directory `docs`. In the Cloudflare dashboard, check that AI crawlers (Search, Agent, Training) are allowed, otherwise the page is hidden from the tools it is meant to reach.

## Before going live

Edit `site.config.json`, then run `node build.mjs` (Node 18 or newer, no dependencies) and commit `docs/`.

```json
{
  "baseUrl": "https://kostaskalogirou.gr",
  "links": [
    { "label": "YouTube", "url": "https://www.youtube.com/@..." }
  ],
  "updated": "2026-12-27"
}
```

- `baseUrl` is the final address of the site. With it set, the build adds `canonical`, `hreflang`, `og:url` and `sitemap.xml`. While it is empty those are left out on purpose: a canonical tag pointing at the wrong address is worse than none.
- With a custom domain in `baseUrl`, the build also writes `docs/CNAME`, the file GitHub Pages uses to serve the site on that domain. Do not delete it.
- `links` adds a Links section to both biography pages and a `sameAs` list to the structured data. Put the YouTube channel first.
- `updated` is the date shown in the footer and used as `dateModified`.
- `googleSiteVerification` and `bingSiteVerification` hold the codes from Google Search Console and Bing Webmaster Tools (the `content` value of their HTML tag). Each adds an ownership tag to every page. `googleSiteVerification` can be a list, one code per Google account.
- `indexNowKey` writes a key file next to the pages. With it you can tell Bing and the other IndexNow search engines that a page changed, by opening
  `https://api.indexnow.org/indexnow?url=PAGE_URL&key=KEY&keyLocation=SITE_URL/KEY.txt`.

## Change the text

All text is in `content/el.json` and `content/en.json`.

- **New events:** add them under `events` in `el.json`, in the right choir and year. `stars` is `1` for a notable performance, `2` for a national or international festival. Totals update on the next build.
- **New compositions:** add to `works` in `el.json` and, at the same position, to `works` in `en.json`.
- **The staff at the top:** one note per entry in `stations`, placed in proportion to the years. It holds up to six.
- The English page has no chronology of its own. It links to the Greek one.

## After it is live

1. Add the site to Google Search Console and Bing Webmaster Tools and submit `sitemap.xml`.
2. Put the address in the YouTube channel's About section and in video descriptions.
3. `robots.txt` only takes effect at the root of a domain. On `username.github.io/repository/` it is ignored, which is harmless: nothing is blocked by default.

## Fonts

GFS Didot (Greek Font Society) for headings and Commissioner for text, both under the SIL Open Font License 1.1. The licence texts are next to the font files.
