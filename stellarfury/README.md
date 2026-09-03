# Stellar Fury — React

Face-tracking arcade space shooter, now packaged as a Vite + React app.

## Run locally

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:5173). Grant camera permission.

## Production build

```bash
npm run build
npm run preview   # optional local preview of the built bundle
```

The static, production-ready site is emitted to `dist/`. Deploy that folder to
any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, S3, etc.).

## Notes

- Three.js and MediaPipe (face mesh + camera utils) are loaded from CDN in
  `index.html`, identical to the original single-file build, so the WASM
  assets resolve at runtime without bundler tweaks.
- The browser blocks `getUserMedia` on non-secure origins. In production this
  means the site **must be served over HTTPS** (most static hosts do this
  automatically). `localhost` is treated as secure during development.
- The original single-file game is preserved at `STELLARFURY.html`.
