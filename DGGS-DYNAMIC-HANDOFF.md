# Dynamic DGGS Handoff — 2026-11-29 (post GPU-validation session)

## What is proven (with evidence)

### GPU-resident scalar indexing — ALL THREE systems validated on GPU
Test instance: maraathi `/data/heavyai/dggs-test/` (install-a5, ports 6374/6376/6378/6379,
data `/data/heavyai/dggs-test/data`, start via `run-test-a5.sh`).
- `EXPLAIN` shows `IR for the GPU:` with `call i64 @S2_LonLatToCell`, `@H3_LonLatToCell__gpu_`,
  `@A5_LonLatToCell` — genuine GPU kernel execution. Zero `Redirecting ... to run on CPU`.
- Bit-exactness vs reference oracles (table dynpts, 499 random global points):
  - S2 vs s2sphere: 1497/1497 (levels 0/13/30). Parent rollup 499/499 exact.
  - H3 vs python h3: 1497/1497 (res 4/9/15). H3_CellToParent vs h3.cell_to_parent 499/499.
    NOTE: parent != direct indexing in ~7% of random cases — genuine H3 geometric
    non-nesting, NOT a bug. Direct indexing is the correct point-in-cell semantic.
  - A5 vs python a5 (`lonlat_to_cell((lon,lat),res)`, A5_BACKEND=python): 1996/1996
    (res 0/9/20/30 incl. res-30 quintant 42-59 fallback).
- Perf (10M rows `big`, warm): scan 11ms; S2-L13 groupby+aggs 18ms; H3-R9 26ms; S2-L25 37ms.

### Hybrid rendering path proven end-to-end (no materialized tables, no renderer changes)
- heavydb polys render pipeline is geometry-provenance-agnostic: consumes (ptr,len) buffers;
  computed geometry = uncompressed doubles POLYGON, satisfies all checks. Geo constructors
  force CPU for the FINAL projection step only; inner GROUP BY step can still run on GPU.
- Working dynamic SQL shape (rendered correct hexagons, verified visually res 7 + 9):
  ```sql
  SELECT geom, n FROM (
    SELECT H3_CellToBoundary_POLYGON(cell) AS geom, n FROM (
      SELECT H3_LonLatToCell(lon,lat,:res) AS cell, COUNT(*) AS n
      FROM sparse GROUP BY 1) t WHERE cell IS NOT NULL)
  ```
  Vega: real choropleth vega captured in `/tmp/choro_vega.json` (local) and
  `/data/heavyai/dggs-test/choro_vega.json`; mutated versions dyn_vega_r{7,9}.json,
  rendered PNGs dyn_r{7,9}.png in same dir. render via heavyai python client
  `con.render_vega(vega)`; image_data is base64 png string.
- IMPORTANT: geometry construction MUST be in the outer post-aggregation query.
  `H3_CellToBoundary_POLYGON` inside the GROUPed query itself crashes heavydb
  (reproducible; not yet root-caused). Post-aggregation outer use is safe.

## Build state
- Source of truth: smoke host `ubuntu@3.93.54.114` `~/heavydb` (key ~/.ssh/firescore_keypair.pem).
  New files: `QueryEngine/A5Device.hpp`, `ExtensionFunctionsA5.hpp`, `ExtensionFunctionsS2.hpp`.
  ExtensionFunctions.hpp includes all; CMakeLists DEPENDS updated.
- Build cmd: `./dev-tools/dev.sh build heavydb --deps-image=heavydb-deps-pdal284-ubuntu22.04:latest
  --distro=ubuntu22.04 --output-dir=/home/ubuntu/heavydb/build-render` (warm incremental ~7-20min).
  Latest package: `~/heavydb/build-render/heavyai-10.1.0dev-20261129-512ee9f2e5-*.tar.gz`
  (contains S2+H3+A5, md5 9b04ba4fb486740e29351e6064d67968).
- A5Device.hpp validated 100% bit-exact offline (11,129 + 3,100 + 527 cases) before integration.
  FMA contraction caveat: GPU/CPU boundary-tie behavior may differ at ulp level (untested);
  no fast-math flags in heavydb nvcc build.
- H3 boundary device port (for future full-GPU procedural tier) at local `/tmp/h3boundary/
  H3BoundaryDevice.hpp` — 81,952/81,952 bit-exact vs H3 SDK v4, NOT yet integrated into build.

## Gotchas learned (do not rediscover the hard way)
- `pkill -f`/`pgrep -f` with patterns appearing in your own ssh command line SELF-KILLS the
  remote shell (exit 255). Worse: `pkill -x heavydb` on maraathi KILLS PRODUCTION — it shares
  the process name. Production was down ~2min this session; restarted with correct binary
  (run-heavydb.sh default is now `install-render-20261129`, AGENTS.md geocat note is stale).
  Kill test instances by exact pid only.
- Test-instance ports: prod uses 6274/6276/6278/6279; test uses 6374+ equivalents.
- maraathi NVML driver/userspace mismatch is cosmetic — CUDA works fine (prod runs GPU).
  run-heavydb.sh pins VK_DRIVER_FILES/VK_ICD_FILENAMES to /data/nvidia-595.84/nvidia_icd.json;
  without this, render builds abort with `LLVM ERROR: inconsistency in registered CommandLine
  options` (mesa lavapipe libLLVM collision). Replicated in dggs-test/run-test*.sh.
- heavydb needs CWD-relative `Catalog/SystemDashboards` and `bin/calcite-*.jar`; running from
  a copied bin dir requires symlinking/copying those (see dggs-build-artifacts layout on smoke).
- COPY syntax: single quotes for paths, one statement per heavysql invocation, semicolons required.
- python3 on maraathi system is broken (`_distutils_hack` shim) — use firescore-api venv python.

## Remaining work (priority order)
1. **S2/A5 polygon constructors** for hybrid rendering of those systems. Template = H3:
   - `Geospatial/H3Shim.{h,cpp}` (boundary computation), `QueryEngine/H3Runtime.cpp`
     (extern "C" malloc-buffer writer), `RelAlgTranslatorGeo.cpp` lines ~755/954 (operator
     translation), `java/calcite/.../HeavyDBSqlOperatorTable.java` (Calcite registration).
     S2 boundary math already validated in python (300/300 vs s2sphere, /tmp/s2dec.py locally);
     inverse-Hilbert decode table generated. A5 boundary NOT yet ported (hard — pentagon inversion).
2. **Immerse SQL emission** consuming dggs config: frontend groundwork committed
   (src/charts/raster-chart/dggs.ts etc., commit after f4cb7f2). Needs raster-sql/poly emission
   to produce the dynamic subquery shape + resolution as structural state. Reference SQL above.
3. **Production deployment decision** — validated package ready; prod restart required (user decision).
4. Residual: root-cause grouped-constructor crash; H3/A5 boundary device headers into build for
   full-GPU procedural tier; anti-meridian unwrapping in renderer is SDK behavior (not ours).

## UPDATE 2026-11-29 (frontend integration session)

### Landed
- Frontend bundle patch `_SYS` now points at `glendale_bld_<sys>_dyn` union
  views with FULL system ranges (h3 0-15, s2/a5 0-30) + analytic edge/area
  stats. h3 view is LIVE IN PROD and bit-exact vs materialized (310 cells /
  15,929 rows at res 9). Menu switching H3/S2/A5 validated re-binding charts.
- Slider rescale bug fixed in apply_dggs_slider.sh (fingerprint rebuild in
  _tick — rng.max was frozen at first mount).
- bbox emission: THREE emission sites needed the `_dyn` skip — charting
  raster-layer-poly-mixin (patch-package), raster-chart.js preflight
  (patch-package), AND immerse src proper: raster-sql.ts + filter-types.ts
  (committed source). jest regression: dggs-bbox-emission.unit.test.js,
  120/120 raster-chart tests pass. Committed as 7414155 + followup.
- redeploy_frontend.sh (in /data/heavyai/dggs-test/) automates the full
  dist→live+patch-chain+restart pipeline; quarantines stale orig-* backups
  (their staleness caused a black-screen incident — documented in AGENTS.md).

### In flight / remaining
1. immerse rebuild 3 (with raster-sql+filter-types patches) — deploy via
   redeploy_frontend.sh, restart webserver (kill EXACT pid), validate h3
   choropleth renders on dashboard 675 + slider rescale on system switch.
2. S2/A5 constructors: SQL parses but throws "Function
   S2_CellToBoundary_POLYGON(BIGINT) not supported" even WITH DGGSRuntime.bc
   wired (module loading done in Execute/CgenState/NativeCodegen). Next
   suspect: codegenGeoH3Oper name dispatch in GeoIR.cpp only knows H3 names.
   BLOCKED: smoke host wedged (A5constexpr-header build thrashed it, ssh
   unresponsive) — NEEDS EC2 REBOOT, then verify/kill build-a5ctor.log state.
3. After ctor fix: rebuild on smoke → transfer → deploy prod with
   HEAVYAI_INSTALL override → create s2/a5 dyn views (SQL in
   /data/heavyai/dggs-test/create_views_prod.sql generator) → full validation.
4. A5 constructor impl already integrated (bit-exact boundary port) and
   committed on the heavydb branch — waiting in the same build pipeline.
5. heavydb branch pushed: fork mflaxman10/mapd-core
   feat/rf-knife-edge-diffraction (4 topical commits + A5 ctor commit).
6. NOTE: prod currently runs install-render-20261129 (vulkan render build);
   install-render-curlfix is cpu-only despite its name — do not use it.
