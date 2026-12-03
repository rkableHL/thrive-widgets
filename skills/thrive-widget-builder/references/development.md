# Development decisions

## Locate the implementation

In an existing widget project, use its `src/loader.js`, `src/widgets/`, `tests/` and component catalog. For a new project copy `assets/widget-library/` from this skill, then run `npm ci`, `npm test`, `npm run build`. The starter includes the packager and skill templates so a later maintainer can regenerate a matching package.

The loader derives asset URLs from its own external script URL and keeps a registry of selectors and relative files. Multiple instances share asset promises; `WeakMap` instance state and a batched `MutationObserver` avoid duplicate enhancement. The resource library mounts directly on its wrapper; accordion enhancement targets the wrapper's `.HtmlContent`. Keep this distinction when adding components.

Asset failure keeps author content readable and emits a console warning. A failed instance is not retried endlessly; reload after fixing the asset. Module mounting should preserve the loader's `{valid()}` lifecycle contract. Inspect CMS replacement behavior before adding observers inside an individual component.

## Data and rendering

Maintain the resource library's current search adapter unless an adapter change is explicitly part of the task. Do not replace server paging with a full catalog preload. Keep request cancellation and stale-response guards even if an endpoint is fast in a small fixture. Keep counts, native categories and date semantics honest; different endpoints can have different exclusions and ordering.

Use session-specific responses. A successful request alone does not establish visibility: compare known public/member/restricted fixtures with native detail access in independent audiences. Do not infer that every item associated with a restricted community has the same item-level visibility. Keep tenant findings out of this reusable starter.

The resource parser uses a detached document to extract data, then creates cards with text and same-origin native links. An unexpected login/HTML response must stay an error, not become a successful empty catalog. Preserve fallback content when the adapter fails.

## Appearance and accessibility

Use site variables as inputs, not as a WDS dependency. Provide scoped defaults when the variables are absent. Keep fonts inherited and icons independent of icon fonts. Verify actual hover, focus and selected-state contrast after mapping site colors. Document where overrides must load relative to lazy component CSS.

Use native controls first. Keep filter dialogs named, search fields labeled, option states announced and focus restored. Record skeletons as decorative, report loading/results separately and avoid repeated shimmer. Preserve reduced-motion behavior. Real screen-reader checks supplement DOM assertions; report which browser/mode was actually exercised.

## Validation

Run `npm test` for runtime behavior. The tests include a mocked 100,000-record total with bounded cards and 500 searchable facet options. They measure client behavior under mocks, not server load or the completeness of native permission rules. Run meaningful extra checks only for changed or unresolved behavior.

Use `npm run package` to produce both archives, then `npm run verify:package` to verify archive contents, hashes and exact source/runtime agreement. Never include sandbox backups, node_modules, tenant exports, browser state or local diagnostics in a release. The packager uses an explicit file allowlist.

For changed JS/CSS, back up original source before editing. Keep previous release directories unchanged. A runtime change needs a new library version in package metadata, loader and build target before packaging; packaging-only work may retain the existing runtime version.
