// Season readiness (browser + Node, pure): which saved targets and equipped items a season takes away,
// and what changed between two versions of the item catalog.
// Season facts live in data/season-rules.json (edited by hand when a season is announced); item facts come
// from the catalog, which is rebuilt from the game data (scripts/update_catalog.mjs).

const lc=s=>String(s||'').trim().toLowerCase();
const SEASON_DAY_MS=86400000;
const SEASON_CLASSES=['sorcerer','druid','barbarian','rogue','necromancer','spiritborn','paladin','warlock'];

/** Is a catalog entry (or a saved item / target that names one) a runeword? */
export function isRuneword(entry,catalog=null){
  if(!entry)return false;
  if(entry.runeword||/^runeword_/i.test(entry.key||entry.catalogKey||entry.itemId||''))return true;
  if(/runeword/i.test(entry.rarity||'')||/runeword/i.test(entry.itemType||''))return true;
  if(catalog&&entry.name){const hit=(catalog.items||[]).find(i=>lc(i.name)===lc(entry.name)&&i.runeword);if(hit)return true}
  return false;
}

/**
 * The season that matters for a character: its own season, or the next announced one (so the check shows
 * before launch). Eternal characters only see rules that list the eternal realm.
 */
export function seasonFor(rules,character,today=new Date()){
  const realm=character?.realm||'seasonal';
  const own=Number(character?.season)||null;
  const list=(rules?.seasons||[]).filter(s=>(s.realms||['seasonal']).includes(realm)).sort((a,b)=>a.season-b.season);
  if(!list.length)return null;
  const pick=list.find(s=>s.season===own)||list.find(s=>own==null||s.season>own);
  if(!pick)return null;
  const start=pick.starts?new Date(pick.starts+'T00:00:00'):null;
  const days=start?Math.ceil((start-today)/SEASON_DAY_MS):null;
  return {...pick,upcoming:own==null?days>0:pick.season>own,daysToStart:days};
}

/** Reason an item is unavailable in a season, or null. */
export function unavailableReason(season,entry,catalog=null){
  for(const rule of season?.unavailable||[]){
    if(rule.kind==='runeword'&&isRuneword(entry,catalog))return rule.reason;
    if(rule.kind==='item'&&(rule.names||[]).some(n=>lc(n)===lc(entry?.name)))return rule.reason;
  }
  return null;
}

/** Uniques the catalog offers for a slot and class that the season still allows (for "look here instead"). */
export function alternativesFor(catalog,season,{slot,classIndex=null,exclude=[],limit=6}={}){
  if(!catalog)return [];
  const family=s=>String(s||'').replace(/\d+$/,'').replace(/^offhand$/,'weapon');
  const skip=new Set(exclude.map(lc));
  // Class uniques first, then Mythics, then uniques any class can use
  const single=c=>c>0&&(c&(c-1))===0;
  const rank=i=>single(i.cls)?0:i.rarity==='Mythic'?1:2;
  const seen=new Set();
  // Season 10 "chaos armor" copies of weapon uniques (S10_..._Helm) and charm copies say nothing about this slot
  const copy=i=>/^S\d+_.+_(Helm|Chest|Gloves|Legs|Boots)$/i.test(i.key||'')||/^Talisman_Charm_Unique_/i.test(i.key||'');
  const base=n=>lc(n).replace(/\s*\(.*\)$/,'');
  return (catalog.items||[]).filter(i=>(i.rarity==='Unique'||i.rarity==='Mythic')&&family(i.slot)===family(slot)&&!copy(i)&&!/fishing/i.test(i.power||'')&&!/\(/.test(i.name)
    &&(classIndex==null||!i.cls||i.cls===255||(i.cls>>classIndex)&1)
    &&!unavailableReason(season,i,catalog)&&!skip.has(base(i.name))&&!seen.has(base(i.name))&&seen.add(base(i.name)))
    .sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name)).slice(0,limit)
    .map(i=>({name:i.name,rarity:i.rarity,typeName:i.typeName,power:i.powerRange||i.power||null}));
}

/**
 * What a season takes from a character: build targets and equipped items the season makes unavailable.
 * build is the effective (active variant) build; items the saved item records.
 * Returns null when no season rule applies.
 */
export function seasonImpact({rules,character,build,items=[],catalog=null,today=new Date()}={}){
  const season=seasonFor(rules,character,today);
  if(!season)return null;
  const classIndex=SEASON_CLASSES.indexOf(lc(character?.classId));
  const affected=[];
  for(const [slot,target] of Object.entries(build?.slots||{})){
    if(slot==='charms'||!target?.name)continue;
    const reason=unavailableReason(season,{...target,key:target.itemId},catalog);
    if(reason)affected.push({slot,where:'target',name:target.name,reason});
  }
  for(const [slot,id] of Object.entries(character?.equipment||{})){
    const item=items.find(i=>i.id===id);if(!item)continue;
    const reason=unavailableReason(season,item,catalog);
    if(reason&&!affected.some(a=>a.slot===slot&&lc(a.name)===lc(item.name)))affected.push({slot,where:'equipped',name:item.name,reason});
    else if(reason){const a=affected.find(a=>a.slot===slot&&lc(a.name)===lc(item.name));a.where='both'}
  }
  for(const a of affected)a.alternatives=alternativesFor(catalog,season,{slot:a.slot,classIndex:classIndex>=0?classIndex:null,exclude:[a.name]});
  return {season:season.season,name:season.name,patch:season.patch||null,starts:season.starts||null,upcoming:season.upcoming,daysToStart:season.daysToStart,
    status:season.status||null,affected,notes:season.notes||[],sources:season.sources||[]};
}

// ----- catalog changes between two game data versions

const catalogPowerText=i=>i.powerRange||i.power||'';
const catalogItemKey=i=>lc(i.name)+'|'+i.type;

/**
 * Differences between two item catalogs: items and aspects added or removed, unique powers and aspect texts
 * that changed, and affix roll ranges that moved. Names are what a player sees in game.
 */
export function diffCatalogs(before,after){
  const out={from:before?.gameDataVersion||null,to:after?.gameDataVersion||null,itemsAdded:[],itemsRemoved:[],powersChanged:[],aspectsAdded:[],aspectsRemoved:[],aspectsChanged:[],rangesChanged:[]};
  if(!before||!after)return out;
  const a=new Map((before.items||[]).map(i=>[catalogItemKey(i),i])),b=new Map((after.items||[]).map(i=>[catalogItemKey(i),i]));
  for(const [k,i] of b)if(!a.has(k))out.itemsAdded.push({name:i.name,rarity:i.rarity,typeName:i.typeName,power:catalogPowerText(i)||null});
  for(const [k,i] of a)if(!b.has(k))out.itemsRemoved.push({name:i.name,rarity:i.rarity,typeName:i.typeName});
  // Compare like with like: ranged text when both catalogs have it, else the plain power text
  const pick=(x,y)=>x.powerRange&&y.powerRange?[x.powerRange,y.powerRange]:[x.power||'',y.power||''];
  for(const [k,i] of b){const old=a.get(k);if(!old)continue;const [p,q]=pick(old,i);if(p!==q)out.powersChanged.push({name:i.name,typeName:i.typeName,before:p,after:q})}
  const asp=list=>new Map((list||[]).map(x=>[lc(x.name)+'|'+x.cls,x]));
  const aa=asp(before.aspects),ab=asp(after.aspects);
  if(before.aspects)for(const [k,x] of ab){const old=aa.get(k);if(!old)out.aspectsAdded.push({name:x.name,text:x.text});else if(old.text!==x.text||old.perRank!==x.perRank)out.aspectsChanged.push({name:x.name,before:old.text,after:x.text})}
  if(before.aspects)for(const [k,x] of aa)if(!ab.has(k))out.aspectsRemoved.push({name:x.name});
  const seen=new Set();
  for(const [key,x] of Object.entries(after.affixes||{})){
    const old=before.affixes?.[key];
    if(!old||old.min==null||x.min==null||(old.min===x.min&&old.max===x.max))continue;
    const id=lc(x.text||x.label);if(seen.has(id))continue;seen.add(id);
    out.rangesChanged.push({label:x.label,before:old.min+'–'+old.max+(old.unit==='%'?'%':''),after:x.min+'–'+x.max+(x.unit==='%'?'%':'')});
  }
  for(const list of Object.values(out))if(Array.isArray(list))list.sort((p,q)=>String(p.name||p.label).localeCompare(String(q.name||q.label)));
  return out;
}

/** Count of changes in a diff (0 = same game data). */
export const diffSize=d=>d?['itemsAdded','itemsRemoved','powersChanged','aspectsAdded','aspectsRemoved','aspectsChanged','rangesChanged'].reduce((n,k)=>n+(d[k]?.length||0),0):0;

/** Plain-text report of a catalog diff (used for the update pull request and the app's change log). */
export function diffReport(d,{limit=60}={}){
  const lines=['Game data '+(d.from||'?')+' → '+(d.to||'?')+': '+diffSize(d)+' changes.'];
  const section=(title,list,fmt)=>{if(!list?.length)return;lines.push('','## '+title+' ('+list.length+')');for(const x of list.slice(0,limit))lines.push('- '+fmt(x));if(list.length>limit)lines.push('- …and '+(list.length-limit)+' more')};
  section('Items removed',d.itemsRemoved,x=>x.name+' ('+x.rarity+' '+x.typeName+')');
  section('Items added',d.itemsAdded,x=>x.name+' ('+x.rarity+' '+x.typeName+')'+(x.power?': '+x.power:''));
  section('Unique powers changed',d.powersChanged,x=>x.name+' ('+x.typeName+'): '+x.before+' → '+x.after);
  section('Aspects removed',d.aspectsRemoved,x=>x.name);
  section('Aspects added',d.aspectsAdded,x=>x.name+': '+x.text);
  section('Aspects changed',d.aspectsChanged,x=>x.name+': '+x.before+' → '+x.after);
  section('Affix ranges changed (at max item power)',d.rangesChanged,x=>x.label+': '+x.before+' → '+x.after);
  return lines.join('\n');
}
