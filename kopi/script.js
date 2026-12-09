// Warung Kopi Sore — page data + operations.
// Pure shop logic lives in App.page so the page buttons, the checkout form, and
// the agent's site actions all call the same methods. No network, no LLM here.
export const SHOP = {
  name: "Warung Kopi Sore",
  address: "Jl. Malioboro No. 12, Yogyakarta, Indonesia",
  hours: "Open daily 07:00–22:00 WIB",
  phone: "+62 812-0000-1234",
  currency: "IDR",
  deliveryPartner: "Ojek Kilat",
};

export const MENU = [
  { id: "kopi-tubruk", name: "Kopi Tubruk", price: 12000, desc: "Hot robusta, brewed strong, no milk.", tags: ["vegan"], allergens: [] },
  { id: "es-kopi-susu", name: "Es Kopi Susu Gula Aren", price: 18000, desc: "Iced espresso, fresh milk, palm sugar.", tags: [], allergens: ["milk"] },
  { id: "v60-arabika", name: "Kopi V60 Arabika", price: 22000, desc: "Single-origin arabica, slow-brewed pour over.", tags: ["vegan"], allergens: [] },
  { id: "es-kopi-hitam", name: "Es Kopi Hitam", price: 15000, desc: "Iced black coffee, no milk, no sugar.", tags: ["vegan"], allergens: [] },
  { id: "matcha-latte", name: "Matcha Latte", price: 20000, desc: "Matcha green tea with steamed milk.", tags: [], allergens: ["milk"] },
  { id: "es-teh-melati", name: "Es Teh Melati", price: 8000, desc: "Iced jasmine tea.", tags: ["vegan"], allergens: [] },
  { id: "cokelat-panas", name: "Cokelat Panas", price: 16000, desc: "Hot chocolate with steamed milk.", tags: [], allergens: ["milk"] },
  { id: "roti-bakar", name: "Roti Bakar Cokelat Keju", price: 14000, desc: "Grilled bread, chocolate and cheese.", tags: [], allergens: ["gluten", "milk"] },
  { id: "pisang-goreng", name: "Pisang Goreng", price: 10000, desc: "Fried banana with palm sugar.", tags: ["vegan"], allergens: [] },
  { id: "es-kopi-oat", name: "Es Kopi Susu Oat", price: 20000, desc: "Iced espresso with oat milk. Dairy-free.", tags: ["vegan", "dairy-free"], allergens: [] },
];

export const idr = (n) => "Rp" + n.toLocaleString("id-ID");

function findDish(id) {
  return MENU.find((d) => d.id === id) || null;
}

export const App = {
  page: {
    cart: { lines: {}, version: 1 },
    orders: [],
    nextOrder: 1001,

    getState() {
      const lines = Object.entries(this.cart.lines).map(([id, qty]) => {
        const dish = findDish(id);
        return { id, name: dish.name, price: dish.price, qty, lineTotal: dish.price * qty };
      });
      const total = lines.reduce((s, l) => s + l.lineTotal, 0);
      return {
        shop: SHOP,
        menu: MENU.map((d) => ({ id: d.id, name: d.name, price: d.price, desc: d.desc, tags: d.tags, allergens: d.allergens })),
        cart: { lines, total, version: this.cart.version },
        ordersCount: this.orders.length,
        cannotDo: [
          "take payment", "take discount codes or coupons", "change sizes or toppings",
          "take table reservations", "take orders for another day",
          "change, cancel or track an order once placed (status lookup only)",
          "send confirmation emails or texts",
        ],
      };
    },

    addToCart(id, qty = 1) {
      const dish = findDish(id);
      if (!dish) return { ok: false, reason: `No menu item with id "${id}".` };
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
        return { ok: false, reason: "Quantity must be a whole number from 1 to 20." };
      }
      this.cart.lines[id] = Math.min(20, (this.cart.lines[id] || 0) + qty);
      this.cart.version += 1;
      return { ok: true, added: { id, name: dish.name, qty: this.cart.lines[id] }, cartVersion: this.cart.version };
    },

    setQuantities(lines) {
      if (!lines || typeof lines !== "object") return { ok: false, reason: "lines must be an object of menu id to quantity." };
      for (const [id, qty] of Object.entries(lines)) {
        if (!findDish(id)) return { ok: false, reason: `No menu item with id "${id}". Nothing changed.` };
        if (!Number.isInteger(qty) || qty < 0 || qty > 20) {
          return { ok: false, reason: `Quantity for "${id}" must be a whole number from 0 to 20. Nothing changed.` };
        }
      }
      for (const [id, qty] of Object.entries(lines)) {
        if (qty === 0) delete this.cart.lines[id];
        else this.cart.lines[id] = qty;
      }
      this.cart.version += 1;
      return { ok: true, cartVersion: this.cart.version };
    },

    // Read-only check used before the irreversible placeOrder dialog.
    checkOrder(args) {
      const { name, fulfillment, address, cartVersion } = args || {};
      if (cartVersion !== undefined && cartVersion !== this.cart.version) {
        return { ok: false, reason: "The cart changed since it was last read. Please read the cart again." };
      }
      const lines = Object.entries(this.cart.lines);
      if (lines.length === 0) return { ok: false, reason: "The cart is empty." };
      if (!name || typeof name !== "string" || name.trim().length < 2) {
        return { ok: false, reason: "A name (at least 2 characters) is required for the order." };
      }
      if (fulfillment !== "pickup" && fulfillment !== "delivery") {
        return { ok: false, reason: 'Fulfillment must be "pickup" or "delivery".' };
      }
      if (fulfillment === "delivery" && (!address || address.trim().length < 5)) {
        return { ok: false, reason: "A delivery address (at least 5 characters) is required for delivery." };
      }
      const state = this.getState();
      return { ok: true, items: state.cart.lines, total: state.cart.total, fulfillment, name: name.trim(), address: (address || "").trim() };
    },

    placeOrder(args) {
      const check = this.checkOrder(args);
      if (!check.ok) return check;
      const number = `WKS-${this.nextOrder++}`;
      const order = {
        number,
        items: check.items,
        total: check.total,
        fulfillment: check.fulfillment,
        name: check.name,
        address: check.address,
        status: "received",
        createdAt: new Date().toISOString(),
        note: "Demo order — no food is made, no payment is collected.",
      };
      this.orders.push(order);
      this.cart = { lines: {}, version: this.cart.version + 1 };
      return { ok: true, receiptId: number, order };
    },

    getOrderStatus(number) {
      if (!number || typeof number !== "string") return { ok: false, reason: "An order number is required." };
      const order = this.orders.find((o) => o.number.toUpperCase() === number.trim().toUpperCase());
      if (!order) return { ok: false, reason: `No order with number "${number}" on this page. Orders live only in this page's memory.` };
      return { ok: true, order: { number: order.number, status: order.status, total: order.total, fulfillment: order.fulfillment, items: order.items } };
    },
  },
};

// ---- Rendering (browser only; skipped when imported in Node tests) ----
export function initPage() {
  if (typeof document === "undefined") return;
  if (!document.querySelector("#menu")) return; // bridge frame: no shop UI here
  const $ = (s) => document.querySelector(s);
  $("#shop-meta").textContent = `${SHOP.address} · ${SHOP.hours} · ${SHOP.phone}`;

  const menuEl = $("#menu");
  menuEl.innerHTML = MENU.map((d) => `
    <article class="dish">
      <h3>${d.name}</h3>
      <p>${d.desc}</p>
      <p class="price">${idr(d.price)}</p>
      <p class="tags">${[...d.tags, ...(d.allergens.length ? ["contains: " + d.allergens.join(", ")] : ["no allergens listed"])].join(" · ")}</p>
      <button type="button" data-add="${d.id}">Add to order</button>
    </article>`).join("");
  menuEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-add]");
    if (!btn) return;
    App.page.addToCart(btn.dataset.add, 1);
    renderCart();
  });

  const cartEl = $("#cart");
  function renderCart() {
    const state = App.page.getState();
    if (state.cart.lines.length === 0) {
      cartEl.innerHTML = "<p class=\"hint\">Your cart is empty.</p>";
      return;
    }
    cartEl.innerHTML = state.cart.lines.map((l) => `
      <div class="cart-line">
        <span>${l.name} × ${l.qty}</span>
        <span>${idr(l.lineTotal)}
          <button type="button" data-dec="${l.id}" aria-label="Remove one ${l.name}">−</button>
          <button type="button" data-inc="${l.id}" aria-label="Add one ${l.name}">+</button>
        </span>
      </div>`).join("") + `<p class="total">Total: ${idr(state.cart.total)}</p>`;
  }
  cartEl.addEventListener("click", (e) => {
    const dec = e.target.closest("[data-dec]");
    const inc = e.target.closest("[data-inc]");
    if (dec) App.page.setQuantities({ [dec.dataset.dec]: (App.page.cart.lines[dec.dataset.dec] || 1) - 1 });
    if (inc) App.page.setQuantities({ [inc.dataset.inc]: (App.page.cart.lines[inc.dataset.inc] || 0) + 1 });
    renderCart();
  });
  renderCart();

  $("#fulfillment").addEventListener("change", (e) => {
    $("#address-label").hidden = e.target.value !== "delivery";
  });
  $("#checkout-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const res = App.page.placeOrder({
      name: $("#cust-name").value,
      fulfillment: $("#fulfillment").value,
      address: $("#cust-address").value,
      cartVersion: App.page.cart.version,
    });
    const box = $("#receipt");
    if (!res.ok) {
      box.innerHTML = `<p style="color:var(--bad)">${res.reason}</p>`;
      return;
    }
    box.innerHTML = `<div class="receipt-box"><strong>Demo order ${res.order.number} received.</strong><br>
      ${res.order.items.map((i) => `${i.name} × ${i.qty} — ${idr(i.lineTotal)}`).join("<br>")}<br>
      <strong>Total: ${idr(res.order.total)}</strong> · ${res.order.fulfillment}<br>
      <span class="fine">${res.order.note}</span></div>`;
    renderCart();
  });

  $("#status-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const res = App.page.getOrderStatus($("#status-number").value);
    $("#status-result").innerHTML = res.ok
      ? `<div class="receipt-box">Order <strong>${res.order.number}</strong>: ${res.order.status}. Total ${idr(res.order.total)} (${res.order.fulfillment}).</div>`
      : `<p style="color:var(--bad)">${res.reason}</p>`;
  });
}

if (typeof document !== "undefined" && document.readyState !== "loading") initPage();
else if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", initPage);
