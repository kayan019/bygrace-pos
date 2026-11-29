# Deploying ByGrace POS on Netlify with a database

## What you have
- `public/` – the POS website (what Netlify serves)
- `netlify/functions/api.js` – the server part (login, saving data, employees)
- `netlify.toml`, `package.json` – Netlify settings

Opening `public/index.html` from a folder still works in the old "this computer only" mode.
On Netlify it switches to **shared database mode** automatically.

## Steps
1. **Put the project on GitHub** (the whole `project 2` folder, so `netlify.toml` is at the top).
2. **Netlify → Add new site → Import from Git** and pick the repository. Settings are read from `netlify.toml`.
3. **Add the database:** in the Netlify site add **Netlify DB (Neon Postgres)**. This creates the
   `NETLIFY_DATABASE_URL` setting for you. (Or create a free database at neon.tech and add its connection
   string as an environment variable named `DATABASE_URL`.)
4. **Add environment variables** (Site configuration → Environment variables):
   - `SESSION_SECRET` – long random text, at least 32 characters (keep private)
   - `ADMIN_INITIAL_PIN` – (recommended) the PIN the Administrator starts with
5. **Deploy.** Tables are created automatically on the first visit.
6. **First login:** use the computer that holds your real shop data and log in as the administrator. Your existing
   products, customers, sales etc. are uploaded to the database on that first login; other computers then receive
   them. **Do not log in first from a computer that only has demo data.**
7. Starting accounts: admin 1234 (or `ADMIN_INITIAL_PIN`), sarah 6789, david 2345, john 3456, mary 4567,
   peter 5678. **Change them in Employees & Moves after the first login.** PINs are stored hashed on the
   server and never kept in the browser.

## How it behaves
- Changes are saved to the database within a second; the corner badge shows "Saved to server".
- Other computers pick up changes about every 15 seconds.
- 5 wrong PINs lock that account for 5 minutes.
- Deleted/deactivated staff are cut off on their next action.
- Only the Administrator can edit employees/settings or restore/reset data (checked on the server).

## Limits of this quick route
- Each list (all sales, all products...) is saved as one block. Two computers saving the same list at once are
  merged by record ID, but **stock quantities** changed on two computers at the same moment can overwrite each
  other. Avoid selling the same product from two computers at the same second until we move to real tables.
- Very large histories (tens of thousands of sales) will slow things down.
- The Manager PIN override prompt waits briefly for the server.
