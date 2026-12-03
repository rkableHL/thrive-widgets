/* Thrive Widget Editor Companion 0.1.0. Preview only; never writes editor content. */
(function () {
  'use strict';
  if (window.ThriveWidgetEditorCompanion) { window.ThriveWidgetEditorCompanion.activate(); return; }
  const currentScript = document.currentScript;
  const assets = window.chrome?.runtime?.getURL
    ? chrome.runtime.getURL('assets/')
    : new URL('../assets/', currentScript.src).href;
  const demo = document.querySelector('[data-thrive-editor-demo]');
  const blankUrl = demo ? new URL('./blank.html', currentScript.src).href : '/higherlogic/blank.htm';
  if (!demo && !/\/HigherLogic\/Microsites\/ContentEditList\.aspx$/i.test(location.pathname)) return;
  const allowed = new Set(['H2','H3','H4','H5','H6','P','A','EM','STRONG','B','I','UL','OL','LI','BLOCKQUOTE','IMG','BR','HR','SPAN']);
  const tokens = ['--ui-default-text','--ui-heading-text','--ui-default-text-small','--hl-bs--default-text','--hl-bs--body-bg','--hl-bs--gray-100','--hl-bs--gray-200','--hl-bs--gray-300','--hl-bs--gray-600','--hl-bs--link','--hl-bs--primary','--hl-bs--primary-opposite','--border-radius-small','--border-radius-large','--border-radius-button','--font-weight-body','--font-weight-button','--font-weight-heading'];
  let enabled = true, editor = null, sourceObserver, panel, preview, kind, status, guidance, renderTimer, scanTimer, layout, ready = false, hydrationAttempts = 0;
  const element = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; };
  const sheet = element('link'); sheet.rel = 'stylesheet'; sheet.href = new URL('../editor/companion.css', assets).href;
  sheet.dataset.thriveEditorStyle = ''; document.head.append(sheet);

  function sourceDocument() { try { return editor?.contentDocument; } catch { return null; } }
  function wrapperValue() {
    const label = [...document.querySelectorAll('label')].find(e => e.textContent.includes('CSS Wrapper Class Name'));
    return label?.htmlFor ? document.getElementById(label.htmlFor)?.value || '' : '';
  }
  function component() { return kind.value === 'resources' ? 'ds-resource-library' : 'ds-accordion'; }
  function guidanceText(html) {
    const wrapper = component(), assigned = wrapperValue().split(/\s+/).includes(wrapper);
    const prefix = assigned ? `Wrapper: ${wrapper}. ` : `Set CSS Wrapper Class Name to ${wrapper}. `;
    if (kind.value === 'resources') return prefix + 'Keep a plain fallback paragraph in the editor. Load preview to view records available to your current session. The overall section title stays in a separate native item.';
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const first = [...parsed.body.children].find(e => /^H[2-6]$/.test(e.tagName));
    if (!first) return prefix + 'Add a question heading (h2–h6), followed by an answer paragraph. Use the same heading level for each question.';
    const groups = [...parsed.body.children].filter(e => e.tagName === first.tagName);
    const incomplete = groups.some(h => { let next = h.nextElementSibling, answer = false; while (next && next.tagName !== first.tagName) { if (next.textContent.trim() || next.querySelector('img')) answer = true; next = next.nextElementSibling; } return !h.textContent.trim() || h.querySelector('a,button,input,select,textarea,img') || !answer; });
    return prefix + (incomplete ? 'Each question needs a plain heading and an answer. Incomplete groups remain readable without enhancement.' : `${groups.length} question${groups.length === 1 ? '' : 's'} using ${first.tagName.toLowerCase()}. Lower-level answer headings are retained.`);
  }
  function cleanCopy(html, target) {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    parsed.querySelectorAll('script,style,iframe,object,embed,form,input,button,select,textarea,link,meta,base,svg,math,[data-mce-bogus="all"]').forEach(e => e.remove());
    for (const e of [...parsed.body.querySelectorAll('*')]) {
      if (!allowed.has(e.tagName)) { e.replaceWith(...e.childNodes); continue; }
      for (const attr of [...e.attributes]) {
        const name = attr.name.toLowerCase();
        if (!((e.tagName === 'A' && ['href','title'].includes(name)) || (e.tagName === 'IMG' && ['src','alt','title','width','height'].includes(name)))) e.removeAttribute(attr.name);
      }
      for (const name of ['href','src']) if (e.hasAttribute(name)) {
        try { const url = new URL(e.getAttribute(name), location.href); const ok = name === 'href' ? ['http:','https:','mailto:','tel:'].includes(url.protocol) : ['http:','https:'].includes(url.protocol) || /^data:image\/(png|gif|jpeg|webp|avif);/i.test(url.href); if (!ok) e.removeAttribute(name); else e.setAttribute(name, url.href); } catch { e.removeAttribute(name); }
      }
    }
    const frag = target.createDocumentFragment();
    for (const node of [...parsed.body.childNodes]) frag.append(target.importNode(node, true));
    return frag;
  }
  function render() {
    if (!panel?.isConnected || !sourceDocument()?.body) return;
    const html = sourceDocument().body.innerHTML;
    guidance.textContent = guidanceText(html);
    if (!ready || kind.value === 'resources') return;
    renderContent(html);
  }
  function renderContent(html) {
    try {
      const target = preview.contentDocument;
      if (!target?.body || preview.contentWindow.location.origin !== location.origin) throw Error('Preview document unavailable');
      const wrap = target.createElement('div'); wrap.className = component();
      const content = target.createElement('div'); content.className = 'HtmlContent'; content.append(cleanCopy(html, target)); wrap.append(content);
      target.body.replaceChildren(wrap);
      const computed = sourceDocument()?.defaultView.getComputedStyle(sourceDocument().body);
      const outer = getComputedStyle(document.documentElement);
      target.body.style.cssText = 'margin:0;padding:18px;overflow-wrap:anywhere;';
      target.body.style.font = computed?.font || '16px/1.5 system-ui,sans-serif';
      target.body.style.color = computed?.color || outer.color;
      for (const token of tokens) { const value = computed?.getPropertyValue(token).trim() || outer.getPropertyValue(token).trim(); if (value) target.documentElement.style.setProperty(token, value); }
      status.textContent = 'Preview updated. Only the original editor content is saved.';
    } catch { status.textContent = 'Preview could not load. Use Thrive’s page-level Save → Preview instead.'; }
  }
  function refresh() { clearTimeout(renderTimer); renderTimer = setTimeout(render, 220); }
  function detach() {
    sourceObserver?.disconnect(); clearTimeout(renderTimer); ready = false;
    panel?.remove(); layout?.removeAttribute('data-thrive-companion-layout'); panel = null; editor = null;
  }
  function attach(frame) {
    detach(); editor = frame;
    const doc = sourceDocument(); if (!doc?.body) { editor = null; return; }
    layout = frame.closest('#wysiwyg-placeholder') || frame.parentElement.parentElement;
    layout.setAttribute('data-thrive-companion-layout', '');
    panel = element('aside'); panel.dataset.thriveCompanionPanel = ''; panel.setAttribute('aria-label', 'Widget preview');
    const heading = element('h3', 'Widget preview'); const hide = element('button', 'Hide preview'); hide.type = 'button';
    hide.addEventListener('click', () => { enabled = false; observer.disconnect(); detach(); });
    const label = element('label', 'Preview component '); kind = element('select'); kind.setAttribute('aria-label', 'Preview component');
    for (const [value, text] of [['accordion','Accordion'],['resources','Resource library']]) { const o = element('option', text); o.value = value; kind.append(o); }
    kind.value = wrapperValue().split(/\s+/).includes('ds-resource-library') ? 'resources' : 'accordion'; label.append(kind);
    guidance = element('p'); guidance.dataset.thriveCompanionGuidance = ''; status = element('p', 'Loading preview…'); status.setAttribute('role', 'status'); status.dataset.thriveCompanionStatus = '';
    const load = element('button', 'Load resource preview'); load.type = 'button'; load.hidden = kind.value !== 'resources';
    load.disabled = Boolean(demo);
    load.addEventListener('click', () => { if (!ready) { status.textContent = 'Preview is still loading.'; return; } renderContent(sourceDocument().body.innerHTML); });
    preview = element('iframe'); preview.title = 'Interactive widget preview'; preview.src = blankUrl; preview.dataset.thriveCompanionFrame = '';
    preview.addEventListener('load', () => {
      try {
        const target = preview.contentDocument;
        if (!target?.body || preview.contentWindow.location.origin !== location.origin) throw Error('Preview origin differs');
        const script = target.createElement('script'); script.src = new URL('loader.js', assets).href;
        script.onload = () => { ready = true; status.textContent = kind.value === 'resources' ? 'Choose Load resource preview to request records for your current account.' : 'Ready'; render(); };
        script.onerror = () => { status.textContent = 'Widget assets could not load. Use the native page preview.'; };
        target.head.append(script);
      } catch { status.textContent = 'Preview iframe unavailable. Use the native page preview.'; }
    });
    kind.addEventListener('change', () => { load.hidden = kind.value !== 'resources'; if (ready) preview.contentDocument.body.replaceChildren(); render(); if (kind.value === 'resources') status.textContent = 'Choose Load resource preview to request records for your current account.'; });
    panel.append(heading, label, guidance, load, preview, element('p', 'Uses editor fonts and site variables where available. Check the published page for full theme fidelity.'), status, hide); layout.append(panel);
    sourceObserver = new MutationObserver(refresh); sourceObserver.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true });
    render();
  }
  function scan() {
    if (!enabled) return;
    const frames = [...document.querySelectorAll('#wysiwyg-placeholder iframe[title="Rich Text Area"], [data-thrive-editor-demo] iframe[title="Rich Text Area"]')];
    const frame = frames.at(-1);
    if (editor && (!editor.isConnected || editor !== frame)) detach();
    if (frame && frame !== editor) {
      try {
        if (frame.contentDocument?.body?.isContentEditable || frame.contentDocument?.body?.getAttribute('contenteditable') === 'true') { hydrationAttempts = 0; attach(frame); }
        else if (hydrationAttempts++ < 30) { clearTimeout(scanTimer); scanTimer = setTimeout(scan, 150); }
      } catch { /* An unreadable editor remains untouched. */ }
    } else if (!frame) hydrationAttempts = 0;
  }
  const observer = new MutationObserver(() => { clearTimeout(scanTimer); scanTimer = setTimeout(scan, 80); });
  function activate() { enabled = true; observer.observe(document.body, { childList: true, subtree: true }); scan(); }
  window.ThriveWidgetEditorCompanion = { activate };
  activate();
})();
