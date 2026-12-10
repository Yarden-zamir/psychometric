import { cfApp, defineApp } from "kitshn";

// The duel: a Worker with one Durable Object per room (worker/index.js) and the page in `site/`. A room runs the game
// (timers, who answered first, answers hidden until the reveal), so it needs a Worker, not a static site.
// `build` puts the NITE sets into site/banks/ (tools/kitshn-build.sh). The Worker reads them through the ASSETS
// binding and answers 404 to a browser, so `/banks/*` goes to the Worker first.
export default defineApp(
  cfApp({
    main: "worker/index.js",
    compatibilityDate: "2026-10-01",
    build: "sh tools/kitshn-build.sh",
    assets: { folder: "site", runWorkerFirst: ["/api/*", "/banks/*"] },
    durableObjects: { ROOMS: "Room" },
    hostname: "psychometric",
    suggest: { wires: [{ who: "everyone", level: "view" }] },
  }),
);
