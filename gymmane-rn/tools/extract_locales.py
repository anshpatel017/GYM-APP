#!/usr/bin/env python3
"""Extract Flutter ARB locales into RN JSON locale files (read-only on the Flutter source).

Reads ../GymMane/lib/l10n/app_<code>.arb and writes src/i18n/locales/<code>.json
(flat {key: value}, dropping @-metadata). Also writes an index of available codes.
Run from the gymmane-rn project root:  python tools/extract_locales.py
"""
import json
import os
import glob

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ARB_DIR = os.path.normpath(os.path.join(ROOT, "..", "GymMane", "lib", "l10n"))
OUT_DIR = os.path.join(ROOT, "src", "i18n", "locales")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    files = sorted(glob.glob(os.path.join(ARB_DIR, "app_*.arb")))
    if not files:
        raise SystemExit(f"No ARB files found in {ARB_DIR}")
    codes = []
    for path in files:
        code = os.path.basename(path)[len("app_"):-len(".arb")]
        with open(path, encoding="utf-8") as f:
            arb = json.load(f)
        strings = {k: v for k, v in arb.items() if not k.startswith("@") and isinstance(v, str)}
        with open(os.path.join(OUT_DIR, f"{code}.json"), "w", encoding="utf-8") as f:
            json.dump(strings, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
        codes.append(code)
        print(f"  {code}: {len(strings)} strings")
    print(f"Wrote {len(codes)} locales to {OUT_DIR}")
    # record the list for the TS index generator / sanity
    with open(os.path.join(OUT_DIR, "_codes.json"), "w", encoding="utf-8") as f:
        json.dump(codes, f, ensure_ascii=False)


if __name__ == "__main__":
    main()
