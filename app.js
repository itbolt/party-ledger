{
/* ================= Core helpers ================= */
const AB=['str','dex','con','int','wis','cha'],ABN={str:'Strength',dex:'Dexterity',con:'Constitution',int:'Intelligence',wis:'Wisdom',cha:'Charisma'};
const SK=[['Acrobatics','dex'],['Arcana','int'],['Athletics','str'],['Deception','cha'],['History','int'],['Insight','wis'],['Intimidation','cha'],['Investigation','int'],['Medicine','wis'],['Perception','wis'],['Performance','cha'],['Persuasion','cha'],['Religion','int'],['Sleight of Hand','dex'],['Stealth','dex'],['Wilderness','wis']];
const SKN=SK.map(s=>s[0]),skIdx=n=>{n=n==='Animal Handling'||n==='Nature'||n==='Survival'?'Wilderness':n;return SKN.indexOf(n)};
const STD=[['Attack','Make an attack with a weapon or unarmed strike'],['Cast a Spell','Cast a spell with a casting time of an action'],['Dash','Double your Speed this turn'],['Disengage','Move without provoking Opportunity Attacks'],['Dodge','Attacks against you have Disadvantage until your next turn'],['Help','Give an ally Advantage when you can meaningfully assist'],['Hide','Make a Dexterity (Stealth) check to become unseen'],['Search','Look for something using your senses or reasoning'],['Study','Analyze information, a creature, or an object']].map(([n,e])=>({n,e}));
const SLOTN=['1st','2nd','3rd','4th','5th','6th','7th','8th','9th'];
const blank=()=>({player:'',name:'New Adventurer',cls:'',sub:'',species:'',spc:'',bg:'',align:'',level:1,xp:'',ab:{str:10,dex:10,con:10,int:10,wis:10,cha:10},sv:{str:false,dex:false,con:false,int:false,wis:false,cha:false},sk:SK.map(()=>({p:false,e:false})),ac:10,speed:'30 ft.',hp:8,max:8,tmp:0,hd:'d8',hdu:0,ds:{s:0,f:0},insp:false,cond:'',defs:'',
 atk:[],act:JSON.parse(JSON.stringify(STD)),bon:[],rea:[{n:'Opportunity Attack',e:'Attack a creature that leaves your reach'}],use:[],sa:'int',focus:'',conc:false,slots:SLOTN.map(l=>({l,m:0,u:0})),spells:[],gear:[],inv:[],coins:{cp:0,sp:0,ep:0,gp:0,pp:0},
 feat:{cls:'',sp:'',bg:'',ft:''},prof:{armor:'',weapons:'',langs:'',tools:'',other:'',tn:''},info:{app:'',per:'',goals:'',mot:'',rel:'',dev:'',back:''},portrait:'',notes:''});
const clone=o=>JSON.parse(JSON.stringify(o));
const fix=o=>{const c=Object.assign(blank(),clone(o||{}));for(const k of ['ab','sv','ds','coins','feat','prof','info'])c[k]=Object.assign(blank()[k],c[k]);if(!Array.isArray(c.sk)||c.sk.length!==SK.length)c.sk=SK.map((_,i)=>Object.assign({p:false,e:false},c.sk?.[i]));if(!Array.isArray(c.slots)||c.slots.length<9)c.slots=SLOTN.map((l,i)=>Object.assign({l,m:0,u:0},c.slots?.[i]));for(const k of ['atk','act','bon','rea','use','spells','gear','inv'])if(!Array.isArray(c[k]))c[k]=[];return c};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mod=s=>Math.floor(((+s||0)-10)/2),fmt=n=>(n>=0?'+':'')+n,pbL=l=>2+Math.floor((Math.min(20,Math.max(1,+l||1))-1)/4),pb=c=>pbL(c.level);
const svv=(c,a)=>mod(c.ab[a])+(c.sv[a]?pb(c):0);
const skv=(c,i)=>{const s=c.sk[i];return mod(c.ab[SK[i][1]])+(s.e?2*pb(c):s.p?pb(c):0)};
const dcv=c=>8+pb(c)+mod(c.ab[c.sa]);
const line=c=>[`Level ${c.level}`,c.species,c.cls].filter(Boolean).join(' ')+(c.sub?` · ${c.sub}`:'');
const lc=s=>String(s||'').trim().toLowerCase();
const parseFeats=s=>String(s||'').split(/\||\n/).map(x=>x.trim()).filter(Boolean).map(x=>{const m=x.match(/^(\d+)\s+([^:]+):\s*(.*)$/)||x.match(/^(\d+)\s+(.+)$/);return m?{lv:+m[1],n:m[2].trim(),e:(m[3]||'').trim()}:{lv:1,n:x.split(':')[0].trim(),e:x.includes(':')?x.slice(x.indexOf(':')+1).trim():''}});
const nums=s=>{if(Array.isArray(s))return s;const a=String(s||'').split(/[,\s]+/).filter(Boolean).map(Number).filter(n=>!isNaN(n));if(!a.length)return null;while(a.length<20)a.push(a[a.length-1]);return a.slice(0,20)};
const list=s=>Array.isArray(s)?s:String(s||'').split(',').map(x=>x.trim()).filter(Boolean);

/* ================= Compendium (SRD + homebrew) ================= */
let BREW={},COMP=null;
const normClass=d=>({name:d.name,hd:+d.hd||8,prim:d.prim||'',saves:d.saves||[],skills:{n:+d.skn||0,from:d.skany?'any':list(d.skfrom)},armor:d.armor||'',weapons:d.weapons||'',wp:d.wp||['simple'],tools:d.tools||'',caster:d.caster||'none',sa:d.sa||'int',cantrips:nums(d.cantrips),prepared:nums(d.prepared),subLv:+d.subLv||3,asi:nums(d.asi)?.filter((v,i,a)=>a.indexOf(v)===i)||[4,8,12,16,19],expertise:Object.fromEntries(list(d.expertise).map(x=>x.split(':').map(Number)).filter(x=>x.length===2)),unarmored:d.unarmored||'',
 res:String(d.res||'').split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(p=>p[0]).map(([n,r,t,by,e])=>({n,r:r||'Long Rest',t:t||'Other',by:/^((str|dex|con|int|wis|cha)(@\d+)?|level|level2|level5|pb)$/.test(by||'')?by:(nums(by)||nums('1')),e:e||''})),feats:d.feats||'',subs:[],brew:true,src:d.src||'Homebrew'});
const denormClass=c=>({name:c.name,hd:c.hd,prim:c.prim,saves:[...c.saves],skn:c.skills.n,skany:c.skills.from==='any',skfrom:c.skills.from==='any'?'':c.skills.from.join(', '),armor:c.armor,weapons:c.weapons,wp:[...c.wp],tools:c.tools,caster:c.caster,sa:c.sa||'int',cantrips:(c.cantrips||[]).join(', '),prepared:(c.prepared||[]).join(', '),subLv:c.subLv,asi:c.asi.join(', '),expertise:Object.entries(c.expertise||{}).map(([a,b])=>a+':'+b).join(', '),unarmored:c.unarmored||'',res:c.res.map(r=>[r.n,r.r,r.t,Array.isArray(r.by)?r.by.join(','):r.by,r.e].join(' | ')).join('\n'),feats:c.feats.split('|').join('\n'),src:c.src||''});
const normSpecies=d=>({name:d.name,size:d.size||'Medium',speed:+d.speed||30,dv:+d.dv||0,hpL:+d.hpL||0,skills:+d.skn>0?{n:+d.skn,from:d.skany?'any':list(d.skfrom)}:null,choice:d.chl?{l:d.chl,o:list(d.cho)}:null,traits:d.traits||'',brew:true,src:d.src||'Homebrew'});
const denormSpecies=s=>({name:s.name,size:s.size,speed:s.speed,dv:s.dv,hpL:s.hpL||0,skn:s.skills?.n||0,skany:s.skills?.from==='any',skfrom:s.skills&&s.skills.from!=='any'?s.skills.from.join(', '):'',chl:s.choice?.l||'',cho:(s.choice?.o||[]).join(', '),traits:s.traits.split('|').join('\n'),src:s.src||''});
const normBg=d=>({name:d.name,ab:[d.a1||'str',d.a2||'dex',d.a3||'con'],sk:list(d.sk),tool:d.tool||'',feat:d.feat||'',brew:true,src:d.src||'Homebrew'});
const denormBg=b=>({name:b.name,a1:b.ab[0],a2:b.ab[1],a3:b.ab[2],sk:b.sk.join(', '),tool:b.tool,feat:b.feat,src:b.src||''});
const normSpell=d=>({name:d.name,l:+d.l||0,cls:d.cls||[],a:d.a||'Action',r:d.r||'',c:d.c||'',e:d.e||'',brew:true,src:d.src||'Homebrew'});
const denormSpell=s=>({name:s.name,l:s.l,cls:[...s.cls],a:s.a,r:s.r,c:s.c,e:s.e,src:s.src||''});
function comp(){if(COMP)return COMP;const S=window.SRD,by=(arr)=>{const m=new Map();for(const x of arr)m.set(lc(x.name),x);return m};
 const cls=by(S.classes.map(c=>Object.assign({},c,{subs:c.subs.map(s=>Object.assign({},s))}))),spc=by(S.species),bgs=by(S.backgrounds),spl=by(S.spells);const B=Object.entries(BREW);
 for(const[id,d]of B){if(!d?.name)continue;const k=lc(d.name);
  if(d.kind==='class'){const n=normClass(d);n.id=id;n.subs=(cls.get(k)?.subs||[]).slice();cls.set(k,n)}
  if(d.kind==='species'){const n=normSpecies(d);n.id=id;spc.set(k,n)}
  if(d.kind==='background'){const n=normBg(d);n.id=id;bgs.set(k,n)}
  if(d.kind==='spell'){const n=normSpell(d);n.id=id;spl.set(k,n)}}
 for(const[id,d]of B)if(d?.kind==='subclass'&&d.name){const c=cls.get(lc(d.parent));if(!c)continue;const s={name:d.name,feats:d.feats||'',brew:true,id,src:d.src||'Homebrew',caster:d.caster&&d.caster!=='none'?d.caster:undefined,sa:d.sa||'int',list:d.list||'Wizard',cantrips:nums(d.cantrips),prepared:nums(d.prepared)};const i=c.subs.findIndex(x=>lc(x.name)===lc(d.name));if(i>=0)c.subs[i]=s;else c.subs.push(s)}
 const sort=m=>[...m.values()].sort((a,b)=>a.name.localeCompare(b.name));
 COMP={classes:sort(cls),species:sort(spc),backgrounds:sort(bgs),spells:[...spl.values()].sort((a,b)=>a.l-b.l||a.name.localeCompare(b.name))};return COMP}
const fCls=n=>comp().classes.find(c=>lc(c.name)===lc(n)),fSp=n=>comp().species.find(c=>lc(c.name)===lc(n)),fBg=n=>comp().backgrounds.find(c=>lc(c.name)===lc(n)),fSpell=n=>comp().spells.find(s=>lc(s.name)===lc(n));
const castFor=(cl,sub)=>{if(!cl)return null;const sb=cl.subs.find(x=>lc(x.name)===lc(sub));if((cl.caster==='none'||!cl.caster)&&sb?.caster)return{caster:sb.caster,sa:sb.sa,cantrips:sb.cantrips,prepared:sb.prepared,list:sb.list||'Wizard',name:cl.name};return{caster:cl.caster,sa:cl.sa,cantrips:cl.cantrips,prepared:cl.prepared,list:cl.list||cl.name,name:cl.name}};
const onList=(s,k)=>s.cls.some(x=>lc(x)===lc(k.list));
function spellInfo(c,l){const S=window.SRD,z={cantrips:0,prepared:0,maxLv:0,slots:Array(9).fill(0),pact:false};if(!c||c.caster==='none')return z;l=Math.min(20,Math.max(1,l));
 let sl=Array(9).fill(0);const put=a=>a&&a.forEach((v,i)=>sl[i]=v);
 if(c.caster==='full')put(S.FULL[l-1]);else if(c.caster==='half')put(S.FULL[Math.ceil(l/2)-1]);else if(c.caster==='third'){if(l>=3)put(S.FULL[Math.ceil(l/3)-1])}else if(c.caster==='pact'){const[n,lv]=S.PACT[l-1];sl[lv-1]=n;z.pact=true}
 z.slots=sl;z.maxLv=sl.reduce((m,v,i)=>v>0?i+1:m,0);z.cantrips=c.cantrips?.[l-1]||0;z.prepared=c.prepared?.[l-1]||0;return z}
const resMax=(r,c,l)=>{const b=r.by;if(Array.isArray(b))return b[l-1]||0;const at=String(b).match(/^(str|dex|con|int|wis|cha)@(\d+)$/);if(at)return l>=+at[2]?Math.max(1,mod(c.ab[at[1]])):0;if(AB.includes(b))return Math.max(1,mod(c.ab[b]));if(b==='level')return l;if(b==='level2')return l>=2?l:0;if(b==='level5')return 5*l;if(b==='pb')return pbL(l);return 0};
function featuresFor(c){const out=[],cl=fCls(c.cls);if(cl){const asi=cl.asi||[];parseFeats(cl.feats).filter(f=>f.lv<=c.level).forEach(f=>out.push({...f,src:cl.name}));asi.filter(l=>l<=c.level).forEach(l=>out.push({lv:l,n:l===19&&asi.includes(19)?'Epic Boon':'Ability Score Improvement',e:l===19?'Gain an Epic Boon feat or another feat.':'Increase one score by 2 or two by 1, or take a feat.',src:cl.name}));
 if(cl.subLv<=c.level&&!c.sub)out.push({lv:cl.subLv,n:`${cl.name} subclass`,e:'Choose a subclass (use Level up, or type it under Edit vitals).',src:cl.name});
 const sb=cl.subs.find(s=>lc(s.name)===lc(c.sub));if(sb)parseFeats(sb.feats).filter(f=>f.lv<=c.level).forEach(f=>out.push({...f,src:sb.name}))}
 const sp=fSp(c.species);if(sp)parseFeats(sp.traits).filter(f=>f.lv<=c.level).forEach(f=>out.push({...f,src:sp.name}));
 const bg=fBg(c.bg);if(bg)out.push({lv:1,n:bg.feat,e:`Origin feat from the ${bg.name} background.`,src:bg.name});
 return out.sort((a,b)=>a.lv-b.lv)}
function hpFor(cl,sp,lvl,con){const d=cl?.hd||8;let h=d+con;for(let l=2;l<=lvl;l++)h+=Math.floor(d/2)+1+con;return Math.max(1,h+(sp?.hpL||0)*lvl)}
function addSubSpells(c){const cl=fCls(c.cls),sb=cl?.subs.find(x=>lc(x.name)===lc(c.sub));if(!sb?.spells)return;for(const[lv,names]of Object.entries(sb.spells)){if(+lv>c.level)continue;for(const nm of names){if(c.spells.some(s=>lc(s.n)===lc(nm)))continue;const x=fSpell(nm);c.spells.push(x?{n:x.name,l:x.l,a:x.a,r:x.r,c:x.c,e:'Always prepared ('+sb.name+'). '+x.e,ap:true,apl:+lv,aps:sb.name}:{n:nm,l:'',a:'',r:'',c:'',e:'Always prepared ('+sb.name+'); details not in the library yet',ap:true,apl:+lv,aps:sb.name})}}}
function syncClass(c){c.spells=c.spells.filter(s=>!(s.ap&&s.aps&&(lc(s.aps)!==lc(c.sub)||s.apl>c.level)));(c.feats||[]).forEach(f=>{const d=FD(f.n);if(!f.pending&&d?.res){const u=c.use.find(x=>x.n===d.res.n);if(u)u.m=resMax(d.res,c,c.level)}});const cl=fCls(c.cls);if(!cl)return;const k=castFor(cl,c.sub),si=spellInfo(k,c.level);if(k.caster!=='none'){if(cl.caster==='none'&&k.sa)c.sa=k.sa}if(k.caster!=='none')c.slots.forEach((s,i)=>{s.m=si.slots[i];s.u=Math.min(s.u,s.m)});
 for(const r of cl.res){const m=resMax(r,c,c.level),u=c.use.find(x=>lc(x.n)===lc(r.n));if(u){u.m=m;u.u=Math.min(u.u,m)}else if(m>0)c.use.push({n:r.n,t:r.t,m,u:0,r:r.r,e:r.e})}addSubSpells(c)}

/* ================= State & storage (Google Sheets via Apps Script, or this browser) ================= */
let chars={},C=null,CID=null,mode='loading',tab='actions',ro=false,W=null,LU=null,BE=null,btab='class';
let owner={},meta={},libOwner={},DMS={cbt:[],round:1,turn:0,mon:[]},PLAYERS=[],ME={name:'You',role:'dm'},V=null,KEY='',API='';
const $=s=>document.querySelector(s),view=$('#view'),sync=$('#sync');
const gp=(o,p)=>p.split('.').reduce((x,k)=>x?.[k],o),sp=(o,p,v)=>{const k=p.split('.'),l=k.pop();k.reduce((x,y)=>x[y]??=({}),o)[l]=v};
const get=p=>gp(C,p),set=(p,v)=>sp(C,p,v);
const LK='party-ledger-v1',BK='party-ledger-brew',DK='party-ledger-dm',timers={},writing={},again={},labels={},newOwner={};
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
const status=t=>{sync.textContent=t};
const isDM=()=>mode==='local'||ME.role==='dm';
const canChar=id=>!ro&&(isDM()||!owner[id]||owner[id]===ME.name);
const canLib=id=>!ro&&(isDM()||!id||!libOwner[id]||libOwner[id]===ME.name);
function saveLocal(){ls.set(LK,JSON.stringify(chars));ls.set(BK,JSON.stringify(BREW));ls.set(DK,JSON.stringify(DMS))}
async function api(action,payload={}){const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,key:KEY,...payload})});if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}
function touch(id,label){if(label)labels[id]=label;meta[id]={by:ME.name,at:Date.now()};if(mode==='local'){saveLocal();status('Saved in this browser');return}if(mode!=='sheets')return;status('Saving to the sheet…');clearTimeout(timers[id]);timers[id]=setTimeout(()=>flush(id),900)}
async function flush(id){delete timers[id];if(writing[id]){again[id]=true;return}writing[id]=true;again[id]=false;const label=labels[id];delete labels[id];
 try{const r=chars[id]?await api('saveChar',{id,data:clone(chars[id]),owner:newOwner[id],label}):await api('deleteChar',{id});
  if(r.error==='not_yours'){status('Only the owner and the DM can change that sheet');V=null;syncNow()}else if(r.error){status('The sheet refused the change ('+r.error+')')}else{if(r.owner)owner[id]=r.owner;delete newOwner[id];status('Saved to the sheet')}}
 catch(e){status('Couldn’t reach the sheet. Retrying…');again[id]=true;if(label)labels[id]=label}
 writing[id]=false;if(again[id])setTimeout(()=>flush(id),2500)}
async function saveBrew(id,data){if(data)BREW[id]=data;else delete BREW[id];COMP=null;if(mode!=='sheets'){saveLocal();return true}
 try{const r=data?await api('saveLib',{id,data:clone(data)}):await api('deleteLib',{id});if(r.error){status(r.error==='not_yours'?'Only its author and the DM can change that entry':'The sheet refused the change');V=null;syncNow();return false}if(data&&!libOwner[id])libOwner[id]=ME.name;status('Library saved to the sheet');return true}
 catch(e){status('Couldn’t reach the sheet');return false}}
let dmT=null,dmW=false;function saveDM(){if(mode==='local'){saveLocal();return}if(!isDM())return;clearTimeout(dmT);dmW=true;dmT=setTimeout(async()=>{try{await api('saveDM',{data:clone(DMS)});status('DM screen saved')}catch(e){status('Couldn’t save the DM screen')}dmW=false},900)}
let syncing=false;
async function syncNow(){if(mode==='local'||!API||!KEY||syncing)return;syncing=true;
 try{const r=await api('sync',{since:V});
  if(r.error==='bad_key'){mode='signin';KEY='';ls.set('ledger-key',null);render();return}
  if(r.error){status('Sheet error: '+r.error);return}
  ME=r.me||ME;const was=mode;mode='sheets';if(r.same){if(was!=='sheets')render();return}V=r.v;
  const next={},no={},nm={};
  for(const x of r.chars||[]){const pending=writing[x.id]||timers[x.id];next[x.id]=pending&&chars[x.id]?chars[x.id]:fix(x.data);no[x.id]=x.owner;nm[x.id]=pending?meta[x.id]:{by:x.by,at:x.at}}
  for(const id in chars)if(!(id in next)&&(writing[id]||timers[id]))next[id]=chars[id];
  const nb={},lo={};for(const x of r.lib||[]){nb[x.id]=x.data;lo[x.id]=x.owner}
  const diff=JSON.stringify([next,no,nb])!==JSON.stringify([chars,owner,BREW])||(!dmW&&JSON.stringify(r.dm||{})!==JSON.stringify(DMS))||JSON.stringify(r.players)!==JSON.stringify(PLAYERS);
  for(const id in next)if(!(writing[id]||timers[id]))LAST[id]=JSON.stringify(next[id]);chars=next;owner=no;meta=nm;BREW=nb;libOwner=lo;COMP=null;PLAYERS=r.players||[];if(!dmW&&r.dm&&r.dm.cbt)DMS=r.dm;
  if(CID&&chars[CID])C=chars[CID];
  if(!Object.values(writing).some(Boolean)&&!Object.keys(timers).length)status('Synced with the sheet');
  if(was!=='sheets'||diff){if(busy()||LU)pend=true;else render()}}
 catch(e){status('Can’t reach the Google Sheet. Retrying…')}
 finally{syncing=false}}
const ch=()=>{if(C&&C.acAuto)C.ac=acCalc(C);touch(CID);undoMark();upd()};
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
/* session undo/redo per character */
const UNDO={},REDO={},LAST={};let undoT=null;
function undoMark(){if(!CID)return;const id=CID;clearTimeout(undoT);undoT=setTimeout(()=>{const now=JSON.stringify(chars[id]);if(LAST[id]&&LAST[id]!==now){(UNDO[id]??=[]).push(LAST[id]);if(UNDO[id].length>60)UNDO[id].shift();REDO[id]=[]}LAST[id]=now},700)}
function undoInit(){if(CID&&!LAST[CID])LAST[CID]=JSON.stringify(C)}
function undo(dir){if(!CID||!canChar(CID))return;clearTimeout(undoT);const id=CID,now=JSON.stringify(chars[id]);if(LAST[id]&&LAST[id]!==now){(UNDO[id]??=[]).push(LAST[id])}
 const from=dir>0?REDO:UNDO,to=dir>0?UNDO:REDO,st=from[id]||[];if(!st.length){toast(dir>0?'Nothing to redo':'Nothing to undo');LAST[id]=now;return}
 (to[id]??=[]).push(now);const prev=st.pop();chars[id]=C=fix(JSON.parse(prev));LAST[id]=prev;touch(id);render();toast(dir>0?'Redone':'Undone')}

/* ================= Shared UI pieces ================= */
const F=spec=>{const c=C,[t,a]=spec.split(':');switch(t){
 case'mod':return fmt(mod(c.ab[a]));case'sv':return fmt(svv(c,a));case'sk':return fmt(skv(c,+a));case'pb':return fmt(pb(c));
 case'init':return fmt(mod(c.ab.dex)+((c.feats||[]).some(f=>!f.pending&&FD(f.n)?.init)?pb(c):0));case'ac':return c.ac;case'carry':return `${carried(c)} / ${carryCap(c)} lb`;case'att':return `${[...c.gear,...c.inv].filter(g=>g.at).length} / ${attuneMax(c)}`;case'pp':return 10+skv(c,9);case'pi':return 10+skv(c,5);case'pv':return 10+skv(c,7);
 case'dc':return dcv(c);case'sat':return fmt(pb(c)+mod(c.ab[c.sa]));case'smod':return fmt(mod(c.ab[c.sa]));
 case'atk':{const r=c.atk[+a];if(!r)return'';const m=mod(c.ab[r.a]);return r.k==='Save DC'?'DC '+(8+pb(c)+m):fmt(m+(r.p?pb(c):0))}
 case'name':return c.name||'Unnamed hero';case'line':return line(c);case'hp':return c.hp;case'max':return c.max;case'tmp':return c.tmp;
 case'hdl':return`${c.level-c.hdu} of ${c.level} ${c.hd}`}return''};
const pips=(n,on,attr,cls='')=>Array.from({length:Math.max(0,Math.min(30,+n||0))},(_,j)=>`<button class="pip ${cls}${j<on?' on':''}" ${attr}="${j}" aria-label="${j+1}" aria-pressed="${j<on}"></button>`).join('');
const fld=(l,p,t,extra='')=>`<label class="f"><span>${l}</span>${t==='ta'?`<textarea rows="3" data-k="${p}">${esc(get(p))}</textarea>`:`<input ${t==='n'?'type="number" inputmode="numeric"':''} data-k="${p}" value="${esc(get(p))}" ${extra}>`}</label>`;
const ABO=AB.map(a=>[a,a.toUpperCase()]);
function cell(key,i,c,r){const p=`${key}.${i}.${c.k}`,v=r[c.k];
 if(c.t==='b')return`<input type="checkbox" data-k="${p}" aria-label="${c.l}" ${v?'checked':''}>`;
 if(c.t==='n')return`<input type="number" inputmode="numeric" data-k="${p}" value="${esc(v)}" style="width:66px">`;
 if(c.t==='s')return`<select data-k="${p}">${c.o.map(o=>{const[val,lab]=Array.isArray(o)?o:[o,o];return`<option value="${esc(val)}" ${val==v?'selected':''}>${esc(lab)}</option>`}).join('')}</select>`;
 if(c.t==='f')return`<button class="roll" data-roll="${c.f}:${i}" data-lbl="${esc(r.n)}" data-f="${c.f}:${i}"></button>`;
 if(c.t==='p')return`<div class="pips">${pips(r.m,r.u,`data-pip="${key}.${i}" data-j`)}</div>`;
 if(c.t==='dmg')return`<button class="roll" data-dmg="${i}" title="Roll damage" aria-label="Roll damage for ${esc(r.n)}">🎲</button>`;
 if(c.t==='m'){const w=SR().weapons.find(w=>lc(r.n).includes(lc(w.name)));return w&&(C.mast||[]).includes(w.name)?`<span class="tag" title="${esc(SR().MASTERYDEF[w.m]||'')}">${esc(w.m)}</span>`:''}
 return`<input data-k="${p}" value="${esc(v)}" aria-label="${c.l}">`}
const tbl=(key,cols,order,noAdd)=>{const L=get(key),O=order||L.map((_,i)=>i);return`<div class="scroll"><table class="ed stack"><thead><tr>${cols.map(c=>`<th>${c.l}</th>`).join('')}${noAdd?'':'<th></th>'}</tr></thead><tbody>${O.map(i=>{const r=L[i];return`<tr>${cols.map(c=>`<td class="${c.t==='b'?'c':''}" ${c.w?`style="width:${c.w}"`:''}>${cell(key,i,c,r)}</td>`).join('')}${noAdd?'':`<td><button class="x" data-del="${key}.${i}" aria-label="Remove row">×</button></td>`}</tr>`}).join('')}</tbody></table></div>${noAdd?'':`<button class="add" data-add="${key}">+ Add</button>`}`};
const NE=[{k:'n',l:'Name',w:'32%'},{k:'e',l:'Effect'}];
const srcTag=x=>{const t=x?.src||(x?.brew?'Homebrew':'');return t?`<span class="tag${x.brew?'':' srd'}">${esc(t)}</span>`:''};const tag=x=>x?.brew||(x?.src&&x.src!=='SRD 5.2')?srcTag(x):'';
const seal=n=>esc((String(n||'?').trim()[0]||'?'));

/* ================= Party roster ================= */
function party(){const L=Object.entries(chars).sort((a,b)=>(a[1].name||'').localeCompare(b[1].name||''));
 const card=([id,c])=>{const w=c.max>0?Math.max(0,Math.min(100,c.hp/c.max*100)):0;return`<a class="box pc" href="#c-${esc(id)}"><div class="top"><div class="seal">${seal(c.name)}</div><div><h3>${esc(c.name||'Unnamed hero')}</h3><div class="sub">${esc(line(c))}${c.player||owner[id]?` · played by ${esc(c.player||owner[id])}`:''}</div></div></div>
  <div class="row" style="justify-content:space-between"><span class="lbl">Hit points</span><span><b>${esc(c.hp)}</b> / ${esc(c.max)}${c.tmp>0?` (+${esc(c.tmp)} temp)`:''}</span></div><div class="hpbar"><i class="${w<=33?'lo':''}" style="width:${w}%"></i></div>
  <div class="mini"><div><b>${esc(c.ac)}</b><small>AC</small></div><div><b>${10+skv(c,9)}</b><small>Pass. Perc.</small></div><div><b>${fmt(mod(c.ab.dex))}</b><small>Init.</small></div><div><b>${dcv(c)}</b><small>Spell DC</small></div></div>
  ${c.cond?`<div class="cond">${esc(c.cond)}</div>`:''}</a>`};
 return`<div class="ph"><div><div class="lbl">Dungeon Master’s view</div><h1>The Party</h1></div><div class="row" style="margin-left:auto"><a class="btn" href="#dm">DM screen</a><a class="btn" href="#brew">Library &amp; homebrew</a>${ro?'':'<a class="btn pri" href="#create">+ Create a character</a>'}</div></div>
 ${mode==='local'?`<div class="warnbox">Not connected to a Google Sheet yet, so everything is saved in this browser only. <button class="btn" id="setapi" style="margin-left:6px">Connect a sheet</button></div>`:''}
 ${unassigned(L)}
 ${mode==='sheets'&&isDM()&&!L.length?`<div class="warnbox">The sheet has no characters yet. <button class="btn" id="seed">Add the sample character (Aria)</button>${Object.keys(localChars()).length?` <button class="btn" id="importlocal">Copy characters saved in this browser</button>`:''}</div>`:''}
 ${L.length?`<div class="roster">${L.map(card).join('')}</div>
 <h2 class="sec" style="margin-top:32px">At a glance</h2><div class="box scroll"><table class="glance stack"><thead><tr><th>Character</th><th>Player</th><th>HP</th><th>AC</th><th>Pass. Perc.</th><th>Pass. Insight</th><th>Pass. Invest.</th><th>Save DC</th><th>Conditions</th></tr></thead><tbody>
 ${L.map(([id,c])=>`<tr><td><a href="#c-${esc(id)}">${esc(c.name||'Unnamed')}</a></td><td>${esc(c.player||owner[id])}</td><td class="n">${esc(c.hp)}/${esc(c.max)}</td><td class="n">${esc(c.ac)}</td><td class="n">${10+skv(c,9)}</td><td class="n">${10+skv(c,5)}</td><td class="n">${10+skv(c,7)}</td><td class="n">${dcv(c)}</td><td>${esc(c.cond)||'—'}</td></tr>`).join('')}</tbody></table></div>`
 :`<div class="box empty"><h2 class="cz" style="font-size:24px;margin-bottom:8px">${mode==='loading'?'Opening the ledger…':'No heroes yet'}</h2><p class="note">${mode==='loading'?'Fetching the party’s sheets.':'Create a character for each player, then share this page so they can fill in their own sheet.'}</p></div>`}
 ${mode==='sheets'?`<h2 class="sec" style="margin-top:32px">${isDM()?'Players and keys':'Players'}</h2><div class="box">${isDM()?`<p class="note" style="margin-bottom:8px">Each friend signs in with their own key, which decides whose sheets they can edit. Keys live in the Players tab of the sheet.</p>`:''}<div class="scroll"><table class="glance"><thead><tr><th>Name</th><th>Role</th>${isDM()?'<th>Key</th>':''}</tr></thead><tbody>${PLAYERS.map(p=>`<tr><td>${esc(p.name)}</td><td>${p.role==='dm'?'DM':'Player'}</td>${isDM()?`<td><code>${esc(p.key||'')}</code> <button class="linkb" data-copykey="${esc(p.key||'')}">Copy</button></td>`:''}</tr>`).join('')}</tbody></table></div>${isDM()?`<div class="row" style="margin-top:8px"><input id="newp" placeholder="New player’s name" style="min-height:42px;border:1px solid var(--line);border-radius:6px;background:var(--field);padding:6px 9px"><button class="btn" id="newpb">Add player</button></div>`:''}</div>
 <h2 class="sec" style="margin-top:24px">Deleted characters</h2><div class="box"><button class="btn" id="delist">Show deleted characters</button><div id="dellist"></div></div>`:''}`}
function unassigned(L){if(mode!=='sheets'||!isDM())return'';const dmn=(PLAYERS.find(p=>p.role==='dm')||{}).name,known=new Set(PLAYERS.map(p=>lc(p.name))),need={};L.forEach(([id,c])=>{if(c.player&&owner[id]===dmn&&!known.has(lc(c.player)))(need[c.player]??=[]).push(c.name||'Unnamed')});const ks=Object.keys(need);return ks.length?`<div class="warnbox">${ks.map(p=>`<div class="row" style="justify-content:space-between;margin:4px 0"><span><b>${esc(need[p].join(', '))}</b> list${need[p].length>1?'':'s'} <b>${esc(p)}</b> as the player, but ${esc(p)} isn’t signed up yet, so you own ${need[p].length>1?'these sheets':'this sheet'}.</span><button class="btn" data-addp="${esc(p)}">Add ${esc(p)} and hand it over</button></div>`).join('')}</div>`:''}
function localChars(){try{return JSON.parse(ls.get(LK)||'{}')||{}}catch(e){return{}}}
function signin(){return`<div class="box" style="max-width:520px;margin:6vh auto;padding:28px"><h1 class="cz" style="font-size:32px;margin-bottom:8px">Sign in to the ledger</h1><p class="note" style="margin-bottom:14px">Enter the key your DM gave you. It’s saved in this browser, so you only do this once.</p><label class="f"><span>Your key</span><input id="keyin" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="12 letters and numbers"></label><div class="row" style="margin-top:12px"><button class="btn pri" id="keyb">Sign in</button><span class="note" id="keym"></span></div><p class="note" style="margin-top:18px">DM: your key is in the Players tab of the Google Sheet.</p></div>`}

/* ================= Character builder ================= */
const STDA=[15,14,13,12,10,8],PBC={8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9};
const newW=()=>({step:0,name:'',player:'',species:'',spc:'',cls:'',level:1,sub:'',bg:'',bgMode:'21',bg2:'',bg1:'',method:'array',arr:{str:15,dex:14,con:13,int:12,wis:10,cha:8},buy:{str:8,dex:8,con:8,int:8,wis:8,cha:8},man:{str:10,dex:10,con:10,int:10,wis:10,cha:10},asi:{},clsSk:[],spSk:[],exp:[],can:[],spl:[],q:'',ql:'all',armor:'No armor',shield:false,weap:[],items:'',gold:0});
const wCls=()=>fCls(W.cls),wSp=()=>fSp(W.species),wBg=()=>fBg(W.bg);
const wBase=()=>W.method==='array'?W.arr:W.method==='buy'?W.buy:W.man;
function wBonus(){const b={},bg=wBg();if(!bg)return b;const add=(a,n)=>b[a]=(b[a]||0)+n;
 if(W.bgMode==='111')bg.ab.forEach(a=>add(a,1));else{const two=bg.ab.includes(W.bg2)?W.bg2:bg.ab[0];let one=bg.ab.includes(W.bg1)&&W.bg1!==two?W.bg1:bg.ab.find(a=>a!==two);add(two,2);add(one,1)}return b}
const wAsiLv=()=>(wCls()?.asi||[4,8,12,16,19]).filter(l=>l<=W.level);
function wAsi(){const b={};for(const l of wAsiLv()){const a=W.asi[l]||{k:l===19?'feat':'asi2',a:'str',b:'dex',feat:''};if(a.k==='asi2')b[a.a]=(b[a.a]||0)+2;if(a.k==='asi11'){b[a.a]=(b[a.a]||0)+1;b[a.b]=(b[a.b]||0)+1}}return b}
function wFinal(){const base=wBase(),b1=wBonus(),b2=wAsi(),o={};AB.forEach(a=>o[a]=Math.min(20,(+base[a]||0)+(b1[a]||0)+(b2[a]||0)));return o}
const wK=()=>castFor(wCls(),W.sub);const wCaster=()=>{const k=wK();if(!k||k.caster==='none')return false;const i=spellInfo(k,W.level);return i.maxLv>0||i.cantrips>0};
const wSteps=()=>['Basics','Species','Class','Background','Abilities','Skills',...(wCaster()?['Spells']:[]),'Equipment','Review'];
const wBgSk=()=>(wBg()?.sk||[]).map(skIdx).filter(i=>i>=0).map(i=>SKN[i]);
const wExpN=()=>Object.entries(wCls()?.expertise||{}).reduce((s,[l,n])=>s+(+l<=W.level?+n:0),0);
function wAC(){const S=window.SRD,f=wFinal(),ar=S.armor.find(a=>a.name===W.armor)||S.armor[0],c=wCls();let ac;
 if(ar.type==='none')ac=10+mod(f.dex)+(c?.unarmored?mod(f[c.unarmored]):0);else ac=ar.base+Math.min(mod(f.dex),ar.cap);return ac+(W.shield?2:0)+(wSp()?.acBonus||0)}
const isCore=x=>!x.brew&&(x.src==='SRD 5.2'||/Player’s Handbook \(2024\)/.test(x.src||''));
const spGroups=L=>[['Core species','From the 2024 Player’s Handbook.',L.filter(isCore)],['Expanded species','From Eberron, Tasha’s and other sourcebooks.',L.filter(x=>!isCore(x)&&!x.brew)],['Table homebrew','',L.filter(x=>x.brew)]].filter(g=>g[2].length);
const card=(kind,x,on,body)=>`<button class="pick${on?' on':''}" data-pick="${kind}" data-v="${esc(x.name)}" data-info="${kind==='species'?'sp':kind}:${esc(x.name)}" aria-pressed="${on}"><span class="pn">${esc(x.name)} ${ib}</span>${body}<span>${srcTag(x)}</span></button>`;
const WSTEP={
Basics:()=>`<h2 class="wt">Who is this hero?</h2><p class="note" style="margin-bottom:14px">Choices draw on the 2024 core rules (the free SRD plus Player’s Handbook options, summarized) and anything your table adds in the Homebrew workshop. Everything can be changed later on the sheet.</p>
 <div class="fields" style="max-width:640px"><label class="f"><span>Character name</span><input data-w="name" value="${esc(W.name)}" placeholder="e.g. Brannoc Ashwood"></label><label class="f"><span>Player</span><input data-w="player" value="${esc(W.player)}"></label>${mode==='sheets'&&isDM()?`<label class="f"><span>Sheet belongs to</span><select data-w="owner">${PLAYERS.map(p=>`<option ${(W.owner||ME.name)===p.name?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>`:''}</div>`,
Species:()=>{const s=wSp(),pc=x=>card('species',x,lc(x.name)===lc(W.species),`<span class="pd">${esc(x.size)} · Speed ${esc(x.speed)} ft.${x.dv?` · Darkvision ${esc(x.dv)} ft.`:''}</span>`);return`<h2 class="wt">Choose a species</h2>${spGroups(comp().species).map(([t,n,a])=>`<h3 class="sub2">${t}</h3>${n?`<p class="note" style="margin:-2px 0 8px">${n}</p>`:''}<div class="picks">${a.map(pc).join('')}</div>`).join('')}
 ${s?`<div class="box" style="margin-top:16px"><h3 class="sub2" style="margin-top:0">${esc(s.name)} traits</h3>${s.choice?`<label class="f" style="max-width:360px;margin-bottom:10px"><span>${esc(s.choice.l)}</span><select data-w="spc"><option value="">Choose…</option>${s.choice.o.map(o=>`<option ${o===W.spc?'selected':''}>${esc(o)}</option>`).join('')}</select></label>`:''}${featList(parseFeats(s.traits))}</div>`:''}`},
Class:()=>{const c=wCls();return`<h2 class="wt">Choose a class and starting level</h2>
 <div class="row" style="margin-bottom:14px"><label class="f" style="width:160px"><span>Starting level</span><select data-w="level" data-num="1">${Array.from({length:20},(_,i)=>`<option ${W.level===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label><p class="note" style="max-width:520px">Raising the level here adds features, hit points, subclass and spell choices in the next steps.</p></div>
 <div class="picks">${comp().classes.map(x=>card('cls',x,lc(x.name)===lc(W.cls),`<span class="pd">Hit die d${esc(x.hd)} · ${esc(x.prim)}${x.caster!=='none'?' · Spellcaster':''}</span>`)).join('')}</div>
 ${c?`<div class="box" style="margin-top:16px"><div class="row" style="justify-content:space-between"><h3 class="sub2" style="margin:0">${esc(c.name)} at level ${W.level}</h3><span class="note">HP about <b>${hpFor(c,wSp(),W.level,mod(wFinal().con))}</b> · Saves ${c.saves.map(a=>a.toUpperCase()).join(', ')} · ${esc(c.armor)}</span></div>
  ${W.level>=c.subLv?`<label class="f" style="max-width:360px;margin:12px 0"><span>Subclass (level ${c.subLv})</span><select data-w="sub"><option value="">Decide later</option>${c.subs.map(s=>`<option value="${esc(s.name)}" ${lc(s.name)===lc(W.sub)?'selected':''}>${esc(s.name)} (${esc(s.src||'Homebrew')})</option>`).join('')}</select></label>`:`<p class="note" style="margin:8px 0">Subclass is chosen at level ${c.subLv}.</p>`}
  ${featList(wFeatPreview(c))}</div>`:''}`},
Background:()=>{const b=wBg();return`<h2 class="wt">Choose a background</h2><div class="picks">${comp().backgrounds.map(x=>card('bg',x,lc(x.name)===lc(W.bg),`<span class="pd">${x.ab.map(a=>a.toUpperCase()).join(', ')} · ${esc(x.sk.join(', '))} · ${esc(x.feat)}</span>`)).join('')}</div>
 ${b?`<div class="box" style="margin-top:16px"><h3 class="sub2" style="margin-top:0">${esc(b.name)}</h3><p>Skills: <b>${esc(b.sk.join(', '))}</b> · Tool: <b>${esc(b.tool)}</b> · Origin feat: <b>${esc(b.feat)}</b></p>
  <div class="row" style="margin-top:10px"><span class="lbl">Ability bonuses</span><label class="row" style="gap:6px"><input type="radio" name="bgm" data-w="bgMode" value="21" ${W.bgMode!=='111'?'checked':''}> +2 and +1</label><label class="row" style="gap:6px"><input type="radio" name="bgm" data-w="bgMode" value="111" ${W.bgMode==='111'?'checked':''}> +1 to all three</label></div>
  ${W.bgMode!=='111'?`<div class="row" style="margin-top:10px"><label class="f"><span>+2 to</span><select data-w="bg2">${b.ab.map(a=>`<option value="${a}" ${(W.bg2||b.ab[0])===a?'selected':''}>${ABN[a]}</option>`).join('')}</select></label><label class="f"><span>+1 to</span><select data-w="bg1">${b.ab.map(a=>`<option value="${a}" ${(W.bg1||b.ab[1])===a?'selected':''}>${ABN[a]}</option>`).join('')}</select></label></div>`:''}</div>`:''}`},
Abilities:()=>{const base=wBase(),b1=wBonus(),b2=wAsi(),f=wFinal(),spent=AB.reduce((s,a)=>s+PBC[W.buy[a]],0),used=AB.map(a=>W.arr[a]);
 const ctl=a=>W.method==='array'?`<select data-w="arr.${a}" data-num="1" aria-label="${ABN[a]}">${STDA.map(v=>`<option ${W.arr[a]===v?'selected':''}>${v}</option>`).join('')}</select>${used.filter(v=>v===W.arr[a]).length>1?'<div class="warn">used twice</div>':''}`
  :W.method==='buy'?`<div class="row" style="gap:6px;justify-content:center"><button class="x" data-pb="${a}" data-d="-1" aria-label="Lower">−</button><b style="min-width:24px">${W.buy[a]}</b><button class="x" data-pb="${a}" data-d="1" aria-label="Raise">+</button></div>`
  :`<input type="number" inputmode="numeric" data-w="man.${a}" data-num="1" value="${W.man[a]}" min="1" max="20" style="width:70px;text-align:center" aria-label="${ABN[a]}">`;
 return`<h2 class="wt">Set ability scores</h2><div class="tabs" style="margin:0 0 12px">${[['array','Standard array'],['buy','Point buy'],['manual','Manual / rolled']].map(([k,l])=>`<button class="${W.method===k?'on':''}" data-wset="method" data-v="${k}">${l}</button>`).join('')}</div>
 ${W.method==='buy'?`<p class="note">Points spent: <b style="color:${spent>27?'var(--red)':'inherit'}">${spent} / 27</b>. Scores run 8 to 15 before bonuses.</p>`:W.method==='manual'?`<p class="row note">Type scores, or <button class="btn" id="roll4">Roll 4d6, drop lowest</button></p>`:`<p class="note">Assign 15, 14, 13, 12, 10 and 8, one to each ability.</p>`}
 <div class="abgrid">${AB.map(a=>`<div class="box abx" style="padding-bottom:12px"><div class="lbl">${ABN[a]}</div>${ctl(a)}<div class="note">${b1[a]?`+${b1[a]} background `:''}${b2[a]?`+${b2[a]} improvement`:''}&nbsp;</div><div class="big" style="cursor:default">${f[a]}</div><div class="note">modifier ${fmt(mod(f[a]))}</div></div>`).join('')}</div>
 ${wAsiLv().length?`<h3 class="sub2">Ability Score Improvements and feats (levels ${wAsiLv().join(', ')})</h3>${wAsiLv().map(l=>{const x=W.asi[l]||{k:l===19?'feat':'asi2',a:'str',b:'dex',feat:''};return`<div class="row box" style="margin-bottom:8px;padding:10px"><b style="min-width:70px">Level ${l}</b><select data-w="asi.${l}.k">${[['asi2','+2 to one score'],['asi11','+1 to two scores'],['feat','Take a feat']].map(([v,t])=>`<option value="${v}" ${x.k===v?'selected':''}>${t}</option>`).join('')}</select>
  ${x.k==='feat'?`<input list="featlist" data-w="asi.${l}.feat" value="${esc(x.feat)}" placeholder="Feat name" style="min-height:42px;border:1px solid var(--line);border-radius:6px;background:var(--field);padding:6px 9px">`:`<select data-w="asi.${l}.a">${AB.map(a=>`<option value="${a}" ${x.a===a?'selected':''}>${ABN[a]}</option>`).join('')}</select>${x.k==='asi11'?`<select data-w="asi.${l}.b">${AB.map(a=>`<option value="${a}" ${x.b===a?'selected':''}>${ABN[a]}</option>`).join('')}</select>`:''}`}</div>`}).join('')}<datalist id="featlist">${window.SRD.feats.map(f=>`<option value="${esc(f)}">`).join('')}</datalist>`:''}`},
Skills:()=>{const c=wCls(),s=wSp(),bgs=wBgSk(),from=c?.skills.from==='any'?SKN:(c?.skills.from||[]).map(skIdx).filter(i=>i>=0).map(i=>SKN[i]),n=c?.skills.n||0;
 const sfrom=s?.skills?(s.skills.from==='any'?SKN:s.skills.from.map(skIdx).filter(i=>i>=0).map(i=>SKN[i])):[],sn=s?.skills?.n||0,prof=new Set([...bgs,...W.clsSk,...W.spSk]),en=wExpN();
 const box=(set,k,lim,opts)=>opts.map(o=>{const on=W[k].includes(o),lock=bgs.includes(o)&&k!=='exp';return`<label class="chip${on||lock?' on':''}"><input type="checkbox" data-wset="${k}" data-v="${esc(o)}" ${on||lock?'checked':''} ${lock||(!on&&W[k].length>=lim)?'disabled':''}> ${esc(o)}${lock?' <small>(background)</small>':''}</label>`}).join('');
 return`<h2 class="wt">Choose skill proficiencies</h2><p class="note">Background gives <b>${esc(bgs.join(', ')||'none yet')}</b>. Animal Handling, Nature and Survival are tracked together as Wilderness on this sheet.</p>
 ${c?`<h3 class="sub2">${esc(c.name)}: choose ${n} (${W.clsSk.length}/${n})</h3><div class="chips">${box(null,'clsSk',n,[...new Set(from)])}</div>`:'<p class="note">Pick a class first.</p>'}
 ${sn?`<h3 class="sub2">${esc(s.name)}: choose ${sn} (${W.spSk.length}/${sn})</h3><div class="chips">${box(null,'spSk',sn,[...new Set(sfrom)])}</div>`:''}
 ${en?`<h3 class="sub2">Expertise: choose ${en} (${W.exp.length}/${en})</h3><div class="chips">${box(null,'exp',en,[...prof])}</div>`:''}`},
Spells:()=>{const c=wK(),i=spellInfo(c,W.level),q=lc(W.q),all=comp().spells.filter(s=>onList(s,c)&&s.l<=i.maxLv&&(s.l>0||i.cantrips>0)),
 vis=all.filter(s=>(!q||lc(s.name).includes(q)||lc(s.e).includes(q))&&(W.ql==='all'||String(s.l)===W.ql)),lv=[...new Set(all.map(s=>s.l))];
 return`<h2 class="wt">Choose spells</h2><div class="row" style="gap:22px;margin-bottom:10px">${i.cantrips?`<div><div class="lbl">Cantrips</div><b class="big2">${W.can.length} / ${i.cantrips}</b></div>`:''}<div><div class="lbl">${c.caster==='pact'?'Spells known':'Prepared spells'}</div><b class="big2">${W.spl.length} / ${i.prepared}</b></div><div><div class="lbl">Highest level</div><b class="big2">${SLOTN[i.maxLv-1]||'—'}</b></div></div>
 <div class="row" style="margin-bottom:10px"><input data-w="q" data-live="1" value="${esc(W.q)}" placeholder="Search spells" aria-label="Search spells" style="min-height:44px;border:1px solid var(--line);border-radius:6px;background:var(--field);padding:6px 10px;flex:1;max-width:340px"><div class="chips">${['all',...lv.map(String)].map(l=>`<button class="chip${W.ql===l?' on':''}" data-wset="ql" data-v="${l}">${l==='all'?'All':l==='0'?'Cantrips':SLOTN[l-1]}</button>`).join('')}</div></div>
 <div id="splist">${spellPick(vis,i)}</div>`},
Equipment:()=>{const S=window.SRD,c=wCls(),ap=t=>t==='none'||(c?.armor||'').toLowerCase().includes(t.toLowerCase()),wp=w=>(c?.wp||[]).includes(w.cat)||(/finesse/i.test(c?.weapons||'')&&/Finesse/.test(w.props))||(/light/i.test(c?.weapons||'')&&w.cat==='martial'&&/Light/.test(w.props));
 const pk=c&&SR().PACKS[c.name];return`<h2 class="wt">Equipment</h2>${pk?`<div class="box" style="margin-bottom:12px;padding:12px"><div class="row" style="justify-content:space-between"><span><b>Starting equipment</b> <span class="note">· ${esc(c.name)}: ${esc([pk.armor!=='No armor'?pk.armor:'',pk.shield?'Shield':'',...pk.weap,...pk.items].filter(Boolean).join(', '))}${pk.gold?`, ${pk.gold} GP`:''}</span></span><span class="row"><button class="btn" data-pack="A">Use this kit</button>${pk.alt?`<button class="btn" data-pack="B">Take ${pk.alt} GP instead</button>`:''}</span></div><p class="note" style="margin-top:4px">Your background’s own kit (or 50 GP) goes in Other gear.</p></div>`:''}<div class="row" style="align-items:end;margin-bottom:12px"><label class="f" style="min-width:240px"><span>Armor</span><select data-w="armor">${S.armor.map(a=>`<option ${W.armor===a.name?'selected':''} value="${esc(a.name)}">${esc(a.name)}${a.type!=='none'?` (${a.type}, AC ${a.base}${a.cap===99?' + Dex':a.cap?' + Dex max 2':''})`:''}${ap(a.type)?'':' · not proficient'}</option>`).join('')}</select></label>
 <label class="row" style="gap:6px;min-height:44px"><input type="checkbox" data-w="shield" ${W.shield?'checked':''}> Shield (+2 AC)</label><div class="box stx" style="padding:8px 16px"><div class="lbl">Armor class</div><b>${wAC()}</b></div></div>
 <h3 class="sub2">Weapons (attacks are added to the sheet)</h3>${['simple','martial'].map(cat=>`<div class="lbl" style="margin:8px 0 4px">${cat==='simple'?'Simple':'Martial'}</div><div class="chips">${S.weapons.filter(w=>w.cat===cat).map(w=>`<label class="chip${W.weap.includes(w.name)?' on':''}" title="${esc(w.d+' '+w.t+(w.props?' · '+w.props:''))}"><input type="checkbox" data-wset="weap" data-v="${esc(w.name)}" ${W.weap.includes(w.name)?'checked':''}> ${esc(w.name)} <small>${esc(w.d)}${wp(w)?'':' · not proficient'}</small></label>`).join('')}</div>`).join('')}
 <div class="g2" style="margin-top:14px"><label class="f"><span>Other gear (one item per line)</span><textarea rows="5" data-w="items" placeholder="Explorer’s Pack&#10;Rope (50 ft.)&#10;Holy symbol">${esc(W.items)}</textarea></label><label class="f" style="align-self:start"><span>Starting gold (GP)</span><input type="number" inputmode="numeric" data-w="gold" data-num="1" value="${esc(W.gold)}"></label></div>`},
Review:()=>{const c=wCls(),s=wSp(),b=wBg(),f=wFinal(),i=spellInfo(wK(),W.level),miss=[];if(!W.name.trim())miss.push('a name');if(!s)miss.push('a species');if(!c)miss.push('a class');if(!b)miss.push('a background');if(c&&W.clsSk.length<c.skills.n)miss.push(`${c.skills.n-W.clsSk.length} more class skill(s)`);if(s?.choice&&!W.spc)miss.push(s.choice.l.toLowerCase());
 return`<h2 class="wt">Review</h2>${miss.length?`<p class="warnbox">Still to choose: ${esc(miss.join(', '))}. You can create now and fill these in on the sheet.</p>`:''}
 <div class="g2"><div class="box"><h3 class="sub2" style="margin-top:0">${esc(W.name||'Unnamed hero')}</h3><p>${esc([`Level ${W.level}`,s?.name,c?.name].filter(Boolean).join(' '))}${W.sub?` · ${esc(W.sub)}`:''}<br>${b?`${esc(b.name)} background`:''}${W.player?` · played by ${esc(W.player)}`:''}</p>
  <div class="mini" style="margin-top:10px"><div><b>${hpFor(c,s,W.level,mod(f.con))}</b><small>HP</small></div><div><b>${wAC()}</b><small>AC</small></div><div><b>${s?.speed||30}</b><small>Speed</small></div><div><b>${fmt(pbL(W.level))}</b><small>Prof.</small></div></div></div>
 <div class="box"><div class="abgrid" style="grid-template-columns:repeat(3,1fr)">${AB.map(a=>`<div style="text-align:center"><div class="lbl">${a.toUpperCase()}</div><b class="cz" style="font-size:24px">${f[a]}</b> <span class="note">${fmt(mod(f[a]))}</span></div>`).join('')}</div></div>
 <div class="box"><div class="lbl">Skills</div><p>${esc([...new Set([...wBgSk(),...W.clsSk,...W.spSk])].join(', ')||'None')}</p>${W.exp.length?`<div class="lbl">Expertise</div><p>${esc(W.exp.join(', '))}</p>`:''}</div>
 ${wCaster()?`<div class="box"><div class="lbl">Spells</div><p>${esc([...W.can,...W.spl].join(', ')||'None chosen')}</p><p class="note">Slots: ${i.slots.map((n,k)=>n?`${SLOTN[k]} ×${n}`:'').filter(Boolean).join(', ')||'none'}</p></div>`:''}
 <div class="box"><div class="lbl">Equipment</div><p>${esc([W.armor!=='No armor'?W.armor:'',W.shield?'Shield':'',...W.weap,...W.items.split('\n').map(x=>x.trim()).filter(Boolean)].filter(Boolean).join(', ')||'None')}${W.gold?` · ${esc(W.gold)} GP`:''}</p></div></div>`}};
function wFeatPreview(c){const f=parseFeats(c.feats).filter(x=>x.lv<=W.level);(c.asi||[]).filter(l=>l<=W.level).forEach(l=>f.push({lv:l,n:l===19?'Epic Boon':'Ability Score Improvement',e:'Set in the Abilities step.'}));const s=c.subs.find(x=>lc(x.name)===lc(W.sub));if(s)parseFeats(s.feats).filter(x=>x.lv<=W.level).forEach(x=>f.push({...x,n:x.n+' ('+s.name+')'}));return f.sort((a,b)=>a.lv-b.lv)}
const featList=fs=>fs.length?`<ul class="feats">${fs.map(f=>`<li><span class="lvb">${f.lv}</span><div><b>${esc(f.n)}</b>${f.src?` <small class="note">${esc(f.src)}</small>`:''}${f.e?`<div class="note">${esc(f.e)}</div>`:''}</div></li>`).join('')}</ul>`:'<p class="note">No features listed.</p>';
function spellPick(vis,i){const g={};vis.forEach(s=>(g[s.l]??=[]).push(s));return Object.keys(g).length?Object.entries(g).map(([l,arr])=>`<h3 class="sub2">${l==='0'?'Cantrips':SLOTN[l-1]+' level'}</h3><div class="spl">${arr.map(s=>{const k=+l?'spl':'can',on=W[k].includes(s.name),full=W[k].length>=(+l?i.prepared:i.cantrips);return`<label class="sp${on?' on':''}" data-info="spell:${esc(s.name)}"><input type="checkbox" data-wset="${k}" data-v="${esc(s.name)}" ${on?'checked':''} ${!on&&full?'disabled':''}><span><b>${esc(s.name)}</b> ${tag(s)}<small class="note"> · ${esc(s.a)} · ${esc(s.r)} · ${esc(s.c)}</small><br><span class="note">${esc(s.e)}</span></span></label>`}).join('')}</div>`).join(''):'<p class="note">No spells match.</p>'}
function create(){const S=window.SRD,c=wCls(),s=wSp(),b=wBg(),f=wFinal(),n=blank(),k=wK(),i=spellInfo(k,W.level);
 Object.assign(n,{name:W.name.trim()||'Unnamed hero',player:W.player.trim(),cls:c?.name||'',sub:W.sub,species:s?.name||'',spc:W.spc,bg:b?.name||'',level:W.level,ab:f});
 if(c){c.saves.forEach(a=>n.sv[a]=true);n.hd='d'+c.hd;n.sa=k.sa||c.sa||'int'}
 [...wBgSk(),...W.clsSk,...W.spSk].forEach(k=>{const x=skIdx(k);if(x>=0)n.sk[x].p=true});W.exp.forEach(k=>{const x=skIdx(k);if(x>=0)n.sk[x].e=true});
 n.ac=wAC();n.speed=`${s?.speed||30} ft.`;n.max=n.hp=hpFor(c,s,W.level,mod(f.con));
 const ar=S.armor.find(a=>a.name===W.armor);if(ar&&ar.type!=='none')n.gear.push({eq:true,n:ar.name,s:`AC ${ar.base}${ar.cap===99?' + Dex':ar.cap?' + Dex (max 2)':''}`,d:'',no:[ar.type+' armor',ar.note].filter(Boolean).join(' · '),w:ar.w});if(W.shield)n.gear.push({eq:true,n:'Shield',s:'+2 AC',d:'',no:'',w:6});
 const wpOk=w=>(c?.wp||[]).includes(w.cat)||(/finesse/i.test(c?.weapons||'')&&/Finesse/.test(w.props))||(/light/i.test(c?.weapons||'')&&w.cat==='martial'&&/Light/.test(w.props));
 W.weap.forEach(nm=>{const w=S.weapons.find(x=>x.name===nm);if(!w)return;const a=w.rng?'dex':/Finesse/.test(w.props)&&f.dex>f.str?'dex':'str',m=mod(f[a]),p=wpOk(w);
  n.atk.push({n:w.name,a,k:'Attack',p,d:`${w.d}${m?(m>0?' + ':' − ')+Math.abs(m):''} ${w.t}`,r:w.props||'Melee'});n.gear.push({eq:true,n:w.name,s:fmt(m+(p?pbL(W.level):0)),d:`${w.d}${m?(m>0?' + ':' − ')+Math.abs(m):''}`,t:w.t,no:w.props,w:w.w})});
 W.items.split('\n').map(x=>x.trim()).filter(Boolean).forEach(x=>n.inv.push({c:true,n:x,q:1,d:''}));n.coins.gp=+W.gold||0;
 if(c)for(const r of c.res){const m=resMax(r,n,W.level);if(m>0)n.use.push({n:r.n,t:r.t,m,u:0,r:r.r,e:r.e})}
 if(k&&k.caster!=='none')n.slots.forEach((x,j)=>x.m=i.slots[j]);
 [...W.can,...W.spl].forEach(nm=>{const x=fSpell(nm);if(x)n.spells.push({n:x.name,l:x.l,a:x.a,r:x.r,c:x.c,e:x.e})});addSubSpells(n);
 n.feats=[];if(b?.feat)n.feats.push(newFeat(b.feat,`Origin feat · ${b.name}`));wAsiLv().forEach(l=>{if(W.asi[l]?.k==='feat'&&W.asi[l].feat)n.feats.push(newFeat(W.asi[l].feat,`Level ${l}`))});
 n.prof={armor:c?.armor||'',weapons:c?.weapons||'',tools:[c?.tools,b?.tool].filter(Boolean).join('; '),langs:'Common, plus two languages of your choice',other:'',tn:''};if(c){n.feat.cls=featuresFor(n).filter(x=>x.src===c.name||x.src===W.sub).map(x=>`• ${x.n}: ${x.e}`).join('\n')}if(s)n.feat.sp=[s.choice&&W.spc?`${s.choice.l}: ${W.spc}`:'',...parseFeats(s.traits).filter(x=>x.lv<=W.level).map(x=>`• ${x.n}: ${x.e}`)].filter(Boolean).join('\n');if(b)n.feat.bg=`• ${b.sk.join(' and ')}\n• ${b.tool}\n• Origin feat: ${b.feat}`;
 if(s?.dv)n.defs=`Darkvision ${s.dv} ft.`;n.acAuto=true;n.feats.forEach(fr=>featAuto(n,fr));n.ac=acCalc(n);
 const id=uid('c');if(W.owner&&isDM())newOwner[id]=W.owner;owner[id]=W.owner&&isDM()?W.owner:ME.name;chars[id]=n;touch(id,'Created');W=null;location.hash='c-'+id;toast(`${esc(n.name)} joins the party`)}
function wizard(){if(!W)W=newW();const st=wSteps();W.step=Math.min(W.step,st.length-1);const cur=st[W.step];
 return`<div class="ph"><div><div class="lbl">Character builder</div><h1>${esc(W.name||'A new hero')}</h1></div><a class="btn" href="#party" style="margin-left:auto">Cancel</a></div>
 <nav class="steps" aria-label="Builder steps">${st.map((s,i)=>`<button class="${i===W.step?'on':i<W.step?'done':''}" data-step="${i}"><span>${i+1}</span>${s}</button>`).join('')}</nav>
 <section class="box wbody">${WSTEP[cur]()}</section>
 <div class="wnav"><button class="btn" data-step="${W.step-1}" ${W.step?'':'disabled'}>← Back</button>${cur==='Review'?`<button class="btn pri" id="mk">Create character</button>`:`<button class="btn pri" data-step="${W.step+1}">Next: ${st[W.step+1]} →</button>`}</div>`}

/* ================= Level up ================= */
function luOpen(target){if(!C)return;LU={target:Math.min(20,target||C.level+1),hp:'avg',roll:0,sub:'',asi:{k:'asi2',a:'str',b:'dex',feat:''},can:[],spl:[],exp:[],q:''};luRender()}
function luRender(){const m=$('#modal');if(!LU){m.hidden=true;m.innerHTML='';return}const c=C,to=c.level+1,cl=fCls(c.cls),sp=fSp(c.species),con=mod(c.ab.con),d=cl?.hd||+String(c.hd).replace(/\D/g,'')||8,avg=Math.floor(d/2)+1;
 const gain=Math.max(1,(LU.hp==='roll'?LU.roll:avg)+con+(sp?.hpL||0));
 const nf=cl?parseFeats(cl.feats).filter(f=>f.lv===to):[],sb=cl?.subs.find(s=>lc(s.name)===lc(c.sub)||lc(s.name)===lc(LU.sub)),sf=sb?parseFeats(sb.feats).filter(f=>f.lv===to):[],spf=sp?parseFeats(sp.traits).filter(f=>f.lv===to&&to>1):[];
 const isAsi=cl?.asi.includes(to),needSub=cl&&to>=cl.subLv&&!c.sub,expN=+(cl?.expertise?.[to]||0);
 const K=castFor(cl,c.sub||LU.sub),o=spellInfo(K,c.level),n=spellInfo(K,to),haveC=c.spells.filter(s=>!s.ap&&s.l!==''&&+s.l===0).length,haveS=c.spells.filter(s=>!s.ap&&+s.l>0).length,addC=Math.max(0,n.cantrips-haveC),addS=Math.max(0,n.prepared-haveS);
 const known=new Set(c.spells.map(s=>lc(s.n))),q=lc(LU.q),pool=K?comp().spells.filter(s=>onList(s,K)&&s.l<=n.maxLv&&!known.has(lc(s.name))&&(!q||lc(s.name).includes(q))):[];
 const resCh=cl?cl.res.map(r=>({n:r.n,a:resMax(r,c,c.level),b:resMax(r,c,to)})).filter(x=>x.a!==x.b):[];
 const slotCh=n.slots.map((v,i)=>v!==o.slots[i]?`${SLOTN[i]}: ${o.slots[i]} → ${v}`:'').filter(Boolean);
 m.hidden=false;m.innerHTML=`<div class="mbox" role="dialog" aria-modal="true" aria-labelledby="lut"><div class="row" style="justify-content:space-between"><div><div class="lbl">Level up${LU.target>to?` · ${LU.target-to+1} levels to go`:''}</div><h2 id="lut" class="cz" style="font-size:30px">${esc(c.name)} reaches level ${to}</h2><div class="note">${esc(cl?cl.name:c.cls||'Unknown class')}${cl?'':' · not found in the rules, so only hit points are handled'}</div></div><button class="x" id="luX" aria-label="Close">×</button></div>
 <h3 class="sub2">Hit points</h3><div class="row"><label class="chip${LU.hp!=='roll'?' on':''}"><input type="radio" name="luhp" data-lu="hp" value="avg" ${LU.hp!=='roll'?'checked':''}> Take average (${avg})</label><label class="chip${LU.hp==='roll'?' on':''}"><input type="radio" name="luhp" data-lu="hp" value="roll" ${LU.hp==='roll'?'checked':''}> Roll d${d}${LU.roll?`: <b>${LU.roll}</b>`:''}</label>${LU.hp==='roll'?`<button class="btn" id="luRoll">${LU.roll?'Reroll':'Roll'}</button>`:''}<span>→ <b>+${gain} HP</b> <span class="note">(${fmt(con)} Con${sp?.hpL?`, +${sp.hpL} ${esc(sp.name)}`:''})</span></span></div>
 ${needSub?`<h3 class="sub2">Choose your subclass</h3><select data-lu="sub" style="min-height:44px;min-width:260px"><option value="">Choose…</option>${cl.subs.map(s=>`<option value="${esc(s.name)}" ${lc(s.name)===lc(LU.sub)?'selected':''}>${esc(s.name)} (${esc(s.src||'Homebrew')})</option>`).join('')}</select><p class="note">Need one that isn’t listed? Add it in the Homebrew workshop, or type it on the sheet.</p>`:''}
 ${sb?.spells?.[to]?`<h3 class="sub2">Always-prepared spells gained</h3><p>${esc(sb.spells[to].join(', '))}</p>`:''}${nf.length+sf.length+spf.length?`<h3 class="sub2">New features</h3>${featList([...nf.map(f=>({...f,src:cl.name})),...sf.map(f=>({...f,src:sb.name})),...spf.map(f=>({...f,src:sp.name}))])}`:''}
 ${isAsi?`<h3 class="sub2">${to===19?'Epic Boon or Ability Score Improvement':'Ability Score Improvement or feat'}</h3><div class="row"><select data-lu="asi.k">${[['asi2','+2 to one score'],['asi11','+1 to two scores'],['feat','Take a feat']].map(([v,t])=>`<option value="${v}" ${LU.asi.k===v?'selected':''}>${t}</option>`).join('')}</select>
  ${LU.asi.k==='feat'?`<input list="featlist2" data-lu="asi.feat" value="${esc(LU.asi.feat)}" placeholder="Feat name" style="min-height:42px"><datalist id="featlist2">${window.SRD.feats.map(f=>`<option value="${esc(f)}">`).join('')}</datalist>`:`<select data-lu="asi.a">${AB.map(a=>`<option value="${a}" ${LU.asi.a===a?'selected':''}>${ABN[a]} (${c.ab[a]})</option>`).join('')}</select>${LU.asi.k==='asi11'?`<select data-lu="asi.b">${AB.map(a=>`<option value="${a}" ${LU.asi.b===a?'selected':''}>${ABN[a]} (${c.ab[a]})</option>`).join('')}</select>`:''}`}</div>`:''}
 ${expN?`<h3 class="sub2">Expertise: choose ${expN} (${LU.exp.length}/${expN})</h3><div class="chips">${SK.map((s,i)=>c.sk[i].p&&!c.sk[i].e?`<label class="chip${LU.exp.includes(s[0])?' on':''}"><input type="checkbox" data-luset="exp" data-v="${esc(s[0])}" ${LU.exp.includes(s[0])?'checked':''} ${!LU.exp.includes(s[0])&&LU.exp.length>=expN?'disabled':''}> ${s[0]}</label>`:'').join('')}</div>`:''}
 ${resCh.length||slotCh.length?`<h3 class="sub2">Resources</h3><p>${[...resCh.map(r=>`${esc(r.n)}: ${r.a} → ${r.b}`),...slotCh.map(esc)].join(' · ')}</p>`:''}
 ${K&&K.caster!=='none'&&(addC||addS)?`<h3 class="sub2">Spells</h3><p class="note">You can add ${addC?`${addC} cantrip${addC>1?'s':''} (${LU.can.length}/${addC})`:''}${addC&&addS?' and ':''}${addS?`${addS} spell${addS>1?'s':''} up to ${SLOTN[n.maxLv-1]} level (${LU.spl.length}/${addS})`:''}.</p>
  <input data-lu="q" data-live="1" value="${esc(LU.q)}" placeholder="Search spells" aria-label="Search spells" style="min-height:44px;width:100%;max-width:340px;margin:6px 0"><div class="spl" style="max-height:320px;overflow:auto">${pool.filter(s=>s.l?addS:addC).map(s=>{const k=s.l?'spl':'can',on=LU[k].includes(s.name),full=LU[k].length>=(s.l?addS:addC);return`<label class="sp${on?' on':''}" data-info="spell:${esc(s.name)}"><input type="checkbox" data-luset="${k}" data-v="${esc(s.name)}" ${on?'checked':''} ${!on&&full?'disabled':''}><span><b>${esc(s.name)}</b> <small class="note">${s.l?SLOTN[s.l-1]:'Cantrip'} · ${esc(s.a)}</small><br><span class="note">${esc(s.e)}</span></span></label>`}).join('')||'<p class="note">No new spells available.</p>'}</div>`:''}
 <div class="wnav" style="margin-top:18px"><button class="btn" id="luX2">Not now</button><button class="btn pri" id="luGo">Level up to ${to}</button></div></div>`}
function luApply(){const c=C,to=c.level+1,cl=fCls(c.cls),sp=fSp(c.species),d=cl?.hd||+String(c.hd).replace(/\D/g,'')||8,avg=Math.floor(d/2)+1,gain=Math.max(1,(LU.hp==='roll'&&LU.roll?LU.roll:avg)+mod(c.ab.con)+(sp?.hpL||0)),log={to,hp:gain,asi:null,feat:'',exp:[...LU.exp],sp:[],sub:''};
 c.level=to;c.max+=gain;c.hp+=gain;if(LU.sub&&!c.sub){c.sub=LU.sub;log.sub=LU.sub}
 const fh=featHpL(c);if(fh){c.max+=fh;c.hp+=fh;log.hp+=fh;(c.feats||[]).forEach(f=>{if(!f.pending&&f.ap&&FD(f.n)?.hpL)f.ap.hp+=FD(f.n).hpL});log.hp-=fh}
 if(cl?.asi.includes(to)){const a=LU.asi,asi={};const up=(k,n)=>{const v=Math.min(20,c.ab[k]+n)-c.ab[k];c.ab[k]+=v;asi[k]=(asi[k]||0)+v};if(a.k==='asi2')up(a.a,2);else if(a.k==='asi11'){up(a.a,1);up(a.b,1)}else if(a.feat){const fr=featAuto(c,newFeat(a.feat,`Level ${to}`));(c.feats??=[]).push(fr);log.feat=fr.id}log.asi=asi}
 LU.exp.forEach(k=>{const i=skIdx(k);if(i>=0)c.sk[i].e=true});
 [...LU.can,...LU.spl].forEach(nm=>{const x=fSpell(nm);if(x){c.spells.push({n:x.name,l:x.l,a:x.a,r:x.r,c:x.c,e:x.e});log.sp.push(x.name)}});
 (c.lvlog??=[]).push(log);syncClass(c);const more=LU.target>to;toast(`${esc(c.name)} is now level ${to} (+${gain+fh} HP)`);if(c.acAuto)c.ac=acCalc(c);touch(CID,`Reached level ${to}`);undoMark();
 if(more){const t=LU.target;LU=null;luOpen(t)}else{LU=null;luRender()}render()}

/* ================= Character sheet ================= */
const TABS={actions:'Actions',spells:'Spells',inventory:'Inventory',features:'Features & Traits',background:'Background',notes:'Notes',manage:'Manage'};
const PANEL={
actions:()=>`<h3 class="sub2" style="margin-top:0">Attacks</h3>${tbl('atk',[{k:'n',l:'Name'},{k:'a',l:'Ability',t:'s',o:ABO},{k:'k',l:'Type',t:'s',o:['Attack','Save DC']},{k:'p',l:'Prof.',t:'b'},{l:'Hit / DC',t:'f',f:'atk'},{k:'d',l:'Damage'},{l:'Roll',t:'dmg'},{l:'Mastery',t:'m'},{k:'r',l:'Range / notes'}])}${masteryHtml()}
 <h3 class="sub2">Limited uses</h3>${tbl('use',[{k:'n',l:'Ability'},{k:'t',l:'Type',t:'s',o:['Action','Bonus Action','Reaction','Free','Other']},{k:'m',l:'Max',t:'n'},{l:'Used',t:'p'},{k:'r',l:'Recharge',t:'s',o:['Short Rest','Long Rest','Dawn','Other']},{k:'e',l:'Effect'}])}
 <h3 class="sub2">Actions</h3>${tbl('act',NE)}<h3 class="sub2">Bonus actions</h3>${tbl('bon',NE)}<h3 class="sub2">Reactions</h3>${tbl('rea',NE)}`,
spells:()=>{const o=C.spells.map((_,i)=>i).sort((a,b)=>(+C.spells[a].l||0)-(+C.spells[b].l||0));return`<div class="row" style="gap:22px;margin-bottom:12px"><div><div class="lbl">Modifier</div><div class="big2" data-f="smod"></div></div><div><div class="lbl">Spell attack</div><button class="roll big2" style="border:0;background:none;padding:0" data-roll="sat" data-lbl="Spell attack" data-f="sat"></button></div><div><div class="lbl">Save DC</div><div class="big2" data-f="dc"></div></div></div>
 <div class="fields"><label class="f"><span>Ability</span><select data-k="sa">${AB.map(a=>`<option value="${a}" ${C.sa===a?'selected':''}>${ABN[a]}</option>`).join('')}</select></label>${fld('Focus','focus')}<label class="f"><span>Concentrating</span><span class="row" style="min-height:42px"><input type="checkbox" data-k="conc" ${C.conc?'checked':''}> ${C.conc?'Yes':'No'}</span></label></div>
 <h3 class="sub2">Spell slots</h3>${tbl('slots',[{k:'l',l:'Level'},{k:'m',l:'Total',t:'n'},{l:'Expended',t:'p'}],C.slots.map((_,i)=>i).filter(i=>C.slots[i].m>0||i<1),true)}<p class="note">Slots update automatically when you level up.</p>
 <h3 class="sub2">Spells (level 0 = cantrip)</h3><div class="row" style="margin-bottom:6px"><input list="allspells" id="addsp" placeholder="Add a spell from the rules…" style="min-height:42px;border:1px solid var(--line);border-radius:6px;background:var(--field);padding:6px 9px;flex:1;max-width:340px"><button class="btn" id="addspb">Add</button><datalist id="allspells">${comp().spells.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist></div>
 ${tbl('spells',[{k:'n',l:'Spell'},{k:'l',l:'Lvl',t:'n'},{k:'a',l:'Casting'},{k:'r',l:'Range'},{k:'c',l:'Comp.'},{k:'e',l:'Effect',w:'26%'},{k:'det',l:'Details'}],o)}${fld('Spell notes','slotNotes','ta')}`},
inventory:()=>`<div class="lbl" style="margin-bottom:6px">Coins</div><div class="fields" style="grid-template-columns:repeat(5,minmax(0,1fr))">${['cp','sp','ep','gp','pp'].map(k=>fld(k.toUpperCase(),'coins.'+k,'n')).join('')}</div>
 <div class="strip" style="margin:12px 0"><div class="box stx"><div class="lbl">Attuned</div><b data-f="att" style="font-size:22px"></b></div><div class="box stx"><div class="lbl">Carrying</div><b data-f="carry" style="font-size:22px"></b><small class="note">capacity 15 × Strength</small></div><div class="box stx"><div class="lbl">Armor class</div><b data-f="ac" style="font-size:22px"></b><small class="note">${C.acAuto?'from equipped gear':'set by hand'}</small></div></div>
 <div class="row" style="margin-bottom:8px"><select id="qadd" aria-label="Item to add" style="min-height:42px;max-width:340px"><option value="">Add armor, a weapon or a magic item…</option><optgroup label="Magic items">${SR().items.map(x=>`<option value="i:${esc(x.n)}">${esc(x.n)}${x.ra?' (attunement)':''}</option>`).join('')}</optgroup><optgroup label="Armor">${SR().armor.filter(a=>a.type!=='none').map(a=>`<option value="a:${esc(a.name)}">${esc(a.name)}</option>`).join('')}<option value="a:Shield">Shield</option></optgroup><optgroup label="Weapons">${SR().weapons.map(w=>`<option value="w:${esc(w.name)}">${esc(w.name)}</option>`).join('')}</optgroup></select><button class="btn" id="qaddb">Add</button></div>
 <h3 class="sub2">Combat equipment</h3>${tbl('gear',[{k:'eq',l:'Equipped',t:'b'},{k:'n',l:'Item'},{k:'s',l:'Hit / AC'},{k:'d',l:'Damage / effect'},{k:'t',l:'Damage type'},{k:'no',l:'Range / notes'},{k:'ra',l:'Needs attune',t:'b'},{k:'at',l:'Attuned',t:'b'},{k:'w',l:'Lb',t:'n'}])}
 <p class="note">AC is worked out from equipped gear: rows whose Hit / AC reads like “AC 14 + Dex (max 2)” count as armor, and “+2 AC” rows add on (magic ones only while attuned).</p>
 <h3 class="sub2">Other equipment</h3>${tbl('inv',[{k:'c',l:'Carried',t:'b'},{k:'n',l:'Item'},{k:'q',l:'Qty',t:'n'},{k:'d',l:'Description / use',w:'28%'},{k:'cat',l:'Category'},{k:'no',l:'Notes'},{k:'at',l:'Attuned',t:'b'},{k:'w',l:'Lb each',t:'n'}])}`,
features:()=>{const f=featuresFor(C);return`${f.length?`<p class="note" style="margin-bottom:6px">From the rules for ${esc([C.cls,C.sub,C.species,C.bg].filter(Boolean).join(', '))}. These update when you level up or when homebrew changes.</p>${featList(f)}`:`<p class="note">No rules found for this class or species. Type features below, or add the class in the Homebrew workshop.</p>`}
 ${featsHtml()}
 <h3 class="sub2">Your notes and choices</h3><div class="g2">${fld('Class feature notes','feat.cls','ta')}${fld('Species choices','feat.sp','ta')}${fld('Background notes','feat.bg','ta')}${fld('Other feat notes','feat.ft','ta')}</div>`},
background:()=>`<div class="fields" style="margin-bottom:12px">${fld('Background','bg','','list="bglist"')}${fld('Alignment','align')}${fld('Experience','xp')}${fld('Character portrait (link)','portrait')}</div><div class="g2">${fld('Appearance','info.app','ta')}${fld('Personality','info.per','ta')}${fld('Goals','info.goals','ta')}${fld('Motivation','info.mot','ta')}${fld('Important relationships','info.rel','ta')}${fld('Character development','info.dev','ta')}</div><div style="margin-top:12px">${fld('Backstory','info.back','ta')}</div>`,
notes:()=>`${fld('Session notes','notes','ta').replace('rows="3"','rows="10"')}`,
manage:()=>`<p class="note" style="margin-bottom:8px">Copy this character’s data as a backup, or paste data and press Load to replace it.</p><textarea id="io" rows="6" style="width:100%;border:1px solid var(--line);border-radius:6px;background:var(--field);padding:10px;font:13px/1.4 ui-monospace,monospace" aria-label="Character data"></textarea>
 <div class="row" style="margin-top:10px"><button class="btn" id="cp">Copy data</button><button class="btn" id="ld">Load pasted data</button><button class="btn" id="delc" style="color:var(--red)">Delete character</button><span class="note" id="iom"></span></div>
 <h3 class="sub2">Version history</h3>${mode==='sheets'?`<p class="note">The sheet keeps a copy of this character every few minutes and at every level-up, rest, restore and deletion.</p><button class="btn" id="histb">Show saved versions</button><div id="hist"></div>`:'<p class="note">Version history is kept once the ledger is connected to the Google Sheet. Undo and Redo (top of the sheet) work either way.</p>'}
 ${mode==='sheets'&&isDM()?`<h3 class="sub2">Owner</h3><div class="row"><select id="xfer" style="min-height:42px">${PLAYERS.map(p=>`<option ${p.name===owner[CID]?'selected':''}>${esc(p.name)}</option>`).join('')}</select><button class="btn" id="xferb">Give this sheet to them</button></div><p class="note">The owner and the DM are the only people who can edit a sheet.</p>`:''}
 <h3 class="sub2">Armor class</h3><label class="row" style="gap:8px;min-height:44px"><input type="checkbox" data-k="acAuto" ${C.acAuto?'checked':''}> Work out AC from equipped gear</label>${fld('Extra AC bonus (spells, features)','acb','n')}`};
function sheet(){const c=C,dl=(id,a)=>`<datalist id="${id}">${a.map(x=>`<option value="${esc(x.name)}">`).join('')}</datalist>`,cl=fCls(c.cls),sb=cl&&c.level>=cl.subLv&&!c.sub;
 return`<div class="sh"><div class="seal" style="width:64px;height:64px;font-size:26px">${seal(c.name)}</div>
 <div><h1 data-f="name"></h1><div class="sub" data-f="line"></div></div>
 <div class="acts"><a class="btn" href="#party" style="display:grid;place-items:center;text-decoration:none;color:inherit">← Party</a><button class="btn" id="undo" title="Undo (Ctrl+Z)">↶ Undo</button><button class="btn" id="redo" title="Redo (Ctrl+Shift+Z)">↷ Redo</button>${c.level<20?'<button class="btn gold" id="lvup">Level up</button>':''}<button class="btn" data-rest="short">Short rest</button><button class="btn pri" data-rest="long">Long rest</button></div></div>
 <div class="row" style="justify-content:space-between;margin:-6px 0 12px"><span class="note">${owner[CID]?`Owner: <b>${esc(owner[CID])}</b> · `:''}${meta[CID]?.at?`Last change by ${esc(meta[CID].by||'someone')} ${ago(meta[CID].at)}`:''}</span>${rollModeHtml()}</div>
 ${canChar(CID)?'':`<p class="warnbox">This is ${esc(owner[CID]||'another player')}’s sheet. Only they and the DM can change it, so it’s read-only for you.</p>`}
 ${sb?`<p class="warnbox">${esc(c.name)} can choose a ${esc(cl.name)} subclass. Type it under “Edit name, class, level and vitals”, or add your own in the Homebrew workshop.</p>`:''}
 <details class="box" style="margin-bottom:14px"><summary class="lbl" style="cursor:pointer;min-height:28px">Edit name, class, level and vitals</summary><div class="fields" style="margin-top:10px">
 ${fld('Character name','name')}${fld('Player','player')}${fld('Species','species','','list="splist2"')}${fld('Class','cls','','list="clslist"')}${fld('Subclass','sub','','list="sublist"')}${fld('Level','level','n')}${fld('Armor Class','ac','n')}${fld('Speed','speed')}${fld('Max HP','max','n')}${fld('Hit die','hd')}</div>
 <p class="note" style="margin-top:8px">Raising the level here opens the level-up steps.</p>${dl('splist2',comp().species)}${dl('clslist',comp().classes)}${dl('sublist',cl?.subs||[])}${dl('bglist',comp().backgrounds)}</details>
 <div class="toprow"><div><div class="abrow">${AB.map(a=>`<div class="box abx"><div class="lbl"><span class="full">${ABN[a]}</span><span class="short">${a.toUpperCase()}</span></div><button class="big" data-roll="mod:${a}" data-lbl="${ABN[a]} check" data-f="mod:${a}"></button><input type="number" inputmode="numeric" data-k="ab.${a}" value="${esc(c.ab[a])}" aria-label="${ABN[a]} score"></div>`).join('')}</div>${numsHtml()}</div>
 <div class="vitals"><div class="box stx"><b data-f="pb"></b><div class="lbl">Proficiency</div></div>
 <div class="box stx"><b>${esc(c.speed)}</b><div class="lbl">Speed</div></div>
 <div class="box stx"><input type="checkbox" data-k="insp" ${c.insp?'checked':''} aria-label="Heroic Inspiration"><div class="lbl">Heroic inspiration</div></div>
 <div class="box hpx"><div class="lbl">Hit points</div><div class="nums"><div><b data-f="hp"></b><small>Current</small></div><span class="sl">/</span><div><b data-f="max"></b><small>Max</small></div><div class="tmpb"><b data-f="tmp"></b><small>Temp</small></div></div>
  <div class="ctl"><input id="amt" type="number" inputmode="numeric" min="0" placeholder="Amount" aria-label="Amount"><button class="btn heal" data-hp="heal">Heal</button><button class="btn dmg" data-hp="dmg">Damage</button><button class="btn" data-hp="tmp">Set temp</button></div></div></div></div>
 
 <div class="cols"><div>
  <div class="box"><h2 class="sec">Dice</h2><div class="row" style="flex-wrap:nowrap"><input id="freed" placeholder="e.g. 2d6+3" aria-label="Dice to roll" style="min-height:40px;flex:1;width:100px;border:1px solid var(--line);border-radius:6px;background:var(--field);padding:4px 8px"><button class="btn" id="freedb">Roll</button></div><ul class="rlog" id="rlog">${rlogHtml()}</ul></div>
  <div class="box"><h2 class="sec">Saving throws</h2>${AB.map(a=>`<div class="ln"><input type="checkbox" data-k="sv.${a}" ${c.sv[a]?'checked':''} aria-label="${ABN[a]} save proficiency"><span>${ABN[a]}</span><button class="roll" data-roll="sv:${a}" data-lbl="${ABN[a]} save" data-f="sv:${a}"></button></div>`).join('')}</div>
  <div class="box"><h2 class="sec">Senses</h2><div class="sense"><b data-f="pp"></b>Passive Perception</div><div class="sense"><b data-f="pi"></b>Passive Insight</div><div class="sense"><b data-f="pv"></b>Passive Investigation</div></div>
  <div class="box"><h2 class="sec">Proficiencies</h2><div style="display:grid;gap:8px">${fld('Armor','prof.armor')}${fld('Weapons','prof.weapons')}${fld('Tools','prof.tools')}${fld('Tool notes','prof.tn')}${fld('Languages','prof.langs')}${fld('Other','prof.other')}</div></div>
 </div><div><div class="box"><h2 class="sec">Skills</h2><div class="skl" style="border:0"><small>Prof</small><small>Exp</small><small></small><small></small></div>${SK.map((s,i)=>`<div class="skl"><input type="checkbox" data-k="sk.${i}.p" ${c.sk[i].p?'checked':''} aria-label="${s[0]} proficiency"><input type="checkbox" data-k="sk.${i}.e" ${c.sk[i].e?'checked':''} aria-label="${s[0]} expertise"><div>${s[0]} <small>${s[1].toUpperCase()}</small></div><button class="roll" data-roll="sk:${i}" data-lbl="${s[0]}" data-f="sk:${i}"></button></div>`).join('')}</div></div>
 <div class="main"><div class="strip" style="margin-bottom:14px">
  <div class="box stx"><div class="lbl">Initiative</div><button class="roll big2" style="border:0;background:none" data-roll="init" data-lbl="Initiative" data-f="init"></button></div>
  <div class="box stx"><div class="lbl">Armor class</div><b data-f="ac"></b><small class="note">${c.acAuto?'auto':'manual'}</small></div>
  <div class="box" style="padding:10px"><div class="lbl">Death saves</div><div class="row" style="gap:6px;margin-top:4px"><small class="note">Pass</small><div class="pips">${pips(3,c.ds.s,'data-ds="s" data-j','g')}</div></div><div class="row" style="gap:6px;margin-top:4px"><small class="note">Fail</small><div class="pips">${pips(3,c.ds.f,'data-ds="f" data-j')}</div></div></div>
  <div class="box" style="padding:10px"><div class="lbl">Hit dice</div><div class="note" data-f="hdl"></div><div class="pips" style="margin-top:4px">${pips(c.level,c.hdu,'data-hd')}</div></div></div>
  <div class="g2" style="margin-bottom:14px">${fld('Conditions','cond')}${fld('Defenses and senses','defs')}</div>
  <div class="box"><nav class="tabs" role="tablist">${Object.entries(TABS).map(([k,l])=>`<button role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-tab="${k}">${l}</button>`).join('')}</nav>${PANEL[tab]()}</div>
 </div></div>`}

/* ================= Homebrew workshop ================= */
const BKIND={class:'Classes',subclass:'Subclasses',species:'Species',background:'Backgrounds',spell:'Spells',share:'Share packs'};
const bEmpty={class:()=>({name:'',hd:8,prim:'',saves:[],skn:2,skany:false,skfrom:'',armor:'',weapons:'Simple weapons',wp:['simple'],tools:'',caster:'none',sa:'int',cantrips:'',prepared:'',subLv:3,asi:'4, 8, 12, 16, 19',expertise:'',unarmored:'',res:'',feats:'',src:'Homebrew'}),subclass:()=>({name:'',parent:'',feats:'',src:'Homebrew',caster:'none',sa:'int',list:'Wizard',cantrips:'',prepared:''}),species:()=>({name:'',size:'Medium',speed:30,dv:0,hpL:0,skn:0,skany:false,skfrom:'',chl:'',cho:'',traits:'',src:'Homebrew'}),background:()=>({name:'',a1:'str',a2:'dex',a3:'con',sk:'',tool:'',feat:'',src:'Homebrew'}),spell:()=>({name:'',l:1,cls:[],a:'Action',r:'',c:'V, S',e:'',src:'Homebrew'})};
function bEntries(k){const C2=comp();if(k==='class')return C2.classes;if(k==='species')return C2.species;if(k==='background')return C2.backgrounds;if(k==='spell')return C2.spells;if(k==='subclass')return C2.classes.flatMap(c=>c.subs.map(s=>({...s,parent:c.name})));return[]}
const bInput=(l,p,t,o)=>{const v=gp(BE.d,p);if(t==='ta')return`<label class="f"><span>${l}</span><textarea rows="${o||4}" data-b="${p}">${esc(Array.isArray(v)?v.join(', '):v)}</textarea></label>`;if(t==='sel')return`<label class="f"><span>${l}</span><select data-b="${p}">${o.map(x=>{const[a,b]=Array.isArray(x)?x:[x,x];return`<option value="${esc(a)}" ${String(v)===String(a)?'selected':''}>${esc(b)}</option>`}).join('')}</select></label>`;return`<label class="f"><span>${l}</span><input ${t==='n'?'type="number" inputmode="numeric" data-num="1"':''} data-b="${p}" value="${esc(v)}"></label>`};
const bChecks=(p,opts)=>`<div class="chips">${opts.map(([v,l])=>{const on=(gp(BE.d,p)||[]).includes(v);return`<label class="chip${on?' on':''}"><input type="checkbox" data-bset="${p}" data-v="${esc(v)}" ${on?'checked':''}> ${esc(l)}</label>`}).join('')}</div>`;
const BFORM={
class:()=>`<div class="fields">${bInput('Class name','name')}${bInput('Source book','src')}${bInput('Hit die','hd','sel',[6,8,10,12])}${bInput('Primary ability','prim')}${bInput('Subclass at level','subLv','n')}</div>
 <h3 class="sub2">Saving throws</h3>${bChecks('saves',AB.map(a=>[a,ABN[a]]))}
 <h3 class="sub2">Skills</h3><div class="fields">${bInput('Number to choose','skn','n')}<label class="row" style="gap:6px;min-height:44px"><input type="checkbox" data-b="skany" ${BE.d.skany?'checked':''}> Any skill</label></div>${BE.d.skany?'':bInput('Choose from (comma-separated)','skfrom','ta',2)}
 <h3 class="sub2">Proficiencies</h3><div class="fields">${bInput('Armor','armor')}${bInput('Weapons','weapons')}${bInput('Tools','tools')}${bInput('Unarmored Defense adds','unarmored','sel',[['','Nothing'],...AB.map(a=>[a,ABN[a]])])}</div>${bChecks('wp',[['simple','Simple weapons'],['martial','Martial weapons']])}
 <h3 class="sub2">Spellcasting</h3><div class="fields">${bInput('Caster type','caster','sel',[['none','None'],['full','Full (like Wizard)'],['half','Half (like Paladin)'],['third','Third (from level 3)'],['pact','Pact magic (like Warlock)']])}${bInput('Spellcasting ability','sa','sel',AB.map(a=>[a,ABN[a]]))}</div>
 ${BE.d.caster!=='none'?`<div class="g2">${bInput('Cantrips known by level (20 numbers; a short list repeats its last number)','cantrips','ta',2)}${bInput('Prepared / known spells by level (20 numbers)','prepared','ta',2)}</div>`:''}
 <h3 class="sub2">Progression</h3><div class="fields">${bInput('Ability Score Improvement levels','asi')}${bInput('Expertise (level:count, …)','expertise')}</div>
 ${bInput('Resources, one per line: Name | Recharge | Action type | uses (20 numbers, or cha / wis / int / level / level2 / level5 / pb) | effect','res','ta',3)}
 ${bInput('Features, one per line: “level Name: description”','feats','ta',10)}`,
subclass:()=>`<div class="fields">${bInput('Subclass name','name')}${bInput('Parent class','parent','sel',['',...comp().classes.map(c=>c.name)])}${bInput('Source book','src')}${bInput('Grants spellcasting','caster','sel',[['none','No (uses the class’s)'],['third','Third caster (like Eldritch Knight)'],['half','Half caster'],['full','Full caster'],['pact','Pact magic']])}</div>${BE.d.caster&&BE.d.caster!=='none'?`<div class="fields">${bInput('Spellcasting ability','sa','sel',AB.map(a=>[a,ABN[a]]))}${bInput('Uses spell list of','list','sel',comp().classes.map(c=>c.name))}</div><div class="g2">${bInput('Cantrips by level (20 numbers)','cantrips','ta',2)}${bInput('Prepared spells by level (20 numbers)','prepared','ta',2)}</div>`:''}${bInput('Features, one per line: “level Name: description”','feats','ta',10)}`,
species:()=>`<div class="fields">${bInput('Species name','name')}${bInput('Source book','src')}${bInput('Size','size')}${bInput('Speed (ft.)','speed','n')}${bInput('Darkvision (ft.)','dv','n')}${bInput('Extra HP per level','hpL','n')}${bInput('Skill choices','skn','n')}</div>
 ${+BE.d.skn?`<label class="row" style="gap:6px;min-height:44px"><input type="checkbox" data-b="skany" ${BE.d.skany?'checked':''}> Any skill</label>${BE.d.skany?'':bInput('Choose from (comma-separated)','skfrom')}`:''}
 <div class="fields">${bInput('Choice label (e.g. lineage)','chl')}${bInput('Choice options (comma-separated)','cho')}</div>${bInput('Traits, one per line: “level Name: description”','traits','ta',8)}`,
background:()=>`<div class="fields">${bInput('Background name','name')}${bInput('Source book','src')}${['a1','a2','a3'].map((k,i)=>bInput('Ability '+(i+1),k,'sel',AB.map(a=>[a,ABN[a]]))).join('')}${bInput('Skills (comma-separated)','sk')}${bInput('Tool','tool')}${bInput('Origin feat','feat')}</div>`,
spell:()=>`<div class="fields">${bInput('Spell name','name')}${bInput('Source book','src')}${bInput('Level (0 = cantrip)','l','n')}${bInput('Casting time','a','sel',['Action','Bonus Action','Reaction','1 minute','10 minutes','1 hour','Ritual'])}${bInput('Range','r')}${bInput('Components / concentration','c')}</div>${bInput('Effect','e','ta',3)}<h3 class="sub2">Class lists</h3>${bChecks('cls',comp().classes.map(c=>[c.name,c.name]))}`};
function brew(){if(btab==='share'){const mine=Object.values(BREW).filter(Boolean);return`${bHead()}<div class="g2"><div class="box"><h3 class="sub2" style="margin-top:0">Export your table’s homebrew</h3><p class="note">${mine.length} homebrew entr${mine.length===1?'y':'ies'}. Copy this and share it with another group, or keep it as a backup.</p><textarea id="bex" rows="10" style="width:100%;font:13px/1.4 ui-monospace,monospace" readonly>${esc(JSON.stringify(mine,null,1))}</textarea><button class="btn" id="bcp" style="margin-top:8px">Copy pack</button></div>
 <div class="box"><h3 class="sub2" style="margin-top:0">Import a pack</h3><p class="note">Paste a pack exported from this page. Each entry needs a “kind” (class, subclass, species, background or spell) and a “name”. Entries with the same kind and name are replaced.</p><textarea id="bim" rows="10" style="width:100%;font:13px/1.4 ui-monospace,monospace" placeholder='[{"kind":"class","name":"Blood Hunter","hd":10,…}]'></textarea><div class="row" style="margin-top:8px"><button class="btn pri" id="bimb">Import</button><span class="note" id="bimm"></span></div></div></div>`}
 const L=bEntries(btab),bi=x=>`<button class="bi${BE&&BE.kind===btab&&lc(BE.d.name)===lc(x.name)&&(btab!=='subclass'||lc(BE.d.parent)===lc(x.parent))?' on':''}" data-bopen="${esc(x.name)}" data-par="${esc(x.parent||'')}"><span>${esc(x.name)}${x.parent?` <small class="note">${esc(x.parent)}</small>`:''}</span>${srcTag(x)}</button>`;return`${bHead()}<div class="bw"><div class="box blist"><button class="btn pri" data-bnew="${btab}" style="width:100%;margin-bottom:10px">+ New ${btab}</button>${btab==='species'?spGroups(L).map(([t,,a])=>`<div class="lbl" style="margin:10px 4px 4px">${t}</div>${a.map(bi).join('')}`).join(''):L.map(bi).join('')}</div>
 <div class="box">${BE&&BE.kind===btab?`${BE.srd?`<p class="warnbox">This is a built-in rule. Saving creates a homebrew copy that replaces it for your table.</p>`:''}${BFORM[btab]()}<div class="wnav" style="margin-top:16px">${BE.id?`<button class="btn" id="bdel" style="color:var(--red)">Delete</button>`:'<span></span>'}<button class="btn pri" id="bsave">${BE.id?'Save changes':'Save to homebrew'}</button></div>`:`<p class="note">Pick an entry to view or copy it, or start a new ${btab}. Homebrew is shared with everyone using this ledger and shows up in the character builder and level-ups right away.</p>`}</div></div>`}
const bHead=()=>`<div class="ph"><div><div class="lbl">Shared with the whole table</div><h1>Library &amp; homebrew</h1></div><a class="btn" href="#party" style="margin-left:auto">← Party</a></div><nav class="tabs" style="margin:0 0 14px">${Object.entries(BKIND).map(([k,l])=>`<button class="${btab===k?'on':''}" data-btab="${k}">${l}</button>`).join('')}</nav>`;
function bOpen(kind,name,par){const x=bEntries(kind).find(e=>lc(e.name)===lc(name)&&(kind!=='subclass'||lc(e.parent)===lc(par)));if(!x)return;let d;
 if(x.brew&&x.id&&BREW[x.id]){d=clone(BREW[x.id]);delete d.kind;BE={kind,id:x.id,d};return}
 d=kind==='class'?denormClass(x):kind==='species'?denormSpecies(x):kind==='background'?denormBg(x):kind==='spell'?denormSpell(x):{name:x.name,parent:x.parent,feats:String(x.feats).split('|').join('\n'),src:x.src||'',caster:x.caster||'none',sa:x.sa||'int',list:x.list||'Wizard',cantrips:(x.cantrips||[]).join(', '),prepared:(x.prepared||[]).join(', ')};BE={kind,id:null,d,srd:true}}

/* ================= Render ================= */
function upd(){if(!C)return;document.querySelectorAll('[data-f]').forEach(e=>{const v=String(F(e.dataset.f));if(e.textContent!==v)e.textContent=v});const io=$('#io');if(io&&document.activeElement!==io)io.value=JSON.stringify(C,null,1)}
let pend=false;
function render(){const h=location.hash.slice(1);pend=false;C=null;CID=null;const who=$('#who');if(who)who.innerHTML=mode==='sheets'?`${esc(ME.name)}${ME.role==='dm'&&lc(ME.name)!=='dm'?' (DM)':''} <button class="linkb" id="signout">Sign out</button>`:'';if(mode==='signin'){view.innerHTML=signin();return}document.querySelectorAll('.bar0 nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+(h||'party')||(h.startsWith('c-')&&a.hash==='#party')));
 if(h.startsWith('c-')){if(chars[h.slice(2)]){CID=h.slice(2);C=chars[CID];if(C.acAuto)C.ac=acCalc(C);view.innerHTML=sheet();document.title=(C.name||'Hero')+' · Party Ledger'}else if(mode==='loading'){view.innerHTML='<p class="note">Opening the sheet…</p>';return}else{view.innerHTML=party()}}
 else if(h==='create'){if(ro){view.innerHTML=party()}else{view.innerHTML=wizard();document.title='Create a character · Party Ledger'}}
 else if(h==='brew'){view.innerHTML=brew();document.title='Library · Party Ledger'}
 else if(h==='dm'){view.innerHTML=dmScreen();document.title='DM screen · Party Ledger'}
 else{view.innerHTML=party();document.title='The Party Ledger'}
 if(ro||(CID&&!canChar(CID)))view.querySelectorAll('.sh ~ * input:not(#freed),.sh ~ * select,.sh ~ * textarea,.add,.x,[data-rest],[data-hp],.pip,#lvup,#undo,#redo,[data-fapply],[data-frem],#faddb,#qaddb,#delc,#ld').forEach(e=>e.disabled=true);
 if(h==='brew'&&BE&&!canLib(BE.id))view.querySelectorAll('#bsave,#bdel').forEach(e=>e.disabled=true);
 if(CID)undoInit();upd();luRender()}
const busy=()=>{const a=document.activeElement;return a&&(view.contains(a)||$('#modal').contains(a))&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)};
let tt;function toast(h){const t=$('#toast');t.innerHTML=h;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),3400)}

/* ================= Events ================= */
const val=t=>t.type==='checkbox'?t.checked:t.dataset.num||t.type==='number'?(t.value===''?0:+t.value):t.value;
document.addEventListener('input',e=>{const t=e.target,d=t.dataset||{};
 if(d.w&&t.type!=='checkbox'&&t.type!=='radio'){sp(W,d.w,val(t));if(d.live){const pos=t.selectionStart;render();const n=view.querySelector(`[data-w="${d.w}"]`);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}}return}
 if(d.lu&&d.live){LU[d.lu]=t.value;luRender();const n=$('#modal').querySelector(`[data-lu="${d.lu}"]`);if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length)}return}
 if(d.b&&t.type!=='checkbox'){sp(BE.d,d.b,val(t));return}
 if(d.dmq){dmQ=t.value;render();const n=view.querySelector('[data-dmq]');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length)}return}
 const k=d.k;if(!k||!C||t.type==='checkbox')return;if(k==='level')return;set(k,val(t));if(k==='max')C.hp=Math.min(C.hp,C.max);ch()});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset||{};
 if(d.w){if(t.type==='radio'){sp(W,d.w,t.value)}else sp(W,d.w,val(t));if(d.w==='level'&&W.sub&&W.level<(wCls()?.subLv||3))W.sub='';if(d.w==='cls'){W.sub=''}render();return}
 if(d.wset!=null&&t.type==='checkbox'){const a=W[d.wset];const i=a.indexOf(d.v);if(t.checked&&i<0)a.push(d.v);if(!t.checked&&i>=0)a.splice(i,1);render();return}
 if(d.lu){sp(LU,d.lu,t.type==='radio'?t.value:t.value);if(d.lu==='hp'&&t.value==='roll'&&!LU.roll)LU.roll=1+Math.floor(Math.random()*(fCls(C.cls)?.hd||8));luRender();return}
 if(d.luset){const a=LU[d.luset],i=a.indexOf(d.v);if(t.checked&&i<0)a.push(d.v);if(!t.checked&&i>=0)a.splice(i,1);luRender();return}
 if(d.b){sp(BE.d,d.b,val(t));render();return}
 if(d.bset){const a=gp(BE.d,d.bset)||[];sp(BE.d,d.bset,a);const i=a.indexOf(d.v);if(t.checked&&i<0)a.push(d.v);if(!t.checked&&i>=0)a.splice(i,1);render();return}
 if(d.dmk){const p=d.dmk.split('.'),x=DMS.cbt[+p[1]];if(!x)return;if(p[2]==='cond'&&x.k==='pc'&&chars[x.cid]){chars[x.cid].cond=t.value;touch(x.cid)}else x[p[2]]=p[2]==='init'?(t.value===''?'':+t.value):t.value;saveDM();return}
 if(d.fc&&C){const[id,k2]=d.fc.split('.'),f=C.feats.find(x=>x.id===id);if(!f)return;if(k2==='ex1')f.ch.ex=t.value?[t.value]:[];else{f.ch[k2]=t.value;if(k2==='list')f.ch.sp=f.ch.sp.filter(n=>{const x=fSpell(n);return x&&x.cls.includes(t.value)})}ch();render();return}
 if(d.fset&&C){const[id,k2]=d.fset.split('.'),f=C.feats.find(x=>x.id===id),a=f.ch[k2],i=a.indexOf(d.v);if(t.checked&&i<0)a.push(d.v);if(!t.checked&&i>=0)a.splice(i,1);ch();render();return}
 if(d.fsp&&C){const f=C.feats.find(x=>x.id===d.fsp);if(f&&t.value&&!f.ch.sp.includes(t.value))f.ch.sp.push(t.value);ch();render();return}
 if(d.mast&&C){C.mast??=[];const i=C.mast.indexOf(d.mast);if(t.checked&&i<0)C.mast.push(d.mast);if(!t.checked&&i>=0)C.mast.splice(i,1);ch();render();return}
 const k=d.k;if(!k||!C)return;
 if(k==='level'){const v=Math.max(1,Math.min(20,+t.value||1));if(v>C.level){t.value=C.level;luOpen(v)}else if(v<C.level){const from=C.level,est=levelDown(C,v);touch(CID,`Lowered to level ${v}`);ch();render();toast(`Back to level ${v}.${est?' Some levels had no level-up record, so average hit points were removed for those.':' Level-up choices from levels '+(v+1)+'–'+from+' were undone.'}`)}return}
 if(t.type==='checkbox')set(k,t.checked);ch();if(['conc','speed','ac','name','cls','sub','species','bg','acAuto'].includes(k)||/^gear\.|^inv\.|^ab\./.test(k))render()});
document.addEventListener('focusout',()=>setTimeout(()=>{if(pend&&!busy())render()},0));
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
 if(d.rm!=null){RM=+d.rm;view.querySelectorAll('[data-rm]').forEach(x=>{x.classList.toggle('on',+x.dataset.rm===RM);x.setAttribute('aria-pressed',+x.dataset.rm===RM)});return}
 if(b.id==='keyb'){const k=$('#keyin').value.toLowerCase().replace(/[^a-z0-9]/g,'');if(!k)return;KEY=k;ls.set('ledger-key',k);$('#keym').textContent='Checking…';mode='loading';V=null;syncNow().then(()=>{if(mode==='signin')toast('That key didn’t work. Check it with your DM.')});return}
 if(b.id==='signout'){KEY='';ls.set('ledger-key',null);mode='signin';chars={};render();return}
 if(b.id==='setapi'){const box=b.closest('.warnbox');box.innerHTML=`Paste the web app URL from Apps Script (Deploy → Manage deployments): <div class="row" style="margin-top:6px"><input id="apiin" placeholder="https://script.google.com/macros/s/…/exec" style="min-height:42px;flex:1;min-width:240px"><button class="btn pri" id="apib">Connect</button></div>`;return}
 if(b.id==='apib'){const u=$('#apiin').value.trim();if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)){toast('That doesn’t look like an Apps Script web app URL');return}ls.set('ledger-api',u);API=u;mode=KEY?'loading':'signin';V=null;render();syncNow();return}
 if(d.dm||d.dmadd||d.dmdel!=null||d.dmhp!=null){if(!isDM())return;dmClick(b);return}
 if(d.copykey){navigator.clipboard?.writeText(d.copykey).then(()=>toast('Key copied. Send it to them privately.'),()=>toast('Select the key and copy it'));return}
 if(d.addp){const n=d.addp;b.disabled=true;api('addPlayer',{name:n}).then(async r=>{if(r.error&&r.error!=='exists'){toast('Couldn’t add '+esc(n));b.disabled=false;return}const ids=Object.keys(chars).filter(id=>lc(chars[id].player)===lc(n));for(const id of ids){await api('transfer',{id,owner:n});owner[id]=n}toast(`Added ${esc(n)}. Their key is in Players and keys below.`);V=null;syncNow()});return}
 if(b.id==='newpb'){const n=$('#newp').value.trim();if(!n)return;api('addPlayer',{name:n}).then(async r=>{if(r.error){toast(r.error==='exists'?'There’s already a player with that name':'Couldn’t add the player');return}const dmn=(PLAYERS.find(p=>p.role==='dm')||{}).name;for(const id of Object.keys(chars))if(lc(chars[id].player)===lc(n)&&owner[id]===dmn){await api('transfer',{id,owner:n});owner[id]=n}toast(`Added ${esc(n)}. Their key is in Players and keys below.`);V=null;syncNow()});return}
 if(b.id==='seed'){const a=fix(window.SEED_ARIA||{});a.acAuto=true;const id='aria';chars[id]=a;owner[id]=ME.name;touch(id,'Imported');render();return}
 if(b.id==='importlocal'){const L=localChars();for(const[id,c]of Object.entries(L)){chars[id]=fix(c);owner[id]=ME.name;touch(id,'Imported')}toast('Copied '+Object.keys(L).length+' character(s) to the sheet');render();return}
 if(b.id==='delist'){const box=$('#dellist');box.innerHTML='<p class="note">Loading…</p>';api('history',{}).then(r=>{const seen=new Set(),rows=(r.items||[]).filter(x=>x.change==='Deleted'&&!chars[x.id]&&!seen.has(x.id)&&seen.add(x.id));box.innerHTML=rows.length?`<ul class="feats">${rows.map(x=>`<li style="grid-template-columns:minmax(0,1fr) auto"><span><b>${esc(x.name)}</b> <span class="note">deleted by ${esc(x.by)} ${ago(x.t)}</span></span><button class="btn" data-restore="${x.row}">Restore</button></li>`).join('')}</ul>`:'<p class="note">Nothing has been deleted.</p>'});return}
 if(d.restore){api('historyData',{row:+d.restore}).then(r=>{if(r.error){toast('Couldn’t restore that version');return}const id=r.id;chars[id]=fix(r.data);if(!owner[id])owner[id]=ME.name;touch(id,'Restored a saved version');if(CID===id)C=chars[id];toast(`Restored ${esc(chars[id].name)}`);render()});return}
 /* builder */
 if(d.pack&&W){const pk=SR().PACKS[wCls()?.name];if(!pk)return;if(d.pack==='A'){W.armor=pk.armor;W.shield=pk.shield;W.weap=[...pk.weap];W.items=pk.items.join('\n');W.gold=pk.gold}else{W.armor='No armor';W.shield=false;W.weap=[];W.items='';W.gold=pk.alt}render();return}
 if(d.step!=null&&W){W.step=Math.max(0,+d.step);render();scrollTo(0,0);return}
 if(d.pick&&W){const k=d.pick==='species'?'species':d.pick==='cls'?'cls':'bg';if(lc(W[k])!==lc(d.v)){W[k]=d.v;if(k==='cls'){W.sub='';W.clsSk=[];W.exp=[];W.can=[];W.spl=[]}if(k==='species'){W.spc='';W.spSk=[]}if(k==='bg'){W.bg2='';W.bg1='';W.clsSk=W.clsSk.filter(s=>!wBgSk().includes(s))}}render();return}
 if(d.wset&&W&&b.tagName==='BUTTON'){W[d.wset]=d.v;render();return}
 if(d.pb&&W){const v=W.buy[d.pb]+ +d.d;if(v>=8&&v<=15)W.buy[d.pb]=v;render();return}
 if(b.id==='roll4'){AB.forEach(a=>{const r=[1,2,3,4].map(()=>1+Math.floor(Math.random()*6)).sort((x,y)=>x-y);W.man[a]=r[1]+r[2]+r[3]});render();return}
 if(b.id==='mk'){create();return}
 /* level up */
 if(b.id==='lvup'){luOpen(C.level+1);return}
 if(b.id==='luX'||b.id==='luX2'){LU=null;luRender();return}
 if(b.id==='luRoll'){LU.roll=1+Math.floor(Math.random()*(fCls(C.cls)?.hd||+String(C.hd).replace(/\D/g,'')||8));luRender();return}
 if(b.id==='luGo'){luApply();return}
 /* homebrew */
 if(d.btab){btab=d.btab;BE=null;render();return}
 if(d.bnew){BE={kind:d.bnew,id:null,d:bEmpty[d.bnew]()};render();return}
 if(d.bopen!=null){bOpen(btab,d.bopen,d.par);render();return}
 if(b.id==='bsave'){if(!String(BE.d.name||'').trim()){toast('Give it a name first');return}if(BE.kind==='subclass'&&!BE.d.parent){toast('Choose a parent class');return}
  const id=BE.id||Object.entries(BREW).find(([,x])=>x?.kind===BE.kind&&lc(x.name)===lc(BE.d.name)&&(BE.kind!=='subclass'||lc(x.parent)===lc(BE.d.parent)))?.[0]||uid('b');const data={kind:BE.kind,...clone(BE.d)};
  saveBrew(id,data).then(ok=>{if(ok){BE={kind:BE.kind,id,d:clone(BE.d)};toast(`Saved ${esc(data.name)} to homebrew`);render()}});return}
 if(b.id==='bdel'){if(!d.c){d.c=1;b.textContent='Click again to delete for everyone';setTimeout(()=>{if(b.isConnected){b.textContent='Delete';delete d.c}},4000);return}saveBrew(BE.id,null).then(()=>{BE=null;render()});return}
 if(b.id==='bcp'){navigator.clipboard?.writeText($('#bex').value).then(()=>toast('Pack copied'),()=>{$('#bex').select();toast('Select all and copy')});return}
 if(b.id==='bimb'){let arr;try{arr=JSON.parse($('#bim').value);if(!Array.isArray(arr))arr=[arr]}catch(x){$('#bimm').textContent='That isn’t valid pack data.';return}
  const ok=arr.filter(x=>x&&typeof x==='object'&&bEmpty[x.kind]&&String(x.name||'').trim());(async()=>{for(const x of ok){const d2=Object.assign(bEmpty[x.kind](),x);const id=Object.entries(BREW).find(([,y])=>y?.kind===x.kind&&lc(y.name)===lc(x.name)&&(x.kind!=='subclass'||lc(y.parent)===lc(x.parent)))?.[0]||uid('b');await saveBrew(id,d2)}$('#bimm').textContent=`Imported ${ok.length} of ${arr.length} entries.`;render()})();return}
 /* sheet */
 if(!C)return;
 if(d.tab){tab=d.tab;render();return}
 if(d.roll){const m=parseInt(F(d.roll))||0,x=d20(),tot=x.r+m,crit=x.r===20;if(d.roll.startsWith('atk:'))CRIT=crit?+d.roll.split(':')[1]:null;const s=`${esc(C.name)} · ${esc(d.lbl)}: d20 ${x.txt} ${fmt(m)} = <b>${tot}</b>${crit?' · natural 20!'+(d.roll.startsWith('atk:')?' Damage dice double on the next damage roll.':''):x.r===1?' · natural 1':''}`;toast(s);logRoll(s);return}
 if(d.dmg!=null){const i=+d.dmg,a=C.atk[i];if(!a)return;const crit=CRIT===i;CRIT=null;const x=rollExpr(a.d,crit);if(!x){toast('No dice found in that damage text');return}const s=`${esc(C.name)} · ${esc(a.n)} damage${crit?' (critical)':''}: ${esc(x.txt)} = <b>${x.t}</b>`;toast(s);logRoll(s);return}
 if(d.dice){const x=rollExpr(d.dice);if(x){const s=`${esc(C.name)} · ${esc(d.lbl)}: ${esc(x.txt)} = <b>${x.t}</b>`;toast(s);logRoll(s)}return}
 if(b.id==='freedb'){const e=$('#freed').value.trim(),x=rollExpr(e);if(!x){toast('Type dice like 2d6+3');return}const s=`${esc(C.name)} · ${esc(e)}: ${esc(x.txt)} = <b>${x.t}</b>`;toast(s);logRoll(s);return}
 if(b.id==='undo'){undo(-1);return}
 if(b.id==='redo'){undo(1);return}
 if(b.id==='faddb'){const n=$('#faddn').value.trim();if(!n)return;(C.feats??=[]).push(featAuto(C,newFeat(n,'Added on the sheet')));ch();render();return}
 if(d.fapply){const f=C.feats.find(x=>x.id===d.fapply);if(f){featApply(C,f);ch();render();toast(`${esc(f.n)} applied`)}return}
 if(d.frem){const f=C.feats.find(x=>x.id===d.frem);if(f){featRevert(C,f);C.feats=C.feats.filter(x=>x!==f);ch();render();toast(`${esc(f.n)} removed`)}return}
 if(d.fspx){const f=C.feats.find(x=>x.id===d.fspx);if(f){f.ch.sp=f.ch.sp.filter(n=>n!==d.v);ch();render()}return}
 if(b.id==='qaddb'){const v=$('#qadd').value;if(!v)return;const[t,n]=[v[0],v.slice(2)];
  if(t==='i'){const x=SR().items.find(i=>i.n===n);if(x.s||x.ra)C.gear.push({eq:true,n:x.n,s:x.s,d:x.d,no:'',ra:x.ra,at:false,w:x.w});else C.inv.push({c:true,n:x.n,q:1,d:x.d,w:x.w})}
  if(t==='a'){if(n==='Shield')C.gear.push({eq:true,n:'Shield',s:'+2 AC',d:'',no:'',w:6});else{const a=SR().armor.find(x=>x.name===n);C.gear.push({eq:true,n:a.name,s:`AC ${a.base}${a.cap===99?' + Dex':a.cap?' + Dex (max 2)':''}`,d:'',no:[a.type+' armor',a.note].filter(Boolean).join(' · '),w:a.w});C.gear.forEach(g=>{if(g.n!==a.name&&ARM(g.n))g.eq=false})}}
  if(t==='w'){const w=SR().weapons.find(x=>x.name===n);const ab=w.rng?'dex':/Finesse/.test(w.props)&&C.ab.dex>C.ab.str?'dex':'str',m=mod(C.ab[ab]);C.gear.push({eq:true,n:w.name,s:'',d:`${w.d} ${w.t}`,no:w.props,w:w.w});C.atk.push({n:w.name,a:ab,k:'Attack',p:true,d:`${w.d}${m?(m>0?' + ':' − ')+Math.abs(m):''} ${w.t}`,r:w.props||'Melee'})}
  ch();render();toast('Added');return}
 if(b.id==='histb'){const box=$('#hist');box.innerHTML='<p class="note">Loading…</p>';api('history',{id:CID}).then(r=>{const it=r.items||[];box.innerHTML=it.length?`<ul class="feats" style="margin-top:8px">${it.map(x=>`<li style="grid-template-columns:minmax(0,1fr) auto"><span><b>${esc(x.change)}</b> <span class="note">by ${esc(x.by)} · ${new Date(x.t).toLocaleString()}</span></span><button class="btn" data-restore="${x.row}" ${canChar(CID)?'':'disabled'}>Restore</button></li>`).join('')}</ul>`:'<p class="note">No saved versions yet.</p>'});return}
 if(b.id==='xferb'){const to=$('#xfer').value;api('transfer',{id:CID,owner:to}).then(r=>{if(r.error)toast('Couldn’t change the owner');else{owner[CID]=to;toast(`${esc(C.name)} now belongs to ${esc(to)}`);render()}});return}
 if(d.del){const p=d.del.split('.'),i=+p.pop();get(p.join('.')).splice(i,1);ch();render();return}
 if(d.add){const BL={atk:{n:'',a:'str',k:'Attack',p:true,d:'',r:''},act:{n:'',e:''},bon:{n:'',e:''},rea:{n:'',e:''},use:{n:'',t:'Action',m:1,u:0,r:'Long Rest',e:''},spells:{n:'',l:1,a:'Action',r:'',c:'',e:''},gear:{eq:false,n:'',s:'',d:'',no:''},inv:{c:true,n:'',q:1,d:''}};get(d.add).push(clone(BL[d.add]));ch();render();view.querySelectorAll(`[data-k^="${d.add}.${get(d.add).length-1}."]`)[0]?.focus();return}
 if(b.id==='addspb'){const x=fSpell($('#addsp').value);if(!x){toast('No spell by that name in the rules');return}C.spells.push({n:x.name,l:x.l,a:x.a,r:x.r,c:x.c,e:x.e});ch();render();return}
 if(d.pip!=null){const r=get(d.pip),j=+d.j;r.u=r.u===j+1?j:j+1;ch();render();return}
 if(d.ds){const j=+d.j;C.ds[d.ds]=C.ds[d.ds]===j+1?j:j+1;ch();render();if(C.ds.s>=3)toast('Stable at 0 HP');if(C.ds.f>=3)toast(`Three failures. ${esc(C.name)} has fallen.`);return}
 if(d.hd!=null){const j=+d.hd;C.hdu=C.hdu===j+1?j:j+1;ch();render();return}
 if(d.hp){const a=Math.max(0,parseInt($('#amt').value)||0);if(!a&&d.hp!=='tmp')return;
  if(d.hp==='dmg'){const t=Math.min(C.tmp,a);C.tmp-=t;C.hp=Math.max(0,C.hp-(a-t));toast(`${esc(C.name)} takes ${a} damage`)}
  if(d.hp==='heal'){if(C.hp===0)C.ds={s:0,f:0};C.hp=Math.min(C.max,C.hp+a);toast(`${esc(C.name)} heals ${a}`)}
  if(d.hp==='tmp'){C.tmp=a;toast(`Temp HP set to ${a}`)}
  $('#amt').value='';ch();render();return}
 if(d.rest){C.use.forEach(u=>{if(u.r==='Short Rest'||d.rest==='long')u.u=0});
  if(d.rest==='long'){C.hp=C.max;C.tmp=0;C.hdu=0;C.ds={s:0,f:0};C.slots.forEach(s=>s.u=0);C.conc=false}
  labels[CID]=d.rest==='long'?'Long rest':'Short rest';ch();render();toast(d.rest==='long'?'Long rest: fully restored':'Short rest: short-rest abilities recharged. Spend hit dice above.');return}
 if(b.id==='cp'){navigator.clipboard?.writeText($('#io').value).then(()=>$('#iom').textContent='Copied.',()=>{$('#io').select();$('#iom').textContent='Select all and copy.'});return}
 if(b.id==='ld'){try{chars[CID]=C=fix(JSON.parse($('#io').value));ch();render();$('#iom').textContent='Loaded.'}catch(x){$('#iom').textContent='That isn’t valid character data.'}return}
 if(b.id==='delc'){if(!d.c){d.c=1;b.textContent='Click again to delete for everyone';setTimeout(()=>{if(b.isConnected){b.textContent='Delete character';delete d.c}},4000);return}
  const id=CID;delete chars[id];if(mode==='sheets'){clearTimeout(timers[id]);flush(id)}else touch(id);location.hash='party';return}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&LU){LU=null;luRender()}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&CID&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')){e.preventDefault();undo(e.shiftKey?1:-1)}});
addEventListener('hashchange',()=>{tab='actions';LU=null;if(location.hash==='#create'&&W&&W.done)W=null;render();scrollTo(0,0)});

/* ================= Mechanics: AC, feats, numbers, dice, level-down ================= */
const SR=()=>window.SRD;
const ARM=n=>SR().armor.find(a=>a.type!=='none'&&lc(a.name)===lc(String(n||'').replace(/^\+\d+\s*/,'').replace(/,?\s*\+\d+$/,'').replace(/\s*armor$/i,'')))||SR().armor.find(a=>a.type!=='none'&&lc(a.name)===lc(String(n||'').replace(/^\+\d+\s*/,'')));
function acCalc(c){const eq=(c.gear||[]).filter(g=>g.eq);let best=null,src='';let shield=false;
 for(const g of eq){const m=String(g.s||'').match(/^\s*AC\s*(\d+)(\s*\+\s*Dex(?:\s*\(max\s*(\d+)\))?)?(?:\s*\+\s*(\d+))?/i),a=ARM(g.n);
  if(/shield/i.test(g.n))shield=true;
  if(m||a){const b=m?+m[1]:a.base,cap=m?(m[2]?(m[3]?+m[3]:99):0):a.cap,plus=(m&&m[4]?+m[4]:0)+(+(String(g.n).match(/^\+(\d+)/)||[])[1]||0),v=b+Math.min(mod(c.ab.dex),cap)+plus;if(best==null||v>best){best=v;src=g.n}}}
 if(best==null){const cl=fCls(c.cls),cands=[10+mod(c.ab.dex)];let u=cl?.unarmored;if(u&&!(u==='wis'&&shield))cands.push(10+mod(c.ab.dex)+mod(c.ab[u]));
  if(['draconic sorcery','college of dance','oath of the noble genies'].includes(lc(c.sub)))cands.push(10+mod(c.ab.dex)+mod(c.ab.cha));best=Math.max(...cands);src=best>cands[0]?'Unarmored Defense':'No armor'}
 let bonus=0;for(const g of eq){const m=String(g.s||'').match(/^\s*\+(\d+)\s*AC/i);if(m&&(!g.ra||g.at))bonus+=+m[1]}
 return best+bonus+(fSp(c.species)?.acBonus||0)+(+c.acb||0)}
const attuneMax=c=>{const a=lc(c.cls)==='artificer'?(c.level>=18?6:c.level>=14?5:c.level>=10?4:3):3;return a};
const carryCap=c=>{const sp=fSp(c.species);return 15*(+c.ab.str||0)*(/goliath/i.test(sp?.name||'')||/large/i.test(sp?.size||'')?2:1)};
const carried=c=>{let w=0;(c.gear||[]).forEach(g=>w+=+g.w||0);(c.inv||[]).forEach(i=>{if(i.c!==false)w+=(+i.w||0)*(+i.q||1)});const co=c.coins||{};w+=((+co.cp||0)+(+co.sp||0)+(+co.ep||0)+(+co.gp||0)+(+co.pp||0))/50;return Math.round(w*10)/10};
/* dice */
let RM=0,CRIT=null;const LOG=[];
function rollExpr(expr,crit){let t=0,parts=[];const s=String(expr).replace(/−/g,'-');const re=/([+-])?\s*(\d*)d(\d+)|([+-])\s*(\d+)/gi;let m,any=false;
 while(m=re.exec(s)){any=true;if(m[3]){const n=(+m[2]||1)*(crit?2:1),d=+m[3],sg=m[1]==='-'?-1:1;const rs=Array.from({length:Math.min(n,100)},()=>1+Math.floor(Math.random()*d));const sum=rs.reduce((a,b)=>a+b,0);t+=sg*sum;parts.push(`${sg<0?'−':''}${n}d${d} [${rs.join(', ')}]`)}else{const v=(m[4]==='-'?-1:1)*+m[5];t+=v;parts.push(v<0?'− '+Math.abs(v):'+ '+v)}}
 return any?{t,txt:parts.join(' ')}:null}
function d20(){const a=1+Math.floor(Math.random()*20),b=1+Math.floor(Math.random()*20);if(!RM)return{r:a,txt:`<b>${a}</b>`};const k=RM>0?Math.max(a,b):Math.min(a,b);return{r:k,txt:`${RM>0?'Adv':'Dis'} [${a}, ${b}] → <b>${k}</b>`}}
function logRoll(s){LOG.unshift({t:new Date(),s});if(LOG.length>20)LOG.pop();const el=$('#rlog');if(el)el.innerHTML=rlogHtml()}
const rlogHtml=()=>LOG.length?LOG.map(x=>`<li>${x.s}</li>`).join(''):'<li class="note">No rolls yet.</li>';
/* feats */
const FD=n=>{const b=String(n||'').replace(/\s*\(.*\)\s*$/,'');return SR().FEATDEF.find(f=>lc(f.n)===lc(b))};
const featList0=n=>{const m=String(n).match(/\(([^)]+)\)/);return m?m[1]:''};
function newFeat(name,src){const d=FD(name),rec={id:uid('f'),n:name,src:src||'',pending:true,ch:{ab:'',sk:[],ex:[],list:'',sp:[]},ap:null};
 if(d?.list){const l=featList0(name);if(d.list.includes(l))rec.ch.list=l}if(d?.ab?.length===1)rec.ch.ab=d.ab[0];return rec}
function featNeeds(c,rec){const d=FD(rec.n);if(!d)return[];const need=[];if(d.ab&&d.ab.length>1&&!rec.ch.ab)need.push('an ability');if(d.skills&&rec.ch.sk.length<d.skills.n)need.push(`${d.skills.n} skill${d.skills.n>1?'s':''}`);if(d.expert&&!rec.ch.ex.length)need.push('an Expertise skill');if(d.list&&!rec.ch.list)need.push('a spell list');
 if(d.spells?.pick)d.spells.pick.forEach(p=>{const have=rec.ch.sp.filter(n=>{const s=fSpell(n);return s&&s.l===p.lv}).length;if(have<p.n)need.push(`${p.n} ${p.lv?'1st-level spell':'cantrip'}${p.n>1?'s':''}`)});return need}
function featApply(c,rec){const d=FD(rec.n),ap={ab:'',sv:'',sk:[],ex:[],sp:[],hp:0,speed:0,use:'',armor:'',weapons:''};rec.ap=ap;rec.pending=false;if(!d)return;
 const a=rec.ch.ab;if(d.ab&&a){const cap=d.epic?30:20;if((+c.ab[a]||0)<cap){c.ab[a]=(+c.ab[a]||0)+1;ap.ab=a}if(d.save&&!c.sv[a]){c.sv[a]=true;ap.sv=a}}
 rec.ch.sk.forEach(k=>{const i=skIdx(k);if(i>=0&&!c.sk[i].p){c.sk[i].p=true;ap.sk.push(i)}});
 rec.ch.ex.forEach(k=>{const i=skIdx(k);if(i>=0&&!c.sk[i].e){c.sk[i].p=true;c.sk[i].e=true;ap.ex.push(i)}});
 const hp=(d.hpL||0)*c.level+(d.hpFlat||0);if(hp){c.max+=hp;c.hp+=hp;ap.hp=hp}
 if(d.speed){const n=parseInt(c.speed)||30;c.speed=`${n+d.speed} ft.`;ap.speed=d.speed}
 if(d.res){const m=resMax(d.res,c,c.level);c.use.push({n:d.res.n,t:d.res.t,m,u:0,r:d.res.r,e:`${rec.n} feat`});ap.use=d.res.n}
 if(d.armor){c.prof.armor=[c.prof.armor,d.armor].filter(Boolean).join(', ');ap.armor=d.armor}if(d.weapons){c.prof.weapons=[c.prof.weapons,d.weapons].filter(Boolean).join(', ');ap.weapons=d.weapons}
 [...(d.spells?.fixed||[]),...rec.ch.sp].forEach(nm=>{if(c.spells.some(s=>lc(s.n)===lc(nm)))return;const x=fSpell(nm);c.spells.push(x?{n:x.name,l:x.l,a:x.a,r:x.r,c:x.c,e:`${rec.n} feat. ${x.e}`,ft:rec.id}:{n:nm,l:'',a:'',r:'',c:'',e:`${rec.n} feat`,ft:rec.id});ap.sp.push(nm)})}
function featRevert(c,rec){const ap=rec.ap;if(!ap)return;if(ap.ab)c.ab[ap.ab]=(+c.ab[ap.ab]||0)-1;if(ap.sv)c.sv[ap.sv]=false;ap.sk.forEach(i=>c.sk[i].p=false);ap.ex.forEach(i=>c.sk[i].e=false);
 if(ap.hp){c.max-=ap.hp;c.hp=Math.min(c.hp,c.max)}if(ap.speed){const n=parseInt(c.speed)||30;c.speed=`${n-ap.speed} ft.`}if(ap.use)c.use=c.use.filter(u=>u.n!==ap.use);
 if(ap.armor)c.prof.armor=c.prof.armor.replace(', '+ap.armor,'').replace(ap.armor,'');if(ap.weapons)c.prof.weapons=c.prof.weapons.replace(', '+ap.weapons,'').replace(ap.weapons,'');
 c.spells=c.spells.filter(s=>s.ft!==rec.id);rec.ap=null;rec.pending=true}
const featHpL=c=>(c.feats||[]).filter(r=>!r.pending).reduce((s,r)=>s+(FD(r.n)?.hpL||0),0);
function featAuto(c,rec){if(!featNeeds(c,rec).length)featApply(c,rec);return rec}
/* class numbers */
function numsFor(c){const out=[],cl=fCls(c.cls),L=Math.min(20,Math.max(1,+c.level||1));const add=(arr,src)=>(arr||[]).forEach(n=>{const v=n.by?.[L-1];if(v&&v!=='—')out.push({n:n.n,v:String(v),roll:n.roll,src})});
 if(cl){add(cl.nums,cl.name);const sb=cl.subs.find(s=>lc(s.name)===lc(c.sub));if(sb)add(sb.nums,sb.name)}add(fSp(c.species)?.nums,c.species);
 if(cl&&SR().MASTERYCOUNT[cl.name]&&!out.some(o=>o.n==='Weapon Masteries'))out.push({n:'Weapon Masteries',v:String(SR().MASTERYCOUNT[cl.name][L-1]),src:cl.name});return out}
/* level down: undo recorded level-ups, or estimate */
function levelDown(c,target){const cl=fCls(c.cls),con=mod(c.ab.con),d=cl?.hd||+String(c.hd).replace(/\D/g,'')||8;let est=false;
 while(c.level>target){const lg=(c.lvlog||[]),i=lg.map(r=>r.to).lastIndexOf(c.level);
  if(i>=0){const r=lg[i];c.max-=r.hp;if(r.asi){for(const[a,v]of Object.entries(r.asi))c.ab[a]-=v}if(r.feat){const f=(c.feats||[]).find(x=>x.id===r.feat);if(f){featRevert(c,f);c.feats=c.feats.filter(x=>x!==f)}}
   (r.exp||[]).forEach(k=>{const j=skIdx(k);if(j>=0)c.sk[j].e=false});if(r.sp?.length)c.spells=c.spells.filter(s=>!r.sp.includes(s.n));if(r.sub)c.sub='';lg.splice(i,1)}
  else{c.max-=Math.max(1,Math.floor(d/2)+1+con+(fSp(c.species)?.hpL||0));est=true}
  const fh=featHpL(c);if(fh){c.max-=fh;(c.feats||[]).forEach(f=>{if(!f.pending&&f.ap&&FD(f.n)?.hpL)f.ap.hp-=FD(f.n).hpL})}
  c.level--}
 c.max=Math.max(1,c.max);c.hp=Math.min(c.hp,c.max);c.hdu=Math.min(c.hdu,c.level);syncClass(c);return est}
/* ================= DM screen ================= */
let dmQ='',dmSel='';
const crxp=cr=>SR().CRXP[String(cr)]||0;
function dmBudget(){const lv=Object.values(chars).map(c=>Math.min(20,Math.max(1,+c.level||1)));const b=[0,0,0];lv.forEach(l=>SR().XPB[l-1].forEach((v,i)=>b[i]+=v));return{b,n:lv.length}}
function dmScreen(){const S=DMS,ed=isDM(),mons=[...SR().monsters.map(m=>({...m,base:1})),...(S.mon||[])],q=lc(dmQ),xp=(S.cbt||[]).filter(x=>x.k==='npc').reduce((s,x)=>s+crxp(x.cr),0),{b,n}=dmBudget();
 const diff=xp?xp<=b[0]?'Low':xp<=b[1]?'Moderate':xp<=b[2]?'High':'Beyond High':'—';
 const rows=(S.cbt||[]).map((x,i)=>{const pc=x.k==='pc'&&chars[x.cid],hp=pc?pc.hp:x.hp,mx=pc?pc.max:x.max,ac=pc?pc.ac:x.ac,nm=pc?pc.name:x.n;return`<tr class="${i===S.turn?'turn':''}"><td><input type="number" inputmode="numeric" data-dmk="cbt.${i}.init" value="${esc(x.init)}" style="width:60px" aria-label="Initiative" ${ed?'':'disabled'}></td>
  <td><b>${esc(nm)}</b>${pc?` <a href="#c-${esc(x.cid)}" class="note">sheet</a>`:x.cr!=null?` <span class="note">CR ${esc(x.cr)}</span>`:''}</td><td class="n">${esc(ac)}</td>
  <td class="n"><b>${esc(hp)}</b> / ${esc(mx)}</td><td><div class="row" style="gap:4px;flex-wrap:nowrap"><input type="number" inputmode="numeric" id="dmamt${i}" placeholder="0" style="width:64px" aria-label="Amount" ${ed?'':'disabled'}><button class="x" data-dmhp="${i}" data-d="-1" title="Damage" ${ed?'':'disabled'}>−</button><button class="x" data-dmhp="${i}" data-d="1" title="Heal" ${ed?'':'disabled'}>+</button></div></td>
  <td><input data-dmk="cbt.${i}.cond" value="${esc(pc?pc.cond:x.cond||'')}" placeholder="—" list="condlist" aria-label="Conditions" ${ed?'':'disabled'}></td><td>${ed?`<button class="x" data-dmdel="${i}" aria-label="Remove">×</button>`:''}</td></tr>`}).join('');
 return`<div class="ph"><div><div class="lbl">Dungeon Master</div><h1>DM screen</h1></div><div class="row" style="margin-left:auto">${rollModeHtml()}</div></div>
 ${ed?'':`<p class="warnbox">You can follow the initiative order here. Only the DM can change it.</p>`}
 <div class="bw" style="grid-template-columns:minmax(0,1fr) minmax(0,340px)"><div>
 <div class="box"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 class="cz" style="font-size:22px">Initiative · Round ${esc(S.round||1)}</h2>${ed?`<div class="row"><button class="btn" data-dm="party">Add party</button><button class="btn" data-dm="rollall">Roll initiative</button><button class="btn" data-dm="sort">Sort</button><button class="btn" data-dm="prev">← Prev</button><button class="btn pri" data-dm="next">Next turn →</button><button class="btn" data-dm="clear">End combat</button></div>`:''}</div>
  ${rows?`<div class="scroll"><table class="glance dmt stack"><thead><tr><th>Init</th><th>Name</th><th>AC</th><th>HP</th><th>Adjust</th><th>Conditions</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="note">No combatants yet. Add the party and some monsters.</p>'}
  <datalist id="condlist">${SR().conditions.map(c=>`<option value="${c[0]}">`).join('')}</datalist></div>
 <div class="box" style="margin-top:14px"><h2 class="sec">Encounter difficulty</h2><p>${n} character${n===1?'':'s'} in the party · monsters worth <b>${xp.toLocaleString()} XP</b> → <b>${diff}</b></p><div class="mini" style="grid-template-columns:repeat(3,1fr)"><div><b>${b[0].toLocaleString()}</b><small>Low</small></div><div><b>${b[1].toLocaleString()}</b><small>Moderate</small></div><div><b>${b[2].toLocaleString()}</b><small>High</small></div></div><p class="note" style="margin-top:6px">2024 XP budgets for the whole party.</p></div>
 <div class="box" style="margin-top:14px"><h2 class="sec">Conditions</h2><ul class="feats">${SR().conditions.map(c=>`<li style="grid-template-columns:120px minmax(0,1fr)"><b>${c[0]}</b><span class="note">${c[1]}</span></li>`).join('')}</ul></div></div>
 <div><div class="box"><h2 class="sec">Monsters</h2><input data-dmq="1" value="${esc(dmQ)}" placeholder="Search monsters" aria-label="Search monsters" style="width:100%;min-height:42px;margin-bottom:8px"><div class="blist" style="max-height:380px">${mons.filter(m=>!q||lc(m.n).includes(q)).map(m=>`<div class="bi" style="display:grid;gap:2px;border-color:var(--line)"><div class="row" style="justify-content:space-between"><b>${esc(m.n)}</b><span class="note">CR ${esc(m.cr)} · AC ${esc(m.ac)} · HP ${esc(m.hp)}</span></div><span class="note">${esc(m.atk||'')}</span>${ed?`<div class="row"><input type="number" inputmode="numeric" id="mc-${esc(m.n)}" value="1" min="1" max="20" style="width:60px" aria-label="How many"><button class="btn" data-dmadd="${esc(m.n)}">Add to fight</button></div>`:''}</div>`).join('')}</div>
  <p class="note" style="margin-top:6px">Quick stats from the 2014 SRD; check your Monster Manual for 2024 changes.</p></div>
  ${ed?`<div class="box" style="margin-top:14px"><h2 class="sec">Custom monster</h2><div class="fields" style="grid-template-columns:1fr 1fr"><label class="f"><span>Name</span><input id="cm-n"></label><label class="f"><span>CR</span><input id="cm-cr" value="1"></label><label class="f"><span>AC</span><input id="cm-ac" type="number" value="12"></label><label class="f"><span>HP</span><input id="cm-hp" type="number" value="20"></label><label class="f"><span>Init bonus</span><input id="cm-in" type="number" value="0"></label><label class="f"><span>Attacks</span><input id="cm-at"></label></div><button class="btn" data-dm="custom" style="margin-top:8px">Save monster</button></div>`:''}</div></div>`}
function dmClick(b){const d=b.dataset,S=DMS;S.cbt??=[];
 if(d.dm==='party'){for(const[id,c]of Object.entries(chars))if(!S.cbt.some(x=>x.cid===id))S.cbt.push({k:'pc',cid:id,init:''});}
 if(d.dm==='rollall'){const parts=[];S.cbt.forEach(x=>{const bonus=x.k==='pc'&&chars[x.cid]?mod(chars[x.cid].ab.dex)+((chars[x.cid].feats||[]).some(f=>!f.pending&&FD(f.n)?.init)?pb(chars[x.cid]):0):+x.ib||0;if(x.init===''||x.init==null||x.k==='npc'){x.init=1+Math.floor(Math.random()*20)+bonus;parts.push(`${x.k==='pc'?chars[x.cid]?.name:x.n} ${x.init}`)}});S.cbt.sort((a,b)=>(+b.init||0)-(+a.init||0));S.turn=0;S.round=1;toast('Initiative: '+esc(parts.join(', ')))}
 if(d.dm==='sort'){S.cbt.sort((a,b)=>(+b.init||0)-(+a.init||0));S.turn=0}
 if(d.dm==='next'&&S.cbt.length){S.turn=(S.turn||0)+1;if(S.turn>=S.cbt.length){S.turn=0;S.round=(S.round||1)+1}}
 if(d.dm==='prev'&&S.cbt.length){S.turn=(S.turn||0)-1;if(S.turn<0){S.turn=S.cbt.length-1;S.round=Math.max(1,(S.round||1)-1)}}
 if(d.dm==='clear'){S.cbt=[];S.turn=0;S.round=1}
 if(d.dm==='custom'){const n=$('#cm-n').value.trim();if(!n){toast('Name the monster first');return}(S.mon??=[]).push({n,cr:$('#cm-cr').value.trim()||'0',ac:+$('#cm-ac').value||10,hp:+$('#cm-hp').value||1,init:+$('#cm-in').value||0,atk:$('#cm-at').value.trim()});toast(`Saved ${esc(n)}`)}
 if(d.dmadd){const m=[...SR().monsters,...(S.mon||[])].find(x=>x.n===d.dmadd);const k=Math.max(1,Math.min(20,+([...document.querySelectorAll('[id^="mc-"]')].find(e=>e.id==='mc-'+d.dmadd)?.value)||1));const have=S.cbt.filter(x=>x.base===m.n).length;for(let i=0;i<k;i++)S.cbt.push({k:'npc',base:m.n,n:k>1||have?`${m.n} ${have+i+1}`:m.n,cr:m.cr,ac:m.ac,hp:m.hp,max:m.hp,ib:m.init,init:'',cond:''})}
 if(d.dmdel!=null){S.cbt.splice(+d.dmdel,1);if(S.turn>=S.cbt.length)S.turn=0}
 if(d.dmhp!=null){const i=+d.dmhp,x=S.cbt[i],a=Math.max(0,parseInt($('#dmamt'+i)?.value)||0);if(!a)return;
  if(x.k==='pc'&&chars[x.cid]){const c=chars[x.cid];if(d.d<0){const t=Math.min(c.tmp,a);c.tmp-=t;c.hp=Math.max(0,c.hp-(a-t))}else c.hp=Math.min(c.max,c.hp+a);touch(x.cid)}else{x.hp=Math.max(0,Math.min(x.max,x.hp+(+d.d)*a))}}
 saveDM();render()}
/* ================= Sheet helpers for the new mechanics ================= */
const ago=t=>{const s=Math.round((Date.now()-t)/1000);return s<60?'just now':s<3600?Math.round(s/60)+' min ago':s<86400?Math.round(s/3600)+' h ago':new Date(t).toLocaleDateString()};
const rollModeHtml=()=>`<div class="seg" role="group" aria-label="How d20s are rolled">${[[0,'Normal'],[1,'Advantage'],[-1,'Disadvantage']].map(([v,l])=>`<button class="${RM===v?'on':''}" data-rm="${v}" aria-pressed="${RM===v}">${l}</button>`).join('')}</div>`;
function numsHtml(){const n=numsFor(C);return n.length?`<div class="nums2">${n.map(x=>{const dice=/d\d/.test(x.v);return`<div class="box stx"><div class="lbl">${esc(x.n)}</div>${dice&&x.roll?`<button class="roll big2" style="border:0;background:none;font-size:22px" data-dice="${esc(/^d/.test(x.v)?'1'+x.v:x.v)}" data-lbl="${esc(x.n)}">${esc(x.v)}</button>`:`<b style="font-size:22px">${esc(x.v)}</b>`}<small class="note">${esc(x.src)}</small></div>`}).join('')}</div>`:''}
function masteryHtml(){const cl=fCls(C.cls),cnt=cl&&SR().MASTERYCOUNT[cl.name]?.[Math.min(20,C.level)-1];if(!cnt)return'';const m=C.mast||[];
 return`<h3 class="sub2">Weapon Mastery (${m.length}/${cnt})</h3><p class="note" style="margin-bottom:6px">Pick the weapon kinds whose mastery property you can use. Their property shows next to matching attacks.</p><div class="chips">${SR().weapons.filter(w=>w.m).map(w=>{const on=m.includes(w.name);return`<label class="chip${on?' on':''}" title="${esc(w.m+': '+SR().MASTERYDEF[w.m])}"><input type="checkbox" data-mast="${esc(w.name)}" ${on?'checked':''} ${!on&&m.length>=cnt?'disabled':''}> ${esc(w.name)} <small>${esc(w.m)}</small></label>`}).join('')}</div>`}
function featsHtml(){const fs=C.feats||[];
 const card=f=>{const d=FD(f.n),need=featNeeds(C,f);let ctl='';
  if(f.pending&&d){const ch=f.ch;
   if(d.list)ctl+=`<label class="f"><span>Spell list</span><select data-fc="${f.id}.list"><option value="">Choose…</option>${d.list.map(l=>`<option ${ch.list===l?'selected':''}>${l}</option>`).join('')}</select></label>`;
   if(d.ab&&d.ab.length>1)ctl+=`<label class="f"><span>Raise by 1${d.save?' (and gain its save)':''}</span><select data-fc="${f.id}.ab"><option value="">Choose…</option>${d.ab.map(a=>`<option value="${a}" ${ch.ab===a?'selected':''}>${ABN[a]} (${C.ab[a]})</option>`).join('')}</select></label>`;
   if(d.skills){const from=d.skills.from==='any'?SKN:d.skills.from;ctl+=`<div style="grid-column:1/-1"><div class="lbl">Skills (${ch.sk.length}/${d.skills.n})</div><div class="chips">${from.map(k=>{const on=ch.sk.includes(k),i=skIdx(k),have=i>=0&&C.sk[i].p;return`<label class="chip${on?' on':''}"><input type="checkbox" data-fset="${f.id}.sk" data-v="${esc(k)}" ${on?'checked':''} ${have&&!on||(!on&&ch.sk.length>=d.skills.n)?'disabled':''}> ${esc(k)}${have&&!on?' <small>(have)</small>':''}</label>`}).join('')}</div></div>`}
   if(d.expert){const opts=SKN.filter((k,i)=>C.sk[i].p||ch.sk.includes(k));ctl+=`<label class="f"><span>Expertise in</span><select data-fc="${f.id}.ex1"><option value="">Choose…</option>${opts.map(k=>`<option ${ch.ex[0]===k?'selected':''}>${esc(k)}</option>`).join('')}</select></label>`}
   if(d.spells?.pick){const list=d.list?ch.list:null;d.spells.pick.forEach(p=>{const pool=comp().spells.filter(s=>s.l===p.lv&&(!list||s.cls.includes(list))),have=ch.sp.filter(n=>fSpell(n)?.l===p.lv);
    ctl+=`<div style="grid-column:1/-1"><div class="lbl">${p.lv?'1st-level spell':'Cantrips'} (${have.length}/${p.n})${d.list&&!list?' · choose a list first':''}</div><select data-fsp="${f.id}" data-lv="${p.lv}" style="min-height:42px;max-width:100%" ${d.list&&!list||have.length>=p.n?'disabled':''}><option value="">Add a ${p.lv?'spell':'cantrip'}…</option>${pool.map(s=>`<option ${ch.sp.includes(s.name)?'disabled':''}>${esc(s.name)}</option>`).join('')}</select> ${have.map(n=>`<span class="chip on">${esc(n)} <button class="x" style="width:26px;height:26px" data-fspx="${f.id}" data-v="${esc(n)}" aria-label="Remove ${esc(n)}">×</button></span>`).join(' ')}</div>`})}}
  const ap=f.ap;const did=ap?[ap.ab&&`+1 ${ABN[ap.ab]}`,ap.sv&&`${ABN[ap.sv]} save`,...ap.sk.map(i=>SKN[i]),...ap.ex.map(i=>SKN[i]+' expertise'),ap.hp&&`+${ap.hp} HP`,ap.speed&&`+${ap.speed} ft. speed`,ap.use&&ap.use,...ap.sp].filter(Boolean):[];
  return`<div class="box featc"><div class="row" style="justify-content:space-between"><b class="cz" style="font-size:17px" data-info="feat:${esc(f.n)}">${esc(f.n)} ${ib}</b><span class="note">${esc(f.src||'')}</span></div><p class="note" style="margin:4px 0">${esc(d?.d||'No rules for this feat in the library; it’s kept as a note.')}</p>
   ${f.pending&&d?`<div class="fields" style="margin:6px 0">${ctl}</div>${need.length?`<p class="warn">Still to choose: ${esc(need.join(', '))}</p>`:''}<div class="row"><button class="btn pri" data-fapply="${f.id}" ${need.length?'disabled':''}>Apply to sheet</button><button class="btn" data-frem="${f.id}">Remove</button></div>`
   :`<div class="row" style="justify-content:space-between"><span class="note">${d&&!f.pending?'Applied: '+esc(did.join(', ')||'rules text only'):''}</span><button class="btn" data-frem="${f.id}">Remove</button></div>`}</div>`};
 return`<h3 class="sub2">Feats</h3>${fs.length?`<div style="display:grid;gap:10px">${fs.map(card).join('')}</div>`:'<p class="note">No feats yet.</p>'}
 <div class="row" style="margin-top:8px"><input list="featall" id="faddn" placeholder="Add a feat…" style="min-height:42px;border:1px solid var(--line);border-radius:6px;background:var(--field);padding:6px 9px;max-width:300px;flex:1"><button class="btn" id="faddb">Add feat</button><datalist id="featall">${SR().feats.map(f=>`<option value="${esc(f)}">`).join('')}</datalist></div>`}
/* ================= Hover info cards (builder, level-up) ================= */
const SPBLURB={Aasimar:'Mortals touched by celestial power. A spark of the heavens lets them heal with a touch and, from 3rd level, flare into radiant wings, inner light or a shroud of dread.',Changeling:'Fey shapeshifters who can change their face, voice and size at will. Many live several identities at once and read people well.',
'Custom Lineage':'A build-your-own origin for a character who doesn’t fit any listed species: pick a size, a feat and either darkvision or an extra skill.',Dragonborn:'Proud, scaled descendants of dragons. Their draconic ancestry sets a breath weapon and a damage resistance, and at 5th level they can sprout spectral wings.',
Dwarf:'Sturdy folk of mountain and stone. Exceptionally tough, hard to poison and able to sense through rock, with darkvision that reaches far.',Elf:'Graceful, long-lived people with fey blood. They don’t sleep, resist charms, and carry lineage magic as drow, high elves or wood elves.',
Gnome:'Small, quick-witted folk with sharp minds. Their cunning protects them from mental magic, and their lineage gives them illusions or tinkering tricks.',Goliath:'Towering descendants of giants. They channel a giant ancestor’s gift (cloud, fire, frost, hill, stone or storm) and can grow to Large size.',
Halfling:'Small, nimble and famously lucky. Halflings stay brave in a crisis, slip past bigger creatures and can reroll a natural 1.',Human:'Adaptable and ambitious. Humans gain an extra skill, a starting feat of their choice and Heroic Inspiration after every long rest.',
Kalashtar:'Humans joined with a spirit from the plane of dreams (Eberron). They speak mind to mind, shrug off psychic harm and are hard to rattle.',Khoravar:'The Eberron name for half-elves: people of mixed human and elf heritage. They carry fey blood, see in the dark and pick up skills quickly.',
Orc:'Strong, enduring people. An adrenaline rush lets them dash and steel themselves, and once per day they refuse to fall, staying at 1 hit point.',Shifter:'Descendants of lycanthropes (Eberron). For a short time they can shift into a more bestial self that gives temporary hit points and a beast-themed edge.',
Tiefling:'People touched by the Lower Planes. A fiendish legacy (Abyssal, Chthonic or Infernal) grants a resistance, a cantrip and more spells as they level.',Warforged:'Living constructs built for war in Eberron. Their armored bodies add to their AC, and they don’t need to eat, breathe or sleep.'};
const CLBLURB={Artificer:'An inventor who channels magic through tools and gadgets, making magic items and supporting allies. Half caster using Intelligence.',Barbarian:'A fierce warrior powered by Rage: shrugs off damage and hits hard up close. Toughest hit die in the game.',Bard:'A performer whose words and music are magic. Inspires allies, knows a bit of everything and casts spells with Charisma.',
Cleric:'A priest who channels divine power to heal, protect and smite. Full caster using Wisdom, with armor to back it up.',Druid:'A keeper of nature who casts primal magic and can Wild Shape into animals. Full caster using Wisdom.',Fighter:'A master of weapons and armor with more attacks, Second Wind and Action Surge. Simple to play and always useful.',
Monk:'A martial artist who moves fast and strikes with fists and focus points, dodging and stunning foes.',Paladin:'A holy knight bound by an oath. Heavy armor, healing hands, protective auras and divine smites.',Ranger:'A hunter and scout of the wilds. Marks prey with Hunter’s Mark, fights at range or in melee, and casts nature spells.',
Rogue:'A sneaky expert who deals Sneak Attack damage, dodges trouble and has more skills than anyone.',Sorcerer:'Born with magic in the blood. Fewer spells, but Metamagic lets them bend each one. Full caster using Charisma.',Warlock:'A caster who made a pact with a powerful patron. Few spell slots that come back on a short rest, plus Eldritch Invocations.',
Wizard:'A scholar of arcane magic with the biggest spell list, learned from a spellbook. Full caster using Intelligence.'};
const ddbLink=q=>`<a class="tipl" href="https://www.dndbeyond.com/search?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">Full description on D&amp;D Beyond ↗</a>`;
function tipHtml(kind,name){const C2=comp();let x,h='';
 if(kind==='sp'){x=fSp(name);if(!x)return'';const tr=parseFeats(x.traits);
  h=`<div class="tipk">Species · ${esc(x.src||'Homebrew')}</div><h4>${esc(x.name)}</h4><p>${esc(SPBLURB[x.name]||'')}</p><p class="tipm">${esc(x.size)} · Speed ${esc(x.speed)} ft.${x.dv?` · Darkvision ${esc(x.dv)} ft.`:''}${x.hpL?` · +${x.hpL} HP per level`:''}</p>
  <ul>${tr.map(t=>`<li><b>${esc(t.n)}</b>${t.lv>1?` <i>(level ${t.lv})</i>`:''}${t.e?`: ${esc(t.e)}`:''}</li>`).join('')}</ul>${x.choice?`<p class="tipm">Choose ${esc(x.choice.l.toLowerCase())}: ${esc(x.choice.o.join(', '))}</p>`:''}${ddbLink(x.name)}`}
 if(kind==='cls'){x=fCls(name);if(!x)return'';const f=parseFeats(x.feats).filter(t=>t.lv<=3);
  h=`<div class="tipk">Class · ${esc(x.src||'Homebrew')}</div><h4>${esc(x.name)}</h4><p>${esc(CLBLURB[x.name]||'')}</p><p class="tipm">Hit die d${esc(x.hd)} · ${esc(x.prim)} · Saves ${x.saves.map(a=>a.toUpperCase()).join(', ')}${x.caster!=='none'?` · ${{full:'Full',half:'Half',third:'Third',pact:'Pact'}[x.caster]||''} caster`:''}</p><p class="tipm">${esc(x.armor||'No armor')} · ${esc(x.weapons)}</p>
  <div class="tipk" style="margin-top:6px">Levels 1–3</div><ul>${f.map(t=>`<li><b>${esc(t.n)}</b> <i>(${t.lv})</i>: ${esc(t.e)}</li>`).join('')}</ul><p class="tipm">Subclasses: ${esc(x.subs.map(s=>s.name).join(', '))}</p>${ddbLink(x.name+' class')}`}
 if(kind==='bg'){x=fBg(name);if(!x)return'';const fd=FD(x.feat);
  h=`<div class="tipk">Background · ${esc(x.src||'Homebrew')}</div><h4>${esc(x.name)}</h4><p class="tipm">Ability scores: ${x.ab.map(a=>ABN[a]).join(', ')}</p><p class="tipm">Skills: ${esc(x.sk.join(', '))} · Tool: ${esc(x.tool)}</p><p><b>Origin feat: ${esc(x.feat)}</b>${fd?.d?` · ${esc(fd.d)}`:''}</p>${ddbLink(x.name+' background')}`}
 if(kind==='spell'){x=fSpell(name);if(!x)return'';
  h=`<div class="tipk">${x.l?SLOTN[x.l-1]+'-level spell':'Cantrip'}</div><h4>${esc(x.name)}</h4><p class="tipm">Casting time: ${esc(x.a)} · Range: ${esc(x.r)} · Components: ${esc(x.c)}${/Conc/.test(x.c)?' (concentration)':''}</p><p>${esc(x.e)}</p><p class="tipm">Classes: ${esc(x.cls.join(', '))}</p>${ddbLink(x.name+' spell')}`}
 if(kind==='feat'){const fd=FD(name);h=`<div class="tipk">Feat</div><h4>${esc(name)}</h4><p>${esc(fd?.d||'No summary in the library.')}</p>${fd?.ab?`<p class="tipm">Raises ${fd.ab.map(a=>ABN[a]).join(' or ')} by 1</p>`:''}${ddbLink(name+' feat')}`}
 return h}
const tipEl=(()=>{const d=document.createElement('div');d.id='tip';d.setAttribute('role','tooltip');d.hidden=true;document.body.appendChild(d);return d})();
let tipFor=null,tipT=null;
function showTip(el){const[k,...n]=el.dataset.info.split(':'),html=tipHtml(k,n.join(':'));if(!html)return;tipFor=el;tipEl.innerHTML=html;tipEl.hidden=false;
 const r=el.getBoundingClientRect(),w=Math.min(360,innerWidth-16);tipEl.style.width=w+'px';const th=tipEl.offsetHeight;
 let x=r.right+10;if(x+w>innerWidth-8)x=r.left-w-10;if(x<8)x=Math.max(8,Math.min(innerWidth-w-8,r.left));
 let y=r.top;if(x>=r.left&&x<r.right){y=r.bottom+8;if(y+th>innerHeight-8)y=Math.max(8,r.top-th-8)}else if(y+th>innerHeight-8)y=Math.max(8,innerHeight-th-8);
 tipEl.style.left=x+'px';tipEl.style.top=y+'px'}
function hideTip(){tipEl.hidden=true;tipFor=null}
document.addEventListener('mouseover',e=>{if(matchMedia('(hover:none)').matches)return;const el=e.target.closest('[data-info]');if(el===tipFor)return;clearTimeout(tipT);if(el)tipT=setTimeout(()=>showTip(el),250);else if(!e.target.closest('#tip'))tipT=setTimeout(hideTip,120)});
document.addEventListener('click',e=>{const ib=e.target.closest('[data-infobtn]');if(ib){e.preventDefault();e.stopPropagation();const el=ib.closest('[data-info]');if(tipFor===el)hideTip();else showTip(el);return}if(!e.target.closest('#tip'))hideTip()},true);
addEventListener('scroll',()=>{if(tipFor)hideTip()},{passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
const ib='<span class="ib" data-infobtn="1" role="button" tabindex="0" aria-label="More information">ⓘ</span>';
/* ================= Load ================= */
function goLocal(){mode='local';ME={name:'You',role:'dm'};try{const j=JSON.parse(ls.get(LK)||'null');if(j&&typeof j==='object')for(const k in j)chars[k]=fix(j[k]);const b=JSON.parse(ls.get(BK)||'null');if(b&&typeof b==='object')BREW=b;const d=JSON.parse(ls.get(DK)||'null');if(d&&d.cbt)DMS=d}catch(e){}
 if(!Object.keys(chars).length&&window.SEED_ARIA){chars.aria=fix(window.SEED_ARIA);saveLocal()}COMP=null;status('Saved in this browser only');render()}
API=(window.LEDGER_CONFIG&&window.LEDGER_CONFIG.api)||ls.get('ledger-api')||'';KEY=ls.get('ledger-key')||'';
if(!API)goLocal();else if(!KEY){mode='signin';render()}else{render();syncNow()}
setInterval(()=>{if(document.visibilityState==='visible')syncNow()},15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncNow()});

}