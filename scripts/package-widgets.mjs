import { zip, verifyZip } from './lib-zip.mjs';
import { readFile, readdir, lstat, mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const version = pkg.version;
assert.match(version, /^\d+\.\d+\.\d+$/);
const skillName = 'thrive-widget-builder';
const skillRoot = `skills/${skillName}`;
const assetNames = ['loader.js', 'widgets/accordion.js', 'widgets/accordion.css', 'widgets/resources.js', 'widgets/resources.css'];
const sha = data => createHash('sha256').update(data).digest('hex');
const read = path => readFile(resolve(root, path));
const components = JSON.parse(await read('components/components.json'));
assert.equal(components.libraryVersion, version, 'Component catalog version must match package version');
assert.equal(components.wdsRequired, false);
assert.deepEqual(components.components.map(c => c.id).sort(), ['accordion', 'resources']);

// Packages can only contain the explicit public project roots below, never sandbox or prior packages.
async function tree(path) {
  const files = [];
  for (const entry of await readdir(resolve(root, path), { withFileTypes: true })) {
    const child = `${path}/${entry.name}`;
    const stat = await lstat(resolve(root, child));
    assert(!stat.isSymbolicLink(), `Do not package symbolic links: ${child}`);
    if (stat.isDirectory()) files.push(...await tree(child));
    else if (stat.isFile()) files.push(child);
  }
  return files.sort();
}

const runtime = new Map();
for (const path of assetNames) {
  const source = await read(`src/${path}`);
  const released = await read(`dist/${version}/${path}`);
  assert(source.equals(released), `Source differs from dist/${version}/${path}; build/version the release first`);
  runtime.set(path, released);
}
assert(runtime.get('loader.js').toString().includes(`version: "${version}"`), 'Loader version must match package');
runtime.set('components.json', await read('components/components.json'));
runtime.set('INSTALLATION.md', await read('docs/INSTALLATION.md'));
for (const path of ['examples/accordion-content.html', 'examples/resource-library-content.html']) runtime.set(path, await read(path));
const styleText = ['accordion', 'resources'].map(n => runtime.get(`widgets/${n}.css`).toString()).join('\n');
const inline = `${runtime.get('loader.js')}\n${['accordion', 'resources'].map(n => runtime.get(`widgets/${n}.js`).toString()).join('\n')}\n(function(){var style=document.createElement('style');style.textContent=${JSON.stringify(styleText)};document.head.appendChild(style);window.DSWidgets.scan();})();\n`;
runtime.set('body-top-inline.js', Buffer.from(inline));

const skill = new Map();
for (const path of await tree(skillRoot)) skill.set(relative(resolve(root, skillRoot), resolve(root, path)).replaceAll('\\', '/'), await read(path));
const starter = new Map();
const starterPaths = ['package.json', 'package-lock.json', 'components/components.json', 'docs/INSTALLATION.md',
  ...await tree('src'), ...await tree('tests'), ...await tree('scripts'), ...await tree('examples'), ...await tree(skillRoot)];
for (const path of starterPaths) starter.set(path, await read(path));
for (const path of assetNames) starter.set(`dist/${version}/${path}`, runtime.get(path));
starter.set('.gitignore', Buffer.from('node_modules/\npackages/\nsandbox/\n.npm-cache/\n'));
starter.set('README.md', Buffer.from(`# Thrive widget starter ${version}\n\nStandalone resource library and accordion. No WDS runtime dependency.\n\nRead [installation and component authoring](docs/INSTALLATION.md). Run npm ci, npm test, npm run build, npm run package and npm run verify:package. Runtime archives and the skill archive are written to packages/. The skill templates live in skills/thrive-widget-builder/.\n\nThe resource library needs a real Thrive tenant/session for live data. The local example demonstrates accordion enhancement. Hosting and deployment are separate from building this project.\n`));
for (const [path, bytes] of starter) skill.set(`assets/widget-library/${path}`, bytes);

function manifest(files, kind) {
  files.set('manifest.json', Buffer.from(JSON.stringify({ schemaVersion: 1, kind, version, wdsRequired: false,
    files: Object.fromEntries([...files].sort(([a], [b]) => a.localeCompare(b)).map(([path, bytes]) => [path, { bytes: bytes.length, sha256: sha(bytes) }]))
  }, null, 2) + '\n'));
}
manifest(runtime, 'runtime');
manifest(skill, 'skill');

const verifyOnly = process.argv.includes('--verify');
if (!verifyOnly) await mkdir(resolve(root, 'packages'), { recursive: true });
for (const [name, files, folder] of [[`thrive-widgets-${version}`, runtime, `thrive-widgets-${version}`], [`${skillName}-${version}`, skill, skillName]]) {
  const target = resolve(root, `packages/${name}.zip`);
  if (!verifyOnly) await writeFile(target, zip(files, folder));
  const bytes = await readFile(target);
  verifyZip(bytes, files, folder);
  console.log(`Verified ${relative(root, target)} (${files.size} files, SHA256 ${sha(bytes)})`);
}
