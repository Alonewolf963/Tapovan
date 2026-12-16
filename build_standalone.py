"""
Bundles modular src/*.js + index.html into a single-file tapovan-standalone.html
that works even when double-clicked directly over file:// in Chrome (no local
file module CORS errors), while keeping Three.js CDN imports intact.
"""

import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"

MODULE_ORDER = [
    "config/constants.js",
    "config/state.js",
    "math/noise.js",
    "math/spatialHash.js",
    "world/terrainMath.js",
    "world/geomUtils.js",
    "world/textures.js",
    "world/terrain.js",
    "world/skyAndLighting.js",
    "world/water.js",
    "world/forest.js",
    "world/temple.js",
    "player/bhaktModel.js",
    "player/controller.js",
    "player/interactions.js",
    "audio/audioEngine.js",
    "audio/ambientSynth.js",
    "audio/ritualSynth.js",
    "rituals/abhishekam.js",
    "rituals/archanaAarti.js",
    "rituals/japaMala.js",
    "rituals/dhyanaPranayama.js",
    "ui/hud.js",
    "ui/ritualOverlays.js",
    "main.js",
]


def mod_var_name(rel_posix: str) -> str:
    return "__mod_" + rel_posix.replace("/", "_").replace(".", "_")


def transform_module(rel_posix: str) -> str:
    path = SRC / rel_posix
    text = path.read_text(encoding="utf-8")

    # Strip multi-line or single-line import statements
    import_re = re.compile(
        r"""import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]\s*;""",
        re.MULTILINE,
    )

    local_bindings = []

    def replace_import(m: re.Match) -> str:
        clause = " ".join(m.group(1).split())
        spec = m.group(2)
        if spec == "three" or spec.startswith("three/addons/"):
            # Provided at top of inline module script
            return ""
        target = (path.parent / spec).resolve().relative_to(SRC.resolve()).as_posix()
        local_bindings.append(f"const {clause} = {mod_var_name(target)};")
        return ""

    body = import_re.sub(replace_import, text)

    exports = []

    def replace_export(m: re.Match) -> str:
        kind = m.group(1)
        name = m.group(2)
        exports.append(name)
        return f"{kind} {name}"

    body = re.sub(
        r"""^export\s+(const|let|var|function|class)\s+([A-Za-z0-9_]+)""",
        replace_export,
        body,
        flags=re.MULTILINE,
    )

    if rel_posix == "main.js":
        return "\n".join(local_bindings) + "\n" + body

    return (
        f"const {mod_var_name(rel_posix)} = (() => {{\n"
        + "\n".join(local_bindings)
        + "\n"
        + body
        + f"\nreturn {{ {', '.join(exports)} }};\n"
        + "})();\n"
    )


def main():
    index_html = (ROOT / "index.html").read_text(encoding="utf-8")

    top_imports = """  <script type="module">
    import * as THREE from 'three';
    import { Sky } from 'three/addons/objects/Sky.js';
    import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
    import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
    import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
    import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
    import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
"""

    bundled_parts = [transform_module(m) for m in MODULE_ORDER]
    inline_script = top_imports + "\n".join(bundled_parts) + "\n  </script>"

    out_html = index_html.replace(
        '<script type="module" src="./src/main.js"></script>',
        inline_script,
    )
    # Remove file:// warning script in standalone build (it works on file:// directly!)
    out_html = re.sub(
        r"""<script>\s*if \(window\.location\.protocol === 'file:'\)[\s\S]*?</script>\s*""",
        "",
        out_html,
    )

    out_path = ROOT / "tapovan-standalone.html"
    out_path.write_text(out_html, encoding="utf-8")
    print(f"Wrote {out_path} ({out_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()

