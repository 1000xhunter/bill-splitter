# Bill Splitter

Split a trip's expenses, or a single restaurant bill by item, then see who owes whom.

**Live app:** https://bill-splitter-kappa-five.vercel.app/

## What it does

- Separate trips, each with its own people, expenses and one combined settle-up
- Quick expenses (Grab, villa, flights) with who paid and who shares, or itemised receipts
- Scan a receipt photo, or type items in (`Nasi goreng 45k` adds the name and price together)
- Tap who had each dish, with uneven shares for things like 2 of 3 beers
- Service charge, tax (PB1, GST), tip and discounts, split in proportion to what each person ordered
- Pay back in another currency, for example rupiah bills settled in SGD, with a live or typed rate and an optional card fee
- One or several payers, with the fewest transfers to settle up the whole trip
- Live shared trips: share a link and everyone sees the same trip, with edits syncing between phones
- Saved trips, undo, copy links, WhatsApp summary

## How it works

The whole app is one file, `index.html`, with no build step or server. Trips are saved in each person's browser. Trips shared with a live link are also stored in an Upstash Redis database connected to the Vercel project, under a secret code in the link, and expire 180 days after their last change.

- `api/trip.js` is a Vercel function that reads and saves shared trips. It finds the Upstash credentials Vercel adds as environment variables. Check `/api/trip?ping=1` returns `{"ok":true}`.

- Receipt scanning runs on the phone with [Tesseract.js](https://github.com/naptha/tesseract.js), so check the review screen before adding items.
- Live exchange rates come from [Frankfurter](https://frankfurter.dev), with [open.er-api.com](https://www.exchangerate-api.com/docs/free) as a fallback.

## Updating

Replace `index.html` and push to `main`. GitHub Pages republishes within a minute or two.
