# Deploy the duel

The coordinator deploys from a clean checkout of the integrated revision. Record `git rev-parse HEAD` and check `git status --short`.
Keep the same revision and bank files for both deployments. A merge alone leaves the current service intact.

## Prepare the banks

Use Node 24 or later. Restore the reviewed `banks` directory from a trusted local build into an empty `site/banks`.
For example, if `BANKS` points to that directory, run `test ! -e site/banks && cp -R "$BANKS" site/banks`.
Keep the source PDFs, built banks and review sheets off GitHub, including releases and workflow artifacts.

To rebuild instead, place only the six NITE public-use PDFs in `../_shared/nite-public/`.
Use the real directory. The builder rejects symlinks and replaces its output. Keep the prior build elsewhere.

```sh
npm install --prefix tools --package-lock=false
node tools/build-banks.mjs   # requires uv, PyMuPDF and Pillow
```

Check the result from the repository root.

```sh
node tools/check-deploy.mjs
node tools/validate-bank-text.mjs
kitshn check
kitshn try --port 8795
# In a second terminal
node tools/check-game.mjs 8795
```

Expect six sets, 776 questions and 826 images. The deploy checks every site path, the reviewed manifest and the image digest.
On a mismatch, restore the reviewed files. Renderer versions can change the image bytes.
For an intentional dataset change, follow [the text review](tools/text-extraction.md) and check all changed images.
After review, use `node tools/check-deploy.mjs --digest` to obtain the new value for `tools/banks.sha256`.
Keep the test order stable for active rooms. The room stores question indices.

## Stage on a separate Worker

Check the target account, zone, available staging hostname and kitshn Room. Use a private Room without inherited public access.
Use an existing dedicated staging card or create one. Replace the placeholders in the commands.

```sh
kitshn op card.create '{"name":"Duel staging","roomId":"<private-room-id>","placeId":"place-edge","capabilities":{"workload":{"driver":"cf-worker"}}}'
PSYCHOMETRIC_CARD="<stage-card-id>" kitshn check
PSYCHOMETRIC_CARD="<stage-card-id>" kitshn deploy
```

Check the returned script name. It must differ from `psychometric`. On the first deploy, give that card its own free hostname.
Save the workload config before the change. Use the exact script from the result and preserve the other workload fields.

```sh
kitshn op card.set_capability '{"cardId":"<stage-card-id>","capability":"workload","config":{"driver":"cf-worker","script":"<stage-script>","hostnames":["<stage-host>"]}}'
```

Wait for kitshn to confirm DNS, the Worker route and Access. Confirm that guests cannot open the private stage.
Sign in and join a room from two tabs. Check all six sets, a quantitative image, a score and a reload.
Check that `/banks/manifest.json` and a known bank image return 404 after sign-in.
If a check fails, stop here. Restore the saved workload config to withdraw the staging address.
Keep test rooms separate. They do not transfer to production.

## Adopt production in place

1. In Cloudflare, record the current Worker version, custom domain, account and `ROOMS` namespace ID.
   Confirm that `psychometric.yarden-zamir.com` points to the script `psychometric` and that `Room` uses SQLite.
   Keep a test room open and save its code. Use the same tab after deployment to retain the seat.
2. Check kitshn for a card that already owns this script. Reuse it if it belongs to the duel.
   If none exists, create one with the exact script name and **no hostnames**.
   Stop on any ownership, account or namespace mismatch.

   ```sh
   kitshn op card.create '{"name":"Psychometric","roomId":"<room-id>","placeId":"place-edge","capabilities":{"workload":{"driver":"cf-worker","script":"psychometric","hostnames":[]}}}'
   ```

3. Verify the card ID, script and local dataset. Check that no workload address or hostname points to the public domain. Deploy to this card only.

   ```sh
   node tools/check-deploy.mjs
   PSYCHOMETRIC_CARD="<production-card-id>" kitshn check
   PSYCHOMETRIC_CARD="<production-card-id>" kitshn deploy
   ```

4. Check that the result names `psychometric`. Confirm the new version and unchanged namespace ID in Cloudflare.
   Reload the original tab and verify the same room, seat and settings. Repeat the stage checks as a guest on the public domain.
   A deployment can interrupt WebSockets. If the outcome is unclear, inspect the active version before any retry.

The recipe omits `hostname` so kitshn keeps each card's current addresses. Leave the existing Cloudflare custom domain attached.
The domain still serves the same script. An empty production hostname list gives kitshn no control over that public address.
The existing custom domain remains public regardless of the card's Wires.

## Optional hostname handoff and recovery

Only move DNS if kitshn must manage the public address. Kitshn uses a proxied AAAA record and a Worker route.
The current custom domain owns its DNS record. The switch can interrupt service, so keep the custom domain if uninterrupted access is required.

1. Record the domain and card configurations. Verify the existing public policy and grant `everyone` only `view` on the production card.
2. Detach only the custom domain from the existing Worker. Keep the Worker and its Durable Object class.
3. On the production card, set the workload hostname list to `["psychometric.yarden-zamir.com"]`.
   Keep the driver `cf-worker`, script `psychometric` and other fields. Confirm the proxied AAAA record, route to the same script and public Access policy.
4. Repeat the guest and rejoin checks. If routing fails, restore the prior card config, wait for kitshn to withdraw its route and DNS,
   then reattach the original custom domain to `psychometric` in Cloudflare. Verify guest access again.

If the code fails, roll the same Worker back to its recorded version in Cloudflare and verify the rooms and banks.
Keep [the original Wrangler configuration](wrangler.jsonc) for recovery with the matching prior sources and banks.
Never tear down the production card, delete the Worker or recreate `Room` to roll back.
