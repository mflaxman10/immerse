# AGENTS.md — immerse-rastermap worktree

## Build & deploy

- **Production build requires node v24.11.0** (`.nvmrc`) — the system/homebrew
  node fails with `ERR_MODULE_NOT_FOUND: webpack.config.common` because
  extensionless TS imports only resolve under the right runtime. Run:
  `PATH="$HOME/.nvm/versions/node/v24.11.0/bin:$PATH" npm run build:prod`
- `npm run build:prod` (NOT `build`). Dev server: `npm start` on :8002,
  proxies to maraathi through the ssh tunnel.
- Deploy pipeline — the LIVE frontend dir is
  `/data/heavyai/heavyai-install-latest/frontend` (verify with the webserver
  process cwd: `ls -la /proc/$(pgrep -f bin/heavy_web_server | head -1)/cwd`).
  `/data/heavyai/frontend/` is a STAGING ARTIFACT that traps the unwary —
  deploying there changes nothing. rsync `dist/*<hash>*` → the live dir,
  rewrite index.html hashes + bump `?v=fsN`, **quarantine prior bundle files
  into stale-bundles/ BEFORE patching** (patch scripts pick `ls bundle.*.js |
  head -1` alphabetically — stale files sorting earlier get patched instead
  of the live one), then patch chain IN THIS ORDER: `apply_maplibre.sh`,
  `apply_error_overlay.sh` (warns/exits if mapbox URIs still live — must
  follow maplibre), `apply_dggs_slider.sh` (requires error_overlay first),
  `apply_ortho_basemap.sh`, `apply_s3_browser.sh`, `firescore_rebrand.sh`
  LAST (then fix its hardcoded `?v=fs8` back up with sed). Patch scripts
  take the frontend dir as argv: `bash apply_X.sh <dir>`.
  `apply_raster_defaults.sh` is SUPERSEDED — truecolor is source-native
  now; do not run it.
- Restart the webserver with `/data/heavyai/run-webserver.sh` (shares the
  heavydb `-d` data dir — wrong data dir silently breaks uploads). Kill
  the old pid first; the script execs in foreground, so nohup it.
- `node --check` on maraathi is node v12 — webpack output uses optional
  chaining and will always "fail" there. Useless as a syntax proxy for
  vendor; bundle.js is transpiled enough to pass.

## Headless validation (playwright)

- Scripts MUST live inside the repo dir when run (bare `playwright` imports
  resolve from the script's path, not cwd) — copy in as `*.tmp.mjs`, delete
  after. Pin the binary: `chromium.launch({ executablePath:
  '~Library/Caches/ms-playwright/chromium_headless_shell-1208/.../chrome-headless-shell' })`
  — the installed playwright npm package is newer than the cached browsers
  and refuses to launch otherwise.
- Login: `admin` / `HyperInteractive` (heavydb default, per firescore-api's
  own config) into `#username-field` / `#password-field`, click
  `button[type="submit"]` (CONNECT), then re-goto the dashboard URL. Wait
  for the selector with `waitForSelector` — the form is a late RMWC render.
  Pre-auth 401 console noise is normal.
- curl probes need `-H "Accept: text/html"` — heavy_web_server answers SPA
  fallback ONLY for html accepts; anything else gets a JSON
  `{"message":"Not Found"}` 404 even when healthy. Do not mistake this for
  a dead server; check `pgrep -af bin/heavy_web_server` and the port
  instead. Beware `pgrep -f heavy_web_server` matching your own ssh
  wrapper — match `bin/heavy_web_server`.

## Rastermap truecolor architecture (the packed-rgb path)

- heavydb renders vega SERVER-SIDE (renderVega → PNG). mesh2d fillColor is a
  scalar-through-scale channel — UNLESS the encoding has no scale AND the
  color column is integer-typed: then values are interpreted directly as
  packed RGBA `(r<<24)|(g<<16)|(b<<8)|a` (`unpackRGBAColor` in
  colorConvertSubroutines.glsl; `ColorRenderProperty::isColorPacked` in
  heavydb QueryRenderer/Marks/RenderProperty.cpp).
- Auto-synthesis (fsRgbFallback port): `synthesizeRgbColorSpec` in
  rastermap.ts — when the color measure is UNBOUND and the datasource
  metadata carries `packed_rgba`, the sagas (createRastermapLayer +
  handleUpdateRastermapSettings) synthesize a color:{type:rgb/rgba,bands}
  spec, so unbound-color charts render truecolor with zero spec editing.
  Column names come from state.dashboard.dataSources[table].columnMetadata
  (array of {column,label,table,...}). Dashboard 1336 chart 2 lives in this
  state deliberately — it is the regression canary for the fallback.
- Emit side: `src/charts/raster-chart/rastermap.ts` — a chart color spec of
  type `"rgb"`/`"rgba"` with a `bands` mapping emits
  `{field: "packed_rgba", scale: null}`. The explicit `scale: null` is load-
  bearing: charting's FieldDefinitionObject force-materializes a default
  scale when the key is absent, and ANY scale sends the values through the
  colormap instead. Never remove the null.
- `packed_rgba` is materialized at table-build time (alpha 255 for data,
  0 for padding bins so empty corners render transparent). Tables without
  the column cannot truecolor — rebuild them.
- Chart validation treats the color measure as optional, but stored specs
  carry a scalar measure binding anyway (legacy of the old patch) — the rgb
  spec type takes priority over it at emission.
- NOT yet ported from the patch: auto-synthesis of the rgb spec when color
  is unbound but the datasource carries r/g/b or band1-4 columns
  (fsRgbFallback), and the new-chart measure auto-fill. Charts need the
  `color.type:"rgb"+bands` spec present to truecolor.

## Maraathi facts

- Dashboards: gitops at `/data/heavyai/firescore-api/dashboard_gitops.py`
  (`API_KEY=$(cat /data/heavyai/api.keys)`); state is base64 in `_raw`.
  Full-dir imports crash partway on a pre-existing validator rejection of a
  deprecated-histogram dashboard — use single-file dirs for surgical edits.
- heavydb: restart via `/data/heavyai/run-heavydb.sh` (ulimit -n 524288
  patched in). heavysql at `/data/heavyai/install-render-20261128-geocat/bin/`.
- heavydb source: `~/heavydb-internal` locally (mesh render internals in
  QueryRenderer/Marks/).
