# Habitat materials

Zoo Director embeds a texture array of soils, bark, stone, timber, plaster and roofing. The source diffuse maps are public domain under the [CC0 1.0 dedication](https://creativecommons.org/publicdomain/zero/1.0/) from [Poly Haven](https://polyhaven.com/license).

| Source | Artist |
|---|---|
| [Sparse Grass](https://polyhaven.com/a/sparse_grass) | Amal Kumar |
| [Withered Grass](https://polyhaven.com/a/withered_grass) | Charlotte Baglioni |
| [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Charlotte Baglioni |
| [Brown Mud Leaves 01](https://polyhaven.com/a/brown_mud_leaves_01) | Rob Tuytel |
| [Forest Leaves 03](https://polyhaven.com/a/forest_leaves_03) | Rob Tuytel, Dimitrios Savva |
| [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) | Rob Tuytel, Rico Cilliers |
| [Sand 02](https://polyhaven.com/a/sand_02) | Charlotte Baglioni |
| [Red Dirt Mud 01](https://polyhaven.com/a/red_dirt_mud_01) | Rob Tuytel |
| [Rock Ground 02](https://polyhaven.com/a/rock_ground_02) | Rob Tuytel |
| [Snow Field Aerial](https://polyhaven.com/a/snow_field_aerial) | Rob Tuytel |
| [Brown Mud](https://polyhaven.com/a/brown_mud) | Rob Tuytel |
| [Coral Gravel](https://polyhaven.com/a/coral_gravel) | Rob Tuytel |
| [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) | Rob Tuytel |
| [Rock Boulder Cracked](https://polyhaven.com/a/rock_boulder_cracked) | Dario Barresi, Dimitrios Savva |
| [Lichen Rock](https://polyhaven.com/a/lichen_rock) | Rico Cilliers |
| [Pine Bark](https://polyhaven.com/a/pine_bark) | Dimitrios Savva |
| [Rough Wood](https://polyhaven.com/a/rough_wood) | Rob Tuytel |
| [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks) | Dimitrios Savva |
| [Clay Roof Tiles 02](https://polyhaven.com/a/clay_roof_tiles_02) | Amal Kumar |
| [Roof Slates 03](https://polyhaven.com/a/roof_slates_03) | Rob Tuytel |
| [Reed Roof 03](https://polyhaven.com/a/reed_roof_03) | Rob Tuytel |
| [Stacked Stone Wall](https://polyhaven.com/a/stacked_stone_wall) | Dimitrios Savva |
| [Stone Brick Wall 001](https://polyhaven.com/a/stone_brick_wall_001) | Dimitrios Savva, Rico Cilliers |
| [White Plaster 02](https://polyhaven.com/a/white_plaster_02) | Rob Tuytel |

The game uses these textures locally. To regenerate the packed WebP with ImageMagick, download the 1K diffuse JPEG for each material, name it after the asset ID and pass the directory to `node tools/surfaces.mjs`.

## Original artwork

The giraffe mesh, weight painting, reticulated coat texture and Rainforest Cafe were made for Zoo Director. The Blender Python sources in `tools/blender` generate the geometry, markings, lettering and material assignments. The cafe uses the local wood, reed, stone and plaster surfaces credited above. The game drives the animal skeleton with its own motion system. No third-party animal meshes, building kits, motion clips or proprietary game art are part of these models.
