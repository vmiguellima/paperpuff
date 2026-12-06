# PaperPuff Showcase Website

Next.js 15 (App Router) showcase website for **PaperPuff**.

## Configuration

Copy `.env.example` to `.env.local` and set your live links (especially your Buy Me a Coffee username):

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_GITHUB_URL=https://github.com/vmiguellima/paperpuff
NEXT_PUBLIC_RELEASES_URL=https://github.com/vmiguellima/paperpuff/releases
NEXT_PUBLIC_BUY_ME_A_COFFEE_URL=https://buymeacoffee.com/YOUR-USERNAME
```

Or update the defaults directly in `src/config/site.ts`.

## Development & Static Build

```bash
npm install
npm run dev      # http://localhost:3000
npm run typecheck
npm run build    # outputs static site to ./out for Vercel, Netlify, Cloudflare Pages, or GitHub Pages
```
