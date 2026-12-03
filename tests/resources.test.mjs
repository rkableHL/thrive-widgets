import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import jsdom from 'jsdom';
const source=await readFile('src/widgets/resources.js','utf8');
const pause=(ms=25)=>new Promise(r=>setTimeout(r,ms));
function response(total=20,title='Native resource') {return `<div id="FacetedSearch_fixture"><span id="ResultCount">${total} results found</span><input id="facet" data-facet-propertyname="CommunityKey" data-value="community-a"><label for="facet">Community A (20)</label>${Array.from({length:Math.min(total,12)},(_,i)=>`<div id="FacetedSearchResult-${i+1}"><h3><a href="/viewdocument/${i}">${title} ${i}</a></h3><p class="match-block">Description &lt;script&gt;no execution&lt;/script&gt;</p><div class="meta-content"><a title="Community A">View Community</a></div></div>`).join('')}</div>`;}
async function fixture(handler=async()=>({ok:true,text:async()=>response()})) {
  const dom=new jsdom.JSDOM('<div class="ds-resource-library"><p>Editable fallback</p></div>',{url:'https://community.example/sandbox',runScripts:'outside-only'});let mount,requests=[];
  // jsdom has no modal top layer; focus containment and Escape are checked live.
  dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new dom.window.Event('close'));};
  dom.window.DSWidgets={register:(name,api)=>{mount=api.mount;}};
  dom.window.fetch=(url,options)=>{requests.push({url,options});return handler(url,options,requests.length);};
  dom.window.eval(source);const root=dom.window.document.querySelector('.ds-resource-library');mount(root);await pause();return {window:dom.window,document:dom.window.document,root,requests};
}
test('requests one server page with session credentials and safely renders text',async t=>{
 const f=await fixture();t.after(()=>f.window.close());const u=new URL(f.requests[0].url,'https://community.example');
 assert.equal(u.searchParams.get('itemstodisplay'),'12');assert.equal(u.searchParams.get('rf'),'^ObjectType:LibraryEntry^');assert.equal(u.searchParams.get('p'),'1');assert.equal(f.requests[0].options.credentials,'same-origin');assert.equal(f.requests.length,1);assert.equal(f.document.querySelectorAll('.ds-resource-card').length,12);assert.equal(f.root.querySelector('p').hidden,true);assert.equal(f.root.querySelector('script'),null);
});
test('debounces text, sends filters and page to server, moves page focus to status',async t=>{
 const f=await fixture();t.after(()=>f.window.close());let search=f.document.querySelector('input');
 for(const value of ['t','te','test']) {search.value=value;search.dispatchEvent(new f.window.Event('input'));}
 assert.equal(f.requests.length,1);await pause(350);assert.equal(f.requests.length,2);assert.equal(new URL(f.requests[1].url,'https://community.example').searchParams.get('s'),'test');
 const community=f.document.querySelector('.ds-filter-trigger');community.click();f.document.querySelector('.ds-filter-options button').click();await pause();assert.match(new URL(f.requests.at(-1).url,'https://community.example').searchParams.get('rf'),/CommunityKey:community-a/);
 f.document.querySelectorAll('.ds-resources-pagination button')[1].click();await pause();assert.equal(new URL(f.requests.at(-1).url,'https://community.example').searchParams.get('p'),'2');assert.equal(f.document.activeElement,f.document.querySelector('.ds-resources-status'));
});

test('hundreds of facets stay in data, searchable choices are bounded and paged',async t=>{
 const facets=Array.from({length:500},(_,i)=>`<input id="f-${i}" data-facet-propertyname="CommunityKey" data-value="group-${i}"><label for="f-${i}">Community ${i} (1)</label>`).join('');
 const f=await fixture(async()=>({ok:true,text:async()=>response().replace('<span id="ResultCount">',facets+'<span id="ResultCount">')}));t.after(()=>f.window.close());const d=f.document,trigger=d.querySelector('.ds-filter-trigger'),dialog=d.querySelector('dialog');
 assert.equal(d.querySelectorAll('.ds-filter-options button').length,0);assert.equal(trigger.getAttribute('aria-expanded'),'false');trigger.click();assert.equal(dialog.open,true);assert.equal(trigger.getAttribute('aria-expanded'),'true');assert.equal(d.activeElement,dialog.querySelector('input'));assert.equal(dialog.querySelectorAll('.ds-filter-options button').length,20);
 assert.match(dialog.querySelector('[role=status]').textContent,/1–20 of 501/);dialog.querySelector('.ds-filter-pages button:last-child').click();assert.match(dialog.querySelector('[role=status]').textContent,/21–40 of 501/);assert.equal(d.activeElement,dialog.querySelector('[role=status]'));
 const find=dialog.querySelector('input');find.value='community 499';find.dispatchEvent(new f.window.Event('input'));await pause(150);assert.equal(dialog.querySelectorAll('.ds-filter-options button').length,1);dialog.querySelector('.ds-filter-options button').click();await pause();assert.equal(dialog.open,false);assert.equal(trigger.getAttribute('aria-expanded'),'false');assert.equal(d.activeElement,trigger);assert.match(trigger.getAttribute('aria-label'),/Community 499/);assert.match(new URL(f.requests.at(-1).url,'https://community.example').searchParams.get('rf'),/CommunityKey:group-499/);
 d.querySelector('.ds-resources-clear').click();await pause();assert.equal(trigger.value,'');assert.match(trigger.textContent,/All communities/);
});

test('filter option searches never send resource queries and show an accessible empty state',async t=>{
 const f=await fixture();t.after(()=>f.window.close());const d=f.document;d.querySelector('.ds-filter-trigger').click();const dialog=d.querySelector('dialog'),find=dialog.querySelector('input');find.value='absent';find.dispatchEvent(new f.window.Event('input'));await pause(150);assert.equal(f.requests.length,1);assert.equal(dialog.querySelectorAll('.ds-filter-options button').length,0);assert.match(dialog.querySelector('[role=status]').textContent,/No matching options/);dialog.querySelector('.ds-filter-actions button:last-child').click();assert.equal(dialog.open,false);assert.equal(d.activeElement,d.querySelector('.ds-filter-trigger'));
});

test('fast updates skip skeleton replacement and completed requests cancel delayed placeholders',async t=>{
 const f=await fixture();t.after(()=>f.window.close());f.document.querySelectorAll('.ds-resources-pagination button')[1].click();await pause();assert.equal(f.document.querySelector('.ds-resources-grid').dataset.state,'ready');await pause(180);assert.equal(f.document.querySelectorAll('.ds-resource-skeleton').length,0);assert.equal(f.document.querySelectorAll('.ds-resource-card').length,12);
});
test('skeletons are hidden from accessibility tree and stale responses cannot overwrite new search',async t=>{
 let resolveFirst;const f=await fixture(async(url,opts,n)=>n===1?new Promise(resolve=>{resolveFirst=resolve;}):({ok:true,text:async()=>response(1,'New result')}));t.after(()=>f.window.close());
 assert.equal(f.document.querySelectorAll('.ds-resource-skeleton[aria-hidden=true]').length,6);assert.equal(f.document.querySelector('.ds-resources-grid').getAttribute('aria-busy'),'true');
 const search=f.document.querySelector('input');search.value='new';search.dispatchEvent(new f.window.Event('input'));assert.equal(f.requests[0].options.signal.aborted,true);await pause(350);resolveFirst({ok:true,text:async()=>response(20,'Stale result')});await pause();assert.match(f.document.querySelector('.ds-resource-title').textContent,/New result/);assert.equal(f.document.querySelectorAll('.ds-resource-skeleton').length,0);assert.equal(f.document.querySelector('.ds-resources-grid').getAttribute('aria-busy'),'false');
});
test('empty and failed search responses preserve honest status and retry',async t=>{
 for(const body of [response(0),'<html><body>Sign in</body></html>']) {const f=await fixture(async()=>({ok:true,text:async()=>body}));t.after(()=>f.window.close());assert.equal(f.document.querySelectorAll('.ds-resource-card').length,0);assert.equal(f.document.querySelector('.ds-resources-grid').getAttribute('aria-busy'),'false');assert.match(f.document.querySelector('.ds-resources-status').textContent,/0 resources|could not load/);}
});

test('large server totals do not trigger catalog preloads or extra cards',async t=>{
 const f=await fixture(async()=>({ok:true,text:async()=>response(100000)}));t.after(()=>f.window.close());
 assert.equal(f.requests.length,1);assert.equal(f.document.querySelectorAll('.ds-resource-card').length,12);assert.match(f.document.querySelector('.ds-resources-status').textContent,/100000 resources/);
});

