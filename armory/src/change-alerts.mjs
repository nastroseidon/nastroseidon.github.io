// Season change alerts and data freshness (browser + Node, pure).
// After each data refresh the app shows "what changed": the item catalog's diff (src/season.mjs diffCatalogs,
// stored as catalog.changes by scripts/update_catalog.mjs) plus the season's hand-written notes
// (src/season-rules.mjs). Changes that touch the player's own things (equipped items, build targets,
// stash items, Codex aspects, build skills) are flagged first as nerfed, removed, buffed or changed.
// Numbers that come from test-server (PTR) notes are marked unconfirmed until they're confirmed live.

const alertLc=s=>String(s||'').trim().toLowerCase();
const DAY=86400000;

// ---------------------------------------------------------------- direction of a change

const NUM=/\d+(?:\.\d+)?/g;
// A bigger number is worse after these words (cooldowns, costs, damage taken), unless it is a reduction
const WORSE_WHEN_HIGHER=/(cooldown|cost|damage taken|charges? needed|recharge time)[^.;]{0,24}$/i;
const WORSE_AFTER=/^[^.;\d]{0,20}(cooldown|cost|recharge)/i;
const REDUCTION=/reduc/i;

/** Classify a before → after text change as 'buff', 'nerf' or 'changed' by its first differing number. */
export function changeDirection(before,after){
  const a=[...String(before||'').matchAll(NUM)],b=[...String(after||'').matchAll(NUM)];
  for(let i=0;i<Math.min(a.length,b.length);i++){
    const x=Number(a[i][0]),y=Number(b[i][0]);
    if(x===y)continue;
    const text=String(after),end=b[i].index+b[i][0].length;
    const context=text.slice(Math.max(0,b[i].index-40),b[i].index),next=text.slice(end,end+30);
    const invert=(WORSE_WHEN_HIGHER.test(context)&&!REDUCTION.test(context))||(WORSE_AFTER.test(next)&&!REDUCTION.test(next.slice(0,30)));
    return (y>x)!==invert?'buff':'nerf';
  }
  return 'changed';
}

/** Direction of a season note: an explicit `effect`, else "from X to Y" / "Y instead of X" in its text. */
export function noteDirection(note){
  if(note?.effect)return note.effect;
  const text=typeof note==='string'?note:note?.text||'';
  let m=text.match(/from\s+(\d+(?:\.\d+)?)[^\d]{0,12}?\s+to\s+(\d+(?:\.\d+)?)/i);
  if(m)return changeDirection(m[1],m[2]);
  m=text.match(/(\d+(?:\.\d+)?)[^\d]{0,40}?\binstead of\s+(\d+(?:\.\d+)?)/i);
  if(m)return changeDirection(m[2],m[1]);
  m=text.match(/\(was\s+[^\d]*(\d+(?:\.\d+)?)/i);
  if(m){const now=text.slice(0,m.index).match(NUM);if(now)return changeDirection(m[1],now.at(-1))}
  return 'changed';
}

// ---------------------------------------------------------------- freshness

/**
 * Status of a season note's numbers. Notes taken from test-server (PTR) notes stay unconfirmed until the
 * rules file marks them confirmed, so a PTR number is never shown as final.
 * @returns {status:'confirmed'|'announced'|'unconfirmed', label, detail}
 */
export function noteStatus(note,season,{today=new Date()}={}){
  const n=typeof note==='string'?{text:note}:note||{};
  if(n.confirmed||n.source==='live'||n.source==='patch-notes')return {status:'confirmed',label:'Live',detail:'Confirmed in live patch notes.'};
  if(n.source==='ptr'){
    const start=season?.starts?new Date(season.starts+'T00:00:00'):null;
    const before=start&&today<start;
    return {status:'unconfirmed',label:'Unconfirmed · test server',
      detail:'From test-server (PTR) notes'+(n.date?' of '+n.date:'')+'. '+(before?'Numbers can change before Season '+season.season+' goes live'+(season.starts?' on '+season.starts:'')+'.':'Not yet checked against the live patch notes.')};
  }
  if(n.source==='livestream'||n.source==='announcement')return {status:'announced',label:'Announced',detail:'Announced by Blizzard'+(n.date?' on '+n.date:'')+'; details can change before launch.'};
  return {status:'announced',label:'Announced',detail:'From the season announcement.'};
}

const daysBetween=(from,to)=>Math.floor((to-from)/DAY);

/**
 * Freshness labels for the data the app shows.
 * @returns {catalog:{version,builtAt,days,stale,label}, rules:{updated,days,label}, season:{season,patch,live,label}|null}
 */
export function dataFreshness({catalog,rules,season=null,today=new Date()}={}){
  const out={catalog:null,rules:null,season:null};
  if(catalog){
    const built=catalog.builtAt?new Date(catalog.builtAt):null,days=built&&!isNaN(built)?daysBetween(built,today):null;
    out.catalog={version:catalog.gameDataVersion||null,builtAt:catalog.builtAt||null,days,stale:days!=null&&days>14,
      label:'Item data '+(catalog.gameDataVersion?'from game data '+catalog.gameDataVersion:'')+(built?' · refreshed '+built.toISOString().slice(0,10):'')};
  }
  if(rules?.updated){
    const d=new Date(rules.updated+'T00:00:00'),days=isNaN(d)?null:daysBetween(d,today);
    out.rules={updated:rules.updated,days,label:'Season facts updated '+rules.updated};
  }
  if(season){
    const live=Boolean(season.patch&&catalog?.gameDataVersion&&String(catalog.gameDataVersion).startsWith(season.patch));
    out.season={season:season.season,patch:season.patch||null,live,
      label:live?'Item data is from Season '+season.season+' ('+season.patch+').'
        :'Item data is from the game before Season '+season.season+(season.patch?' ('+season.patch+' isn’t in the game data yet)':'')+'. Item numbers update after launch.'};
  }
  return out;
}

// ---------------------------------------------------------------- what the player owns

/**
 * Names the player owns or uses, each with where it comes from. Kinds: equipped, target, stash, codex, skill.
 * Used to flag changes that matter to this character.
 */
export function ownedNames({character,build,items=[],codex=[]}={}){
  const map=new Map();
  const add=(name,where,detail)=>{const k=alertLc(name);if(!k||k.length<3)return;if(!map.has(k))map.set(k,{name:String(name).trim(),where:[]});const e=map.get(k);if(!e.where.some(w=>w.kind===where&&w.detail===detail))e.where.push({kind:where,detail})};
  const worn=new Set(Object.values(character?.equipment||{}));
  for(const [slot,id] of Object.entries(character?.equipment||{})){
    const it=items.find(i=>i.id===id);if(!it)continue;
    add(it.name,'equipped',slot);if(it.power?.name&&alertLc(it.power.name)!==alertLc(it.name))add(it.power.name,'equipped',slot);
    if(it.setName)add(it.setName,'equipped',slot);
  }
  for(const [slot,t] of Object.entries(build?.slots||{})){
    if(!t)continue;
    if(t.name)add(t.name,'target',slot);if(t.aspect)add(t.aspect,'target',slot);if(t.setName)add(t.setName,'target',slot);
  }
  const pool=character?.realm==='eternal'?'eternal':character?.realm==='seasonal'?'seasonal:'+character.season:null;
  for(const it of items){
    if(worn.has(it.id)||it.location!=='stash')continue;
    const key=it.realm==='eternal'?'eternal':it.realm==='seasonal'?'seasonal:'+it.season:null;
    if(pool&&key&&key!==pool)continue;
    add(it.name,'stash',it.slot);if(it.power?.name&&alertLc(it.power.name)!==alertLc(it.name))add(it.power.name,'stash',it.slot);
  }
  for(const a of codex)if(a.unlocked&&(!a.characterId||a.characterId===character?.id))add(a.name,'codex',null);
  for(const s of build?.skills?.entries||[])if(s.name&&Number(s.rank)>0)add(s.name,'skill',null);
  if(character?.classId)add(character.classId,'class',null);
  return map;
}

const WHERE_ORDER={equipped:0,target:1,skill:2,stash:3,codex:4,class:5};
const KIND_ORDER={removed:0,nerf:1,changed:2,buff:3,added:4};
const textMentions=(text,name)=>{const n=alertLc(name);if(!n)return false;const t=alertLc(text);const i=t.indexOf(n);if(i<0)return false;const before=t[i-1],after=t[i+n.length];return !(before&&/[a-z]/.test(before))&&!(after&&/[a-z]/.test(after))};

/**
 * Everything that changed, with the player's own things first.
 * @returns {alerts:[{id,kind,source,name,title,before,after,text,status,where:[{kind,detail}],mine}], counts:{mine,removed,nerf,buff,changed}, version, seasonName}
 *   kind: removed | nerf | buff | changed | added ; source: 'game data' | 'season notes'
 */
export function changeAlerts({changes,season=null,character,build,items=[],codex=[],today=new Date()}={}){
  const owned=ownedNames({character,build,items,codex});
  const find=name=>owned.get(alertLc(name))||null;
  const alerts=[];
  const push=a=>{a.where=a.where||[];a.mine=a.where.length>0;alerts.push(a)};
  if(changes){
    for(const i of changes.itemsRemoved||[])push({id:'ir:'+i.name,kind:'removed',source:'game data',name:i.name,title:i.name+' was removed',text:i.rarity+' '+i.typeName+' is no longer in the game data.',where:find(i.name)?.where});
    for(const i of changes.powersChanged||[])push({id:'pc:'+i.name,kind:changeDirection(i.before,i.after),source:'game data',name:i.name,title:i.name,before:i.before,after:i.after,where:find(i.name)?.where});
    for(const a of changes.aspectsRemoved||[])push({id:'ar:'+a.name,kind:'removed',source:'game data',name:a.name,title:a.name+' was removed',text:'This aspect is no longer in the game data.',where:find(a.name)?.where});
    for(const a of changes.aspectsChanged||[])push({id:'ac:'+a.name,kind:changeDirection(a.before,a.after),source:'game data',name:a.name,title:a.name,before:a.before,after:a.after,where:find(a.name)?.where});
    // Affix ranges: flag the ones on the player's equipped items or the build's targets
    const affixUse=new Map();
    for(const id of Object.values(character?.equipment||{})){const it=items.find(i=>i.id===id);for(const a of it?.affixes||[]){const k=alertLc(a.name);if(!affixUse.has(k))affixUse.set(k,[]);affixUse.get(k).push({kind:'equipped',detail:it.slot})}}
    for(const [slot,t] of Object.entries(build?.slots||{}))for(const a of t?.affixes||[]){const k=alertLc(a.name);if(!affixUse.has(k))affixUse.set(k,[]);if(!affixUse.get(k).some(w=>w.kind==='target'))affixUse.get(k).push({kind:'target',detail:slot})}
    for(const r of changes.rangesChanged||[])push({id:'rc:'+r.label,kind:changeDirection(r.before,r.after),source:'game data',name:r.label,title:r.label+' roll range',before:r.before,after:r.after,where:affixUse.get(alertLc(r.label))||[]});
    for(const i of changes.itemsAdded||[])push({id:'ia:'+i.name,kind:'added',source:'game data',name:i.name,title:i.name+' is new',text:i.rarity+' '+i.typeName+(i.power?': '+i.power:''),where:[]});
    for(const a of changes.aspectsAdded||[])push({id:'aa:'+a.name,kind:'added',source:'game data',name:a.name,title:a.name+' is new',text:a.text,where:[]});
  }
  if(season){
    (season.notes||[]).forEach((note,i)=>{
      const n=typeof note==='string'?{text:note}:note;
      const names=[...(n.mentions||[])];
      const where=[];
      for(const [k,e] of owned){if(textMentions(n.text,e.name)||names.some(m=>alertLc(m)===k))for(const w of e.where)if(!where.some(x=>x.kind===w.kind&&x.detail===w.detail))where.push({...w,name:e.name})}
      const st=noteStatus(n,season,{today});
      push({id:'sn:'+season.season+':'+i,kind:noteDirection(n),source:'season notes',name:n.mentions?.[0]||null,title:n.title||n.mentions?.[0]||'Season '+season.season+' change',text:n.text,status:st.status,statusLabel:st.label,statusDetail:st.detail,where});
    });
  }
  for(const a of alerts)a.where.sort((x,y)=>(WHERE_ORDER[x.kind]??9)-(WHERE_ORDER[y.kind]??9));
  // Mine first; inside that by how bad it is, then how directly it touches you (equipped, target, skill…), then A to Z. Everything else after, same order.
  const closest=a=>Math.min(9,...a.where.map(w=>WHERE_ORDER[w.kind]??9));
  alerts.sort((x,y)=>(y.mine-x.mine)||(KIND_ORDER[x.kind]-KIND_ORDER[y.kind])||(closest(x)-closest(y))||String(x.title).localeCompare(String(y.title),undefined,{sensitivity:'base',numeric:true}));
  const mine=alerts.filter(a=>a.mine);
  const counts={all:alerts.length,mine:mine.length,removed:mine.filter(a=>a.kind==='removed').length,nerf:mine.filter(a=>a.kind==='nerf').length,buff:mine.filter(a=>a.kind==='buff').length,changed:mine.filter(a=>a.kind==='changed').length};
  return {alerts,counts,version:changes?.to||null,from:changes?.from||null,seasonName:season?.name||null,season:season?.season??null};
}

/**
 * The key for "has the player seen this refresh": changes to the game data version or the season rules
 * produce a new key, so the alert appears once after each refresh.
 */
export function changeKey({catalog,rules}={}){
  return [catalog?.changes?.to||catalog?.gameDataVersion||'none',rules?.updated||'none'].join('|');
}

/** Days into a season after which the "What changed" card stops showing on the dashboard. */
export const CHANGES_BANNER_DAYS=7;

/**
 * Whether the dashboard's "What changed" card is still useful: before the season starts and through its
 * first week. After that the changes are old news (Nick, 2026-12-09); the next season brings the card back.
 */
export function changesBannerDue(season,{days=CHANGES_BANNER_DAYS}={}){
  if(!season||season.daysToStart==null)return true;
  return season.daysToStart>-days;
}
