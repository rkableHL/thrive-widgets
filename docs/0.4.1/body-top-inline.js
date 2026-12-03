/* Design Services widgets v0.4.1. Install once in microsite Body Top Content. */
(function (window, document) {
  "use strict";
  if (window.DSWidgets) { window.DSWidgets.scan(); return; }

  var tag = document.currentScript;
  var base = tag && tag.src ? new URL(".", tag.src).href : null;
  var registry = Object.freeze({
    accordion: { selector: ".ds-accordion", js: "widgets/accordion.js", css: "widgets/accordion.css" },
    resources: { selector: ".ds-resource-library", js: "widgets/resources.js", css: "widgets/resources.css", direct: true }
  });
  var modules = new Map();
  var downloads = new Map();
  var instances = new WeakMap();
  var pending = false;

  function asset(path, stylesheet) {
    return new Promise(function (resolve, reject) {
      if (!base) { reject(new Error("External loader requires its hosted script URL.")); return; }
      var element = document.createElement(stylesheet ? "link" : "script");
      var timer = window.setTimeout(function () { finish(new Error("Asset timed out: " + path)); }, 15000);
      function finish(error) {
        window.clearTimeout(timer);
        element.onload = element.onerror = null;
        if (error) { element.remove(); reject(error); } else { resolve(); }
      }
      element.onload = function () { finish(); };
      element.onerror = function () { finish(new Error("Could not load " + path)); };
      if (stylesheet) { element.rel = "stylesheet"; element.href = new URL(path, base).href; }
      else { element.async = true; element.src = new URL(path, base).href; }
      document.head.appendChild(element);
    });
  }

  function load(name) {
    if (downloads.has(name)) { return downloads.get(name); }
    if (modules.has(name)) { return Promise.resolve(modules.get(name)); }
    if (!downloads.has(name)) {
      var entry = registry[name];
      downloads.set(name, Promise.all([asset(entry.css, true), asset(entry.js, false)]).then(function () {
        if (!modules.has(name)) { throw new Error("Widget did not register: " + name); }
        return modules.get(name);
      }));
    }
    return downloads.get(name);
  }

  function contentOf(root, entry) {
    if (entry.direct) { return root; }
    if (root.matches(".HtmlContent")) { return root; }
    return Array.from(root.querySelectorAll(".HtmlContent")).find(function (content) {
      return content.closest(entry.selector) === root;
    });
  }

  function report(name, error) {
    window.console.warn("[DSWidgets] " + name + ": " + error.message);
  }

  function scan() {
    if (!document.body) { return; }
    Object.keys(registry).forEach(function (name) {
      document.querySelectorAll(registry[name].selector).forEach(function (root) {
        var content = contentOf(root, registry[name]);
        if (!content || !content.children.length) { return; }
        var previous = instances.get(root);
        if (previous && previous.content === content && (previous.pending || previous.failed || previous.valid())) { return; }
        var state = { content: content, pending: true, valid: function () { return false; } };
        instances.set(root, state);
        load(name).then(function (widget) {
          if (!root.isConnected || contentOf(root, registry[name]) !== content) { instances.delete(root); schedule(); return; }
          var result = widget.mount(content);
          state.pending = false;
          state.valid = result ? result.valid : function () { return false; };
        }).catch(function (error) { state.pending = false; state.failed = true; report(name, error); });
      });
    });
  }

  function schedule() {
    if (pending) { return; }
    pending = true;
    window.setTimeout(function () { pending = false; scan(); }, 0);
  }

  window.DSWidgets = Object.freeze({
    version: "0.4.1",
    register: function (name, implementation) {
      if (!Object.hasOwn(registry, name) || typeof implementation.mount !== "function") { throw new Error("Unknown widget registration"); }
      if (!modules.has(name)) { modules.set(name, implementation); }
    },
    scan: schedule
  });

  function start() {
    new MutationObserver(function (records) {
      if (records.some(function (record) { return record.type === "childList" || record.attributeName === "class"; })) { schedule(); }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    schedule();
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", start, { once: true }); }
  else { start(); }
})(window, document);





/* Plain heading groups -> native accessible disclosures. No WDS accordion hooks. */
(function (window) {
  "use strict";
  window.DSWidgets.register("accordion", {
    mount: function (content) {
      var nodes = Array.from(content.childNodes);
      var firstHeading = nodes.find(function (node) { return node.nodeType === 1 && /^H[2-6]$/.test(node.tagName); });
      if (!firstHeading) { return null; }
      var level = firstHeading.tagName;
      var groups = [];
      var current;
      nodes.forEach(function (node) {
        if (node.nodeType === 1 && node.tagName === level) {
          current = { heading: node, nodes: [] };
          groups.push(current);
        } else if (current) { current.nodes.push(node); }
      });
      // Validate every group before moving any source nodes. Complex headings stay readable.
      if (groups.some(function (group) {
        return !group.heading.textContent.trim() || group.heading.querySelector("a, button, input, select, textarea, img") ||
          !group.nodes.some(function (node) { return node.nodeType === 1 || (node.textContent || "").trim(); });
      })) { return null; }
      var disclosures = [];
      groups.forEach(function (group) {
        var details = content.ownerDocument.createElement("details");
        var summary = content.ownerDocument.createElement("summary");
        var panel = content.ownerDocument.createElement("div");
        details.className = "ds-accordion-item";
        summary.className = "ds-accordion-summary";
        panel.className = "ds-accordion-panel";
        // Native details/summary supplies keyboard behavior and expanded state.
        group.heading.before(details);
        details.append(summary, panel);
        summary.append(group.heading);
        group.nodes.forEach(function (node) { panel.append(node); });
        disclosures.push(details);
      });
      var enhancedNodes = Array.from(content.childNodes);
      return { valid: function () {
        return enhancedNodes.length === content.childNodes.length && enhancedNodes.every(function (node, index) { return content.childNodes[index] === node; }) &&
          disclosures.every(function (item) { return item.parentNode === content && item.querySelector("summary"); });
      } };
    }
  });
})(window);

/* Internal native search adapter. Requests one permission-filtered page; never mounts another widget. */
(function (window, document) {
  'use strict';
  function node(tag, cls, text) { var el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; }
  function text(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function safeUrl(value) { try { var url = new URL(value, location.origin); return /^https?:$/.test(url.protocol) && url.origin === location.origin ? url.href : ''; } catch (_) { return ''; } }
  var filterId = 0;
  window.DSWidgets.register('resources', {
    mount: function (root) {
      var nativeContent = Array.from(root.childNodes), page = 1, perPage = 12, sequence = 0, controller, debounce, skeletonTimer, composing = false;
      var panel = node('section', 'ds-resources'); panel.setAttribute('aria-label', 'Resource library');
      var intro = node('p', 'ds-resources-intro', 'Search resources available to your account. Results use the community search index; recent changes may take time to appear.');
      var controls = node('div', 'ds-resources-controls');
      function field(labelText, type) { var label = node('label', 'ds-resources-field'); label.append(node('span', '', labelText)); var input = node(type === 'search' ? 'input' : 'select'); if (type === 'search') { input.type = 'search'; input.placeholder = 'Search resources…'; label.append(input); } else { var wrap = node('div', 'ds-select-control'); wrap.append(input); label.append(wrap); } controls.append(label); return input; }
      function filter(labelText, all) {
        var id = 'ds-resource-filter-' + (++filterId), choices = [], selectedLabel = all, queryTimer, optionPage = 1, optionComposing = false;
        var wrapper = node('div', 'ds-resources-field'), label = node('span', '', labelText), trigger = node('button', 'ds-filter-trigger', all);
        trigger.type = 'button'; trigger.value = ''; trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-expanded', 'false'); trigger.setAttribute('aria-label', labelText + ': ' + all);
        var dialog = node('dialog', 'ds-filter-dialog'), title = node('h2', '', 'Choose ' + labelText.toLowerCase()); title.id = id + '-title'; dialog.id = id; dialog.setAttribute('aria-labelledby', title.id); trigger.setAttribute('aria-controls', id);
        var findLabel = node('label', 'ds-resources-field'), find = node('input'); find.type = 'search'; find.autocomplete = 'off'; find.placeholder = 'Type to narrow options…'; findLabel.append(node('span', '', 'Find ' + labelText.toLowerCase()), find);
        var help = node('p', 'ds-filter-help', 'Search, then choose an option to apply it. Use Tab to move through choices and Escape to close.'); help.id = id + '-help'; find.setAttribute('aria-describedby', help.id);
        var count = node('p', 'ds-filter-count'); count.setAttribute('role', 'status'); count.setAttribute('aria-atomic', 'true');
        var list = node('ul', 'ds-filter-options'); list.setAttribute('aria-label', labelText + ' options');
        var pager = node('nav', 'ds-filter-pages'); pager.setAttribute('aria-label', labelText + ' option pages'); var back = node('button', '', 'Previous options'), more = node('button', '', 'Next options'); back.type = more.type = 'button'; pager.append(back, more);
        var actions = node('div', 'ds-filter-actions'), reset = node('button', '', all), close = node('button', '', 'Close'); reset.type = close.type = 'button'; actions.append(reset, close);
        dialog.append(title, findLabel, help, count, list, pager, actions); wrapper.append(label, trigger, dialog); controls.append(wrapper);
        function draw(focusCount) {
          window.clearTimeout(queryTimer);
          var terms = find.value.trim().toLowerCase(), matched = terms ? choices.filter(function (choice) { return choice.search.includes(terms); }) : choices;
          var pages = Math.max(1, Math.ceil(matched.length / 20)); optionPage = Math.min(optionPage, pages);
          list.replaceChildren();
          matched.slice((optionPage - 1) * 20, optionPage * 20).forEach(function (choice) { var li = node('li'), button = node('button', '', choice.label); button.type = 'button'; button.value = choice.value; button.setAttribute('aria-pressed', String(trigger.value === choice.value)); button.addEventListener('click', function () { choose(choice.value, choice.label); }); li.append(button); list.append(li); });
          count.textContent = matched.length ? 'Showing ' + ((optionPage - 1) * 20 + 1) + '–' + Math.min(optionPage * 20, matched.length) + ' of ' + matched.length + (matched.length === 1 ? ' option' : ' options') : 'No matching options. Try another search or choose ' + all.toLowerCase() + '.';
          pager.hidden = pages <= 1; back.disabled = optionPage <= 1; more.disabled = optionPage >= pages; reset.setAttribute('aria-pressed', String(!trigger.value));
          if (focusCount) { count.tabIndex = -1; count.focus(); }
        }
        function choose(value, name) { trigger.value = value; selectedLabel = name; trigger.textContent = name; trigger.setAttribute('aria-label', labelText + ': ' + name); dialog.close(); trigger.dispatchEvent(new Event('change')); }
        trigger.addEventListener('click', function () { if (dialog.open) return; find.value = ''; optionPage = 1; draw(false); dialog.showModal(); trigger.setAttribute('aria-expanded', 'true'); find.focus(); });
        dialog.addEventListener('close', function () { window.clearTimeout(queryTimer); trigger.setAttribute('aria-expanded', 'false'); if (trigger.isConnected) trigger.focus({preventScroll:true}); });
        find.addEventListener('input', function () { window.clearTimeout(queryTimer); optionPage = 1; if (!optionComposing) queryTimer = window.setTimeout(function () { draw(false); }, 120); });
        find.addEventListener('compositionstart', function () { optionComposing = true; window.clearTimeout(queryTimer); });
        find.addEventListener('compositionend', function () { optionComposing = false; optionPage = 1; draw(false); });
        find.addEventListener('keydown', function (event) { if (event.key === 'Enter' && !optionComposing) { event.preventDefault(); draw(false); } });
        back.addEventListener('click', function () { optionPage--; draw(true); }); more.addEventListener('click', function () { optionPage++; draw(true); });
        reset.addEventListener('click', function () { choose('', all); }); close.addEventListener('click', function () { dialog.close(); });
        trigger.setOptions = function (options) { choices = options; if (trigger.value && !choices.some(function (choice) { return choice.value === trigger.value; })) choices = [{value:trigger.value,label:selectedLabel,search:selectedLabel.toLowerCase()}].concat(choices); if (dialog.open) draw(false); };
        trigger.resetFilter = function () { trigger.value = ''; selectedLabel = all; trigger.textContent = all; trigger.setAttribute('aria-label', labelText + ': ' + all); };
        return trigger;
      }
      var search = field('Search resources', 'search'), community = filter('Community or library', 'All communities and libraries'), format = filter('File type', 'All file types'), sort = field('Sort by', 'select');
      function option(select, value, label) { var o = node('option', '', label); o.value = value; select.append(o); }
      option(sort, 'MostRecent', 'Newest first'); option(sort, 'Relevance', 'Relevance'); option(sort, 'LeastRecent', 'Oldest first');
      var status = node('p', 'ds-resources-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('aria-atomic', 'true'); status.tabIndex = -1;
      var results = node('div', 'ds-resources-grid'); results.setAttribute('aria-label', 'Resource results');
      var pagination = node('nav', 'ds-resources-pagination'); pagination.setAttribute('aria-label', 'Resource pages'); pagination.hidden = true;
      var previous = node('button', '', 'Previous'), next = node('button', '', 'Next'), pageLabel = node('span'); previous.type = next.type = 'button'; pagination.append(previous, pageLabel, next);
      var clear = node('button', 'ds-resources-clear', 'Clear filters'); clear.type = 'button';
      var retry = node('button', 'ds-resources-clear', 'Try again'); retry.type = 'button'; retry.hidden = true;
      panel.append(intro, controls, clear, status, results, pagination, retry); root.append(panel);
      function loading() {
        window.clearTimeout(skeletonTimer);
        status.textContent = 'Loading resources…'; results.setAttribute('aria-busy', 'true'); results.dataset.state = 'pending';
        results.style.minHeight = results.getBoundingClientRect().height + 'px';
        function placeholders() { results.replaceChildren(); results.dataset.state = 'loading'; for (var i = 0; i < 6; i++) { var skeleton = node('div', 'ds-resource-skeleton'); skeleton.setAttribute('aria-hidden', 'true'); for (var j = 0; j < 4; j++) skeleton.append(node('span')); results.append(skeleton); } }
        if (results.children.length) skeletonTimer = window.setTimeout(placeholders, 160); else placeholders();
        previous.disabled = next.disabled = true; retry.hidden = true;
      }
      function parse(html) {
        var doc = new DOMParser().parseFromString(html, 'text/html'); doc.querySelectorAll('script,style,noscript').forEach(function (el) { el.remove(); });
        // Counts and rows must belong to a native search response, never a login/error page.
        var count = doc.querySelector('#ResultCount'), shell = doc.querySelector('[id^="FacetedSearch_"]');
        var rows = Array.from(doc.querySelectorAll('[id^="FacetedSearchResult-"]'));
        if (!shell || (!count && rows.length)) throw new Error('The platform returned an unexpected search response.');
        var match = text(count).match(/^([\d,]+)/), total = match ? Number(match[1].replace(/,/g, '')) : 0;
        if (count && !match) throw new Error('The search result count could not be read.');
        var items = rows.map(function (row) { var link = row.querySelector('h3 > a'), url = link && safeUrl(link.getAttribute('href')); if (!url || !text(link)) throw new Error('A resource result could not be read.'); var group = row.querySelector('.meta-content a[title]'); return {title:text(link),url:url,description:text(row.querySelector('.match-block')),group:group ? group.title : 'Resource library',date:text(row.querySelector('.meta-content-date'))}; });
        if (total > 0 && !items.length) throw new Error('No records were returned for this result page.');
        // Index labels once instead of querying the entire response once per facet.
        var labels = new Map(), groups = [], types = [], seen = new Set();
        doc.querySelectorAll('label[for]').forEach(function (label) { labels.set(label.htmlFor, text(label).replace(/\s*\([\d,]+\)\s*$/, '')); });
        doc.querySelectorAll('input[data-facet-propertyname]').forEach(function (input) { var property = input.getAttribute('data-facet-propertyname'), value = input.getAttribute('data-value'); if (!['CommunityKey','Key05','FileTypes'].includes(property) || !value || /[\^:]/.test(value)) return; var key = property + ':' + value; if (seen.has(key)) return; seen.add(key); var name = labels.get(input.id) || value, choice = {value:key,label:name,search:name.toLowerCase()}; (property === 'FileTypes' ? types : groups).push(choice); });
        return {groups:groups,types:types,total:total,items:items};
      }
      function render(data, focusResults) {
        window.clearTimeout(skeletonTimer); community.setOptions(data.groups); format.setOptions(data.types);
        results.replaceChildren();
        data.items.forEach(function (item) { var card = node('article', 'ds-resource-card'), title = node('h2', 'ds-resource-title'), link = node('a', '', item.title); link.href = item.url; title.append(link); var footer = node('div', 'ds-resource-footer'), read = node('a', 'ds-resource-read', 'View resource'); read.href = item.url; read.setAttribute('aria-label', 'View ' + item.title); footer.append(node('span', '', item.date), read); card.append(node('p', 'ds-resource-meta', item.group), title, node('p', 'ds-resource-description', item.description || 'Open this resource to view its content and attachments.'), footer); results.append(card); });
        if (!data.items.length) { var blank = node('div', 'ds-resources-empty'); blank.append(node('h2', '', 'No matching resources'), node('p', '', 'Try another search or clear the filters.')); results.append(blank); }
        results.setAttribute('aria-busy', 'false'); results.dataset.state = 'ready'; results.style.minHeight = ''; status.textContent = data.total + ' resource' + (data.total === 1 ? '' : 's') + (data.total ? ' · Showing ' + ((page - 1) * perPage + 1) + '–' + ((page - 1) * perPage + data.items.length) : '');
        var pages = Math.max(1, Math.ceil(data.total / perPage)); pagination.hidden = pages <= 1; previous.disabled = page <= 1; next.disabled = page >= pages; pageLabel.textContent = 'Page ' + page + ' of ' + pages;
        nativeContent.forEach(function (el) { if (el.nodeType === 1) el.hidden = true; });
        if (focusResults) status.focus({preventScroll:true});
      }
      async function load(focusResults) {
        window.clearTimeout(debounce); var current = ++sequence; if (controller) controller.abort(); controller = new AbortController(); var active = controller, timedOut = false;
        loading();
        var params = new URLSearchParams({s:search.value.trim(),cs:'LibraryEntries',p:String(page),st:sort.value,itemstodisplay:String(perPage),executesearch:'true',filterbymicrositegroup:'false',showaisearch:'false',l:'0',rf:'^ObjectType:LibraryEntry^' + (community.value ? '^' + community.value + '^' : '') + (format.value ? '^' + format.value + '^' : '')});
        var timer = window.setTimeout(function () { timedOut = true; active.abort(); }, 30000);
        try {
          var response = await fetch('/higherlogic/ui/mvc/common/facetedsearch/searchpartial?' + params.toString(), {credentials:'same-origin',cache:'no-store',signal:active.signal});
          if (!response.ok) throw new Error('The search request failed (' + response.status + ').');
          var html = await response.text(); if (current !== sequence) return; render(parse(html), focusResults);
        } catch (error) {
          if (current !== sequence) return;
          window.clearTimeout(skeletonTimer); results.replaceChildren(); results.style.minHeight = ''; results.dataset.state = 'error'; results.setAttribute('aria-busy', 'false'); pagination.hidden = true; retry.hidden = false;
          status.textContent = 'The resource library could not load. ' + (timedOut ? 'The request timed out. Please try again.' : error.message);
          if (focusResults) status.focus({preventScroll:true});
        } finally { window.clearTimeout(timer); }
      }
      function invalidate() { window.clearTimeout(debounce); window.clearTimeout(skeletonTimer); sequence++; if (controller) controller.abort(); previous.disabled = next.disabled = true; }
      search.addEventListener('input', function () { invalidate(); page = 1; if (!composing) debounce = window.setTimeout(function () { load(false); }, 300); });
      search.addEventListener('compositionstart', function () { composing = true; invalidate(); });
      search.addEventListener('compositionend', function () { composing = false; page = 1; debounce = window.setTimeout(function () { load(false); }, 300); });
      search.addEventListener('keydown', function (event) { if (event.key === 'Enter' && !composing) { event.preventDefault(); page = 1; load(false); } });
      [community, format, sort].forEach(function (el) { el.addEventListener('change', function () { page = 1; load(false); }); });
      clear.addEventListener('click', function () { search.value = ''; community.resetFilter(); format.resetFilter(); sort.value = 'MostRecent'; page = 1; load(false); search.focus(); });
      previous.addEventListener('click', function () { page--; load(true); }); next.addEventListener('click', function () { page++; load(true); }); retry.addEventListener('click', function () { load(false); });
      load(false);
      return {valid:function () { if (panel.parentElement === root) return true; invalidate(); return false; }};
    }
  });
})(window, document);

(function(){var style=document.createElement('style');style.textContent="/* Structure is shared; override --ds-accordion-* on a site's wrapper/theme. */\n.ds-accordion .ds-accordion-item {\n  border-block-end: 1px solid var(--ds-accordion-border, #c5cbd1);\n  color: var(--ds-accordion-color, inherit);\n  background: var(--ds-accordion-background, transparent);\n}\n.ds-accordion .ds-accordion-summary {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 1rem;\n  padding: var(--ds-accordion-padding, 1rem);\n  cursor: pointer;\n  list-style: none;\n}\n.ds-accordion .ds-accordion-summary::-webkit-details-marker { display: none; }\n.ds-accordion .ds-accordion-summary::after { content: \"+\"; flex: 0 0 auto; font-size: 1.4em; line-height: 1; }\n.ds-accordion .ds-accordion-item[open] > .ds-accordion-summary::after { content: \"−\"; }\n.ds-accordion .ds-accordion-summary > :is(h2,h3,h4,h5,h6) {\n  margin: 0;\n  padding: 0;\n  color: inherit;\n  font: inherit;\n  font-weight: var(--ds-accordion-heading-weight, 600);\n  overflow-wrap: anywhere;\n}\n.ds-accordion .ds-accordion-summary:focus-visible { outline: 3px solid var(--ds-accordion-focus, #185abc); outline-offset: -3px; }\n.ds-accordion .ds-accordion-panel { padding: 0 var(--ds-accordion-padding, 1rem) var(--ds-accordion-padding, 1rem); overflow-wrap: anywhere; }\n.ds-accordion .ds-accordion-panel img { max-width: 100%; height: auto; }\n@media print { .ds-accordion .ds-accordion-item::details-content { content-visibility: visible; } }\n\n/* Independent widget tokens consume site variables when present; no WDS runtime required. */\n.ds-resource-library .ds-resources {\n  --ds-resources-text: var(--ui-default-text, var(--hl-bs--default-text, #253040));\n  --ds-resources-heading: var(--ui-heading-text, var(--hl-bs--primary, #253040));\n  --ds-resources-muted: var(--ui-default-text-small, #526174);\n  --ds-resources-surface: var(--hl-bs--body-bg, #fff);\n  --ds-resources-border: var(--hl-bs--gray-300, #d4d9df);\n  --ds-resources-control-border: var(--hl-bs--gray-600, #687787);\n  --ds-resources-focus: var(--hl-bs--link, #185abc);\n  --ds-resources-link: var(--hl-bs--link, #185abc);\n  --ds-resources-hover: var(--hl-bs--gray-100, #eef2f6);\n  --ds-resources-selected-bg: var(--hl-bs--primary, #185abc);\n  --ds-resources-selected-text: var(--hl-bs--primary-opposite, #fff);\n  --ds-resources-skeleton: var(--hl-bs--gray-200, #e2e7ec);\n  --ds-resources-radius: var(--border-radius-large, 10px);\n  --ds-resources-control-radius: var(--border-radius-button, 6px);\n  --ds-resources-control-height: 46px;\n  --ds-resources-gap: 20px;\n  --ds-resources-motion: 180ms;\n  color: var(--ds-resources-text); font-family: inherit; font-size: var(--ds-resources-font-size, inherit); line-height: 1.5;\n}\n.ds-resource-library .ds-resources-intro { margin: 0 0 24px; max-width: 75ch; }\n.ds-resource-library .ds-resources-controls { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 16px; align-items: end; }\n.ds-resource-library .ds-resources-field { display: flex; flex-direction: column; gap: 8px; min-width: 0; margin: 0; font-weight: var(--font-weight-button,600); }\n.ds-resource-library .ds-resources-field :is(input,select), .ds-resource-library .ds-filter-trigger, .ds-resource-library :is(.ds-resources-pagination button,.ds-resources-clear), .ds-resource-library .ds-filter-dialog button { box-sizing: border-box; min-height: var(--ds-resources-control-height); padding: 10px 12px; border: 1px solid var(--ds-resources-control-border); border-radius: var(--ds-resources-control-radius); background: var(--ds-resources-surface); color: var(--ds-resources-text); font: inherit; font-weight: var(--ds-resources-control-weight,400); }\n.ds-resource-library .ds-resources-field :is(input,select), .ds-resource-library .ds-filter-trigger { width: 100%; }\n.ds-resource-library .ds-resources-field input::placeholder { color: var(--ds-resources-muted); opacity: 1; }\n.ds-resource-library .ds-resources-status { margin: 24px 0 16px; font-weight: var(--font-weight-button,600); }\n.ds-resource-library .ds-resources-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: var(--ds-resources-gap); }\n.ds-resource-library .ds-resource-card { display: flex; flex-direction: column; gap: 14px; min-width: 0; border: 1px solid var(--ds-resources-border); border-radius: var(--ds-resources-radius); background: var(--ds-resources-surface); color: var(--ds-resources-text); padding: var(--ds-resources-card-padding,24px); overflow-wrap: anywhere; }\n.ds-resource-library .ds-resource-meta { margin: 0; color: var(--ds-resources-muted); font-size: 13px; font-weight: var(--font-weight-button,600); }\n.ds-resource-library .ds-resource-title { font: inherit; font-size: var(--ds-resources-title-size,21px); font-weight: var(--font-weight-heading,650); line-height: 1.3; color: var(--ds-resources-heading); padding: 0; margin: 0; }\n.ds-resource-library .ds-resource-title a { color: inherit; text-decoration: none; }\n.ds-resource-library .ds-resource-title a:hover { text-decoration: underline; }\n.ds-resource-library .ds-resource-description { font: inherit; font-size: 15px; margin: 0; }\n.ds-resource-library .ds-resource-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; justify-content: space-between; margin-top: auto; padding-top: 12px; font-size: 13px; }\n.ds-resource-library .ds-resource-read { color: var(--ds-resources-link); font-size: 15px; font-weight: var(--font-weight-button,600); text-decoration: underline; }\n/* Keep small link text on the verified high-contrast site link color on hover. */\n.ds-resource-library .ds-resource-read:hover { color: var(--ds-resources-link); text-decoration-thickness: 2px; }\n.ds-resource-library .ds-resources-pagination { display: flex; align-items: center; justify-content: center; gap: 24px; margin-top: 28px; }\n.ds-resource-library .ds-resources-pagination[hidden], .ds-resource-library .ds-resources-clear[hidden], .ds-resource-library .ds-filter-pages[hidden] { display: none; }\n.ds-resource-library :is(.ds-resources-pagination button,.ds-resources-clear) { padding-inline: 16px; cursor: pointer; }\n.ds-resource-library .ds-resources-clear { margin-top: 16px; }\n.ds-resource-library button:disabled { opacity: .55; cursor: default; }\n.ds-resource-library :is(a,button,input,select):focus-visible, .ds-resource-library :is(.ds-resources-status,.ds-filter-count):focus { outline: 3px solid var(--ds-resources-focus); outline-offset: 3px; }\n.ds-resource-library .ds-resources-empty { grid-column: 1 / -1; padding: 24px 0; }\n.ds-resource-library .ds-resource-skeleton { min-height: 280px; padding: 24px; border: 1px solid var(--ds-resources-border); border-radius: var(--ds-resources-radius); background: var(--ds-resources-surface); }\n.ds-resource-library .ds-resource-skeleton span { display: block; height: 16px; margin-bottom: 24px; border-radius: var(--border-radius-small,4px); background: var(--ds-resources-skeleton); }\n.ds-resource-library .ds-resource-skeleton span:nth-child(2) { height: 28px; width: 85%; }\n.ds-resource-library .ds-resource-skeleton span:nth-child(3) { height: 70px; }\n.ds-resource-library .ds-resource-skeleton span:last-child { width: 55%; }\n/* One trailing-edge chevron for buttons and native selects; independent of icon fonts. */\n.ds-resource-library .ds-filter-trigger, .ds-resource-library .ds-select-control { position: relative; }\n.ds-resource-library .ds-filter-trigger, .ds-resource-library .ds-select-control select { padding-inline-end: 40px; text-align: start; overflow-wrap: anywhere; cursor: pointer; }\n.ds-resource-library .ds-select-control select { appearance: none; }\n.ds-resource-library .ds-filter-trigger::after, .ds-resource-library .ds-select-control::after { content: ''; position: absolute; inset-inline-end: 16px; top: 50%; width: .5em; height: .5em; box-sizing: border-box; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: translateY(-70%) rotate(45deg); pointer-events: none; }\n.ds-resource-library .ds-filter-dialog { box-sizing: border-box; width: min(540px,calc(100% - 32px)); max-height: calc(100dvh - 48px); padding: 28px; border: 1px solid var(--ds-resources-control-border); border-radius: var(--ds-resources-radius); background: var(--ds-resources-surface); color: var(--ds-resources-text); font: inherit; font-weight: var(--font-weight-body,400); overflow-y: auto; }\n.ds-resource-library .ds-filter-dialog::backdrop { background: color-mix(in srgb,var(--ds-resources-text) 45%,transparent); }\n.ds-resource-library .ds-filter-dialog h2 { margin: 0 0 20px; padding: 0; color: var(--ds-resources-heading); font: inherit; font-size: 23px; font-weight: var(--font-weight-heading,650); }\n.ds-resource-library .ds-filter-help { margin: 12px 0; font-size: 14px; color: var(--ds-resources-muted); }\n.ds-resource-library .ds-filter-count { margin: 16px 0 8px; font-size: 14px; font-weight: var(--font-weight-button,600); }\n.ds-resource-library .ds-filter-options { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }\n.ds-resource-library .ds-filter-options li { margin: 0; padding: 0; }\n.ds-resource-library .ds-filter-dialog button { cursor: pointer; overflow-wrap: anywhere; }\n.ds-resource-library .ds-filter-options button { width: 100%; text-align: start; }\n.ds-resource-library .ds-filter-dialog button:hover { background: var(--ds-resources-hover); }\n.ds-resource-library .ds-filter-dialog button[aria-pressed=true] { border-color: var(--ds-resources-selected-bg); background: var(--ds-resources-selected-bg); color: var(--ds-resources-selected-text); font-weight: var(--font-weight-button,650); }\n.ds-resource-library .ds-filter-options button[aria-pressed=true]::before { content: '✓ '; }\n.ds-resource-library .ds-filter-pages, .ds-resource-library .ds-filter-actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; margin-top: 16px; }\n/* No repeating shimmer; no animations when the user requests reduced motion. */\n@media(prefers-reduced-motion: no-preference) {\n  .ds-resource-library .ds-resources-grid { transition: opacity var(--ds-resources-motion) ease; }\n  .ds-resource-library .ds-resources-grid[data-state=pending] { opacity: .65; }\n  .ds-resource-library .ds-resources-grid[data-state=ready] > *, .ds-resource-library .ds-resource-skeleton, .ds-resource-library .ds-filter-dialog[open] { animation: ds-resource-enter var(--ds-resources-motion) ease-out both; }\n  @keyframes ds-resource-enter { from { opacity: .45; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }\n}\n@media(max-width: 991px) { .ds-resource-library .ds-resources-controls { grid-template-columns: repeat(2,minmax(0,1fr)); } .ds-resource-library .ds-resources-grid { grid-template-columns: repeat(2,minmax(0,1fr)); } }\n@media(max-width: 600px) { .ds-resource-library .ds-resources-controls, .ds-resource-library .ds-resources-grid { grid-template-columns: minmax(0,1fr); } .ds-resource-library .ds-resource-card { padding: 20px; } }\n@media(max-width: 400px) { .ds-resource-library .ds-resources-pagination { gap: 10px; flex-wrap: wrap; } }\r\n";document.head.appendChild(style);window.DSWidgets.scan();})();
