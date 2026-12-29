#!/usr/bin/env python3
"""Download the Burning Man archive and iBurn 2026 snapshot without credentials.

Run with Python 3.9+ from any directory. The default destination is
~/bmapp-history. Use --dest PATH to change it, --years 2017 2025 to select
years and --verify-only to check a local copy with no network access.
Original files stay unchanged. Keep this cache outside the public web root
and out of source control. The supplied counts and hashes pin this snapshot.

Sources
https://innovate.burningman.org/dataset/json-archive-2015-2023/
https://github.com/iBurnApp/iBurn-Data/tree/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data/2026
https://innovate.burningman.org/terms-of-service-for-burning-man-apis-and-datasets/

Integration notes
* Each year has three arrays called art.json, camps.json and events.json.
* Keep the legacy 2017 bmapp fixture separate. The official archive has
  3,615 events, 6,852 occurrences, 1,321 camps and 315 artworks. At
  2017-08-30T14:30:00-07:00, 461 events are active using start <= t < end.
  The original bmapp fixture has 3,374 events and 453 active at that time.
* In 2023 and 2024 the timestamps lack offsets. Use the event's local time
  zone (America/Los_Angeles) when interpreting those values for BMApp.
* The 2025 snapshot has 4,557 rows but 4,469 distinct event UIDs. Deduplicate
  identical events in the app's normalized copy. Retain the source files.
"""
import argparse
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

BASE = "https://bm-innovate.s3.amazonaws.com/archive/"
IBURN = ("https://raw.githubusercontent.com/iBurnApp/iBurn-Data/"
         "e95f254d6813e5fd2413cbfa99e2f586aa433f85/data/2026/APIData/APIData.bundle/")
IBURN_FILES = {
    "2026/art.json": "art.json",
    "2026/camps.json": "camp.json",
    "2026/events.json": "event.json",
}
# Relative filename, number of rows, SHA-256 of exact download
FILES = [
    ("2015/art.json", 273, "20ed85a41ec5ffb21366d35b25052cc801bf9a09aaf02d58e4e60c4d0b318774"),
    ("2015/camps.json", 1245, "dc2ff9675b9786c2cef8d2790b51017d15c71d3e615c33c960877e6439a5b69a"),
    ("2015/events.json", 3190, "33500b6531bc78e907cc897978573f02994289ab212a0ff8028adf36c11b051d"),
    ("2016/art.json", 279, "fb2dda08e653274e362b045897ab8268bbd401025d209a73270fa9e68d49cdb3"),
    ("2016/camps.json", 1303, "bfec796e3d4af065ec1c7533d912e00bc79200dceadb17c93c01f6d9b5765959"),
    ("2016/events.json", 3183, "1f754304f38339f66a14b6a8c53385dab291b76e664f239f0e83b7b1e041c7f3"),
    ("2017/art.json", 315, "bef0100cac752760c99c18c517dcf2000b5446ec70ad6bc89a551f8094013826"),
    ("2017/camps.json", 1321, "d1af6ff282d97a379d641a1edf2230c7bfdd96e28204a1145d905072ba69735e"),
    ("2017/events.json", 3615, "bbff633667a6622978710ab9397a79cbff1a567a3d44b04b96c1f28f6ed2fed8"),
    ("2018/art.json", 379, "995f1535d2cb96851c8b66f7ef19b0d943298831766f663f678f276afbae2b6c"),
    ("2018/camps.json", 1290, "7c85049b487f76721f26b364be6a29b4378d11583002b1eed55ce15eb81c7fea"),
    ("2018/events.json", 4509, "b59a49eca3506f5fa41a14b5bb667a60abd72edd57c0288e6e56c8a936f4e49d"),
    ("2019/art.json", 410, "d8ae5ac48ceb93d08b0140eb8efd2e33f87a23dce1865fd29290cc00eca01ae8"),
    ("2019/camps.json", 1871, "1f3bf6cbdf86f3ba8682ce56b76cac89c8c3060823a7de00384406edbbecb0e6"),
    ("2019/events.json", 5246, "dce05357ffafb01563131758b0c1c36d9774f1f5828cf505084e55788cb1f4cb"),
    ("2022/art.json", 368, "72117169c817723a0822f5ef30ba5264c6d08bd37ee5fe2b361a8b765e3588d5"),
    ("2022/camps.json", 1741, "1ef89a56c6e32519afdaf7f49dd31892eeacba21bed1d821a0436e19c330e136"),
    ("2022/events.json", 5126, "da35c904895caa24f0374852e7176b73cf522b546fca03f292995875da4dc28a"),
    ("2023/art.json", 350, "3979443683afb534b3afd3b140580e8afbe4c184dabcdb36915522ae960280dd"),
    ("2023/camps.json", 1807, "d2dd5f39f2afad17bbecb2bf69f231be7a18dd63b00dd9444867bbfafac323f3"),
    ("2023/events.json", 4935, "5e36c17f1cddaf5f612ba5760ef216dcabd82f2afaf604b19c2e167a3fb278a2"),
    ("2024/art.json", 358, "4633473b8cf2e8983b7316aa7b415e5199efed26002e31e8e44965cf18b13f6b"),
    ("2024/camps.json", 1302, "e45129528dd5f38f6ac43fce85a44ef9b6cdcbaa324331afa7af748ee2fa93e3"),
    ("2024/events.json", 4467, "0f9681fd05f0dec363fcd286c09ea07d81f5f8c6715588ec9f0629816f346e79"),
    ("2025/art.json", 341, "d98923e84af15716a1a5ed317b3eb24e41b8f192dd8a3590f6d0b21086e6cce1"),
    ("2025/camps.json", 1385, "ad04d12595272efb79ccae61a0a7de2bb954501e18e4da6a7417d52b39bfae74"),
    ("2025/events.json", 4557, "9e50b15e2872a049fd1f49c853ae3f0921b71bf3540aef6e0946a048f68b5578"),
    ("2026/art.json", 332, "bc9c11f28d8708de68dd8259fe1c74c44b49d4d6b62e36c0a56602def339266e"),
    ("2026/camps.json", 1184, "afe880414f81f593ed929022342d09b3d98d3d7696a2d59f1b0532937380788f"),
    ("2026/events.json", 3412, "206e737da5236d069e004c8147a4f961d6ba16af3f9f4c00654f48110f50ff8b"),
]
YEARS = sorted({name.split("/")[0] for name, _, _ in FILES})


def check(data, name, rows, sha):
    if hashlib.sha256(data).hexdigest() != sha:
        raise ValueError(f"{name} differs from the verified snapshot. Check the source before updating it.")
    items = json.loads(data)
    if not isinstance(items, list) or len(items) != rows:
        raise ValueError(f"Unexpected record count for {name}")
    if any(str(x.get("year")) != name[:4] for x in items):
        raise ValueError(f"Unexpected year in {name}")


def download(name):
    base, filename = (IBURN, IBURN_FILES[name]) if name in IBURN_FILES else (BASE, name)
    for attempt in range(3):
        try:
            with urlopen(base + filename, timeout=60) as response:
                if response.status != 200 or not response.geturl().startswith(base):
                    raise ValueError("Unexpected response from archive")
                return response.read(16 * 1024 * 1024)
        except (URLError, TimeoutError, ConnectionError) as error:
            if attempt == 2 or (isinstance(error, HTTPError) and error.code not in (408, 429, 500, 502, 503, 504)):
                raise
            time.sleep(2 ** attempt)


def prepare(entry, root, verify_only):
    name, rows, sha = entry
    path = root / name
    if path.exists() or verify_only:
        check(path.read_bytes(), name, rows, sha)
        return "verified"
    data = download(name)
    check(data, name, rows, sha)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        temp = Path(f.name)
        try:
            f.write(data)
            f.close()
            # Publish the complete file without replacing an existing file.
            try:
                os.link(temp, path)
            except FileExistsError:
                check(path.read_bytes(), name, rows, sha)
        finally:
            temp.unlink(missing_ok=True)
    return "downloaded"


def main():
    parser = argparse.ArgumentParser(description="Fetch or verify Burning Man historical JSON for BMApp2.")
    parser.add_argument("--dest", type=Path, default=Path.home() / "bmapp-history")
    parser.add_argument("--years", nargs="+", choices=YEARS, default=YEARS)
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    root = args.dest.expanduser().resolve()
    selected = [f for f in FILES if f[0][:4] in args.years]
    failed = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        jobs = [(f, pool.submit(prepare, f, root, args.verify_only)) for f in selected]
        for (name, rows, _), future in jobs:
            try:
                print(f"{future.result():10} {name:20} {rows:5} rows", flush=True)
            except Exception as error:
                failed.append(name)
                print(f"FAILED     {name}  {error}", flush=True)
    if failed:
        raise SystemExit(f"{len(failed)} files failed. Existing files were preserved. Check errors and retry.")
    print(f"Verified {len(selected)} files in {root}")


if __name__ == "__main__":
    main()
