"use client";

import { useEffect } from "react";

// Registers the service worker that caches the app for offline use on the
// live site. On localhost and in dev it removes any old registration instead.
export default function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }
    // Not on localhost: `npm run offline` already works without internet there, and a
    // cached copy would hide fresh changes when testing with `npm run dev`.
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    if (process.env.NODE_ENV !== "production" || local) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => registrations.forEach((r) => r.unregister()))
        .catch(() => {});
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return null;
}
