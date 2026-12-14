import { cfApp, defineApp } from "kitshn";

// The card owns its Worker and hostnames. Production reuses the script that owns the Room namespace.
export default defineApp(
  cfApp({
    card: process.env.PSYCHOMETRIC_CARD,
    main: "worker/index.js",
    compatibilityDate: "2026-10-01",
    build: "node tools/check-deploy.mjs",
    assets: { folder: "site", runWorkerFirst: ["/api/*", "/banks/*"] },
    durableObjects: { ROOMS: "Room" },
  }),
);
