---
name: web-performance-optimization
description: "Optimize website and web application performance including loading speed, Core Web Vitals (LCP, INP/FID, CLS), Next.js bundle size, caching strategies, and NestJS/Prisma API latency for LightHuman LMS"
---

# Web Performance Optimization (LightHuman LMS)

## Overview

Help developers optimize website and web application performance to improve user experience, Core Web Vitals, bundle efficiency, and API latency. This skill provides a systematic workflow to measure, analyze, and improve loading speed and runtime responsiveness without weakening security, validation, or auth invariants.

## When to Use This Skill

- Use when a page or route is loading slowly
- Use when optimizing for Core Web Vitals (LCP, INP/FID, CLS)
- Use when reducing JavaScript bundle size or inspecting Next.js production chunks
- Use when improving Time to Interactive (TTI) or API response latency (TTFB)
- Use when optimizing images, fonts, and static assets
- Use when configuring caching headers or client data fetching patterns
- Use when debugging rendering, re-render, or database N+1 bottlenecks
- Use when preparing for performance audits

## How It Works

### Step 1: Measure Current Performance

Establish baseline metrics before changing code:
- Run Lighthouse / Chrome DevTools Performance audits
- Measure Core Web Vitals (LCP, INP/FID, CLS) and TTFB
- Inspect Next.js production bundle (`cd frontend && npm run build` — check `.next/` output)
- Analyze network waterfall (blocking scripts, waterfalls, redundant API calls)
- Profile slow queries or serialization overhead on the backend

### Step 2: Identify Issues

Analyze performance bottlenecks:
- Overloaded initial JavaScript chunks or accidental bundling
- Unoptimized images or missing dimensions causing layout shifts (CLS)
- Render-blocking fonts, CSS, or third-party scripts
- Slow server response times, unbounded `findMany()` queries, or N+1 Prisma queries
- Missing static asset caching headers or overly aggressive client refetching (no TanStack Query — manual `useEffect` pattern)
- Long main-thread tasks or unnecessary React re-renders

### Step 3: Prioritize Optimizations

Focus on high-impact improvements:
- Critical rendering path & initial chunk reduction
- Route-level code splitting (Next.js App Router auto-splits) and heavy-library dynamic imports
- Image, font, and CSS optimization
- Safe caching strategies (static CDN vs authenticated API boundaries)
- Query bounding, `select`/`include` projection, and memoization

### Step 4: Implement Optimizations

Apply improvements cleanly:
- Optimize assets (WebP/AVIF, explicit dimensions, non-blocking font loading)
- Dynamic imports for heavy libraries (if any) — load only when feature/route mounts
- Tune `apiFetch` call patterns — avoid duplicate calls in `useEffect`, use proper dependency arrays
- Add pagination/`take` limits and selective Prisma projections

### Step 5: Verify Improvements

Measure impact after changes:
- Re-run `cd frontend && npm run typecheck && npm run format:check && npm run build` and compare build output
- Re-run Lighthouse audits with mobile CPU/network throttling
- Check DevTools Network waterfall and backend query latency
- Confirm auth, role guards, validation, and progress invariants still work

## Optimization Patterns

### 1. Optimizing Core Web Vitals (LCP, INP/FID, CLS)

- **Targets:**
  - **LCP (Largest Contentful Paint):** < 2.5s
  - **INP (Interaction to Next Paint) / FID:** INP < 200ms (legacy FID < 100ms)
  - **CLS (Cumulative Layout Shift):** < 0.1
  - **TTFB (Time to First Byte):** < 600ms
- **Fix LCP:** Compress hero/brand images (< 200KB), prefer WebP/AVIF with `<picture>`, mark above-the-fold hero media with `loading="eager"` and `fetchpriority="high"`, and preload critical assets without render-blocking.
- **Fix INP / Main-Thread Blocking:** Keep initial JS minimal — Next.js 16 auto-splits by route; use dynamic `import()` for heavy tools (e.g., spreadsheets, rich pickers); avoid synchronous heavy work on click handlers; break long tasks.
- **Fix CLS:** Always set explicit `width`/`height` or CSS `aspect-ratio` on images/media, reserve async layout space with `TableSkeleton` or `animate-pulse` blocks, and keep `next/font` loading so fallback metrics match the real font.

```html
<!-- Modern image pattern -->
<picture>
  <source srcset="/hero.avif" type="image/avif" />
  <source srcset="/hero.webp" type="image/webp" />
  <img
    src="/hero.jpg"
    alt="Ảnh minh họa"
    width="1200"
    height="600"
    loading="eager"
    fetchpriority="high"
  />
</picture>
```

### 2. Reducing JavaScript Bundle Size (Next.js 16 + Turbopack)

- **Keep the initial entry lean:** Next.js App Router automatically code-splits by route. All pages are client components (`'use client'`) — ensure heavy libraries (if any) are dynamically imported.
- **Dynamic imports for heavy one-off dependencies:** The frontend has none today. Excel files are built in the backend (`xlsx`) and fetched with `apiDownloadFile`; keep it that way. A future chart or editor library should load only when its feature opens.
- **Selective imports & native APIs:** Prefer tree-shakeable ESM imports or native JS (`Set`, `Intl.DateTimeFormat`, `Intl.NumberFormat`) instead of heavy utility bundles.

```tsx
// Example: load a heavy panel only when it is opened
import dynamic from 'next/dynamic';

const HeavyChart = dynamic(() => import('./HeavyChart'), {
  loading: () => <div className="h-64 animate-pulse rounded-xl bg-subtle" />,
});
```

### 3. Image & Asset Optimization

- Convert heavy PNG/JPEG assets to WebP/AVIF where supported, with progressive/compressed fallbacks.
- Use responsive `srcset` + `sizes` and native `loading="lazy"` for below-the-fold images.
- Specify `width` and `height` (or CSS `aspect-ratio`) to eliminate layout shift.
- Next.js `Image` component (if used) handles optimization automatically; otherwise set immutable `Cache-Control` headers on static assets.

## Project Context & Guardrails (LightHuman LMS)

When optimizing performance in `E:\LMS-LightHuman`, align with the existing architecture and preserve every security/validation invariant:

- **Next.js Bundle & Splitting (`frontend/next.config.ts`, `frontend/src/app/`)**:
  - Next.js 16 App Router automatically code-splits by route. All pages are client components — ensure heavy libraries (if any) are dynamically imported via `next/dynamic` or `import()`.
  - No `React.lazy()` + `Suspense` needed — Next.js handles route-level splitting.
- **Theme Boot & Fonts (`frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`)**:
  - `Bricolage Grotesque` (headings), `Be Vietnam Pro` (text, controls and figures) via `next/font/google` in `layout.tsx` (self-hosted, `display: swap`, `latin` + `vietnamese` subsets). `Be Vietnam Pro` is not variable: each extra weight is another file, so keep to 400/500/600/700.
  - Tailwind v4 `@theme` tokens apply at build time — no runtime theme boot script needed.
  - Reuse `TableSkeleton` (`app/admin/_components/ui.tsx`) or `animate-pulse` blocks to reserve space during async loads.
- **Caching Boundaries (`frontend/next.config.ts`, `frontend/src/lib/api.ts`)**:
  - Next.js default immutable caching for hashed assets under `/_next/static/*`.
  - **Never** add public/shared HTTP caching headers to authenticated `/api/*` responses (risk of cross-user data leakage).
  - Client data fetching is manual `useEffect` + `apiFetch` (no TanStack Query) — avoid duplicate calls with proper `useEffect` dependency arrays and `reload` pattern from `EditorCtx`.
- **Backend Performance Without Weakening Security (`backend/src/`)**:
  - `SettingsService.getNumber/getBoolean` runs one query per call and has no cache: read a setting once per request, never inside a loop. There is no response compression in `main.ts`; add it at the proxy or in the app only after measuring.
  - `JwtStrategy.validate` reads the user on every request. That is deliberate (roles and locked accounts apply at once); do not cache it to save time.
  - Never disable or bypass `JwtAuthGuard`/`RolesGuard`, `ValidationPipe(whitelist: true)`, service-level data checks, soft-delete filters, `ProgressService.recalculateCourseAssignment()` invariant, training session `lockSession`/`rebalanceSeats` transaction.
  - Fix slow endpoints by bounding queries (`take`/pagination), projecting only needed fields via Prisma `select`/`include`, and avoiding N+1 loops.
- **Language**: Any user-facing loading states, empty states, added during optimization must be in **Vietnamese**; code comments are in **English**.

## Best Practices

### ✅ Do This
- **Measure First** — Establish baseline metrics and build output before optimizing
- **Keep Core Chunks Lean** — Leverage Next.js route splitting; dynamic import heavy libs
- **Bound Every Query** — Always paginate or cap Prisma `findMany` queries
- **Cache Safely** — Immutable cache for hashed static assets; private/in-memory for authenticated data
- **Test on Throttled Networks & Mobile** — Verify with Chrome DevTools 3G/4G + 4x CPU slowdown

### ❌ Don't Do This
- **Don't Optimize Blindly** — Profile before refactoring
- **Don't Bypass Security for Speed** — Never remove `@Roles`, `@Public`, `@CurrentUser`, `ValidationPipe(whitelist: true)`, DTO decorators, service-level data checks, soft-delete filters, progress recalc invariant, training session locks
- **Don't Public-Cache Authenticated Data** — Never set `Cache-Control: public` on user-specific API payloads
- **Don't Bundle Heavy Optional Deps in Main Chunk** — Keep heavy libs dynamically split
- **Don't Forget Image Dimensions** — Prevent CLS with explicit sizes or `aspect-ratio`

## Performance Checklist

### Frontend & Assets
- [ ] Next.js route-level code splitting works (check `.next/` build output)
- [ ] Heavy dependencies (if any) dynamically imported
- [ ] Images compressed, modern formats used where appropriate, dimensions specified
- [ ] Fonts still loaded through `next/font` with the `vietnamese` subset
- [ ] Static assets served with immutable cache headers (Next.js default)

### API, Queries & Runtime
- [ ] `apiFetch` calls in `useEffect` have correct dependency arrays (no duplicate fetches)
- [ ] Prisma `findMany` queries use `take`/pagination and selective `select`/`include` (no N+1)
- [ ] No `SettingsService` call inside a loop
- [ ] `ProgressService.recalculateCourseAssignment()` called at correct points

### Core Web Vitals
- [ ] LCP < 2.5s
- [ ] INP < 200ms (FID < 100ms)
- [ ] CLS < 0.1
- [ ] TTFB < 600ms

## Verification Commands (LightHuman LMS)

```bash
# Inspect frontend production build output
cd frontend && npm run typecheck && npm run format:check && npm run build

# Verify backend TypeScript cleanly
cd backend && npx tsc --noEmit && npx prisma validate

# Preview built frontend locally for Lighthouse / DevTools audits
cd frontend && npm run start
# (serves production build on port 3000)
```

## Related Skills

- `frontend-design` — Intentional UI structure, typography, and LightHuman LMS CSS tokens
- `senior-fullstack` — End-to-end architecture, Prisma queries, and security invariants
- `software-architecture` — Clean architecture, OOP, DDD patterns
- `code-reviewer` — Auditing diffs for performance regressions and correctness bugs

## Additional Resources

- [Web.dev Performance](https://web.dev/performance/)
- [Core Web Vitals](https://web.dev/vitals/)
- [Next.js Performance](https://nextjs.org/docs/app/building-your-application/optimizing)
- [MDN Performance Guide](https://developer.mozilla.org/en-US/docs/Web/Performance)

