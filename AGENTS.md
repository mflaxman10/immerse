# AGENTS.md — immerse-rastermap worktree

## Build & deploy

- **Production build declares node v24.11.0** (`.nvmrc`); use that runtime:
  `PATH="$HOME/.nvm/versions/node/v24.11.0/bin:$PATH" npm run build:prod`.
  The older `ERR_MODULE_NOT_FOUND: webpack.config.common` failure was not an
  extensionless-import problem to fix by rewrites — webpack-cli/rechoir was
  failing to load ts-node for multi-dot `webpack.config.*.ts` files on modern
  Node. `npm run webpack` and `webpack:dev-server` now preload
  `ts-node/register`; do not remove the preload.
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

## TypeScript migration — phase 1 (2026-11-30)

- TypeScript is 5.9.3. Babel still owns runtime transpilation; `tsc` is a
  typecheck-only gate and webpack config transpilation uses ts-node.
- `npm run ts` is a ratcheting baseline gate over `typescript-baseline.txt`:
  pre-existing diagnostics may remain, but any new diagnostic fails. Use
  `npm run ts:raw` for full compiler output and `npm run ts:update-baseline`
  only after deliberately reviewing accepted diagnostics.
- Phase-1 migration mode keeps `strict: true` but temporarily disables
  `noImplicitAny` and `strictNullChecks`; `checkJs`, `noUnusedLocals`, and
  `noUnusedParameters` are also off. These are explicit burn-down phases, not
  the final desired state. Independent cost probes at the ~2.1k-diagnostic
  baseline measured: `noImplicitAny` ~6.0k total diagnostics,
  `strictNullChecks` ~2.9k, and `checkJs` ~3.8k. These are separate
  single-flag probes, not cumulative totals.
- `tsconfig.json` is TS7-forward: wildcard `paths` replaces removed
  `baseUrl`, and `moduleResolution: bundler` replaces removed node10
  resolution. TS 7.0.2 parses the config but still reports substantially
  more diagnostics than 5.9.3, and the stable typescript-eslint toolchain
  does not support TS7 yet. Do not jump directly to TS7; finish the 5.x
  lint/type dependency and strictness phases first.
- eslint is 8.57.1 and typescript-eslint is 8.73.0, a TS 5.9-supported
  combination. Newly enabled type-style rules that did not exist in the old
  toolchain are deliberately off during migration; newly surfaced core lint
  findings are lint debt, not evidence of a TypeScript regression.
- Remaining phases in order: align runtime typing packages (notably React
  18, Jest, Node, deck.gl); burn down the baseline by directory; then
  re-enable `noImplicitAny`, `strictNullChecks`, unused checks, and
  eventually `checkJs`. Only reconsider TS7 after those phases are green.

## Headless validation (playwright)

- Scripts MUST live inside the repo dir when run (bare `playwright` imports
  resolve from the script's path, not cwd) — copy in as `*.tmp.mjs`, delete
  after. Pin the binary: `chromium.launch({ executablePath:
  '~/Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome
  for Testing.app/Contents/MacOS/Google Chrome for Testing' })` — the
  chromium_headless_shell-1208 dir is marker-files-only (no real binary) and
  the installed playwright npm package is newer than the cached browsers and
  refuses to launch otherwise.
- NO LOGIN FORM exists in the current build — the app navigates straight to
  /heavyai/dashboards (a 401 on /session/validate is normal noise, not an
  auth wall). Do NOT wait for `#username-field` — it never renders and the
  wait will time out every time. Just goto the dashboard URL directly.
  Validation targets: dashboard 675 binds glendale_bld_h3_dyn directly — THE
  DGGS dyn proof target; 545/639/883 are choro stacks on physical `_geo`
  tables; 1336 is the truecolor raster dashboard (NOT DGGS). Server-side
  proof grep: `xmax >= .* xmin <=` in the WHERE clause of queries against
  `*_dyn` tables in heavydb.INFO — qualified-filter hazard applies (grep the
  unqualified column names).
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

## Dynamic DGGS architecture (validated end-to-end 2026-11-29)

- heavydb executes `S2/H3/A5_LonLatToCell(lon,lat,res)` inside GPU kernels
  (bit-exact vs references); dynamic index+groupby on 10M rows ~18-37ms warm.
  Polygon constructors (`*_CellToBoundary_POLYGON`) run post-aggregation on
  CPU — never inside the groupby (planner merges them in and crashes/perf
  collapses; always double-nest: inner groupby subquery, ctor one level up).
- UNION ALL forbids geo columns, but the ctor sits OUTSIDE the union: the
  multi-resolution dynamic view exactly mimics the materialized schema —
  `glendale_bld_<sys>_dyn(res, cell_id, n_bld, mean/max, n_extreme, geom)`.
  Calcite does NOT push res=N filters into union branches (all resolutions
  compute) — fine at city scale, wrong architecture for 10M+-row tables.
- Frontend bbox for dyn views — SUPERSEDED 2026-11-30 by the Layer-1 flip
  (commit 7173f6d): `ST_XMax(geom)` can't bind post-expansion ("Could not bind
  ST_XMax_Bounds(GEOMETRY(POLYGON...))" — bounds funcs need physical geo
  columns), so v3 `_dyn` views carry xmin/xmax/ymin/ymax as plain DOUBLE
  columns computed by constructor-fused backend UDFs
  (H3/S2/A5_CellX{Min,Max}, CellY{Min,Max} — heavydb-internal branch
  dggs-bounds-layer0, validated 12/12). geoTable ending `_dyn` now emits
  `xmax >= sw.lng AND xmin <= ne.lng AND ymax >= sw.lat AND ymin <= ne.lat`
  in all three emission sites (poly-mixin render path, raster-chart preflight
  count, raster-sql.ts data export) instead of skipping bbox. Validated
  end-to-end in production: dashboard 675 renders glendale_bld_h3_dyn with
  the viewport filter server-side — "310 of 69,987" rows. Physical tables
  unchanged (still ST_XMax(geom)). Regression tests:
  dggs-bbox-emission.unit.test.js.
- Views MUST project `cell_id AS rowid` — views expose no rowid otherwise and
  choropleth render SQL breaks ("Column 'rowid' not found"). DDL v3 (deployed
  to prod 2026-11-30, supersedes v2): bounds columns appended AFTER geom in
  the outer projection so existing consumers are unaffected. Production
  heavydb must run the cc448b9a7-or-later binary or the UDFs don't exist.
- Charting `_dyn` patches (bbox flip onto plain-DOUBLE bounds cols,
  empty-bboxFilter AND guard, layerFilter drop) live in
  node_modules/@heavyai/charting/src AND patches/@heavyai+charting+
  3.0.0.patch — after editing charting src, regenerate with `npx patch-package
  @heavyai/charting` or the patch is lost on reinstall. Empty filter fragments
  are poison: fragments join positionally with AND in several places — skipped
  filters must emit no-op `77=77`, compounds drop empty fragments before join.
- View DDL generators + deploy scripts live in `/data/heavyai/dggs-test/`
  (create_views_prod.sql, deploy_prod.sh, redeploy_frontend.sh).

## DGGS slider/bin-shape mechanics (bundle patch)

- `apply_dggs_slider.sh` `_SYS` maps system→{table,levels,stats,default res}.
  Slider is INDEX-based over levels (contiguous-from-0 arrays make index==res).
- Slider mounts per-chart ONLY when the chart carries a `dggs` flag in SAVED
  dashboard state — chart-editor Apply is not enough, must Save dashboard.
  It mounts inside the tile's `.drawer.layer-drawer` (collapsed by default —
  `vis:false` headless is expected), refreshed by a 1200ms interval `_tick`.
- Bin Shape dropdown is a `.custom-selector` (NOT mdc) — click
  `.custom-selector-display` in the Bin Shape `.chart-editor-section`; options
  are bare text divs (Square/Hexagon/H3/S2/A5) dispatched as FS_DGGS_BIND.
- System switching MUST rebuild the slider (rng.max fixed at mount) — fixed
  via fingerprint rebuild in `_tick`; if editing the patch keep that logic.
- window.__FS={d,g} is stashed by the error-overlay middleware — no overlay,
  no slider. Validate `window.__FS` exists before debugging anything else.

## Patch-chain hazards (learned the hard way 2026-11-29)

- Re-running `apply_dggs_slider.sh` RESTORES orig-dggs/bundle.js.orig first —
  if that backup is stale (pre-dates a redeploy), the restore WIPES later
  patches (error overlay, maplibre) → black-screen app. Before any re-apply,
  quarantine ALL orig-*/ backups so they re-save from correct chain states.
  `redeploy_frontend.sh` in /data/heavyai/dggs-test/ automates the sequence.
- heavy_web_server caches index.html in memory — sed-ing index.html is not
  enough, restart the webserver and verify `curl -H "Accept: text/html"`
  shows the new `?v=fsN` token. Diagnostic: if the browser 404s bundle files
  whose hash differs from what ls shows on disk (e.g. browser requests
  8d974e878... but disk has 08d72265...), the served index is the stale
  in-memory copy even when disk is correct — restart is the only fix.
  Compare the curl-fetched bundle hash against disk before suspecting
  anything else.
- Production heavydb must be a vulkan-linked render build — verify with
  `ldd bin/heavydb | grep vulkan`. A cpu-only build (even named *render*)*
  starts fine but every map chart fails with "Backend rendering is disabled".

## Build-host hazard

- The smoke build host (3.93.54.114) thrashes to ssh-unresponsive when clang
  compiles huge constexpr-heavy headers (A5BoundaryDevice.hpp, 94KB tables)
  in parallel with a full build. Serialize such builds or watch memory; if
  the host wedges, it needs an EC2 reboot — no ssh recovery.

## DGGS system switching — validated end-to-end 2026-11-29 (evening)

Automated playwright validation (probe scripts below) proved slider + system
switching after three patch fixes. The bundle patch is the live mechanism;
all edits must go into /data/heavyai/firescore-api/apply_dggs_slider.sh and
the chain re-applied (dggs_slider → ortho_basemap → s3_browser → rebrand,
then webserver restart — verify ?v= token).

- FS_DGGS_BIND must dispatch SET_DGGS_RESOLUTION after UPDATE_CHART: the
  source-native takeEvery(SET_DGGS_RESOLUTION, handleDggsStructuralReset)
  saga in raster-chart-sagas.tsx destroys + recreates the dc chart — a plain
  doRedrawAll leaves the layer rendering the OLD table with NO res filter.
- The recreation crashes "Cannot read properties of null (reading
  'dimension')" unless the target table's crossfilter exists. Crossfilters
  are per-table, created at dashboard init only for saved+active sources.
  Fix inside the patch: dispatch a THUNK — thunk.withExtraArgument(services)
  gives (d, g, svc) where svc.get("crossfilter"|"CrossFilter"|"DbCon"|"dc")
  — create CF.crossfilter(con,[tbl],tbl) + cfM.setCrossfilter(tbl,cf) before
  rebinding. window.__FS.d routes thunks correctly (verified live).
- The SET_DGGS_RESOLUTION reducer reads dggs through getLayerDggs which
  NORMALIZES to the v1 shape {version,system,mode,resolution} and strips
  patch fields (table/levels/stats/cur) — breaking the slider post-switch.
  Fix: immediately re-dispatch UPDATE_CHART with the full patch dggs shape;
  the reset saga reads state async so it sees the restored shape.
- Saved-dashboard dataSources keys do NOT hydrate into runtime state
  (initialState is {}; entries appear only via setColumnMetadata at init) —
  stub-key edits are harmless but don't create crossfilters by themselves.
- Validated SQL shapes server-side: post-switch render
  `FROM glendale_bld_s2_dyn WHERE (77=77 AND res = 15)…`, post-switch slider
  drag `… res = 12 …`, round-trip h3↔s2↔a5 zero page errors.
- Residual: rapid-fire binds (<~10s apart) can race the async structural
  reset — user-paced switching is fine. Bin Shape dropdown clicks dispatch
  the same FS_DGGS_BIND, so the validated path IS the UI path.
- Post-switch unfiltered-render race (fixed fs24): the recreated chart's
  first render fires before the omnifilter syncs into the NEW crossfilter
  dimension — no filter CHANGE occurs during recreation so the sync never
  runs — and the heavy all-resolutions query can finish last, clobbering
  the correct render. Fix in FS_DGGS_BIND: 2.5s post-bind, re-dispatch the
  current res through window.__fsGridLevel (marked _refilter) — forces the
  sync + a final filtered render. Verified: last render after switch is
  `WHERE (77=77 AND res = 15) AND (res = 15)`.
- Bin Shape dropdown options are conditional on r.dggs (fs23): DGGS charts
  only see H3/S2/A5 — Square/Hexagon invoke the geoheat reconfiguration
  path and break a DGGS choropleth. SPLICE ORDERING HAZARD: the options
  splice rewrote the literal the trampoline splice anchored on — anchor
  order/text must account for earlier splices in the same JSX props.
- Validation grep hazard: res filters emit in QUALIFIED form
  `"table"."res" = N` in log escapes — plain `res = N` grep misses them.
  Extract full SQL instead of pattern-guessing.
- Rescale validated all systems server-side: s2 res=20, a5 res=10, h3
  res=6/7 all render with correct qualified filters, zero page errors.

## DGGS rollovers — root cause + exact fix (2026-11-29 late session)

Hit-test architecture (fully mapped): entirely server-side thrift.
`getResultRowForPixelAsync(chartId, pixel, popupColumns, radius)` — NO SQL
crosses the wire client-side; server looks up rowid by pixel from the
render-time hit-test cache, then resolves popup columns. Playwright SQL
filters are blind to these calls (they carry only column names) — do not
conclude "hit-testing not engaging" from empty SQL capture; capture
responses containing `row_set` instead.

Root cause chain established empirically:

1. `hoverSelectedColumns` must be measure-shaped OBJECTS
   `{value,table,type,is_array:false,is_dict:false,name_is_ambiguous:false,
   label,name,inactive:false,isRequired:false,isError:false,precision:0,
   is_join:false,custom:false,axisLabel:null,loading:false}` — bare strings
   throw `Cannot read properties of undefined (reading 'replace')` and
   hit-testing silently never engages. Reference shape: dashboard 882's
   saved state. Fixed in 675's saved config via gitops (`state._raw` is
   base64 under state, NOT top-level `_raw`).
2. With correct objects, hit-test fires and popup DOM renders — but values
   read `Column Not Found` because server returns
   `HEAVYAI_ERROR_COLUMN_NOT_FOUND_IN_HIT_TEST_CACHE` for every popup
   column. The hit-test cache only holds columns PROJECTED IN THE RENDER
   SQL (geom + color) — the physical-table rowid fallback that normally
   fetches popup columns can't fire because `_dyn` is a VIEW, not a
   physical table (hit-testing requires physical tables).
3. RULE (implemented in the charting patch and validated live in fs26):
   non-join `_dyn` poly layers must project every simple physical popup
   column in the render SQL itself (`SELECT geom, mean_flame_ft AS color,
   res, n_bld, max_flame_ft, n_extreme FROM ...`) so those values land in
   the hit-test cache. `raster-layer-poly-mixin` draws the list from
   `layer.popupColumns()`, qualifies it with the `_dyn` geoTable, dedupes
   it, and skips semantic render aliases (`geom`, `color`, `color_attr`,
   `rowid`, x/y/size encodings) plus non-column expressions/labels. Physical
   tables deliberately do NOT gain these extra projections. Regression
   coverage: `src/charts/raster-chart/dggs-bbox-emission.unit.test.js`
   (production-shaped raw color field, popup projection, dedupe/skip rules,
   physical-table opt-out). Groupby-rowid path already exists for
   hit-testing. Rowid-repeat-across-resolutions is a non-issue at hit-test
   time (render is res-filtered). fs26 live validation confirmed correct
   current-resolution values at H3 res 5 and res 11, plus post-switch S2
   res 15 and A5 res 14, with zero Column Not Found popups/errors.
4. heavydb ST_XMin_Bounds errors on computed geo are a SEPARATE issue:
   geo scalar functions only operate on physical column arrays, never
   expressions. Correctness fix committed on smoke host tree (5cb5b843cc,
   bounds specialisation only when expansion yields a physical DOUBLE[]
   bounds array) — UPDATE 2026-11-30: extensive red/green testing against
   a patched binary proved the fix NEUTRAL but INEFFECTIVE. The coords
   fallback path cannot bind computed expressions either (geo scalar
   funcs need physical column encoding parts, never bare GEOMETRY
   values) — error family changes, capability does not. The `_dyn`
   bbox-skip convention remains the load-bearing mechanism. Harness:
   heavydb-internal Tests/geo/dggs_bounds_matrix.py.
   Smoke host access: aws default profile us-east-1, instance heavydb-smoke
   i-0e6b811f6dd4a5b0e (3.93.54.114), ssh ubuntu@ with firescore_keypair.pem.
   Build: ~/build-dggs-runtime-fix.sh pattern (docker deps image,
   incremental ~4min for single-file changes). DGGS commits live ONLY in
   that host tree — push them somewhere durable.
5. RULE: `apply_dggs_slider.sh` must emit measure-shaped hover objects for
   the TARGET system table on every system switch. Build `_HSC` from the
   hover column list with `table:_TBL` and use it both in
   `_LYR.hoverSelectedColumns` and the top-level `UPDATE_CHART` payload;
   bare strings are the silent hit-test killer in (1). Remote script fixed
   for the fs26 chain (backup `apply_dggs_slider.sh.bak-fs26-pre`) and
   synced back to Utilities.Geospatial.App; post-switch hover validated live.
