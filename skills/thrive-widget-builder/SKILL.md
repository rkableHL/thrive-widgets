---
name: thrive-widget-builder
description: Build, package, install, and maintain reusable Higher Logic Thrive widgets using a shared class-triggered loader, editable native HTML, and site CSS variables. Use for widget functionality such as resource libraries and accordions; use Theme Builder for site appearance and Page Builder for page composition.
---

# Thrive Widget Builder

Build standalone widgets for Higher Logic Thrive. Keep WDS integration deferred: no WDS imports, runtime calls or source edits. Consuming existing site CSS variables with independent fallbacks is supported.

## Start with the component contract

Read [references/components.md](references/components.md) when selecting or revising the resource library or accordion. The skill package includes a portable development project at `assets/widget-library/`; copy it into the current customer/project workspace before editing it. Do not edit the installed starter as a customer working copy.

Existing project sources take precedence over the bundled snapshot. Inspect its component catalog, package version and loader registry before copying files or adding a second implementation. The package's `components/components.json` identifies both initial components and their assets. Keep tenant-specific routes, identities, backups and test observations in that tenant's project, outside the reusable skill and release archives.

## Authoring and runtime

- Assign the component trigger through the native CMS **CSS Wrapper Class Name** field. Save only ordinary editable headings, paragraphs, links and images in an HTML item. Generate controls, wrappers and ARIA at runtime; preserve readable fallback content.
- Keep section titles as independent native content items, using Name or Title and its display setting. For an accordion, question headings belong inside the editable answer content; the overall section title stays separate.
- Load one library version once from consolidated microsite **Body Top Content > JavaScript**. The loader discovers `.ds-accordion` and `.ds-resource-library`, loads only required JS/CSS and handles late CMS insertion. Register implementations through `DSWidgets.register`; preserve duplicate-install protection and content-replacement behavior.
- Keep component styles scoped. Prefer inherited typography and verified site variables, then scoped component properties with standalone defaults. Inspect the deployed cascade and contrast; a site's variable values are not automatically suitable for every role. Do not restyle global elements to fix a widget.
- For data widgets, keep requests in the visitor's own session and preserve native record visibility. Render text and native destinations without inserting returned executable markup. A data adapter is a separate contract from a card's presentation; do not silently swap it while styling.

Read [references/development.md](references/development.md) for lifecycle, data adapter, styling and verification details. Native endpoint support and large-record performance must be verified for the target tenant; mock tests do not establish platform capacity.

## Install and release

Read [references/delivery.md](references/delivery.md) before packaging or modifying a CMS installation. Confirm the exact authorized microsite; do not infer it from tenant login. Capture the complete current saved CSS/JavaScript in a separate timestamped project backup and verify it before changing an existing item. Compare the saved source again before saving and preserve unrelated code.

Use the bundled project's installation guide for external hosting or a generated inline bundle. Do not paste a script tag into a JavaScript-only field. Do not assume a Media Library serves executable JavaScript with the needed content type; validate the chosen hosting path. No hosting account is required to build or test the package locally.

Run the relevant tests, build the release and verify the packaged manifest. State what was tested locally versus on the deployed site. For a data widget, include actual member/guest checks when access is available. For interaction changes, check keyboard behavior, focus, loading/empty/error states, reduced motion and a representative screen reader. Retain gaps instead of claiming a full accessibility audit.

Deliver the versioned assets, wrapper/content instructions, configuration limits, verification evidence and rollback path. Packaging does not authorize publishing to another site. Keep WDS reconsideration a later explicit task.
