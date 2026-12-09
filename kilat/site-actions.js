// site-actions.js — Ojek Kilat action registry.
import { App } from "./script.js";

export const ACTIONS = [
  {
    name: "get_delivery_quote",
    effect: "read",
    description: "Get a delivery fee quote for an area and weight class. Use this before quoting any price.",
    parameters: {
      type: "object",
      properties: {
        area: { type: "string", description: "Delivery area: Malioboro, Prawirotaman, Kotagede, Sleman, or Bantul." },
        weightClass: { type: "string", enum: ["standard", "heavy"], description: '"standard" (up to 2 kg) or "heavy" (over 2 kg, +Rp5.000).' },
      },
      required: ["area"],
    },
    handler: async ({ area, weightClass }) => App.page.getQuote(area, weightClass ?? "standard"),
  },
  {
    name: "check_courier_availability",
    effect: "read",
    description: "Check whether a courier is available in an area right now.",
    parameters: {
      type: "object",
      properties: {
        area: { type: "string", description: "Delivery area." },
      },
      required: ["area"],
    },
    handler: async ({ area }) => App.page.checkAvailability(area),
  },
  {
    name: "book_delivery",
    effect: "irreversible",
    description: "Book a courier delivery. IRREVERSIBLE: the booking cannot be cancelled afterwards (status lookup only). The runtime shows the visitor a review dialog first. Demo only: no courier is dispatched and no payment is collected.",
    parameters: {
      type: "object",
      properties: {
        area: { type: "string", description: "Delivery area." },
        address: { type: "string", description: "Delivery address (at least 5 characters)." },
        weightClass: { type: "string", enum: ["standard", "heavy"], description: '"standard" or "heavy".' },
      },
      required: ["area", "address"],
    },
    check: (args) => App.page.checkBooking(args),
    handler: async (args) => App.page.bookDelivery(args),
  },
  {
    name: "get_delivery_status",
    effect: "read",
    description: "Look up a delivery by its number (e.g. OKT-2001). Bookings live only in this page's memory.",
    parameters: {
      type: "object",
      properties: {
        number: { type: "string", description: "Delivery number." },
      },
      required: ["number"],
    },
    handler: async ({ number }) => App.page.getDeliveryStatus(number),
  },
  {
    name: "get_service_state",
    effect: "read",
    description: "Read the courier's coverage areas, fees, ETAs, courier availability, hours, and what this site cannot do.",
    parameters: { type: "object", properties: {}, required: [] },
    handler: async () => App.page.getState(),
  },
];
