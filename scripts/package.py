"""Build the Plugin Index archive from the SDK output."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


root = Path(__file__).resolve().parent.parent
dist = root / "dist"
manifest = json.loads((dist / "package.json").read_text())
release = root / "release"
release.mkdir(exist_ok=True)
archive = release / f"nbook-relation-map-{manifest['version']}-dist.zip"

notices = []
for dependency in ("d3-force", "d3-dispatch", "d3-quadtree", "d3-timer"):
    license_text = (root / "node_modules" / dependency / "LICENSE").read_text()
    notices.append(f"{dependency}\n\n{license_text}")

with ZipFile(archive, "w", compression=ZIP_DEFLATED) as output:
    for file in sorted(dist.rglob("*")):
        if not file.is_file():
            continue
        name = file.relative_to(dist).as_posix()
        data = file.read_bytes()
        if name.endswith(".js.map"):
            # SDK 0.19.2 embeds the author directory in its generated entry module.
            # The module is source-map metadata. Mappings for runtime code stay intact.
            source_map = json.loads(data)
            for i, source in enumerate(source_map["sources"]):
                if source.startswith("plugin-build/"):
                    content = source_map["sourcesContent"][i]
                    source_map["sourcesContent"][i] = content.replace(root.as_posix() + "/", "../")
            data = json.dumps(source_map, ensure_ascii=False, separators=(",", ":")).encode()
        if root.as_posix().encode() in data:
            raise ValueError(f"Local project path in {name}")
        output.writestr(name, data)
    output.write(root / "LICENSE", "LICENSE")
    output.writestr("THIRD-PARTY-NOTICES.txt", "\n".join(notices))

print(archive)
