import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
const release = 'dist/0.4.1';
await mkdir(`${release}/widgets`, { recursive: true });
await mkdir('sandbox', { recursive: true });
for (const path of ['loader.js', 'widgets/accordion.js', 'widgets/accordion.css', 'widgets/resources.js', 'widgets/resources.css']) {
  await copyFile(`src/${path}`, `${release}/${path}`);
}
// Inline CMS proof uses the identical sources, with no hosting dependency.
// Production consumers use the external release directory and lazy asset loading.
const loader = await readFile('src/loader.js', 'utf8');
const widgets = await Promise.all(['accordion', 'resources'].map(async name => ({
  js: await readFile(`src/widgets/${name}.js`, 'utf8'),
  css: await readFile(`src/widgets/${name}.css`, 'utf8')
})));
// Queue the loader scan so registered inline modules are ready even when installed after DOM ready.
const bundle = `${loader}\n${widgets.map(w => w.js).join('\n')}\n(function(){var style=document.createElement('style');style.textContent=${JSON.stringify(widgets.map(w => w.css).join('\n'))};document.head.appendChild(style);window.DSWidgets.scan();})();\n`;
await writeFile('sandbox/body-top-inline.js', bundle);
console.log(`Built ${release} and sandbox/body-top-inline.js`);



