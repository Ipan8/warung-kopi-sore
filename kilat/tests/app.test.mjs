// Kilat courier logic tests — run: node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { App, AREAS } from "../script.js";

test("coverage is five Yogyakarta areas with fees and ETAs", () => {
  assert.deepEqual(AREAS.map((a) => a.name), ["Malioboro", "Prawirotaman", "Kotagede", "Sleman", "Bantul"]);
  for (const a of AREAS) assert.ok(a.fee > 0 && a.eta && a.couriers >= 1, a.name);
});

test("getQuote prices standard and heavy correctly", () => {
  assert.deepEqual(
    (({ ok, area, fee, eta }) => ({ ok, area, fee, eta }))(App.page.getQuote("Prawirotaman", "standard")),
    { ok: true, area: "Prawirotaman", fee: 10000, eta: "20 min" },
  );
  assert.equal(App.page.getQuote("Prawirotaman", "heavy").fee, 15000); // +5000 surcharge
  assert.equal(App.page.getQuote("Jakarta", "standard").ok, false);
  assert.equal(App.page.getQuote("Malioboro", "xpress").ok, false);
});

test("checkAvailability reports couriers", () => {
  const r = App.page.checkAvailability("Sleman");
  assert.equal(r.ok, true);
  assert.equal(r.couriersAvailable, 1);
  assert.equal(App.page.checkAvailability("Jakarta").ok, false);
});

test("bookDelivery refuses without an address and books with a receipt", () => {
  assert.match(App.page.bookDelivery({ area: "Malioboro", address: "x" }).reason, /address/);
  const r = App.page.bookDelivery({ area: "Malioboro", address: "Jl. Malioboro 12", weightClass: "standard" });
  assert.equal(r.ok, true);
  assert.equal(r.receiptId, "OKT-2001");
  assert.equal(r.delivery.fee, 8000);
  assert.equal(r.delivery.status, "courier assigned");
});

test("getDeliveryStatus finds the booking and refuses unknown numbers", () => {
  assert.equal(App.page.getDeliveryStatus("okt-2001").delivery.status, "courier assigned");
  assert.equal(App.page.getDeliveryStatus("OKT-9999").ok, false);
});
