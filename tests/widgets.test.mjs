import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import jsdom from 'jsdom';
const { JSDOM, requestInterceptor, VirtualConsole } = jsdom;
const loader = await readFile('src/loader.js', 'utf8');
const accordion = await readFile('src/widgets/accordion.js', 'utf8');
const wrap = (html) => `<div class="ContentItemHtml ds-accordion"><div class="HtmlContent">${html}</div></div>`;
const sample = '<h3>Question</h3><p>Answer <a href="/member">Join</a></p><h3>Second</h3><p>Another answer</p>';
const tick = () => new Promise(r => setTimeout(r, 35));
async function fixture(html, { fail, initial = true } = {}) {
  const requests = [];
  const warnings = [];
  const interceptor = requestInterceptor(request => {
      const url = request.url;
      requests.push(url);
      if (url.endsWith('/loader.js')) return new Response(loader, { headers: { 'Content-Type': 'text/javascript' } });
      if (fail && url.endsWith(fail)) return new Response('Unavailable', { status: 404 });
      if (url.endsWith('/accordion.js')) return new Response(accordion, { headers: { 'Content-Type': 'text/javascript' } });
      return new Response('/* fixture CSS */', { headers: { 'Content-Type': 'text/css' } });
  });
  const console = new VirtualConsole();
  console.on('warn', text => warnings.push(text));
  const dom = new JSDOM(`<!doctype html><head>${initial ? '<script src="https://assets.example/0.1.0/loader.js"></script>' : ''}</head><body>${html}</body>`, {
    url: 'https://site.example/home', runScripts: 'dangerously', resources: { interceptors: [interceptor] }, virtualConsole: console
  });
  await tick();
  return { dom, window: dom.window, document: dom.window.document, requests, warnings };
}

test('loads script and CSS once for multiple instances; retains source nodes and destinations', async t => {
  const f = await fixture(wrap(sample) + wrap(sample)); t.after(() => f.window.close());
  assert.equal(f.document.querySelectorAll('details').length, 4);
  assert.equal(f.requests.filter(u => u.endsWith('/accordion.js')).length, 1);
  assert.equal(f.requests.filter(u => u.endsWith('/accordion.css')).length, 1);
  assert.equal(f.document.querySelector('details a').getAttribute('href'), '/member');
  const first = f.document.querySelector('details');
  first.open = true;
  f.window.DSWidgets.scan(); await tick();
  assert.equal(f.document.querySelector('details'), first);
  assert.equal(first.open, true);
});

test('does not fetch widget assets on pages without matching wrappers', async t => {
  const f = await fixture('<p>Ordinary page</p>'); t.after(() => f.window.close());
  assert.equal(f.requests.length, 1);
});

test('discovers late widgets and reinitializes after CMS content replacement', async t => {
  const f = await fixture(''); t.after(() => f.window.close());
  f.document.body.insertAdjacentHTML('beforeend', wrap(sample)); await tick(); await tick();
  assert.equal(f.document.querySelectorAll('details').length, 2);
  f.document.querySelector('.HtmlContent').innerHTML = '<h3>Updated</h3><p>New answer</p>'; await tick(); await tick();
  assert.equal(f.document.querySelectorAll('details').length, 1);
  assert.equal(f.document.querySelector('summary').textContent, 'Updated');
});

test('keeps introductions, nested answer headings and images; incomplete content stays readable', async t => {
  const f = await fixture(wrap('<p>Introduction</p><h3>Question</h3><h4>Answer detail</h4><p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Example"></p>') + wrap('<h3>Incomplete</h3>'));
  t.after(() => f.window.close());
  assert.equal(f.document.querySelector('.HtmlContent').firstElementChild.textContent, 'Introduction');
  assert.equal(f.document.querySelector('details h4').textContent, 'Answer detail');
  assert.equal(f.document.querySelector('details img').alt, 'Example');
  assert.equal(f.document.querySelectorAll('details').length, 1);
  assert.equal(f.document.querySelectorAll('.HtmlContent')[1].innerHTML, '<h3>Incomplete</h3>');
});

test('failed asset leaves content untouched, including when module registers before CSS fails', async t => {
  const f = await fixture(wrap(sample), { fail: '/accordion.css' }); t.after(() => f.window.close());
  assert.equal(f.document.querySelectorAll('details').length, 0);
  assert.equal(f.document.querySelector('.HtmlContent').innerHTML, sample);
  f.document.body.insertAdjacentHTML('beforeend', wrap(sample)); await tick(); await tick();
  assert.equal(f.document.querySelectorAll('details').length, 0);
  assert.ok(f.warnings.length);
});

test('duplicate loader does not reinitialize or duplicate downloads', async t => {
  const f = await fixture(wrap(sample)); t.after(() => f.window.close());
  const api = f.window.DSWidgets;
  const script = f.document.createElement('script'); script.textContent = loader; f.document.head.append(script); await tick();
  assert.equal(f.window.DSWidgets, api);
  assert.equal(f.document.querySelectorAll('details').length, 2);
  assert.equal(f.requests.length, 3);
});
