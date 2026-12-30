"""Prepare spoken Art Discovery stops that match a BMApp guide. No intro or theme."""
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parent
for arg in sys.argv[1:]:
    archive = Path(arg)
    year = int(archive.name.split('-')[0])
    guide = json.loads((root.parent.parent / f'bmapp2/public/data/{year}.json').read_text())
    known = {e['id'] for e in guide['entries'] if e['kind'] == 'art'}
    dest = root / str(year)
    dest.mkdir(exist_ok=True)
    manifest = {}
    with zipfile.ZipFile(archive) as source:
        for entry in source.infolist():
            file = Path(entry.filename)
            if file.suffix.lower() != '.m4a' or file.stem not in known:
                if not entry.is_dir() and not file.name.startswith('._'):
                    print(year, 'Skipped',file.name)
                continue
            assert file.stem.isalnum() and file.stem not in manifest
            assert 0 < entry.file_size < 8_000_000
            data = source.read(entry)
            assert data[4:8] == b'ftyp'
            out = dest / file.name
            out.write_bytes(data)
            info = subprocess.check_output(['ffprobe','-v','error','-select_streams','a:0','-show_entries','stream=codec_name,duration','-of','json',out])
            audio = json.loads(info)['streams'][0]
            assert audio['codec_name'] == 'aac'
            manifest[file.stem] = dict(bytes=len(data),seconds=round(float(audio['duration'])),sha256=base64.b64encode(hashlib.sha256(data).digest()).decode())
    assert manifest
    (dest/'manifest.json').write_text(json.dumps(manifest,sort_keys=True,indent=2)+'\n')
    print(year, len(manifest),sum(t['bytes'] for t in manifest.values()),'bytes')
