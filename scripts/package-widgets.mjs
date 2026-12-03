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

// Deterministic store-only ZIPs avoid a platform-specific archiver or a runtime dependency.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function zip(files, folder) {
  const local = [], central = [];
  let offset = 0;
  for (const [path, bytes] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const name = Buffer.from(`${folder}/${path}`);
    const crc = crc32(bytes);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50); header.writeUInt16LE(20, 4); header.writeUInt16LE(0x800, 6);
    header.writeUInt16LE(0x21, 12); header.writeUInt32LE(crc, 14); header.writeUInt32LE(bytes.length, 18);
    header.writeUInt32LE(bytes.length, 22); header.writeUInt16LE(name.length, 26);
    local.push(header, name, bytes);
    const directory = Buffer.alloc(46);
    directory.writeUInt32LE(0x02014b50); directory.writeUInt16LE(20, 4); directory.writeUInt16LE(20, 6);
    directory.writeUInt16LE(0x800, 8); directory.writeUInt16LE(0x21, 14); directory.writeUInt32LE(crc, 16);
    directory.writeUInt32LE(bytes.length, 20); directory.writeUInt32LE(bytes.length, 24);
    directory.writeUInt16LE(name.length, 28); directory.writeUInt32LE(offset, 42);
    central.push(directory, name); offset += header.length + name.length + bytes.length;
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(files.size, 8); end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, directory, end]);
}

function verifyZip(bytes, expected, folder) {
  let offset = 0;
  const actual = new Map();
  while (bytes.readUInt32LE(offset) === 0x04034b50) {
    assert.equal(bytes.readUInt16LE(offset + 8), 0);
    const size = bytes.readUInt32LE(offset + 18), nameLength = bytes.readUInt16LE(offset + 26), extra = bytes.readUInt16LE(offset + 28);
    const name = bytes.subarray(offset + 30, offset + 30 + nameLength).toString();
    assert(name.startsWith(`${folder}/`) && !name.split('/').includes('..'));
    const start = offset + 30 + nameLength + extra, data = bytes.subarray(start, start + size);
    assert.equal(crc32(data), bytes.readUInt32LE(offset + 14));
    assert(!actual.has(name)); actual.set(name.slice(folder.length + 1), data); offset = start + size;
  }
  assert.equal(bytes.readUInt32LE(offset), 0x02014b50);
  assert.equal(bytes.readUInt32LE(bytes.length - 22), 0x06054b50);
  assert.equal(bytes.readUInt16LE(bytes.length - 12), expected.size);
  assert.equal(actual.size, expected.size);
  for (const [path, data] of expected) assert(actual.get(path)?.equals(data), `Archive missing or changed: ${path}`);
  const info = JSON.parse(actual.get('manifest.json'));
  assert.equal(Object.keys(info.files).length, actual.size - 1);
  for (const [path, infoFile] of Object.entries(info.files)) {
    assert.equal(actual.get(path)?.length, infoFile.bytes); assert.equal(sha(actual.get(path)), infoFile.sha256);
  }
}

const verifyOnly = process.argv.includes('--verify');
if (!verifyOnly) await mkdir(resolve(root, 'packages'), { recursive: true });
for (const [name, files, folder] of [[`thrive-widgets-${version}`, runtime, `thrive-widgets-${version}`], [`${skillName}-${version}`, skill, skillName]]) {
  const target = resolve(root, `packages/${name}.zip`);
  if (!verifyOnly) await writeFile(target, zip(files, folder));
  const bytes = await readFile(target);
  verifyZip(bytes, files, folder);
  console.log(`Verified ${relative(root, target)} (${files.size} files, SHA256 ${sha(bytes)})`);
}
