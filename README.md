# Zoho Books Official Receipt (Zero-Backend / No API Calls)

A static HTML/CSS/JS Official Receipt printer for **Zoho Books Expenses** using the Direct Deluge URL-hash (`#data=...`) architecture — **no backend server, no OAuth tokens, and no external API calls**.

## Project Structure

```text
zoho-official-receipt/
├── public/
│   ├── receipt.html   # Printable A4 Official Receipt + screen-only editor toolbar
│   ├── receipt.css    # Exact Official Receipt layout + @media print A4 rules
│   └── receipt.js     # UTF-8 Base64 hash decoder, Amount-in-Words, live editing
└── zoho/
    └── zoho-expense-receipt-button.deluge   # Zoho Books Custom Button script
```

## Features

- **100% Zero API / Zero Backend:** Zoho Books Deluge encodes the expense record into Base64 and passes it in `#data=...` (the URL hash never leaves your browser).
- **Exact Official Receipt Layout:** Matches the Official Receipt format (`Receipt No`, `Date`, `Cheque No`, `Bank`, `Branch`, `Received From`, `Amount Rs`, `A sum of Rs`, `Being Settlement of`, `for and on behalf of`, signature line, and cheque realization footer).
- **Automatic Amount in Words:** Converts `373.20` automatically into `THREE HUNDRED SEVENTY-THREE AND 20 / 100`.
- **Live On-Screen Editor (Non-Printing):** If `Cheque No`, `Bank`, `Branch`, or any other field is missing in Zoho Books' default expense map, you can click **Edit Fields** right on the receipt page before clicking **Print / Save PDF**. The toolbar and editor are automatically hidden when printing.

---

## Setup Instructions

### Step 1: Host the `public/` folder
Upload the 3 files inside `public/` (`receipt.html`, `receipt.css`, `receipt.js`) to any static host:
- **cPanel:** Upload into `public_html/receipt/` -> `https://yourdomain.com/receipt/receipt.html`
- **Netlify / Vercel / GitHub Pages:** Deploy the `public/` folder directly.

### Step 2: Create the Custom Button in Zoho Books
1. Open **Zoho Books** -> **Settings** (gear icon) -> **Preferences** -> **Expenses**.
2. Go to the **Custom Buttons** tab and click **+ New**.
3. Set:
   - **Button Name:** `Print Official Receipt`
   - **Location:** `Details Page Menu`
4. Paste the code from `zoho/zoho-expense-receipt-button.deluge`.
5. Update `baseURL` on line 7 to your hosted `receipt.html` URL.
6. Click **Save**.

### Step 3: Optional Zoho Expense Custom Fields
Without any API calls, the button automatically reads Zoho's built-in `reference_number`, `date`, `vendor_name`, `total`, `description`, and `organization.name`.

If you want `Cheque No`, `Bank`, `Branch`, `Receipt No`, or `Received From` to auto-fill from Zoho Books, create Custom Fields under **Settings -> Preferences -> Expenses -> Field Customization** with these API names:
- `cf_receipt_no`
- `cf_cheque_no`
- `cf_bank`
- `cf_branch`
- `cf_received_from`

(Even without custom fields, you can fill or tweak any field directly in the **Edit Fields** drawer before printing!)

---

## Compact JSON Payload Schema

```json
{
  "r": "186",
  "d": "2012-11-08",
  "q": "CASH",
  "bk": "",
  "br": "",
  "rf": "MR D.S.K. SENADEERA",
  "a": 373.20,
  "s": "SETTLEMENT OF ADVANCE PV 671 - FUEL FOR VEHICLE NO NA 3436",
  "c": "INSURANCE BOARD OF SRI LANKA"
}
```
