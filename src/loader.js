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




