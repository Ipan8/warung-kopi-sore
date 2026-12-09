// site-actions.js — Warung Kopi Sore action registry.
// Each action wraps one App.page method (the same method the page's own buttons
// call). Effect: read (no change), write (changes page state, undoable via the
// page), irreversible (cannot be undone — the runtime shows a confirmation
// dialog before running it). Handlers never throw for bad input: they return
// {ok:false, reason}; a throw is reported to the agent as "unknown outcome".
import { App } from "./script.js";

export const ACTIONS = [
  {
    name: "get_shop_state",
    effect: "read",
    description: "Read the shop's menu (names, prices in IDR, descriptions, tags, allergens), opening hours, address, the visitor's cart, and how many orders this page has placed. Use this before answering any question about the shop.",
    parameters: { type: "object", properties: {}, required: [] },
    handler: async () => App.page.getState(),
  },
  {
    name: "add_to_cart",
    effect: "write",
    description: "Add a menu item to the visitor's cart. The visitor can remove it on the page.",
    parameters: {
      type: "object",
      properties: {
        id: { type: "string", description: "Menu item id from get_shop_state, e.g. 'es-kopi-susu'." },
        qty: { type: "integer", description: "Quantity, 1 to 20. Default 1." },
      },
      required: ["id"],
    },
    handler: async ({ id, qty }) => App.page.addToCart(id, qty ?? 1),
  },
  {
    name: "set_cart_quantities",
    effect: "write",
    description: "Set quantities for cart lines. Quantity 0 removes the line. The visitor can change the cart on the page.",
    parameters: {
      type: "object",
      properties: {
        lines: { type: "object", description: "Object mapping menu item id to quantity (0-20), e.g. {\"es-kopi-susu\": 2}." },
      },
      required: ["lines"],
    },
    handler: async ({ lines }) => App.page.setQuantities(lines),
  },
  {
    name: "place_demo_order",
    effect: "irreversible",
    description: "Place the visitor's demo order. IRREVERSIBLE: the order cannot be changed or cancelled afterwards (status lookup only). The runtime shows the visitor a review dialog first. Demo only: no food is made and no payment is collected.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Visitor's name (at least 2 characters)." },
        fulfillment: { type: "string", enum: ["pickup", "delivery"], description: '"pickup" at the warung, or "delivery" by Ojek Kilat.' },
        address: { type: "string", description: "Delivery address, required when fulfillment is delivery." },
        cartVersion: { type: "integer", description: "Cart version last read from get_shop_state. Refuses if the cart changed since." },
      },
      required: ["name", "fulfillment"],
    },
    check: (args) => App.page.checkOrder(args),
    handler: async (args) => App.page.placeOrder(args),
  },
  {
    name: "get_order_status",
    effect: "read",
    description: "Look up a demo order by its number (e.g. WKS-1001). Orders live only in this page's memory.",
    parameters: {
      type: "object",
      properties: {
        number: { type: "string", description: "Order number." },
      },
      required: ["number"],
    },
    handler: async ({ number }) => App.page.getOrderStatus(number),
  },
];
