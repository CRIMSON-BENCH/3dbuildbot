#!/usr/bin/env python3
"""3DBuildBot slicer post-processing script.

PrusaSlicer/SuperSlicer/OrcaSlicer pass the G-code file path as argv[1]. We parse the volume +
bounding box from the G-code comments, request an instant quote from the 3DBuildBot API, and append
it (plus a one-click order link) as comments at the top of the G-code.

Set BUILDBOT_API_KEY in the environment. Safe no-op if the key is missing or the API is unreachable.
"""
import os
import re
import sys
import json
import urllib.request

API = "https://www.3dbuildbot.com/api/v1/quotes"


def parse_gcode(path):
    vol_mm3, bbox = 0.0, {"x": 0.0, "y": 0.0, "z": 0.0}
    with open(path, "r", errors="ignore") as f:
        head = f.read(20000)  # metadata lives in the header comments
    m = re.search(r"filament used \[mm3\]\s*=\s*([\d.]+)", head)
    if m:
        vol_mm3 = float(m.group(1))
    for axis, key in (("X", "x"), ("Y", "y"), ("Z", "z")):
        mm = re.search(rf"max_print_{axis.lower()}\s*=\s*([\d.]+)", head)
        mn = re.search(rf"min_print_{axis.lower()}\s*=\s*([\d.]+)", head)
        if mm and mn:
            bbox[key] = round(float(mm.group(1)) - float(mn.group(1)), 2)
    return vol_mm3 / 1000.0, bbox  # cm^3, mm


def quote(vol_cm3, bbox, key):
    body = json.dumps({
        "part": {"name": "sliced-part", "volumeCm3": round(vol_cm3, 2), "bboxMm": bbox},
        "process": "fdm", "material": "pla", "quantity": 1,
    }).encode()
    req = urllib.request.Request(API, data=body, method="POST", headers={
        "content-type": "application/json", "authorization": f"Bearer {key}",
    })
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.load(r)


def main():
    if len(sys.argv) < 2:
        return
    path = sys.argv[1]
    key = os.environ.get("BUILDBOT_API_KEY")
    if not key:
        return
    try:
        vol, bbox = parse_gcode(path)
        q = quote(vol, bbox, key)
        total = q.get("total_price_cents", 0) / 100
        banner = [
            "; --- 3DBuildBot ---",
            f"; Can't print it? Get it made: ${total:.2f} in FDM/PLA, lead {q.get('lead_time_days','?')}",
            "; Order: https://www.3dbuildbot.com/quote",
            "; ------------------",
        ]
        with open(path, "r", errors="ignore") as f:
            original = f.read()
        with open(path, "w") as f:
            f.write("\n".join(banner) + "\n" + original)
    except Exception as e:  # never break a slice
        sys.stderr.write(f"3DBuildBot quote skipped: {e}\n")


if __name__ == "__main__":
    main()
