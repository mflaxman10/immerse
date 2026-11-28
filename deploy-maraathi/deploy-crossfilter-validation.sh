#!/bin/bash
# Deploy the rastermap-crossfilter-opacity build to maraathi for live validation.
#
# Hard-won facts encoded here:
#  - Live frontend dir: /data/heavyai/heavyai-install-latest/frontend/ on maraathi
#    (heavydb serves it regardless of which install dir the binary is from)
#  - index.html references content-hashed bundle files + a ?v=fsN cache-buster
#  - Post-build patches live in /data/heavyai/firescore-api/apply_*.sh and are
#    idempotent; a fresh bundle wipes them so ALL must be re-applied
#  - heavydb serves static files per-request: NO restart needed
#  - Validation marker: the new bundle must contain the string immerse_cf_mask
set -e
SSH="ssh -i ~/.ssh/maraathi_rsa -p 2234 mike@64.62.168.194"
DIST="$(cd "$(dirname "$0")/.." && pwd)/dist"
FE=/data/heavyai/heavyai-install-latest/frontend

NEWBUNDLE=$(ls "$DIST"/bundle.*.js 2>/dev/null | grep -v LICENSE | grep -v '\.map' | head -1)
[ -n "$NEWBUNDLE" ] || { echo "no bundle in $DIST — build first"; exit 1; }
grep -q immerse_cf_mask "$NEWBUNDLE" || { echo "FATAL: bundle lacks immerse_cf_mask marker — charting patch missing"; exit 1; }
echo "bundle OK: $(basename "$NEWBUNDLE") carries immerse_cf_mask"

HASH=$(basename "$NEWBUNDLE" | sed -E 's/bundle\.([a-f0-9]+)\.js/\1/')
STAMP=$(date +%Y%m%d-%H%M%S)

echo "== rsync dist assets =="
for f in "$DIST"/*.${HASH}.*; do
  rsync -avz -e "ssh -i $HOME/.ssh/maraathi_rsa -p 2234" "$f" mike@64.62.168.194:"$FE"/ 2>&1 | tail -1
done

echo "== backup + rewrite index.html =="
$SSH bash -s <<EOF
set -e
cd $FE
cp index.html index.html.bak-cfmask-$STAMP
# point every hashed asset reference at the new hash, bump cache-buster
sed -i -E "s/bundle\.[a-f0-9]{40}\./bundle.${HASH}./g; s/vendor\.[a-f0-9]{40}\./vendor.${HASH}./g; s/polyfills\.[a-f0-9]{40}\./polyfills.${HASH}./g; s/\\?v=fs[0-9]+/?v=fs9/g" index.html
grep -o "bundle\\.${HASH}\\.js" index.html | head -1
EOF

echo "== re-apply post-build patches =="
for p in apply_ortho_basemap.sh apply_maplibre.sh apply_raster_defaults.sh apply_error_overlay.sh apply_dggs_slider.sh apply_s3_browser.sh; do
  echo "-- $p"
  $SSH "cd /data/heavyai/firescore-api && bash $p 2>&1 | tail -2" || echo "   (failed — inspect manually)"
done

echo "== restart heavy_web_server (it caches frontend content in memory at startup) =="
$SSH 'PIDS=$(pgrep -f "bin/heavy_web_server" | grep -v $$); kill $PIDS 2>/dev/null; sleep 2; cd /data/heavyai && setsid nohup bash run-webserver.sh >>/data/heavyai/webserver.out 2>&1 </dev/null & sleep 4; echo restarted'

echo "== verify =="
$SSH "curl -s localhost:6273/ | grep -oE 'bundle\.[a-f0-9]+\.js' | head -1; curl -s localhost:6273/bundle.${HASH}.js 2>/dev/null | grep -c immerse_cf_mask || echo MARKER-MISSING"
echo "Done. Validate: open the FireScore dashboard (dash 1336), brush a filter on another chart, watch rastermap imagery dim."
