/**
 * The Party Ledger: Google Sheets backend.
 * Paste this into Extensions → Apps Script of your ledger spreadsheet, run setup() once,
 * then Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 *
 * Tabs it manages:
 *   Players     Name | Key | Role (player or dm). Hand each friend their key.
 *   Characters  One row per character. The summary columns are the source of truth:
 *               edit Level, HP, AC, scores or Conditions here and the website follows.
 *   Library     Homebrew and extra rules entries.
 *   History     Saved versions of characters (for undo and restoring deleted sheets).
 *   DM          The DM screen (initiative tracker, custom monsters).
 */
const TABS = {
  Players: ['Name', 'Key', 'Role'],
  Characters: ['ID', 'Owner', 'Name', 'Player', 'Class', 'Subclass', 'Species', 'Background', 'Level', 'HP', 'Max HP', 'Temp HP', 'AC', 'STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA', 'Conditions', 'Updated', 'Updated by', 'Data (JSON)'],
  Library: ['ID', 'Owner', 'Kind', 'Name', 'Source', 'Updated', 'Data (JSON)'],
  History: ['Time', 'Character ID', 'Character', 'By', 'Change', 'Data (JSON)'],
  DM: ['Key', 'Updated', 'Data (JSON)']
};
// Summary columns that override the JSON when you edit them in the sheet.
const SUMMARY = { 'Name': 'name', 'Player': 'player', 'Class': 'cls', 'Subclass': 'sub', 'Species': 'species', 'Background': 'bg', 'Level': 'level', 'HP': 'hp', 'Max HP': 'max', 'Temp HP': 'tmp', 'AC': 'ac', 'Conditions': 'cond' };
const ABIL = { 'STR': 'str', 'DEX': 'dex', 'CON': 'con', 'INT': 'int', 'WIS': 'wis', 'CHA': 'cha' };
const NUMERIC = ['level', 'hp', 'max', 'tmp', 'ac'];
const HISTORY_GAP_MS = 3 * 60 * 1000;

function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const head = TABS[name];
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const players = ss.getSheetByName('Players');
  if (players.getLastRow() < 2) players.appendRow(['DM', newKey(), 'dm']);
  bump();
  return 'Ready. Your DM key is in the Players tab.';
}

function doGet() { return out({ ok: true, app: 'Party Ledger API' }); }

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ error: 'bad_request' }); }
  const who = whoIs(req.key);
  if (!who) return out({ error: 'bad_key' });
  const lock = LockService.getScriptLock();
  const writes = ['saveChar', 'deleteChar', 'transfer', 'saveLib', 'deleteLib', 'saveDM', 'addPlayer'];
  if (writes.indexOf(req.action) >= 0) lock.waitLock(20000);
  try { return out(handle(req, who)); }
  catch (err) { return out({ error: String(err && err.message || err) }); }
  finally { try { lock.releaseLock(); } catch (x) {} }
}

function handle(req, who) {
  const isDM = who.role === 'dm';
  switch (req.action) {
    case 'sync': {
      const v = version();
      if (req.since && String(req.since) === v) return { v: v, same: true, me: who };
      return { v: v, me: who, chars: readChars(), lib: readLib(), dm: readDM(), players: playerNames(isDM) };
    }
    case 'saveChar': {
      const sh = tab('Characters'), rows = values(sh), H = rows[0], id = String(req.id || '');
      if (!id || typeof req.data !== 'object') return { error: 'bad_request' };
      let r = findRow(rows, id);
      let owner = r > 0 ? rows[r][H.indexOf('Owner')] : (isDM && req.owner ? req.owner : who.name);
      if (r > 0 && !isDM && owner !== who.name) return { error: 'not_yours' };
      const row = charRow(H, id, owner, req.data, who.name);
      if (r > 0) sh.getRange(r + 1, 1, 1, H.length).setValues([row]); else sh.appendRow(row);
      maybeHistory(id, req.data, who.name, req.label || '', !!req.label);
      return { ok: true, v: bump(), owner: owner };
    }
    case 'deleteChar': {
      const sh = tab('Characters'), rows = values(sh), H = rows[0], r = findRow(rows, req.id);
      if (r < 1) return { ok: true, v: version() };
      if (!isDM && rows[r][H.indexOf('Owner')] !== who.name) return { error: 'not_yours' };
      const data = JSON.parse(rows[r][H.indexOf('Data (JSON)')] || '{}');
      maybeHistory(req.id, data, who.name, 'Deleted', true);
      sh.deleteRow(r + 1);
      return { ok: true, v: bump() };
    }
    case 'transfer': {
      if (!isDM) return { error: 'dm_only' };
      const sh = tab('Characters'), rows = values(sh), H = rows[0], r = findRow(rows, req.id);
      if (r < 1) return { error: 'not_found' };
      sh.getRange(r + 1, H.indexOf('Owner') + 1).setValue(safe(req.owner));
      return { ok: true, v: bump() };
    }
    case 'history': {
      const rows = values(tab('History')), H = rows[0], out = [], owners = {};
      values(tab('Characters')).slice(1).forEach(function (c) { owners[String(c[0])] = String(c[1]); });
      for (let i = rows.length - 1; i > 0 && out.length < 40; i--) {
        const row = rows[i], cid = String(row[1]);
        if (req.id && cid !== req.id) continue;
        if (!isDM && (owners[cid] ? owners[cid] !== who.name : row[3] !== who.name)) continue;
        out.push({ row: i + 1, t: +new Date(row[0]), id: row[1], name: row[2], by: row[3], change: row[4] });
      }
      return { items: out };
    }
    case 'historyData': {
      const sh = tab('History'), n = Number(req.row);
      if (!(n > 1)) return { error: 'bad_request' };
      const row = sh.getRange(n, 1, 1, TABS.History.length).getValues()[0];
      const owner = ownerOfHistory(row[1]);
      if (!isDM && owner && owner !== who.name) return { error: 'not_yours' };
      return { id: row[1], data: JSON.parse(row[5] || '{}') };
    }
    case 'saveLib': {
      const sh = tab('Library'), rows = values(sh), H = rows[0], id = String(req.id || '');
      if (!id || typeof req.data !== 'object') return { error: 'bad_request' };
      const r = findRow(rows, id);
      const owner = r > 0 ? rows[r][H.indexOf('Owner')] : who.name;
      if (r > 0 && !isDM && owner !== who.name) return { error: 'not_yours' };
      const d = req.data;
      const row = [id, safe(owner), safe(d.kind), safe(d.name), safe(d.src || 'Homebrew'), new Date(), JSON.stringify(d)];
      if (r > 0) sh.getRange(r + 1, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
      return { ok: true, v: bump() };
    }
    case 'deleteLib': {
      const sh = tab('Library'), rows = values(sh), H = rows[0], r = findRow(rows, req.id);
      if (r < 1) return { ok: true, v: version() };
      if (!isDM && rows[r][H.indexOf('Owner')] !== who.name) return { error: 'not_yours' };
      sh.deleteRow(r + 1);
      return { ok: true, v: bump() };
    }
    case 'saveDM': {
      if (!isDM) return { error: 'dm_only' };
      const sh = tab('DM'), rows = values(sh), r = findRow(rows, 'state');
      const row = ['state', new Date(), JSON.stringify(req.data || {})];
      if (r > 0) sh.getRange(r + 1, 1, 1, 3).setValues([row]); else sh.appendRow(row);
      return { ok: true, v: bump() };
    }
    case 'addPlayer': {
      if (!isDM) return { error: 'dm_only' };
      const name = String(req.name || '').trim();
      if (!name) return { error: 'bad_request' };
      if (playerNames(true).some(function (p) { return p.name.toLowerCase() === name.toLowerCase(); })) return { error: 'exists' };
      const key = newKey();
      tab('Players').appendRow([safe(name), key, req.role === 'dm' ? 'dm' : 'player']);
      return { ok: true, key: key, v: bump() };
    }
  }
  return { error: 'unknown_action' };
}

/* ---------- helpers ---------- */
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function tab(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function values(sh) { return sh.getDataRange().getValues(); }
function findRow(rows, id) { for (let i = 1; i < rows.length; i++) if (String(rows[i][0]) === String(id)) return i; return -1; }
function safe(v) { v = v == null ? '' : v; return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function newKey() { return Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function version() { return PropertiesService.getScriptProperties().getProperty('v') || '0'; }
function bump() { const v = String(Date.now()); PropertiesService.getScriptProperties().setProperty('v', v); return v; }
function onEdit() { bump(); } // editing the sheet by hand tells the website to refresh

function whoIs(key) {
  if (!key) return null;
  const rows = values(tab('Players'));
  for (let i = 1; i < rows.length; i++) if (String(rows[i][1]) === String(key) && rows[i][0]) return { name: String(rows[i][0]), role: String(rows[i][2] || 'player').toLowerCase() };
  return null;
}
function playerNames(isDM) {
  return values(tab('Players')).slice(1).filter(function (r) { return r[0]; }).map(function (r) {
    const p = { name: String(r[0]), role: String(r[2] || 'player').toLowerCase() };
    if (isDM) p.key = String(r[1]);
    return p;
  });
}
function charRow(H, id, owner, d, by) {
  const row = H.map(function () { return ''; });
  const set = function (col, v) { const i = H.indexOf(col); if (i >= 0) row[i] = safe(v); };
  set('ID', id); set('Owner', owner); set('Updated', new Date()); set('Updated by', by);
  Object.keys(SUMMARY).forEach(function (col) { set(col, d[SUMMARY[col]]); });
  Object.keys(ABIL).forEach(function (col) { set(col, d.ab ? d.ab[ABIL[col]] : ''); });
  set('Data (JSON)', JSON.stringify(d));
  return row;
}
function readChars() {
  const rows = values(tab('Characters')), H = rows[0], out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i], id = String(r[0]); if (!id) continue;
    let d = {}; try { d = JSON.parse(r[H.indexOf('Data (JSON)')] || '{}'); } catch (e) {}
    Object.keys(SUMMARY).forEach(function (col) {
      const v = r[H.indexOf(col)], k = SUMMARY[col];
      if (v === '' || v == null) return;
      d[k] = NUMERIC.indexOf(k) >= 0 ? Number(v) : String(v);
    });
    d.ab = d.ab || {};
    Object.keys(ABIL).forEach(function (col) { const v = r[H.indexOf(col)]; if (v !== '' && v != null) d.ab[ABIL[col]] = Number(v); });
    out.push({ id: id, owner: String(r[H.indexOf('Owner')]), by: String(r[H.indexOf('Updated by')]), at: +new Date(r[H.indexOf('Updated')]) || 0, data: d });
  }
  return out;
}
function readLib() {
  const rows = values(tab('Library')), H = rows[0], out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i]; if (!r[0]) continue;
    let d = {}; try { d = JSON.parse(r[H.indexOf('Data (JSON)')] || '{}'); } catch (e) {}
    out.push({ id: String(r[0]), owner: String(r[1]), data: d });
  }
  return out;
}
function readDM() {
  const rows = values(tab('DM')), r = findRow(rows, 'state');
  if (r < 1) return {};
  try { return JSON.parse(rows[r][2] || '{}'); } catch (e) { return {}; }
}
function ownerOfHistory(id) {
  const rows = values(tab('Characters')), r = findRow(rows, id);
  return r > 0 ? String(rows[r][1]) : '';
}
function maybeHistory(id, data, by, change, force) {
  const sh = tab('History'), last = sh.getLastRow();
  if (!force && last > 1) {
    const rows = sh.getRange(Math.max(2, last - 30), 1, Math.min(31, last - 1), 2).getValues();
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i][1] === id) { if (Date.now() - new Date(rows[i][0]) < HISTORY_GAP_MS) return; break; }
  }
  sh.appendRow([new Date(), id, safe(data.name || ''), safe(by), safe(change || 'Edited'), JSON.stringify(data)]);
}
