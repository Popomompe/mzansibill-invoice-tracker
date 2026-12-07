# MzansiBill – Quote, Invoice & 15% VAT Tracker

A free, no-install web app for South African small businesses. Pure HTML, CSS and JavaScript. Data is saved in your browser (localStorage).

## Run locally
Unzip, then double-click `index.html`.

## Host on GitHub Pages
1. Create a new GitHub repository and upload the 4 files.
2. Go to **Settings → Pages**, choose branch `main`, folder `/ (root)`, and Save.
3. Open the link GitHub gives you.

## Notes
- VAT is fixed at 15%. Dashboard "VAT Collected" counts **Paid invoices only**; Pending = Unpaid + Overdue.
- Unpaid invoices past their due date flip to Overdue automatically.
- Edit your business name/VAT number in the `docHTML` function in `script.js`.
- To reset sample data, clear site data for the page in your browser.
