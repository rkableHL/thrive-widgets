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
