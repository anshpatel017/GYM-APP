#!/usr/bin/env python3
"""Reverse-lookup ARB keys by their English value, to wire i18n without changing output.

Usage:
  python tools/find_keys.py "Exact String"      # exact (case-insensitive) matches
  python tools/find_keys.py --all > map.txt      # dump value -> [keys] for every key
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
EN = os.path.join(ROOT, "src", "i18n", "locales", "en.json")


def main() -> None:
    en = json.load(open(EN, encoding="utf-8"))
    rev: dict[str, list[str]] = {}
    for k, v in en.items():
        rev.setdefault(v, []).append(k)

    args = sys.argv[1:]
    if args and args[0] == "--all":
        for v in sorted(rev):
            print(f"{v!r} -> {rev[v]}")
        return
    for q in args:
        ql = q.strip().lower()
        hits = [(v, ks) for v, ks in rev.items() if v.strip().lower() == ql]
        if not hits:
            # fall back to substring
            hits = [(v, ks) for v, ks in rev.items() if ql in v.strip().lower()][:8]
        print(f"=== {q!r} ===")
        for v, ks in hits:
            print(f"  {ks}  ::  {v!r}")


if __name__ == "__main__":
    main()
