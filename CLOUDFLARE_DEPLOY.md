# Deploying Meatigo to Cloudflare Workers & Supabase

This guide covers deploying **Meatigo** (Next.js 16 + `@supabase/supabase-js`) onto **Cloudflare Workers** using `@opennextjs/cloudflare` and **Supabase** (PostgreSQL + Supabase Auth).

---

## 1. Architecture Overview

- **Frontend & Server Actions / API**: Next.js 16 App Router compiled via `@opennextjs/cloudflare` into a Cloudflare Worker (`open-next.config.ts` + `wrangler.jsonc`).
- **Database & Authentication**: Supabase PostgreSQL + Supabase Auth (`schema.sql` with RLS policies, triggers, and `profiles` role management).
- **Edge-Compatible Auth**: `src/lib/app-auth.ts` uses standard Web Crypto (`crypto.subtle`) and `@supabase/supabase-js` HTTP APIs—no Node-only `node:crypto` or local TCP Postgres sockets required.
- **Images**: `next.config.ts` configures `images: { unoptimized: true }` so static product/farm assets in `public/` serve directly from Cloudflare Workers static assets without requiring Node `sharp` at runtime.

---

## 2. Supabase Database & Auth Setup

1. **Create a Supabase Project** in [Supabase Dashboard](https://supabase.com/dashboard).
2. **Apply the Schema**:
   - Open **SQL Editor** in your Supabase project.
   - Copy and run the entire contents of `/schema.sql`.
   - This creates:
     - `profiles` (linked to `auth.users` via `handle_new_user()` trigger)
     - `farms`, `products`, `delivery_zones` (seeded with `central` and `outer` Phnom Penh zones)
     - `addresses`, `orders`, `order_items`, `favorites`, `reviews`, `support_tickets`, `contact_messages`, `newsletter_subscribers`, `memberships`
     - `public.is_admin()` helper + Row Level Security (RLS) policies on all tables.
3. **Configure Auth URLs**:
   - In **Authentication → URL Configuration**:
     - Set **Site URL** to your production Cloudflare domain (e.g. `https://meatigo.example.com`).
     - Add `https://meatigo.example.com/**` and `http://localhost:3000/**` to **Redirect URLs**.
4. **Promote Your First Administrator**:
   - Register a user through `/#register`, then promote them in Supabase SQL Editor:
     ```sql
     update public.profiles
     set account_type = 'admin', seller_status = 'approved'
     where email = 'admin@meatigo.kh';
     ```
5. **Collect Credentials** (from **Project Settings → API**):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (keep strictly server-side as a Cloudflare secret)

---

## 3. Cloudflare Workers Configuration

### 3.1 Install OpenNext & Wrangler
```bash
npm install -D @opennextjs/cloudflare wrangler
```

### 3.2 Update `next.config.ts`
Add OpenNext local dev helper at the bottom of `next.config.ts`:
```ts
import type { NextConfig } from 'next'
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare'

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  env: {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  },
}

initOpenNextCloudflareForDev()

export default nextConfig
```

### 3.3 Create `open-next.config.ts`
```ts
import { defineCloudflareConfig } from '@opennextjs/cloudflare'

export default defineCloudflareConfig({
  // Optional: enable R2 incremental cache if using ISR/on-demand revalidation
})
```

### 3.4 Create `wrangler.jsonc`
```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "main": ".open-next/worker.js",
  "name": "meatigo",
  "compatibility_date": "2025-05-01",
  "compatibility_flags": ["nodejs_compat", "global_fetch_strictly_public"],
  "assets": {
    "directory": ".open-next/assets",
    "binding": "ASSETS"
  },
  "vars": {
    "NEXT_PUBLIC_SITE_URL": "https://meatigo.example.com",
    "NEXT_PUBLIC_SUPABASE_URL": "https://YOUR_PROJECT_REF.supabase.co",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY": "YOUR_SUPABASE_ANON_KEY"
  }
}
```

### 3.5 Add Scripts to `package.json`
```json
{
  "scripts": {
    "preview": "opennextjs-cloudflare build && opennextjs-cloudflare preview",
    "deploy": "opennextjs-cloudflare build && opennextjs-cloudflare deploy",
    "cf-typegen": "wrangler types --env-interface CloudflareEnv cloudflare-env.d.ts"
  }
}
```

---

## 4. Secrets & Environment Variables

Do **not** commit secrets in `wrangler.jsonc`. Set sensitive server keys via Wrangler CLI:

```bash
npx wrangler login
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put AUTH_SECRET
```

- Generate `AUTH_SECRET` with: `openssl rand -hex 32`
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are public client values and can be placed in `wrangler.jsonc` under `vars` (or Cloudflare Dashboard → Workers & Pages → Settings → Variables).

---

## 5. Build, Preview & Deploy

1. **Typecheck & Next.js build verification**:
   ```bash
   npm run lint
   npm run build
   ```
2. **Local Cloudflare Worker preview**:
   ```bash
   npm run preview
   ```
3. **Deploy to Cloudflare Workers**:
   ```bash
   npm run deploy
   ```

---

## 6. Post-Deploy Verification Checklist

- [ ] Visit `/` and confirm all catalog images load from `public/` (`unoptimized: true`).
- [ ] Register a customer account (`/#register`), verify row appears in Supabase `auth.users` & `public.profiles`.
- [ ] Sign in as a seller (`/#register` with supplier checkbox) and approve via admin (`/#admin`).
- [ ] Submit a seller product, approve it in `#admin`, and confirm it appears in the public storefront catalog.
- [ ] Place a checkout order (`/#checkout`) and verify rows in `orders` and `order_items`.
- [ ] Test order tracking (`/#tracking`), favorites (`/#favorites`), reviews, contact form, and newsletter subscription.
- [ ] Verify custom domain & SSL mode (`Full (strict)`) in Cloudflare DNS.
