# World Tech Codex: Website

A responsive, single-page marketing website for **World Tech Codex**, a technology company in Bahawalpur, Pakistan.
Built with HTML5, Bootstrap 5.3, CSS3 and vanilla JavaScript (ES6+). No build step and no backend.

## Sections
Header · Hero · About · Services (+ details modal) · Pricing · Team · Portfolio · Contact (map + form) · Footer

## Project structure
```
website/
├── index.html
├── robots.txt
├── sitemap.xml
├── README.md
└── assets/
    ├── css/
    │   ├── style.css      # design tokens, base, all sections
    │   └── footer.css     # standalone footer (ft-* classes)
    ├── js/
    │   └── script.js      # all behaviour, one module per feature
    ├── images/            # logo-mark, favicon, services/, team/, portfolio/
    └── fonts/             # (empty: Poppins loads from Google Fonts)
```

## Run it locally
Open `index.html` in a browser, or serve the folder:
```bash
python -m http.server 8000     # then visit http://localhost:8000
```

## Tech
- Bootstrap 5.3.3 · Bootstrap Icons 1.11.3 · AOS 2.3.4 (all from CDN)
- Google Fonts: Poppins (400-800)
- No React, Vue, Angular or jQuery

## Design tokens
Defined as CSS variables at the top of `style.css`:

| Token | Value |
|---|---|
| `--wtc-navy` | `#172B85` |
| `--wtc-blue` | `#243FA8` |
| `--wtc-accent` | `#4169E1` |
| `--wtc-bg` | `#F7F9FF` |
| `--wtc-border` | `#E5EAF5` |
| Body text | `#606779` |

## JavaScript modules (`script.js`)
Each module starts inside its own `try/catch`, so one failure never breaks the page.
`setCurrentYear`, `initStagger`, `initAOS`, `initNavbar`, `initCounters`, `initServiceModal`, `initQuoteLinks`,
`initContactForm`, `initBackToTop`, `initAnchorFocus`, `initMenuFocusReturn`, `initFooterPlacement`.

## Common edits
- **Add a team member:** copy one `<div class="col-12 col-sm-6 col-lg-3">` block in `#team`.
- **Add a portfolio project:** copy one `<div class="col-md-6 col-lg-4">` block in `#portfolio`.
- **Add a service:** copy a service card (and its `<template class="service-details">`) in `#services`.
- **Change prices:** edit the `plan-card__amount` values in `#pricing`.
- **Footer:** edit the `<footer id="site-footer">` block; styles are in `assets/css/footer.css`.

## Contact form
The form validates in the browser. Until you connect it, it runs in **demo mode** (shows success, sends nothing).
Set the endpoint in `index.html`:
```html
<form id="contactForm" data-endpoint="https://formspree.io/f/yourFormId" ...>
```
Examples for Formspree, EmailJS and a PHP endpoint are in the comment above `initContactForm()` in `script.js`.
Always validate again on the server.

## Deploy
Any static host works: Netlify, Vercel, GitHub Pages, Cloudflare Pages or cPanel (upload the folder contents to `public_html`).
`index.html` must be at the site root.

## Build progress
- [x] Phase 1: Foundation and design system
- [x] Phase 2: Header and hero
- [x] Phase 3: About and statistics
- [x] Phase 4: Services and pricing
- [x] Phase 5: Team and portfolio
- [x] Phase 6: Contact and footer
- [x] Phase 7: JS polish and motion
- [x] Phase 8: Testing, SEO and accessibility review

## Before going live
- [ ] Replace `https://www.example.com/` everywhere (canonical, Open Graph, Twitter, JSON-LD, `robots.txt`, `sitemap.xml`)
- [ ] Create `assets/images/og-cover.jpg` (1200 x 630)
- [ ] Connect the contact form (`data-endpoint`)
- [ ] Replace the Google Maps embed with your exact business pin
- [ ] Replace placeholder social URLs (contact, footer, team) and fill `sameAs` in the JSON-LD
- [ ] Replace placeholder team portraits (SVG) and portfolio screenshots with real images (WebP/JPG, correct sizes)
- [ ] Replace the placeholder team member name ("Ali Raza") and review all placeholder copy (mission, vision, service details, portfolio text)
- [ ] Review the Privacy Policy and Terms with a qualified professional
- [ ] Confirm prices and package details
- [ ] Run Lighthouse (mobile) and fix anything under 90

## Accessibility notes
Semantic landmarks, skip link, visible focus rings, `prefers-reduced-motion` support, labelled form fields with
inline errors, `aria-live` form status, keyboard-operable menus and modals.

## Cleanup done in the final review
Unused `logo.svg` (full wordmark) can be deleted; empty `.gitkeep` files can be removed once real images are added.