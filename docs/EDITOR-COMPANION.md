# Thrive Widget Preview — editor companion 0.1.0

This optional staff tool adds a live preview beside the native Thrive HTML editor. It uses the existing 0.4.1 widget implementation, operates on a separate copy and never changes the author's HTML, wrapper settings or Save/Publish actions. It is independent of WDS.

Page Designer does not load the microsite's Body Top widget loader. No supported custom editor-script hook was found in the inspected source or staging editor, so this prototype uses a click-activated Manifest V3 browser extension. No platform files or site settings need changing. The extension requests `activeTab` and `scripting`, runs on a Thrive Page Designer tab when clicked and has no persistent host permissions. Bundled widget files are exposed as static preview assets; no remote executable code is downloaded by the extension.

## Install for a staff test

1. Download and extract the editor companion ZIP, or run `npm run build:editor` and use `packages/thrive-widget-editor-0.1.0/`.
2. In Chrome or Edge extension management, enable Developer mode and choose **Load unpacked**. Select the extracted directory containing `manifest.json`. This installation step is performed by the user; managed browsers may require IT to permit it.
3. Open the authorized Thrive Page Designer tab and click the **Thrive Widget Preview** extension action. Open the HTML item's Edit dialog. Repeat activation after navigating away or reloading the editor.
4. The panel detects `ds-accordion` or `ds-resource-library` from the selected item's CSS Wrapper Class Name field. You can change the preview component manually; that does not change the CMS field.

## Authoring behavior

Accordion: use the same h2–h6 level for each question, followed by answer paragraphs, links or images. The preview updates after a 220ms pause and provides guidance for missing headings or answers. Native disclosures can be opened independently. Keep the overall section title in a separate native item.

Resource library: keep a fallback paragraph. Choose **Load resource preview** to request records in the current site's session. The public demo deliberately disables this button because it is not a Thrive tenant. Existing record visibility, filters and index behavior still apply.

The panel uses the editor's fonts and available site variables. Exact fonts and page-level theme rules can differ in the native page, so use Thrive's Save → Preview for the final page review. Source Code dialog edits reach the companion after that dialog applies them back to the rich-text editor.

Closing the HTML dialog removes its preview. Hide preview stops the companion; click the extension action again to resume. The main editor's source is never replaced with generated disclosure/card markup. Scripts and editor-only attributes are omitted from the preview copy. Save and Cancel continue to belong to Thrive.

## Files and validation

Source: `src/editor/`. Build command: `npm run build:editor`. Generated hosted demo/assets: `docs/editor/0.1.0/`; unpacked extension: `packages/thrive-widget-editor-0.1.0/`. The build copies fixed widget assets from `dist/0.4.1/` and records their SHA256 hashes. Existing frontend release files are unchanged.

Run `npm test` for the companion and widget regressions. Tests cover a live clone using the real module, source preservation, debounced updates, author guidance, omitted executable markup, explicit resource loading, duplicate activation and dialog cleanup. Native editor integration still requires the extension to be loaded and tested in a real browser; a public demo or DOM test does not establish that deployment result.
