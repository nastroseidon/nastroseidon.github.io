// Item catalog lookups for scanning and manual entry: find a game item by (possibly misread) name,
// fill in what the game fixes for that item, and list the affixes an item type can roll for a class.

import {readValue,textSimilarity,setAspectOf} from './item-ocr.mjs';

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
    const name=norm(item.name);
    let score=name.startsWith(q)?3:name.split(' ').some(w=>w.startsWith(q))?2:name.includes(q)?1:0;
    if(!score)continue;
    if(slot&&slotFamily(item.slot)===slotFamily(slot))score+=0.5;
    // An item for another class is still a real item (a cache or a trade can drop any class's gear): list it after
    // this class's own, marked, instead of hiding it.
    const off=!usable(item.cls,classIndex);
    if(off)score-=10;
    scored.push({item,score,off});
  }
  const seen=new Set();
  return scored.sort((a,b)=>b.score-a.score||a.item.name.localeCompare(b.item.name))
    .filter(s=>!seen.has(s.item.name)&&seen.add(s.item.name)).slice(0,limit)
    .map(s=>s.off?{...s.item,offClass:classNames(catalog,s.item.cls)}:s.item);
}

/** "Druid" / "Druid or Necromancer" for a class mask; '' when it is not class-specific. */
export function classNames(catalog,mask){
  if(!mask||mask===255)return '';
  const names=(catalog?.classes||[]).map((n,i)=>mask&(1<<i)?n.charAt(0).toUpperCase()+n.slice(1):null).filter(Boolean);
  return names.join(' or ');
}

/**
 * Which class's lists a scanned item should be read against. Normally the active character's. But gear can come
 * from any class (a Resplendent Cache or a trade): when the item carries a unique or an affix the active class can't
 * have, but another class can (Willpower and Ravens on a Barbarian's scan), look at every class instead of hiding
 * those names and snapping them to look-alikes. Returns a class index, or null for every class.
 */
export function scanClassFor(catalog,item,active=null){
  if(active==null||!catalog)return active;
  const has=mask=>!mask||mask===255||Boolean(mask&(1<<active));
  const key=item?.catalogMatch?.key||item?.catalogKey;
  const entry=key?(catalog.items||[]).find(i=>i.key===key):null;
  if(entry&&!has(entry.cls))return null;
  // An affix this item type rolls for some class but not for the active one: the item is another class's
  const typeKey=typeByName(catalog,resolveTypeName(catalog,item?.itemType)||item?.itemType,item?.slot)?.type;
  if(typeKey){
    const own=new Set(affixChoices(catalog,typeKey,active)),all=new Set(affixChoices(catalog,typeKey,null));
    if((item?.affixes||[]).some(a=>a?.kind!=='temper'&&a.name&&all.has(a.name)&&!own.has(a.name)))return null;
  }
  const masks=new Map();
  for(const a of Object.values(catalog.affixes||{})){if(!a?.label)continue;const m=masks.get(a.label);masks.set(a.label,m===undefined?(a.cls||255):(m===255||!a.cls?255:m|a.cls))}
  for(const a of item?.affixes||[]){
    const m=masks.get(a?.name);
    if(m!==undefined&&!has(m))return null;
  }
  const sa=item?.setAspect?.name||item?.setAspect?.label;
  if(sa){const m=masks.get(sa);if(m!==undefined&&!has(m))return null}
  return active;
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
 * Affix labels an item type can roll for a class (unique labels, sorted). Horadric Talisman set lines
 * ("<Set>: <stat>") are aspects, not affixes, so they are left out unless horadric:true (see setAspectChoices).
 */
export function affixChoices(catalog,type,classIndex=null,{horadric=false}={}){
  const keys=[...(catalog?.pools?.[type]||[]),...(horadric?catalog?.horadricPools?.[type]||[]:[])];
  const labels=new Set();
  for(const k of keys){const a=catalog.affixes[k];if(a&&usable(a.cls,classIndex))labels.add(a.label)}
  return [...labels].sort((a,b)=>a.localeCompare(b));
}

/** The Talisman set aspects ("<Set>: <stat>") a Horadric item of this type can carry, for a class. */
export function setAspectChoices(catalog,type,classIndex=null){
  const keys=type?catalog?.horadricPools?.[type]||[]:Object.keys(catalog?.affixes||{}).filter(k=>catalog.affixes[k].horadric);
  const labels=new Set();
  for(const k of keys){const a=catalog.affixes[k];if(a?.horadric&&usable(a.cls,classIndex))labels.add(a.label)}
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
  const setOf=t=>setNameOf(sets,t);
  const out=[];
  for(let i=0;i<(affixes||[]).length;i++){
    const a=affixes[i],next=affixes[i+1];
    const lone=a&&a.kind!=='temper'&&a.value==null&&setOf(a.name);
    if(lone&&next&&next.kind!=='temper'&&next.name&&!setOf(next.name.split(':')[0])){out.push({...next,name:lone+': '+next.name,horadric:lone,kind:'horadric',sourceText:lone+': '+(next.sourceText||next.name)});i++;continue}
    const head=a?.name?.includes(':')?setOf(a.name.split(':')[0]):null;
    out.push(head?{...a,name:head+': '+a.name.split(':').slice(1).join(':').trim(),horadric:head,kind:'horadric'}:a);
  }
  return out;
}
const setNameOf=(sets,t)=>{const n=norm(String(t||'').replace(/^[^A-Za-z]+/,'').replace(/:\s*$/,''));if(!n)return null;let best=null;for(const s of sets){const v=similarity(n,s);if(v>=0.82&&(!best||v>best.v))best={s,v}}return best?.s||null};

/**
 * Horadric items (Season 16+) carry two aspects: the Talisman set aspect and the Legendary aspect. Whatever
 * reader produced the item, and in records saved before 0.39 (set line kept as an affix of kind "horadric"),
 * move the set line out of the affixes and the power text into item.setAspect, match it to the game data's
 * Horadric lines (fills key, set, range) and keep exactly one Legendary aspect as item.power.
 * Returns a new item; the input is not changed.
 */
export function normalizeSetAspect(item,catalog,{classIndex=null}={}){
  const out=structuredClone(item||{});
  const sets=horadricSetNames(catalog);
  const found=[];
  // 1. Set lines in the affix list (older readings, hand entry, Claude marking kind "horadric")
  const affixes=sets.length?joinHoradricLines(out.affixes||[],catalog):(out.affixes||[]);
  out.affixes=affixes.filter(a=>{
    if(a.kind==='horadric'||a.horadric){
      const set=a.horadric||setNameOf(sets,String(a.name||'').split(':')[0])||String(a.name||'').split(':')[0].trim();
      const stat=String(a.name||'').includes(':')?String(a.name).split(':').slice(1).join(':').trim():a.name;
      found.push({set,stat:stat||'',name:set+': '+(stat||''),value:a.value??null,unit:a.unit||null,min:a.min??null,max:a.max??null,description:a.sourceText||(set+': '+(stat||'')),tone:a.tone||null});
      return false;
    }
    return true;
  });
  // 2. Set lines read as an aspect ("Sescheron's Fury: +7% Maximum Life")
  const setLine=p=>{const m=String(p?.description||'').match(/^([^:\d]{3,40}):\s*(.+)$/);if(!m||/^lucky hit$/i.test(m[1].trim()))return null;const set=setNameOf(sets,m[1]);return set?{set,stat:m[2]}:null};
  const powers=[out.power,...(out.extraPowers||[])].filter(p=>p&&(p.description||p.name));
  const rest=[];
  for(const p of powers){const hit=setLine(p);if(hit)found.push({...setAspectOf(hit.set,hit.stat,p.tone||null),description:p.description});else rest.push(p)}
  if(out.setAspect)found.unshift(out.setAspect);
  if(found.length){
    out.setAspect=matchSetAspect(found[0],catalog,out,{classIndex});
    out.horadric=true;
    // More than one set line can't be right: keep the others visible as extra powers for the user to check
    for(const extra of found.slice(1))if(norm(extra.description)!==norm(out.setAspect.description))rest.push({name:null,description:extra.description,value:extra.value,unit:extra.unit,min:extra.min,max:extra.max});
  }
  if(rest.length||powers.length){
    out.power=rest[0]?{...rest[0],name:rest[0].name??null}:null;
    if(rest.length>1)out.extraPowers=rest.slice(1);else delete out.extraPowers;
  }
  // The set bonus swallowed the Legendary aspect (no star or colour read): split it at the game data's bonus text
  if(out.setAspect&&!out.power?.description&&out.setAspect.key){
    const tail=splitAfterStat(out.setAspect.description,catalog.affixes[out.setAspect.key]?.stat);
    if(tail){out.setAspect={...out.setAspect,description:tail.head};const v=readValue(tail.rest);out.power={name:null,description:tail.rest,value:v.value,unit:v.unit,min:v.min,max:v.max}}
  }
  if(out.horadric&&out.itemType)out.itemType=String(out.itemType).replace(/\bhoradric\s+(?!seal\b)/i,'').trim();
  return out;
}
/** Text after the set bonus's own words is the Legendary aspect that was read into the same row. */
function splitAfterStat(description,stat){
  const words=norm(stat).split(' ').filter(w=>w&&!/^\d/.test(w));if(words.length<2)return null;
  const last=words.at(-1),text=String(description||'');
  const re=new RegExp('\\b'+last.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b[.!]?','i');
  const m=text.match(re);if(!m)return null;
  const cut=m.index+m[0].length,rest=text.slice(cut).trim();
  return rest.split(/\s+/).length>=4?{head:text.slice(0,cut).trim(),rest}:null;
}
/** Match a set aspect to the game data's Horadric line: key, canonical name, set and range. */
export function matchSetAspect(sa,catalog,item={},{classIndex=null}={}){
  if(!catalog?.affixes||!sa)return sa;
  const typeName=resolveTypeName(catalog,item.itemType);
  const type=typeName?typeByName(catalog,typeName,item.slot):null;
  let keys=Object.keys(catalog.affixes).filter(k=>catalog.affixes[k].horadric&&usable(catalog.affixes[k].cls,classIndex));
  const typed=type?(catalog.horadricPools?.[type.type]||[]).filter(k=>keys.includes(k)):[];
  if(typed.length)keys=typed;
  const set=setNameOf(horadricSetNames(catalog),sa.set)||sa.set;
  // Numbers aside ("Enemies are Petrified for +0.0 seconds." vs "... for # seconds."); a reading that ran on into
  // the Legendary aspect still starts with the bonus
  const bare=t=>norm(String(t||'').replace(/[+#]|\[[^\]]*\]|\b[x×]?\d[\d.,]*%?(?:\[x\])?/g,' '));
  const statRead=bare(sa.stat);
  let best=null;
  for(const k of keys){
    const a=catalog.affixes[k],want=bare(a.stat);
    const close=!want?0:statRead===want?1:statRead.startsWith(want+' ')?0.9+0.09*want.length/statRead.length:Math.max(similarity(want,statRead),textSimilarity(a.stat,sa.stat));
    const v=(a.set===set?0.5:0)+0.5*close;
    if(!best||v>best.v)best={k,a,v};
  }
  const out={...sa,set};
  if(best&&best.v>=0.85){
    out.key=best.k;out.set=best.a.set;out.stat=best.a.stat;out.name=best.a.label;
    // Catalog ranges are quoted at the top item power (see fillCatalogRanges)
    if(out.min==null&&best.a.min!=null&&best.a.max>best.a.min&&Number(item.itemPower)>=Number(catalog.rangePower||Infinity)){out.min=best.a.min;out.max=best.a.max;out.rangeSource='game data'}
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
 * The Codex of Power name of an item's Legendary aspect ("Aspect of the Judicator"), or null when it has none.
 * Uniques and Mythics have a unique power, which is not a Codex aspect. A scan carries only the aspect sentence,
 * so the name comes from the game's aspect list by text (the same match separateAspects uses).
 */
export function codexAspectName(item,catalog){
  const p=item?.power;
  if(!p?.description||/^(Unique|Mythic)$/i.test(item?.rarity||''))return null;
  const clean=n=>String(n||'').replace(/^\s*\(DNS\)\s*/i,'').trim()||null;
  if(p.name&&String(p.name).trim())return clean(p.name);
  const hit=closestAspect(catalog,p.description);
  return hit&&hit.similarity>=ASPECT_TEXT_MATCH?clean(hit.aspect.name):null;
}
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
  const pool=(catalog.items||[]).filter(i=>/unique|mythic/i.test(i.rarity)&&usable(i.cls,classIndex)&&(typeName?norm(i.typeName)===norm(typeName):!fam||slotFamily(i.slot)===fam));
  // This class's uniques first; another class's only when none of its own fits (a cache can drop any class's gear)
  const other=()=>classIndex==null?null:identifyItem(catalog,{name,rarity,itemType,slot,classIndex:null,affixes,power});
  if(!pool.length)return other();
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
    // 0.80.1: Unique and Mythic are tiers of the same unique (the list marks some Mythics as plain Unique, e.g. Malefic Crescent), so a tier difference only costs a little
    const tier=known&&i.rarity.toLowerCase()!==String(rarity).toLowerCase()?0.03:0;
    const s=Math.max(n,f,p)-(Math.max(n,f,p)>0?tier:0);return {i,s,by:Math.max(n,f,p)===n?'type line':Math.max(n,f,p)===f?'fixed affixes':'unique power'};
  }).sort((a,b)=>b.s-a.s);
  const [best,second]=ranked;
  if(best.s>=0.6&&(!second||norm(titleOnly(second.i.name))===norm(titleOnly(best.i.name))||best.s-second.s>=0.15))return {...best.i,matchScore:Math.round(best.s*100)/100,matchedBy:best.by};
  return other();
}

/**
 * Apply a catalog item to a scanned/manual item: name, rarity, slot, type, fixed affixes (keeping any
 * values already read), snapped affix names, power text. Returns a new item; the input is not changed.
 */
export function applyCatalogItem(item,entry,catalog,{classIndex=null}={}){
  const out=structuredClone(item||{});
  out.name=entry.name;
  // The tooltip's Mythic stays when the list only has the plain Unique tier of this item (0.80.1)
  out.rarity=/^mythic$/i.test(item?.rarity||'')&&/^unique$/i.test(entry.rarity||'')?'Mythic':entry.rarity;out.itemType=entry.typeName;out.catalogKey=entry.key;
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
  const free=Math.max(0,entry.affixCount-fixed.length),rolled=rest.filter(a=>a.kind!=='temper'&&a.kind!=='implicit').length;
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
  for(const keys of Object.values(catalog?.pools||{}))for(const k of keys){const a=catalog.affixes[k];if(a&&usable(a.cls,classIndex))labels.add(a.label)}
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
  const out=normalizeSetAspect(separateAspects(item,catalog),catalog,{classIndex});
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
  out.affixes=(out.affixes||[]).map(a=>{
    if(a.kind==='temper'||a.fixed)return a;
    a=cleanRangeTail(a);
    const snapped=pool.length?snapAffixName(a.name,pool):null;
    if(snapped&&snapped!==a.name)a={...a,name:snapped,snappedFrom:a.snappedFrom||a.name};
    // Quality upgrades push a value a little past its max (+31 Essence Regeneration +[30]), so only a big overshoot is suspicious
    const outOfRange=a.value!=null&&a.min!=null&&a.max!=null&&(a.value<a.min||a.value>a.max*1.25);
    const unknown=!unique&&pool.length&&a.name&&!pool.includes(a.name);
    return outOfRange||unknown?{...a,check:outOfRange?'value outside its range':'not an affix this item type can roll'}:a;
  });
  return type?fillCatalogRanges(out,catalog,catalog.pools?.[type.type]||[]):out;
}

// ----- Legendary names (0.47.4). The item list holds only Uniques, Mythics and Set items: a Legendary's name is made
// from its aspect and its base item ("Juggernaut's Warlord Leg Plates", "Gloves of the Expectant"), so it is never
// listed. Typing one found nothing, which read as "the app can't find my item". These helpers recognise the aspect
// part and the base item's slot so the name can be used as typed.

// Base item words → slot, checked in order ("Leg Plates" is pants before "plates" could mean a chest)
const BASE_SLOTS=[
  [/\b(leg|legs|leggings|pants|trousers|breeches|kilt|tassets|cuisses|chausses|legguards|legplates)\b/,'pants'],
  [/\b(boots|greaves|treads|sabatons|buskins?|striders|footwraps|shoes|sandals|walkers|stompers|warboots)\b/,'boots'],
  [/\b(gloves|gauntlets|grips|handguards|fists|mitts|handwraps|grasps|claws)\b/,'gloves'],
  [/\b(helm|helmet|cap|crown|hood|mask|visage|skullcap|greathelm|circlet|cowl|headdress|diadem|coif|horns)\b/,'helm'],
  [/\b(chest|armor|armour|cuirass|breastplate|robes?|vest|tunic|coat|mail|hauberk|raiment|garb|jerkin|carapace|plates?|chestguard|brigandine)\b/,'chest'],
  [/\b(amulet|necklace|pendant|choker|medallion|torc|talisman)\b/,'amulet'],
  [/\b(ring|band|loop|signet)\b/,'ring1'],
  [/\b(shield|focus|totem|bulwark|aegis)\b/,'offhand'],
  [/\b(sword|axe|mace|scythe|polearm|staff|wand|dagger|bow|crossbow|glaive|quarterstaff|flail|blade|cleaver|hammer|maul|club)\b/,'weapon'],
];
/** The slot a base item's words point to ("Warlord Leg Plates" → pants), or null. */
export function slotFromBaseName(name){
  const n=norm(name);if(!n)return null;
  return (BASE_SLOTS.find(([re])=>re.test(n))||[])[1]||null;
}
/** The aspect part of an aspect name as it shows in item names: {prefix:"juggernaut's"} or {suffix:"of the expectant"}. */
function aspectNamePart(name){
  const n=norm(name);
  if(!n||/\bdns\b/.test(n))return null;
  if(/^aspect of /.test(n))return {suffix:n.slice('aspect '.length)};
  if(/ aspect$/.test(n))return {prefix:n.slice(0,-' aspect'.length)};
  return null;
}
/** The game's own name part for an aspect: {prefix:"Juggernaut's"} or {suffix:"of the Expectant"}, original casing. */
function aspectNameWords(name){
  const t=String(name||'').replace(/\s+/g,' ').trim();
  if(!t||/\(dns\)|\(redesign\)/i.test(t))return null;
  if(/^aspect of /i.test(t))return {suffix:t.slice('aspect '.length)};
  if(/ aspect$/i.test(t))return {prefix:t.slice(0,-' aspect'.length)};
  return null;
}
/** Every catalog entry called `name` must agree on one name part, or the aspect is not trusted. */
function uniqueNameWords(catalog,name){
  const want=norm(name);if(!want)return null;
  const parts=new Set(),found=[];
  for(const a of catalog?.aspects||[]){
    if(norm(a.name)!==want)continue;
    const w=aspectNameWords(a.name);if(!w)return null;
    parts.add(JSON.stringify(w));found.push(w);
  }
  return parts.size===1?found[0]:null;
}
/**
 * 0.76.0 The in-game name a Legendary takes after a new Aspect is imprinted: the game's name for the aspect is a
 * prefix ("Juggernaut's Aspect" → "Juggernaut's Warlord Leg Plates") or a suffix ("Aspect of the Expectant" →
 * "Gloves of the Expectant") on the base item's name. The base is found by taking the old aspect's words off the
 * old name, so it is only worked out when both aspects are in the game data once, the item is a plain Legendary and
 * the old name really carries the old aspect's words. Anything else returns null and the player types the name.
 */
export function imprintedItemName(catalog,item,newAspectName){
  if(!item?.name||!item.power?.name||!newAspectName)return null;
  if(!/^legendary$/i.test(String(item.rarity||'').trim())||item.setAspect||item.horadric)return null;
  const oldW=uniqueNameWords(catalog,item.power.name),newW=uniqueNameWords(catalog,newAspectName);
  if(!oldW||!newW||norm(item.power.name)===norm(newAspectName))return null;
  const name=String(item.name).replace(/\s+/g,' ').trim();let base=null;
  if(oldW.prefix){const w=oldW.prefix;if(norm(name).startsWith(norm(w)+' ')&&name.length>w.length+1&&norm(name.slice(0,w.length))===norm(w))base=name.slice(w.length).trim()}
  else{const w=oldW.suffix;if(norm(name).endsWith(' '+norm(w))&&name.length>w.length+1&&norm(name.slice(-w.length))===norm(w))base=name.slice(0,-w.length).trim()}
  if(!base||/^(of|the)\b/i.test(base))return null;
  return newW.prefix?newW.prefix+' '+base:base+' '+newW.suffix;
}

/**
 * A typed Legendary name: the aspect it names (from the game's aspect list) and the slot its base item points to.
 * Returns null when the name names no aspect and no base item.
 */
export function legendaryNameHint(catalog,name,{classIndex=null}={}){
  const n=norm(name);if(n.length<3)return null;
  let best=null;
  for(const a of catalog?.aspects||[]){
    const part=aspectNamePart(a.name);if(!part)continue;
    const hit=part.prefix?(n===part.prefix||n.startsWith(part.prefix+' ')):(n.endsWith(' '+part.suffix)||n.includes(' '+part.suffix+' '));
    if(!hit)continue;
    const len=(part.prefix||part.suffix).length,own=usable(a.cls,classIndex);
    if(!best||own&&!best.own||own===best.own&&len>best.len)best={aspect:a,len,own};
  }
  const slot=slotFromBaseName(n);
  if(!best&&!slot)return null;
  return {aspect:best?.aspect||null,slot,offClass:best&&!best.own?classNames(catalog,best.aspect.cls):''};
}

// ----- 0.63.0 Roll ranges come from the game data, not from the player ------------------------------------------
// The catalog already holds every affix's [min - max] (at the top item power, catalog.rangePower) and each unique
// power's ranges. These helpers give any form a range to start from; the player only types the rolled value.

/** The catalog affix keys an item can carry: its own fixed/implicit lines, then its type's pool. */
function itemAffixKeys(item,catalog){
  const entry=item?.catalogKey?(catalog?.items||[]).find(i=>i.key===item.catalogKey):null;
  const typeName=resolveTypeName(catalog,item?.itemType||entry?.typeName);
  const type=typeName?typeByName(catalog,typeName,item?.slot):null;
  const keys=[...(entry?.implicits||[]),...(entry?.fixed||[]),...(catalog?.pools?.[type?.type||entry?.type]||[])];
  return {keys,known:keys.length>0};
}

/**
 * The game-data range of an affix on an item: {min,max,unit,rangePower,atPower}. atPower is true when the item is at
 * the item power the catalog quotes (so the range is exact); a lower item power has a lower range the catalog does
 * not hold, so it is reported but not exact. Null when the catalog has no range for that affix.
 * With no item type known, a label whose ranges differ between types is not guessed.
 */
export function affixRangeFor(catalog,item,name){
  if(!catalog?.affixes||!name)return null;
  const want=norm(name);if(!want)return null;
  const {keys,known}=itemAffixKeys(item,catalog);
  let hits=(known?keys:Object.keys(catalog.affixes)).map(k=>catalog.affixes[k]).filter(a=>a&&!a.horadric&&a.min!=null&&a.max>a.min&&norm(a.label)===want);
  if(!hits.length)return null;
  if(new Set(hits.map(a=>a.min+'|'+a.max)).size>1){
    if(!known)return null;
    hits=hits.slice(0,1);
  }
  const a=hits[0],top=Number(catalog.rangePower)||null,power=Number(item?.itemPower);
  return {min:a.min,max:a.max,unit:a.unit||'flat',rangePower:top,atPower:!!top&&power>=top};
}

/** The roll range of a unique's power (or a Codex aspect's text) whose value is `value`, from the catalog text. */
export function powerRangeFor(catalog,item,value=null){
  const entry=item?.catalogKey?(catalog?.items||[]).find(i=>i.key===item.catalogKey):null;
  let text=entry?.powerRange;
  if(!text&&item?.power?.name&&!/unique|mythic/i.test(item?.rarity||'')){
    const asp=(catalog?.aspects||[]).find(a=>norm(a.name)===norm(item.power.name));text=asp?.text;
  }
  if(!text)return null;
  const ranges=[...String(text).matchAll(/(\d[\d,]*(?:\.\d+)?)\s*[–-]\s*(\d[\d,]*(?:\.\d+)?)/g)].map(m=>({min:Number(m[1].replace(/,/g,'')),max:Number(m[2].replace(/,/g,''))})).filter(r=>r.max>r.min);
  if(!ranges.length)return null;
  const v=Number(value);
  const pick=Number.isFinite(v)&&value!=null&&value!==''?ranges.find(r=>v>=r.min&&v<=r.max):ranges.length===1?ranges[0]:null;
  if(!pick)return null;
  const top=Number(catalog.rangePower)||null;
  return {...pick,rangePower:top,atPower:!!top&&Number(item?.itemPower)>=top};
}

/**
 * Fill every blank range on an item from the game data: affixes and the unique/aspect power. Only an exact range
 * (the item is at the catalog's item power) is written; anything the player or the tooltip already gave is kept.
 */
export function fillBlankRanges(item,catalog){
  if(!item||!catalog)return item;
  const blank=x=>x==null||x==='';
  item.affixes=(item.affixes||[]).map(a=>{
    if(!a?.name||a.kind==='temper'||(!blank(a.min)&&!blank(a.max)))return a;
    const r=affixRangeFor(catalog,item,a.name);
    return r?.atPower?{...a,min:r.min,max:r.max,rangeSource:'game data'}:a;
  });
  const p=item.power;
  if(p&&blank(p.min)&&blank(p.max)){
    const r=powerRangeFor(catalog,item,p.value);
    if(r?.atPower)item.power={...p,min:r.min,max:r.max,rangeSource:'game data'};
  }
  return item;
}
