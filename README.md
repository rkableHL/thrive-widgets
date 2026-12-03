# Thrive widgets

Standalone resource library and accordion for Higher Logic Thrive. No WDS runtime dependency.

Hosted releases: [rkablehl.github.io/thrive-widgets](https://rkablehl.github.io/thrive-widgets/).

Current shared loader: `https://rkablehl.github.io/thrive-widgets/0.4.1/loader.js`.

GitHub Pages publishes from the `main` branch's `/docs` folder. Each release directory contains fixed runtime assets and its SHA256 manifest. Keep existing release directories unchanged when publishing a new version.

Read [installation and component authoring](docs/INSTALLATION.md), replacing its example hosting URL with the current shared loader above. Run `npm ci`, `npm test`, `npm run build`, `npm run package` and `npm run verify:package`. Runtime archives and the skill archive are written to `packages/`. The skill templates live in `skills/thrive-widget-builder/`.

The resource library needs a real Thrive tenant/session for live data. The local example demonstrates accordion enhancement. Hosting and deployment are separate from building this project.

Optional editor companion: [live authoring demo](https://rkablehl.github.io/thrive-widgets/editor/0.1.0/) and [installation instructions](docs/EDITOR-COMPANION.md). Run `npm run build:editor` to build the unpacked staff extension and its ZIP. Native editor installation and integration testing require a user-installed extension.
