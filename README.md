# Turaskar Hotel — Website Source & Cloudflare Pages Guide

Static, mobile-first website for **Turaskar Hotel** (*Turaskar Hotel & Restaurant & Dhaba*), located by the bus stop in Kandri on Ramtek Road (`Tumsar → Kandri → Ramtek`), featuring a zero-dependency **WebGL 3D depth-relief stage** built directly from `assets/images/hero-chai-nasta.webp`.

## Folder Structure
- `index.html` — Complete semantic page with Restaurant JSON-LD schema, Devanagari + English menu (with sample dummy pricing), route schematic, bulk-order details and contact links.
- `css/styles.css` — Deep bottle green, warm saffron and cream paper theme inspired by painted Indian roadside signage.
- `js/main.js` — Single-place contact/link configuration (`SITE_CONFIG`) plus a custom zero-CDN WebGL 3D depth-displaced mesh renderer for the hero image (automatically falls back to the static `<img>` if WebGL is disabled).
- `assets/images/` — Local optimized WebP 3D food visuals (`hero-chai-nasta.webp`, `nasta-platter.webp`, `dhaba-meals.webp`, `tea-drinks.webp`).
- `IMAGE-CREDITS.md` — Visual asset provenance and replacement instructions.

## 1. Preview Locally
Note: Browsers block WebGL textures loaded from `file://` URLs due to local CORS security rules. To see the interactive WebGL 3D relief locally, run a one-line local server inside this folder:
```bash
python3 -m http.server 8080
```
Then open `http://localhost:8080` in your browser (or deploy directly to Cloudflare Pages where HTTPS serves it cleanly).

## 2. Edit Phone Number or Links in One Place
1. Open `index.html` and update `+91 70300 36181` / `tel:+917030036181` (used as the no-JS fallback).
2. Open `js/main.js` and update `SITE_CONFIG` at the top of the file (`phoneDisplay`, `phoneHref`, `mapsPlaceUrl`, `directionsUrl`).

## 3. Deploy to Cloudflare Pages (Free — Direct Upload)
1. Log in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) and go to **Workers & Pages** → **Create** → **Pages** → **Upload assets**.
2. Name your project (for example, `turaskar-hotel`).
3. Drag and drop `turaskar-hotel-cloudflare-v4.zip` (which has `index.html` at the root).
4. Click **Deploy site**. Cloudflare Pages will publish it on a free `*.pages.dev` domain with automatic HTTPS.
