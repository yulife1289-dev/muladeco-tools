# Muladeco Tools

Static mirror of the public Muladeco calculator site.

- Source captured from: https://muladeco-tools.vercel.app/
- Capture date: 2026-07-13
- GitHub Pages URL: https://yulife1289-dev.github.io/muladeco-tools/

## Notes

The source site currently serves the calculator pages as static HTML and JavaScript. The `/api/price` and `/api/cases` endpoints return `404` on the source site, so this mirror intentionally does not add backend API behavior.

## Verification

Run formula parity tests against the local mirror:

```bash
npm install
npx playwright install chromium
npm run test:parity
```

After GitHub Pages is live, run the same 18 parity scenarios against the published site:

```bash
npm run test:parity:remote
```
