"""Read deployed asset trees over SSH. Output contains only app version and asset paths."""
import json
import subprocess
from pathlib import Path

home = Path.home()
app = home / "ABACUS"
library = app / "data/storage/cabinet-library/versions"
revision = (library / "current").read_text().strip()
if len(revision) != 64 or any(char not in "0123456789abcdef" for char in revision):
    raise RuntimeError("Damaged cabinet library revision")

roots = {
    "calia-configurator": app / "public/calia-configurator",
    "saloni-configurator": app / "public/saloni-configurator",
    "catalog-brand-photos": app / "public/catalog-brand-photos",
    "brands": app / "public/brands",
    "materials": app / "public/materials",
    "planner": app / ".next/static/room-design-planner",
    "vankov": home / "roomdesign-assets/vankov-6355a6b80622",
    "giovannetti": home / "roomdesign-assets/giovannetti-e1d10432d77c",
    "cabinet-library/" + revision: library / revision,
    "floor-coverings": home / "roomdesign-assets/floor-coverings-20261120",
}
media = {".3ds", ".glb", ".gltf", ".bin", ".obj", ".mtl", ".fbx", ".stl",
         ".avif", ".bmp", ".dds", ".gif", ".hdr", ".exr", ".jpeg", ".jpg",
         ".ktx", ".ktx2", ".png", ".svg", ".tga", ".webp"}
head = subprocess.check_output(["git", "-C", str(app), "rev-parse", "HEAD"], text=True).strip()
manifest = {"head": head, "cabinetRevision": revision, "groups": {}, "missingGroups": []}
for name, root in roots.items():
    if not root.is_dir() or root.is_symlink():
        manifest["missingGroups"].append(name)
        continue
    entries = []
    for file in sorted(root.rglob("*")):
        if file.suffix.lower() not in media or file.is_symlink() or not file.is_file():
            continue
        relative = file.relative_to(root)
        if any(part.startswith(".") for part in relative.parts):
            continue
        if name.startswith(("vankov", "giovannetti")) and relative.parts[0] not in {"models", "swatches", "previews", "modules"}:
            continue
        entries.append({"path": relative.as_posix(), "bytes": file.stat().st_size})
    manifest["groups"][name] = entries
print(json.dumps(manifest, ensure_ascii=False, indent=2))
