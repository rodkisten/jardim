// ==UserScript==
// @name         Jardim · Google Activity Collector
// @namespace    https://jardim.migos.club
// @version      0.1.0
// @match        https://myactivity.google.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==
(() => {
  'use strict';
  const KEY = 'jardim.google.activity.v1';
  const store = {
    async read() { return await GM_getValue(KEY, []); },
    async write(records) { await GM_setValue(KEY, records); }
  };
  const clean = value => (value || '').replace(/\s+/g, ' ').trim();
  function url(value) {
    try {
      const u = new URL(value, location.href);
      return /^https?:$/.test(u.protocol) ? u.href : null;
    } catch { return null; }
  }
  // Conservative DOM adapter: only collect explicit activity-like semantic cards.
  function parse(root = document) {
    return [...root.querySelectorAll('article, [role="listitem"], [data-activity-id]')]
      .map(card => {
        const title = clean(card.querySelector('h2,h3,h4,[role="heading"]')?.textContent);
        const time = card.querySelector('time[datetime]');
        const rawTime = time?.getAttribute('datetime');
        const timestamp = rawTime ? Date.parse(rawTime) : NaN;
        const description = clean(card.innerText);
        const links = [...new Set([...card.querySelectorAll('a[href]')].map(a => url(a.href)).filter(Boolean))];
        const images = [...new Set([...card.querySelectorAll('img')].map(i => url(i.currentSrc || i.getAttribute('src'))).filter(Boolean))];
        if (!title || !description) return null;
        return { source: 'google-activity', title, description, links, images,
          occurredAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null,
          displayedTime: clean(time?.textContent), capturedAt: new Date().toISOString() };
      }).filter(Boolean);
  }
  async function identify(record) {
    const key = JSON.stringify([record.title, record.description, record.occurredAt, record.links]);
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
    return [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  async function collect() {
    const records = new Map((await store.read()).map(r => [r.id, r]));
    for (const record of parse()) {
      const id = await identify(record);
      if (!records.has(id)) records.set(id, { id, ...record });
    }
    await store.write([...records.values()]);
    return records.size;
  }
  async function exportJSON() {
    const blob = new Blob([JSON.stringify(await store.read(), null, 2)], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href; a.download = 'jardim-google-activity.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  const host = document.createElement('div');
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<style>:host{all:initial}section{position:fixed;bottom:16px;right:16px;z-index:2147483647;background:#202124;color:#fff;padding:12px;border-radius:12px;font:14px system-ui;max-width:280px;box-shadow:0 4px 20px #0005}button{font:inherit;margin:4px;padding:8px;border:0;border-radius:6px;cursor:pointer}p{margin:8px 0;overflow-wrap:anywhere}</style><section><strong>🌻 Jardim Collector</strong><p role="status">Captura local, sem envio automático.</p><button id="capture">Capturar página</button><button id="export">Exportar JSON</button></section>';
  const status = shadow.querySelector('p');
  let busy = false;
  async function run(action) {
    if (busy) return;
    busy = true;
    try { await action(); } catch (error) { status.textContent = String(error); }
    finally { busy = false; }
  }
  shadow.querySelector('#capture').onclick = () => run(async () => {
    const count = await collect();
    status.textContent = count + ' registros locais. Se zero, o parser precisa de adaptação.';
  });
  shadow.querySelector('#export').onclick = () => run(exportJSON);
})();
