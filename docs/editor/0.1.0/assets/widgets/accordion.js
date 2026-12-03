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
