# 11:11 Strategy website

Static marketing site for 11:11 Strategy (Palm City, FL), published with GitHub Pages at https://xixistrategy.com. No build step: edit the HTML, commit, and Pages republishes.

## Structure
- `index.html`, `services.html`, `story.html`, `insights.html`, `cpa-partners.html`, `ecommerce-reconciliation.html`, `tools.html`, `worksheets.html`, `intake.html`: main pages
- `workshops/`: Ukrainian (root) and English (`en/`) workshop pages
- `assets/`: styles (`brand.css`, `home.css`, `ux-enhancements.css`), images, logos
- `404.html`: custom not-found page
- `BRAND.md`, `CONTENT-QUALITY.md`: brand colors and editorial rules, read before editing copy

## Working rules
- Call to action is always "Book a call" (never "free").
- Make changes on a branch and merge to `main` to publish; `main` is the live site.
- Update `sitemap.xml` lastmod when a page changes.
- Worksheet launch prices on `worksheets.html` run through Nov 19, 2026; update prices and the Product markup afterwards.

## Analytics
GoatCounter (privacy-friendly), plus Google Analytics 4 in `assets/ga4.js`, which stays off until a G- Measurement ID is pasted on its `GA_ID` line. `booked.html` is the cal.com "Redirect on booking" page and sends `booking_confirmed`.

## Search (SEO)
- Every indexable page has a title under about 65 characters, a description under 160, Open Graph and Twitter tags, and JSON-LD (ProfessionalService `#firm`, Person `#lana`, breadcrumbs). Keep the `#firm` and `#lana` blocks identical across pages.
- Footer links to `martin-county.html` (local page) and `ecommerce-reconciliation.html` (payout guide) keep them crawlable. Do not remove them without another inbound link.
- `sitemap.xml` lists only indexable pages. Utility pages (`tools`, `intake`, `booked`, thank-you pages) are noindex.

GoatCounter: Click events use `data-goatcounter-click`: `book-call`, `call-phone`, `email-click`, `instagram`, `etsy-*`, `stripe-*`, `form-submit-*`.
