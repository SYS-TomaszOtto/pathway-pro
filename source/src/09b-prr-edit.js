// Writing a PRR inside Pathway Pro (like the server copy's editor, Nov 2026). The report is a plain-text file in the
// Reports folder, "PRR - Attribute 2.md": "# title", "## 2b – heading", "Evidence: CO-14, CA-00 to CA-18", "{CO-14} text".
// It is read by the same parser as the Word reports. When a Word file covers the same sections, the in-app report is the
// one that counts; the Word file is kept for its comments (Make Word saves a dated copy for the mentor to comment on).
// Earlier versions: ice-data/prr-history/<group>/<time>.md, at most one every 10 minutes plus every manual save, last 30.

const notePath = (g) => `${FOLDERS.prr}/PRR - Attribute ${g}.md`;
const noteGroup = (path) => (/PRR - Attribute (.+)\.md$/.exec(path) || [])[1];
const NOTE_MEM = {};          // sample data: path -> text (never written)
const NOTE_HIST_MEM = {};     // sample data: group -> [{name, text}]
let ED = null;                // the open editor: {group, path, saved, mtime, origin, lastHist}

// One paragraph per non-empty line; "#" lines are headings.
const noteParas = (text) => String(text).split('\n').map((l) => l.trim()).filter(Boolean)
  .map((l) => { const h = /^(#{1,3})\s+(.*)$/.exec(l); return h ? { text: h[2], style: h[1].length === 1 ? 'Title' : 'Heading' + (h[1].length - 1) } : { text: l.replace(/\*\*|__/g, ''), style: '' }; });
const noteDoc = (path, text, mtime) => ({ path, name: path.split('/').pop(), mtime, doc: parsePrr(noteParas(text)), comments: [], edits: [], error: null, kind: 'note' });

async function readNote(path) {
  if (S.demo) return path in NOTE_MEM ? { text: NOTE_MEM[path], mtime: 0 } : null;
  try { const f = await getFile(path, isMentor() ? 'other' : 'own'); return { text: await f.text(), mtime: f.lastModified }; } catch (_) { return null; }
}

// A starting text: the Word draft for this attribute converted, or headings with the mapped evidence.
async function noteStart(g) {
  const grp = GROUPS.find((x) => String(x.group) === String(g));
  const subs = SUBS.filter((a) => String(a.group) === String(g));
  const word = Object.values(S.prr).find((r) => r.kind !== 'note' && r.doc.sections.some((s) => subs.some((a) => a.id === s.id)));
  if (word && !S.demo) {
    try {
      const parsed = await parseDocx(await (await getFile(word.path)).arrayBuffer());
      const lines = parsed.paragraphs.filter((p) => p.text).map((p) => {
        const h = HEADING_RE.exec(p.text);
        if (h && subIdFromHeading(h[1]) && (/^heading/i.test(p.style) || p.text.length < 250)) return '\n## ' + p.text;
        return /^title$/i.test(p.style) ? '# ' + p.text : p.text + '\n';
      });
      return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n', origin: word.name };
    } catch (_) { /* fall back to the template */ }
  }
  const cov = coverage();
  const parts = [`# Attribute ${g} – ${grp ? grp.title : ''}`];
  for (const a of subs) {
    const codes = [...new Set(LEVELS.flatMap((l) => cov[a.id][l].map((i) => i.code)).filter(Boolean))].sort(natural);
    parts.push(`## ${a.id} – ${a.text}`, `Evidence: ${codes.join(', ')}`, ...(codes.length ? codes.map((c) => `{${c}} …`) : ['…']));
  }
  return { text: parts.join('\n\n') + '\n', origin: '' };
}

// ---------- the automatic Evidence line (27 Nov 2026) ----------
// Under each "## 2b" heading the Evidence line lists what is mapped to 2b on the Evidence page (any level), so nobody
// types it. Codes typed in by hand stay (shown amber when not mapped); codes the app put in earlier drop out once they
// are no longer mapped. P().prrAuto = { '2b': ['CO-14', ...] } remembers what the app put in last time.
const mappedItems = (sub) => evidenceItems().filter((i) => ((i.rec && i.rec.maps) || []).some((m) => m.sub === sub));
const mappedCodes = (sub) => [...new Set(mappedItems(sub).map((i) => i.code).filter(Boolean))].sort(natural);

// ['CA-00','CA-01','CA-02','CO-14'] -> "CA-00 to CA-02, CO-14" (runs of three or more are shortened)
function compressCodes(codes) {
  const list = [...new Set(codes)].sort(natural), out = [];
  const part = (c) => { const m = /^([A-Z]{2,3})-(\d+)$/.exec(c); return m ? [m[1], m[2]] : [c, '']; };
  for (let i = 0; i < list.length;) {
    let j = i;
    while (j + 1 < list.length) {
      const [p, n] = part(list[j]), [p2, n2] = part(list[j + 1]);
      if (n && p2 === p && n2.length === n.length && +n2 === +n + 1) j++; else break;
    }
    out.push(j - i >= 2 ? `${list[i]} to ${list[j]}` : list.slice(i, j + 1).join(', '));
    i = j + 1;
  }
  return out.join(', ');
}

const edHeadId = (line) => { const h = /^#{2,3}\s+(.*)$/.exec(line.trim()); const m = h && HEADING_RE.exec(h[1]); return (m && subIdFromHeading(m[1])) || null; };
const HAS_TAG = /\{\s*[A-Z]{2,3}-\d{2,3}\s*\}/;

// Bring every Evidence line of one attribute's report in step with the mappings.
// Returns { text, changed: [sub ids], added: [sub ids given a new heading], auto: { sub: codes } }.
function syncEvidenceLines(text, g, prev = {}) {
  const subs = SUBS.filter((a) => String(a.group) === String(g));
  const lines = String(text).split('\n');
  const changed = [], added = [], auto = {};
  const heads = () => lines.map((l, i) => ({ id: edHeadId(l), at: i })).filter((h) => h.id && subs.some((a) => a.id === h.id));
  const found = heads();
  for (let k = found.length - 1; k >= 0; k--) {
    const { id, at } = found[k];
    let end = lines.length;
    for (let i = at + 1; i < lines.length; i++) if (/^#{1,3}\s/.test(lines[i].trim())) { end = i; break; }
    let ev = -1;
    for (let i = at + 1; i < end; i++) { const t = lines[i].trim(); if (EVIDENCE_RE.test(t)) { ev = i; break; } if (HAS_TAG.test(t)) break; }
    const mapped = mappedCodes(id);
    auto[id] = mapped;
    if (found.findIndex((h) => h.id === id) !== k) continue;   // the same heading twice: only the first is kept in step
    const had = ev >= 0 ? expandCodes(EVIDENCE_RE.exec(lines[ev].trim())[1]) : [];
    const was = new Set(prev[id] || []);
    const want = [...new Set([...had.filter((c) => mapped.includes(c) || !was.has(c)), ...mapped])].sort(natural);
    if (want.length === had.length && want.every((c) => had.includes(c))) continue;
    const line = 'Evidence: ' + compressCodes(want);
    if (ev >= 0) lines[ev] = line; else lines.splice(at + 1, 0, '', line);
    changed.push(id);
  }
  // a requirement with mapped evidence but no heading yet: add the heading and its line in framework order
  for (const a of subs) {
    const mapped = mappedCodes(a.id);
    if (!mapped.length || found.some((h) => h.id === a.id)) continue;
    auto[a.id] = mapped;
    const order = subs.indexOf(a), next = heads().find((h) => subs.findIndex((x) => x.id === h.id) > order);
    const block = [`## ${a.id} – ${a.text}`, '', 'Evidence: ' + compressCodes(mapped), ''];
    if (next) lines.splice(next.at, 0, ...block);
    else { while (lines.length && !lines[lines.length - 1].trim()) lines.pop(); lines.push('', ...block); }
    added.push(a.id);
  }
  return { text: lines.join('\n'), changed: changed.reverse(), added, auto };
}

// The evidence list in the side panel for one section: one row per item, green / red / amber, never colour alone.
function evidenceRows(s) {
  const mapped = mappedCodes(s.id), said = new Set(s.mentioned || s.discussed);
  const codes = [...new Set([...s.listed, ...mapped])].sort(natural);
  const rows = codes.map((code) => {
    const it = itemByCode(code), on = mapped.includes(code), yes = said.has(code);
    return { code, title: it ? it.title : '', known: !!it, mapped: on, written: yes, state: !on ? 'unmapped' : yes ? 'yes' : 'no' };
  });
  const nocode = mappedItems(s.id).filter((i) => !i.code);
  return { rows, nocode };
}
function evidenceListHtml(s, ed) {
  const { rows, nocode } = evidenceRows(s);
  if (!rows.length && !nocode.length) return `<p class="small muted">No evidence mapped to ${esc(s.id)} yet. Map some on the Evidence page and it appears on the Evidence line here.</p>`;
  const done = rows.filter((r) => r.mapped && r.written).length, total = rows.filter((r) => r.mapped).length;
  const ICON = { yes: '✓', no: '✗', unmapped: '!' };
  return `<h3 class="ev-head">Evidence for ${esc(s.id)} <span class="small muted">${done} of ${total} written about</span></h3>
    <ul class="ev-list">${rows.map((r) => {
      const state = r.state === 'yes' ? 'Written about' : r.state === 'no' ? 'Not written about yet' : `Not mapped to ${s.id}${r.written ? ', written about' : ', not written about yet'}`;
      return `<li class="ev-row ev-${r.state}"><span class="ev-icon" aria-hidden="true">${ICON[r.state]}</span><span class="ev-body"><span>${r.known ? codeLink(r.code) : esc(r.code)} <span class="ev-title">${esc(r.title)}</span></span>
        <span class="ev-state">${state}</span></span>${ed && !r.written && r.known ? `<button type="button" class="small ev-ins" data-ins="${esc(r.code)}" aria-label="Insert {${esc(r.code)}} at the cursor">Insert</button>` : ''}</li>`;
    }).join('')}${nocode.map((i) => `<li class="ev-row ev-nocode"><span class="ev-icon" aria-hidden="true">–</span><span class="ev-body"><span>${itemLink(i)}</span>
      <span class="ev-state">No code: give it one on the Evidence page</span></span></li>`).join('')}</ul>`;
}

const mdInline = (s) => linkify(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>')
  .replace(/\{\s*(<a [^>]*>[A-Z]{2,3}-\d{2,3}<\/a>|<span [^>]*>[A-Z]{2,3}-\d{2,3}<\/span>|[A-Z]{2,3}-\d{2,3})\s*\}/g, '<span class="ed-tag">$1</span>');
// marks = the parsed report: each code on an Evidence line gets ✓ (written about) or ✗ (not yet). Print leaves them out.
function notePreview(text, marks) {
  let sec = null;
  return String(text).split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const h = /^(#{1,3})\s+(.*)$/.exec(l);
    if (h) { const id = edHeadId(l); sec = marks && id ? marks.sections.find((x) => x.id === id) : null; return `<h${h[1].length + 1}>${mdInline(h[2])}</h${h[1].length + 1}>`; }
    const e = EVIDENCE_RE.exec(l);
    if (e && sec) {
      const said = new Set(sec.mentioned || []);
      return `<p class="ed-evline"><b>Evidence:</b> ${expandCodes(e[1]).map((c) => `<span class="ev-mark ev-${said.has(c) ? 'yes' : 'no'}">${linkify(c)}<span class="ev-icon">${said.has(c) ? '✓' : '✗'}</span><span class="sr-only">${said.has(c) ? ' written about' : ' not written about yet'}</span></span>`).join(' ')}</p>`;
    }
    return e ? `<p class="ed-evline"><b>Evidence:</b> ${mdInline(e[1])}</p>` : `<p>${mdInline(l)}</p>`;
  }).join('');
}

VIEWS.edit = async (arg) => {
  await scanEvidence();
  await loadReports();
  const g = GROUPS.some((x) => String(x.group) === arg) ? arg : String((GROUPS[0] || {}).group);
  const grp = GROUPS.find((x) => String(x.group) === g) || { title: '' };
  const path = notePath(g);
  const found = await readNote(path);
  let text, origin = 'note', from = '';
  if (found) text = found.text;
  else if (!canEdit()) return `<a href="#reports">← Reports</a><h1>PRR · Attribute ${esc(g)}</h1><p class="muted">Not written in Pathway Pro yet.</p>`;
  else { const st = await noteStart(g); text = st.text; from = st.origin; origin = from ? 'word' : 'new'; }
  let synced = { changed: [], added: [] };
  if (canEdit()) {
    synced = syncEvidenceLines(text, g, (P().prrAuto || {}));
    text = synced.text;
    const before = JSON.stringify(P().prrAuto || {});
    P().prrAuto = Object.assign(P().prrAuto || {}, synced.auto);
    if (JSON.stringify(P().prrAuto) !== before) changed();
  }
  ED = { group: g, path, saved: found ? found.text : '', mtime: found ? found.mtime : 0, origin, from, lastHist: 0, synced };
  const ed = canEdit();
  return `<a href="#reports">← Reports</a>
    <div class="row spread"><h1>PRR · Attribute ${esc(g)} <span class="small muted">${esc(grp.title)}</span></h1><span class="save-state" id="edState">${origin === 'note' ? 'Saved' : 'Not saved yet'}</span></div>
    <div class="row ed-groups" aria-label="Attribute">${GROUPS.map((x) => `<a class="btn small${String(x.group) === g ? ' on' : ''}" href="#edit/${esc(x.group)}"${String(x.group) === g ? ' aria-current="page"' : ''}>${esc(x.group)}</a>`).join('')}</div>
    <div class="row" data-dock>${ed ? '<button type="button" class="primary" id="edSave" title="Ctrl+S">Save</button><button type="button" id="edTag" title="Type { or a code like CO- to get suggestions">Insert evidence…</button><button type="button" id="edEvLine">Evidence line</button><button type="button" id="edWord" title="Save a dated Word copy for your mentor to comment on">Make Word</button>' : ''}
      <button type="button" id="edPrint">Print / PDF</button><button type="button" id="edHist">History</button></div>
    ${origin === 'word' ? `<div class="banner">Converted from your Word draft (${esc(ED.from)}). It becomes a report in Pathway Pro when you press <b>Save</b>; the Word file is left as it is.</div>`
      : origin === 'new' ? '<div class="banner">A new report with a heading for each requirement and the evidence you have mapped. It is created when you press <b>Save</b>.</div>' : ''}
    ${synced.changed.length || synced.added.length ? `<div class="banner" role="status">Evidence lines brought up to date from the Evidence page:${synced.changed.length ? ` updated ${synced.changed.map(esc).join(', ')}` : ''}${synced.changed.length && synced.added.length ? ';' : ''}${synced.added.length ? ` new heading${synced.added.length > 1 ? 's' : ''} for ${synced.added.map(esc).join(', ')}` : ''}.${origin === 'note' ? ' Saved by itself in a moment.' : ''}</div>` : ''}
    <div class="ed-grid">
      <div class="ed-src"><textarea id="edSrc" spellcheck="true" aria-label="Report text"${ed ? '' : ' readonly'}>${esc(text)}</textarea><div id="edSuggest" class="ed-suggest" role="listbox" aria-label="Evidence codes" hidden></div></div>
      <div class="card ed-side" id="edSide" aria-live="polite"></div>
      <div class="card prr-doc" id="edPreview" aria-label="Preview"></div>
    </div>
    <p class="small muted"><code>## 2b – heading</code> starts a section, <code>Evidence: CO-14, CA-00 to CA-18</code> lists its evidence (filled in for you from the Evidence page), <code>{CO-14}</code> starts the write-up about that item (it turns green once you write about it, or just mention CO-14 in a sentence), <code>**bold**</code>, <code>*italic*</code>.
      ${ed ? 'Saves by itself two seconds after you stop typing.' : ''} The file is <code>${esc(path)}</code>.</p>`;
};

function edCurrentSection() {
  const src = $('#edSrc');
  const before = src.value.slice(0, src.selectionStart).split('\n').reverse();
  for (const l of before) { const h = /^#{2,3}\s+(.*)$/.exec(l.trim()); const m = h && HEADING_RE.exec(h[1]); const id = m && subIdFromHeading(m[1]); if (id) return id; }
  return null;
}
// The side panel when the cursor is not in a section (as on opening): every section's green / red list, with a total.
function evidenceOverviewHtml(doc) {
  const secs = doc.sections.filter((s) => s.id);
  let done = 0, total = 0;
  for (const s of secs) { const { rows } = evidenceRows(s); total += rows.filter((r) => r.mapped).length; done += rows.filter((r) => r.mapped && r.written).length; }
  const left = total - done;
  const sum = !total ? '<p class="small muted">No evidence mapped to this attribute yet.</p>'
    : left ? `<p class="issue warn ev-total">${left} of ${total} mapped item${total === 1 ? '' : 's'} not written about yet</p>`
    : `<p class="small good ev-total">All ${total} mapped item${total === 1 ? '' : 's'} written about</p>`;
  return `<h2>Evidence in this report</h2>${sum}
    ${secs.map((s) => `<section class="ev-sec">${evidenceListHtml(s, false)}<button type="button" class="small" data-goto="${esc(s.id)}">Go to ${esc(s.id)}</button></section>`).join('')}
    <p class="muted small">Put the cursor in a section to see its checks and insert evidence.</p>`;
}
// Cursor position at the end of a section's text (before the next heading).
function edSectionEnd(text, id) {
  let pos = 0, inside = false;
  for (const l of text.split('\n')) {
    const h = /^#{2,3}\s+(.*)$/.exec(l.trim()), m = h && HEADING_RE.exec(h[1]), sid = m && subIdFromHeading(m[1]);
    if (h && inside) return Math.max(0, pos - 1);
    if (sid === id) inside = true;
    pos += l.length + 1;
  }
  return inside ? text.length : -1;
}
function edCheck() {
  const src = $('#edSrc');
  if (!src) return;
  const doc = parsePrr(noteParas(src.value));
  const prev = $('#edPreview'), y = prev.scrollTop;
  prev.innerHTML = notePreview(src.value, doc) || '<p class="muted">Nothing written yet.</p>';
  prev.scrollTop = y;
  const items = evidenceItems();
  const codes = new Set(items.map((i) => i.code).filter(Boolean));
  const mapped = new Set(items.flatMap((i) => ((i.rec && i.rec.maps) || []).map((m) => i.code + '|' + m.sub)));
  const missing = SUBS.filter((a) => String(a.group) === ED.group && !doc.sections.some((s) => s.id === a.id)).map((a) => a.id);
  const id = edCurrentSection(), s = doc.sections.find((x) => x.id === id);
  const miss = missing.length ? `<p class="issue warn">No heading yet for ${missing.join(', ')}</p>` : '';
  if (!s) { $('#edSide').innerHTML = evidenceOverviewHtml(doc) + miss; return; }
  const issues = sectionChecks(s, codes, mapped);
  $('#edSide').innerHTML = `<h2>${subLink(s.id)} ${prrChip(s.state === 'draft' && !issues.some((i) => i[0] !== 'info') ? 'ready' : s.state)}</h2>
    <p class="small">${s.words} words</p>
    ${evidenceListHtml(s, canEdit())}
    ${issues.map(([lv, t]) => `<div class="issue ${lv}">${linkify(t)}</div>`).join('') || '<p class="small good">No problems found by the checks.</p>'}${miss}
    <p class="small"><a href="#feedback?sub=${esc(s.id)}">Feedback on ${esc(s.id)}</a></p>`;
}

async function edSave(manual) {
  const src = $('#edSrc');
  if (!ED || !src || !canEdit()) return;
  clearTimeout(edSave.t);
  const text = src.value;
  if (text === ED.saved && ED.origin === 'note' && !manual) return;
  const state = $('#edState');
  try {
    if (!S.demo && ED.mtime) {
      const now = await readNote(ED.path);
      if (now && now.mtime > ED.mtime + 1000 && now.text !== ED.saved) { edConflict(now); return; }
    }
    // keep the previous version: on a manual save, or at most every 10 minutes
    if (ED.saved && ED.saved !== text && (manual || Date.now() - ED.lastHist > 600000)) {
      ED.lastHist = Date.now();
      const name = localIso().replace(/[:T]/g, '-') + '.md';
      if (S.demo) (NOTE_HIST_MEM[ED.group] = NOTE_HIST_MEM[ED.group] || []).push({ name, text: ED.saved });
      else {
        const dir = `${DATA_DIR}/prr-history/${ED.group}`;
        await writeFile(S.own, `${dir}/${name}`, ED.saved);
        const old = (await listDir(S.own, dir)).map((f) => f.name).sort();
        const h = await subDir(S.own, dir);
        for (const n of old.slice(0, Math.max(0, old.length - 30))) await h.removeEntry(n);
      }
    }
    if (S.demo) { NOTE_MEM[ED.path] = text; ED.mtime = Date.now(); }
    else ED.mtime = await writeFile(S.own, ED.path, text);
    S.prr[ED.path] = noteDoc(ED.path, text, ED.mtime);
    if (ED.origin !== 'note') { ED.origin = 'note'; $$('#main .banner').forEach((b) => b.remove()); toast('Saved as a report in Pathway Pro'); }
    ED.saved = text;
    if (state) { state.textContent = S.demo ? 'Not saved (sample)' : 'Saved ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); state.className = 'save-state'; }
  } catch (err) {
    if (state) { state.textContent = 'Not saved'; state.className = 'save-state bad'; }
    toast('Could not save the report: ' + err.message, 'error');
  }
}

function edConflict(now) {
  const d = dialog(`<h2>The report changed somewhere else</h2><p>It was saved on another computer (or by OneDrive) after you opened it here. Which version do you want?</p>
    <div class="row" style="justify-content:flex-end;margin-top:1rem"><button id="edKeep">Keep mine and overwrite it</button><button class="primary" id="edTheirs">Load the other version (my unsaved edits are lost)</button></div>`);
  $('#edTheirs', d).addEventListener('click', () => { d.close(); $('#edSrc').value = ED.saved = now.text; ED.mtime = now.mtime; edCheck(); toast('Loaded the other version'); });
  $('#edKeep', d).addEventListener('click', () => { d.close(); ED.mtime = now.mtime; edSave(true); });
}

// ---------- evidence code suggestions ----------
function edToken() { const src = $('#edSrc'); const m = src.value.slice(0, src.selectionStart).match(/(\{\s*[A-Z]{0,3}-?\d{0,3}|\b[A-Z]{2,3}-\d{0,3})$/); return m ? m[0] : null; }
function edSuggest(forced) {
  const tok = forced !== undefined ? forced : edToken(), box = $('#edSuggest');
  if (tok === null) { box.hidden = true; return; }
  const q = tok.replace(/[{\s-]/g, '').toUpperCase();
  const list = evidenceItems().filter((i) => i.code && i.code.replace('-', '').startsWith(q)).slice(0, 30);
  if (!list.length) { box.hidden = true; return; }
  box.innerHTML = list.map((i, n) => `<div role="option" data-code="${esc(i.code)}" class="${n ? '' : 'on'}" aria-selected="${!n}"><b>${esc(i.code)}</b> ${esc(i.title)}</div>`).join('');
  box.dataset.token = forced !== undefined ? '' : tok;
  box.hidden = false;
}
function edInsert(code) {
  const src = $('#edSrc'), box = $('#edSuggest'), tok = box.dataset.token || '';
  src.setRangeText(`{${code}} `, src.selectionStart - tok.length, src.selectionStart, 'end');
  box.hidden = true; src.focus(); src.dispatchEvent(new Event('input'));
}

VIEWS.edit.after = () => {
  const src = $('#edSrc');
  if (!src) return;
  edCheck();
  const on = (id, fn) => { const el = $('#' + id); if (el) el.addEventListener('click', fn); };
  src.addEventListener('input', () => {
    if (!canEdit()) return;
    const st = $('#edState'); st.textContent = ED.origin === 'note' ? 'Unsaved changes' : 'Not saved yet';
    clearTimeout(edCheck.t); edCheck.t = setTimeout(edCheck, 600);
    if (ED.origin === 'note') { clearTimeout(edSave.t); edSave.t = setTimeout(edSave, 2000); }
    edSuggest();
  });
  ['click', 'keyup'].forEach((ev) => src.addEventListener(ev, (e) => { if (!['ArrowUp', 'ArrowDown', 'Enter', 'Tab', 'Escape'].includes(e.key)) { clearTimeout(edCheck.t); edCheck.t = setTimeout(edCheck, 150); } }));
  src.addEventListener('keydown', (e) => {
    const box = $('#edSuggest');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); edSave(true); return; }
    if (box.hidden) return;
    const opts = $$('[data-code]', box), cur = opts.findIndex((x) => x.classList.contains('on'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = (cur + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
      opts.forEach((x, i) => { x.classList.toggle('on', i === n); x.setAttribute('aria-selected', i === n); }); opts[n].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); edInsert(opts[Math.max(cur, 0)].dataset.code); }
    else if (e.key === 'Escape') { e.preventDefault(); box.hidden = true; }
  });
  $('#edSuggest').addEventListener('mousedown', (e) => { const d = e.target.closest('[data-code]'); if (d) { e.preventDefault(); edInsert(d.dataset.code); } });
  $('#edSide').addEventListener('mousedown', (e) => { if (e.target.closest('[data-ins]')) e.preventDefault(); });   // keep the cursor in the text
  $('#edSide').addEventListener('click', (e) => {
    const go = e.target.closest('[data-goto]');
    if (go) {
      const at = edSectionEnd(src.value, go.dataset.goto);
      if (at >= 0) { src.focus(); src.setSelectionRange(at, at); src.blur(); src.focus(); edCheck(); }
      return;
    }
    const b = e.target.closest('[data-ins]');
    if (!b || !canEdit()) return;
    // a new paragraph at the end of the line the cursor is on
    const v = src.value, eol = v.indexOf('\n', src.selectionStart), at = eol < 0 ? v.length : eol;
    const line = v.slice(v.lastIndexOf('\n', at - 1) + 1, at).trim();
    src.setRangeText((line ? '\n\n' : '') + `{${b.dataset.ins}} `, at, at, 'end');
    $('#edSuggest').hidden = true; src.focus(); src.dispatchEvent(new Event('input'));
  });
  if (ED.origin === 'note' && (ED.synced.changed.length || ED.synced.added.length)) src.dispatchEvent(new Event('input'));
  on('edSave', () => edSave(true));
  on('edTag', () => { src.focus(); edSuggest(''); });
  on('edEvLine', () => {
    const before = src.value.slice(0, src.selectionStart), at = before.lastIndexOf('\n## ');
    if (!edCurrentSection() || at < 0 && !/^## /.test(src.value)) { toast('Put the cursor under a "## 2b – …" heading first', 'error'); return; }
    const pos = src.value.indexOf('\n', at + 1);
    src.setRangeText('\n\nEvidence: ', pos < 0 ? src.value.length : pos, pos < 0 ? src.value.length : pos, 'end'); src.focus(); src.dispatchEvent(new Event('input'));
  });
  on('edWord', (e) => { if (!demoBlocked()) act(e.currentTarget, edMakeWord, (p) => `Saved ${p}. Share it with your mentor to comment in Word; their comments show on Feedback.`); });
  on('edPrint', () => {
    const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>PRR · Attribute ${esc(ED.group)}</title><style>body{font:15px/1.55 Calibri,system-ui,sans-serif;max-width:800px;margin:24px auto;padding:0 16px;color:#111}
      h2{font-size:22px}h3{font-size:17px;margin-top:22px}a{color:inherit;text-decoration:none}.ed-tag{font-weight:600}</style></head><body>${notePreview(src.value)}<script>print()<\/script></body></html>`;
    const url = URL.createObjectURL(new Blob([page], { type: 'text/html' }));
    if (!window.open(url, '_blank')) download(new Blob([page], { type: 'text/html' }), `PRR - Attribute ${ED.group}.html`);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
  on('edHist', edHistory);
};
document.addEventListener('visibilitychange', () => { if (document.hidden && ED && $('#edSrc') && ED.origin === 'note') edSave(); });
// Leaving the editor saves first (the page is drawn again on every hash change).
window.addEventListener('hashchange', (e) => { if (ED && ED.origin === 'note' && /#edit\//.test(e.oldURL) && $('#edSrc')) edSave(); }, true);

async function edMakeWord() {
  const src = $('#edSrc'); await edSave(true);
  const blocks = String(src.value).split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const h = /^(#{1,3})\s+(.*)$/.exec(l), plain = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
    return h ? { type: ['title', 'h1', 'h2'][h[1].length - 1], text: plain(h[2]) } : { type: 'p', text: plain(l) };
  });
  let name = `PRR - Attribute ${ED.group} - for comments ${today()}.docx`;
  for (let n = 2; await exists(S.own, `${FOLDERS.prr}/${name}`); n++) name = `PRR - Attribute ${ED.group} - for comments ${today()} (${n}).docx`;
  await writeFile(S.own, `${FOLDERS.prr}/${name}`, makeDocx(blocks));
  await loadReports();
  return `${FOLDERS.prr}/${name}`;
}

async function edHistory() {
  const g = ED.group;
  let list = [];
  if (S.demo) list = (NOTE_HIST_MEM[g] || []).map((x) => ({ name: x.name, read: async () => x.text }));
  else list = (await listDir(isMentor() ? S.other : S.own, `${DATA_DIR}/prr-history/${g}`)).map((f) => ({ name: f.name, read: async () => (await f.handle.getFile()).text() }));
  list.sort((a, b) => (a.name < b.name ? 1 : -1));
  const when = (n) => n.replace(/\.md$/, '').replace(/^(\d{4}-\d\d-\d\d)-(\d\d)-(\d\d)-(\d\d)$/, '$1 $2:$3');
  const d = dialog(`<h2>Earlier versions</h2><p class="small muted">A copy is kept when you press Save, and every 10 minutes while you write (the last 30).</p>
    <div class="ed-hist"><div>${list.length ? list.map((x, i) => `<div><button type="button" class="small" data-v="${i}">${esc(when(x.name))}</button></div>`).join('') : '<p class="muted">No earlier versions yet.</p>'}</div><pre class="ed-hist-text" id="edHistText"></pre></div>
    <div class="row" style="justify-content:flex-end;margin-top:1rem"><button type="button" id="edHistLoad" hidden>Load this version into the editor</button><button type="button" id="edHistClose">Close</button></div>`);
  let chosen = null;
  $$('[data-v]', d).forEach((b) => b.addEventListener('click', async () => { chosen = await list[+b.dataset.v].read(); $('#edHistText', d).textContent = chosen; $('#edHistLoad', d).hidden = !canEdit(); }));
  $('#edHistClose', d).addEventListener('click', () => d.close());
  $('#edHistLoad', d).addEventListener('click', () => { const src = $('#edSrc'); src.value = chosen; d.close(); src.dispatchEvent(new Event('input')); toast('Earlier version loaded; it saves like any edit'); });
}
