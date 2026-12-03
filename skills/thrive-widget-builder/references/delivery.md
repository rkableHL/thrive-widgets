# Delivery and installation

## Portable outputs

`npm run package` creates a runtime archive and an installable skill archive in `packages/`. The runtime root contains `loader.js`, `widgets/`, an inline alternative, `components.json`, `INSTALLATION.md` and a SHA256 manifest. Host that root unchanged under an immutable version URL.

The skill archive contains the `thrive-widget-builder/` directory. Install that directory into the environment's personal skills directory. Its `assets/widget-library/` is a complete source starter with tests, component metadata, examples, packaging tools and the matching runtime release. Treat it as a snapshot: copy it into a project before editing.

## CMS writes

Confirm exact microsite and page identity and whether an item is shared. Capture a complete timestamped backup of the current saved JavaScript/CSS and verify its hash before changing it. A rendered script or an older local mirror alone does not establish the current saved editor baseline. Compare again immediately before saving to avoid overwriting later edits.

Use consolidated Body Top Content JavaScript for library installation. Preserve unrelated code; deploy one version. For external hosting use the JavaScript bootstrap from the installation guide; for an inline proof paste the generated inline JS, not the external loader by itself. Keep CSS/JS out of editable component HTML.

The resource library HTML contains a fallback paragraph and `ds-resource-library` belongs in wrapper settings. Accordion HTML contains plain heading/answer groups and `ds-accordion` belongs in wrapper settings. Section titles remain separate native items. Verify raw saved content as well as the enhanced DOM.

Use the site's existing editor links and controls. Do not manufacture CMS keys or treat access to the main site as permission to modify another microsite. If Theme Builder is available, consult its CMS workflow references when the editor is unfamiliar; widget installation remains possible without that skill or WDS.

## Verify and roll back

Check the actual hosted JS/CSS content types and requests; a generated archive does not prove hosted delivery. Validate the target site's runtime DOM, keyboard behavior and audience results. Do not describe synthetic fixtures as live catalog/load results or focused screen-reader checks as full certification.

For rollback, compare the current saved source against the delivered version, then restore only the library installation/block or previous version URL. Preserve unrelated edits. Recheck the fallback content and other existing widget consumers. Keep complete backups and the release manifest in the customer project, not in the portable skill.
