# Hugo to SvelteKit Static Migration Design

**Status:** Approved by the user on 2 August 2026

## Goal

Migrate Orbit Akademik from Hugo to SvelteKit with `@sveltejs/adapter-static`. Preserve the current appearance, content, routes, responsive behavior, accessibility, and browser features. Remove the Hugo toolchain and replace DOM string rendering with focused Svelte components and typed state.

The production site must remain a static site. It must not require a database, server runtime, external content API, UI framework, or third-party font service.

## Approved Direction

The user selected build-time catalog loading. SvelteKit will import and validate the course, AI context, prompt, profile, navigation, and Model Podium JSON before prerendering. The browser will not fetch the three catalog files after page load.

The migration will use a full Svelte component architecture. It will not retain the existing global event delegation and `innerHTML` renderers as the application layer. The implementation will preserve existing class names and important element IDs so the current CSS and behavior tests remain useful.

## Technical Baseline

- Node.js 22.12 or newer
- Svelte 5.56.8
- SvelteKit 2.70.2
- `@sveltejs/adapter-static` 3.0.10
- Vite 8.2.0
- TypeScript 6.0.3
- npm with a committed lockfile
- Playwright 1.62.1 and Axe Playwright 4.12.1 for browser checks

The implementation must pin these versions in `package.json`. A future upgrade requires a separate dependency review.

## Site Architecture

SvelteKit will prerender each route with SSR enabled. The root layout will render the shared header, ambient background, footer, mobile navigation, dialogs, toast region, theme bootstrap, and global keyboard shortcuts.

The site contains two document routes:

| Route | Content |
| --- | --- |
| `/` | Hero, AI Context, Prompt Lab, Model Podium, and Tersimpan |
| `/mata-kuliah/` | Course catalog |

The root layout will export `prerender = true` and `trailingSlash = 'always'`. The static adapter will write pages and assets to `build/` with strict route checks. The project will not create an SPA fallback.

`BASE_PATH` will support a GitHub Pages project path such as `/orbit-akademik`. Local development and root-domain deployment will use an empty base path. Components will use SvelteKit path helpers instead of hard-coded root-relative links.

`SITE_URL` will supply the verified production origin and optional base path for canonical, Open Graph, Twitter, sitemap, and robots output. An example-domain value will produce `noindex, nofollow`. A production value will produce `index, follow`.

## Source Layout

The migration will create these responsibility boundaries:

```text
src/
├── app.html
├── app.css
├── lib/
│   ├── actions/
│   │   ├── model-tooltip.ts
│   │   ├── scroll-spy.ts
│   │   └── spotlight.ts
│   ├── components/
│   │   ├── catalog/
│   │   ├── dialogs/
│   │   ├── layout/
│   │   ├── sections/
│   │   └── ui/
│   ├── data/
│   ├── state/
│   ├── types/
│   └── utils/
└── routes/
    ├── +layout.svelte
    ├── +layout.ts
    ├── +error.svelte
    ├── +page.svelte
    ├── +page.ts
    ├── mata-kuliah/
    │   ├── +page.svelte
    │   └── +page.ts
    ├── robots.txt/+server.ts
    └── sitemap.xml/+server.ts
```

`static/` will contain the favicon, social image, and local font files. The project will keep font licenses in the repository but outside the deployed static directory. Vite will hash application CSS and JavaScript.

## Data Model and Validation

The project will move all JSON source files into `src/lib/data/` and import them through one typed catalog module. The module will expose immutable arrays and lookup maps for courses, contexts, prompts, models, navigation, and profile data.

The existing JSON schemas and semantic checks will remain part of `npm run validate`. The validator will reject duplicate IDs, unsupported accents or provider icons, invalid prompt variables, malformed URLs, invalid navigation targets, invalid podium ranks, and missing required fields. `npm run build` will run validation first.

The home and course routes will receive build-time data. The prerendered HTML will contain meaningful headings, summaries, links, and catalog entries. A `<noscript>` catalog will expose full course, context, and prompt content when JavaScript is disabled.

## Component Boundaries

The root layout will own:

- `Header`, `MobileNav`, `Footer`, and `Ambient`
- `DialogHost`, `GlobalSearchDialog`, `ClearLocalDialog`, and `ToastHost`
- Palette initialization and global shortcuts
- SvelteKit navigation transitions

The home page will compose `Hero`, `ContextCatalog`, `PromptCatalog`, `ModelPodium`, and `SavedCollection`. The course route will render `CourseCatalog`.

Catalog components will share `CatalogToolbar`, `CategoryFilters`, and small UI primitives. Each catalog will own its query, active filter, and visible count. Cards will receive typed data and event callbacks. Svelte will render text through normal interpolation; the application will not inject catalog strings with `innerHTML`.

`EntityDialog` will provide the native `<dialog>` shell. `CourseDetail`, `ContextDetail`, and `PromptBuilder` will render entity-specific content. Updating a favorite from Prompt Builder must preserve field values and focus.

The implementation will keep the current inline SVG icon paths. It will not add an icon package.

## State and Browser Storage

The application will keep global state small:

- `collection.svelte.ts` will own favorites, recent items, storage sanitization, and the merged saved list.
- `theme.svelte.ts` will own the active palette and the legacy theme migration.
- `toast.svelte.ts` will own the current toast message and timer.

The URL will remain the source of truth for the active entity dialog. The application will not duplicate dialog identity in a separate modal store.

Storage contracts:

| Key | Contract |
| --- | --- |
| `orbit-favorites` | Unique valid `type:id` keys, maximum 200 |
| `orbit-recent` | Unique valid `type:id` keys, newest first, maximum 8 |
| `orbit-palette` | `lime`, `cyan`, `violet`, or `coral` |
| `orbit-theme` | Legacy migration: `dark` to `lime`, `light` to `cyan` |

Malformed JSON, blocked storage, or unknown entity IDs must not stop the site. Prompt Builder fields will remain in memory and will not enter browser storage.

## URL and Navigation Contracts

Entity dialogs will retain these deep links:

- `?course=course-001`
- `?context=context-001`
- `?prompt=prompt-004`

If a URL contains more than one entity parameter, the application will use course, then context, then prompt. Opening a dialog will push history. Closing it will remove its entity parameter with replace history while preserving unrelated parameters and the hash. Browser back and forward actions will synchronize the dialog. The application will remove an unknown entity ID from the URL.

The mobile navigation will preserve scroll-spy behavior around 40 percent of the viewport. It will activate the final section near the document bottom and restore initial hashes after fonts and layout settle.

The global search will keep `Ctrl+K`, `Cmd+K`, and `/` shortcuts. It will search all three catalogs, cap results at nine, and use the existing curated result set for an empty query. Opening the dialog will clear both the rendered query and the input value.

SvelteKit client navigation will use `onNavigate` with `document.startViewTransition` when the browser supports it. Other browsers will use the existing short CSS fallback. Reduced-motion users will receive no transition animation.

## Catalog Behavior

The course catalog will render all matching courses and filter by semester. It will not paginate.

Context and prompt catalogs will:

- Order featured items before other items.
- Combine category filtering and normalized text search.
- Show four items at first and add four per load-more action.
- Show `Semua` plus the four categories with the highest counts.
- Sort equal category counts with the `id-ID` locale.
- Place remaining categories in `Lainnya` and promote an active overflow category into the visible row.

Prompt Builder will extract unique `{{variable_name}}` tokens. It will render textarea controls for the existing long-value keyword set and input controls for other variables. The preview will update as the user types. Reset will clear all fields. Copy will use the Clipboard API and retain the textarea fallback.

## Model Podium

The visual will keep three ranked models and at least three audience models. Native popover attributes will expose tooltip content without custom JavaScript where supported. A Svelte action will provide the current fallback behavior and viewport positioning.

Hover and focus will show a tooltip. Click or touch will pin it. A repeated click, outside click, or Escape will close it. The action will pause motion when the section leaves the viewport or the document becomes hidden. Reduced-motion settings will disable motion.

## Visual Fidelity and Performance

The migration will import the existing stylesheet as one global `src/app.css` file during the parity phase. This choice preserves cascade order, selector specificity, and responsive behavior. The implementation may split CSS only after route screenshots match.

The migration will preserve these breakpoints and layout rules:

| Width | Required behavior |
| --- | --- |
| Below 375 px | One-column context and prompt catalogs |
| 375 to 599.98 px | Two compact columns with hidden snippets |
| 600 to 1179 px | Two context and prompt columns |
| 768 px and wider | Split hero layout and full search control |
| 1024 px and wider | Desktop navigation and three-column course grid |
| 1180 px and wider | Four context and prompt columns |

The course grid will preserve the first and fifth card spans. Model audience silhouettes will retain 12, 8, and 7-column variants at the existing boundaries.

Safe cleanup may remove selectors and custom properties that no template, component, or script uses. The implementation will cap Manrope weights at 800, add a visible search focus ring, and limit hover transforms to hover-capable devices.

The spotlight action will read geometry before writing CSS variables and will batch pointer updates with `requestAnimationFrame`. It will cache surface bounds and invalidate them on pointer entry, resize, and scroll. Each Svelte action and observer will return cleanup code so client navigation cannot multiply listeners.

The implementation will preserve the four dark palettes, ambient noise, blur, backdrop filters, theme ripple, and podium motion. Performance changes must not remove visible effects. The implementation may use `content-visibility` only if anchor, scroll-spy, and screenshot tests show no change.

## Metadata and Static Files

Each route will emit:

- An Indonesian page title and description
- An absolute canonical URL with a trailing slash
- Open Graph and Twitter large-image metadata
- `og:type=profile` on the home page and `website` on the course page
- Person JSON-LD built from profile data
- `sameAs` entries only for enabled external HTTPS contacts

The site will include `favicon.svg`, `og-image.png`, `robots.txt`, and `sitemap.xml`. The application will load Manrope and JetBrains Mono from local WOFF2 files. A small theme bootstrap in `app.html` will run before CSS paint to prevent a palette flash.

## Error Handling

Content schema or semantic failures will stop the build and name the invalid file and field. The static adapter strict check will stop the build if a route cannot prerender.

Runtime code will recover from unavailable localStorage and clipboard APIs. It will ignore invalid saved keys. It will remove invalid entity query values without reloading. External course and file actions will accept only safe `https:` URLs; missing URLs will trigger the existing toast message.

The project will ship a styled prerendered 404 page. Native dialogs will keep browser focus management, Escape handling, backdrop behavior, and body scroll locking.

## Testing and Acceptance Criteria

The migration must pass these commands:

```bash
npm ci
npm run validate
npm run check
npm test
npm run build
npm run validate:build
npm run test:e2e
```

Unit tests will cover prompt variables, normalized search, category layout, entity routes, storage sanitization, saved-list merging, theme migration, scroll-spy calculations, and tooltip positioning.

Playwright will cover both routes, deep links, browser history, filter and search combinations, load-more behavior, favorites and recent items, Prompt Builder, global shortcuts, theme persistence, responsive layouts, no-JavaScript fallback, keyboard navigation, reduced motion, and Axe checks.

The final validation will inspect widths from 320 through 1440 pixels, confirm no horizontal overflow, and capture screenshots for both routes and dialogs for visual inspection. DOM geometry checks will protect the responsive grid, card spans, header modes, mobile navigation, and dialog bounds. The report will include raw and gzip sizes for HTML, CSS, JavaScript, fonts, and images. The migration must not add any production dependency beyond Svelte and the SvelteKit runtime.

## Deployment

The GitHub Pages workflow will remove Hugo setup. It will install Node, run validation and tests, build with the repository-aware base path and production site URL, validate `build/`, run Playwright against the build, and upload the static artifact.

The README will document local development, JSON editing, validation, production build, generic static hosting, root-domain deployment, and GitHub Pages project deployment.

## Out of Scope

- Content redesign or copy changes
- A CMS, database, authentication, analytics, or server API
- Dynamic catalog updates without a rebuild
- A light theme
- New routes or new catalog features
- Replacement of the current provider logos or portrait illustration

## Completion Definition

The migration is complete when the project no longer requires Hugo, `npm run build` creates a deployable `build/` directory, all automated checks pass, and the rendered site retains the current visual and behavioral contracts on desktop and mobile.
