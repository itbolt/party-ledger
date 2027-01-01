/* The Party Ledger: Firebase backend.
 * Answers the same actions as the Google Script (sync, saveChar, mapGet, …) from a live copy of the
 * Firebase Realtime Database, so every change reaches every open page right away.
 * Pictures stay with the Google Script (the Art tab); this file only stamps a version on each one
 * so browsers can keep a copy and know when it changed.
 */
(function () {
  const CFG = window.LEDGER_CONFIG && window.LEDGER_CONFIG.firebase;
  if (!CFG || !window.firebase) return;
  let app;
  try { app = firebase.initializeApp(CFG); } catch (e) { console.warn('Firebase failed to start', e); return; }
  const db = firebase.database(), auth = firebase.auth(), TS = firebase.database.ServerValue.TIMESTAMP;

  const S = {
    ready: false, key: '', uid: '', me: null, v: 1, mv: 1, off: 0,
    chars: {}, lib: {}, dmpub: null, dmpriv: null, plist: {}, keys: {}, rolls: [], artv: {},
    live: null, mapnames: {}, maps: {}, moves: {}, pings: {}
  };
  let subs = [], dmSubs = [], moveSub = null, moveId = null, mapSubs = {}, startP = null, isDMNow = false;
  const F = { hook: function () {}, gs: null, S: S };
  window.LedgerFB = F;

  db.ref('.info/serverTimeOffset').on('value', function (s) { S.off = s.val() || 0; });
  const now = function () { return Date.now() + S.off; };
  const pj = function (j) { if (!j) return null; if (typeof j !== 'string') return j; try { return JSON.parse(j); } catch (e) { return null; } };
  const enc = function (s) { return encodeURIComponent(String(s).toLowerCase()).replace(/\./g, '%2E'); };
  const denied = function (e) { return /permission/i.test((e && (e.code || e.message)) || ''); };
  const bump = function (k) { S.v++; F.hook(k); };
  const mbump = function (k) { S.mv++; F.hook(k || 'map'); };

  function on(list, ref, fn) {
    const cb = function (s) { fn(s.val()); };
    ref.on('value', cb, function (err) { console.warn('Firebase listener stopped', ref.toString(), err && err.code); });
    list.push(function () { ref.off('value', cb); });
  }
  function stopAll() {
    subs.concat(dmSubs).forEach(function (f) { f(); }); subs = []; dmSubs = [];
    Object.keys(mapSubs).forEach(function (k) { mapSubs[k](); }); mapSubs = {};
    if (moveSub) moveSub(); moveSub = null; moveId = null; isDMNow = false;
  }

  /* ---------- signing in: an anonymous Firebase session tied to the player's key ---------- */
  function start(key) {
    if (startP && S.key === key) return startP;
    stopAll(); S.key = key; S.ready = false;
    startP = (async function () {
      if (!auth.currentUser) await auth.signInAnonymously();
      S.uid = auth.currentUser.uid;
      try { await db.ref('sess/' + S.uid).set({ k: key, at: TS }); }
      catch (e) { if (denied(e)) throw new Error('bad_key'); throw e; }
      const me = (await db.ref('keys/' + key).get()).val();
      if (!me) throw new Error('bad_key');
      S.me = { name: String(me.name), role: me.role === 'dm' ? 'dm' : 'player' };
      S.ready = true; listen(); return S.me;
    })();
    startP.catch(function () { startP = null; S.ready = false; });
    return startP;
  }
  function listen() {
    on(subs, db.ref('keys/' + S.key), function (v) {
      if (!v) { S.ready = false; startP = null; F.hook('badkey'); return; }
      S.me = { name: String(v.name), role: v.role === 'dm' ? 'dm' : 'player' };
      if (S.me.role === 'dm' && !isDMNow) dmListen();
      bump('me');
    });
    on(subs, db.ref('chars'), function (v) { S.chars = v || {}; bump('chars'); });
    on(subs, db.ref('lib'), function (v) { S.lib = v || {}; bump('lib'); });
    on(subs, db.ref('dm/pub'), function (v) { S.dmpub = v; bump('dm'); });
    on(subs, db.ref('plist'), function (v) { S.plist = v || {}; bump('players'); });
    on(subs, db.ref('artv'), function (v) { S.artv = v || {}; });
    on(subs, db.ref('rolls').limitToLast(60), function (v) {
      S.rolls = Object.keys(v || {}).map(function (k) { return v[k]; }).sort(function (a, b) { return a.t - b.t; }); bump('rolls');
    });
    on(subs, db.ref('live'), function (v) { S.live = v; mbump('map'); });
    on(subs, db.ref('pings').limitToLast(20), function (v) { S.pings = v || {}; F.hook('pings'); });
  }
  function dmListen() {
    isDMNow = true;
    on(dmSubs, db.ref('dm/priv'), function (v) { S.dmpriv = v; bump('dm'); });
    on(dmSubs, db.ref('keys'), function (v) { S.keys = v || {}; bump('players'); });
    on(dmSubs, db.ref('mapnames'), function (v) { S.mapnames = v || {}; mbump('map'); });
    pruneRolls();
  }
  function watchMoves(id) {
    if (id === moveId) return; if (moveSub) moveSub(); moveSub = null; moveId = id;
    if (!id) return; const l = [];
    on(l, db.ref('moves/' + id), function (v) { S.moves[id] = v || {}; mbump('map'); });
    moveSub = l[0];
  }
  function watchMap(id) {
    if (!id || mapSubs[id]) return; const l = [];
    on(l, db.ref('maps/' + id), function (v) { S.maps[id] = v; mbump('map'); });
    mapSubs[id] = l[0];
  }

  /* ---------- helpers ---------- */
  function rollsSince(t) { t = +t || 0; return S.rolls.filter(function (r) { return r.t > t; }).map(function (r) { return { t: r.t, by: r.by, ch: r.ch || '', s: r.s || '' }; }); }
  function players(isDM) {
    const src = isDM ? S.keys : S.plist;
    return Object.keys(src).map(function (k) { const p = src[k]; const o = { name: String(p.name), role: p.role === 'dm' ? 'dm' : 'player', o: p.o || 0 }; if (isDM) o.key = k; return o; })
      .sort(function (a, b) { return a.o - b.o || a.name.localeCompare(b.name); })
      .map(function (p) { delete p.o; return p; });
  }
  function strip(m) { const c = JSON.parse(JSON.stringify(m)); c.toks = (c.toks || []).filter(function (t) { return !t.hid; }); return c; }
  function own(m) { const o = {}; (m.toks || []).forEach(function (t) { if (t.cid && /^[^.#$\[\]\/]+$/.test(t.id)) o[t.id] = String(t.cid); }); return o; }
  function overlay(m, mv) {
    if (!m || !mv) return m;
    (m.toks || []).forEach(function (t) {
      const x = mv[t.id]; if (!x || (x.mt || 0) <= (t.mt || 0)) return;
      t.x = x.x; t.y = x.y; t.mt = x.mt; t.used = x.used || 0; t.turn = x.turn || ''; if (x.face) t.face = x.face;
    });
    return m;
  }
  function pingsFor(map) {
    const n = now();
    return Object.keys(S.pings).map(function (k) { const p = S.pings[k]; return Object.assign({ id: k }, p, { t: (p.t || 0) - S.off }); })
      .filter(function (p) { return p.map === map && n - (p.t + S.off) < 20000; });
  }
  const HLAST = {};
  async function hist(id, data, j, change, force) {
    try {
      const t = now();
      if (!force) {
        let last = HLAST[id];
        if (last === undefined) last = HLAST[id] = (await db.ref('histLast/' + id).get()).val() || 0;
        if (t - last < 180000) return;
      }
      HLAST[id] = t;
      const r = db.ref('hist').push();
      await r.set({ t: t, id: id, name: String(data.name || ''), by: S.me.name, change: change || 'Edited' });
      await db.ref('histd/' + r.key).set(j);
      await db.ref('histLast/' + id).set(t);
    } catch (e) { console.warn('history not saved', e); }
  }
  async function pruneRolls() {
    try {
      const s = await db.ref('rolls').orderByKey().get(), v = s.val() || {}, ks = Object.keys(v);
      if (ks.length > 400) { const u = {}; ks.slice(0, ks.length - 300).forEach(function (k) { u[k] = null; }); await db.ref('rolls').update(u); }
      const old = (await db.ref('pings').orderByChild('t').endAt(now() - 60000).get()).val() || {};
      if (Object.keys(old).length) { const u = {}; Object.keys(old).forEach(function (k) { u[k] = null; }); await db.ref('pings').update(u); }
    } catch (e) {}
  }
  async function liveWrite(m) { await db.ref('live').set({ id: m.id, j: JSON.stringify(strip(m)), own: own(m) }); }

  /* ---------- the actions ---------- */
  async function call(a, p) {
    try { await start(p.key); }
    catch (e) { if (e.message === 'bad_key') return { error: 'bad_key' }; throw e; }
    const me = S.me, isDM = me.role === 'dm';
    try {
      switch (a) {
        case 'sync': {
          if (p.since && String(p.since) === String(S.v)) return { v: String(S.v), same: true, me: me, rolls: rollsSince(p.rollsSince) };
          const chars = Object.keys(S.chars).map(function (id) { const x = S.chars[id]; return { id: id, owner: x.owner || '', by: x.by || '', at: x.at || 0, data: pj(x.d) || {} }; });
          const lib = Object.keys(S.lib).map(function (id) { return { id: id, owner: S.lib[id].owner || '', data: pj(S.lib[id].d) || {} }; });
          const dm = Object.assign({}, pj(S.dmpub && S.dmpub.j) || {}, isDM ? (pj(S.dmpriv && S.dmpriv.j) || {}) : {});
          return { v: String(S.v), me: me, chars: chars, lib: lib, dm: dm, players: players(isDM), rolls: rollsSince(p.rollsSince) };
        }
        case 'saveChar': {
          const id = String(p.id || ''); if (!id || typeof p.data !== 'object') return { error: 'bad_request' };
          const ex = S.chars[id], owner = ex ? ex.owner : (isDM && p.owner ? String(p.owner) : me.name);
          if (ex && !isDM && owner !== me.name) return { error: 'not_yours' };
          const j = JSON.stringify(p.data);
          await db.ref('chars/' + id).set({ owner: owner, by: me.name, at: TS, name: String(p.data.name || ''), d: j });
          hist(id, p.data, j, p.label || '', !!p.label);
          return { ok: true, v: String(S.v), owner: owner };
        }
        case 'deleteChar': {
          const ex = S.chars[p.id]; if (!ex) return { ok: true, v: String(S.v) };
          if (!isDM && ex.owner !== me.name) return { error: 'not_yours' };
          await hist(p.id, pj(ex.d) || {}, ex.d, 'Deleted', true);
          await db.ref('chars/' + p.id).remove();
          return { ok: true, v: String(S.v) };
        }
        case 'transfer': {
          if (!isDM) return { error: 'dm_only' };
          if (!S.chars[p.id]) return { error: 'not_found' };
          await db.ref('chars/' + p.id + '/owner').set(String(p.owner || ''));
          return { ok: true, v: String(S.v) };
        }
        case 'history': {
          const v = (await db.ref('hist').limitToLast(400).get()).val() || {}, out = [];
          const ks = Object.keys(v).sort();
          for (let i = ks.length - 1; i >= 0 && out.length < 40; i--) {
            const h = v[ks[i]], o = S.chars[h.id] ? S.chars[h.id].owner : '';
            if (p.id && h.id !== p.id) continue;
            if (!isDM && (o ? o !== me.name : h.by !== me.name)) continue;
            out.push({ row: ks[i], t: h.t, id: h.id, name: h.name, by: h.by, change: h.change });
          }
          return { items: out };
        }
        case 'historyData': {
          const h = (await db.ref('hist/' + p.row).get()).val(); if (!h) return { error: 'not_found' };
          const o = S.chars[h.id] ? S.chars[h.id].owner : '';
          if (!isDM && o && o !== me.name) return { error: 'not_yours' };
          return { id: h.id, data: pj((await db.ref('histd/' + p.row).get()).val()) || {} };
        }
        case 'saveLib': {
          const id = String(p.id || ''); if (!id || typeof p.data !== 'object') return { error: 'bad_request' };
          const ex = S.lib[id], owner = ex ? ex.owner : me.name;
          if (ex && !isDM && owner !== me.name) return { error: 'not_yours' };
          await db.ref('lib/' + id).set({ owner: owner, at: TS, d: JSON.stringify(p.data) });
          return { ok: true, v: String(S.v) };
        }
        case 'deleteLib': {
          const ex = S.lib[p.id]; if (!ex) return { ok: true, v: String(S.v) };
          if (!isDM && ex.owner !== me.name) return { error: 'not_yours' };
          await db.ref('lib/' + p.id).remove();
          return { ok: true, v: String(S.v) };
        }
        case 'roll': {
          await db.ref('rolls').push({ t: TS, by: me.name, ch: String(p.char || '').slice(0, 80), s: String(p.text || '').slice(0, 600) });
          return { ok: true };
        }
        case 'saveDM': {
          if (!isDM) return { error: 'dm_only' };
          const d = Object.assign({}, p.data || {}), priv = { notes: d.notes, jpriv: d.jpriv };
          delete d.notes; delete d.jpriv;
          await db.ref('dm').update({ pub: { j: JSON.stringify(d), at: TS }, priv: { j: JSON.stringify(priv), at: TS } });
          return { ok: true, v: String(S.v) };
        }
        case 'mapGet': {
          const live = (S.live && S.live.id) || '';
          let want = isDM && p.id ? String(p.id) : live;
          if (isDM && !want) want = Object.keys(S.mapnames).sort(function (a, b) { return (S.mapnames[a].o || 0) - (S.mapnames[b].o || 0); })[0] || '';
          watchMoves(want); if (isDM) watchMap(want);
          const pings = pingsFor(want), ver = String(S.mv);
          if (p.since && String(p.since) === ver && String(p.had || '') === want) return { same: true, v: ver, pings: pings };
          let m = null;
          if (isDM && want) {
            if (S.maps[want] === undefined) S.maps[want] = (await db.ref('maps/' + want).get()).val();
            m = pj(S.maps[want]);
          } else if (S.live && S.live.id === want) m = pj(S.live.j);
          overlay(m, S.moves[want]);
          const res = { v: String(S.mv), live: live, map: m, pings: pings };
          if (isDM) res.maps = Object.keys(S.mapnames).map(function (k) { return { id: k, name: S.mapnames[k].n || 'Map', o: S.mapnames[k].o || 0 }; })
            .sort(function (a, b) { return a.o - b.o; }).map(function (x) { return { id: x.id, name: x.name }; });
          return res;
        }
        case 'mapSave': {
          if (!isDM) return { error: 'dm_only' };
          const m = p.map; if (!m || !m.id) return { error: 'bad_request' };
          overlay(m, S.moves[m.id]);
          const j = JSON.stringify(m), o = (S.mapnames[m.id] && S.mapnames[m.id].o) || now(), u = {};
          u['maps/' + m.id] = j; u['mapnames/' + m.id] = { n: String(m.name || 'Map'), o: o };
          S.maps[m.id] = j;
          if (p.live || (S.live && S.live.id === m.id)) u.live = { id: m.id, j: JSON.stringify(strip(m)), own: own(m) };
          await db.ref().update(u);
          return { ok: true, v: String(S.mv), map: m };
        }
        case 'mapDelete': {
          if (!isDM) return { error: 'dm_only' };
          const id = String(p.id || ''), u = {};
          u['maps/' + id] = null; u['mapnames/' + id] = null; u['moves/' + id] = null;
          if (S.live && S.live.id === id) u.live = null;
          await db.ref().update(u); delete S.maps[id];
          return { ok: true, v: String(S.mv) };
        }
        case 'mapLive': {
          if (!isDM) return { error: 'dm_only' };
          const id = String(p.id || '');
          if (!id) { await db.ref('live').remove(); return { ok: true, v: String(S.mv) }; }
          if (S.maps[id] === undefined) S.maps[id] = (await db.ref('maps/' + id).get()).val();
          const m = overlay(pj(S.maps[id]), S.moves[id]); if (!m) return { error: 'not_found' };
          await liveWrite(m);
          return { ok: true, v: String(S.mv) };
        }
        case 'mapMove': {
          const id = String(p.id || ''), tok = String(p.tok || '');
          if (!id || !tok || /[.#$\[\]\/]/.test(tok)) return { error: 'bad_request' };
          const mt = now(), x = { x: Math.max(0, Math.round(+p.x || 0)), y: Math.max(0, Math.round(+p.y || 0)), mt: mt, used: Math.max(0, +p.used || 0), turn: String(p.turn || ''), by: me.name };
          if (['right', 'left', 'front', 'back'].indexOf(p.face) >= 0) x.face = p.face;
          await db.ref('moves/' + id + '/' + tok).set(x);
          return { ok: true, v: String(S.mv), mt: mt };
        }
        case 'ping': {
          await db.ref('pings').push({ map: String(p.id || ''), x: Math.max(0, Math.round(+p.x || 0)), y: Math.max(0, Math.round(+p.y || 0)), by: me.name, c: String(p.c || '').slice(0, 9), t: now(), kind: p.kind === 'emote' ? 'emote' : 'ping', tok: String(p.tok || '').slice(0, 40), e: Math.max(0, Math.min(9, Math.round(+p.e || 0))) });
          if (Math.random() < 0.15) pruneRolls();
          return { ok: true };
        }
        case 'addPlayer': {
          if (!isDM) return { error: 'dm_only' };
          const name = String(p.name || '').trim(); if (!name) return { error: 'bad_request' };
          if (players(true).some(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })) return { error: 'exists' };
          const r = await F.gs('addPlayer', p); if (r.error) return r; // the Google Script makes the key (it still checks keys for pictures)
          const role = p.role === 'dm' ? 'dm' : 'player', o = now(), u = {};
          u['keys/' + r.key] = { name: name, role: role, o: o }; u['plist/' + enc(name)] = { name: name, role: role, o: o };
          await db.ref().update(u);
          return { ok: true, key: r.key, v: String(S.v) };
        }
        case 'delPlayer': {
          if (!isDM) return { error: 'dm_only' };
          const name = String(p.name || ''), k = Object.keys(S.keys).filter(function (x) { return String(S.keys[x].name).toLowerCase() === name.toLowerCase(); })[0];
          const r = await F.gs('delPlayer', p); if (r.error && r.error !== 'not_found') return r;
          if (!k) return { error: 'not_found' };
          const u = {}; u['keys/' + k] = null; u['plist/' + enc(name)] = null;
          await db.ref().update(u);
          return { ok: true, v: String(S.v) };
        }
        case 'setRole': {
          if (!isDM) return { error: 'dm_only' };
          const name = String(p.name || ''), role = p.role === 'dm' ? 'dm' : 'player', k = Object.keys(S.keys).filter(function (x) { return String(S.keys[x].name).toLowerCase() === name.toLowerCase(); })[0];
          if (!k) return { error: 'not_found' };
          const r = await F.gs('setRole', p); if (r.error) return r;
          const u = {}; u['keys/' + k + '/role'] = role; u['plist/' + enc(S.keys[k].name) + '/role'] = role;
          await db.ref().update(u);
          return { ok: true, v: String(S.v) };
        }
      }
      return { error: 'unknown_action' };
    } catch (e) {
      if (denied(e)) return { error: a === 'saveDM' || /^map(Save|Delete|Live)$/.test(a) ? 'dm_only' : 'not_yours' };
      throw e;
    }
  }
  F.call = call;
  F.artVer = function (id) { return (S.artv[String(id).replace(/[.#$\[\]\/]/g, '_')] || 0); };
  F.artStamp = function (id) { const v = Date.now(); S.artv[String(id).replace(/[.#$\[\]\/]/g, '_')] = v; db.ref('artv/' + String(id).replace(/[.#$\[\]\/]/g, '_')).set(v).catch(function () {}); return v; };

  /* ---------- one-time move from the Google Sheet (run by the DM) ---------- */
  F.migrate = async function (key, log) {
    log = log || function () {};
    const gs = F.gs;
    log('Reading the Google Sheet…');
    const r = await gs('sync', { key: key });
    if (r.error) throw new Error('Sheet: ' + r.error);
    if (!r.me || r.me.role !== 'dm') throw new Error('Only the DM can move the data');
    if (!auth.currentUser) await auth.signInAnonymously();
    const P = r.players || [], keys = {}, plist = {};
    P.forEach(function (p, i) { if (!p.key) return; keys[p.key] = { name: p.name, role: p.role === 'dm' ? 'dm' : 'player', o: i + 1 }; plist[enc(p.name)] = { name: p.name, role: keys[p.key].role, o: i + 1 }; });
    if (!keys[key]) throw new Error('Your key is not in the Players tab');
    log('Setting up ' + P.length + ' player keys…');
    const have = (await db.ref('keys/' + key).get().catch(function () { return null; }));
    if (!have || !have.val()) await db.ref('keys').set(keys); // only possible while Firebase is empty
    startP = null; await start(key);
    await db.ref('keys').update(keys);
    const u = { plist: plist };
    (r.chars || []).forEach(function (c) { u['chars/' + c.id] = { owner: c.owner || '', by: c.by || '', at: c.at || Date.now(), name: String((c.data && c.data.name) || ''), d: JSON.stringify(c.data || {}) }; });
    (r.lib || []).forEach(function (x) { u['lib/' + x.id] = { owner: x.owner || '', at: Date.now(), d: JSON.stringify(x.data || {}) }; });
    const d = Object.assign({}, r.dm || {}), priv = { notes: d.notes, jpriv: d.jpriv }; delete d.notes; delete d.jpriv;
    u['dm/pub'] = { j: JSON.stringify(d), at: Date.now() }; u['dm/priv'] = { j: JSON.stringify(priv), at: Date.now() };
    u.rolls = {}; (r.rolls || []).forEach(function (x, i) { u.rolls['m' + String(x.t).padStart(14, '0') + i] = { t: x.t, by: x.by, ch: x.ch || '', s: x.s || '' }; });
    log('Copying ' + (r.chars || []).length + ' characters, ' + (r.lib || []).length + ' library entries and the DM screen…');
    await db.ref().update(u);
    const ml = await gs('mapGet', { key: key, id: '' });
    const maps = ml.maps || [], mu = { maps: {}, mapnames: {} };
    for (let i = 0; i < maps.length; i++) {
      log('Copying map ' + (i + 1) + ' of ' + maps.length + '…');
      const g = await gs('mapGet', { key: key, id: maps[i].id });
      if (g.map) { mu.maps[maps[i].id] = JSON.stringify(g.map); mu.mapnames[maps[i].id] = { n: String(g.map.name || maps[i].name || 'Map'), o: i + 1 }; }
    }
    await db.ref().update(mu);
    if (ml.live && mu.maps[ml.live]) { const m = JSON.parse(mu.maps[ml.live]); await liveWrite(m); }
    log('Done');
    return { chars: (r.chars || []).length, lib: (r.lib || []).length, maps: maps.length, players: P.length };
  };

  /* ---------- full backup as one JSON file (DM) ---------- */
  F.backup = async function () {
    const parts = ['chars', 'lib', 'dm', 'plist', 'keys', 'maps', 'mapnames', 'live', 'moves', 'rolls', 'hist', 'histd'], out = { app: 'Party Ledger', at: new Date().toISOString() };
    for (let i = 0; i < parts.length; i++) out[parts[i]] = (await db.ref(parts[i]).get()).val();
    return out;
  };
})();
