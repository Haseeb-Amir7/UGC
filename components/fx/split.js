// Wraps every character of an element in spans (words kept whole so lines never break
// mid-word), preserving <br>, <i> and other inline tags. Returns the char spans.
// Screen readers get the original text through aria-label.
export function splitChars(el) {
  if (!el || el.dataset.splitDone) return Array.from(el?.querySelectorAll(".tx-c") || []);
  el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
  const chars = [];
  const walk = (node) => {
    Array.from(node.childNodes).forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
          const w = document.createElement("span"); w.className = "tx-w"; w.setAttribute("aria-hidden", "true");
          for (const ch of part) { const c = document.createElement("span"); c.className = "tx-c"; c.textContent = ch; w.appendChild(c); chars.push(c); }
          frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== "BR" && !n.classList.contains("tx-w")) walk(n);
    });
  };
  walk(el);
  el.dataset.splitDone = "1";
  return chars;
}

// Wraps words only (for paragraphs that brighten word by word).
export function splitWords(el) {
  if (!el || el.dataset.splitDone) return Array.from(el?.querySelectorAll(".tx-wd") || []);
  const words = [];
  const walk = (node) => {
    Array.from(node.childNodes).forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
          const w = document.createElement("span"); w.className = "tx-wd"; w.textContent = part; frag.appendChild(w); words.push(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
    });
  };
  walk(el);
  el.dataset.splitDone = "1";
  return words;
}
