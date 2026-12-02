# nemr.app

Personal site of [Elias Nemr](https://nemr.app), software engineer. Plain HTML/CSS/JS, no framework.

- **Landing page**: a [three.js](https://threejs.org) particle cloud morphs between the industries I've worked in (Blockchain, Finance, E-Commerce, AI, Energy, Indie Games) plus SEO & AI-SEO services as you scroll.
- **Contact form**: "Say hello" opens a dialog; `api/contact.js` (a Vercel function) emails the message via [Resend](https://resend.com).
- **Blog**: static posts under `/blog/`, with RSS, sitemap, structured data and per-post share images.
- **SEO / AI-SEO**: meta + Open Graph tags, JSON-LD, `robots.txt`, `sitemap.xml`, `llms.txt`.

Hosted on Vercel. DNS is at GoDaddy; mail is on Zoho.

## Run locally

```bash
python3 -m http.server 5199   # open http://localhost:5199 (the contact form needs the deployed API)
```

## Layout

| Path | What |
|---|---|
| `index.html`, `style.css`, `main.js` | The home page and its scroll/dialog logic |
| `scene.js`, `shapes.js` | WebGL particles and the procedural shape for each "world" |
| `vendor/three.min.js` | Tree-shaken three.js bundle (only the classes `scene.js` imports) |
| `api/contact.js` | Contact-form endpoint (Resend) |
| `content/posts/*.html` | Blog post sources: front matter + HTML body |
| `scripts/build-blog.mjs` | Generates `blog/`, `rss.xml`, `sitemap.xml` and the blog list in `llms.txt` |
| `scripts/og.mjs` | Generates `blog/<slug>/og.png` share images (needs `sharp`, see the file header) |
| `blog/`, `rss.xml`, `sitemap.xml` | **Generated**: commit them, they're what gets deployed |

## Writing a post

1. Add `content/posts/<slug>.html`:

   ```html
   ---
   title: My Post Title
   description: One sentence, up to about 160 characters.
   date: 2026-12-02
   tags: SEO, AI
   ---
   <p>Body as HTML. Use h2 headings for sections; the table of contents is generated.</p>
   ```

2. Run `node scripts/build-blog.mjs` (and `scripts/og.mjs` for a share image), then deploy.

## Deploy

```bash
vercel deploy --prod
```

`.vercelignore` keeps `content/` and `scripts/` out of CLI deployments; for Git deployments `vercel.json` marks them `noindex`. The Vercel project is connected to this repo (production branch `main`, previews for PRs). The function needs these environment variables in Vercel:

| Variable | Purpose |
|---|---|
| `RESEND_API_KEY` | Resend API key |
| `CONTACT_TO` | Where form messages are delivered |
| `CONTACT_FROM` | Verified sender, e.g. `nemr.app <contact@nemr.app>` (defaults to Resend's test sender) |
