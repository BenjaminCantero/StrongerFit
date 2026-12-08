#!/usr/bin/env python3
"""Fetch pinned official USDA archives, verify SHA-256 and run the offline --check."""
import hashlib
import json
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'packages/nutrition-engine/data'


def main():
    subprocess.run([sys.executable, str(ROOT / 'scripts/fndds_synonyms.py'), '--check'], check=True)
    with tempfile.TemporaryDirectory(prefix='strongerfit-usda-') as temp:
        folder = Path(temp)
        directories = []
        for name in ['usda-release.json', 'fndds-release.json']:
            manifest = json.loads((DATA / name).read_text())
            archive = folder / name.replace('.json', '.zip')
            urllib.request.urlretrieve(manifest['url'], archive)
            if hashlib.sha256(archive.read_bytes()).hexdigest() != manifest['archiveSha256']:
                raise ValueError(f'{name}: archive SHA-256 mismatch')
            destination = folder / name.removesuffix('.json')
            destination.mkdir()
            # Only extract the named tables, never arbitrary archive paths.
            with zipfile.ZipFile(archive) as source:
                for filename in manifest['sha256']:
                    entries = [p for p in source.namelist() if Path(p).name == filename]
                    if len(entries) != 1:
                        raise ValueError(f'{filename}: expected one archive member')
                    (destination / filename).write_bytes(source.read(entries[0]))
            directories.append(destination)
        subprocess.run([sys.executable, str(ROOT / 'scripts/import-foods.py'), str(directories[0]),
                        '--fndds', str(directories[1] / 'surveyDownload.json'), '--check'], check=True)


if __name__ == '__main__':
    main()
