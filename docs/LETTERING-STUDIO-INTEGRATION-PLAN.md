# KRAX 3D — Studio & Lettering Integration Plan

Status: active development, isolated from production  
Target branch: `feature/lettering-studio-clean`  
Base: `ana`  
Production source verified: `d8eeb59707bed361928515613da83c2db582c22a`  
Production deployment: unchanged. No Supabase writes, no data migrations, no merge, no production deployment.

## Goal

Adapt useful LetraMaker interaction patterns to KRAX 3D's existing application. Do not clone LetraMaker or replace KRAX's geometry, production, costing, quoting, settings, or PWA workflows.

## Source-of-truth baseline

- Current Vercel production deployment is from branch `ana`, commit `d8eeb59707bed361928515613da83c2db582c22a`.
- Production UI has a fixed 3D preview, design cards, grouped workflow, 7-step design navigation, multi-colour body controls, production and quote areas.
- Production has per-letter side-body colour inputs, but does not yet contain the individual glyph transform editor (X/Y, scale, rotation).
- Root `index.html` owns the app shell, design controls, state snapshots, project/job persistence, costing and the parameter bridge to the 3D iframe.
- Root `kanal3d.html` owns the Three.js geometry scene and scene-level export logic.
- Existing production project snapshots are captured generically from DOM inputs/selects; new editor state must be stored in compatible input/state fields to retain backward compatibility.
- Package metadata reports version 2.20.10 while the deployed UI reports 2.20.32. Do not use package version as the production build identifier; reconcile versioning before any release.
- Service worker cache is `krax-3d-v104` on the production baseline. Only increment it when an actual app release is prepared, not for preview-only branch work.

## Progress log

- [x] Verified production deployment branch and exact commit SHA from Vercel deployment metadata.
- [x] Compared the deployed source with the separate UI/security experiment branch; confirmed per-glyph transforms are not in production.
- [x] Added a first responsive CSS pass on this clean branch: tablet split sizing, taller phone viewport, larger touch targets, safe-area padding and field/grid overflow protection.
- [x] Added an individual glyph editor (per-character selection, X/Y offsets, scale and rotation) and persisted its hidden state through the existing project snapshot mechanism.
- [x] Passed glyph transforms into both the 2D raster mask pipeline and the Three.js outline/solid geometry pipeline.
- [x] Added live iframe parameter updates for glyph transforms, so changing a letter while the 3D scene is already open rebuilds the scene.
- [x] Vercel preview build reached READY for the branch commit; no production alias/target was assigned.
- [ ] Complete phone/tablet/desktop browser QA; preview URL is protected by Vercel Deployment Protection, so TinyFish's unauthenticated visual inspection was blocked. Do not disable protection or sign in without a separate decision.
- [ ] Add/repair automated tests: package.json points `npm test` to `test-cost.js`, but that file is absent on the production base branch.
- [x] Verified that the existing hollow STL, plate-piece plan, outline segments and casing cut features consume the shared `rasterizeText` mask, so the new glyph transforms flow into those mask-based outputs.
- [ ] Verify mounting templates, customer previews and any vector-specific export branches that bypass the raster mask.
- [ ] Map and regression-test slicer, cost, quote and all export flows with transformed glyphs before declaring manufacturing output ready.
- [ ] Specific follow-up: the 1:1 mounting template helpers use equal character spacing; verify and align them with glyph transforms before treating mounting templates as final.
- [ ] Specific follow-up: per-letter side-body colour already exists in production; expose it alongside glyph transform controls and evaluate face/LED per-letter overrides.

## Integration principles

1. Keep `ana` untouched; develop only on this branch.
2. Preserve existing projects, snapshots, jobs and user data.
3. Reuse the existing Three.js geometry pipeline; do not create a second geometry engine.
4. Any new design parameter needs safe defaults, explicit units/ranges, validation, undo/reset behaviour and compatible persistence.
5. Existing exports, slicer, BOM, cost and quote must consume one consistent final design model.
6. No Supabase schema/policy/storage/auth changes, no production deployment and no merge without a separate review and approval.

## Feature mapping

| Area | Current production state | Planned integration |
|---|---|---|
| Studio layout | Existing preview + grouped cards | Refine into a responsive tool rail / stage / inspector composition while preserving navigation |
| Text and fonts | Text input, font selector, custom font and SVG upload | Add stronger 2D outline preview, dimension rulers and clearer import flow |
| Per-letter editing | Per-letter colour only | Add independent glyph position, scale and rotation; later colour and spacing overrides |
| 3D preview | Existing Three.js iframe scene | Improve selected-letter highlighting, camera/touch affordances and measurement overlays |
| Construction styles | Existing KRAX style presets and casing controls | Present as visual presets mapped to existing geometry parameters |
| Layers | Existing body/face/LED and construction controls | Improve layer visibility and inspector grouping without duplicating scene state |
| Production | Existing slicer, plate layout and export options | Verify glyph-level parts, nesting, BOM and assembly outputs |
| Cost and quote | Existing cost and quote workflows | Ensure calculations use the same final geometry and project snapshot |
| Devices | Existing responsive CSS and bottom navigation | Validate real iPhone/tablet/desktop breakpoints and safe-area behaviour |

## Delivery phases

### Phase A — Source and behaviour baseline
- [x] Verify the production commit.
- [x] Map the app shell, snapshot persistence and 3D iframe boundary.
- [ ] Map slicer, cost, quote and export dependencies in detail.
- [ ] Establish baseline test cases for unchanged projects and outputs.

### Phase B — Responsive studio UI (no geometry changes)
- [x] Initial tablet and phone CSS pass committed on this branch.
- [ ] Reorganize existing tools into icon/card groups using the previously supplied visual reference.
- [ ] Verify touch targets, keyboard focus, accessible labels and no horizontal overflow.
- [ ] Validate all five primary tabs and 7-step design flow at desktop, tablet and phone widths.

### Phase C — Typography and individual glyph editor
- [x] Add a per-character selection panel for text/font projects.
- [x] Support X/Y offsets, scale and rotation in the 2D raster mask and 3D outline geometry.
- [x] Persist editor state in existing project snapshots through the hidden input mechanism.
- [x] Keep SVG/vector imports safe: unsupported vector sources show a disabled-state explanation instead of altering imported geometry.
- [ ] Add per-letter face/LED colour overrides and kerning/spacing controls.
- [ ] Validate Turkish characters, spaces, punctuation, repeated letters and font fallback with actual browser geometry and export fixtures.

### Phase D — Geometry and 3D layers
- [ ] Connect glyph overrides to existing Three.js text outline generation.
- [ ] Preserve holes/counters and contours during transforms.
- [ ] Validate casing, cap fit, wall thickness, LED clearance, mounting and joints.
- [ ] Confirm the 3D viewport, measurements and exports show the same model.

### Phase E — Production integration
- [ ] Verify STL/3MF/GLB/DXF/G-code and assembly templates.
- [ ] Verify plate nesting, part naming, BOM, weight, print time and cost.
- [ ] Ensure quote and customer preview match the saved project snapshot.

### Phase F — Device and release validation
- [ ] Test desktop, tablet and phone layouts, touch orbit, fullscreen and safe areas.
- [ ] Test offline startup, service worker update and cache invalidation.
- [ ] Run automated checks and manual regression; record evidence and limitations.
- [ ] Present the complete change list and rollback plan before requesting production release approval.

## Acceptance criteria

- Existing projects load without data loss or geometry changes when no new controls are used.
- Current global text editing and all existing design presets continue to work.
- Each glyph can be selected and independently transformed without moving other glyphs.
- Turkish glyphs and punctuation preserve their correct geometry.
- 3D preview, measurement, slicer, exports, costing and quotes consume the same final model state.
- Phone/tablet layouts have no unintended horizontal overflow and usable touch targets.
- All new controls persist and restore correctly; legacy projects remain compatible.
- No live data or production deployment is changed during branch development.

## Out of scope

- Cloning LetraMaker.
- Replacing KRAX's existing geometry or production engine.
- Destructive schema/data changes.
- Live Supabase changes.
- Merging into `ana` or deploying production without separate approval.
