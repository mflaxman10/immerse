# DGGS bin-shape regression — handoff brief (2026-11-29)

## The report
Geoheatmap "Bin Shapes" discrete global grid options: options APPEAR in the
dropdown but SELECTING DOES NOTHING (user-confirmed). Reported on dashboard
1336 — note its visible charts are rastermaps, so confirm which chart is the
geoheatmap when reproducing.

## Established facts
- `apply_dggs_slider.sh` is almost certainly NOT the relevant feature — it
  only mounts a resolution slider on charts carrying a `dggs` flag in
  dashboard_state. The Bin Shape dropdown is a separate control.
- DGGS markers present in live bundle (23 refs) — nothing missing at patch level.
- Live bundle: `bundle.10ac729a4da9d5ecf80c61b59482a98d55b2c9e6.js` at fs13 in
  `/data/heavyai/heavyai-install-latest/frontend` (NOT `/data/heavyai/frontend`).
- Branch `modernize/recompose-excision` @ `0ef1545`, all pushed. 21/21 unit
  tests pass. AGENTS.md has full deploy/validation playbook (read it first).

## Prime suspect
RMWC hoist-patch interaction: React-18 migration hoisted menu popups to
document.body and rewired click dispatch. If DGGS bin-shape options render
through an RMWC Select/menu with patch-era click wiring, selection silently
no-ops — exact symptom match. The bin-shape selector was NEVER click-tested
(only chart ⋯ menus and color swatches were).

## Repro plan
1. Headless playwright (see AGENTS.md validation section: binary pin,
   repo-local script, admin/HyperInteractive login). Open the geoheat chart
   editor on 1336, click a DGGS bin shape, capture console errors.
2. Compare with NON-DGGS bin shapes (square/hex): if those select fine, the
   breakage is DGGS-specific wiring; if those also fail, it's the generic
   menu path (RMWC hoist coverage gap).
3. `window.__FS` = {d:dispatch, g:getState} is stashed by the dggs patch —
   usable in console/page.evaluate to watch whether any redux action fires
   on selection.
4. Then trace the bin-shape selector source: grep geoheat actions/components
   for bin shape handling, check whether DGGS options are source-native or
   patch-injected (`apply_*.sh` on maraathi, e.g. error_overlay/dggs chain),
   and fix IN SOURCE if it's a modernization regression.

## Context from this session (don't redo)
- S2 regrid + truecolor + auto-synthesis all COMPLETE, deployed, validated.
- Dashboard 1336 chart 2 deliberately unbound-color = regression canary.

## UPDATE — actual repro target (user report, same day)
The error is on **dashboard 675, chart 1, edit view**:
http://localhost:6273/heavyai/dashboard/675/chart/1/edit?tab=t0
User sees a visible error in the UI but NOTHING in the JS console —
silent-failure signature consistent with swallowed promise rejections or
redux-land errors that never reach console (check the error-overlay
catalog: apply_error_overlay injects a UI surfacing mechanism, so a
visible error + silent console suggests the error IS being captured by
the catalog middleware — read its overlay content for the real message).
Dashboard 675 (not 1336) is where the geoheatmap/DGGS chart lives.

## RESOLUTION — 2026-11-29
The RMWC/menu hypothesis was disproved. The DGGS Bin Shape control is a
`CustomSelector`/local-popover control, and its patch-injected H3/S2/A5 click
wiring works. The real blocker was dashboard initialization: dashboard 675's
active charts referenced `s2_l16_test`, while saved `dashboard.dataSources`
only initialized `s2_l15_test`. Crossfilter initialization therefore omitted
the active table; sibling legacy dc row/table charts received null
crossfilters, crashed on `.dimension`/`.filter`, and opened a modal scrim that
intercepted all clicks (including Bin Shape).

Source fix in local commit `f4cb7f2`:
- `src/utils/currently-active-datasources.js`: new
  `getSavedAndActiveDataSources(state)` unions saved dashboard sources with
  sources referenced by active charts/layers/dataSelections/omnifilters, and
  tolerates malformed entries.
- `src/sagas/dashboard-sagas.js`: `initializeDashboard()` initializes
  crossfilters for that union rather than only saved `dataSources`.
- `src/utils/currently-active-datasources.unit.test.js`: regression coverage.

Validation/deploy:
- Targeted unit tests pass; eslint clean; production webpack build completed
  with warnings only.
- Deployed live on maraathi as bundle hash
  `f4cb7f2426731b99c7ac958ed0445c73278a84fb`, cache token `?v=fs14`.
- Full patch chain reapplied in AGENTS.md order. Separately fixed
  `apply_error_overlay.sh` on maraathi so chart data errors dispatch raw
  `SET_CHART_DATA_ERROR` actions instead of calling nonexistent
  `setChartDataError`.
- Headless dashboard-675 chart-1 edit validation passed: no Chart Render
  Error/modal on load, row/table charts have no errors, Bin Shape opened
  directly, options were Square/Hexagon/H3/S2/A5, clicking H3 succeeded,
  chart 1 switched to `glendale_bld_h3_geo`, Grid Level appeared, and redux
  gained the expected dggs levels/stats/current resolution. No relevant
  console/page errors.

Remaining note: commit `f4cb7f2` was local at time of deploy; push separately
if desired. `valprod.mjs` was an obsolete temporary validation artifact and
was removed after the successful validation.
