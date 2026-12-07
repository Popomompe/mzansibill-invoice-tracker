"use strict";
const KEY = "mzansibill.docs.v1", VAT = 0.15;
const $ = (s, el = document) => el.querySelector(s);
const R = n => "R " + (+n || 0).toLocaleString("en-ZA", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iso = d => d.toISOString().slice(0, 10);
const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const STATUS = {Invoice: ["Draft", "Unpaid", "Paid", "Overdue"], Quote: ["Draft", "Sent", "Accepted"]};

let docs = [], editingId = null;

/* ---------- storage ---------- */
function save() { try { localStorage.setItem(KEY, JSON.stringify(docs)); } catch (e) { toast("Could not save (storage full?)"); } }
function load() {
  try { docs = JSON.parse(localStorage.getItem(KEY)); } catch (e) { docs = null; }
  if (!Array.isArray(docs)) { docs = seed(); save(); }
}
function seed() {
  const mk = (n, type, client, email, status, issued, due, items, notes = "") =>
    ({id: "s" + n, type, number: (type === "Invoice" ? "INV-" : "QUO-") + String(n).padStart(3, "0"), client, email, status, issued: addDays(issued), due: addDays(due), items: items.map(([description, qty, price]) => ({description, qty, price})), notes});
  return [
    mk(1, "Invoice", "Thandi's Bakery (Pty) Ltd", "accounts@thandisbakery.co.za", "Paid", -60, -46, [["Website design – 5 pages", 1, 12500], ["Logo refresh", 1, 3500]], "Thank you! EFT paid in full."),
    mk(2, "Invoice", "Sipho Construction CC", "sipho@siphoconstruction.co.za", "Paid", -35, -21, [["Site safety signage", 12, 450], ["Delivery – Johannesburg", 1, 650]]),
    mk(3, "Invoice", "Cape Brew Co.", "orders@capebrew.co.za", "Overdue", -30, -9, [["Bottle labels (500 pack)", 4, 1850], ["Design setup", 1, 1200]], "Please settle outstanding amount."),
    mk(4, "Invoice", "Karoo Guest Lodge", "bookings@karoolodge.co.za", "Unpaid", -5, 9, [["Monthly social media management", 1, 6500], ["Photography half-day", 1, 4200]]),
    mk(5, "Invoice", "Durban Fresh Produce", "hello@durbanfresh.co.za", "Draft", 0, 14, [["Bookkeeping – November", 1, 3800]]),
    mk(6, "Quote", "Joburg Tech Hub", "finance@jhbtechhub.co.za", "Sent", -2, 12, [["Wi-Fi network installation", 1, 18500], ["CAT6 cabling (per point)", 14, 380], ["Router configuration", 3, 750]], "Quote valid for 14 days.")
  ];
}

/* ---------- calculations ---------- */
const calc = d => { const sub = d.items.reduce((s, i) => s + i.qty * i.price, 0); const vat = Math.round(sub * VAT * 100) / 100; return {sub, vat, total: sub + vat}; };
function refreshOverdue() {
  let changed = false;
  docs.forEach(d => { if (d.type === "Invoice" && d.status === "Unpaid" && d.due < today()) { d.status = "Overdue"; changed = true; } });
  if (changed) save();
}
function nextNumber(type) {
  const p = type === "Invoice" ? "INV-" : "QUO-";
  const max = docs.filter(d => d.type === type).reduce((m, d) => Math.max(m, parseInt(d.number.split("-")[1]) || 0), 0);
  return p + String(max + 1).padStart(3, "0");
}

/* ---------- render ---------- */
function renderStats() {
  const inv = docs.filter(d => d.type === "Invoice");
  const sum = f => inv.filter(f).reduce((s, d) => s + calc(d).total, 0);
  const paid = inv.filter(d => d.status === "Paid");
  const vat = paid.reduce((s, d) => s + calc(d).vat, 0);
  const pending = sum(d => d.status === "Unpaid" || d.status === "Overdue");
  const over = inv.filter(d => d.status === "Overdue").length;
  $("#stats").innerHTML = `
    <div class="card"><span>Total Revenue Paid</span><b>${R(sum(d => d.status === "Paid"))}</b></div>
    <div class="card pend"><span>Total Pending</span><b>${R(pending)}</b></div>
    <div class="card warn"><span>Overdue Count</span><b>${over}</b></div>
    <div class="card vat"><span>Total VAT Collected (15%)</span><b>${R(vat)}</b></div>`;
}
function renderList() {
  const q = $("#search").value.trim().toLowerCase(), t = $("#typeFilter").value, s = $("#statusFilter").value;
  const rows = docs.filter(d => (!t || d.type === t) && (!s || d.status === s) &&
    (!q || [d.client, d.email, d.number].some(x => x.toLowerCase().includes(q))))
    .sort((a, b) => b.issued.localeCompare(a.issued) || b.number.localeCompare(a.number));
  $("#list").innerHTML = rows.length ? rows.map(d => `
    <div class="row" data-id="${esc(d.id)}">
      <div><span class="num">${esc(d.number)}</span> <span class="badge b-${esc(d.status)}">${esc(d.status)}</span>
        <small>${esc(d.client)} · ${esc(d.email)}</small></div>
      <div><small>${d.type === "Quote" ? "Valid until" : "Due"}</small>${esc(d.due)}</div>
      <div class="amt">${R(calc(d).total)}<small>incl. VAT ${R(calc(d).vat)}</small></div>
      <div class="actions">
        <button class="btn ghost sm" data-a="view">View / Print</button>
        <button class="btn ghost sm" data-a="edit">Edit</button>
        ${d.type === "Quote" ? '<button class="btn primary sm" data-a="convert">→ Invoice</button>' :
          d.status !== "Paid" ? '<button class="btn primary sm" data-a="paid">Mark Paid</button>' : ""}
        <button class="btn ghost sm danger" data-a="del">Delete</button>
      </div></div>`).join("") : '<div class="empty">No documents match. Click “+ New Quote / Invoice” to start.</div>';
}
const render = () => { renderStats(); renderList(); };

/* ---------- invoice document HTML ---------- */
function docHTML(d) {
  const c = calc(d);
  return `<div class="inv">
    <div class="hd"><div><h1>${d.type === "Invoice" ? "TAX INVOICE" : "QUOTATION"}</h1><div>${esc(d.number)}</div></div>
      <div style="text-align:right"><b>MzansiBill</b><br>Your Business Name (Pty) Ltd<br>VAT Reg No: 4XXXXXXXXX<br>Johannesburg, South Africa</div></div>
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px">
      <div><b>Bill to</b><br>${esc(d.client)}<br>${esc(d.email)}</div>
      <div style="text-align:right">Issued: ${esc(d.issued)}<br>${d.type === "Quote" ? "Valid until" : "Due"}: ${esc(d.due)}<br>Status: <b>${esc(d.status)}</b></div></div>
    <table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead><tbody>
    ${d.items.map(i => `<tr><td>${esc(i.description)}</td><td class="r">${i.qty}</td><td class="r">${R(i.price)}</td><td class="r">${R(i.qty * i.price)}</td></tr>`).join("")}
    </tbody></table>
    <div class="tot"><div><span>Subtotal (excl. VAT)</span><span>${R(c.sub)}</span></div><div><span>VAT 15%</span><span>${R(c.vat)}</span></div><div class="g"><span>Total (ZAR)</span><span>${R(c.total)}</span></div></div>
    ${d.notes ? `<div class="ft"><b>Notes:</b> ${esc(d.notes)}</div>` : ""}
    <div class="ft">Generated with MzansiBill. All amounts in South African Rand (ZAR).</div></div>`;
}
let viewing = null;
function view(d) { viewing = d; $("#preview").innerHTML = docHTML(d); $("#viewDialog").showModal(); }

/* ---------- form ---------- */
function itemRow(i = {description: "", qty: 1, price: 0}) {
  const el = document.createElement("div"); el.className = "item";
  el.innerHTML = `<input class="d" placeholder="Description" required value="${esc(i.description)}">
    <input class="q" type="number" min="0" step="any" value="${i.qty}" aria-label="Quantity">
    <input class="p" type="number" min="0" step="0.01" value="${i.price}" aria-label="Unit price in Rand">
    <span class="lt">R 0.00</span><button type="button" title="Remove line">×</button>`;
  $("#items").appendChild(el);
}
function readItems() {
  return [...document.querySelectorAll("#items .item")].map(r => ({description: $(".d", r).value.trim(), qty: parseFloat($(".q", r).value) || 0, price: parseFloat($(".p", r).value) || 0}));
}
function updateTotals() {
  document.querySelectorAll("#items .item").forEach(r => $(".lt", r).textContent = R((parseFloat($(".q", r).value) || 0) * (parseFloat($(".p", r).value) || 0)));
  const c = calc({items: readItems()});
  $("#tSub").textContent = R(c.sub); $("#tVat").textContent = R(c.vat); $("#tTot").textContent = R(c.total);
}
function setStatusOptions(type, current) {
  $("#docForm").status.innerHTML = STATUS[type].map(s => `<option ${s === current ? "selected" : ""}>${s}</option>`).join("");
}
function openForm(d) {
  const f = $("#docForm"); editingId = d ? d.id : null;
  $("#formTitle").textContent = d ? "Edit " + d.number : "New Quote / Invoice";
  const type = d ? d.type : "Invoice";
  f.type.value = type;
  f.client.value = d ? d.client : ""; f.email.value = d ? d.email : "";
  f.issued.value = d ? d.issued : today(); f.due.value = d ? d.due : addDays(14);
  f.notes.value = d ? d.notes : "";
  f.number.value = d ? d.number : nextNumber(type);
  setStatusOptions(type, d ? d.status : "Draft");
  [...f.type].forEach(r => r.disabled = !!d);
  $("#items").innerHTML = ""; (d ? d.items : [undefined]).forEach(i => itemRow(i));
  updateTotals(); $("#formDialog").showModal();
}

/* ---------- events ---------- */
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2200); }

document.addEventListener("click", e => {
  const c = e.target.closest("[data-close]"); if (c) $("#" + c.dataset.close).close();
});
$("#newBtn").onclick = () => openForm();
$("#addItem").onclick = () => { itemRow(); updateTotals(); };
$("#items").addEventListener("input", updateTotals);
$("#items").addEventListener("click", e => {
  if (e.target.tagName === "BUTTON") { if (document.querySelectorAll("#items .item").length > 1) { e.target.closest(".item").remove(); updateTotals(); } else toast("Keep at least one line"); }
});
$("#typeSeg").addEventListener("change", () => {
  const f = $("#docForm"); if (editingId) return;
  f.number.value = nextNumber(f.type.value); setStatusOptions(f.type.value, "Draft");
});
$("#docForm").addEventListener("submit", e => {
  e.preventDefault(); const f = e.target;
  const items = readItems().filter(i => i.description);
  if (!items.length) return toast("Add at least one line item");
  const data = {type: f.type.value, number: f.number.value, client: f.client.value.trim(), email: f.email.value.trim(), status: f.status.value, issued: f.issued.value, due: f.due.value, items, notes: f.notes.value.trim()};
  if (editingId) Object.assign(docs.find(d => d.id === editingId), data);
  else docs.push({id: "d" + Date.now(), ...data});
  refreshOverdue(); save(); render(); $("#formDialog").close(); toast("Saved " + data.number);
});
$("#list").addEventListener("click", e => {
  const b = e.target.closest("button[data-a]"); if (!b) return;
  const d = docs.find(x => x.id === b.closest(".row").dataset.id); if (!d) return;
  const a = b.dataset.a;
  if (a === "view") view(d);
  else if (a === "edit") openForm(d);
  else if (a === "paid") { d.status = "Paid"; save(); render(); toast(d.number + " marked Paid"); }
  else if (a === "convert") {
    d.type = "Invoice"; d.number = nextNumber("Invoice"); d.status = "Unpaid"; d.issued = today(); d.due = addDays(14);
    save(); render(); toast("Converted to " + d.number);
  } else if (a === "del" && confirm("Delete " + d.number + "?")) { docs = docs.filter(x => x !== d); save(); render(); }
});
$("#printBtn").onclick = () => { $("#printArea").innerHTML = docHTML(viewing); window.print(); };
["#search", "#typeFilter", "#statusFilter"].forEach(s => $(s).addEventListener("input", renderList));

load(); refreshOverdue(); render();
