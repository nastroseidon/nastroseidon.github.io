// Crafting record (0.46.0): what the player has already done to an item in game, entered on the crafting plan.
// A scan can read some of this from the tooltip (Greater Affix bullets, temper bullets, the "Imprinted:" aspect
// label) but not reliably which affix was enchanted, so each plan step can be ticked and the result typed in:
// the affix it became, the roll and its range. What the player enters is the item's truth until it changes
// again, and the plan works from it (an item keeps one enchanted affix, and only that one can be enchanted
// again). A later re-scan that disagrees with an entry is shown for confirmation, never applied silently.
// Pure functions (browser + Node).
import {affixNameMatch,affixSameStat} from './item-grade.mjs';
import {noteFormerName} from './item-match.mjs';

export const CRAFT_KINDS={
  enchant:'Enchant Item',reroll:'Affix Value Reroll',cube:'Horadric Cube',imprint:'Imprint Aspect',
  temper:'Tempering',masterwork:'Masterworking',socket:'Sockets',other:'Other change',
};
export const MAX_CRAFT_LOG=20;
export const MAX_TEMPERS=2;
export const MAX_MASTERWORK=12;

const clNow=()=>new Date().toISOString();
const clNum=v=>{if(v==null||v==='')return null;const n=Number(String(v).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/)?.[0]);return Number.isFinite(n)?n:null};
const clClean=s=>String(s??'').trim();
const clIsTemper=a=>a?.kind==='temper';
const clIsImplicit=a=>a?.kind==='implicit';
/** Affixes an enchant can touch: base affixes, not tempers or implicits. */
export const enchantable=item=>(item?.affixes||[]).map((a,i)=>({a,i})).filter(({a})=>!clIsTemper(a)&&!clIsImplicit(a));
/** The item's enchanted affix ({a, i}) or null. */
export function enchantedAffix(item){const i=(item?.affixes||[]).findIndex(a=>a?.enchanted);return i<0?null:{a:item.affixes[i],i}}

/** A number pair typed as a range: min/max kept only when both are numbers and min <= max. */
function clRangeOf(min,max){const lo=clNum(min),hi=clNum(max);return lo!=null&&hi!=null?{min:Math.min(lo,hi),max:Math.max(lo,hi)}:{min:lo,max:hi}}
function clManualAffix(base,{name,value,min,max,unit},at){
  const out={...(base||{}),name:clClean(name)||base?.name,value:clNum(value),...clRangeOf(min,max),manual:{at}};
  if(unit)out.unit=unit;else if(!out.unit)out.unit='flat';
  delete out.assumed;delete out.sourceText;
  return out;
}
// 0.80.0: also the item's own masterwork rank and socket contents (null = not recorded), so an undo restores what was
// really there instead of keeping the newer value. Logs written before 0.80.0 lack these keys.
const clSnapshot=item=>({affixes:structuredClone(item.affixes||[]),power:item.power?structuredClone(item.power):null,crafted:item.crafted?structuredClone(item.crafted):null,name:item.name??null,formerNames:item.formerNames?structuredClone(item.formerNames):null,rarity:item.rarity??null,masterwork:item.masterwork??null,sockets:item.sockets?structuredClone(item.sockets):null});

/**
 * Record one crafting step on an item. Returns a new item; throws on a change the game doesn't allow.
 * entry: {kind, stepKey, note,
 *   enchant:  from (affix index), to {name,value,min,max,unit}      one enchanted affix per item
 *   reroll / cube / other / masterwork: affixes [{index,value,min,max,name}]   values (and names) as they are now
 *   imprint:  aspect {name,description,value,min,max,unit}
 *   temper:   to {name,value,min,max,unit}, replace (affix index of a temper to overwrite, optional)
 *   masterwork: rank (0-12)
 *   socket:   done}
 */
export function recordCraft(item,entry){
  if(!item)throw new Error('Item not found');
  // Saving the same entry twice (a double tap, a retried sync) must not apply it twice
  if(entry.id&&(item.craftLog||[]).some(e=>e.id===entry.id))return item;
  const at=entry.at||clNow(),next=structuredClone(item),before=clSnapshot(item),changes=[];
  next.affixes=[...(next.affixes||[])];
  const kind=entry.kind;
  if(!CRAFT_KINDS[kind])throw new Error('Unknown crafting step');
  if(kind==='enchant'){
    const from=Number(entry.from),old=next.affixes[from];
    if(!old)throw new Error('Pick the affix you enchanted');
    if(clIsTemper(old))throw new Error('Tempered affixes can’t be enchanted');
    if(clIsImplicit(old))throw new Error('Implicit affixes can’t be enchanted');
    const was=enchantedAffix(next);
    if(was&&was.i!==from)throw new Error(was.a.name+' is already the enchanted affix: only it can be enchanted again');
    if(!clClean(entry.to?.name))throw new Error('Pick the affix it became');
    const dup=next.affixes.findIndex((a,i)=>i!==from&&!clIsTemper(a)&&affixSameStat(a,entry.to));
    if(dup>=0)throw new Error('The item already has '+next.affixes[dup].name+': an enchant can’t roll an affix twice');
    const keepFlags=affixNameMatch(old.name,entry.to.name)?old:{};
    next.affixes[from]=clManualAffix({kind:'base',greaterAffix:Boolean(keepFlags.greaterAffix)},entry.to,at);
    next.affixes[from].enchanted=true;
    changes.push(affixNameMatch(old.name,entry.to.name)?'Enchanted '+old.name+': '+clFmt(old)+' → '+clFmt(next.affixes[from]):'Enchanted '+old.name+' → '+next.affixes[from].name+' '+clFmt(next.affixes[from]));
  }else if(kind==='temper'){
    if(!clClean(entry.to?.name))throw new Error('Pick the tempered affix');
    const r=entry.replace==null||entry.replace===''?-1:Number(entry.replace);
    if(r>=0){
      if(!clIsTemper(next.affixes[r]))throw new Error('Only a tempered affix can be re-tempered');
      const old=next.affixes[r];next.affixes[r]={...clManualAffix({kind:'temper'},entry.to,at),kind:'temper'};
      changes.push('Tempered '+old.name+' → '+next.affixes[r].name+' '+clFmt(next.affixes[r]));
    }else{
      if(next.affixes.filter(clIsTemper).length>=MAX_TEMPERS)throw new Error('This item already has '+MAX_TEMPERS+' tempered affixes: pick the one you re-tempered');
      // The same tempered affix twice is a re-temper of the first, not a second slot (0.80.0): ask which one
      const same=next.affixes.findIndex(a=>clIsTemper(a)&&affixSameStat(a,entry.to));
      if(same>=0)throw new Error(next.affixes[same].name+' is already tempered on this item: pick the tempered affix you re-tempered');
      const a={...clManualAffix({kind:'temper'},entry.to,at),kind:'temper'};next.affixes.push(a);
      changes.push('Tempered '+a.name+' '+clFmt(a));
    }
  }else if(kind==='imprint'){
    const p=entry.aspect||{};
    if(!clClean(p.name)&&!clClean(p.description))throw new Error('Pick the aspect you imprinted');
    const old=next.power||{};
    next.power={...old,name:clClean(p.name)||old.name||null,description:clClean(p.description)||(clClean(p.name)&&clClean(p.name)!==old.name?'':old.description||''),value:clNum(p.value),...clRangeOf(p.min,p.max),unit:p.unit||old.unit||'%',imprinted:true,manual:{at}};
    delete next.power.assumed;
    if(/rare/i.test(next.rarity||''))next.rarity='Legendary';
    const newName=clClean(entry.newName);
    if(newName&&clClean(newName).toLowerCase()!==clClean(next.name).toLowerCase()){const was=next.name;next.name=newName;noteFormerName(next,was,at);changes.push('Renamed '+was+' → '+newName)}
    changes.push('Imprinted '+(next.power.name||'aspect')+(next.power.value!=null?' '+next.power.value+(next.power.unit&&next.power.unit!=='flat'?next.power.unit.replace(/\[.\]/,''):''):'')+(old.name&&old.name!==next.power.name?' (was '+old.name+')':''));
  }
  if(['reroll','cube','other','masterwork'].includes(kind)||(entry.affixes&&kind!=='enchant'&&kind!=='temper')){
    for(const u of entry.affixes||[]){
      const i=Number(u.index),old=next.affixes[i];if(!old)continue;
      const name=clClean(u.name)||old.name,val=clNum(u.value),rg=clRangeOf(u.min??old.min,u.max??old.max);
      if(name===old.name&&val===clNum(old.value)&&rg.min===clNum(old.min)&&rg.max===clNum(old.max))continue;
      next.affixes[i]={...clManualAffix(old,{name,value:u.value,min:rg.min,max:rg.max,unit:u.unit||old.unit},at)};
      changes.push(name===old.name?name+' '+clFmt(old)+' → '+clFmt(next.affixes[i]):old.name+' → '+name+' '+clFmt(next.affixes[i]));
    }
  }
  next.crafted={...(next.crafted||{})};
  if(kind==='masterwork'){
    const rank=Math.max(0,Math.min(MAX_MASTERWORK,Math.round(clNum(entry.rank)??MAX_MASTERWORK)));
    next.crafted.masterwork={rank,at};next.masterwork=rank;
    changes.unshift('Masterwork rank '+rank+' of '+MAX_MASTERWORK);
  }
  if(kind==='socket'){
    // Only record what was actually seen: no contents given means unknown, never "empty"
    const known=Array.isArray(entry.sockets);
    next.crafted.sockets={at,contentsKnown:known};
    if(known)next.sockets=structuredClone(entry.sockets);
    changes.push('Sockets done');
  }
  if(kind==='reroll'||kind==='cube')next.crafted[kind]={at};
  if(!changes.length)changes.push('Marked done, nothing changed');
  next.craftLog=[{id:entry.id||'c-'+Date.parse(at)+'-'+Math.random().toString(36).slice(2,7),at,kind,stepKey:entry.stepKey||kind,label:entry.label||CRAFT_KINDS[kind],changes,before},...(next.craftLog||[])].slice(0,MAX_CRAFT_LOG);
  next.manualEditedAt=at;next.updatedAt=at;
  return next;
}

/** Take back the newest crafting record: the item goes back to how it was before it. */
export function undoLastCraft(item){
  const [last,...rest]=item?.craftLog||[];
  if(!last)throw new Error('Nothing recorded to undo');
  const next=structuredClone(item);
  next.affixes=structuredClone(last.before.affixes||[]);
  if(last.before.power)next.power=structuredClone(last.before.power);else delete next.power;
  if(last.before.crafted)next.crafted=structuredClone(last.before.crafted);else delete next.crafted;
  if(last.before.rarity)next.rarity=last.before.rarity;
  if(last.before.name)next.name=last.before.name;
  if(last.before.formerNames)next.formerNames=structuredClone(last.before.formerNames);else delete next.formerNames;
  const b=last.before;
  if('masterwork' in b){if(b.masterwork==null)delete next.masterwork;else next.masterwork=b.masterwork}
  else if(last.kind==='masterwork'){const r=b.crafted?.masterwork?.rank;if(r!=null)next.masterwork=r;else delete next.masterwork} // log from before 0.80.0
  if('sockets' in b){if(b.sockets==null)delete next.sockets;else next.sockets=structuredClone(b.sockets)}
  next.craftLog=rest;next.updatedAt=clNow();
  next.manualEditedAt=rest[0]?.at||null;
  return next;
}

// Which parts of an item a crafting entry changed: affix positions, aspect, rarity and the crafted flags.
const clSlots=(a,b)=>{
  const out=new Set(),n=Math.max((a.affixes||[]).length,(b.affixes||[]).length),j=v=>JSON.stringify(v??null);
  for(let i=0;i<n;i++)if(j(a.affixes?.[i])!==j(b.affixes?.[i]))out.add('a:'+i);
  if(j(a.power)!==j(b.power))out.add('power');
  if(j(a.rarity)!==j(b.rarity))out.add('rarity');
  if(j(a.name)!==j(b.name))out.add('name');
  for(const k of new Set([...Object.keys(a.crafted||{}),...Object.keys(b.crafted||{})]))if(j(a.crafted?.[k])!==j(b.crafted?.[k]))out.add('c:'+k);
  return out;
};
function clSetSlot(t,slot,from){
  if(slot.startsWith('a:')){const i=Number(slot.slice(2));t.affixes=[...(t.affixes||[])];if(from.affixes?.[i]!==undefined)t.affixes[i]=structuredClone(from.affixes[i]);else if(i<t.affixes.length)t.affixes.splice(i,1)}
  else if(slot==='power'){if(from.power)t.power=structuredClone(from.power);else t.power=null}
  else if(slot==='rarity'){if(from.rarity)t.rarity=from.rarity}
  else if(slot==='name'){if(from.name)t.name=from.name;if(from.formerNames)t.formerNames=structuredClone(from.formerNames);else delete t.formerNames}
  else{const k=slot.slice(2);t.crafted={...(t.crafted||{})};if(from.crafted?.[k]!==undefined)t.crafted[k]=structuredClone(from.crafted[k]);else delete t.crafted[k]
    if(k==='sockets'){if(from.sockets!=null)t.sockets=structuredClone(from.sockets);else delete t.sockets}}
}
/**
 * Untick any entry in the crafting record (0.59.0): that step's changes (the roll/range it recorded, the affix
 * it swapped, the aspect, masterwork rank, tempers) go back to how they were before it; everything else stays.
 * A newer entry that built on the same affix/aspect (or came after an added temper) is undone with it, since
 * its result depended on this one. Returns {item, undone: [labels removed]}.
 */
export function uncheckCraft(item,id){
  const log=item?.craftLog||[],idx=log.findIndex(e=>e.id===id);
  if(idx<0)throw new Error('That entry is not in the record any more');
  const snap=clSnapshot(item);
  const after=j=>j===0?snap:log[j-1].before;
  const diffs=log.map((e,j)=>clSlots(e.before,after(j)));
  const remove=new Set([idx]),slots=new Set(diffs[idx]);
  const grows=j=>(after(j).affixes||[]).length>(log[j].before.affixes||[]).length;
  let again=true;
  while(again){again=false;
    for(let j=idx-1;j>=0;j--){
      if(remove.has(j))continue;
      const dep=[...diffs[j]].some(s=>slots.has(s))||[...remove].some(r=>r>j&&grows(r));
      if(dep){remove.add(j);diffs[j].forEach(s=>slots.add(s));again=true}
    }
  }
  const next=structuredClone(item);
  for(const j of [...remove].sort((a,b)=>a-b)){ // newest first
    const order=[...diffs[j]].sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
    for(const s of order)clSetSlot(next,s,log[j].before);
  }
  next.craftLog=log.filter((_,j)=>!remove.has(j)).map(e=>{
    const b=structuredClone(e.before);
    for(const s of slots)clSetSlot(b,s,next);
    return {...e,before:b};
  });
  if(slots.has('c:masterwork')){if(next.crafted?.masterwork)next.masterwork=next.crafted.masterwork.rank;else delete next.masterwork}
  next.updatedAt=clNow();next.manualEditedAt=next.craftLog[0]?.at||null;
  return {item:next,undone:[...remove].sort((a,b)=>a-b).map(j=>log[j].label||CRAFT_KINDS[log[j].kind])};
}

/**
 * Mark which affix is the enchanted one without changing any value (the enchant happened before the record).
 * index null clears the mark.
 */
export function markEnchanted(item,index){
  const next=structuredClone(item);
  next.affixes=(next.affixes||[]).map((a,i)=>{const o={...a};if(i===Number(index)&&index!==null&&index!==''){if(clIsTemper(a))throw new Error('Tempered affixes can’t be enchanted');o.enchanted=true;o.manual={...(a.manual||{}),at:clNow()}}else delete o.enchanted;return o});
  next.manualEditedAt=clNow();
  return next;
}

/**
 * Keep the crafting flags an edit of the affix lines would lose: lines are matched to the old affixes by name
 * (then by position), so enchanted, tempered, Greater Affix and implicit marks stay on their lines.
 * enchantedName: the name picked as the enchanted affix ('' none, undefined = keep / work it out).
 * Exactly one affix renamed and none marked before: that new one is taken as the enchant (what an Occultist
 * enchant does), and `guessedEnchant` names it so the screen can say so.
 */
export function mergeEditedAffixes(oldAffixes,lines,{enchantedName}={}){
  const old=oldAffixes||[],used=new Set(),at=clNow();
  const out=lines.map((l,pos)=>{
    let i=old.findIndex((o,k)=>!used.has(k)&&o.name===l.name);
    if(i<0)i=old.findIndex((o,k)=>!used.has(k)&&affixNameMatch(o.name,l.name));
    if(i>=0){used.add(i);const o=old[i],same=clNum(o.value)===clNum(l.value)&&clNum(o.min)===clNum(l.min)&&clNum(o.max)===clNum(l.max);
      return {...o,name:l.name,value:l.value,min:l.min,max:l.max,...(same?{}:{manual:{at},sourceStatus:'manual correction'})}}
    return {...l,kind:'base',manual:{at},sourceStatus:'manual correction',_new:pos};
  });
  const removed=old.filter((_,k)=>!used.has(k)),added=out.filter(a=>a._new!=null);
  let guessedEnchant=null;
  if(enchantedName!==undefined){
    for(const a of out)delete a.enchanted;
    const pick=enchantedName&&out.find(a=>a.name===enchantedName&&!clIsTemper(a));
    if(pick)pick.enchanted=true;
  }else if(!out.some(a=>a.enchanted)&&removed.length===1&&added.length===1&&!clIsTemper(removed[0])&&!clIsImplicit(removed[0])){
    added[0].enchanted=true;guessedEnchant=added[0].name;
  }else if(removed.some(a=>a.enchanted)&&added.length===1){added[0].enchanted=true}
  for(const a of out)delete a._new;
  return {affixes:out,guessedEnchant};
}

/**
 * Where a re-scan disagrees with what the player entered by hand since the last scan.
 * @returns [{name, manual, scanned, kind:'value'|'missing'|'enchanted'|'power'}]
 */
export function manualConflicts(saved,scanned){
  const out=[];
  if(!saved||!scanned)return out;
  const list=scanned.affixes||[],used=new Set();
  const findScan=a=>{const i=list.findIndex((s,k)=>!used.has(k)&&affixNameMatch(s.name,a.name));if(i>=0)used.add(i);return i<0?null:list[i]};
  for(const a of saved.affixes||[]){
    if(!a.manual)continue;
    const s=findScan(a);
    if(!s){out.push({name:a.name,manual:clFmt(a),scanned:'not on the scan',kind:'missing'});continue}
    if(clNum(s.value)!=null&&clNum(a.value)!=null&&Math.abs(clNum(s.value)-clNum(a.value))>1e-9)out.push({name:a.name,manual:clFmt(a),scanned:clFmt(s),kind:'value'});
    if(a.enchanted&&list.some(x=>x.enchanted&&!affixNameMatch(x.name,a.name)))out.push({name:a.name,manual:'enchanted',scanned:'scan marks '+list.find(x=>x.enchanted).name+' as enchanted',kind:'enchanted'});
  }
  const p=saved.power,q=scanned.power;
  if(p?.manual&&q&&(q.name||q.description)){
    const pn=String(p.name||'').toLowerCase(),qn=String(q.name||'').toLowerCase();
    if(qn&&pn&&qn!==pn)out.push({name:'Aspect',manual:p.name,scanned:q.name,kind:'power'});
    else if(clNum(q.value)!=null&&clNum(p.value)!=null&&clNum(q.value)!==clNum(p.value))out.push({name:p.name||'Aspect',manual:String(p.value),scanned:String(q.value),kind:'power'});
  }
  return out;
}

/**
 * The scanned item with the player's own entries put back where the scan disagrees (the "keep my entries"
 * answer to manualConflicts). Flags the tooltip doesn't show (enchanted) always carry over.
 */
export function keepManualEntries(saved,scanned){
  const next=structuredClone(scanned),list=next.affixes||[],used=new Set();
  for(const a of saved?.affixes||[]){
    const i=list.findIndex((s,k)=>!used.has(k)&&affixNameMatch(s.name,a.name));
    if(i>=0)used.add(i);
    if(!a.manual)continue;
    if(i>=0)list[i]={...list[i],value:a.value,min:a.min??list[i].min,max:a.max??list[i].max,manual:a.manual,...(a.enchanted?{enchanted:true}:{})};
    else list.push(structuredClone(a));
  }
  if(clA1(saved?.power))next.power={...(next.power||{}),...structuredClone(saved.power)};
  next.affixes=list;
  return next;
}
const clA1=p=>Boolean(p?.manual);

function clFmt(a){
  if(!a)return '—';
  if(a.value==null||a.value==='')return 'not read';
  const u=a.unit&&a.unit!=='flat'?String(a.unit).replace(/\[.\]/,''):'';
  return a.value+u+(a.min!=null&&a.max!=null?' ['+a.min+' - '+a.max+']':'');
}
export const craftValueText=clFmt;

/** Plain lines for the item's crafting record, newest first. */
export function craftLogLines(item){
  return (item?.craftLog||[]).map(e=>({id:e.id,at:e.at,label:e.label||CRAFT_KINDS[e.kind]||e.kind,changes:e.changes||[]}));
}
