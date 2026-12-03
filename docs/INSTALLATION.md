# Thrive widgets 0.4.1

The resource library and accordion run without WDS, jQuery or another native content widget. Existing site CSS variables and fonts are consumed when present; standalone defaults cover missing variables.

## Choose delivery

Use the runtime ZIP for deployment. It contains `loader.js`, `widgets/`, `body-top-inline.js`, `components.json`, editable content examples and `manifest.json` (file SHA256 hashes). Use Node 24 or newer for the source project's build/tests; browsers do not need Node or npm packages.

**Hosted:** Upload the complete runtime folder to HTTPS static hosting under a versioned URL. Keep `widgets/` beside `loader.js`; preserve filenames and paths. Verify the host returns JavaScript/CSS with the correct content type, and that the site's policy allows loading those assets. Hosting is not configured by this package. A Media Library URL must be tested before treating it as executable asset hosting.

In the microsite's consolidated **Body Top Content > JavaScript** item, add the following JavaScript once, replacing the example URL with your actual hosted loader URL:

```javascript
(function () {
  var script = document.createElement('script');
  script.src = 'https://YOUR-ASSET-HOST/thrive-widgets/0.4.1/loader.js';
  script.async = true;
  document.head.appendChild(script);
})();
```

This editor field accepts JavaScript, so do not include script tags there. When installing through an HTML document's head instead, a deferred external script tag is appropriate. Install only one version; duplicate-loader protection retains the first installed version, it does not upgrade it in place.

**Inline alternative:** Paste the complete generated `body-top-inline.js` into that JavaScript item instead of the hosted bootstrap. It includes both modules and styles, so it does not lazy-download assets. Pasting only the external `loader.js` inline will not give it an asset base URL.

Before replacing an existing installation, back up and compare its full current saved source. Preserve unrelated scripts. Hosting/deployment changes are separate from building these files locally.

## Add a resource library

1. Add a native HTML content item and put `ds-resource-library` in **CSS Wrapper Class Name**.
2. Copy the plain paragraph from `examples/resource-library-content.html` into its editable HTML content. Keep the section heading in a separate native item.
3. Publish the authorized page and verify results in the intended member and guest audiences.

The widget requests 12 native indexed LibraryEntry records per page using the visitor's existing session. Search, sorting and community/library/file-type facets run against the native server endpoint. Filter dialogs render at most 20 options per page. Search is debounced, stale requests are canceled, and loading uses accessible static placeholders and reduced-motion-aware transitions.

Scope is all libraries visible to that account across the tenant, not automatically just the microsite community. There are no supported wrapper attributes for scope, page size or text yet. Native indexing may delay new records. This internal HTML contract and its English count parser require regression checks after platform updates. Returned native detail links may use a different microsite's route.

If the native endpoint is unavailable or returns a login/error page, the widget reports an error and offers retry. The saved paragraph remains fallback content; no hidden native library widget is needed. A standalone local preview cannot query another tenant's session; validate real data on the target site.

## Add an accordion

1. Add a native HTML item with **CSS Wrapper Class Name** `ds-accordion`.
2. Copy `examples/accordion-content.html` as a starting point. Each question uses the same heading level (h3 in the example), followed by its answer paragraphs, links or images.
3. Keep the overall section title in a separate native item. Lower-level headings inside answers are supported.

Questions become native `details`/`summary` disclosures, each independently openable with pointer, Enter or Space. Introductions remain above them. Invalid/incomplete groups stay readable without enhancement. Links and images remain ordinary editable content. Without scripts, the original questions and answers remain visible.

## Appearance

Both components inherit site typography. Resource tokens map to existing site text, surface, primary/link, gray, radius and weight variables with standalone fallbacks. Custom resource overrides belong on `.ds-resource-library .ds-resources` after the component CSS; the panel defines its own token values, so ancestor-only overrides may not win.

Accordion properties can be set on its wrapper:

```css
.ds-accordion {
  --ds-accordion-border: var(--hl-bs--gray-300, #c5cbd1);
  --ds-accordion-focus: var(--hl-bs--link, #185abc);
  --ds-accordion-padding: 1rem;
}
```

Confirm actual focus/hover/selected contrast and mobile wrapping after applying site variables. No WDS styles or runtime modules are installed by this package.

## Verify, maintain and restore

Check asset requests, multiple widget instances, late content insertion, missing assets, keyboard operation and 320px reflow. For the resource library also check loading/error/empty states, filter dialog focus, search/pagination and representative member/guest records. The existing tests cover mocked large totals/options, not native server capacity. Full accessibility certification and a broad screen-reader matrix remain outside this package's verification.

For source work run `npm ci`, `npm test`, `npm run build`, `npm run package`, then `npm run verify:package`. Release archives are allowlisted; tenant backups and diagnostics are excluded. Runtime source changes require a new version; keep old release directories unchanged. Restore the previous loader URL or captured installation block after comparing the current saved source, then recheck affected pages.
