# Investigation report

**Question:** How is the Planner 5D web platform structured visually and functionally across its marketing portal, gallery, and interactive 2D/3D web floor-plan editor, so we can plan a clean-room React + Three.js implementation?

**Purpose:** Clean-room reverse engineering and architecture planning before building an original 2D/3D home design & floor-plan studio.

**Done when:** Multi-viewport captures, interactive states, editor workflow mapping, design token inventory, evidence-backed findings, and a phased Vite + React + Three.js architecture & build plan are complete.

## What we looked at

- https://planner5d.com
- https://planner5d.com/gallery
- https://planner5d.com/editor

## What we found

### Planner 5D is structured as a multi-surface web platform: (1) Marketing & Use-Case Portal (planner5d.com), (2) Community Gallery & Project Detail Pages (/gallery, /gallery/floorplans/*), (3) Auth-gated 2D/3D Web Editor (/editor redirects unauthenticated visitors to /auth/email), (4) Catalog/Shop (shop.planner5d.com), (5) AI Suite (/ai/floor-plan-to-3d-model, AI Studio, Copilot, Smart Wizard), and (6) Pro Presentation/Collaboration tools.

- **Confidence:** Seen it (observed)
- **Evidence:**
  - `ev_c7789a6a5206dd42fc6edd1c525f380f55e0af2e32f686f51cbea573f786747f` — Captured https://planner5d.com/: 3 screenshot(s), 275 outline items, 14 headings, 57 images, 164 links, 0 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\landing. (url=https://planner5d.com/, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\landing)
  - `ev_21edb705521d4bfc4909e6cf28a7c6e56b772276c365b5307194a1bfd2972837` — Captured https://planner5d.com/gallery: 2 screenshot(s), 330 outline items, 23 headings, 56 images, 284 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\gallery. (url=https://planner5d.com/gallery, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\gallery)
  - `ev_27c3f54206dff21c6afd9e3732b9f8e8c6d6ff5bc6366624a160b09788348455` — Captured https://planner5d.com/gallery/floorplans/ZSbPHZZ/floorplans-house-terrace-decor-3d: 1 screenshot(s), 193 outline items, 14 headings, 19 images, 207 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\project-detail. (url=https://planner5d.com/gallery/floorplans/ZSbPHZZ/floorplans-house-terrace-decor-3d, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\project-detail)
  - `ev_47f222f6388198deec036bdd52b4564a780a0c0a27f4ffd32b04b4142f638893` — Captured https://planner5d.com/auth/email: 2 screenshot(s), 13 outline items, 0 headings, 1 images, 4 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\editor. (url=https://planner5d.com/auth/email, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\editor)
  - `ev_280ea64be193aa87e05efb8a9c5dda41794253433f30c52e194c0eae79346015` — Captured https://planner5d.com/pro: 1 screenshot(s), 73 outline items, 13 headings, 7 images, 88 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pro. (url=https://planner5d.com/pro, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pro)

### Observed Clean-Room visual tokens use a high-key light canvas (#ffffff primary, #f3f3f3/#f7f7f7 surface sections), Albert Sans display + Open Sans UI typography (48/36/30/24/18/16/14/12px scale), black/charcoal ink (#000000/#2c2c2c) with muted #6d6d6d secondary copy, vibrant green primary accents (#25e459/#20bd57/#33b25c), pill CTAs (100px radius), and 16-24px rounded cards.

- **Confidence:** Seen it (observed)
- **Evidence:**
  - `ev_c7789a6a5206dd42fc6edd1c525f380f55e0af2e32f686f51cbea573f786747f` — Captured https://planner5d.com/: 3 screenshot(s), 275 outline items, 14 headings, 57 images, 164 links, 0 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\landing. (url=https://planner5d.com/, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\landing)
  - `ev_21edb705521d4bfc4909e6cf28a7c6e56b772276c365b5307194a1bfd2972837` — Captured https://planner5d.com/gallery: 2 screenshot(s), 330 outline items, 23 headings, 56 images, 284 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\gallery. (url=https://planner5d.com/gallery, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\gallery)
  - `ev_eaac4bd5237d8036db38599e02ca65b95acdd1841f99d6d3282138c6d02433b2` — Captured https://planner5d.com/pricing: 1 screenshot(s), 211 outline items, 9 headings, 68 images, 155 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pricing. (url=https://planner5d.com/pricing, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pricing)
  - `ev_b58f4694bbbeb628e34a5dc317283d1ffb7877f68bace62861eec15a3fc5b619` — Captured https://shop.planner5d.com/: 1 screenshot(s), 185 outline items, 26 headings, 45 images, 70 links, 0 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\catalog-shop. (url=https://shop.planner5d.com/, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\catalog-shop)

### The documented Web Editor geometry engine supports preset rooms, freehand/partition walls, curved (round) walls, corner splitting, per-wall thickness and independent wall height, per-room ceiling height and floor elevation, multi-floor stacking with inter-floor stairs, balconies, attics/roofs, background floor-plan image underlay, metric/imperial units, grid scaling, object snapping, ruler/distance measurement, room/object locking, and multi-object grouping.

- **Confidence:** Seen it (observed)
- **Evidence:**
  - `ev_f135fc208108d20f150f3ed1aaa221561dd009c798ef9429a1a71750f4846dc9` — Captured https://support.planner5d.com/en/collections/19637049-web-platform: 1 screenshot(s), 184 outline items, 8 headings, 5 images, 78 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-web-platform. (url=https://support.planner5d.com/en/collections/19637049-web-platform, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-web-platform)
  - `ev_85396ce4e9566c2d36740255bdc401eb609d26969028f20bf74ba43c723dd677` — Captured https://support.planner5d.com/en/collections/19373457-create-edit-projects: 1 screenshot(s), 89 outline items, 6 headings, 6 images, 31 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-create-edit. (url=https://support.planner5d.com/en/collections/19373457-create-edit-projects, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-create-edit)
  - `ev_694f6c4e800e4fbe7753c08c44eee820c552bebc54bc60c4ba134bbcf6ea1935` — Captured https://planner5d.com/use/floor-plan-software: 1 screenshot(s), 208 outline items, 18 headings, 15 images, 141 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\floor-plan-software. (url=https://planner5d.com/use/floor-plan-software, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\floor-plan-software)

### The catalog and customization subsystem organizes 8K-10K items across Furniture, Home Improvement, Home Decor, Outdoor, Flooring, Lighting, Appliances, and Windows; supports resizing, 2D and 3-axis 3D rotation, custom texture uploads, color palettes, texture copy (eyedropper), custom 3D model import (.obj/.fbx/.blend), and a live Budget Calculator / Shopping List.

- **Confidence:** Seen it (observed)
- **Evidence:**
  - `ev_b58f4694bbbeb628e34a5dc317283d1ffb7877f68bace62861eec15a3fc5b619` — Captured https://shop.planner5d.com/: 1 screenshot(s), 185 outline items, 26 headings, 45 images, 70 links, 0 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\catalog-shop. (url=https://shop.planner5d.com/, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\catalog-shop)
  - `ev_f135fc208108d20f150f3ed1aaa221561dd009c798ef9429a1a71750f4846dc9` — Captured https://support.planner5d.com/en/collections/19637049-web-platform: 1 screenshot(s), 184 outline items, 8 headings, 5 images, 78 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-web-platform. (url=https://support.planner5d.com/en/collections/19637049-web-platform, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-web-platform)
  - `ev_2f94a617334c2eed6c4268e91e12a7dcc46ba3dd1d8e2e4ee05fdf5dd2bb5c01` — Captured https://support.planner5d.com/en/collections/19635968-design-customize: 1 screenshot(s), 66 outline items, 3 headings, 6 images, 23 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-design-customize. (url=https://support.planner5d.com/en/collections/19635968-design-customize, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-design-customize)
  - `ev_eaac4bd5237d8036db38599e02ca65b95acdd1841f99d6d3282138c6d02433b2` — Captured https://planner5d.com/pricing: 1 screenshot(s), 211 outline items, 9 headings, 68 images, 155 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pricing. (url=https://planner5d.com/pricing, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pricing)

### 3D visualization and export workflows include synchronized 2D/3D switching, hide-roof and hide-walls-in-3D cutaway views, configurable sunlight and interior light toggles, HD/4K snapshot rendering, 360-degree panoramas, automated-camera 360-degree virtual walkthroughs, PDF floor-plan export, and CAD export.

- **Confidence:** Seen it (observed)
- **Evidence:**
  - `ev_17fc4ffeb74d1a02e43926a199a11248e43fb3e2917c071cf99d4344d3732d80` — Captured https://support.planner5d.com/en/collections/19635971-renders-exporting-project: 1 screenshot(s), 53 outline items, 1 headings, 6 images, 18 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-renders-export. (url=https://support.planner5d.com/en/collections/19635971-renders-exporting-project, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-renders-export)
  - `ev_9de0c7b783547e4511e3d25f2fb3fb93d92b86396d2b18e5c0ef057338600053` — Captured https://planner5d.com/pro/360walkthrough: 1 screenshot(s), 149 outline items, 13 headings, 10 images, 142 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\walkthrough. (url=https://planner5d.com/pro/360walkthrough, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\walkthrough)
  - `ev_280ea64be193aa87e05efb8a9c5dda41794253433f30c52e194c0eae79346015` — Captured https://planner5d.com/pro: 1 screenshot(s), 73 outline items, 13 headings, 7 images, 88 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pro. (url=https://planner5d.com/pro, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pro)
  - `ev_f135fc208108d20f150f3ed1aaa221561dd009c798ef9429a1a71750f4846dc9` — Captured https://support.planner5d.com/en/collections/19637049-web-platform: 1 screenshot(s), 184 outline items, 8 headings, 5 images, 78 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-web-platform. (url=https://support.planner5d.com/en/collections/19637049-web-platform, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-web-platform)

### Workspace & AI capabilities include Spaces/Folders project organization, duplicate/merge projects, deleted-item restoration, real-time multiplayer collaboration with view/comment/edit roles, in-project comments, moodboards, Upload-a-Plan (PNG/JPG/PDF/DXF/DWG to 3D), Smart Wizard auto-furnishing, AI Studio restyling, and AI Copilot.

- **Confidence:** Seen it (observed)
- **Evidence:**
  - `ev_aa3fb3944680d19da6c4b2f9faee8f93d856d5f687ad5d4cd1b9e70059351d38` — Captured https://planner5d.com/collaboration-tool: 1 screenshot(s), 161 outline items, 21 headings, 8 images, 128 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\collaboration. (url=https://planner5d.com/collaboration-tool, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\collaboration)
  - `ev_f135fc208108d20f150f3ed1aaa221561dd009c798ef9429a1a71750f4846dc9` — Captured https://support.planner5d.com/en/collections/19637049-web-platform: 1 screenshot(s), 184 outline items, 8 headings, 5 images, 78 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-web-platform. (url=https://support.planner5d.com/en/collections/19637049-web-platform, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-web-platform)
  - `ev_8ecebd943422ba8dbc862ce5f68eab7b6238d2c102b7468e86ca84de774a36b9` — Captured https://planner5d.com/ai/floor-plan-to-3d-model: 1 screenshot(s), 119 outline items, 7 headings, 3 images, 150 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\ai-floorplan. (url=https://planner5d.com/ai/floor-plan-to-3d-model, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\ai-floorplan)
  - `ev_eaac4bd5237d8036db38599e02ca65b95acdd1841f99d6d3282138c6d02433b2` — Captured https://planner5d.com/pricing: 1 screenshot(s), 211 outline items, 9 headings, 68 images, 155 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pricing. (url=https://planner5d.com/pricing, path=C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pricing)

## Open questions

- What are the exact signed-in pixel geometry, toolbar ordering, and floating inspector placements inside https://planner5d.com/editor? _(severity Medium, Open)_
  - would settle it: Optionally run `craft-anything-cli web-site-sign-in --url https://planner5d.com` with a user-owned account, then run web_site_capture and web_page_states_capture on https://planner5d.com/editor.

## How this was done

- **Mode:** Clean room (nothing inside the original was read)
- **Engines:** cdp
- **Limitations:**
  - A fresh private browser: pages behind a login show their signed-out state.
  - Clean room: only what a visitor sees was kept (screenshots, visible text, measured layout and styles); not the page's HTML, CSS rules, scripts, requests or errors.
  - One state of the page: menus, dialogs and content behind interactions are not opened.
  - Only the first controls found are opened, one at a time; menus inside menus and hover-only menus are not.

## Handoff

Clean-room Craft Anything study of Planner 5D is complete across 17 captured web surfaces (38 evidence records, 6 findings, 1 open unknown on signed-in editor chrome). Next: review and approve build scope & architecture blueprint before starting Phase 2 implementation in Vite + React + Three.js. Guardrails: keep 2D planar graph as single source of truth compiling deterministically to Three.js meshes; use original branding and procedural/parametric assets.

## Evidence ledger

- `ev_0277fb8c3e153fe9c2dbf1b0f6e25010a9bc36c991b9e727a745fcff0930ee47` **web_site_open** — Opened https://planner5d.com/: "Planner 5D: House Design Software | Home Design in 3D". (Seen it)
- `ev_c7789a6a5206dd42fc6edd1c525f380f55e0af2e32f686f51cbea573f786747f` **web_site_capture** — Captured https://planner5d.com/: 3 screenshot(s), 275 outline items, 14 headings, 57 images, 164 links, 0 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\landing. (Seen it)
- `ev_9f2cccd9cb46a7ee946f02fbb930b057a42abcd810e63b219e47e8ee24d32aa6` **web_page_states_capture** — https://planner5d.com/ has no menus, pop-ups, tabs or collapsed sections to open. (Seen it)
- `ev_ee196727510d13dcf0cc36a708a01d8fa483f6a88194eac10aface58ffde243f` **web_site_open** — Opened https://planner5d.com/gallery: "User's 3D Models Import and Project Downloads - Design Your Own House | Planner 5D". (Seen it)
- `ev_21edb705521d4bfc4909e6cf28a7c6e56b772276c365b5307194a1bfd2972837` **web_site_capture** — Captured https://planner5d.com/gallery: 2 screenshot(s), 330 outline items, 23 headings, 56 images, 284 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\gallery. (Seen it)
- `ev_4fcc157c3385c5d5e985c3d4db5ace80e8d26796c23a15a259995dba990ab68d` **web_site_open** — Opened https://planner5d.com/auth/email: "Create your dream home now @Planner5d". (Seen it)
- `ev_47f222f6388198deec036bdd52b4564a780a0c0a27f4ffd32b04b4142f638893` **web_site_capture** — Captured https://planner5d.com/auth/email: 2 screenshot(s), 13 outline items, 0 headings, 1 images, 4 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\editor. (Seen it)
- `ev_1d2aac6115ca6bfb419bb7dfdbb4268f228ccbe8d1620a4088882f3e07337b1e` **web_page_states_capture** — https://planner5d.com/auth/email has no menus, pop-ups, tabs or collapsed sections to open. (Seen it)
- `ev_1895d73bb6539e569e9a973070272146ad415e5a1d6bba9a56b6a5f39c637eda` **web_site_open** — Opened https://planner5d.com/gallery/floorplans/ZSbPHZZ/floorplans-house-terrace-decor-3d: "Create your dream home now @Planner5d". (Seen it)
- `ev_27c3f54206dff21c6afd9e3732b9f8e8c6d6ff5bc6366624a160b09788348455` **web_site_capture** — Captured https://planner5d.com/gallery/floorplans/ZSbPHZZ/floorplans-house-terrace-decor-3d: 1 screenshot(s), 193 outline items, 14 headings, 19 images, 207 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\project-detail. (Seen it)
- `ev_1d47efb9738e7f99dddc8bf4cc27ce5cf334a6a11d12fd26b5fd4d354c8e6300` **web_page_states_capture** — https://planner5d.com/gallery/floorplans/ZSbPHZZ/floorplans-house-terrace-decor-3d has no menus, pop-ups, tabs or collapsed sections to open. (Seen it)
- `ev_4f78a4928b2b791d59838564bfe4eb8e16d3bad6c8c713f3ec0a8ac9018ca9bb` **web_site_open** — Opened https://planner5d.com/use/floor-plan-software: "Floor Plan Software | Design 2D & 3D Layouts with Ease". (Seen it)
- `ev_694f6c4e800e4fbe7753c08c44eee820c552bebc54bc60c4ba134bbcf6ea1935` **web_site_capture** — Captured https://planner5d.com/use/floor-plan-software: 1 screenshot(s), 208 outline items, 18 headings, 15 images, 141 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\floor-plan-software. (Seen it)
- `ev_91f0604a676fa24478bf6e11400d7ab5eccd7ad9fbace7cc9b655fbb550ca697` **web_site_open** — Opened https://planner5d.com/pro: "Interior Design Software Solutions for Industry Professionals". (Seen it)
- `ev_280ea64be193aa87e05efb8a9c5dda41794253433f30c52e194c0eae79346015` **web_site_capture** — Captured https://planner5d.com/pro: 1 screenshot(s), 73 outline items, 13 headings, 7 images, 88 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pro. (Seen it)
- `ev_21e45a87c0b64beb7d3738ffb8cd1b316aed7bcd5e073dbcd784420096aa2f86` **web_site_open** — Opened https://planner5d.com/ai/floor-plan-to-3d-model: "Floor Plan to 3D Model Converter – Create Realistic 3D Home Designs". (Seen it)
- `ev_8ecebd943422ba8dbc862ce5f68eab7b6238d2c102b7468e86ca84de774a36b9` **web_site_capture** — Captured https://planner5d.com/ai/floor-plan-to-3d-model: 1 screenshot(s), 119 outline items, 7 headings, 3 images, 150 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\ai-floorplan. (Seen it)
- `ev_ae1d18447780d02a0fdbdc2f9390b3b900e04642d2d3c19e69c8c8cf8a8c750c` **web_site_open** — Opened https://planner5d.com/pricing: "Pricing". (Seen it)
- `ev_eaac4bd5237d8036db38599e02ca65b95acdd1841f99d6d3282138c6d02433b2` **web_site_capture** — Captured https://planner5d.com/pricing: 1 screenshot(s), 211 outline items, 9 headings, 68 images, 155 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\pricing. (Seen it)
- `ev_75934565d8f44c2ab1c1ca9573892d2a246cad0b37f3509762fd44cbe71dbba4` **web_site_open** — Opened https://planner5d.com/404: "Create your dream home now @Planner5d". (Seen it)
- `ev_40f4c11c8cac1bdd8be195938d4d92df1202f72bf68ecebba03159d55210b164` **web_site_capture** — Captured https://planner5d.com/404: 1 screenshot(s), 101 outline items, 1 headings, 2 images, 154 links, 2 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\viewer-3d. (Seen it)
- `ev_b46cc2b52799828b85647d50e5405ff4bce8cb4c64e485ef59db5dba202d7acd` **web_page_states_capture** — https://planner5d.com/404 has no menus, pop-ups, tabs or collapsed sections to open. (Seen it)
- `ev_c381f8893c00154ef8c2924380f92d432bf8e1fa3c6413a7bbdfc4eb26803993` **web_site_open** — Opened https://shop.planner5d.com/: "Online Furniture Store | Buy Quality Furniture at Planner 5D". (Seen it)
- `ev_b58f4694bbbeb628e34a5dc317283d1ffb7877f68bace62861eec15a3fc5b619` **web_site_capture** — Captured https://shop.planner5d.com/: 1 screenshot(s), 185 outline items, 26 headings, 45 images, 70 links, 0 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\catalog-shop. (Seen it)
- `ev_c4ca0d48edc9182bd1b8b9629e078a4103d9696491533617f38f60516ff3960d` **web_site_open** — Opened https://support.planner5d.com/en/: "Home | Planner 5D Help Center". (Seen it)
- `ev_6324fecb2ec21871742eff62e4ca6a24edbf0300b3e14fe2a13a13b5787a69e6` **web_site_capture** — Captured https://support.planner5d.com/en/: 1 screenshot(s), 63 outline items, 1 headings, 17 images, 19 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\support-docs. (Seen it)
- `ev_c49170b9554e96af618b1cb76ff23d7078779c8b1630186d062adf30bb38f9d2` **web_site_open** — Opened https://planner5d.com/pro/360walkthrough: "Professional 360° Virtual Walkthroughs for Interior Design". (Seen it)
- `ev_9de0c7b783547e4511e3d25f2fb3fb93d92b86396d2b18e5c0ef057338600053` **web_site_capture** — Captured https://planner5d.com/pro/360walkthrough: 1 screenshot(s), 149 outline items, 13 headings, 10 images, 142 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\walkthrough. (Seen it)
- `ev_d4319a4ad5bce8208ad7e8049dcf67e6b14be942ba3eb7a147de7f79a7aab6ee` **web_site_open** — Opened https://planner5d.com/collaboration-tool: "Planner 5D Collaboration Tool | Real-Time Interior Design Collaboration". (Seen it)
- `ev_aa3fb3944680d19da6c4b2f9faee8f93d856d5f687ad5d4cd1b9e70059351d38` **web_site_capture** — Captured https://planner5d.com/collaboration-tool: 1 screenshot(s), 161 outline items, 21 headings, 8 images, 128 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\collaboration. (Seen it)
- `ev_372ed8789a438511f074569677a26eb7be87bb3d83d48ee8917a9dff1c851a28` **web_site_open** — Opened https://support.planner5d.com/en/collections/19373457-create-edit-projects: "Create & Edit Projects | Planner 5D Help Center". (Seen it)
- `ev_85396ce4e9566c2d36740255bdc401eb609d26969028f20bf74ba43c723dd677` **web_site_capture** — Captured https://support.planner5d.com/en/collections/19373457-create-edit-projects: 1 screenshot(s), 89 outline items, 6 headings, 6 images, 31 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-create-edit. (Seen it)
- `ev_312d1b2b8f25ecda64f645a42e4113ebb9a9495ea523f0c51103cc6b624868a2` **web_site_open** — Opened https://support.planner5d.com/en/collections/19635968-design-customize: "Design & Customize | Planner 5D Help Center". (Seen it)
- `ev_2f94a617334c2eed6c4268e91e12a7dcc46ba3dd1d8e2e4ee05fdf5dd2bb5c01` **web_site_capture** — Captured https://support.planner5d.com/en/collections/19635968-design-customize: 1 screenshot(s), 66 outline items, 3 headings, 6 images, 23 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-design-customize. (Seen it)
- `ev_48d074add9f5d1acd165d24ba1df6c67873983635118db64dc62b8018cf58e95` **web_site_open** — Opened https://support.planner5d.com/en/collections/19635971-renders-exporting-project: "Renders & Exporting Project | Planner 5D Help Center". (Seen it)
- `ev_17fc4ffeb74d1a02e43926a199a11248e43fb3e2917c071cf99d4344d3732d80` **web_site_capture** — Captured https://support.planner5d.com/en/collections/19635971-renders-exporting-project: 1 screenshot(s), 53 outline items, 1 headings, 6 images, 18 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-renders-export. (Seen it)
- `ev_9820cacf3bd888a183a3ff3415d0130582d5dd009197d1ea74e67aa78adc523e` **web_site_open** — Opened https://support.planner5d.com/en/collections/19637049-web-platform: "Web platform | Planner 5D Help Center". (Seen it)
- `ev_f135fc208108d20f150f3ed1aaa221561dd009c798ef9429a1a71750f4846dc9` **web_site_capture** — Captured https://support.planner5d.com/en/collections/19637049-web-platform: 1 screenshot(s), 184 outline items, 8 headings, 5 images, 78 links, 1 forms → C:\Users\moham\Documents\ChatGPT\FloorPlanner 2\study\captures\docs-web-platform. (Seen it)

