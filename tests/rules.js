/* The Party Ledger: rules tests.
 * Each test builds characters through the real builder and level-up code (in a throwaway, in-memory copy of the
 * site) and checks the numbers against the 2024 rules. Expected values are worked out here from the rules,
 * not copied from what the site shows, so a wrong calculation fails.
 * Run them by opening tests.html, or `python3 tests/run.py`.
 */
window.RULE_TESTS = function (T, SRD) {
  const tests = [], test = (group, name, fn) => tests.push({ group, name, fn });
  const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`); };
  const ok = (cond, what) => { if (!cond) throw new Error(what); };
  const mod = s => Math.floor((s - 10) / 2), PB = l => 2 + Math.floor((l - 1) / 4);
  const AB = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const lc = s => String(s || '').toLowerCase().replace(/[’']/g, "'");

  /* build a character through the builder exactly as a player would, then return the saved sheet */
  function build(o) {
    const fch = o.fch; o = Object.assign({}, o); delete o.fch;
    const before = new Set(Object.keys(T.chars));
    T.W = Object.assign(T.newW(), { name: 'Test' }, o);
    T.wFeatSlots();
    if (fch) for (const k in fch) Object.assign(T.W.fch[k], fch[k]);
    T.create();
    const id = Object.keys(T.chars).find(k => !before.has(k));
    ok(id, 'the builder did not create a character');
    return { id, c: T.chars[id] };
  }
  const sk = (c, n) => T.skv(c, T.SKN.indexOf(n));
  const prof = (c, n) => !!c.sk[T.SKN.indexOf(n)].p;
  const arr = (o) => Object.assign({ str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }, o);
  const levelUp = (id, opt) => { T.open(id); T.luOpen(T.C.level + 1); Object.assign(T.LU, { hp: 'avg' }, opt || {}); T.luApply(); T.LU = null; return T.chars[id]; };
  const spellNames = c => c.spells.map(s => lc(s.n));
  const spellExists = n => SRD.spells.some(s => lc(s.name) === lc(n));

  /* ---------------- rules data: 2024 Player's Handbook ---------------- */
  const BG = {
    Acolyte: ['int wis cha', 'Insight Religion', 'Magic Initiate (Cleric)'], Artisan: ['str dex int', 'Investigation Persuasion', 'Crafter'],
    Charlatan: ['dex con cha', 'Deception|Sleight of Hand', 'Skilled'], Criminal: ['dex con int', 'Sleight of Hand|Stealth', 'Alert'],
    Entertainer: ['str dex cha', 'Acrobatics Performance', 'Musician'], Farmer: ['str con wis', 'Animal Handling|Nature', 'Tough'],
    Guard: ['str int wis', 'Athletics Perception', 'Alert'], Guide: ['dex con wis', 'Stealth Survival', 'Magic Initiate (Druid)'],
    Hermit: ['con wis cha', 'Medicine Religion', 'Healer'], Merchant: ['con int cha', 'Animal Handling|Persuasion', 'Lucky'],
    Noble: ['str int cha', 'History Persuasion', 'Skilled'], Sage: ['con int wis', 'Arcana History', 'Magic Initiate (Wizard)'],
    Sailor: ['str dex wis', 'Acrobatics Perception', 'Tavern Brawler'], Scribe: ['dex int wis', 'Investigation Perception', 'Skilled'],
    Soldier: ['str dex con', 'Athletics Intimidation', 'Savage Attacker'], Wayfarer: ['dex wis cha', 'Insight Stealth', 'Lucky']
  };
  for (const [n, [ab, skl, feat]] of Object.entries(BG)) test('Rules data', `${n} background: abilities, skills and feat`, () => {
    const b = SRD.backgrounds.find(x => x.name === n); ok(b, `${n} is missing`);
    eq([...b.ab].sort(), ab.split(' ').sort(), 'abilities it can raise');
    eq([...b.sk].sort(), (skl.includes('|') ? skl.split('|') : skl.split(' ')).sort(), 'skills');
    eq(b.feat, feat, 'origin feat');
  });
  test('Rules data', 'Every background names 3 abilities, 2 skills and a real feat', () => {
    const bad = SRD.backgrounds.filter(b => b.ab.length !== 3 || new Set(b.ab).size !== 3 || b.sk.length !== 2 || !b.feat || !SRD.feats.some(f => lc(f) === lc(b.feat) || lc(b.feat).startsWith(lc(f) + ' (')));
    eq(bad.map(b => b.name), [], 'backgrounds with problems');
  });
  const CL = { Barbarian: [12, 'str con', 2], Bard: [8, 'dex cha', 3], Cleric: [8, 'wis cha', 2], Druid: [8, 'int wis', 2], Fighter: [10, 'str con', 2], Monk: [8, 'str dex', 2], Paladin: [10, 'wis cha', 2], Ranger: [10, 'str dex', 3], Rogue: [8, 'dex int', 4], Sorcerer: [6, 'con cha', 2], Warlock: [8, 'wis cha', 2], Wizard: [6, 'int wis', 2] };
  for (const [n, [hd, sv, skn]] of Object.entries(CL)) test('Rules data', `${n}: hit die, saving throws, skill count`, () => {
    const c = T.fCls(n); ok(c, `${n} is missing`);
    eq(c.hd, hd, 'hit die'); eq([...c.saves].sort(), sv.split(' ').sort(), 'saving throws'); eq(c.skills.n, skn, 'skills chosen');
  });
  test('Rules data', 'Ability Score Improvement levels', () => {
    eq(T.fCls('Fighter').asi, [4, 6, 8, 12, 14, 16, 19], 'Fighter'); eq(T.fCls('Rogue').asi, [4, 8, 10, 12, 16, 19], 'Rogue');
    ['Barbarian', 'Bard', 'Cleric', 'Druid', 'Monk', 'Paladin', 'Ranger', 'Sorcerer', 'Warlock', 'Wizard'].forEach(n => eq(T.fCls(n).asi, [4, 8, 12, 16, 19], n));
  });
  test('Rules data', 'Expertise: Rogue 1 & 6, Bard 2 & 9, Ranger 2 & 9, Wizard 2', () => {
    eq(T.fCls('Rogue').expertise, { 1: 2, 6: 2 }, 'Rogue'); eq(T.fCls('Bard').expertise, { 2: 2, 9: 2 }, 'Bard');
    eq(T.fCls('Ranger').expertise, { 2: 1, 9: 2 }, 'Ranger (Deft Explorer gives one at level 2)'); eq(T.fCls('Wizard').expertise, { 2: 1 }, 'Wizard (Scholar)');
  });
  const SP = { Aasimar: [30, 60], Dragonborn: [30, 60], Dwarf: [30, 120], Elf: [30, 60], Gnome: [30, 60], Goliath: [35, 0], Halfling: [30, 0], Human: [30, 0], Orc: [30, 120], Tiefling: [30, 60] };
  for (const [n, [spd, dv]] of Object.entries(SP)) test('Rules data', `${n}: speed ${spd} ft., darkvision ${dv || 'none'}`, () => {
    const s = T.fSp(n); ok(s, `${n} is missing`); eq(s.speed, spd, 'speed'); eq(s.dv || 0, dv, 'darkvision');
  });
  /* subclasses whose 2024 features give always-prepared spells */
  const SUBSP = {
    Cleric: { 'Life Domain': { 3: ['Aid', 'Bless', 'Cure Wounds', 'Lesser Restoration'], 5: ['Mass Healing Word', 'Revivify'], 7: ['Aura of Life', 'Death Ward'], 9: ['Greater Restoration', 'Mass Cure Wounds'] },
      'Light Domain': { 3: ['Burning Hands', 'Faerie Fire', 'Scorching Ray', 'See Invisibility'], 5: ['Daylight', 'Fireball'], 7: ['Arcane Eye', 'Wall of Fire'], 9: ['Flame Strike', 'Scrying'] },
      'Trickery Domain': { 3: ['Charm Person', 'Disguise Self', 'Invisibility', 'Pass without Trace'], 5: ['Hypnotic Pattern', 'Nondetection'], 7: ['Confusion', 'Dimension Door'], 9: ['Dominate Person', 'Modify Memory'] },
      'War Domain': { 3: ['Guiding Bolt', 'Magic Weapon', 'Shield of Faith', 'Spiritual Weapon'], 5: ['Crusader’s Mantle', 'Spirit Guardians'], 7: ['Fire Shield', 'Freedom of Movement'], 9: ['Hold Monster', 'Steel Wind Strike'] } },
    Paladin: { 'Oath of Devotion': { 3: ['Protection from Evil and Good', 'Shield of Faith'], 5: ['Aid', 'Zone of Truth'], 9: ['Beacon of Hope', 'Dispel Magic'], 13: ['Freedom of Movement', 'Guardian of Faith'], 17: ['Commune', 'Flame Strike'] },
      'Oath of Glory': { 3: ['Guiding Bolt', 'Heroism'], 5: ['Enhance Ability', 'Magic Weapon'], 9: ['Haste', 'Protection from Energy'], 13: ['Compulsion', 'Freedom of Movement'], 17: ['Legend Lore', 'Yolande’s Regal Presence'] },
      'Oath of the Ancients': { 3: ['Ensnaring Strike', 'Speak with Animals'], 5: ['Misty Step', 'Moonbeam'], 9: ['Plant Growth', 'Protection from Energy'], 13: ['Ice Storm', 'Stoneskin'], 17: ['Commune with Nature', 'Tree Stride'] },
      'Oath of Vengeance': { 3: ['Bane', 'Hunter’s Mark'], 5: ['Hold Person', 'Misty Step'], 9: ['Haste', 'Protection from Energy'], 13: ['Banishment', 'Dimension Door'], 17: ['Hold Monster', 'Scrying'] } },
    Warlock: { 'Fiend Patron': { 3: ['Burning Hands', 'Command', 'Scorching Ray', 'Suggestion'], 5: ['Fireball', 'Stinking Cloud'], 7: ['Fire Shield', 'Wall of Fire'], 9: ['Geas', 'Insect Plague'] },
      'Archfey Patron': { 3: ['Calm Emotions', 'Faerie Fire', 'Misty Step', 'Phantasmal Force', 'Sleep'], 5: ['Blink', 'Plant Growth'], 7: ['Dominate Beast', 'Greater Invisibility'], 9: ['Dominate Person', 'Seeming'] },
      'Celestial Patron': { 3: ['Aid', 'Cure Wounds', 'Guiding Bolt', 'Lesser Restoration', 'Light', 'Sacred Flame'], 5: ['Daylight', 'Revivify'], 7: ['Guardian of Faith', 'Wall of Fire'], 9: ['Greater Restoration', 'Summon Celestial'] },
      'Great Old One Patron': { 3: ['Detect Thoughts', 'Dissonant Whispers', 'Phantasmal Force', 'Tasha’s Hideous Laughter'], 5: ['Clairvoyance', 'Hunger of Hadar'], 7: ['Confusion', 'Summon Aberration'], 9: ['Modify Memory', 'Telekinesis'] } },
    Sorcerer: { 'Draconic Sorcery': { 3: ['Alter Self', 'Chromatic Orb', 'Command', 'Dragon’s Breath'], 5: ['Fear', 'Fly'], 7: ['Arcane Eye', 'Charm Monster'], 9: ['Legend Lore', 'Summon Dragon'] },
      'Aberrant Sorcery': { 3: ['Arms of Hadar', 'Calm Emotions', 'Detect Thoughts', 'Dissonant Whispers', 'Mind Sliver'], 5: ['Hunger of Hadar', 'Sending'], 7: ['Evard’s Black Tentacles', 'Summon Aberration'], 9: ['Rary’s Telepathic Bond', 'Telekinesis'] },
      'Clockwork Sorcery': { 3: ['Aid', 'Alarm', 'Lesser Restoration', 'Protection from Evil and Good'], 5: ['Dispel Magic', 'Protection from Energy'], 7: ['Freedom of Movement', 'Summon Construct'], 9: ['Greater Restoration', 'Wall of Force'] } },
    Druid: { 'Circle of the Moon': { 3: ['Cure Wounds', 'Moonbeam', 'Starry Wisp'], 5: ['Conjure Animals'], 7: ['Fount of Moonlight'], 9: ['Mass Cure Wounds'] },
      'Circle of the Sea': { 3: ['Fog Cloud', 'Gust of Wind', 'Ray of Frost', 'Shatter', 'Thunderwave'], 5: ['Lightning Bolt', 'Water Breathing'], 7: ['Control Water', 'Ice Storm'], 9: ['Conjure Elemental', 'Hold Monster'] } },
    Ranger: { 'Fey Wanderer': { 3: ['Charm Person'], 5: ['Misty Step'], 9: ['Summon Fey'], 13: ['Dimension Door'], 17: ['Mislead'] },
      'Gloom Stalker': { 3: ['Disguise Self'], 5: ['Rope Trick'], 9: ['Fear'], 13: ['Greater Invisibility'], 17: ['Seeming'] } }
  };
  for (const [cn, subs] of Object.entries(SUBSP)) for (const [sn, want] of Object.entries(subs)) test('Rules data', `${sn} (${cn}): always-prepared spells`, () => {
    const sb = T.fCls(cn).subs.find(s => s.name === sn); ok(sb, `${sn} is missing`); ok(sb.spells, 'no always-prepared spells listed');
    const got = {}; for (const [l, a] of Object.entries(sb.spells)) got[l] = a.map(lc).sort();
    const w = {}; for (const [l, a] of Object.entries(want)) w[l] = a.map(lc).sort();
    eq(got, w, 'spells by level');
  });
  test('Rules data', 'Every subclass spell is in the spell library', () => {
    const miss = []; SRD.classes.forEach(c => (c.subs || []).forEach(s => Object.values(s.spells || {}).flat().forEach(n => { if (!spellExists(n)) miss.push(`${n} (${s.name})`); })));
    eq(miss, [], 'spells not found');
  });

  /* ---------------- background ---------------- */
  test('Background', '+2/+1 goes to the two chosen abilities', () => {
    const { c } = build({ cls: 'Wizard', bg: 'Sage', arr: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 }, bg2: 'int', bg1: 'con', clsSk: ['Insight', 'Medicine'] });
    eq(c.ab, { str: 8, dex: 14, con: 14, int: 17, wis: 12, cha: 10 }, 'ability scores');
  });
  test('Background', '+1/+1/+1 raises all three background abilities', () => {
    const { c } = build({ cls: 'Fighter', bg: 'Soldier', bgMode: '111', arr: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 } });
    eq(c.ab, { str: 16, dex: 15, con: 14, int: 12, wis: 10, cha: 8 }, 'ability scores');
  });
  test('Background', 'Works with point buy and manual scores too', () => {
    const a = build({ cls: 'Bard', bg: 'Entertainer', method: 'buy', buy: arr({ cha: 15, dex: 15 }), bg2: 'cha', bg1: 'dex' }).c;
    eq([a.ab.cha, a.ab.dex], [17, 16], 'point buy Cha, Dex');
    const b = build({ cls: 'Bard', bg: 'Entertainer', method: 'manual', man: arr({ cha: 16 }), bg2: 'cha', bg1: 'str' }).c;
    eq([b.ab.cha, b.ab.str], [18, 9], 'manual Cha, Str');
  });
  test('Background', 'Scores never go above 20', () => {
    const { c } = build({ cls: 'Wizard', bg: 'Sage', method: 'manual', man: arr({ int: 20 }), bg2: 'int', bg1: 'wis' });
    eq(c.ab.int, 20, 'Intelligence');
  });
  test('Background', 'Background skills are proficient and add proficiency to the total', () => {
    const { c } = build({ cls: 'Wizard', bg: 'Sage', arr: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 }, bg2: 'int', bg1: 'con' });
    ok(prof(c, 'Arcana') && prof(c, 'History'), 'Arcana and History should be proficient');
    eq(sk(c, 'Arcana'), mod(17) + 2, 'Arcana'); eq(sk(c, 'History'), mod(17) + 2, 'History'); eq(sk(c, 'Athletics'), mod(8), 'Athletics (not proficient)');
  });
  test('Background', 'Origin feat and tool proficiency are added', () => {
    const { c } = build({ cls: 'Fighter', bg: 'Farmer', arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, bg2: 'con', bg1: 'str' });
    ok(c.feats.some(f => f.n === 'Tough' && /Farmer/.test(f.src)), 'Tough from Farmer missing');
    ok(/Carpenter|Farmer|tool/i.test(c.prof.tools) || c.prof.tools.length > 0, 'tool proficiency missing');
  });
  test('Background', 'Farmer’s Tough feat adds 2 HP per level', () => {
    const { c } = build({ cls: 'Fighter', bg: 'Farmer', level: 3, arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, bg2: 'str', bg1: 'wis' });
    eq(c.max, 10 + 2 + 2 * (6 + 2) + 2 * 3, 'max HP');
  });

  /* ---------------- class ---------------- */
  test('Class', 'Saving throw proficiencies and totals', () => {
    const { c } = build({ cls: 'Wizard', bg: 'Sage', arr: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 }, bg2: 'int', bg1: 'con' });
    eq(AB.filter(a => c.sv[a]), ['int', 'wis'], 'proficient saves');
    eq(T.svv(c, 'int'), mod(17) + 2, 'Int save'); eq(T.svv(c, 'wis'), mod(12) + 2, 'Wis save'); eq(T.svv(c, 'str'), mod(8), 'Str save');
  });
  test('Class', 'Chosen class skills are proficient', () => {
    const { c } = build({ cls: 'Rogue', bg: 'Criminal', clsSk: ['Acrobatics', 'Perception', 'Insight', 'Investigation'] });
    ['Acrobatics', 'Perception', 'Insight', 'Investigation', 'Sleight of Hand', 'Stealth'].forEach(n => ok(prof(c, n), n + ' should be proficient'));
  });
  test('Class', 'Rogue Expertise doubles proficiency', () => {
    const { c } = build({ cls: 'Rogue', bg: 'Criminal', arr: { str: 8, dex: 15, con: 14, int: 12, wis: 13, cha: 10 }, bg2: 'dex', bg1: 'int', clsSk: ['Acrobatics', 'Perception', 'Insight', 'Investigation'], exp: ['Stealth', 'Perception'] });
    eq(sk(c, 'Stealth'), mod(17) + 4, 'Stealth with Expertise'); eq(sk(c, 'Perception'), mod(13) + 4, 'Perception with Expertise'); eq(sk(c, 'Acrobatics'), mod(17) + 2, 'Acrobatics (proficient only)');
  });
  test('Class', 'Level 1 HP is max hit die + Con', () => {
    [['Barbarian', 12], ['Fighter', 10], ['Rogue', 8], ['Wizard', 6]].forEach(([n, d]) => { const { c } = build({ cls: n, arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 } }); eq(c.max, d + 2, n); });
  });
  test('Class', 'Higher-level HP uses the fixed average per level', () => {
    const { c } = build({ cls: 'Wizard', level: 5, arr: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 } });
    eq(c.max, 6 + 2 + 4 * (4 + 2), 'Wizard 5 with Con 14');
  });
  test('Class', 'Proficiency bonus by level', () => {
    [[1, 2], [4, 2], [5, 3], [8, 3], [9, 4], [13, 5], [17, 6], [20, 6]].forEach(([l, p]) => eq(T.pb({ level: l }), p, 'level ' + l));
  });
  test('Class', 'Spell save DC and attack', () => {
    const { c } = build({ cls: 'Cleric', bg: 'Acolyte', arr: { str: 14, dex: 10, con: 13, int: 8, wis: 15, cha: 12 }, bg2: 'wis', bg1: 'cha' });
    eq(c.sa, 'wis', 'spellcasting ability'); eq(T.dcv(c), 8 + 2 + mod(17), 'spell save DC');
  });
  test('Class', 'Spell slots: full, half and pact casters', () => {
    const slots = c => c.slots.map(s => s.m).filter(Boolean);
    eq(slots(build({ cls: 'Wizard', level: 1 }).c), [2], 'Wizard 1'); eq(slots(build({ cls: 'Wizard', level: 5 }).c), [4, 3, 2], 'Wizard 5');
    eq(slots(build({ cls: 'Paladin', level: 1 }).c), [2], 'Paladin 1'); eq(slots(build({ cls: 'Paladin', level: 5 }).c), [4, 2], 'Paladin 5');
    const w = build({ cls: 'Warlock', level: 5 }).c; eq(slots(w).reduce((a, b) => a + b, 0), 2, 'Warlock 5 pact slots');
  });
  test('Class', 'Druid Magician adds Wisdom to Arcana', () => {
    const { c } = build({ cls: 'Druid', bg: 'Guide', arr: { str: 8, dex: 14, con: 13, int: 10, wis: 15, cha: 12 }, bg2: 'wis', bg1: 'con', cfo: { primal: { o: ['Magician'] } } });
    eq(sk(c, 'Arcana'), mod(10) + Math.max(1, mod(17)), 'Arcana');
  });
  test('Class', 'Druid Warden gives Medium armor and Martial weapons', () => {
    const { c } = build({ cls: 'Druid', cfo: { primal: { o: ['Warden'] } } });
    ok(/medium/i.test(c.prof.armor), 'Medium armor missing: ' + c.prof.armor); ok(/martial/i.test(c.prof.weapons), 'Martial weapons missing: ' + c.prof.weapons);
  });
  test('Class', 'Cleric Thaumaturge adds Wisdom to Religion', () => {
    const { c } = build({ cls: 'Cleric', arr: { str: 14, dex: 10, con: 13, int: 8, wis: 15, cha: 12 }, cfo: { divine: { o: ['Thaumaturge'] } } });
    eq(sk(c, 'Religion'), mod(8) + Math.max(1, mod(15)), 'Religion');
  });

  /* ---------------- subclass ---------------- */
  test('Subclass', 'Life Domain spells are always prepared at level 3', () => {
    const { c } = build({ cls: 'Cleric', level: 3, sub: 'Life Domain' });
    ['aid', 'bless', 'cure wounds', 'lesser restoration'].forEach(n => ok(spellNames(c).includes(n), n + ' missing'));
  });
  test('Subclass', 'Subclass spells arrive when levelling up', () => {
    const { id } = build({ cls: 'Paladin', level: 4, sub: 'Oath of Devotion', arr: { str: 15, dex: 10, con: 14, int: 8, wis: 12, cha: 13 } });
    const c = levelUp(id, { asi: { k: 'asi2', a: 'str', b: 'dex', feat: '' } });
    ok(c.level === 5 || c.level === 5, 'level'); // level 4 → 5
    ok(spellNames(c).includes('aid') && spellNames(c).includes('zone of truth'), 'Aid and Zone of Truth should be added at level 5');
  });

  /* ---------------- species ---------------- */
  test('Species', 'Dwarf: +1 HP per level and 120 ft. darkvision', () => {
    const { c } = build({ cls: 'Fighter', species: 'Dwarf', level: 3, arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 } });
    eq(c.max, 10 + 2 + 2 * (6 + 2) + 3, 'max HP'); ok(/120/.test(c.defs), 'darkvision 120 ft. missing: ' + c.defs);
  });
  test('Species', 'Human: extra skill and Versatile origin feat', () => {
    const { c } = build({ cls: 'Fighter', species: 'Human', spSk: ['Stealth'], spFeat: 'Skilled', fch: { sp: { sk: ['History', 'Arcana', 'Medicine'] } } });
    ['Stealth', 'History', 'Arcana', 'Medicine'].forEach(n => ok(prof(c, n), n + ' should be proficient'));
  });
  test('Species', 'Speed comes from species', () => {
    eq(build({ cls: 'Fighter', species: 'Goliath' }).c.speed, '35 ft.', 'Goliath'); eq(build({ cls: 'Fighter', species: 'Dwarf' }).c.speed, '30 ft.', 'Dwarf');
  });

  /* ---------------- ability score improvements and feats ---------------- */
  test('Feats', 'Level 4 ASI +2 is applied', () => {
    const { c } = build({ cls: 'Fighter', level: 4, arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, asi: { 4: { k: 'asi2', a: 'str', b: 'dex', feat: '' } } });
    eq(c.ab.str, 17, 'Strength');
  });
  test('Feats', 'ASI +1/+1 and the cap at 20', () => {
    const { c } = build({ cls: 'Fighter', level: 4, method: 'manual', man: arr({ str: 20, dex: 14 }), asi: { 4: { k: 'asi11', a: 'str', b: 'dex', feat: '' } } });
    eq([c.ab.str, c.ab.dex], [20, 15], 'Str, Dex');
  });
  test('Feats', 'Half-feat raises the chosen ability by 1', () => {
    const { c } = build({ cls: 'Fighter', level: 4, arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, asi: { 4: { k: 'feat', feat: 'Athlete', a: 'str', b: 'dex' } }, fch: { asi4: { ab: 'dex' } } });
    eq(c.ab.dex, 14, 'Dexterity');
  });
  test('Feats', 'Resilient adds +1 and the saving throw', () => {
    const { c } = build({ cls: 'Fighter', level: 4, arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, asi: { 4: { k: 'feat', feat: 'Resilient', a: 'str', b: 'dex' } }, fch: { asi4: { ab: 'wis' } } });
    eq(c.ab.wis, 13, 'Wisdom'); ok(c.sv.wis, 'Wisdom save should be proficient'); eq(T.svv(c, 'wis'), mod(13) + 2, 'Wis save');
  });
  test('Feats', 'Tough taken at level 4 adds 2 HP per level', () => {
    const { c } = build({ cls: 'Fighter', level: 4, arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, asi: { 4: { k: 'feat', feat: 'Tough', a: 'str', b: 'dex' } } });
    eq(c.max, 10 + 2 + 3 * (6 + 2) + 8, 'max HP');
  });

  /* ---------------- armor class and attacks ---------------- */
  test('Armor class', 'Armor, Dex caps and shields', () => {
    const f = { str: 15, dex: 14, con: 13, int: 8, wis: 12, cha: 10 };
    eq(build({ cls: 'Fighter', arr: f, armor: 'Chain Mail', shield: true }).c.ac, 18, 'Chain Mail + Shield');
    eq(build({ cls: 'Rogue', arr: f, armor: 'Leather' }).c.ac, 11 + 2, 'Leather with Dex 14');
    eq(build({ cls: 'Fighter', method: 'manual', man: arr({ dex: 18 }), armor: 'Scale Mail' }).c.ac, 14 + 2, 'Scale Mail with Dex 18 (max +2)');
    eq(build({ cls: 'Wizard', arr: f }).c.ac, 10 + 2, 'No armor');
  });
  test('Armor class', 'Unarmored Defense (Barbarian Con, Monk Wis)', () => {
    eq(build({ cls: 'Barbarian', method: 'manual', man: arr({ dex: 14, con: 16 }) }).c.ac, 10 + 2 + 3, 'Barbarian');
    eq(build({ cls: 'Monk', method: 'manual', man: arr({ dex: 16, wis: 14 }) }).c.ac, 10 + 3 + 2, 'Monk');
  });
  test('Attacks', 'Weapon attack bonus uses the right ability and proficiency', () => {
    const f = build({ cls: 'Fighter', method: 'manual', man: arr({ str: 16, dex: 12 }), weap: ['Longsword'] }).c;
    eq(f.gear.find(g => g.n === 'Longsword').s, '+5', 'Fighter Longsword (Str 16, proficient)');
    const r = build({ cls: 'Rogue', method: 'manual', man: arr({ str: 10, dex: 16 }), weap: ['Rapier'] }).c;
    eq(r.gear.find(g => g.n === 'Rapier').s, '+5', 'Rogue Rapier (finesse, Dex 16)');
    const w = build({ cls: 'Wizard', method: 'manual', man: arr({ str: 10, dex: 14 }), weap: ['Longsword'] }).c;
    eq(w.gear.find(g => g.n === 'Longsword').s, '+0', 'Wizard Longsword (not proficient, Str 10)');
  });

  /* ---------------- level up ---------------- */
  test('Level up', 'HP goes up by the average + Con', () => {
    const { id } = build({ cls: 'Fighter', level: 3, arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 } });
    const before = T.chars[id].max, c = levelUp(id, { asi: { k: 'asi2', a: 'str', b: 'dex', feat: '' } });
    eq(c.max - before, 6 + 2, 'HP gained'); eq(c.level, 4, 'level');
  });
  test('Level up', 'ASI at level 4 raises the score and the skills that use it', () => {
    const { id } = build({ cls: 'Fighter', level: 3, bg: 'Soldier', arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, bg2: 'str', bg1: 'con' });
    const c = levelUp(id, { asi: { k: 'asi2', a: 'str', b: 'dex', feat: '' } });
    eq(c.ab.str, 19, 'Strength'); eq(sk(c, 'Athletics'), mod(19) + 2, 'Athletics');
  });
  test('Level up', 'Proficiency bonus rises at level 5', () => {
    const { id } = build({ cls: 'Rogue', level: 4, bg: 'Criminal', arr: { str: 8, dex: 15, con: 14, int: 12, wis: 13, cha: 10 }, bg2: 'dex', bg1: 'int', asi: { 4: { k: 'asi2', a: 'dex', b: 'con', feat: '' } } });
    const c = levelUp(id);
    eq(sk(c, 'Stealth'), mod(19) + 3, 'Stealth at level 5'); eq(T.svv(c, 'dex'), mod(19) + 3, 'Dex save at level 5');
  });
  test('Level up', 'Level-up feat (Tough) adds HP for every level', () => {
    const { id } = build({ cls: 'Fighter', level: 3, arr: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 } });
    const before = T.chars[id].max, c = levelUp(id, { asi: { k: 'feat', feat: 'Tough', a: 'str', b: 'dex' } });
    eq(c.max - before, (6 + 2) + 2 * 4, 'HP gained (level + Tough for 4 levels)');
  });

  /* ---------------- editing a character in the builder ---------------- */
  test('Editing', 'Editing keeps the portrait, sprite, art and notes', () => {
    const { id } = build({ cls: 'Bard', bg: 'Entertainer', bg2: 'cha', bg1: 'dex' });
    Object.assign(T.chars[id], { pic: 'data:image/png;base64,AAAA', picfull: 123, px: 1, pxf: 4, pxa: { cw: 48, ch: 64 }, scene: 'upload', artMode: 'bg', notes: 'keep me' });
    T.open(id); T.W = T.wFromChar(T.C); T.W.name = 'Renamed'; T.create();
    const c = T.chars[id];
    eq(c.name, 'Renamed', 'name'); eq([c.pic, c.picfull, c.px, c.pxf, c.scene, c.artMode, c.notes], ['data:image/png;base64,AAAA', 123, 1, 4, 'upload', 'bg', 'keep me'], 'kept fields');
  });
  test('Editing', 'Editing keeps background bonuses', () => {
    const { id } = build({ cls: 'Bard', bg: 'Entertainer', arr: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 }, bg2: 'cha', bg1: 'dex' });
    T.open(id); T.W = T.wFromChar(T.C); T.create();
    eq([T.chars[id].ab.cha, T.chars[id].ab.dex], [17, 15], 'Cha, Dex after editing');
  });
  test('Editing', 'Older characters keep their sheet scores, and get bonuses once rebuilt', () => {
    const { id } = build({ cls: 'Bard', method: 'manual', man: { str: 8, dex: 15, con: 13, int: 10, wis: 12, cha: 17 } });
    const c0 = T.chars[id]; delete c0.build; c0.bg = 'Entertainer'; c0.pic = 'data:image/png;base64,BBBB';
    T.open(id); T.W = T.wFromChar(T.C);
    ok(T.W.legacy, 'should be treated as an older character'); eq(T.wFinal(), c0.ab, 'scores start exactly as on the sheet');
    T.W.method = 'array'; T.W.arr = { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 }; T.W.bg2 = 'cha'; T.W.bg1 = 'dex';
    eq([T.wFinal().cha, T.wFinal().dex], [17, 15], 'standard array + background bonus');
    T.create(); eq([T.chars[id].ab.cha, T.chars[id].ab.dex], [17, 15], 'saved scores'); eq(T.chars[id].pic, 'data:image/png;base64,BBBB', 'portrait kept');
  });

  const editSave = (id, change) => { T.open(id); T.W = T.wFromChar(T.C); if (change) change(T.W); T.create(); return T.chars[id]; };
  test('Editing', 'Sheet edits survive a builder save that didn’t touch them', () => {
    const { id } = build({ cls: 'Wizard', bg: 'Sage', arr: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 }, bg2: 'int', bg1: 'con', can: ['Fire Bolt'], spl: ['Magic Missile'] });
    const c0 = T.chars[id], st = T.SKN.indexOf('Stealth');
    c0.feat.cls = 'My own class notes'; c0.spells.find(x => x.n === 'Magic Missile').e = 'Three glowing darts, my wording';
    c0.sk[st].p = true; c0.prof.langs = 'Common, Elvish, Draconic'; c0.speed = '35 ft.'; c0.atk.push({ n: 'Staff of Bonking', a: 'str', k: 'Attack', p: true, d: '1d6', r: 'Homebrew' });
    const c = editSave(id, w => { w.name = 'Renamed Wizard'; });
    eq(c.name, 'Renamed Wizard', 'name (changed in the builder)');
    eq(c.feat.cls, 'My own class notes', 'edited class features text');
    eq(c.spells.find(x => x.n === 'Magic Missile').e, 'Three glowing darts, my wording', 'edited spell description');
    ok(c.sk[st].p, 'homebrew Stealth proficiency should stay'); eq(c.prof.langs, 'Common, Elvish, Draconic', 'languages'); eq(c.speed, '35 ft.', 'speed');
    ok(c.atk.some(a => a.n === 'Staff of Bonking'), 'hand-added attack should stay');
  });
  test('Editing', 'What you change in the builder does replace the sheet', () => {
    const { id } = build({ cls: 'Rogue', bg: 'Criminal', arr: { str: 8, dex: 15, con: 14, int: 12, wis: 13, cha: 10 }, bg2: 'dex', bg1: 'int', clsSk: ['Acrobatics', 'Perception', 'Insight', 'Investigation'] });
    const c0 = T.chars[id], ath = T.SKN.indexOf('Athletics'); c0.sk[ath].p = true; c0.notes = 'keep';
    const c = editSave(id, w => { w.clsSk = ['Acrobatics', 'Perception', 'Insight', 'Deception']; w.level = 2; });
    ok(!prof(c, 'Investigation'), 'Investigation was removed in the builder'); ok(prof(c, 'Deception'), 'Deception was added in the builder');
    ok(c.sk[ath].p, 'homebrew Athletics should stay'); eq(c.level, 2, 'level'); eq(c.max, 8 + 2 + (5 + 2), 'max HP follows the new level'); eq(c.notes, 'keep', 'notes');
  });
  test('Editing', 'Older characters: only the builder’s changes apply', () => {
    const { id } = build({ cls: 'Fighter', method: 'manual', man: { str: 16, dex: 12, con: 14, int: 8, wis: 10, cha: 10 } });
    const c0 = T.chars[id]; delete c0.build; c0.feat.cls = 'Custom'; c0.max = 99; c0.hp = 99; c0.sk[T.SKN.indexOf('History')].p = true;
    const c = editSave(id, w => { w.name = 'Old Timer'; });
    eq([c.name, c.feat.cls, c.max, c.hp], ['Old Timer', 'Custom', 99, 99], 'name changed, everything else kept');
    ok(prof(c, 'History'), 'History proficiency kept');
  });
  return tests;
};
