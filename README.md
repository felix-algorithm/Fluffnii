# FluffNii Studio

Website for **FluffNii Studio**, a custom fursuit workshop in Vietnam offering bilingual (`en` / `vi`) commission info, a finished suit showcase, 3D-printed fursuit accessories, and a quote request form.

## Stack

- **Framework:** Next.js 15 (App Router, React 19, TypeScript)
- **Styling:** Tailwind CSS v3 + OKLCH Sticker Sheet theme tokens (`light` / `dark`)
- **Deployment:** Cloudflare Workers via `@opennextjs/cloudflare` & `wrangler`

## Routes

- `/` — Studio showcase, build process, packages, FAQ, and quote request form
- `/accessories` — 3D-printed cooling fans, fursuit glasses, and add-on catalog
- `/terms` — Commission Terms & Policy (11-step workflow, 40% deposit, 3-month balance window)
- `/mentions-legales` — Studio Notice & Privacy details
- `/api/commission-status` — `GET` endpoint returning live commission open/waitlist status
- `/api/contact` — `POST` endpoint validating and sending quote inquiries (Resend in Workers, SMTP fallback in Node local dev)

## Development

```powershell
npm.cmd install
npm.cmd run dev
```

Useful commands:

```powershell
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
npm.cmd run preview
npm.cmd run deploy
```

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical origin used for metadata, `robots.txt`, `sitemap.xml`, and CSRF/reCAPTCHA checks (defaults to `https://fluffnii.workers.dev`) |
| `COMMISSION_OPEN` | Optional | `true`/`open` or `false`/`closed` (defaults to open) |
| `COMMISSION_NOTE` / `COMMISSION_NOTE_VI` | Optional | Custom status banner note (EN / VI, max 180 chars) |
| `STUDIO_TO_EMAIL` | Optional | Destination inbox for quote requests |
| `RESEND_API_KEY` / `RESEND_FROM` | Production | Resend API credentials (required on Cloudflare Workers) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Local Node dev | Optional Nodemailer SMTP fallback when `RESEND_API_KEY` is unset |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Production | Google reCAPTCHA v3 site key |
| `RECAPTCHA_SECRET_KEY` | Production | Google reCAPTCHA v3 secret key (required in production; fails closed if missing) |
| `RECAPTCHA_MIN_SCORE` | Optional | Minimum v3 score `0.1`–`0.9` (defaults to `0.5`) |
