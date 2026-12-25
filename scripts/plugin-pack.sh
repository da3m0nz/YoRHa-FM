#!/usr/bin/env bash
# Pack the plugin build (dist-plugin, from `vite build --mode plugin`) into
# YoRHa-FM-Plugin.zip for Yorify. CI signs the zip with the updater key
# (YoRHa-FM-Plugin.zip.sig); Yorify checks that signature before installing.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./package.json").version')
# The oldest Yorify that can host this plugin.
min_host="1.10.0"
cat > dist-plugin/plugin.json <<JSON
{
  "id": "yorha-fm",
  "name": "YoRHa FM",
  "version": "$version",
  "minHost": "$min_host",
  "entry": "index.html"
}
JSON
rm -f YoRHa-FM-Plugin.zip
python3 - <<'PY'
import os, zipfile
root = "dist-plugin"
with zipfile.ZipFile("YoRHa-FM-Plugin.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for base, _, files in sorted(os.walk(root)):
        for name in sorted(files):
            path = os.path.join(base, name)
            z.write(path, os.path.relpath(path, root).replace(os.sep, "/"))
PY
echo "YoRHa-FM-Plugin.zip $(du -h YoRHa-FM-Plugin.zip | cut -f1) (version $version)"
