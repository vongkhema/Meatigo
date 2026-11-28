# Meatigo – Mid-term submission

Cambodian meat and seafood marketplace with farms as sellers.

## Links
- Live website (Cloudflare): https://meatigo.vongkhema2007.workers.dev
- API (Render): https://meatigo.onrender.com (free plan, first request takes about 50 s)
- Repository: https://github.com/vongkhema/Meatigo.git

## Requirements
| Requirement | Where |
|---|---|
| Frontend deployed on Cloudflare | Live website link above (config in web/wrangler.jsonc) |
| Core features working | Shop, cart, checkout, membership, farmer portal, admin dashboard (web/ and server/) |
| Payment via Telegram | ABA KHQR, then "I have paid", then Confirm in the Telegram bot (server/src/lib/payments.ts) |
| Revenue model | docs/REVENUE.md: delivery fees, membership, direct sales margin, seller commission, promoted listings |

## Stack
React, Tailwind CSS, React Router, Axios | Node.js, Express, REST API, JWT | PostgreSQL (Supabase) with Prisma

## Demo accounts
Ask the author for admin and farmer logins. Passwords are not stored in the repository.
