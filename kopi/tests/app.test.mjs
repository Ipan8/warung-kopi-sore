// Kopi shop logic tests — run: node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { App, MENU } from "../script.js";

test("menu has 10 drinks with IDR prices and allergen data", () => {
  assert.equal(MENU.length, 10);
  for (const d of MENU) {
    assert.ok(d.id && d.name && Number.isInteger(d.price) && d.price > 0, d.id);
    assert.ok(Array.isArray(d.allergens), d.id);
  }
  const oat = MENU.find((d) => d.id === "es-kopi-oat");
  assert.deepEqual(oat.allergens, []);
  assert.ok(oat.tags.includes("dairy-free"));
});

test("getState returns menu, empty cart, and the cannot-do list", () => {
  const s = App.page.getState();
  assert.equal(s.menu.length, 10);
  assert.equal(s.cart.total, 0);
  assert.ok(s.cannotDo.includes("take payment"));
});

test("addToCart validates id and quantity", () => {
  assert.equal(App.page.addToCart("no-such-drink", 1).ok, false);
  assert.equal(App.page.addToCart("kopi-tubruk", 0).ok, false);
  assert.equal(App.page.addToCart("kopi-tubruk", 21).ok, false);
  const r = App.page.addToCart("kopi-tubruk", 2);
  assert.equal(r.ok, true);
  assert.equal(App.page.getState().cart.total, 24000);
});

test("setQuantities refuses bad input atomically", () => {
  const before = App.page.getState().cart.total;
  assert.equal(App.page.setQuantities({ "kopi-tubruk": 1, "nope": 1 }).ok, false);
  assert.equal(App.page.getState().cart.total, before); // nothing changed
  assert.equal(App.page.setQuantities({ "kopi-tubruk": 1 }).ok, true);
  assert.equal(App.page.getState().cart.total, 12000);
});

test("placeOrder refuses empty cart, missing name, delivery without address", () => {
  App.page.setQuantities({ "kopi-tubruk": 0 });
  assert.match(App.page.placeOrder({ name: "Dewi", fulfillment: "pickup" }).reason, /empty/);
  App.page.addToCart("es-kopi-susu", 1);
  assert.match(App.page.placeOrder({ name: "D", fulfillment: "pickup" }).reason, /name/);
  assert.match(App.page.placeOrder({ name: "Dewi", fulfillment: "delivery" }).reason, /address/);
  assert.match(App.page.placeOrder({ name: "Dewi", fulfillment: "delivery", address: "Jl. Prawirotaman 12", cartVersion: 999 }).reason, /cart changed/);
});

test("placeOrder creates a numbered receipt and clears the cart", () => {
  const version = App.page.cart.version;
  const r = App.page.placeOrder({ name: "Dewi", fulfillment: "delivery", address: "Jl. Prawirotaman 12, Prawirotaman", cartVersion: version });
  assert.equal(r.ok, true);
  assert.equal(r.receiptId, "WKS-1001");
  assert.equal(r.order.total, 18000);
  assert.equal(App.page.getState().cart.total, 0);
});

test("getOrderStatus finds the order and refuses unknown numbers", () => {
  const found = App.page.getOrderStatus("wks-1001");
  assert.equal(found.ok, true);
  assert.equal(found.order.status, "received");
  assert.equal(App.page.getOrderStatus("WKS-9999").ok, false);
});
