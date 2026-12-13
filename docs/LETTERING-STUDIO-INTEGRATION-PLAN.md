# KRAX 3D — Lettering Studio Integration Plan

Status: implementation in progress on isolated feature branch; preview-only, not released  
Target branch: `feature/lettering-studio-integration`  
Base branch: `feature/ui-ux-refresh`  
Production deployment: unchanged. No Supabase writes, no data migrations, no merge, no deployment.

## 0. Progress log (2026-12-13)

- [x] Read-only source map: root `index.html` owns the current app shell, design controls, state snapshots and parent-to-iframe 3D parameter bridge; root `kanal3d.html` owns the Three.js geometry scene and exports.
- [x] Confirmed the per-glyph editor is already present in this branch: character chips, X/Y offsets, scale and rotation. Values are captured by the generic input snapshot, passed as `glyphs` through the scene URL and applied to Three.js glyph outlines. This is existing functionality to validate and extend, not a reason to rebuild the editor.
- [x] Confirmed the existing 3D geometry pipeline supports per-glyph transforms for text/font sources; SVG/vector sources intentionally bypass per-glyph transforms.
- [x] Added a responsive usability pass for tablet and phone: wider tablet split, taller mobile 3D viewport, larger touch targets, safe-area horizontal padding, and more robust field/grid sizing.
- [ ] Exact Vercel production deployment commit and source/version reconciliation still need confirmation; do not infer the deployment SHA from the visible app version.
- [ ] Real-device/browser QA at phone/tablet breakpoints, including WebGL, touch orbit, offline startup and exports, remains pending.
- [ ] Geometry/export regression tests for per-glyph transforms remain pending.

Latest UI commit: `db7c67c6694bebf2972dcd1b69a55a066e1fc345`.

## 1. Goal

Improve the existing KRAX 3D Studio by integrating useful interaction patterns from LetraMaker without cloning its product or replacing KRAX's existing design, production, costing, quoting, settings, or PWA workflows.

The existing KRAX geometry and production pipeline remain the source of truth. UI improvements must call existing application state and geometry functions rather than introduce a parallel model.

## 2. Audit findings

### KRAX (live read-only UI audit, observed 2026-12-13)

- Single-page Turkish PWA with five main tabs: Tasarım, Üretim, Maliyet, Teklif, Ayarlar.
- Design workflow has seven stages: Metin, Stil, Ölçü & Renk, Gövde & Kasa, Kapak & LED, Dış Mekan, Saha.
- Existing controls include 22+ fonts, font/SVG/STL/3MF upload, dimensions, wall and face thickness, multi-colour modes, LED/body/face colours, and several construction presets.
- Existing interactive Three.js viewport includes camera presets/view cube, layer/LED/front-cover/day-night toggles, section/exploded views, dimensions, undo/reset, and fullscreen.
- Production area already exposes slicer, plate layout, printer profiles, STL/G-code/GLB/DXF, production bundles, assembly templates, camera/AR, and client preview.
- Cost and quote areas already include material/pricing configuration, BOM/cost breakdown, quote preview/PDF, job status and customer revision fields.
- Responsive CSS is already present: the design panel stacks below 768px, the 3D stage is height-adjusted on narrow portrait screens, the stage toolbar is horizontally scrollable, and the seven-step strip has horizontal scrolling. Direct 390×844 / 768×1024 browser resizing was unavailable, so exact phone/tablet behaviour still requires device verification.

### KRAX source repository (read-only inspection)

- The checked branch stores the app shell at root `index.html` and the Three.js model page at root `kanal3d.html`; `index.html` imports Three.js through `./js/three.module.js`.
- The 3D page already exposes construction parameters including cap styles, holes/channels, base/body/cap visibility, body/face/LED colours, profiles/patterns, cap material, cable exit, LED type/spacing, tabs/thicknesses, support structures, mounting, joints, screws, feet, font selection, STL/GLB/USDZ export and layer slicing.
- Vercel confirms the production alias krax-3d.vercel.app is served from ana commit d8eeb59707bed361928515613da83c2db582c22a (deployment dpl_1ecn5sXxucooDqed4zM78jUmV17T, READY). The working base feature/ui-ux-refresh is 19 commits ahead of ana and 0 behind; the integration branch was created from that base. The live UI shows v2.20.32 and the PWA cache is v105, while package.json still says v2.20.10. Treat the package version as stale metadata, not evidence that production is running the wrong source. The active source files are at repository root (index.html, kanal3d.html); the build script correctly falls back to the root when no public/index.html exists.

### LetraMaker (public UI audit)

- Text-to-SVG preview with width/height rulers, text input, Google Fonts, height and global spacing controls, SVG upload, and a separate vector Creator.
- Fourteen visible construction-style presets and a layer panel with visibility and colour controls.
- File actions (new/open/save/save-as), dark/light mode and a spherical-joint engineering tool with parameter controls and STL/JSON export.
- Per-character editing was not observed in the public UI; KRAX should treat this as a proposed differentiating capability, not a copied reference feature.
- Its WebGL canvas failed to initialize in the headless audit environment, so its actual 3D interaction could not be independently verified. Do not treat intended behaviour as confirmed.

## 3. Integration principles

1. Preserve all existing KRAX workflows and persisted user/project data.
2. Keep current geometry generation and export code as the authority; avoid duplicate geometry implementations.
3. Separate presentation from geometry/state logic. UI controls must map to explicit, validated model parameters.
4. Any new parameter must have safe defaults, units, bounds, validation, undo/redo behaviour, and backward-compatible project serialization.
5. Existing exports must remain byte-for-byte unaffected for unchanged designs where feasible; regression tests should compare geometry bounds and part counts.
6. No live Supabase schema/policy/storage/auth changes, no production deployment, no merge to `ana` without a separate review and approval.

## 4. Proposed feature mapping

| Area | KRAX integration |
|---|---|
| Studio workspace | Organize existing controls into compact icon rail, grouped cards and a persistent 3D viewport; retain the five main workflow tabs. |
| Text and vector input | Improve text/SVG drop zone, character count, live 2D outline preview and dimension rulers. Reuse existing fonts and upload paths. |
| Per-character editing (new) | Add selectable glyph/letter objects with individual position, scale, rotation, colour and spacing overrides. Keep a global-text mode as the default. |
| Typography | Add per-pair kerning/letter spacing and line spacing controls only where the current text-to-outline pipeline can preserve them in exported geometry. |
| Construction styles | Present existing KRAX styles as visual presets; map each preset to existing body/cap/LED parameters. Add new presets only after geometry and manufacturing validation. |
| Layers | Expose body, face/acrylic, back, LED and support components with visibility and colour controls, connected to the existing Three.js scene. |
| Engineering inspector | Group dimensions, tolerances, wall thickness, cap fit, tabs, holes, cable exit, LED spacing and joints with units and validation hints. |
| 3D stage | Improve camera/view controls, selected-part highlighting, section/exploded mode, dimension rulers and mobile touch affordances using the existing Three.js viewport. |
| Project workflow | Add clear new/open/save/save-as and unsaved-state affordances only after verifying existing persistence and project serialization. |
| Production bridge | Pass the exact same geometry/configuration to slicer, plate layout, assembly, costing and quote generation. |
| Responsive UI | Desktop: tool rail + central stage + inspector. Tablet: stage + collapsible inspector. Phone: stage + bottom tool groups/sheets. Validate at actual viewport sizes. |

## 5. Delivery phases

### Phase A — Source and behaviour baseline
- Confirmed: production is deployed from ana SHA d8eeb59707bed361928515613da83c2db582c22a; working base is 19 commits ahead and 0 behind. The package version metadata is stale and must be aligned separately after checking release/version conventions.
- Map current app shell, state store, viewer, slicer, cost and export functions.
- Test existing text changes through geometry, export, cost and quote without saving to production data.
- Desktop layout observed at ~1280×960. Phone/tablet direct viewport resize unavailable; CSS inspection confirms stack below 768px, scrollable toolbar/step strip, and mobile 3D height rules. Validate on actual devices before release.

### Phase B — UI shell (no geometry changes)
- [x] Apply initial responsive tablet/phone layout refinements and larger touch targets.
- [x] Preserve current tab navigation, existing control IDs/events and geometry code in this pass.
- [ ] Review icon/card grouping against the user's previously supplied UI reference.
- [ ] Add/verify keyboard focus and accessibility behaviour.
- [ ] Complete visual regression testing on phone, tablet and desktop.

### Phase C — Typography and letter selection
- Add live 2D outline/dimension preview.
- Introduce per-letter selection and transforms behind a feature flag.
- Serialize per-letter overrides compatibly; test duplicate letters, spaces, punctuation, Turkish characters and font fallback.

### Phase D — Geometry and layers
- Connect per-letter transforms to the existing geometry generator.
- Add component/layer visibility and colour controls.
- Validate wall thickness, cap fit, holes, joints, LED clearance and manifold/export integrity.
- Do not expose a new manufacturing preset until its exported parts pass tests.

### Phase E — Production integration
- Verify STL/3MF/GLB/DXF/G-code and assembly templates for the new glyph-level model.
- Ensure plate nesting, BOM, weight/time and costing consume the same final geometry.
- Verify quote/client preview matches the saved project version.

### Phase F — Device and release validation
- Test iPhone-sized, tablet-sized and desktop layouts, touch gestures, offline startup and service-worker cache updates.
- Run automated tests and manual regression.
- Present a change list, test evidence, known limitations and rollback plan before any production release.

## 6. Acceptance criteria

- Existing projects load without data loss or changed geometry when no new options are used.
- Global text editing continues to work as before.
- A selected letter can be independently moved/scaled/rotated/coloured without affecting other letters.
- The 3D viewport, dimensions and all production outputs reflect the same model state.
- Existing cost, quote and project flows remain functional.
- Phone/tablet controls are usable without horizontal overflow or blocked viewport.
- All new controls have labels, units, bounds, defaults and undo/reset behaviour.
- Tests pass; no live data changes or production deployment occur during branch development.

## 7. Open technical risks to resolve before coding

- Live deployment commit/version does not match the inspected package metadata.
- README references `public/` paths while the inspected branch has root-level `index.html` and `kanal3d.html`.
- The standalone Three.js page and the embedded viewport may have different state ownership; establish the actual message/state bridge before changing either.
- Per-letter geometry requires stable glyph segmentation and font metrics, including Turkish glyphs, kerning, holes/counters and SVG paths.
- Existing exports and slicer may assume a single text mesh or existing part naming; verify before introducing glyph-level objects.
- Existing project save/load format and offline cache versioning must be preserved.

## 8. Explicit non-goals for this phase

- No clone of LetraMaker.
- No replacement of KRAX's existing 3D/production engine.
- No destructive schema or data changes.
- No live Supabase changes.
- No merge to `ana`, pull request merge, or Vercel production deployment.

## 9. Implementation log

### Phase A — completed baseline
- Verified production Vercel deployment source commit and working branch ancestry.
- Mapped the live app shell, embedded Three.js iframe bridge (krax-update / krax-cmd postMessage), design state, per-letter colour controls, slicer/costing/export entry points.
- Confirmed the app uses root-level source files and the build script falls back to repository root when no public/index.html exists.
- Confirmed phone/tablet viewport resizing is not available in the browser audit; CSS evidence is recorded above and device verification remains open.

### Phase B — responsive/accessibility pass (implemented; device QA pending)
- Added touch-friendly horizontal scroll snapping to the existing stage toolbar and seven-step strip without changing navigation or geometry behaviour.
- Improved tablet/phone spacing, stage height, touch target sizes, safe-area padding and two-column field grids in the existing responsive shell.
- Added a visible keyboard focus outline and unique accessible labels for per-letter colour inputs, including repeated glyph positions.
- Direct viewport resizing to 390×844 / 768×1024 was unavailable; actual phone/tablet device validation remains open.

### Phase C — per-letter editor (implemented)
- Added a glyph selector for each text character, with individual X/Y offsets in millimetres, 50–150% scale, rotation from -180° to +180°, and selection highlighting in the 3D viewport. Added a per-letter total-depth override (10–200 mm) for the 3D preview. Glyph chips now support arrow-key navigation, Home/End, and roving keyboard focus.
- Transform, depth and colour settings are stored in the existing hidden form state, so current project snapshots, local persistence, job saves, undo/redo and JSON backup/restore include them without a database migration. Per-letter depth currently affects the 3D preview only; production files continue to use the global depth until export geometry is migrated and validated.
- Spaces are displayed but cannot be selected; adjust the following glyph's X position to control spacing.
- SVG/vector-logo mode deliberately disables glyph transforms because those sources are paths, not text glyph sequences; their existing geometry is preserved.
- The Three.js text segmentation stores a source character index on every shape. Multiple contours belonging to one glyph share the same index; spaces still advance the character index.
- Per-letter body, face and LED colour controls are available in the glyph editor. Colour arrays are stored with project state and sent to the 3D model; face meshes receive per-glyph materials and LED modules/COB/neon segments split at glyph bounds when overrides exist. Multi-contour glyphs (including dotted/Turkish characters) share the correct source-character colour.

### Phase D — shared geometry integration (code-level integration implemented; manufacturing QA pending)
- The 2D raster mask now draws transformed glyphs independently. Existing geometry measurement and raster-based production planning consume that same mask.
- The Three.js viewer applies matching per-glyph transforms to text shapes and rebuilds on live parameter updates from the parent app.
- Face meshes receive per-glyph materials; LED modules/COB/neon segments split at glyph bounds when per-letter LED overrides are used. Global LED mode remains unchanged when no overrides exist.
- Existing global text mode remains unchanged when all glyph transforms are at their defaults.
- Automated regression fixtures cover multi-contour Turkish glyph indexing, body/face/LED colour mapping, 2D mask drawing, 3D transform coordinates and inline-script syntax.
- Actual STL/DXF/G-code/3MF output comparisons, manifold/fit checks and visual QA remain open; do not treat those manufacturing outputs as validated yet.

### Verification status
- GitHub Actions run 49131268530 completed successfully: lettering regression checks and PWA build passed, including keyboard navigation in the per-letter editor.
- Latest Vercel preview is READY at https://krax-3d-nqc23tcaw-krax2.vercel.app for commit d5c804843e4c521ad8a9cbd874a2c8e04e3cb6ac. Preview is protected by Vercel Authentication; browser QA cannot inspect it without an authorized session, and deployment protection was not disabled.
- The working base feature/ui-ux-refresh is 19 commits ahead of ana and the integration branch inherits that base. Before any future merge, review and isolate unrelated base-branch changes; no merge or production deployment is authorized.
- Before a release candidate, increment APP_VERSION and the matching service-worker cache version together, then test offline/cache upgrade behaviour.

### Remaining lettering work before production acceptance
- Direct click-to-select/highlight a glyph in the 3D viewport is implemented. A tap/click on a 3D glyph selects it and opens the glyph inspector; pointer drags used for orbit rotation are ignored. The parent accepts the selection message only from the same-origin 3D iframe. Actual browser interaction QA remains pending.
- Per-letter depth, wall thickness, face thickness, construction profile, and independent part/export controls remain global. These require a per-glyph manufacturing model rather than just a preview transform.
- SVG/vector node editing is still separate from text glyph editing; the new transform panel is intentionally disabled for vector sources.
- Validate the generated LED segmentation and all physical outputs with actual browser QA and sample production files before accepting the feature for manufacturing.
