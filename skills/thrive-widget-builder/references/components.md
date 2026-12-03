# Initial components

The portable project at `assets/widget-library/` contains both source and runtime release 0.4.1. Its `components/components.json` is the machine-readable catalog; `docs/INSTALLATION.md` gives author installation steps. Run project commands from that copied project's root.

## Resource library

- Wrapper: `ds-resource-library` on one native HTML item. Content: a plain fallback paragraph; example in `examples/resource-library-content.html`. No hidden native library widget is required.
- Registration: `resources`; assets: `widgets/resources.js` and `widgets/resources.css` relative to the hosted loader.
- Adapter: same-origin GET `/higherlogic/ui/mvc/common/facetedsearch/searchpartial`. Uses the current visitor's session, native LibraryEntry scope, indexed text, facets, counts, sorting and 12 records per page. It is an internal HTML response contract with an English count parser. Native indexing delays and platform updates affect it.
- Scope is all tenant libraries visible to the account, not automatically just the microsite community. Wrapper attributes do not currently configure scope or page size. Change and test the adapter explicitly if different scope is requested.
- Search: 300 ms debounce, Enter submits, IME-aware; abort/sequence protection and a 30-second request timeout. Update skeletons wait 160 ms; static placeholders are hidden from assistive technology while status and busy state report progress. Transitions respect reduced-motion preference.
- Filters: searchable native dialogs, 120 ms local filter debounce and at most 20 option buttons per page. `aria-expanded` tracks open/close; Escape restores trigger focus. Do not add duplicate Enter/Space handlers to native buttons.
- Styling: inherited fonts; scoped properties consume `--ui-*`, `--hl-bs--*`, `--border-radius-*` and `--font-weight-*` when present. No WDS runtime dependency. Override properties on `.ds-resource-library .ds-resources` after its component stylesheet; declaring a value only on an ancestor can lose to the panel's own token definitions.
- Verification snapshot: automated bounds/requests/loading/error/filter tests, focused Narrator/Edge operation and 320px reflow were exercised on the original staging prototype. Large totals/options were also tested with synthetic responses. Repeat target-tenant checks; these results do not establish another tenant's visibility or live catalog capacity.

## Accordion

- Wrapper: `ds-accordion` on one native HTML item. The loader locates its `.HtmlContent`. Keep editable content as heading/answer groups, as in `examples/accordion-content.html`.
- Registration: `accordion`; assets: `widgets/accordion.js` and `widgets/accordion.css` relative to the hosted loader.
- The first h2–h6 level defines all question boundaries. Following nodes become that question's answer until the next heading of that same level. Introductions stay visible; lower-level answer headings, links and images are retained.
- The runtime validates all groups before moving nodes. Blank questions, interactive/image question headings or missing answers leave that item's source readable. Do not use the first question heading level for the separate section title.
- Native `details`/`summary` supplies keyboard and expanded state. Items open independently; no exclusive-open option or custom animation is implemented.
- Wrapper-level `--ds-accordion-*` properties control border, color, background, padding, focus and heading weight. It inherits site text styling and has standalone defaults. No site API, WDS module or jQuery dependency.
- Automated coverage includes multiple instances, lazy downloads, duplicate loader, late insertion, content replacement, preservation and failed-asset fallback. Pointer/keyboard operation was checked on the original prototype. Do not call that a full screen-reader matrix.
