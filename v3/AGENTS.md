<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Page Transitions (Keep in Sync)

Direct loads of `/` and blog post routes (`/[tab]/[slug]`) run a lightweight pre-hydration WebGL reveal in `public/pt-init.js` so the heat-wave sweep starts before React/Next.js hydrates, while `components/interface/PageTransition.tsx` handles client-side transitions and other direct loads.

Whenever you change the heat-wave transition's visuals, timing, or mask behavior, update **both** files together:

- `components/interface/PageTransition.tsx`
- `public/pt-init.js`

Specifically keep these in sync across both files:

- GLSL shaders and heat-ramp colors (`VERTEX_SHADER` / `BLUR_SHADER` / `TRAIL_SHADER` / `COMPOSITE_SHADER` vs `VS` / `BS` / `TS` / `CS`)
- Sweep duration (`850ms`), easing, wave radius/amplitude, mask lag/feather, blur sigmas, DPR/field/trail scales, and idle cooldown (`950ms`)
- DOM mask rasterization (`drawScreenMask` / `drawMask`), including fixed opaque `<header>` occlusion clipping and cross-origin media fallback rendering
- Initial-load font wait timeout (`4000ms`) and the `window.__ptBootstrap` / `window.__ptProviderClaimedInitial` handoff contract

Whenever you modify `public/pt-init.js`, also bump its cache-busting query string (`/pt-init.js?v=...`) in both the `preload(...)` call and the `<script>` tag inside `components/interface/BlogPostRenderer.tsx` and `app/page.tsx`.
