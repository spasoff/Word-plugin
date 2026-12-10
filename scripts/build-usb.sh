#!/usr/bin/env bash
# Builds usb-package/ (and usb-package.zip): what goes on the flash drive.
set -euo pipefail
cd "$(dirname "$0")/.."
URL="${BASE_URL:-https://spasoff.github.io/Word-plugin}"
rm -rf usb-package usb-package.zip
mkdir -p usb-package
BASE_URL="$URL" node scripts/build-manifest.ts usb-package/manifest.xml
cp usb/Install.cmd usb/Uninstall.cmd usb/ПРОЧЕТИ.txt usb-package/
# Keep the dev manifest and shortcuts as they were.
node scripts/build-manifest.ts >/dev/null
python3 - <<'PY'
import zipfile, pathlib
with zipfile.ZipFile('usb-package.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(pathlib.Path('usb-package').iterdir()):
        z.write(f, f'CifriSDumi/{f.name}')
PY
echo "usb-package/ and usb-package.zip are ready for $URL"
