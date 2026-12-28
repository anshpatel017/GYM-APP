import json, os, pathlib, subprocess, sys

PKG = pathlib.Path(os.path.expanduser("~/AppData/Local/Pub/Cache/hosted/pub.dev/phosphoricons_flutter-1.1.1/lib/fonts"))
MAP = json.loads(pathlib.Path("E:/gym/gymmane-rn/src/icons/phosphorCodepoints.json").read_text())
DEST = pathlib.Path("E:/gym/gymmane-rn/assets/fonts")
DEST.mkdir(parents=True, exist_ok=True)

SRC = {"regular": "Phosphor.ttf", "fill": "Phosphor-Fill.ttf", "bold": "Phosphor-Bold.ttf"}
OUT = {"regular": "Phosphor.ttf", "fill": "Phosphor-Fill.ttf", "bold": "Phosphor-Bold.ttf"}

for weight, names in MAP.items():
    unicodes = ",".join(f"U+{cp:04X}" for cp in sorted(names.values()))
    src = PKG / SRC[weight]
    out = DEST / OUT[weight]
    subprocess.run([sys.executable, "-m", "fontTools.subset", str(src),
                    f"--unicodes={unicodes}", f"--output-file={out}",
                    "--no-hinting", "--desubroutinize", "--layout-features=",
                    "--name-IDs=*", "--drop-tables+=DSIG"], check=True)
    print(f"{weight}: {len(names)} glyphs  {src.stat().st_size//1024}K -> {out.stat().st_size//1024}K")
