import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import jsdom from 'jsdom';
const { JSDOM, requestInterceptor, VirtualConsole } = jsdom;
const companion = await readFile('src/editor/companion.js','utf8');
const runtime = Object.fromEntries(await Promise.all(['loader.js','widgets/accordion.js','widgets/accordion.css','widgets/resources.js','widgets/resources.css'].map(async p => [p,await readFile(`src/${p}`,'utf8')])));
const sample='<h3>Question one</h3><p>Answer one <a href="/help">Help</a></p><h3>Question two</h3><p>Answer two</p>';
async function until(check) { const end=Date.now()+5000; while(Date.now()<end) { if(check())return; await new Promise(r=>setTimeout(r,20)); } throw Error('Expected editor state did not appear'); }
async function fixture({wrapper='ds-accordion',html=sample}={}) {
  const warnings=[],requests=[];
  const interceptor=requestInterceptor(req=>{
    requests.push(req.url);
    if(req.url.endsWith('/editor/companion.js'))return new Response(companion,{headers:{'Content-Type':'text/javascript'}});
    if(req.url.endsWith('/editor-author.html'))return new Response(`<html><body contenteditable="true">${html}</body></html>`,{headers:{'Content-Type':'text/html'}});
    if(req.url.endsWith('/higherlogic/blank.htm'))return new Response('<html><head></head><body></body></html>',{headers:{'Content-Type':'text/html'}});
    const key=Object.keys(runtime).find(p=>req.url.endsWith('/assets/'+p));
    if(key)return new Response(runtime[key],{headers:{'Content-Type':key.endsWith('.css')?'text/css':'text/javascript'}});
    return new Response('/* companion CSS */',{headers:{'Content-Type':'text/css'}});
  });
  const log=new VirtualConsole(); log.on('warn',s=>warnings.push(s));
  const dom=new JSDOM(`<html><head><script defer src="https://assets.example/editor/companion.js"></script></head><body><label for="wrapper">CSS Wrapper Class Name</label><input id="wrapper" value="${wrapper}"><div role="dialog"><div id="wysiwyg-placeholder"><iframe title="Rich Text Area" src="/editor-author.html"></iframe></div></div></body></html>`,{url:'https://community.example/HigherLogic/Microsites/ContentEditList.aspx',runScripts:'dangerously',resources:{interceptors:[interceptor]},virtualConsole:log});
  await until(()=>dom.window.document.querySelector('[data-thrive-companion-panel]'));
  const d=dom.window.document,source=d.querySelector('iframe[title="Rich Text Area"]').contentDocument;
  return {dom,d,source,requests,warnings,preview:()=>d.querySelector('[data-thrive-companion-frame]')?.contentDocument};
}

test('preview uses the actual accordion module without changing the author document',async t=>{
  const f=await fixture();t.after(()=>f.dom.window.close());const original=f.source.body.innerHTML;
  await until(()=>f.preview()?.querySelectorAll('details').length===2);
  assert.equal(f.source.body.innerHTML,original);assert.equal(f.source.querySelectorAll('details').length,0);
  assert.equal(f.preview().querySelector('a').href,'https://community.example/help');
  assert(f.requests.some(u=>u.endsWith('/assets/widgets/accordion.js')));
  assert(!f.requests.some(u=>u.endsWith('/assets/widgets/resources.js')));
});
test('debounced editor updates refresh only the preview and surface incomplete questions',async t=>{
  const f=await fixture();t.after(()=>f.dom.window.close());await until(()=>f.preview()?.querySelectorAll('details').length===2);
  f.source.body.innerHTML='<h3>Changed question</h3><p>Changed answer</p>';
  await until(()=>f.preview()?.querySelector('summary')?.textContent==='Changed question');
  assert.equal(f.source.body.innerHTML,'<h3>Changed question</h3><p>Changed answer</p>');
  f.source.body.innerHTML='<h3>Unanswered</h3>';
  await until(()=>f.d.querySelector('[data-thrive-companion-guidance]').textContent.includes('Each question needs'));
  assert.equal(f.source.body.innerHTML,'<h3>Unanswered</h3>');
});
test('preview omits executable markup and editor attributes while preserving original source',async t=>{
  const f=await fixture();t.after(()=>f.dom.window.close());await until(()=>f.preview()?.querySelector('details'));
  const raw='<h3>Question</h3><p onclick="alert(1)" data-mce-style="x">Answer <a href="javascript:alert(1)">link</a><img src="data:image/png;base64,AAAA" alt="Sample"></p><script>window.previewUnexpected=true</script>';
  f.source.body.innerHTML=raw;
  await until(()=>f.preview()?.querySelector('summary')?.textContent==='Question');
  assert.equal(f.source.body.innerHTML,raw);assert.equal(f.preview().body.querySelectorAll('script').length,0);
  assert.equal(f.preview().defaultView.previewUnexpected,undefined);
  assert.equal(f.preview().querySelectorAll('[onclick],[data-mce-style],[href^="javascript:"]').length,0);
  assert.equal(f.preview().querySelector('img').alt,'Sample');
});
test('resource mode requires an explicit request and never edits wrapper settings',async t=>{
  const f=await fixture({wrapper:'ds-resource-library',html:'<p>Fallback copy</p>'});t.after(()=>f.dom.window.close());
  assert.equal(f.d.querySelector('[aria-label="Preview component"]').value,'resources');
  assert.match(f.d.querySelector('[data-thrive-companion-guidance]').textContent,/plain fallback paragraph/);
  assert(!f.requests.some(u=>u.endsWith('/assets/widgets/resources.js')));
  assert.equal(f.d.querySelector('#wrapper').value,'ds-resource-library');
  assert.equal(f.source.body.innerHTML,'<p>Fallback copy</p>');
});
test('hide detaches the panel; activation resumes without duplicate UI or source observers',async t=>{
  const f=await fixture();t.after(()=>f.dom.window.close());await until(()=>f.preview()?.querySelector('details'));
  [...f.d.querySelectorAll('button')].find(e=>e.textContent==='Hide preview').click();
  assert.equal(f.d.querySelectorAll('[data-thrive-companion-panel]').length,0);
  f.dom.window.ThriveWidgetEditorCompanion.activate();f.dom.window.ThriveWidgetEditorCompanion.activate();
  await until(()=>f.preview()?.querySelector('details'));
  assert.equal(f.d.querySelectorAll('[data-thrive-companion-panel]').length,1);
  assert.equal(f.source.querySelectorAll('details').length,0);
  f.d.querySelector('#wysiwyg-placeholder').remove();
  await until(()=>!f.d.querySelector('[data-thrive-companion-panel]'));
});
