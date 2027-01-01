/**
 * The Party Ledger: Google Sheets backend.
 * Paste this into Extensions → Apps Script of your ledger spreadsheet, run setup() once,
 * then Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 * After changing this code: Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy.
 *
 * Tabs:
 *   Players      Name | Key | Role (player or dm). Hand each friend their key.
 *   Characters   Index of character tabs: who owns which tab, plus extra details the sheet layout has no room for.
 *   <one tab per character>  The "DND Character Sheet" layout (sections marked with x in column A).
 *                Edit anything there and the website follows. Copy an existing character tab into this
 *                spreadsheet and it is picked up automatically. A tab named "Blank Character" is used as the
 *                template for new characters if present.
 *   Library      Homebrew and extra rules entries.
 *   History      Saved versions of characters (for restoring and undeleting).
 *   DM           The DM screen (initiative tracker, custom monsters).
 */
const TABS = {
  Players: ['Name', 'Key', 'Role'],
  Characters: ['ID', 'Owner', 'Sheet ID', 'Tab', 'Name', 'Updated', 'Updated by', 'Extra data (JSON)'],
  Library: ['ID', 'Owner', 'Kind', 'Name', 'Source', 'Updated', 'Data (JSON)'],
  History: ['Time', 'Character ID', 'Character', 'By', 'Change', 'Data (JSON)'],
  DM: ['Key', 'Updated', 'Data (JSON)'],
  Rolls: ['Time', 'By', 'Character', 'Roll'],
  Art: ['ID', 'Updated', 'Image data (split across columns)'],
  Maps: ['ID', 'Updated', 'Map data (JSON, split across columns)']
};
const SYSTEM_TABS = Object.keys(TABS).concat(['Blank Character', 'Characters (old)']);
const HISTORY_GAP_MS = 3 * 60 * 1000;
const AB = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const ABN = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];
const ABS = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' };
const SKILLS = [['Acrobatics', 'Dex', 'Balance, tumble, and move through difficult spaces'], ['Arcana', 'Int', 'Knowledge about magic and magical creatures'], ['Athletics', 'Str', 'Climb, swim, jump, grapple, and perform feats of strength'], ['Deception', 'Cha', 'Lie, mislead, or disguise your intentions'], ['History', 'Int', 'Recall historical events, people, places, and cultures'], ['Insight', 'Wis', 'Read emotions, motives, and whether someone is being truthful'], ['Intimidation', 'Cha', 'Influence someone through threats or force of personality'], ['Investigation', 'Int', 'Search for clues, solve puzzles, and notice hidden details'], ['Medicine', 'Wis', 'Diagnose injuries, stabilize someone, and understand illness'], ['Perception', 'Wis', 'Notice things using your senses'], ['Performance', 'Cha', 'Entertain through music, acting, dancing, or storytelling'], ['Persuasion', 'Cha', 'Convince, negotiate, or influence someone honestly'], ['Religion', 'Int', 'Recall knowledge about gods, religious practices, and divine forces'], ['Sleight of Hand', 'Dex', 'Pick pockets, conceal objects, or perform delicate tricks'], ['Stealth', 'Dex', 'Move quietly and avoid being noticed'], ['Wilderness', 'Wis/Int', 'Handle animals, understand nature, track, navigate, and survive outdoors']];
const SKN = SKILLS.map(function (s) { return s[0]; });
const LV = ['Cantrip', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const head = TABS[name];
    if (name === 'Characters' && sh.getLastRow() > 1 && sh.getRange(1, 3).getValue() !== 'Sheet ID') return; // migrated on first request
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const players = ss.getSheetByName('Players');
  if (players.getLastRow() < 2) players.appendRow(['DM', newKey(), 'dm']);
  bump();
  return 'Ready. Your DM key is in the Players tab.';
}

function doGet() { return out({ ok: true, app: 'Party Ledger API', layout: 'tabs' }); }

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ error: 'bad_request' }); }
  // Reads (and the append-only roll log) don't need to queue behind writes; only changes take the lock.
  const lock = LockService.getScriptLock(), quiet = ['sync', 'getArt', 'roll', 'mapGet', 'ping'].indexOf(req.action) >= 0;
  try {
    if (!quiet) lock.waitLock(20000);
    if (!tab('Players')) setup();
    if (!tab('Characters') || tab('Characters').getRange(1, 3).getValue() !== 'Sheet ID') migrateIndex();
    const who = whoIs(req.key);
    if (!who) return out({ error: 'bad_key' });
    return out(handle(req, who));
  } catch (err) { return out({ error: String(err && err.message || err) }); }
  finally { if (!quiet) { try { lock.releaseLock(); } catch (x) {} } }
}

function handle(req, who) {
  const isDM = who.role === 'dm';
  switch (req.action) {
    case 'sync': {
      const v = version();
      if (req.since && String(req.since) === v) return { v: v, same: true, me: who, rolls: recentRolls(req.rollsSince) };
      const dm = readDM(); if (!isDM) { delete dm.notes; delete dm.jpriv; } // the DM's private notes on players stay with the DM
      return { v: version(), me: who, chars: readChars(), lib: readLib(), dm: dm, players: playerNames(isDM), rolls: recentRolls(req.rollsSince) };
    }
    case 'saveChar': {
      const id = String(req.id || '');
      if (!id || typeof req.data !== 'object') return { error: 'bad_request' };
      const ix = index(), r = ix.byId[id];
      const owner = r ? r.owner : (isDM && req.owner ? req.owner : who.name);
      if (r && !isDM && owner !== who.name) return { error: 'not_yours' };
      let sh = r ? sheetById(r.sheetId) : null;
      if (!sh) sh = newCharTab(req.data.name || 'Character');
      writeTab(sh, req.data);
      const row = [id, safe(owner), sh.getSheetId(), sh.getName(), safe(req.data.name || ''), new Date(), safe(who.name), JSON.stringify(req.data)];
      const ish = tab('Characters');
      if (r) ish.getRange(r.row, 1, 1, row.length).setValues([row]); else ish.appendRow(row);
      maybeHistory(id, req.data, who.name, req.label || '', !!req.label);
      return { ok: true, v: bump(), owner: owner, tab: sh.getName() };
    }
    case 'deleteChar': {
      const ix = index(), r = ix.byId[req.id];
      if (!r) return { ok: true, v: version() };
      if (!isDM && r.owner !== who.name) return { error: 'not_yours' };
      const sh = sheetById(r.sheetId);
      const data = sh ? merge(r.data, readTab(sh)) : r.data;
      maybeHistory(req.id, data, who.name, 'Deleted', true);
      if (sh) SpreadsheetApp.getActive().deleteSheet(sh);
      tab('Characters').deleteRow(r.row);
      return { ok: true, v: bump() };
    }
    case 'transfer': {
      if (!isDM) return { error: 'dm_only' };
      const r = index().byId[req.id];
      if (!r) return { error: 'not_found' };
      tab('Characters').getRange(r.row, 2).setValue(safe(req.owner));
      return { ok: true, v: bump() };
    }
    case 'history': {
      const rows = values(tab('History')), out = [], ix = index();
      for (let i = rows.length - 1; i > 0 && out.length < 40; i--) {
        const row = rows[i], cid = String(row[1]), o = ix.byId[cid] ? ix.byId[cid].owner : '';
        if (req.id && cid !== req.id) continue;
        if (!isDM && (o ? o !== who.name : row[3] !== who.name)) continue;
        out.push({ row: i + 1, t: +new Date(row[0]), id: cid, name: row[2], by: row[3], change: row[4] });
      }
      return { items: out };
    }
    case 'historyData': {
      const sh = tab('History'), n = Number(req.row);
      if (!(n > 1)) return { error: 'bad_request' };
      const row = sh.getRange(n, 1, 1, TABS.History.length).getValues()[0];
      const r = index().byId[String(row[1])];
      if (!isDM && r && r.owner !== who.name) return { error: 'not_yours' };
      return { id: String(row[1]), data: JSON.parse(row[5] || '{}') };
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
    case 'getArt': {
      // Character art lives in its own tab, split across cells (a cell holds at most 50,000 characters).
      const sh = tab('Art'); if (!sh) return { art: '' };
      const v = sh.getDataRange().getValues(), id = String(req.id || '');
      for (let i = 1; i < v.length; i++) if (String(v[i][0]) === id) return { art: v[i].slice(2).join('') };
      return { art: '' };
    }
    case 'saveArt': {
      const id = String(req.id || ''), isMap = /^map:/.test(id);
      if (isMap) { if (!isDM) return { error: 'dm_only' }; }
      else {
        // Characters made before the move to Firebase are in the Characters tab; newer ones are not,
        // so their pictures belong to whoever saved the first one (or the DM).
        const cid = id.replace(/:(bg|tok|full|px)$/, ''), r = index().byId[cid];
        const P = PropertiesService.getScriptProperties(), claim = P.getProperty('artOwner:' + cid);
        const owner = r ? r.owner : claim;
        if (!isDM && owner && owner !== who.name) return { error: 'not_yours' };
        if (!r && !claim && req.art) P.setProperty('artOwner:' + cid, who.name);
      }
      const art = String(req.art || '');
      if (art && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(art)) return { error: 'bad_image' };
      if (art.length > (isMap ? 3000000 : 900000)) return { error: 'too_big' };
      let sh = tab('Art');
      if (!sh) { sh = SpreadsheetApp.getActive().insertSheet('Art'); sh.getRange(1, 1, 1, 3).setValues([TABS.Art]).setFontWeight('bold'); sh.setFrozenRows(1); sh.hideSheet(); }
      const v = sh.getDataRange().getValues(); let row = -1;
      for (let i = 1; i < v.length; i++) if (String(v[i][0]) === id) row = i + 1;
      if (!art) { if (row > 0) sh.deleteRow(row); return { ok: true }; }
      const parts = []; for (let i = 0; i < art.length; i += 45000) parts.push(art.slice(i, i + 45000));
      if (row < 0) { sh.appendRow([id]); row = sh.getLastRow(); }
      sh.getRange(row, 1, 1, sh.getMaxColumns()).clearContent();
      if (sh.getMaxColumns() < parts.length + 2) sh.insertColumnsAfter(sh.getMaxColumns(), parts.length + 2 - sh.getMaxColumns());
      sh.getRange(row, 1, 1, parts.length + 2).setValues([[id, new Date()].concat(parts)]);
      return { ok: true };
    }
    case 'roll': {
      // Shared roll log: anyone signed in can add a line; it doesn't change the data version.
      const sh = rollsTab();
      sh.appendRow([new Date(), safe(who.name), safe(String(req.char || '').slice(0, 80)), safe(String(req.text || '').slice(0, 600))]);
      const extra = sh.getLastRow() - 301; if (extra > 0) sh.deleteRows(2, extra);
      return { ok: true };
    }
    case 'mapGet': {
      // Battle maps. Players get the live map without hidden pieces; the DM can open any map.
      const P = PropertiesService.getScriptProperties(), v = P.getProperty('mapv') || '0', live = P.getProperty('maplive') || '';
      const want = isDM && req.id ? String(req.id) : live;
      const pings = recentPings(want);
      if (req.since && String(req.since) === v && String(req.had || '') === want) return { same: true, v: v, pings: pings };
      const all = readMaps(), m = all[want] || null;
      const res = { v: v, live: live, map: m && !isDM ? stripHidden(m) : m, pings: pings };
      if (isDM) res.maps = Object.keys(all).map(function (k) { return { id: k, name: all[k].name || 'Map' }; });
      return res;
    }
    case 'ping': {
      // Map pings: short-lived markers anyone can drop; kept for 20 seconds.
      const P = PropertiesService.getScriptProperties(), now = Date.now();
      let L = []; try { L = JSON.parse(P.getProperty('mapPings') || '[]'); } catch (e) {}
      L = L.filter(function (p) { return now - p.t < 20000; }).slice(-15);
      L.push({ id: String(now) + Math.floor(Math.random() * 1000), map: String(req.id || ''), x: Math.max(0, Math.round(+req.x || 0)), y: Math.max(0, Math.round(+req.y || 0)), by: who.name, c: String(req.c || '').slice(0, 9), t: now, kind: req.kind === 'emote' ? 'emote' : 'ping', tok: String(req.tok || '').slice(0, 40), e: Math.max(0, Math.min(9, Math.round(+req.e || 0))) });
      P.setProperty('mapPings', JSON.stringify(L));
      return { ok: true };
    }
    case 'mapSave': {
      if (!isDM) return { error: 'dm_only' };
      const m = req.map; if (!m || !m.id) return { error: 'bad_request' };
      const all = readMaps(), old = all[m.id];
      if (old) (m.toks || []).forEach(function (t) {
        const o = (old.toks || []).filter(function (x) { return x.id === t.id; })[0];
        if (o && (o.mt || 0) > (t.mt || 0)) { t.x = o.x; t.y = o.y; t.mt = o.mt; t.used = o.used; t.turn = o.turn; t.face = o.face; }
      });
      writeMap(m);
      const P = PropertiesService.getScriptProperties();
      if (req.live) P.setProperty('maplive', m.id);
      return { ok: true, v: mapBump(), map: m };
    }
    case 'mapDelete': {
      if (!isDM) return { error: 'dm_only' };
      const sh = mapsTab(), rows = values(sh), r = findRow(rows, String(req.id || ''));
      if (r > 0) sh.deleteRow(r + 1);
      const P = PropertiesService.getScriptProperties();
      if (P.getProperty('maplive') === String(req.id)) P.deleteProperty('maplive');
      return { ok: true, v: mapBump() };
    }
    case 'mapLive': {
      if (!isDM) return { error: 'dm_only' };
      const P = PropertiesService.getScriptProperties();
      if (req.id) P.setProperty('maplive', String(req.id)); else P.deleteProperty('maplive');
      return { ok: true, v: mapBump() };
    }
    case 'mapMove': {
      const all = readMaps(), m = all[String(req.id || '')];
      if (!m) return { error: 'not_found' };
      const t = (m.toks || []).filter(function (x) { return x.id === req.tok; })[0];
      if (!t) return { error: 'not_found' };
      if (!isDM) {
        const r = t.cid ? index().byId[t.cid] : null;
        if (!r || r.owner !== who.name) return { error: 'not_yours' };
      }
      t.x = Math.max(0, Math.round(+req.x || 0)); t.y = Math.max(0, Math.round(+req.y || 0));
      t.mt = Date.now(); t.used = Math.max(0, +req.used || 0); t.turn = String(req.turn || '');
      if (['right', 'left', 'front', 'back'].indexOf(req.face) >= 0) t.face = req.face;
      writeMap(m);
      return { ok: true, v: mapBump(), mt: t.mt };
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
    case 'delPlayer': {
      // Remove a player and their key. Their characters stay (the DM can still edit them).
      if (!isDM) return { error: 'dm_only' };
      const sh = tab('Players'), rows = values(sh), name = String(req.name || '').toLowerCase();
      if (name === String(who.name).toLowerCase()) return { error: 'self' };
      let r = -1, dms = 0;
      for (let i = 1; i < rows.length; i++) {
        if (!rows[i][0]) continue;
        if (String(rows[i][2] || '').toLowerCase() === 'dm') dms++;
        if (String(rows[i][0]).toLowerCase() === name) r = i;
      }
      if (r < 0) return { error: 'not_found' };
      if (String(rows[r][2] || '').toLowerCase() === 'dm' && dms <= 1) return { error: 'last_dm' };
      sh.deleteRow(r + 1);
      return { ok: true, v: bump() };
    }
    case 'setRole': {
      if (!isDM) return { error: 'dm_only' };
      const role = req.role === 'dm' ? 'dm' : 'player';
      const sh = tab('Players'), rows = values(sh);
      let r = -1, dms = 0;
      for (let i = 1; i < rows.length; i++) {
        if (!rows[i][0]) continue;
        if (String(rows[i][2] || '').toLowerCase() === 'dm') dms++;
        if (String(rows[i][0]).toLowerCase() === String(req.name || '').toLowerCase()) r = i;
      }
      if (r < 0) return { error: 'not_found' };
      if (role === 'player' && String(rows[r][2] || '').toLowerCase() === 'dm' && dms <= 1) return { error: 'last_dm' };
      sh.getRange(r + 1, 3).setValue(role);
      return { ok: true, v: bump() };
    }
  }
  return { error: 'unknown_action' };
}

/* ---------- general helpers ---------- */
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function rollsTab() {
  let sh = tab('Rolls');
  if (!sh) { sh = SpreadsheetApp.getActive().insertSheet('Rolls'); sh.getRange(1, 1, 1, 4).setValues([TABS.Rolls]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function recentRolls(since) {
  const sh = tab('Rolls'); if (!sh || sh.getLastRow() < 2) return [];
  const n = Math.min(40, sh.getLastRow() - 1), rows = sh.getRange(sh.getLastRow() - n + 1, 1, n, 4).getValues(), s = +since || 0;
  return rows.map(function (r) { return { t: new Date(r[0]).getTime(), by: String(r[1]), ch: String(r[2]), s: String(r[3]) }; }).filter(function (r) { return r.t > s; });
}
function recentPings(mapId) {
  let L = []; try { L = JSON.parse(PropertiesService.getScriptProperties().getProperty('mapPings') || '[]'); } catch (e) {}
  const now = Date.now(); return L.filter(function (p) { return now - p.t < 20000 && p.map === mapId; });
}
function mapsTab() {
  let sh = tab('Maps');
  if (!sh) { sh = SpreadsheetApp.getActive().insertSheet('Maps'); sh.getRange(1, 1, 1, 3).setValues([TABS.Maps]).setFontWeight('bold'); sh.setFrozenRows(1); sh.hideSheet(); }
  return sh;
}
function readMaps() {
  const sh = tab('Maps'), out = {}; if (!sh) return out;
  const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (v[i][0]) { try { out[String(v[i][0])] = JSON.parse(v[i].slice(2).join('')); } catch (e) {} }
  return out;
}
function writeMap(m) {
  const sh = mapsTab(), j = JSON.stringify(m), parts = [];
  for (let i = 0; i < j.length; i += 45000) parts.push(j.slice(i, i + 45000));
  const rows = values(sh); let r = findRow(rows, m.id);
  if (r < 0) { sh.appendRow([m.id]); r = sh.getLastRow() - 1; }
  sh.getRange(r + 1, 1, 1, sh.getMaxColumns()).clearContent();
  if (sh.getMaxColumns() < parts.length + 2) sh.insertColumnsAfter(sh.getMaxColumns(), parts.length + 2 - sh.getMaxColumns());
  sh.getRange(r + 1, 1, 1, parts.length + 2).setValues([[m.id, new Date()].concat(parts)]);
}
function stripHidden(m) { const c = JSON.parse(JSON.stringify(m)); c.toks = (c.toks || []).filter(function (t) { return !t.hid; }); return c; }
function mapBump() { const v = String(Date.now()); PropertiesService.getScriptProperties().setProperty('mapv', v); return v; }
function tab(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function values(sh) { return sh.getDataRange().getValues(); }
function findRow(rows, id) { for (let i = 1; i < rows.length; i++) if (String(rows[i][0]) === String(id)) return i; return -1; }
function safe(v) { v = v == null ? '' : v; return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function newKey() { return Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function version() { return PropertiesService.getScriptProperties().getProperty('v') || '0'; }
function bump() { const v = String(Date.now()); PropertiesService.getScriptProperties().setProperty('v', v); return v; }
function onEdit() { bump(); }
function sheetById(id) { const all = SpreadsheetApp.getActive().getSheets(); for (let i = 0; i < all.length; i++) if (String(all[i].getSheetId()) === String(id)) return all[i]; return null; }
function str(v) { return v == null ? '' : String(v).trim(); }
function num(v, d) { const n = parseFloat(String(v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? (d == null ? 0 : d) : n; }
function bool(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }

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
function dmName() { const p = playerNames(false).filter(function (x) { return x.role === 'dm'; })[0]; return p ? p.name : 'DM'; }

/* ---------- character index ---------- */
function migrateIndex() {
  // Older versions kept the whole character in the Characters tab. Move each one into its own tab.
  const ss = SpreadsheetApp.getActive();
  const old = tab('Characters');
  const rows = old ? values(old) : [];
  if (old) old.setName('Characters (old)');
  const sh = ss.insertSheet('Characters');
  sh.getRange(1, 1, 1, TABS.Characters.length).setValues([TABS.Characters]).setFontWeight('bold');
  sh.setFrozenRows(1);
  if (rows.length > 1) {
    const H = rows[0], ji = H.indexOf('Data (JSON)');
    for (let i = 1; i < rows.length; i++) {
      if (!rows[i][0] || ji < 0) continue;
      let d = {}; try { d = JSON.parse(rows[i][ji] || '{}'); } catch (e) {}
      const t = newCharTab(d.name || 'Character');
      writeTab(t, d);
      sh.appendRow([rows[i][0], rows[i][1], t.getSheetId(), t.getName(), safe(d.name || ''), new Date(), 'migration', JSON.stringify(d)]);
    }
  }
  if (old) ss.deleteSheet(old);
}
function index() {
  const sh = tab('Characters'), rows = values(sh), out = { list: [], byId: {}, bySheet: {} };
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i]; if (!r[0]) continue;
    let d = {}; try { d = JSON.parse(r[7] || '{}'); } catch (e) {}
    const x = { row: i + 1, id: String(r[0]), owner: String(r[1]), sheetId: String(r[2]), tab: String(r[3]), by: String(r[6]), at: +new Date(r[5]) || 0, data: d };
    out.list.push(x); out.byId[x.id] = x; out.bySheet[x.sheetId] = x;
  }
  return out;
}
function isCharTab(sh) {
  if (SYSTEM_TABS.indexOf(sh.getName()) >= 0 || sh.getLastRow() < 3) return false;
  const v = sh.getRange(1, 1, Math.min(30, sh.getLastRow()), 8).getValues(), rg = secRange(v, 'character identity');
  if (!rg) return false;
  const c = labelCell(v, rg, 'Character Name');
  return !!(c && str(v[c[0]][c[1]]));
}
function readChars() {
  const ix = index(), out = [], players = playerNames(false);
  SpreadsheetApp.getActive().getSheets().forEach(function (sh) {
    const sid = String(sh.getSheetId());
    let r = ix.bySheet[sid];
    if (!r) {
      if (!isCharTab(sh)) return;
      // A character tab nobody registered yet (for example, copied in from another spreadsheet).
      const t0 = readTab(sh), p = str(t0.player), match = players.filter(function (x) { return x.name.toLowerCase() === p.toLowerCase(); })[0];
      const id = 'tab' + sid, owner = match ? match.name : dmName();
      tab('Characters').appendRow([id, safe(owner), sid, sh.getName(), safe(t0.name || ''), new Date(), 'sheet', '{}']);
      r = { id: id, owner: owner, sheetId: sid, by: 'sheet', at: Date.now(), data: {} };
    }
    out.push({ id: r.id, owner: r.owner, by: r.by, at: r.at, tab: sh.getName(), data: merge(r.data, readTab(sh)) });
  });
  return out;
}
function newCharTab(name) {
  const ss = SpreadsheetApp.getActive();
  let base = String(name || 'Character').replace(/[\[\]\*\?\/\\:]/g, '').slice(0, 90) || 'Character', nm = base, n = 2;
  while (ss.getSheetByName(nm)) nm = base + ' (' + (n++) + ')';
  const tpl = ss.getSheetByName('Blank Character');
  let sh;
  if (tpl) { sh = tpl.copyTo(ss).setName(nm); }
  else { sh = ss.insertSheet(nm); buildSkeleton(sh); }
  ss.setActiveSheet(sh); ss.moveActiveSheet(ss.getNumSheets());
  return sh;
}
function buildSkeleton(sh) {
  // The "DND Character Sheet" layout, used when there is no Blank Character tab to copy.
  const R = [];
  const add = function (r) { while (r.length < 8) r.push(''); R.push(r); };
  const sec = function (t) { add(['x', t]); };
  add(['', 'DND Character Sheet', '2024 Edition']);
  sec('Character Identity');
  add(['', 'Player', '', 'Character Name', '', 'Character Portrait', '']);
  add(['', 'Class', '', 'Subclass', '']); add(['', 'Species', '', 'Background', '']); add(['', 'Level', 1, 'Proficiency Bonus', 2]);
  sec('Ability Scores and Saving Throws');
  add(['', 'Ability', 'Score', 'Modifier', 'Saving Throw', 'Proficient', 'Expertise']);
  ABN.forEach(function (n) { add(['', n, 10, 0, 0, false, false]); });
  sec('Skills');
  add(['', 'Skill', 'Modifier', 'Proficient', 'Expertise', 'Description']);
  SKILLS.forEach(function (s) { add(['', s[0] + ' (' + s[1] + ')', 0, false, false, s[2]]); });
  sec('Combat Information');
  add(['', 'Armor Class', 10, 'Initiative', 0, 'Speed', '30 ft.']);
  add(['', 'Current HP', 0, 'Max HP', 0, 'Hit Die', 'd8']);
  add(['', 'Death Save Successes', false, false, false, 'Death Save Failures', false]);
  add(['', '', '', '', '', '', false]); add(['', '', '', '', '', '', false]);
  add(['', 'Equipped', 'Attack', 'Ability', 'Proficiency / Type', 'Attack Bonus', 'Damage / Range / Notes']);
  add(['', false, '', '', false]);
  sec('Actions'); add(['', 'Action', 'Effect']); add(['', '', '']);
  sec('Bonus Actions'); add(['', 'Bonus Action', 'Effect']); add(['', '', '']);
  sec('Reactions'); add(['', 'Reaction', 'Effect']); add(['', '', '']);
  sec('Class, Species, Background, and Feats');
  add(['', 'Class Features', '', 'Species Traits', '', 'Background Benefits', '']);
  add(['', '', '', '', '', 'Feats', '']);
  sec('Ability Use Tracker'); add(['', 'Ability', 'Type', 'Uses', 'Used', 'Recharge', 'Effect']); add(['', '', '', '', '', '', '']);
  sec('Spellcasting');
  add(['', 'Spellcasting Ability', '', 'Spell Save DC', '', 'Spell Attack Bonus', '']);
  add(['', 'Spellcasting Focus', '', 'Concentration Active', false]);
  add(['', 'Spell Level', 'Total Slots', 'Used Slots', 'Cantrips', 'Prepared Spells', 'Notes']);
  ['1st', '2nd', '3rd', '4th', '5th'].forEach(function (l) { add(['', l, 0, 0]); });
  add(['', 'Spell', 'Level', 'Action', 'Range', 'Components / Concentration', 'Effect', 'Spell Details']); add(['', '', '', '', '', '', '', '']);
  sec('Combat Equipment'); add(['', 'Equipped', 'Item', 'Attack Bonus / AC', 'Damage / Effect', 'Damage Type', 'Range / Notes']); add(['', false]);
  sec('Other Equipment'); add(['', 'Carried', 'Item', 'Quantity', 'Description / Use', 'Category', 'Notes']); add(['', false]);
  sec('Proficiencies and Languages');
  add(['', 'Armor', '', 'Weapons', '', 'Languages', '']); add(['', 'Tools', '', 'Other', '']); add(['', 'Tool Notes', '']);
  sec('Character Information');
  add(['', 'Appearance', '', 'Personality', '', 'Goals', '']);
  add(['', 'Motivation', '', 'Important Relationships', '', 'Character Development', '']);
  add(['', 'Backstory', '']);
  sec('Temporary Notes'); add(['', 'Temporary status notes', '']);
  sh.getRange(1, 1, R.length, 8).setValues(R);
  sh.getRange(1, 2).setFontSize(16).setFontWeight('bold');
  R.forEach(function (r, i) { if (r[0] === 'x') sh.getRange(i + 1, 1, 1, 8).setFontWeight('bold').setBackground('#4b1622').setFontColor('#ffffff'); });
  sh.setColumnWidth(1, 24); sh.setColumnWidths(2, 7, 150);
  sh.getRange(1, 1, R.length, 8).setWrap(true).setVerticalAlignment('top');
}

/* ---------- reading and writing one character tab ---------- */
function grid(sh) { const lr = Math.max(sh.getLastRow(), 1), rg = sh.getRange(1, 1, lr, 8); return { v: rg.getValues(), f: rg.getFormulas() }; }
function sections(v) { const s = []; for (let i = 0; i < v.length; i++) if (String(v[i][0]).toLowerCase() === 'x') s.push({ i: i, t: str(v[i][1]).toLowerCase() }); return s; }
function secRange(v, key) {
  const s = sections(v);
  for (let k = 0; k < s.length; k++) if (s[k].t.indexOf(key) === 0) return { a: s[k].i + 1, b: k + 1 < s.length ? s[k + 1].i : v.length };
  return null;
}
// The cell to the right of a label inside a section, as [row, col] (0-based).
function labelCell(v, rg, label) {
  if (!rg) return null;
  for (let i = rg.a; i < rg.b; i++) for (let j = 1; j < 7; j++) if (str(v[i][j]).toLowerCase() === label.toLowerCase()) return [i, j + 1];
  return null;
}
// A list inside a section: a header row, then data rows until the section ends (or stopAt says so).
function tableRange(v, rg, h1, h2, stopAt) {
  if (!rg) return null;
  for (let i = rg.a; i < rg.b; i++) {
    if (str(v[i][1]).toLowerCase() === h1 && (!h2 || str(v[i][2]).toLowerCase() === h2)) {
      let e = i + 1;
      while (e < rg.b && !(stopAt && stopAt(v[e]))) e++;
      return { h: i, a: i + 1, b: e };
    }
  }
  return null;
}
function rowsOf(v, t) { if (!t) return []; const o = []; for (let i = t.a; i < t.b; i++) o.push(v[i]); return o; }

function readTab(sh) {
  const G0 = grid(sh), v = G0.v, d = {};
  const id = secRange(v, 'character identity'), ab = secRange(v, 'ability scores'), sk = secRange(v, 'skills'), cb = secRange(v, 'combat information');
  // A cell filled by a sheet formula (e.g. Max HP worked out from level and Con) can't know about feats like Tough,
  // so the website's own saved value wins for those cells.
  const get = function (rg, label) { const c = labelCell(v, rg, label); if (!c || (G0.f[c[0]] && G0.f[c[0]][c[1]])) return undefined; return v[c[0]][c[1]]; };
  const set = function (k, val, f) { if (val !== undefined && val !== '') d[k] = f ? f(val) : str(val); };
  set('player', get(id, 'Player')); set('name', get(id, 'Character Name')); set('portrait', get(id, 'Character Portrait'));
  set('cls', get(id, 'Class')); set('sub', get(id, 'Subclass')); set('species', get(id, 'Species')); set('bg', get(id, 'Background'));
  set('level', get(id, 'Level'), function (x) { return Math.max(1, Math.min(20, num(x, 1))); });
  if (d.portrait === 'Add portrait here') delete d.portrait;
  if (ab) {
    d.ab = {}; d.sv = {};
    for (let i = ab.a; i < ab.b; i++) { const k = ABN.indexOf(str(v[i][1])); if (k >= 0) { if (v[i][2] !== '') d.ab[AB[k]] = num(v[i][2], 10); d.sv[AB[k]] = bool(v[i][5]); } }
  }
  if (sk) {
    d.sk = SKILLS.map(function () { return { p: false, e: false }; });
    for (let i = sk.a; i < sk.b; i++) { const k = SKN.indexOf(str(v[i][1]).replace(/\s*\(.*$/, '')); if (k >= 0) d.sk[k] = { p: bool(v[i][3]), e: bool(v[i][4]) }; }
  }
  set('ac', get(cb, 'Armor Class'), function (x) { return num(x, 10); });
  set('speed', get(cb, 'Speed'), function (x) { return /\d/.test(String(x)) && !/ft/i.test(String(x)) ? num(x) + ' ft.' : str(x); });
  set('hp', get(cb, 'Current HP'), function (x) { return num(x, 0); });
  set('max', get(cb, 'Max HP'), function (x) { return num(x, 1); });
  set('hd', get(cb, 'Hit Die'));
  const ds = labelCell(v, cb, 'Death Save Successes'), df = labelCell(v, cb, 'Death Save Failures');
  if (ds) d.ds = { s: [0, 1, 2].filter(function (k) { return bool(v[ds[0]][ds[1] + k]); }).length, f: 0 };
  if (df && d.ds) d.ds.f = [0, 1, 2].filter(function (k) { return v[df[0] + k] && bool(v[df[0] + k][df[1]]); }).length;
  const atk = tableRange(v, cb, 'equipped', 'attack');
  if (atk) d.atk = rowsOf(v, atk).filter(function (r) { return str(r[2]); }).map(function (r) {
    const g = str(r[6]), cut = g.indexOf(' | '), abi = str(r[3]).toLowerCase().slice(0, 3), save = /dc/i.test(str(r[4])) || /^dc/i.test(str(r[5]));
    return { eq: bool(r[1]), n: str(r[2]), a: AB.indexOf(abi) >= 0 ? abi : 'str', k: save ? 'Save DC' : 'Attack', p: save || bool(r[4]), d: cut >= 0 ? g.slice(0, cut) : g, r: cut >= 0 ? g.slice(cut + 3) : '' };
  });
  const pairList = function (key, h1) {
    const rg = secRange(v, key); if (!rg) return undefined;
    return rowsOf(v, { a: rg.a, b: rg.b }).filter(function (r) { const n = str(r[1]).toLowerCase(); return n && n !== h1; }).map(function (r) { return { n: str(r[1]), e: str(r[2]) }; });
  };
  const acts = pairList('actions', 'action'); if (acts) d.act = acts;
  const bon = pairList('bonus actions', 'bonus action'); if (bon) d.bon = bon;
  const rea = pairList('reactions', 'reaction'); if (rea) d.rea = rea;
  const fs = secRange(v, 'class, species');
  if (fs) d.feat = { cls: str(get(fs, 'Class Features')), sp: str(get(fs, 'Species Traits')), bg: str(get(fs, 'Background Benefits')), ft: str(get(fs, 'Feats')) };
  const ut2 = tableRange(v, secRange(v, 'ability use'), 'ability', 'type');
  if (ut2) d.use = rowsOf(v, ut2).filter(function (r) { return str(r[1]); }).map(function (r) { return { n: str(r[1]), t: str(r[2]) || 'Other', m: num(r[3], 0), u: num(r[4], 0), r: str(r[5]) || 'Long Rest', e: str(r[6]) }; });
  const sc = secRange(v, 'spellcasting');
  if (sc) {
    const sa = str(get(sc, 'Spellcasting Ability')).toLowerCase().slice(0, 3); if (AB.indexOf(sa) >= 0) d.sa = sa;
    set('focus', get(sc, 'Spellcasting Focus')); const ca = get(sc, 'Concentration Active'); if (ca !== undefined) d.conc = bool(ca);
    const sl = tableRange(v, sc, 'spell level', 'total slots', function (r) { return str(r[1]).toLowerCase() === 'spell'; });
    if (sl) {
      d.slots = LV.slice(1).map(function (l) { return { l: l, m: 0, u: 0 }; });
      rowsOf(v, sl).forEach(function (r) { const k = LV.indexOf(str(r[1]).replace('+', '')); if (k > 0) d.slots[k - 1] = { l: LV[k], m: num(r[2], 0), u: num(r[3], 0) }; });
      if (v[sl.a]) d.slotNotes = str(v[sl.a][6]);
    }
    const sp = tableRange(v, sc, 'spell', 'level');
    if (sp) d.spells = rowsOf(v, sp).filter(function (r) { return str(r[1]); }).map(function (r) { const lv = LV.indexOf(str(r[2])); return { n: str(r[1]), l: lv >= 0 ? lv : num(r[2], 0), a: str(r[3]), r: str(r[4]), c: str(r[5]), e: str(r[6]), det: str(r[7]) }; });
  }
  const ce2 = tableRange(v, secRange(v, 'combat equipment'), 'equipped', 'item');
  if (ce2) d.gear = rowsOf(v, ce2).filter(function (r) { return str(r[2]); }).map(function (r) { return { eq: bool(r[1]), n: str(r[2]), s: str(r[3]), d: str(r[4]), t: str(r[5]), no: str(r[6]) }; });
  const oe2 = tableRange(v, secRange(v, 'other equipment'), 'carried', 'item');
  if (oe2) d.inv = rowsOf(v, oe2).filter(function (r) { return str(r[2]); }).map(function (r) { return { c: bool(r[1]), n: str(r[2]), q: num(r[3], 1), d: str(r[4]), cat: str(r[5]), no: str(r[6]) }; });
  const pr = secRange(v, 'proficiencies');
  if (pr) d.prof = { armor: str(get(pr, 'Armor')), weapons: str(get(pr, 'Weapons')), langs: str(get(pr, 'Languages')), tools: str(get(pr, 'Tools')), other: str(get(pr, 'Other')), tn: str(get(pr, 'Tool Notes')) };
  const ci = secRange(v, 'character information');
  if (ci) d.info = { app: str(get(ci, 'Appearance')), per: str(get(ci, 'Personality')), goals: str(get(ci, 'Goals')), mot: str(get(ci, 'Motivation')), rel: str(get(ci, 'Important Relationships')), dev: str(get(ci, 'Character Development')), back: str(get(ci, 'Backstory')) };
  const tn = secRange(v, 'temporary notes');
  if (tn) { const c = labelCell(v, tn, 'Temporary status notes'); d.notes = c ? str(v[c[0]][c[1]]) : (v[tn.a] ? str(v[tn.a][1]) : ''); }
  return d;
}

// Combine the saved extra data with what the tab says. The tab wins; list rows keep their extra details by name.
function merge(base, tabd) {
  const o = JSON.parse(JSON.stringify(base || {}));
  Object.keys(tabd).forEach(function (k) {
    const t = tabd[k], b = o[k];
    if (Array.isArray(t) && Array.isArray(b) && k !== 'slots' && k !== 'sk') {
      const used = {};
      o[k] = t.map(function (row) {
        let m = -1; for (let i = 0; i < b.length; i++) if (!used[i] && b[i] && String(b[i].n) === String(row.n)) { m = i; break; }
        if (m >= 0) { used[m] = 1; return Object.assign({}, b[m], row); }
        return row;
      });
    } else if (k === 'slots' && Array.isArray(t) && Array.isArray(b)) {
      o[k] = t.map(function (s, i) { return i < 5 || s.m ? s : (b[i] || s); });
    } else if (t && typeof t === 'object' && !Array.isArray(t) && b && typeof b === 'object' && !Array.isArray(b)) o[k] = Object.assign({}, b, t);
    else o[k] = t;
  });
  return o;
}

function writeTab(sh, d) {
  d = d || {};
  let G = grid(sh);
  const pb = 2 + Math.floor((Math.min(20, Math.max(1, num(d.level, 1))) - 1) / 4);
  const ab = d.ab || {}, mod = function (a) { return Math.floor((num(ab[a], 10) - 10) / 2); };
  const put = function (r, c, val) {
    if (r < 0 || c < 0 || val === undefined) return;
    if (G.f[r] && G.f[r][c]) return; // never overwrite a formula
    if (val === null) val = '';
    const cur = G.v[r] ? G.v[r][c] : '';
    if (String(cur) === String(val) || (typeof val === 'boolean' && String(cur).toUpperCase() === String(val).toUpperCase())) return;
    sh.getRange(r + 1, c + 1).setValue(typeof val === 'string' ? safe(val) : val);
    if (G.v[r]) G.v[r][c] = val;
  };
  const putLabel = function (key, label, val) { const c = labelCell(G.v, secRange(G.v, key), label); if (c) put(c[0], c[1], val); };
  // Make a list the right length, then fill it. Extra old rows are cleared (checkboxes unticked).
  const fitTable = function (key, h1, h2, rows, stop) {
    const rg = secRange(G.v, key); if (!rg) return;
    const t = tableRange(G.v, rg, h1, h2, stop) || (h2 ? null : { h: rg.a - 1, a: rg.a, b: rg.b });
    if (!t) return;
    const have = t.b - t.a, need = Math.max(rows.length, 1);
    if (need > have) { if (have > 0) sh.insertRowsAfter(t.b, need - have); else sh.insertRowsAfter(t.h + 1, need); G = grid(sh); }
    const n = Math.max(need, have);
    for (let i = 0; i < n; i++) {
      const r = t.a + i, src = rows[i];
      for (let j = 1; j < 8; j++) {
        if (src) { if (src[j] !== undefined) put(r, j, src[j]); }
        else { const cur = G.v[r] ? G.v[r][j] : ''; put(r, j, typeof cur === 'boolean' || /^(true|false)$/i.test(String(cur)) ? false : ''); }
      }
    }
  };
  const lvName = function (l) { return l === '' || l == null ? '' : LV[num(l, 0)] || String(l); };
  // Bottom of the sheet first, so growing lists never move rows we still have to write.
  const tn = secRange(G.v, 'temporary notes');
  if (tn) { const c = labelCell(G.v, tn, 'Temporary status notes'); if (c) put(c[0], c[1], d.notes || ''); }
  const info = d.info || {};
  [['Appearance', 'app'], ['Personality', 'per'], ['Goals', 'goals'], ['Motivation', 'mot'], ['Important Relationships', 'rel'], ['Character Development', 'dev'], ['Backstory', 'back']].forEach(function (p) { putLabel('character information', p[0], info[p[1]] || ''); });
  const pr = d.prof || {};
  [['Armor', 'armor'], ['Weapons', 'weapons'], ['Languages', 'langs'], ['Tools', 'tools'], ['Other', 'other'], ['Tool Notes', 'tn']].forEach(function (p) { putLabel('proficiencies', p[0], pr[p[1]] || ''); });
  fitTable('other equipment', 'carried', 'item', (d.inv || []).map(function (x) { return [, !!x.c, x.n || '', num(x.q, 1), x.d || '', x.cat || '', x.no || '']; }));
  fitTable('combat equipment', 'equipped', 'item', (d.gear || []).map(function (x) { return [, !!x.eq, x.n || '', x.s || '', x.d || '', x.t || '', x.no || '']; }));
  const spells = (d.spells || []).slice().sort(function (a, b) { return num(a.l, 0) - num(b.l, 0); });
  fitTable('spellcasting', 'spell', 'level', spells.map(function (x) { return [, x.n || '', lvName(x.l), x.a || '', x.r || '', x.c || '', x.e || '', x.det || '']; }));
  const slots = (d.slots || []).filter(function (s, i) { return i < 5 || num(s.m, 0) > 0; });
  const cantrips = spells.filter(function (s) { return s.l !== '' && num(s.l, 0) === 0; }).map(function (s) { return s.n; }).join('\n');
  const prepared = spells.filter(function (s) { return num(s.l, 0) > 0; }).map(function (s) { return s.n; }).join('\n');
  fitTable('spellcasting', 'spell level', 'total slots', (slots.length ? slots : [{ l: '1st', m: 0, u: 0 }]).map(function (s, i) { return [, s.l, num(s.m, 0), num(s.u, 0), i ? '' : cantrips, i ? '' : prepared, i ? '' : (d.slotNotes || '')]; }), function (r) { return str(r[1]).toLowerCase() === 'spell'; });
  const sa = d.sa || 'int';
  putLabel('spellcasting', 'Spellcasting Focus', d.focus || ''); putLabel('spellcasting', 'Concentration Active', !!d.conc);
  putLabel('spellcasting', 'Spellcasting Ability', ABN[AB.indexOf(sa)] || ''); putLabel('spellcasting', 'Spell Save DC', 8 + pb + mod(sa)); putLabel('spellcasting', 'Spell Attack Bonus', pb + mod(sa));
  fitTable('ability use', 'ability', 'type', (d.use || []).map(function (x) { return [, x.n || '', x.t || '', num(x.m, 0), num(x.u, 0), x.r || '', x.e || '']; }));
  const ft = d.feat || {}, featNames = (d.feats || []).map(function (f) { return f.n; });
  putLabel('class, species', 'Class Features', ft.cls || ''); putLabel('class, species', 'Species Traits', ft.sp || ''); putLabel('class, species', 'Background Benefits', ft.bg || '');
  const ftText = String(ft.ft || ''), extra = featNames.filter(function (n) { return ftText.indexOf(n) < 0; });
  putLabel('class, species', 'Feats', extra.concat(ftText ? [ftText] : []).join('\n'));
  fitTable('reactions', 'reaction', null, (d.rea || []).map(function (x) { return [, x.n || '', x.e || '']; }));
  fitTable('bonus actions', 'bonus action', null, (d.bon || []).map(function (x) { return [, x.n || '', x.e || '']; }));
  fitTable('actions', 'action', null, (d.act || []).map(function (x) { return [, x.n || '', x.e || '']; }));
  fitTable('combat information', 'equipped', 'attack', (d.atk || []).map(function (x) {
    const m = mod(x.a || 'str'), save = x.k === 'Save DC';
    return [, x.eq !== false, x.n || '', ABS[x.a] || 'Str', save ? 'DC' : !!x.p, save ? 'DC ' + (8 + pb + m) : m + (x.p ? pb : 0), [x.d, x.r].filter(Boolean).join(' | ')];
  }));
  putLabel('combat information', 'Armor Class', num(d.ac, 10)); putLabel('combat information', 'Initiative', mod('dex'));
  putLabel('combat information', 'Speed', d.speed || '30 ft.'); putLabel('combat information', 'Current HP', num(d.hp, 0));
  putLabel('combat information', 'Max HP', num(d.max, 1)); putLabel('combat information', 'Hit Die', d.hd || 'd8');
  const cb = secRange(G.v, 'combat information');
  const ds = labelCell(G.v, cb, 'Death Save Successes'), df = labelCell(G.v, cb, 'Death Save Failures'), dsv = d.ds || { s: 0, f: 0 };
  if (ds) for (let k = 0; k < 3; k++) put(ds[0], ds[1] + k, k < dsv.s);
  if (df) for (let k = 0; k < 3; k++) put(df[0] + k, df[1], k < dsv.f);
  const sk = secRange(G.v, 'skills'), sks = d.sk || [];
  if (sk) for (let i = sk.a; i < sk.b; i++) {
    const k = SKN.indexOf(str(G.v[i][1]).replace(/\s*\(.*$/, '')); if (k < 0) continue;
    const s = sks[k] || {}, a = SKILLS[k][1].slice(0, 3).toLowerCase();
    put(i, 2, mod(a) + (s.e ? 2 * pb : s.p ? pb : 0)); put(i, 3, !!s.p); put(i, 4, !!s.e);
  }
  const abr = secRange(G.v, 'ability scores'), sv = d.sv || {};
  if (abr) for (let i = abr.a; i < abr.b; i++) {
    const k = ABN.indexOf(str(G.v[i][1])); if (k < 0) continue; const a = AB[k];
    put(i, 2, num(ab[a], 10)); put(i, 3, mod(a)); put(i, 4, mod(a) + (sv[a] ? pb : 0)); put(i, 5, !!sv[a]);
  }
  [['Player', d.player || ''], ['Character Name', d.name || ''], ['Class', d.cls || ''], ['Subclass', d.sub || ''], ['Species', d.species || ''], ['Background', d.bg || ''], ['Level', num(d.level, 1)], ['Proficiency Bonus', pb]].forEach(function (p) { putLabel('character identity', p[0], p[1]); });
  if (d.portrait) putLabel('character identity', 'Character Portrait', d.portrait);
  if (/^DND Character Sheet/i.test(str(G.v[0][1])) && !G.f[0][1]) put(0, 1, 'DND Character Sheet - ' + (d.name || ''));
}

/* ---------- library, DM, history ---------- */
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
function maybeHistory(id, data, by, change, force) {
  const sh = tab('History'), last = sh.getLastRow();
  if (!force && last > 1) {
    const rows = sh.getRange(Math.max(2, last - 30), 1, Math.min(31, last - 1), 2).getValues();
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i][1] === id) { if (Date.now() - new Date(rows[i][0]) < HISTORY_GAP_MS) return; break; }
  }
  sh.appendRow([new Date(), id, safe(data.name || ''), safe(by), safe(change || 'Edited'), JSON.stringify(data)]);
}
