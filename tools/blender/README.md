# Zoo Director model workshop

The proof of concept contains the giraffe and the Rainforest Cafe. Both have editable Python sources and a checked-in GLB under `src/render/assets/`. A normal game build uses those files directly. The HTML runs without Blender, a local service or a connection.

## Making an export

From the repository root, install the development dependencies with `npm ci`. The scripts then need Blender in one of two forms.

- **A Blender executable.** The scripts were first exercised with Blender 4.3.2, its standard glTF exporter and NumPy. Set `BLENDER` to the executable if it is outside your path.
- **The `bpy` Python module**, for a machine with no Blender install such as a container or a build server. It is Blender built as a Python package. Version 5.3.1 needs Python 3.13 and about 0.9 GB, so it is not part of `npm ci`.

```sh
python3 -m venv .tmp/bpy && .tmp/bpy/bin/pip install -r tools/blender/requirements.txt
```

`bake.mjs` prints which one it uses. `BLENDER` selects an executable and `ZOO_BPY_PYTHON` selects a Python that can import `bpy` and `numpy`. With neither set it tries `blender` on the path, then `.tmp/bpy`, then `python3` and `python`. The module was exercised with bpy 5.3.1 and NumPy 2.5.5 on Linux. It writes the same triangles, normals, paint, UVs, weights and pivots as Blender 4.3.2 did. Only the order of the joints in the file and the exporter's version note differ.

```sh
node tools/blender/bake.mjs --out .tmp/gallery --blend --preview
node tools/blender/bake.mjs giraffe
node tools/blender/bake.mjs rainforest_cafe
```

The first command writes both GLBs, two editable Blender projects and two preview sheets outside the shipping tree. The latter commands each replace one checked-in model. With no IDs the script exports both. It first bundles the real animal rig, building size and seating plan as `.tmp/blender/anchors.json`. Rebuild them after any change to the corresponding game data. No Draco library or external image files are needed. The two "not available" lines that the module prints about Draco and MeshOptimizer are harmless.

The checked-in GLBs come from the module. A fresh export with the pinned versions matches them byte for byte, and two exports in a row are identical:

```sh
node tools/blender/bake.mjs --out .tmp/gallery && cmp .tmp/gallery/giraffe.glb src/render/assets/giraffe.glb
```

- `zoo_giraffe.py` creates the body, legs, small facial features, UVs, paint, weights and armature. The reticulation texture uses a fixed seed. Change the cross-sections to edit the silhouette.
- `zoo_cafe.py` uses the lot dimensions and guest seat coordinates for the terrace, stools and tables. It constructs the thatch, timbers, shutters, fruit, kitchen, signs and terrace furniture.
- `zoo_mesh.py` supplies shared mesh and colour helpers. `export_zoo.py` builds one temporary scene at a time. With `--blend`, a separate factory-startup Blender process (or a second Python with the module) opens only that model and saves a workspace with vertex colours and the coat visible in material preview. Overlays start hidden. Use the viewport overlays button to see the skeleton controls.

### Looking before a game build

`--preview` adds `<id>.png` beside the export. Each sheet holds three stills of the model in a grey studio, left to right at 40, 90 and 220 degrees. At 0 the camera faces the animal's face or the building's entrance, at 90 its left side and at 180 its back. `--preview=0,top,180` chooses other views. Without `--out` the sheets go to `.tmp/gallery`. A still is 640 pixels on its long side at 8 samples and takes about 5 seconds of processor time.

Use the sheet to check form, paint, UVs and the far side of a model before a game build. It shows the Python source with its lossless coat under a soft key light and a Principled surface, which is not the game's shading. Judge colour, outline and size in the game with `tools/visual-review.mjs`.

`preview.py` renders with Cycles on the processor and nothing else. EEVEE and Workbench need a display. Without one Blender aborts the whole process instead of raising a Python error, and a new scene starts on EEVEE. Any new headless script must set `scene.render.engine = 'CYCLES'` before it renders.

Python is the reproducible source for these studies. Edits to an exported Blender project do not flow back into Python. Keep manual work in a separate project and export it to a separate folder before replacing a GLB. The preview's paint nodes multiply the colour in the viewport. Export vertex paint once, with a white base factor and only the coat image feeding the animal material.

## Interactive work with Blender MCP

An existing local Blender MCP connection can run the same exporter. The CLI generates the pivots without launching a second editor.

```sh
node tools/blender/bake.mjs --anchors-only
```

In a trusted Object Mode session, send this Python to Blender with your local connection's execute-Python operation. Set the checkout path as it appears on the Blender computer. This call exports into `.tmp/gallery`. Remove the second ID to work on just the giraffe.

```python
from pathlib import Path
import runpy
root = Path("/absolute/path/to/Zoo-Project")
workshop = runpy.run_path(str(root / "tools/blender/export_zoo.py"))
workshop["export"](ids=["giraffe", "rainforest_cafe"], folder=root / ".tmp/gallery")
```

The exporter restores the active scene and removes its temporary objects. The optional connection is outside the game and build. This release was made and checked through Blender's background Python interface. No MCP server was available for an interactive session.

## Art contract

| Property | Animal | Building |
| --- | --- | --- |
| Identity | First scene child has extras `zooKind=species` and `zooId=giraffe` | First scene child has `zooKind=building` and `zooId=rainforest_cafe` |
| Rest frame | Facing +X, standing on Y=0, in the rig's drawing metres | Centred at the lot origin, +Z faces the entrance, ground at Y=0, in tiles |
| Geometry | One opaque skinned mesh with normals and four normalised weights per vertex | Opaque triangles, vertex paint and material subsets |
| Material | `velvet`, a 512 × 768 embedded sRGB coat image stored as WebP, UVs and vertex colour | `stone_brick_wall_001`, `white_plaster_02`, `rough_wood`, `reed_roof_03` and `enamel` |
| Scale | Same body length, sex, age and distant size adjustments as the original rig | 3 × 2 tiles, roof peak at 2.16, 12 working seats |
| Detail | 11,692 triangles and 19 joints in the near drawing | 9,888 triangles before distance reduction |

The table uses Three.js coordinates. The Python helper converts each point `(x,y,z)` to Blender's `(x,-z,y)` and the exporter restores +Y up. In `src/render/load-models.ts`, `scale` is the number of drawing metres or game tiles per exported unit. Use positive scale, apply transforms, keep bind positions in this frame and use the exact names in the anchors. Blender's glTF exporter must include custom properties and active vertex colour.

The exporter stores the coat as WebP at quality 90 and marks the file with `EXT_texture_webp`. The browser decodes it offline like the game's other WebP images. The giraffe's coat is 54 KB this way and 162 KB as PNG, which makes the HTML 143,580 bytes smaller with no visible change to its soft-edged patches. Look at hard-edged markings such as stripes in the game before accepting a lossy coat. Quality 100 is lossless.

The skeleton follows the game's current posture, gait, terrain solver and movement clock. Auxiliary bones `blinkL`, `blinkR`, `jaw` and `tassel` are attached to the corresponding rig parts. Imported animation clips and arbitrary external rigs are outside the scope of this adapter. A view of the animal above 122 projected pixels uses the near skin. It returns to the instanced herd below 104 pixels. The same geometry supplies the posed portrait and adoption preview. The renderer uses per-joint bounds for picking and framing. Distant models and small animal sculptures use the procedural art. Buildings retain their existing footprint, seat logic, selection, batching and simpler copies for distance.

## Integration and checks

1. Import a new GLB or self-contained JSON glTF in `load-models.ts` and add its source entry. Keep the existing procedural definition and gameplay ID. The bundler accepts embedded data and refuses external resource paths. Mesh compression, separate buffers, external textures, transparency and additional material maps need separate support.
2. Run `npm run check`, `npm test -- asset-registry` and `npm run build`. Use `node tools/check-models.mjs` for offline browser checks with the same Node version used to build. This includes equivalent JSON glTF for both models, a damaged coat image and a missing gzip decoder.
3. Inspect the live fully grown animal, young, turns, calls, hoof contact, shadows and LOD transition. For a building check the rear, entrances, guests, placement preview and alterations to adjacent lots. Use `node tools/visual-review.mjs .shots/studies dist/zoo-director.html 4,6,8,14,20`. Check a narrow screen too.
4. Refresh affected portraits with `node tools/catalogue.mjs species building` and rerun `npm run build`. Use `ZOO_PROCEDURAL=1 npm run build -- .tmp/no-art` for a comparison without the GLBs or loader. This control retains the pre-rendered menu images. See [visual review](../../docs/VISUAL-DEVELOPMENT.md) for the measurement method.

These models and the procedural coat painting were created for Zoo Director. The cafe samples the game's existing CC0 materials. Credits are in [Habitat materials](../../src/render/SURFACES.md) and in the standalone HTML.
