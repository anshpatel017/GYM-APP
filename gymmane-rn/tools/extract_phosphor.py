import re, json, os, pathlib

PKG = pathlib.Path(os.path.expanduser("~/AppData/Local/Pub/Cache/hosted/pub.dev/phosphoricons_flutter-1.1.1/lib/src"))
APP = pathlib.Path("E:/gym/GymMane/lib")

# 1. which icon names does the Flutter app actually reference?
used = set()
pat = re.compile(r"PhosphorIcons(Regular|Fill|Bold|Light|Thin|Duotone)\.([A-Za-z0-9_]+)")
plain = re.compile(r"\bPhosphorIcons\.([A-Za-z0-9_]+)")
for f in APP.rglob("*.dart"):
    txt = f.read_text(encoding="utf-8", errors="replace")
    for m in pat.finditer(txt):
        used.add((m.group(1).lower(), m.group(2)))
    for m in plain.finditer(txt):
        used.add(("regular", m.group(1)))

# 2. parse codepoints per weight file
decl = re.compile(r"static const IconData ([A-Za-z0-9_]+) = IconData\(\s*(0x[0-9a-fA-F]+)")
tables = {}
for weight in ("regular", "fill", "bold", "light", "thin"):
    src = (PKG / f"phosphor_icons_{weight}.dart").read_text(encoding="utf-8", errors="replace")
    tables[weight] = {m.group(1): int(m.group(2), 16) for m in decl.finditer(src)}

out = {}
missing = []
for weight, name in sorted(used):
    cp = tables.get(weight, {}).get(name)
    if cp is None:
        missing.append(f"{weight}.{name}")
        continue
    out.setdefault(weight, {})[name] = cp

dest = pathlib.Path("E:/gym/gymmane-rn/src/icons/phosphorCodepoints.json")
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_text(json.dumps(out, indent=0, sort_keys=True), encoding="utf-8")
print("weights:", {k: len(v) for k, v in out.items()})
print("total:", sum(len(v) for v in out.values()))
if missing:
    print("MISSING:", missing)
