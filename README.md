# nemr.app

Landing page for [nemr.app](https://nemr.app) — Elias Nemr, software engineer.

Plain HTML/CSS/JS with a [three.js](https://threejs.org) particle scene that morphs between the industries
I've worked in: Blockchain, Finance, E-Commerce, AI, Energy and Indie Games. No build step.

```bash
python3 -m http.server 5199   # then open http://localhost:5199
```

- `shapes.js` — procedural point-cloud for each industry (edit `WORLDS` for colours)
- `scene.js` — WebGL particles, morphing, pointer interaction
- `main.js` — scroll → active section → world
- `robots.txt`, `sitemap.xml`, `llms.txt`, `og.png` — SEO / AI-SEO: crawler rules, sitemap, LLM-readable summary, share image (JSON-LD lives in `index.html`)
- `vendor/three.min.js` — tree-shaken three.js bundle (only the classes `scene.js` imports)

Deployed to GitHub Pages by `.github/workflows/deploy.yml`.
