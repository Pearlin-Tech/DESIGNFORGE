---
name: forge-3d
description: >-
  Design and build a 3D object or scene that belongs to the subject of a website:
  choose what it is, model or load it, light it, make it react to scroll and
  pointer, keep it fast, and check it rendered. Use for 3D heroes, product
  viewers, WebGL, Three.js or "make it 3D" requests.
license: Apache-2.0
metadata:
  version: "0.1.0"
---

# DESIGNFORGE 3D

A spinning shape that means nothing looks worse than a good photograph. Decide what the object is first.

## 1. Choose the object

Name the one thing a visitor should remember, then build that.

| Subject | Object | What moves it |
| --- | --- | --- |
| A product | the product, from a `.glb` | scroll turns it and opens it |
| Food and drink | ingredients around the dish or bottle | scroll gathers them together |
| Studio or portfolio | a toy made from the craft: tools, type, packaging | the pointer pushes it |
| Architecture or property | the building massing, floors lifting apart | scroll |
| Software | the real interface on tilted planes in depth | pointer and scroll |
| Events and music | letters or discs in a tunnel or ring | scroll speed |

No model and nothing that fits? Use photography with `tilt` or `depth` and say why.

## 2. Build it

- Start from `node <cli> effects add --id hero-3d --root <project>`. It already handles lighting, reflections, a poster fallback, off-screen pause, reduced motion, drag and keyboard.
- `data-model="thing.glb"` loads a model. Sources must have a licence that allows the use.
- To model in code, replace `shape()`: compose primitives, `LatheGeometry` for bottles and cups, `ExtrudeGeometry` for logos from an SVG path, instancing for many small pieces.
- If a Blender tool is connected, model there and export `.glb` with Draco compression, under 2 MB.
- Materials decide quality: keep the environment map, vary roughness between parts, take colours from the brand tokens.

## Bringing in 3D from elsewhere

| Source | Use it |
| --- | --- |
| The user's own model, or one they bought | Yes |
| Openly licensed libraries (CC0 such as Kenney or Quaternius; CC-BY with credit; Poly Haven assets are CC0, check the API's terms before automating) | Yes, after checking that item's licence |
| A model, scene or code on someone else's website | No. Study how it looks and moves (`research visit`), then build your own |

Ask before downloading anything. Save it under `models/`, and add a line to `models/CREDITS.md`: file name, source address, licence, author. `proof` fails a `.glb` or `.gltf` that has no line there.

## 3. Choreograph it

Give scroll two or three clear states (whole, turned, open), each with one line of copy. Ease between them; never spin for the sake of spinning. The headline and main action stay as HTML outside the canvas.

## 4. Check it

`node <cli> proof --root <project>` and open the sheet: the object must be visible, lit, not cropped on the phone view, and clear of the headline. A `<canvas>` in the page is not proof that anything rendered. Cap pixel ratio at 1.5 and keep the first view usable before Three.js arrives.

## Lead

In replies, call this work **DESIGNFORGE 3D**. Name any other skill or tool that helped.
