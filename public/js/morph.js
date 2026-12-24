/* Turns the page into new HTML by changing only what differs, so typing, focus and running animations survive.
 * data-k: matches elements across renders. data-keep: children belong to a script and are left alone.
 * data-draft: a text box whose contents also survive a reload. */
(function () {
  'use strict';
  const DRAFT = 'draft:';
  const isText = (n) => n.nodeName === 'TEXTAREA' || (n.nodeName === 'INPUT' && !/^(checkbox|radio|button|submit)$/i.test(n.type));
  const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-k') || n.id || null : null);
  const alike = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && a.namespaceURI === b.namespaceURI && keyOf(a) === keyOf(b);
  function attributes(from, to) {
    for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value && !(name === 'value' && isText(from))) from.setAttribute(name, value);
    for (const { name } of [...from.attributes]) if (!to.hasAttribute(name) && !(name === 'data-was')) from.removeAttribute(name);
  }
  function restore(root) {
    const boxes = [...(root.nodeType === 1 && root.matches('[data-draft]') ? [root] : []), ...(root.querySelectorAll ? root.querySelectorAll('[data-draft]') : [])];
    boxes.forEach((b) => { let v = null; try { v = sessionStorage.getItem(DRAFT + b.dataset.draft); } catch { /* private mode */ } if (v !== null && v !== b.value) { b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); } });
  }
  function children(from, to) {
    const keyed = new Map(); for (const n of from.childNodes) { const k = keyOf(n); if (k) keyed.set(k, n); }
    let at = from.firstChild;
    for (const want of [...to.childNodes]) {
      const k = keyOf(want); let have = k ? keyed.get(k) : null; if (have && !alike(have, want)) have = null;
      if (!have && !k) { let n = at; while (n && (keyOf(n) || !alike(n, want))) n = n.nextSibling; have = n; }
      if (have) { if (have === at) at = at.nextSibling; else from.insertBefore(have, at); node(have, want); } else { from.insertBefore(want, at); restore(want); }
    }
    while (at) { const next = at.nextSibling; at.remove(); at = next; }
  }
  function node(from, to) {
    if (from.nodeType !== 1) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; return; }
    const draft = from.getAttribute('data-draft'); attributes(from, to); if (isText(from)) { if (to.getAttribute('data-draft') !== draft) { from.value = to.getAttribute('value') || ''; restore(from); } return; }
    if (!from.hasAttribute('data-keep')) children(from, to);
  }
  window.morph = (el, html) => { if (el.__html === html) return false; el.__html = html; const t = document.createElement('template'); t.innerHTML = html; children(el, t.content); return true; };
  document.addEventListener('input', (e) => { const d = e.target.dataset && e.target.dataset.draft; if (d) try { sessionStorage.setItem(DRAFT + d, e.target.value); } catch { /* private mode */ } });
  window.clearDraft = (d) => { try { sessionStorage.removeItem(DRAFT + d); } catch { /* private mode */ } };
  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  window.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAP[c]);
})();
