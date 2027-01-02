"""Read deployed asset trees over SSH. Output contains only app version and asset paths."""
import io
import json
import subprocess
import sys
import tarfile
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
    "catalog-brands": app / "public/catalog-brands",
    "planner": app / ".next/static/room-design-planner",
    "vankov-configurator": home / "roomdesign-assets/vankov-6355a6b80622",
    "giovannetti-configurator": home / "roomdesign-assets/giovannetti-e1d10432d77c",
    "cabinet-library/" + revision: library / revision,
    "floor-coverings": Path("/home/codex/roomdesign-assets/floor-coverings-20261120").resolve(),
    "catalog-tile-textures": app / "data/catalog-tile-textures-v2",
}
media = {".3ds", ".glb", ".gltf", ".bin", ".obj", ".mtl", ".fbx", ".stl",
         ".avif", ".bmp", ".dds", ".gif", ".hdr", ".exr", ".jpeg", ".jpg",
         ".ktx", ".ktx2", ".png", ".svg", ".tga", ".webp"}
head = subprocess.check_output(["git", "-C", str(app), "rev-parse", "HEAD"], text=True).strip()
manifest = {"head": head, "cabinetRevision": revision, "groups": {}, "missingGroups": []}
export = sys.argv[1:]
if export and export != ["--archive"]:
    raise RuntimeError("Unsupported media export mode")
archive_entries = []
for name, root in roots.items():
    if not root.is_dir() or root.is_symlink():
        manifest["missingGroups"].append(name)
        continue
    entries = []
    for file in sorted(root.rglob("*")):
        rel_file = file.relative_to(root).as_posix()
        metadata = (name.startswith("cabinet-library/") and rel_file == "manifest.json"
                    or name in {"vankov-configurator", "giovannetti-configurator"} and rel_file == "catalog.json")
        if (not metadata and file.suffix.lower() not in media) or file.is_symlink() or not file.is_file():
            continue
        relative = file.relative_to(root)
        if any(part.startswith(".") for part in relative.parts):
            continue
        if name.startswith(("vankov", "giovannetti")) and not metadata and relative.parts[0] not in {"models", "swatches", "previews", "modules"}:
            continue
        entries.append({"path": relative.as_posix(), "bytes": file.stat().st_size})
        archive_entries.append((name + "/" + relative.as_posix(), file))
    manifest["groups"][name] = entries
manifest_body = json.dumps(manifest, ensure_ascii=False, indent=2).encode()
if not export:
    print(manifest_body.decode())
else:
    with tarfile.open(fileobj=sys.stdout.buffer, mode="w|") as output:
        header = tarfile.TarInfo("deployed-configurator-inventory.json")
        header.size = len(manifest_body)
        output.addfile(header, io.BytesIO(manifest_body))
        for key, file in archive_entries:
            output.add(file, arcname=key, recursive=False)
