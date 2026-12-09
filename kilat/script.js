// Ojek Kilat — page data + operations. Same pattern as the coffee shop:
// App.page holds the data and the methods; buttons, forms, and the agent's
// site actions all call the same methods.
export const AREAS = [
  { name: "Malioboro", fee: 8000, eta: "15 min", couriers: 3 },
  { name: "Prawirotaman", fee: 10000, eta: "20 min", couriers: 2 },
  { name: "Kotagede", fee: 12000, eta: "25 min", couriers: 2 },
  { name: "Sleman", fee: 15000, eta: "35 min", couriers: 1 },
  { name: "Bantul", fee: 18000, eta: "40 min", couriers: 1 },
];

export const HEAVY_SURCHARGE = 5000;
export const idr = (n) => "Rp" + n.toLocaleString("id-ID");

function findArea(name) {
  if (!name || typeof name !== "string") return null;
  const norm = name.trim().toLowerCase();
  return AREAS.find((a) => a.name.toLowerCase() === norm) || null;
}

export const App = {
  page: {
    deliveries: [],
    nextDelivery: 2001,

    getState() {
      return {
        service: "Ojek Kilat",
        coverage: AREAS.map((a) => ({ area: a.name, fee: a.fee, eta: a.eta, couriersAvailable: a.couriers })),
        heavySurcharge: HEAVY_SURCHARGE,
        hours: "07:00–22:00 WIB",
        deliveriesCount: this.deliveries.length,
        cannotDo: ["take payment", "deliver outside the five areas above", "guarantee an ETA", "cancel a booking once placed (status lookup only)"],
      };
    },

    getQuote(area, weightClass = "standard") {
      const a = findArea(area);
      if (!a) return { ok: false, reason: `We do not deliver to "${area}". Covered areas: ${AREAS.map((x) => x.name).join(", ")}.` };
      if (weightClass !== "standard" && weightClass !== "heavy") {
        return { ok: false, reason: 'Weight class must be "standard" (up to 2 kg) or "heavy" (over 2 kg).' };
      }
      const fee = a.fee + (weightClass === "heavy" ? HEAVY_SURCHARGE : 0);
      return { ok: true, area: a.name, weightClass, fee, eta: a.eta, couriersAvailable: a.couriers };
    },

    checkAvailability(area) {
      const a = findArea(area);
      if (!a) return { ok: false, reason: `We do not deliver to "${area}". Covered areas: ${AREAS.map((x) => x.name).join(", ")}.` };
      return { ok: true, area: a.name, available: a.couriers > 0, couriersAvailable: a.couriers, eta: a.eta };
    },

    checkBooking(args) {
      const { area, address, weightClass = "standard" } = args || {};
      const quote = this.getQuote(area, weightClass);
      if (!quote.ok) return quote;
      if (!address || address.trim().length < 5) {
        return { ok: false, reason: "A delivery address (at least 5 characters) is required to book." };
      }
      if (quote.couriersAvailable < 1) return { ok: false, reason: `No courier is available in ${quote.area} right now.` };
      return { ok: true, area: quote.area, weightClass, fee: quote.fee, eta: quote.eta, address: address.trim() };
    },

    bookDelivery(args) {
      const check = this.checkBooking(args);
      if (!check.ok) return check;
      const number = `OKT-${this.nextDelivery++}`;
      const delivery = {
        number,
        area: check.area,
        address: check.address,
        weightClass: check.weightClass,
        fee: check.fee,
        eta: check.eta,
        status: "courier assigned",
        createdAt: new Date().toISOString(),
        note: "Demo booking — no courier is dispatched, no payment is collected.",
      };
      this.deliveries.push(delivery);
      return { ok: true, receiptId: number, delivery };
    },

    getDeliveryStatus(number) {
      if (!number || typeof number !== "string") return { ok: false, reason: "A delivery number is required." };
      const d = this.deliveries.find((x) => x.number.toUpperCase() === number.trim().toUpperCase());
      if (!d) return { ok: false, reason: `No delivery with number "${number}" on this page. Bookings live only in this page's memory.` };
      return { ok: true, delivery: { number: d.number, status: d.status, area: d.area, fee: d.fee, eta: d.eta } };
    },
  },
};

export function initPage() {
  if (typeof document === "undefined") return;
  if (!document.querySelector("#rates")) return; // bridge frame: no courier UI here
  const $ = (s) => document.querySelector(s);
  // Booking prefill from a partner site: #book=<url-encoded JSON {area, address, weightClass}>.
  // The visitor still reviews and confirms the booking on this page.
  if (location.hash.startsWith("#book=")) {
    try {
      const pre = JSON.parse(decodeURIComponent(location.hash.slice(6)));
      if (pre.area) $("#book-area").value = pre.area;
      if (pre.address) $("#book-address").value = pre.address;
      if (pre.weightClass) $("#book-weight").value = pre.weightClass;
    } catch { /* ignore a malformed hash */ }
  }
  $("#rates").innerHTML = AREAS.map((a) => `
    <div class="cart-line"><span>${a.name} — ${a.couriers} courier(s) available</span>
    <span>${idr(a.fee)} · ~${a.eta}</span></div>`).join("");
  for (const sel of ["#quote-area", "#book-area"]) {
    $(sel).innerHTML = AREAS.map((a) => `<option value="${a.name}">${a.name}</option>`).join("");
  }
  $("#quote-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const res = App.page.getQuote($("#quote-area").value, $("#quote-weight").value);
    $("#quote-result").innerHTML = res.ok
      ? `<div class="receipt-box">Delivery to <strong>${res.area}</strong> (${res.weightClass}): <strong>${idr(res.fee)}</strong>, about ${res.eta}. ${res.couriersAvailable} courier(s) available.</div>`
      : `<p style="color:var(--bad)">${res.reason}</p>`;
  });
  $("#book-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const res = App.page.bookDelivery({
      area: $("#book-area").value,
      address: $("#book-address").value,
      weightClass: $("#book-weight").value,
    });
    $("#book-receipt").innerHTML = res.ok
      ? `<div class="receipt-box"><strong>Demo delivery ${res.delivery.number} booked.</strong><br>
         ${res.delivery.area} · ${idr(res.delivery.fee)} · ETA ~${res.delivery.eta} · ${res.delivery.status}<br>
         <span class="fine">${res.delivery.note}</span></div>`
      : `<p style="color:var(--bad)">${res.reason}</p>`;
  });
  $("#track-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const res = App.page.getDeliveryStatus($("#track-number").value);
    $("#track-result").innerHTML = res.ok
      ? `<div class="receipt-box">Delivery <strong>${res.delivery.number}</strong>: ${res.delivery.status}. ${res.delivery.area} · ${idr(res.delivery.fee)} · ETA ~${res.delivery.eta}.</div>`
      : `<p style="color:var(--bad)">${res.reason}</p>`;
  });
}

if (typeof document !== "undefined" && document.readyState !== "loading") initPage();
else if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", initPage);
