# Sahod ni Juan

Static, zero-backend Philippine semi-monthly salary and tax calculator. Plain HTML, CSS and JavaScript.

## Run locally

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>.

## Deploy to Cloudflare Pages

1. In Cloudflare, go to **Workers & Pages → Create → Pages → Connect to Git** and select this repository.
2. Framework preset: **None**. Build command: **none** (leave empty). Build output directory: **/**.
3. Deploy, then optionally add a custom domain.

Cloudflare Pages serves `about.html` at `/about`, so canonical and sitemap URLs omit `.html`.

## Before going live

- Replace `https://example.com` with your domain in all `.html` files, `robots.txt` and `sitemap.xml`.
- AdSense: after approval, add the loader script at the `ADSENSE` comment in `index.html`, paste ad units into the `.ad-slot` containers, and add the `ads.txt` file AdSense gives you to the root.
- Set up a Google-certified consent message (AdSense **Privacy & messaging**) if you serve visitors in the EEA, UK or Switzerland.

## Calculation assumptions

- SSS MSC is salary rounded **up** to the next ₱500 (₱5,000–₱35,000). The official SSS table rounds to the nearest bracket, so results can differ by ₱25.
- A custom Pag-IBIG amount is fully deducted from taxable income. BIR may treat voluntary contributions above the mandatory amount as taxable.
- PhilHealth and SSS are based on basic salary. De minimis allowances are split equally between cut-offs and assumed to be within BIR ceilings.
- 13th month pay assumes a full year of service.

Rates change; verify them periodically. Results are estimates, and final annualized BIR tax may vary.
