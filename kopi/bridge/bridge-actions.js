// bridge-actions.js — Warung Kopi Sore.
// Which actions this site shares with other agent sites (linking extension).
// Reads run in the bridge frame and return only public page data.
// Writes NEVER run here: the caller must open this site's own window, where
// the visitor confirms the action on the site itself.
export const SHARED = {
  reads: ["get_shop_state", "get_order_status"],
  writesViaWindow: ["place_demo_order"],
};
