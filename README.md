# Bill Splitter

Split a restaurant bill by item, then see who owes whom.

**Live app:** https://1000xhunter.github.io/bill-splitter/

## What it does

- Scan a receipt photo, or type items in (`Nasi goreng 45k` adds the name and price together)
- Tap who had each dish, with uneven shares for things like 2 of 3 beers
- Service charge, tax (PB1, GST), tip and discounts, split in proportion to what each person ordered
- Pay back in another currency, for example rupiah bills settled in SGD, with a live or typed rate and an optional card fee
- One or several payers, with the fewest transfers to settle up
- Saved bills, undo, share links, WhatsApp summary

## How it works

The whole app is one file, `index.html`, with no build step or server. Bills are saved in each person's browser.

- Receipt scanning runs on the phone with [Tesseract.js](https://github.com/naptha/tesseract.js), so check the review screen before adding items.
- Live exchange rates come from [Frankfurter](https://frankfurter.dev), with [open.er-api.com](https://www.exchangerate-api.com/docs/free) as a fallback.

## Updating

Replace `index.html` and push to `main`. GitHub Pages republishes within a minute or two.
