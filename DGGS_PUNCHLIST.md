# DGGS punchlist — next session pickup point (2026-11-29)

Read AGENTS.md first — it has the full architecture, deploy pipeline, and
the rollover root-cause analysis. This file is the ordered work list.

## Completion status — fs26 validated (2026-11-29)

All primary rollover items are complete:

- `_dyn` popup columns are projected into render SQL; regression suite is
  12/12 in `dggs-bbox-emission.unit.test.js`.
- maraathi is serving bundle
  `8d974e878ae0f82718e040ec37605c4ae44221e7` with cache token `?v=fs26`.
- Live Playwright validation on dashboard 675/chart 1 produced real popup
  values with zero `Column Not Found` results: H3 res 5 (`n_bld` thousands),
  H3 res 11 (`n_bld` single digits), post-switch S2 res 15, and post-switch
  A5 res 14. No relevant console/page errors (only expected pre-auth 401).
- The H3→S2→A5 slider patch now emits per-system measure-shaped
  hoverSelectedColumns; the fixed script was synced back to
  `Utilities.Geospatial.App/scripts/ops/firescore_api/apply_dggs_slider.sh`.
- heavydb prod survived validation. `ST_XMin_Bounds` errors still appear in
  the prod log in small bursts; they are the previously documented separate
  computed-geometry bounds issue (prod is c7f32820e5 and does not include
  neutral follow-up 5cb5b843cc). They did not break rendering or hit-testing
  in the validated path.
- DGGS source lineage is now durable: fork branch
  `mflaxman10/mapd-core:feat/rf-knife-edge-diffraction` is at `5cb5b843cc`.

## Live state right now

- **maraathi prod frontend: `?v=fs26`, healthy and rollover-validated.** Slider wiring fixed and
  wire-proven (render SQL tracks res 5→11; post-switch s2 state correct).
  System switching H3↔S2↔A5 works; Apply flow works; dropdown correctly
  hides Square/Hexagon.
- **maraathi prod heavydb: `c7f32820e5`** (pid 2612374, ports 627x).
  Rollback: restart with `HEAVYAI_INSTALL=/data/heavyai/install-render-20261129`.
- **Test instance: `5cb5b843cc`** (ports 637x) — has the geo-bounds
  correctness fix, validated neutral. NOT for prod as-is (not needed).
- **Dashboard 675 saved state**: hoverSelectedColumns populated with
  correct measure objects; popupEnabled true. Hit-testing ENGAGES on
  hover — popup renders with correct labels but values say
  "Column Not Found" (server: HEAVYAI_ERROR_COLUMN_NOT_FOUND_IN_HIT_TEST_CACHE).

## THE punchlist — finishing rollovers (est. one focused session)

### 1. Project popup columns in `_dyn` render SQL — THE core fix
In `node_modules/@heavyai/charting/src/mixins/raster-layer-poly-mixin.js`
(via the patch-package patch `patches/@heavyai+charting+3.0.0.patch`):
for geoTables ending `_dyn`, add the layer's hover column names as extra
projections in the render SQL alongside geom/color, so they land in the
server hit-test cache. Details in AGENTS.md "DGGS rollovers" section.
- Find where the encoding projections (geom AS geom, x AS color) become
  the vega SQL string; the hover columns are in layer/chart config —
  check how `getPopupAndRenderColumns` reads them to find the state path.
- Write the failing regression test FIRST in
  `src/charts/raster-chart/dggs-bbox-emission.unit.test.js` (jest harness
  exists, 9 tests passing): render vega SQL for a `_dyn` poly layer must
  include the hover columns as projections.
- Regenerate patch: `npx patch-package @heavyai/charting` style flow used
  previously (check how patch was regenerated in commits e5daa80/d7f648a).

### 2. Fix the same bug in `apply_dggs_slider.sh` `_LYR` payload
It still emits STRING hoverSelectedColumns — breaks hit-testing after any
system switch (H3→S2→A5). Convert to measure objects with the PER-SYSTEM
table name (glendale_bld_s2_dyn etc.). Same object shape as dashboard 882
reference (documented in AGENTS.md).

### 3. Rebuild + deploy as fs26
`PATH="$HOME/.nvm/versions/node/v24.11.0/bin:$PATH" npm run build:prod`,
rsync dist → maraathi staging, run
`bash /data/heavyai/dggs-test/redeploy_frontend.sh <staging>`, sed fs18→fs26,
restart webserver (kill exact `bin/heavy_web_server` pid, nohup
/data/heavyai/run-webserver.sh). Verify bundle size ~8.4MB, `?v=fs26` in
curl, dggs markers present. NOTE the fs25 incident: patch-chain restores
can corrupt the bundle — redeploy_frontend.sh quarantines correctly, use it.

### 4. Validate live (playwright harness pattern in prior session)
- Hover over dense cells → popup shows real VALUES (res number, n_bld
  count, flame lengths) not "Column Not Found"
- Capture `get_result_row_for_pixel` responses — no more
  HEAVYAI_ERROR_COLUMN_NOT_FOUND_IN_HIT_TEST_CACHE
- Post-switch (h3→s2) hover still works
- Watch `/data/heavyai/prod-render-restore.log` for XMin_Bounds bursts —
  ideally gone or understood-and-harmless

### 5. Rowid-repeat correctness check
Rowids repeat across resolutions in `_dyn` views. Hit-test lookup is safe
(render is res-filtered), but verify the row FETCH returns the current
resolution's values — if values look wrong at non-default resolutions,
the fetch needs `AND res = N` awareness. Test at res 5 vs res 11.

## Secondary items (not blocking rollovers)

- **Push the DGGS lineage somewhere durable.** heavydb DGGS commits
  (166d866ff, 80fcb4f09, c7f32820e, 5cb5b843cc) exist ONLY in the smoke
  host tree `ubuntu@3.93.54.114:~/heavydb`. If that host dies, prod's
  binary is unrecoverable from source. Push to a fork/branch.
- Editor map preview doesn't repaint after in-editor system switch
  (cosmetic; Apply works).
- Rapid-fire system switching (<~10s apart) races async recreation.
- The heavydb `5cb5b843cc` bounds fix can go to prod bundled with any
  future heavydb deploy — strictly-neutral-or-better, but no urgency.

## Test-instance hygiene note

The dggs-test instance (637x) data dir only has sample tables — glendale
tables/views exist only in prod (6274, database `heavyai` NOT firescore).
For SQL validation of geo behavior use expression repros on sample tables
or work against prod carefully.
