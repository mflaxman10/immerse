# AGENTS.md — immerse-rastermap worktree

## Build & deploy

- **Production build requires node v24.11.0** (`.nvmrc`) — the system/homebrew
  node fails with `ERR_MODULE_NOT_FOUND: webpack.config.common` because
  extensionless TS imports only resolve under the right runtime. Run:
  `PATH="$HOME/.nvm/versions/node/v24.11.0/bin:$PATH" npm run build:prod`
- `npm run build:prod` (NOT `build`). Dev server: `npm start` on :8002,
  proxies to maraathi through the ssh tunnel.
- Deploy pipeline: rsync `dist/*<hash>*` → maraathi `frontend/`, rewrite
  index.html hashes + bump `?v=fsN`, **quarantine prior bundle files into
  stale-bundles/ BEFORE patching** (patch scripts pick `ls bundle.*.js |
  head -1` alphabetically — stale files sorting earlier get patched instead
  of the live one), then patch chain: `apply_maplibre.sh`,
  `apply_s3_browser.sh`, `apply_error_overlay.sh`, `apply_dggs_slider.sh`
  (dggs requires error_overlay applied first), `firescore_rebrand.sh` LAST
  (then fix its hardcoded `?v=fs8` back up). `apply_raster_defaults.sh` is
  SUPERSEDED — truecolor is source-native now; do not run it.
- `node --check` on maraathi is node v12 — webpack output uses optional
  chaining and will always "fail" there. Useless as a syntax proxy for
  vendor; bundle.js is transpiled enough to pass.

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
