"""Rebuild scripts/toilets.json from a local iBurn-Data checkout.

Source: https://github.com/iBurnApp/iBurn-Data/tree/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data
Run from the BMApp root: python3 scripts/import_toilets.py /path/to/iBurn-Data
"""
import json
import math
import sys
from pathlib import Path


def markers(root, year):
    folder = root / "data" / str(year)
    layout = folder / ("geo" if year == 2015 else "layouts") / "layout.json"
    plan = json.loads(layout.read_text())
    lon, lat = map(math.radians, plan["center"]["geometry"]["coordinates"])
    bearing = math.radians(plan["bearing"])

    def project(pair):
        # Local east/north displacements in feet, rotated to put noon at the top.
        lng, phi = map(math.radians, pair)
        east = (lng - lon) * math.cos(lat) * 6371000 / 0.3048
        north = (phi - lat) * 6371000 / 0.3048
        return (east * math.cos(bearing) - north * math.sin(bearing),
                -east * math.sin(bearing) - north * math.cos(bearing))

    # Prefer official outlines where provided. Never include a polygon and
    # its duplicate point. The 2015 file only has points.
    source = {2015: "points.json", 2024: "official/Toilets.geojson"}.get(year, "toilets.geojson")
    result = []
    for feature in json.loads((folder / "geo" / source).read_text())["features"]:
        if feature["properties"].get("ref") != "toilet":
            continue
        geometry = feature["geometry"]
        if year == 2015 and geometry["type"] == "Point":
            x, y = project(geometry["coordinates"])
            angle = math.atan2(y, x)
        elif geometry["type"] == "Polygon":
            ring = [project(p) for p in geometry["coordinates"][0][:-1]]
            xs, ys = zip(*ring)
            x, y = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
            # Principal axis of the outline, used only to orient the symbol.
            angle = math.atan2(sum(2*(a-x)*(b-y) for a,b in ring),
                               sum((a-x)**2-(b-y)**2 for a,b in ring)) / 2
        else:
            continue
        result.append([round(x), round(y), round(math.degrees(angle)) % 180])
    if not result:
        raise ValueError(f"No restroom locations for {year}")
    return result


if __name__ == "__main__":
    years = (2015, 2016, 2017, 2018, 2019, 2022, 2023, 2024, 2025, 2026)
    data = {year: markers(Path(sys.argv[1]), year) for year in years}
    Path("scripts/toilets.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
