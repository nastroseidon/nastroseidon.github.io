// Item catalog lookups for scanning and manual entry: find a game item by (possibly misread) name,
// fill in what the game fixes for that item, and list the affixes an item type can roll for a class.

import {readValue,textSimilarity} from './item-ocr.mjs';

const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[’`]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();

/** Similarity 0..1 from edit distance (tolerates OCR slips such as rn/m, l/I, missing apostrophes). */
export function similarity(a,b){
  a=norm(a);b=norm(b);
  if(!a||!b)return 0;if(a===b)return 1;
  const m=a.length,n=b.length;let prev=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){const cur=[i];for(let j=1;j<=n;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}
  return 1-prev[n]/Math.max(m,n);
}

const usable=(mask,classIndex)=>classIndex==null||!mask||mask===255||Boolean(mask&(1<<classIndex));

/** Search catalog items by name for a dropdown: prefix and word matches first. */
export function searchItems(catalog,query,{classIndex=null,slot=null,limit=20}={}){
  const q=norm(query);if(!catalog||!q)return [];
  const scored=[];
  for(const item of catalog.items||[]){
    if(!usable(item.cls,classIndex))continue;
    const name=norm(item.name);
    let score=name.startsWith(q)?3:name.split(' ').some(w=>w.startsWith(q))?2:name.includes(q)?1:0;
    if(!score)continue;
    if(slot&&slotFamily(item.slot)===slotFamily(slot))score+=0.5;
    scored.push({item,score});
  }
  const seen=new Set();
  return scored.sort((a,b)=>b.score-a.score||a.item.name.localeCompare(b.item.name)).map(s=>s.item).filter(i=>!seen.has(i.name)&&seen.add(i.name)).slice(0,limit);
}

const slotFamily=s=>String(s||'').replace(/\d+$/,'');

// OCR mixes up a few glyphs in the all-caps item titles (0/O, 1/l/I, rn/m, vv/w, 5/S). Fold them the same way on
// both sides before comparing, so "BL00D M00N BREECHES" and "Arnulet of Dark Ornens" still find their item.
const ocrFold=s=>norm(s).replace(/0/g,'o').replace(/[1|!]/g,'l').replace(/rn/g,'m').replace(/vv/g,'w').replace(/5/g,'s');
const RARITY_TAIL=/\s+(?:(?:ancestral|sacred)\s+)?(?:unique|mythic|legendary|set|rare|magic)\b.*$/i;
/** The title alone: no "(Crucible)" style tag, and no "Unique Helm" type line run onto the name. */
export function titleOnly(name){
  const t=String(name||'').replace(/\([^)]*\)/g,' ').replace(/\s+/g,' ').trim();
  const cut=t.replace(RARITY_TAIL,'').trim();
  return cut&&cut.split(' ').length>=1?cut:t;
}
const PLAIN_RARITY=/^(legendary|rare|magic|common)$/i;
/** Only Unique, Mythic and Set items are in the item list; legendaries and rares have no fixed affixes. */
export function catalogRarity(rarity){return /unique|mythic|set/i.test(rarity||'')}
/** Name score 0..1 for a scanned title against a catalog name: whole name, title alone, OCR-folded. */
function nameScore(read,itemName){
  const a=titleOnly(read),b=titleOnly(itemName);
  const whole=similarity(read,itemName);
  let s=Math.max(whole,similarity(a,b)-0.005,similarity(ocrFold(a),ocrFold(b))-0.01);
  // A title that wrapped onto two lines can come back as its first line only ("Ahavarion, Spear of"):
  // a read of 2+ words / 8+ letters that starts the catalog name counts as a strong (not perfect) match
  const fa=ocrFold(a),fb=ocrFold(b);
  if(s<0.86&&fa.length>=8&&fa.split(' ').length>=2&&fb.length>fa.length){
    const head=fb.slice(0,fa.length);
    if(fb[fa.length]===' '&&similarity(fa,head)>=0.9)s=Math.max(s,0.86);
  }
  return s;
}

/**
 * Best catalog item for a scanned name; null when nothing is close enough. rarity: what the tooltip says;
 * a plain Legendary / Rare is never a catalog item, so for those only an exact name counts (a misread rarity).
 */
export function matchItemName(catalog,name,{classIndex=null,slot=null,itemType=null,rarity=null,threshold=0.82}={}){
  if(!catalog||!norm(name))return null;
  if(rarity&&PLAIN_RARITY.test(rarity))threshold=Math.max(threshold,0.97);
  // One unique can exist on several weapon types (Insight: Staff, Bow, Two-Handed Scythe…): prefer the type that was read
  const readType=itemType?resolveTypeName(catalog,itemType):null;
  let best=null,second=null;
  for(const item of catalog.items||[]){
    let s=nameScore(name,item.name);
    if(s<threshold-0.1)continue;
    if(!usable(item.cls,classIndex))s-=0.05;
    if(slot&&slotFamily(item.slot)===slotFamily(slot))s+=0.02;
    if(readType&&norm(item.typeName)===norm(readType))s+=0.01;
    // "Azurewrath" and "Azurewrath (Crucible)" are the same title: only a different title is a rival
    const differs=other=>norm(titleOnly(other.item.name))!==norm(titleOnly(item.name));
    if(!best||s>best.score){if(best&&differs(best))second=best;best={item,score:s}}
    else if(differs(best)&&(!second||s>second.score))second={item,score:s};
  }
  if(!best||best.score<threshold)return null;
  // Two different items about as close (a short or wrapped title): don't guess
  if(best.score<0.95&&second&&best.score-second.score<0.04)return null;
  return {...best.item,matchScore:Math.min(1,Math.round(best.score*100)/100)};
}

/** Catalog types for a slot (for the item type dropdown). */
export function typesForSlot(catalog,slot){
  const fam=slotFamily(slot);
  return (catalog?.types||[]).filter(t=>slotFamily(t.slot)===fam||(fam==='ring'&&t.slot==='ring1')||(fam==='charm'&&t.slot==='charm1'));
}
export function typeByName(catalog,typeName,slot=null){
  const all=(catalog?.types||[]).filter(t=>norm(t.typeName)===norm(typeName));
  return all.find(t=>slotFamily(t.slot)===slotFamily(slot))||all[0]||null;
}

/**
 * Affix labels an item type can roll for a class (unique labels, sorted). Legendaries can also be Horadric
 * (Season 16+): they carry one Talisman set line, labelled "<Set>: <stat>"; pass horadric:false to leave those out.
 */
export function affixChoices(catalog,type,classIndex=null,{horadric=true}={}){
  const keys=[...(catalog?.pools?.[type]||[]),...(horadric?catalog?.horadricPools?.[type]||[]:[])];
  const labels=new Set();
  for(const k of keys){const a=catalog.affixes[k];if(a&&usable(a.cls,classIndex))labels.add(a.label)}
  return [...labels].sort((a,b)=>a.localeCompare(b));
}

/** The Talisman set names that Horadric lines belong to. */
export function horadricSetNames(catalog){
  return [...new Set(Object.values(catalog?.affixes||{}).filter(a=>a.horadric&&a.set).map(a=>a.set))];
}

/**
 * A Horadric line is printed as "Sescheron's Fury:" over "+7% Maximum Life"; OCR can return that as two rows.
 * Join a row that is only a set name onto the row after it, and tag rows that are Horadric lines with their set.
 */
export function joinHoradricLines(affixes,catalog){
  const sets=horadricSetNames(catalog);if(!sets.length)return affixes||[];
  const setOf=t=>{const n=norm(String(t||'').replace(/:\s*$/,''));if(!n)return null;let best=null;for(const s of sets){const v=similarity(n,s);if(v>=0.82&&(!best||v>best.v))best={s,v}}return best?.s||null};
  const out=[];
  for(let i=0;i<(affixes||[]).length;i++){
    const a=affixes[i],next=affixes[i+1];
    const lone=a&&a.kind!=='temper'&&a.value==null&&setOf(a.name);
    if(lone&&next&&next.kind!=='temper'&&next.name&&!setOf(next.name.split(':')[0])){out.push({...next,name:lone+': '+next.name,horadric:lone,kind:'horadric'});i++;continue}
    const head=a?.name?.includes(':')?setOf(a.name.split(':')[0]):null;
    out.push(head?{...a,name:head+': '+a.name.split(':').slice(1).join(':').trim(),horadric:head,kind:'horadric'}:a);
  }
  return out;
}

/** The Codex aspect whose text reads most like this sentence, with its similarity (numbers ignored). */
export function closestAspect(catalog,text){
  let best=null;
  for(const a of catalog?.aspects||[]){if(!a.text)continue;const s=textSimilarity(text,a.text);if(!best||s>best.similarity)best={aspect:a,similarity:s}}
  return best;
}
const ASPECT_TEXT_MATCH=0.75;
/**
 * Aspect lines are never affixes. A reader can still put one in the affix list (a star bullet or the gold
 * colour not seen, or an older reading): a row that reads like a Codex aspect becomes the item's aspect
 * ("You deal 102%[x] [80 - 110]% increased Non-Physical damage ..." is Neurotoxic Aspect). A Horadric item's
 * Talisman set line read as an aspect ("Sescheron's Fury: +7% Maximum Life") goes back to its own row.
 */
export function separateAspects(item,catalog){
  const out=structuredClone(item||{});
  const asPower=text=>{const v=readValue(text);return {name:null,description:String(text).replace(/\s+/g,' ').trim(),value:v.value,unit:v.unit,min:v.min,max:v.max}};
  const keep=[],moved=[];
  for(const a of out.affixes||[]){
    const text=a.sourceText||a.name||'';
    const words=text.split(/\s+/).filter(Boolean).length;
    if(!a.fixed&&a.kind!=='temper'&&a.kind!=='horadric'&&words>=8&&(closestAspect(catalog,text)?.similarity||0)>=ASPECT_TEXT_MATCH)moved.push(asPower(text));
    else keep.push(a);
  }
  out.affixes=keep;
  if(moved.length){
    if(!out.power?.description)out.power={...(out.power||{}),...moved.shift(),name:out.power?.name||null};
    if(moved.length)out.extraPowers=[...(out.extraPowers||[]),...moved];
  }
  // Talisman set lines that came out as aspects
  const sets=horadricSetNames(catalog);
  const setLine=p=>{const m=String(p?.description||'').match(/^([^:\d]{3,40}):\s*(.+)$/);if(!m)return null;const set=sets.find(s=>similarity(m[1],s)>=0.82);return set?{set,stat:m[2]}:null};
  const extra=[];
  for(const p of [out.power,...(out.extraPowers||[])]){
    const hit=p&&setLine(p);
    if(!hit){if(p&&p!==out.power)extra.push(p);continue}
    const v=readValue(hit.stat);
    out.affixes.push({name:hit.set+': '+v.name,value:v.value,unit:v.unit,min:v.min,max:v.max,kind:'horadric',horadric:hit.set,greaterAffix:false,sourceText:p.description});
    if(p===out.power)out.power=null;
  }
  if(!out.power&&extra.length)out.power={name:null,...extra.shift()};
  if(extra.length)out.extraPowers=extra;else delete out.extraPowers;
  return out;
}

/** Snap an OCR'd affix name to the closest legal label. */
export function snapAffixName(name,labels,threshold=0.78){
  let best=null;
  for(const l of labels){const s=similarity(name,l);if(!best||s>best.s)best={l,s}}
  return best&&best.s>=threshold?best.l:null;
}

/** OCR sometimes leaves a wrapped roll range in the affix name ("Cold Resistance [1,800 2.274"). */
export function cleanRangeTail(a){
  const m=String(a.name||'').match(/^(.*?[A-Za-z%)])\s*[\[(]\s*([\d.,\s|-]+?)\s*[\])]?\s*$/);
  if(!m)return a;
  const nums=m[2].replace(/(\d)[.,](\d{3})(?!\d)/g,'$1$2').match(/\d+(?:\.\d+)?/g)?.map(Number)||[];
  const out={...a,name:m[1].trim(),snappedFrom:a.name};
  if(a.min==null&&a.max==null&&nums.length===2&&nums[0]<=nums[1]&&(a.value==null||a.value>=nums[0]&&a.value<=nums[1])){out.min=nums[0];out.max=nums[1]}
  return out;
}

/** The catalog type name in an OCR'd type line ("Two-Handed il Scythe" -> "Two-Handed Scythe"): the longest whose words all appear. */
export function resolveTypeName(catalog,itemType){
  const words=new Set(norm(itemType).split(' ').filter(Boolean));if(!words.size)return null;
  let best=null;
  for(const t of catalog?.types||[]){const tw=norm(t.typeName).split(' ');if(tw.every(w=>words.has(w))&&(!best||tw.length>best.n))best={name:t.typeName,n:tw.length}}
  return best?.name||null;
}

/**
 * When the name is too damaged to match on its own, use what the tooltip's type line says
 * (e.g. "Unique Pants") to narrow the candidates, then compare words.
 */
export function identifyItem(catalog,{name,rarity,itemType,slot,classIndex=null,affixes=[],power=null}={}){
  if(!catalog)return null;
  // Legendaries and rares are never in the list. An unread rarity ("Unknown") can still be a unique: then only
  // its fixed affixes or its unique power can identify it, not a loose name.
  const known=/unique|mythic/i.test(rarity||''),unknown=!rarity||/^unknown$/i.test(rarity);
  if(!known&&!unknown)return null;
  if(/^unidentified item$/i.test(name||''))name='';
  const fam=slotFamily(slot),typeName=resolveTypeName(catalog,itemType);
  const pool=(catalog.items||[]).filter(i=>/unique|mythic/i.test(i.rarity)&&(!known||i.rarity.toLowerCase()===String(rarity).toLowerCase())&&usable(i.cls,classIndex)&&(typeName?norm(i.typeName)===norm(typeName):!fam||slotFamily(i.slot)===fam));
  if(!pool.length)return null;
  const words=ocrFold(titleOnly(name)).split(' ').filter(w=>w.length>=3);
  const score=i=>{if(!words.length)return 0;const target=ocrFold(titleOnly(i.name)).split(' ').filter(w=>w.length>=3);if(!target.length)return 0;
    return target.reduce((sum,t)=>sum+Math.max(0,...words.map(w=>similarity(w,t))),0)/target.length};
  // Fixed affixes are a fingerprint: when the title wasn't read, the unique whose own affixes are on the item
  const read=(affixes||[]).map(a=>a?.name).filter(Boolean);
  const prints=i=>{const fixed=(i.fixed||[]).map(k=>catalog.affixes?.[k]?.label).filter(Boolean);if(fixed.length<2||!read.length)return 0;
    return fixed.filter(l=>read.some(r=>similarity(r,l)>=0.8)).length/fixed.length};
  // So is the unique power: its sentence is the same on every copy (numbers aside)
  const powerText=[power?.description,...(affixes||[]).filter(a=>a?.name&&a.name.split(' ').length>6).map(a=>a.name)].filter(Boolean).join(' ');
  const powerPrint=i=>i.power&&powerText&&powerText.split(' ').length>=6?textSimilarity(powerText,i.power):0;
  const ranked=pool.map(i=>{
    const n=known?Math.max(score(i),name?nameScore(name,i.name):0):0,f=prints(i)*0.9,p=powerPrint(i)>=0.7?Math.min(0.95,powerPrint(i)):0;
    const s=Math.max(n,f,p);return {i,s,by:s===n?'type line':s===f?'fixed affixes':'unique power'};
  }).sort((a,b)=>b.s-a.s);
  const [best,second]=ranked;
  if(best.s>=0.6&&(!second||norm(titleOnly(second.i.name))===norm(titleOnly(best.i.name))||best.s-second.s>=0.15))return {...best.i,matchScore:Math.round(best.s*100)/100,matchedBy:best.by};
  return null;
}

/**
 * Apply a catalog item to a scanned/manual item: name, rarity, slot, type, fixed affixes (keeping any
 * values already read), snapped affix names, power text. Returns a new item; the input is not changed.
 */
export function applyCatalogItem(item,entry,catalog,{classIndex=null}={}){
  const out=structuredClone(item||{});
  out.name=entry.name;out.rarity=entry.rarity;out.itemType=entry.typeName;out.catalogKey=entry.key;
  if(!out.slot||slotFamily(out.slot)!==slotFamily(entry.slot))out.slot=entry.slot;
  const fixedLabels=(entry.fixed||[]).map(k=>catalog.affixes[k]?.label).filter(Boolean);
  const implicitLabels=(entry.implicits||[]).map(k=>catalog.affixes[k]?.label).filter(Boolean);
  const pool=affixChoices(catalog,entry.type,classIndex,{horadric:false});
  let read=[...(out.affixes||[])];
  // A sentence matching the unique power is the power, not an affix
  if(entry.power){
    const powerWords=new Set(norm(entry.power).split(' '));
    const overlap=t=>{const w=norm(t).split(' ').filter(x=>x&&!/^\d/.test(x));return w.length?w.filter(x=>powerWords.has(x)).length/w.length:0};
    const lineText=a=>a.name.includes('#')&&a.value!=null?a.name.replace('#',a.value+(a.unit&&a.unit!=='flat'?a.unit.replace('[x]',''):'')):a.name;
    const powerish=read.filter(a=>a.name&&a.name.split(' ').length>6&&overlap(a.name)>=0.6);
    if(powerish.length){
      read=read.filter(a=>!powerish.includes(a));
      const lead=powerish.map(lineText).join(' '),existing=out.power?.description||'';
      out.power={...(out.power||{}),description:existing&&!existing.includes(lead)?lead+' '+existing:existing||lead};
    }
  }
  const take=(label,kind)=>{
    const i=read.findIndex(a=>similarity(a.name,label)>=0.75);
    const found=i>=0?read.splice(i,1)[0]:null;
    return {...(found||{value:null,unit:'flat'}),name:label,kind,fixed:true};
  };
  const implicits=implicitLabels.map(l=>take(l,'implicit'));
  const fixed=fixedLabels.map(l=>take(l,'base'));
  const rest=read.map(a=>{
    if(a.kind==='temper')return a;
    a=cleanRangeTail(a);
    const snapped=snapAffixName(a.name,pool);
    return snapped&&snapped!==a.name?{...a,name:snapped,snappedFrom:a.snappedFrom||a.name}:a;
  });
  out.affixes=[...implicits,...fixed,...rest];
  const free=Math.max(0,entry.affixCount-fixed.length),rolled=rest.filter(a=>a.kind!=='temper'&&a.kind!=='implicit'&&a.kind!=='horadric').length;
  for(let i=rolled;i<free;i++)out.affixes.push({name:'',value:null,unit:'flat',kind:'base'});
  if(entry.power){
    out.power={...(out.power||{}),name:entry.rarity==='Unique'||entry.rarity==='Mythic'?entry.name:out.power?.name||null};
    out.power.description||=entry.power;
    out.power.template=entry.power;
  }
  out.catalogMatch={key:entry.key,name:entry.name,affixCount:entry.affixCount,fixed:fixedLabels,lootSource:entry.lootSource||null,score:entry.matchScore??null};
  return fillCatalogRanges(out,catalog,[...(entry.implicits||[]),...(entry.fixed||[]),...(catalog.pools?.[entry.type]||[])]);
}

/**
 * Fill missing [min-max] ranges from the catalog's game-data ranges. The catalog quotes ranges at the
 * highest item power (catalog.rangePower), so only items at that power get them; lower items keep unknown
 * ranges rather than a wrong one. keys: the catalog affix keys this item can carry (fixed + type pool).
 */
export function fillCatalogRanges(item,catalog,keys){
  const power=Number(item?.itemPower),top=Number(catalog?.rangePower);
  if(!top||!(power>=top))return item;
  const byLabel=new Map();
  for(const k of keys||[]){const a=catalog.affixes?.[k];if(a?.min!=null&&!byLabel.has(norm(a.label)))byLabel.set(norm(a.label),a)}
  item.affixes=(item.affixes||[]).map(x=>{
    if(!x.name||x.kind==='temper'||(x.min!=null&&x.max!=null))return x;
    const a=byLabel.get(norm(x.name));
    return a&&a.max>a.min?{...x,min:a.min,max:a.max,rangeSource:'game data'}:x;
  });
  return item;
}

/** Every affix label a class can roll on any item type (for tempers and items with no type chosen). */
export function allAffixChoices(catalog,classIndex=null){
  const labels=new Set();
  for(const keys of [...Object.values(catalog?.pools||{}),...Object.values(catalog?.horadricPools||{})])for(const k of keys){const a=catalog.affixes[k];if(a&&usable(a.cls,classIndex))labels.add(a.label)}
  return [...labels].sort((a,b)=>a.localeCompare(b));
}

/**
 * Filter a choice list for a search box: every typed word must start a word of the choice
 * ("crit dam" finds "Critical Strike Damage Multiplier"); prefix matches come first.
 */
export function filterChoices(choices,query,limit=200){
  const q=norm(query);if(!q)return choices.slice(0,limit);
  const words=q.split(' ');
  const hits=[];
  for(const c of choices){
    const n=norm(c),cw=n.split(' ');
    if(!words.every(w=>cw.some(x=>x.startsWith(w))||n.includes(w)))continue;
    hits.push({c,s:n===q?0:n.startsWith(q)?1:words.every(w=>cw.some(x=>x.startsWith(w)))?2:3});
  }
  return hits.sort((a,b)=>a.s-b.s||a.c.localeCompare(b.c)).slice(0,limit).map(h=>h.c);
}

/** The canonical label for a typed or scanned affix name, or null when it is not in the list. */
export function canonicalChoice(value,choices,threshold=0.8){
  const v=norm(value);if(!v)return null;
  const exact=choices.find(c=>norm(c)===v);if(exact)return exact;
  return snapAffixName(value,choices,threshold);
}

/**
 * Items with no catalog match (legendaries, rares): snap misread affix names to the type's pool and
 * flag values outside their own [min - max] range, so the verify form can point at rows to check.
 */
export function snapToTypePool(item,catalog,{classIndex=null}={}){
  const out=separateAspects(item,catalog);
  const typeName=resolveTypeName(catalog,out.itemType);
  if(typeName)out.itemType=typeName;
  const type=typeName?typeByName(catalog,typeName,out.slot):null;
  const pool=type?affixChoices(catalog,type.type,classIndex):[];
  // A unique that wasn't matched still carries its own fixed affixes, which the legendary pool may not list
  // (Stealth's Movement Speed, Insight's All Stats): allow every fixed affix uniques of this type have, and
  // don't flag them as impossible.
  const unique=/unique|mythic/i.test(out.rarity||'');
  if(unique&&type){
    const extra=new Set();
    for(const i of catalog.items||[])if(i.type===type.type)for(const k of [...(i.fixed||[]),...(i.implicits||[])]){const l=catalog.affixes?.[k]?.label;if(l)extra.add(l)}
    for(const l of extra)if(!pool.includes(l))pool.push(l);
  }
  out.affixes=joinHoradricLines(out.affixes||[],catalog).map(a=>{
    if(a.kind==='temper'||a.fixed)return a;
    a=cleanRangeTail(a);
    const snapped=pool.length?snapAffixName(a.name,pool):null;
    if(snapped&&snapped!==a.name)a={...a,name:snapped,snappedFrom:a.snappedFrom||a.name};
    if(!a.horadric&&a.name?.includes(': ')){const set=a.name.split(': ')[0];if(horadricSetNames(catalog).includes(set))a={...a,horadric:set,kind:'horadric'}}
    // Quality upgrades push a value a little past its max (+31 Essence Regeneration +[30]), so only a big overshoot is suspicious
    const outOfRange=a.value!=null&&a.min!=null&&a.max!=null&&(a.value<a.min||a.value>a.max*1.25);
    const unknown=!unique&&pool.length&&a.name&&!pool.includes(a.name);
    return outOfRange||unknown?{...a,check:outOfRange?'value outside its range':'not an affix this item type can roll'}:a;
  });
  if(out.affixes.some(a=>a.horadric))out.horadric=true;
  return type?fillCatalogRanges(out,catalog,[...(catalog.pools?.[type.type]||[]),...(catalog.horadricPools?.[type.type]||[])]):out;
}
