// Talisman limits from the equipped Horadric Seal (Season 11+ Talisman, rules as of Season 16 / patch 3.3.0).
// The Seal decides how many Charms can be worn, how many of them can be Unique, and (one Mythic Seal) how many
// Charms a set bonus needs. Build guides list the full Talisman (usually six Charms), so every place that scores
// or lists needs uses talismanLimits() to leave out the Charm slots the character's Seal hasn't opened yet:
// those show as locked, not missing, and don't count against the build fit score.
// Pure functions (browser + Node). Top-level names start with tal/TAL/seal because the portable edition
// concatenates every module into one script.
//
// Sources (2026-12-08): game data 3.3.0 (Talisman_Seal_MythicUnique_01..03 powers, Annihilus), d4guides.gg
// "Talisman: Everything About Seals & Charms", u4n Season 16 Talisman guide.
//   Magic Seal 3 Charm slots, Rare 4, Legendary 5, Ancestral Legendary 6, Unique (Annihilus) 6, Mythic 6.
//   One Unique Charm, except Seal of the Golden Epiphany (3) and Seal of the Severed Finger (2, but at most 5 slots).
//   Seal of the Diamond Mind: set bonuses need one Charm fewer (minimum 2).
//   Mythic Charms (Hellfire Torch, …) are not counted as Unique Charms: Maxroll's S16 planners wear one with a
//   Unique Charm on a Legendary Seal.

import {gradeItem,isNamedItem,affixNameMatch} from './item-grade.mjs';

export const TAL_MAX_CHARMS=6;
export const TAL_CHARM_SLOTS=['charm1','charm2','charm3','charm4','charm5','charm6'];
const TAL_CHARM=/^charm\d$/;

/** Charm slots by Seal rarity. */
export const SEAL_RARITY_SLOTS={magic:3,rare:4,legendary:5,ancestral:6,unique:6,mythic:6};

/** Seals with their own rules (matched by name). */
export const SEAL_SPECIAL=[
  {match:/severed finger/i,name:'Seal of the Severed Finger',rarity:'Mythic',charms:5,uniqueCharms:2,note:'Mythic: at most 5 Charm slots, but 2 Unique Charms'},
  {match:/golden epiphany/i,name:'Seal of the Golden Epiphany',rarity:'Mythic',charms:6,uniqueCharms:3,note:'Mythic: up to 3 Unique Charms'},
  {match:/diamond mind/i,name:'Seal of the Diamond Mind',rarity:'Mythic',charms:6,uniqueCharms:1,setReduction:1,note:'Mythic: set bonuses need one Charm fewer (minimum 2)'},
  {match:/annihilus/i,name:'Annihilus',rarity:'Unique',charms:6,uniqueCharms:1,note:'Unique Seal: 6 Charm slots'},
];

/** The choices for "Which Seal is equipped?" (key -> what it allows). */
export const SEAL_CHOICES=[
  {key:'magic',label:'Magic Seal',rarity:'Magic',charms:3,uniqueCharms:1},
  {key:'rare',label:'Rare Seal',rarity:'Rare',charms:4,uniqueCharms:1},
  {key:'legendary',label:'Legendary Seal',rarity:'Legendary',charms:5,uniqueCharms:1},
  {key:'legendary6',label:'Legendary Seal (found or Cube-made with 6 slots)',rarity:'Legendary',charms:6,uniqueCharms:1},
  {key:'ancestral',label:'Ancestral Legendary Seal',rarity:'Legendary',ancestral:true,charms:6,uniqueCharms:1},
  {key:'annihilus',label:'Annihilus (Unique)',rarity:'Unique',name:'Annihilus',charms:6,uniqueCharms:1},
  {key:'severed-finger',label:'Seal of the Severed Finger (Mythic)',rarity:'Mythic',name:'Seal of the Severed Finger',charms:5,uniqueCharms:2},
  {key:'golden-epiphany',label:'Seal of the Golden Epiphany (Mythic)',rarity:'Mythic',name:'Seal of the Golden Epiphany',charms:6,uniqueCharms:3},
  {key:'diamond-mind',label:'Seal of the Diamond Mind (Mythic)',rarity:'Mythic',name:'Seal of the Diamond Mind',charms:6,uniqueCharms:1,setReduction:1},
];

const talInt=v=>{const n=Number(v);return Number.isInteger(n)&&n>=0&&n<=TAL_MAX_CHARMS?n:null};

/** What one Seal allows, from its name, rarity, Ancestral flag and (when recorded) its unlocked slot count. */
export function sealCapacity(seal){
  if(!seal)return null;
  const name=String(seal.name||''),rarity=String(seal.rarity||'').toLowerCase();
  const special=SEAL_SPECIAL.find(s=>s.match.test(name));
  if(special)return {charms:special.charms,uniqueCharms:special.uniqueCharms,setReduction:special.setReduction||0,label:special.name,note:special.note};
  const ancestral=Boolean(seal.ancestral)||/\bancestral\b/i.test(String(seal.itemType||seal.typeName||''));
  const key=rarity==='legendary'&&ancestral?'ancestral':rarity;
  const recorded=talInt(seal.slotsUnlocked??seal.charmSlots);
  const byRarity=SEAL_RARITY_SLOTS[key]??null;
  const charms=recorded??byRarity;
  if(charms==null)return null;
  const label=(ancestral&&rarity==='legendary'?'Ancestral Legendary':seal.rarity||'')+' Seal';
  return {charms,uniqueCharms:1,setReduction:0,label:label.trim(),note:recorded!=null&&byRarity!=null&&recorded!==byRarity?'Recorded: '+recorded+' Charm slots':null};
}

/** The character's equipped Seal item, if recorded. */
export function sealItemFor(character,items=[]){
  const id=character?.equipment?.seal;
  return id?items.find(i=>i.id===id)||null:null;
}

/**
 * The Talisman limits for a character.
 * Order: the Seal picked by hand (character.talismanSeal), then the equipped Seal item, else unknown (full six).
 * Never fewer slots than Charms the character already wears.
 * @returns {charms, uniqueCharms, setReduction, slots:['charm1'..], source:'picked'|'seal'|'unknown', label, note, worn}
 */
export function talismanLimits(character,items=[]){
  const equipment=character?.equipment||{};
  const wornSlots=Object.keys(equipment).filter(s=>TAL_CHARM.test(s)&&equipment[s]);
  const highest=wornSlots.reduce((m,s)=>Math.max(m,Number(s.slice(5))||0),0);
  let cap=null,source='unknown';
  const picked=character?.talismanSeal;
  if(picked&&typeof picked==='object'){
    const choice=SEAL_CHOICES.find(c=>c.key===picked.key);
    cap=sealCapacity(choice?{name:choice.name,rarity:choice.rarity,ancestral:choice.ancestral,slotsUnlocked:picked.charms??(choice.key==='legendary6'?choice.charms:null)}:picked);
    if(cap){source='picked';if(choice)cap.label=choice.label}
  }
  if(!cap){cap=sealCapacity(sealItemFor(character,items));if(cap)source='seal'}
  if(!cap)cap={charms:TAL_MAX_CHARMS,uniqueCharms:1,setReduction:0,label:null,note:null};
  const charms=Math.min(TAL_MAX_CHARMS,Math.max(cap.charms,highest));
  return {...cap,charms,slots:TAL_CHARM_SLOTS.slice(0,charms),source,worn:wornSlots.length,raisedByWorn:charms>cap.charms};
}

const talUnique=t=>/^unique$/i.test(String(t?.rarity||''));
const talPriority=t=>{const n=Number(t?.priority);return Number.isFinite(n)&&n>0?n:99};

/**
 * Apply the limits to an effective build: Charm targets past the Seal's slots (and Unique Charms past its Unique
 * limit) move from slots to lockedSlots, a shared "charms" target's count is capped, and the kept Charm targets
 * are renumbered charm1..N so they line up with the slots the character has.
 * Which ones stay: highest priority first, then guide order. Unique Charms over the limit are locked even when
 * slots are free.
 * @returns a new build with {slots, lockedSlots:[{slot, from, target, reason}], talismanLimits}
 */
export function limitTalisman(build,limits){
  if(!build||!limits)return build;
  const slots={...(build.slots||{})};
  const charmKeys=Object.keys(slots).filter(s=>TAL_CHARM.test(s)).sort((a,b)=>Number(a.slice(5))-Number(b.slice(5)));
  const locked=[];
  const sealWord=limits.label?'your '+limits.label:'your Seal';
  if(charmKeys.length){
    const ranked=[...charmKeys].sort((a,b)=>talPriority(slots[a])-talPriority(slots[b])||Number(a.slice(5))-Number(b.slice(5)));
    const keep=new Set();let uniques=0;
    for(const s of ranked){
      const t=slots[s];
      if(talUnique(t)&&uniques>=limits.uniqueCharms){locked.push({from:s,target:t,reason:sealWord+' allows '+limits.uniqueCharms+' Unique Charm'+(limits.uniqueCharms===1?'':'s')});continue}
      if(keep.size>=limits.charms){locked.push({from:s,target:t,reason:sealWord+' has '+limits.charms+' Charm slot'+(limits.charms===1?'':'s')});continue}
      keep.add(s);if(talUnique(t))uniques++;
    }
    for(const s of charmKeys)delete slots[s];
    charmKeys.filter(s=>keep.has(s)).forEach((s,i)=>{slots['charm'+(i+1)]=s==='charm'+(i+1)?build.slots[s]:{...build.slots[s],fromSlot:s}});
    // Locked rows take the slot numbers after the open ones, so the Talisman tab reads Charm 1..6 in order
    locked.forEach((l,i)=>{l.slot='charm'+(keep.size+i+1)});
  }
  if(slots.charms&&Number.isInteger(slots.charms.count)&&slots.charms.count>limits.charms){
    const extra=slots.charms.count-limits.charms;
    for(let i=0;i<extra;i++)locked.push({slot:'charm'+(limits.charms+i+1),from:'charms',target:slots.charms,reason:sealWord+' has '+limits.charms+' Charm slot'+(limits.charms===1?'':'s')});
    slots.charms={...slots.charms,count:limits.charms,guideCount:slots.charms.count};
  }
  return {...build,slots,lockedSlots:locked,talismanLimits:limits};
}

/** Set bonus tiers after the Seal's reduction (Seal of the Diamond Mind: one fewer, minimum 2). */
export function sealSetTier(required,limits){
  const n=Number(required);
  if(!Number.isFinite(n))return n;
  const r=limits?.setReduction||0;
  return r?Math.max(2,n-r):n;
}

/** The charm slots a scanned or stored charm could go in for this character (all six when nothing is known). */
export function charmSlotsFor(limits){return limits?.slots?.length?limits.slots:TAL_CHARM_SLOTS}

/** One line for the Talisman tab: what the Seal allows and where it came from. */
export function talismanSummary(limits){
  if(!limits)return '';
  const base=limits.charms+' of 6 Charm slots open · '+limits.uniqueCharms+' Unique Charm'+(limits.uniqueCharms===1?'':'s');
  if(limits.source==='unknown')return 'Seal not recorded: assuming all 6 Charm slots. Set your Seal to see what you can wear now.';
  return (limits.label||'Seal')+': '+base+(limits.setReduction?' · set bonuses need one Charm fewer':'')+(limits.raisedByWorn?' (raised to the Charms you wear)':'');
}

/** What the next Seal up would open, for the "upgrade your Seal" hint. */
export function nextSealHint(limits,lockedCount){
  if(!limits||!lockedCount||limits.charms>=TAL_MAX_CHARMS)return null;
  const next=SEAL_CHOICES.find(c=>!c.name&&c.charms>limits.charms);
  const need=Math.min(lockedCount,TAL_MAX_CHARMS-limits.charms);
  return next?'A '+next.label+' opens '+(next.charms-limits.charms)+' more Charm slot'+(next.charms-limits.charms===1?'':'s')+(need>next.charms-limits.charms?' (an Ancestral or Mythic Seal opens all 6)':'')+'.':null;
}

// ---------------------------------------------------------------- Horadric set aspects (Season 16)
// A Horadric Legendary always has two aspects, each led by a gold star (Nick, 2026-12-08):
//   1. the Talisman set aspect, "<Set name>: <bonus>" (Song of the Old Mountain: +10%[x] Damage to Crowd
//      Controlled enemies). Green text before the item was ever equipped, grey once it has been, and gold while
//      the set's bonus count is at least 2 (game data; 0.39.0 assumed all five). Only the gold one does anything.
//   2. the normal Legendary aspect (gold text).
// The set aspect is never an affix, never an imprintable aspect, and never counts toward grades or fit
// unless it is active. Items keep it as item.setAspect = {set, stat, name, value, unit, min, max, description,
// tone, key}.
// 0.45.0: the game data says the set aspect works while the set's bonus count is at least 2 (condition 829, value 2
// on every Horadric set line), i.e. once the set's first bonus is active, not only with the full set. Horadric
// jewelry adds +1 to its set's count. The 0.39.0 rule (all five Charms) was replaced.
export const TAL_SET_CHARMS_NEEDED=2;
// 0.45.1: Nick isn't sure the 2-piece reading matches the game, so the rule is a setting. 'game' = the game data's
// threshold (2-piece); 'full' = every Charm of the set (0.39.0's reading). A gold set aspect in a scan is the game's own
// answer and always counts as active; grey/green as not active when photographed.
export const TAL_HORADRIC_RULES=[{value:'game',label:'Follow game data (2-piece bonus)'},{value:'full',label:'All the set’s Charms'}];
let talHoradricRule='game';
/** App-wide Horadric activation rule ('game' | 'full'). */
export function talSetHoradricRule(rule){talHoradricRule=rule==='full'?'full':'game';return talHoradricRule}
export const talGetHoradricRule=()=>talHoradricRule;
/** Charms a full set has: the top tier's requirement, else the set's Charm count, else 5. */
function talFullSetSize(set,setCharms=[]){
  const top=Math.max(0,...(set?.tiers||[]).map(t=>Number(t.required)||0));
  return top||setCharms.length||5;
}
/** Charms the set aspect needs under a rule, before the Seal's Diamond Mind shift. */
export function talHoradricNeeds(link,{rule=talHoradricRule,setCharms=[]}={}){
  const full=talFullSetSize(link?.set,setCharms);
  return {needs:rule==='full'?full:Math.min(full,link?.needs||TAL_SET_CHARMS_NEEDED),full};
}
// Horadric line keys (Talisman_SealAffix_Set_Druid_04_...) and Charm keys (Talisman_Charm_Set_Druid_04_02)
// name the class differently
const TAL_SET_CLASS={Barbarian:'Barb',Spiritborn:'Spirit',Sorcerer:'Sorc',Necromancer:'Necro',Paladin:'Pala',Druid:'Druid',Rogue:'Rogue',Warlock:'Warlock'};
const talStems=s=>String(s||'').toLowerCase().replace(/['’]s\b/g,'').split(/[^a-z]+/).filter(w=>w.length>2&&w!=='the').map(w=>w.slice(0,5));

/** The Charms (catalog items) of the Talisman set a Horadric set aspect belongs to. */
export function talSetCharms(catalog,setAspect){
  if(!catalog||!setAspect?.set)return [];
  const charms=(catalog.items||[]).filter(i=>i.rarity==='Set'&&/charm/i.test(i.type||''));
  const key=setAspect.key||Object.entries(catalog.affixes||{}).find(([,a])=>a.horadric&&a.set===setAspect.set)?.[0]||'';
  const m=key.match(/_Set_([A-Za-z]+)_(\d+)_/);
  if(m&&TAL_SET_CLASS[m[1]]){
    const prefix='Talisman_Charm_Set_'+TAL_SET_CLASS[m[1]]+'_'+m[2]+'_';
    const hit=charms.filter(i=>i.key.startsWith(prefix));if(hit.length)return hit;
  }
  // Generic sets: match the Charm's set name ("Bone Breaking") to the line's ("Bone Breaker")
  const want=new Set(talStems(setAspect.set));
  return charms.filter(i=>{const s=talStems(i.setName);return s.length&&s.every(w=>want.has(w))&&!/PreTorment/.test(i.key)});
}

/**
 * Is a Horadric item's set aspect active for this character? Active while the set's bonus count is at least the
 * line's game-data threshold (2; Horadric jewelry adds 1). Without a character or Charm records, the tooltip colour
 * decides: only gold is active.
 * @returns {active:true|false|null, worn, needed, known, text, short, tone}
 */
export function setAspectStatus(item,{character=null,items=[],catalog=null,rule=talHoradricRule}={}){
  const sa=item?.setAspect;if(!sa)return null;
  const limits=character?talismanLimits(character,items):null;
  const link=catalog?.sets?talHoradricLink(item,catalog):null;
  const setCharms=talSetCharms(catalog,sa),keys=new Set(setCharms.map(c=>c.key)),names=new Set(setCharms.map(c=>c.name.toLowerCase()));
  const req=talHoradricNeeds(link||{needs:TAL_SET_CHARMS_NEEDED},{rule,setCharms});
  const needed=sealSetTier(req.needs,limits),full=sealSetTier(req.full,limits);
  const want=talStems(sa.set);
  const isSetCharm=i=>{
    if(!i)return false;
    if(link?.set){const s=talSetOf(i,catalog);if(s)return s.key===link.set.key}
    return keys.has(i.catalogKey)||names.has(String(i.name||'').toLowerCase().trim())
      ||!setCharms.length&&/^set$/i.test(i.rarity||'')&&want.length>0&&talStems(String(i.name||'').replace(/^.*?\bof\b/i,'')).every(w=>want.includes(w));
  };
  let worn=null;
  // Only when the character's Charms are recorded at all; otherwise the tooltip colour is the evidence
  const charmItems=character?TAL_CHARM_SLOTS.map(s=>character.equipment?.[s]).filter(Boolean).map(id=>items.find(x=>x.id===id)).filter(Boolean):[];
  if(charmItems.length){
    const seen=new Set();
    for(const i of charmItems)if(isSetCharm(i))seen.add((i.catalogKey||i.name).toLowerCase());
    worn=seen.size;
    // Horadric jewelry worn by the character: +1 to its set's count
    if(link?.set)for(const id of Object.entries(character.equipment||{}).filter(([s])=>!/^charm\d$/.test(s)).map(([,v])=>v)){const o=items.find(x=>x.id===id);const l=o&&o!==item&&o.setAspect?talHoradricLink(o,catalog):null;if(l?.countBonus&&l.set?.key===link.set.key)worn+=l.countBonus}
  }
  const tone=sa.tone||null,setName=sa.set||link?.setName;
  // The tooltip colour is the game's own answer. Green = the item was never equipped, so it says nothing once it is worn.
  const wornNow=Boolean(character&&item.id&&Object.values(character.equipment||{}).includes(item.id));
  const toneSays=tone==='gold'?true:tone==='grey'||(tone==='green'&&!wornNow)?false:null;
  const countSays=worn!=null?worn>=needed:null;
  const active=toneSays!=null?toneSays:countSays;
  const ruleName=rule==='full'?'all-Charms rule':'game data';
  const req_=needed+' of '+full+' '+setName+' Charms';
  const youWear=worn!=null?', you wear '+worn:'';
  const need='Needs '+req_+' ('+ruleName+')'+youWear+'.';
  let text;
  if(toneSays===true)text='Active: gold in your scan, so the game shows it on. '+need+(countSays===false?' Your recorded Charms don’t reach that: record the Charms you wear, or switch the rule if the game turns it on earlier.':'');
  else if(toneSays===false)text='Not active when photographed ('+(tone==='grey'?'grey':'green')+' in your scan). '+need+(countSays===true?' The Charms you wear now should switch it on: re-scan the item to confirm.':'');
  else if(countSays!=null)text=(countSays?'Active: ':'Inactive: ')+need;
  else text='Unknown: no Charms recorded. '+need+' Scan the item to read its colour (gold = active).';
  const short=active===true?'Set aspect active · '+(worn!=null?worn+' of '+needed:'gold in scan')
    :'Set aspect needs '+req_+(worn!=null?' (you wear '+worn+')':'');
  return {active,worn,needed,full,rule,known:active!=null,tone,confirmed:toneSays!=null,text,short};
}

// ----- Telling Charms and Seals apart (0.40.0)
// Several scanned Charms can share a name (three "Fervor of Survival"), so wherever one is named in a suggestion or
// comparison the app also shows its two base affixes with values, and a copy number (copy 1, copy 2…) that is saved on the
// item so it stays the same when another copy is removed.

/** Seal, Charm slot (charm1..6) or a "charms" target. */
export const talIsTalismanSlot=s=>/^(seal|charm\d*|charms)$/i.test(String(s||''));
const talKind=i=>/^seal$/i.test(String(i?.slot||''))?'seal':'charm';
const talNameKey=i=>talKind(i)+'|'+String(i?.name||'').toLowerCase().replace(/\s+/g,' ').trim();
const talGone=i=>['salvaged','ignored','removed'].includes(String(i?.location||''));

/** "2,211", "14%", "16%[x]" */
export function talValueText(a){
  if(!a||a.value==null||a.value==='')return '?';
  const n=Number(a.value);
  const v=Number.isFinite(n)?(Math.abs(n)>=1000?Math.round(n).toLocaleString('en-US'):String(Math.round(n*100)/100)):String(a.value);
  const u=a.unit&&a.unit!=='flat'?String(a.unit):'';
  return v+u;
}

/** The affixes that tell copies apart: the base affixes (kind 'base'), else the first two plain affixes. */
export function talBaseAffixes(item){
  const all=(item?.affixes||[]).filter(a=>a&&a.name);
  const base=all.filter(a=>a.kind==='base');
  return (base.length?base:all.filter(a=>!a.kind||!/aspect|horadric|power|unique|implicit/i.test(a.kind))).slice(0,3);
}

/** "Lightning Resistance 2,211 · Movement Speed 14%" for a Charm or Seal; '' for other items. */
export function talIdentityText(item){
  if(!item||!talIsTalismanSlot(item.slot))return '';
  const parts=talBaseAffixes(item).map(a=>a.name+' '+talValueText(a));
  if(/^seal$/i.test(item.slot)&&item.slotsUnlocked!=null)parts.push(item.slotsUnlocked+' Charm slot'+(Number(item.slotsUnlocked)===1?'':'s'));
  return parts.join(' · ');
}

/**
 * Give every saved Charm and Seal a copy number within its name (first saved = 1). Numbers already saved are kept,
 * so copy 2 stays copy 2 after copy 1 is salvaged. Changes items in place; returns how many were numbered.
 */
export function talAssignCopyNumbers(items=[]){
  const used=new Map();let changed=0;
  const fresh=[];
  // Keep saved numbers; a number already taken by an earlier copy (a cloned record, a renamed item) is given anew
  for(const i of items){
    if(!i||!talIsTalismanSlot(i.slot)||!i.name)continue;
    const k=talNameKey(i);if(!used.has(k))used.set(k,new Set());
    if(Number.isInteger(i.copyNo)&&i.copyNo>0&&!used.get(k).has(i.copyNo))used.get(k).add(i.copyNo);else fresh.push(i);
  }
  for(const i of fresh){
    const set=used.get(talNameKey(i));let n=1;while(set.has(n))n++;
    i.copyNo=n;set.add(n);changed++;
  }
  return changed;
}

/** Saved Charms/Seals (not salvaged or ignored) with the same name as this one, itself excluded. */
export function talSameName(item,items=[]){
  if(!item||!talIsTalismanSlot(item.slot)||!item.name)return [];
  const k=talNameKey(item);
  return items.filter(i=>i&&i!==item&&i.id!==item.id&&!talGone(i)&&talIsTalismanSlot(i.slot)&&talNameKey(i)===k);
}

/** "Fervor of Survival · copy 2" when another saved copy shares the name; otherwise just the name. Unsaved scans: "· new copy". */
export function talLabel(item,items=[]){
  const name=String(item?.name||'');
  if(!item||!talIsTalismanSlot(item.slot)||!talSameName(item,items).length)return name;
  const saved=item.id&&items.some(i=>i&&i.id===item.id);
  return saved&&Number.isInteger(item.copyNo)?name+' · copy '+item.copyNo:saved?name:name+' · new copy';
}

// ----- Best Charms right now (0.45.0)
// Nick (2026-12-08): pick the Charms that help the build most *now*, set bonuses included. Example: the guide wants
// set A but only one A Charm is owned, while two Charms of set B are; B's 2-piece bonus beats A1's affixes on their
// own, so equip B1 + B2. Set tiers come from the game data (catalog.sets): class sets activate at 2, 3 and 5 Charms,
// small generic sets at 2 and 3, or only 2. Seal of the Diamond Mind lowers every tier by one (minimum 2).
// A Horadric item's set aspect (its 1st aspect; the 2nd is always on) works while its set's bonus count is at least 2
// (game condition 829, value 2), and Horadric jewelry adds +1 to its set's count.
//
// Value model (points, only used to compare plans; stable and deterministic):
//   each Charm: its affixes against the build's Charm targets (gradeItem 0-100 → 1-10), +3 when the guide names it;
//   each active set tier: TAL_TIER_POINTS by position (2-piece, 3-piece, full set), times how much the build wants
//     the set (1 for a set the guide uses, else 0.8 when the text names something the build uses, 0.5 for general
//     stats like Damage Reduction or Attack Speed, 0.25 otherwise);
//   each Horadric set aspect it switches on: 6 (wanted stat) or 4.

export const TAL_TIER_POINTS={3:[12,8,20],2:[10,8],1:[12]};
export const TAL_HORADRIC_POINTS={wanted:6,other:4};
const TAL_GENERIC_STAT=/damage reduction|maximum life|resist|armor|attack speed|movement speed|all stats|to all skills|critical|damage\b|barrier|life on hit|block|dodge|thorns|lucky hit/i;
const TAL_COMMON=new Set(['damage','skill','skills','critical','strike','chance','reduction','maximum','life','resistance','resistances','increased','bonus','attack','speed','movement','resource','cost','stats','armor','elites','enemies','seconds','while','your','with','gain','from','that','this','deal','deals','their','each','when','grants','additional','casting','cast','direct','total','percent','healing','potion','lucky','strikes']);
// 0.52.4: cached by text. The best-Charms search tries every combination and re-read the same set text for each one.
const WORDS_CACHE=new Map();
const talWords=s=>{
  const key=typeof s==='string'?s:String(s||'');
  let hit=WORDS_CACHE.get(key);
  if(hit)return hit;
  hit=key.toLowerCase().split(/[^a-z']+/).map(w=>w.replace(/'s$|'/g,'')).filter(w=>w.length>3&&!TAL_COMMON.has(w));
  if(WORDS_CACHE.size>3000)WORDS_CACHE.clear();
  WORDS_CACHE.set(key,hit);return hit;
};
const talCharmItem=i=>Boolean(i)&&/^charms?\d*$/i.test(String(i.slot||''));
const talIsUniqueCharm=i=>/^unique$/i.test(String(i?.rarity||''));
const talRound=n=>Math.round(n*10)/10;
// Two Charms with the same name can never be worn together (Nick, 2026-12-08), so the name is the piece
const PIECE_KEYS=new Map();
const talPieceKey=i=>{const raw=String(i.name||i.catalogKey||i.id||'');let k=PIECE_KEYS.get(raw);if(k===undefined){k=raw.toLowerCase().replace(/\s+/g,' ').trim();if(PIECE_KEYS.size>5000)PIECE_KEYS.clear();PIECE_KEYS.set(raw,k)}return k};
const talClassBit=character=>{const k=String(character?.classId||character?.class||'').toLowerCase();const i=['sorcerer','druid','barbarian','rogue','necromancer','spiritborn','paladin','warlock'].indexOf(k);return i<0?0:1<<i};

/**
 * Every catalog set a Charm could belong to. Season 16 reused names: "Phoba of Survival" is both the pre-Torment
 * Survival Charm (2/3 set) and the Torment one, so a name can point at two sets; a catalog key points at one.
 */
export function talSetCandidates(item,catalog){
  const sets=catalog?.sets;if(!sets||!item)return [];
  const list=Object.values(sets);
  const ofKeys=keys=>list.filter(x=>keys.some(k=>x.charms.includes(k)));
  if(item.catalogKey){const hit=ofKeys([item.catalogKey]);if(hit.length===1)return hit}
  const name=String(item.name||'').toLowerCase().trim();
  const entries=(catalog.items||[]).filter(i=>i.rarity==='Set'&&i.name.toLowerCase()===name);
  if(entries.length){const hit=ofKeys(entries.flatMap(e=>[e.key,...(e.aliases||[])]));if(hit.length)return hit.sort((a,b)=>(b.torment?1:0)-(a.torment?1:0)||a.key.localeCompare(b.key))}
  const setName=item.setName||(/^set$/i.test(item.rarity||'')?String(item.name||'').replace(/^.*?\bof\b\s*/i,''):'');
  const byName=setName?talSetByName(catalog,setName):null;
  return byName?[byName]:[];
}
/** The catalog set a Charm (saved or scanned) belongs to (the current-season one when its name fits two). */
export function talSetOf(item,catalog){return talSetCandidates(item,catalog)[0]||null}
/** Sets for several Charms at once: a name that fits two sets goes with the set most of the other Charms share. */
export function talResolveSets(items,catalog){
  const cands=new Map(items.map(i=>[i,talSetCandidates(i,catalog)]));
  const freq=new Map();
  for(const list of cands.values())for(const x of list)freq.set(x.key,(freq.get(x.key)||0)+1);
  const out=new Map();
  for(const [i,list] of cands)out.set(i,list.length>1?[...list].sort((a,b)=>(freq.get(b.key)-freq.get(a.key))||(b.torment?1:0)-(a.torment?1:0)||a.key.localeCompare(b.key))[0]:list[0]||null);
  return out;
}
/** A catalog set from a name as players, guides or Horadric lines write it ("Frozen Sea", "Breath of the Frozen Sea"). */
export function talSetByName(catalog,name){
  const want=talStems(name);if(!want.length||!catalog?.sets)return null;
  let best=null;
  for(const s of Object.values(catalog.sets)){
    for(const n of [s.short,s.name]){
      const have=talStems(n);if(!have.length)continue;
      const hit=want.filter(w=>have.includes(w)).length;
      const fit=hit/Math.max(want.length,have.length);
      if(hit===Math.min(want.length,have.length)&&fit>(best?.fit||0)){best={s,fit}}
    }
  }
  return best&&best.fit>=0.5?best.s:null;
}
/** A Horadric item's set aspect → {set, needs, countBonus}: which set it reads, the count it needs, and +1 for jewelry. */
export function talHoradricLink(item,catalog){
  const sa=item?.setAspect;if(!sa?.set)return null;
  const affix=sa.key&&catalog?.affixes?.[sa.key];
  const set=(affix?.setKey&&catalog?.sets?.[affix.setKey])||talSetByName(catalog,sa.set);
  // Jewelry reads "+1 Set count to <Set>" (stat "Set count", value 1): the item is that many pieces of the set
  const countText=String(sa.stat||sa.description||sa.name||'');
  const countBonus=/set (bonus )?count|to .*set count/i.test(countText)?Math.max(1,Math.round(Number(sa.value)||Number(String(sa.description||'').match(/\+\s*(\d+)\s*set count/i)?.[1])||1)):0;
  return {set,setName:set?.name||sa.set,needs:Number(affix?.setNeeds)||2,countBonus};
}

/** Every Charm target the build lists, locked ones too (they still say which Charms the guide likes). */
export function talCharmTargets(build){
  const out=[];
  for(const [slot,t] of Object.entries(build?.slots||{}))if(/^charms?\d*$/.test(slot)&&t)out.push(t);
  for(const l of build?.lockedSlots||[])if(l.target&&!out.includes(l.target))out.push(l.target);
  return out;
}
/** The sets the guide wants: named on Charm targets, or listed in the variant's Talisman set bonuses. */
export function talWantedSets(build,catalog){
  const out=new Map();
  const add=n=>{const s=talSetByName(catalog,n);if(s)out.set(s.key,s)};
  for(const t of talCharmTargets(build)){
    if(t.setName)add(t.setName);
    const entry=(catalog?.items||[]).find(i=>i.rarity==='Set'&&i.name.toLowerCase()===String(t.name||'').toLowerCase());
    if(entry?.setKey&&catalog.sets?.[entry.setKey])out.set(entry.setKey,catalog.sets[entry.setKey]);
    else if(t.name&&!/^(unique|mythic)$/i.test(t.rarity||'')&&!entry)add(t.name);
  }
  for(const n of Object.keys(build?.talisman?.setBonuses||{}))add(n);
  return out;
}
/** Words the build cares about (affix targets, skills, aspects), for judging a set the guide doesn't use. */
function talBuildWords(build){
  const w=new Set();
  for(const t of Object.values(build?.slots||{})){if(!t||typeof t!=='object')continue;for(const a of t.affixes||[])for(const x of talWords(a.name))w.add(x);for(const x of talWords(t.aspect))w.add(x)}
  for(const s of build?.skills?.list||build?.skills?.items||[])for(const x of talWords(s?.name||s))w.add(x);
  return w;
}
/** How much the build wants one tier of a set (0..1). */
export function talTierRelevance(set,tier,{wanted,words}){
  if(wanted)return 1;
  const text=String(tier?.text||'');
  if(talWords(text).some(x=>words.has(x)))return 0.8;
  if(TAL_GENERIC_STAT.test(text))return 0.5;
  return 0.25;
}
// 0.78.0 (Nick, 2026-12-14): "+# to Werewolf / Shapeshifting Skills" on a Charm outranks resistances when the build wants it.
// The guide's Charm targets often carry no affixes at all (Mobalytics) or a plain presence check, so a Charm with the skill
// bonus the build is built around scored the same as one with a resistance. A skill line the build wants is worth more
// than the best resist-only Charm (10), per line.
export const TAL_SKILL_BONUS=6;
const SKILL_LINE=/\bskills?\b|^ranks? (of|to)\b/i;
const SKILL_NOT=/damage|cost|cooldown|resource|duration|crit|lucky|chance|speed|rating/i;
// Druid's werewolf and werebear skills are all Shapeshifting skills, so a build for one wants the other's category line too
const SKILL_FAMILY=[['werewolf','werebear','shapeshifting','shapeshift']];
export const talIsSkillLine=name=>{const n=String(name||'');return SKILL_LINE.test(n)&&!SKILL_NOT.test(n)};
const skillWords=name=>String(name||'').toLowerCase().replace(/\b(ranks?|of|to|all|skills?|the|\+|#)\b/g,' ').split(/[^a-z]+/).filter(w=>w.length>2);
const WANTED_CACHE=new WeakMap();
/** Words naming the skill groups the build wants (from its affix targets, skill list and name). */
function talWantedSkillWords(build){
  if(!build||typeof build!=='object')return new Set();
  const hit=WANTED_CACHE.get(build);if(hit)return hit;
  const w=new Set();
  const addFamily=x=>{w.add(x);for(const f of SKILL_FAMILY)if(f.includes(x))for(const y of f)w.add(y)};
  const targets=[...Object.values(build.slots||{}),...(build.lockedSlots||[]).map(l=>l?.target)];
  for(const t of targets){if(!t||typeof t!=='object')continue;for(const a of t.affixes||[])if(talIsSkillLine(a.name))for(const x of skillWords(a.name))addFamily(x)}
  for(const x of skillWords([build.name,build.title,build.variantName].filter(Boolean).join(' ')))addFamily(x);
  for(const sk of build.skills?.list||build.skills?.items||build.skills?.entries||[])for(const x of skillWords(sk?.name||sk))addFamily(x);
  WANTED_CACHE.set(build,w);
  return w;
}
/** Skill lines on a Charm that the build is built around (+# to Werewolf Skills, All Skills, ...). */
export function talWantedSkillLines(item,build){
  const wanted=talWantedSkillWords(build);
  const out=[];
  for(const a of item?.affixes||[]){
    if(a.kind==='temper'||!talIsSkillLine(a.name))continue;
    const words=skillWords(a.name);
    // "All Skills" helps every build; a named group counts when the build uses it
    if(!words.length||words.some(x=>wanted.has(x)))out.push(a);
  }
  return out;
}

/** One Charm on its own: affixes against the build's Charm targets (0-10), +3 when the guide names this Charm. */
export function talCharmValue(item,build){
  const targets=talCharmTargets(build);
  let best=null,named=false;
  for(const t of targets){
    const g=gradeItem({...item,slot:'charm1'},t);
    if(g?.score!=null&&(best==null||g.score>best))best=g.score;
    if(t.name&&isNamedItem(item,t.name))named=true;
  }
  // Every Charm adds some stats, so even one the guide's affixes don't match is worth 1 (better than an empty slot)
  const affix=best==null?3:1+best*0.09;
  const skills=talWantedSkillLines(item,build);
  const skillPts=skills.length*TAL_SKILL_BONUS;
  return {value:talRound(affix+skillPts+(named?3:0)),affix:talRound(affix),named,score:best,skills:skills.map(a=>a.name),skillPts};
}

/** What a set of chosen Charms is worth: per-Charm values, active set tiers, Horadric set aspects switched on. */
function talEvaluate(chosen,ctx){
  const {limits,wanted,words,horadric,sets}=ctx;
  let total=0,wantedPts=0,anySetPts=0,namedVal=0;
  for(const c of chosen){total+=c.value;if(c.named&&!c.duplicate)namedVal+=c.value}
  const counts=new Map(),pieces=new Map();
  for(const c of chosen)if(c.set&&!c.duplicate){counts.set(c.set.key,(counts.get(c.set.key)||0)+1);(pieces.get(c.set.key)||pieces.set(c.set.key,[]).get(c.set.key)).push(c)}
  for(const h of horadric)if(h.link.set&&h.link.countBonus)counts.set(h.link.set.key,(counts.get(h.link.set.key)||0)+h.link.countBonus);
  const setRows=[];
  for(const [key,count] of counts){
    const set=sets[key];if(!set)continue;
    const pts=TAL_TIER_POINTS[set.tiers.length]||TAL_TIER_POINTS[3];
    const isWanted=wanted.has(key);
    const tiers=set.tiers.map((t,i)=>{const need=sealSetTier(t.required,limits);const rk=key+'|'+i+'|'+isWanted,rc=ctx.relCache||(ctx.relCache=new Map());let rel=rc.get(rk);if(rel===undefined){rel=talTierRelevance(set,t,{wanted:isWanted,words});rc.set(rk,rel)}return {...t,need,active:count>=need,points:talRound((pts[i]??pts.at(-1))*rel),relevance:rel}});
    const active=tiers.filter(t=>t.active);
    for(const t of active){total+=t.points;anySetPts+=t.points;if(isWanted)wantedPts+=t.points}
    setRows.push({set,count,wanted:isWanted,tiers,active,next:tiers.find(t=>!t.active)||null,pieces:pieces.get(key)||[]});
  }
  const hRows=horadric.map(h=>{
    const count=h.link.set?counts.get(h.link.set.key)||0:0,needs=sealSetTier(talHoradricNeeds(h.link).needs,limits);
    const active=Boolean(h.link.set)&&count>=needs;
    const stat=String(h.item.setAspect?.stat||h.item.setAspect?.name||'');
    // The build's targets don't change between combinations, so this answer is worked out once per stat for the whole search
    const hp=ctx.horadricPts||(ctx.horadricPts=new Map());
    let pts=hp.get(stat);
    if(pts===undefined){pts=[...talCharmTargets(ctx.build),...Object.values(ctx.build?.slots||{})].some(t=>(t?.affixes||[]).some(a=>affixNameMatch(a.name,stat)))?TAL_HORADRIC_POINTS.wanted:TAL_HORADRIC_POINTS.other;hp.set(stat,pts)}
    // A "+1 Set count" line is the piece itself, not an aspect that switches on: it earns its worth through the set tiers it reaches
    if(h.link.countBonus)pts=0;
    if(active&&!h.link.countBonus){total+=pts;anySetPts+=pts}
    return {item:h.item,set:h.link.set,setName:h.link.setName,count,needs,active,points:pts,countBonus:h.link.countBonus};
  });
  // Nick's order: 1) the guide's set bonuses, then any other set bonus that is active, 2) Charms the guide names (best-affix copy of each name), 3) everything else
  return {total:talRound(total),wantedPts:talRound(wantedPts),setPts:talRound(anySetPts),namedVal:talRound(namedVal),sets:setRows.sort((a,b)=>b.count-a.count||a.set.name.localeCompare(b.set.name)),horadric:hRows};
}

const talByValue=(a,b)=>b.value-a.value||(b.equipped?1:0)-(a.equipped?1:0)||String(a.item.name).localeCompare(String(b.item.name))||String(a.item.id).localeCompare(String(b.item.id));

/** Best combination: every way to take 0..k distinct pieces of each owned set, the rest filled with the best other Charms. */
function talSearch(cands,ctx){
  const {limits}=ctx,slots=limits.charms,uniqueMax=limits.uniqueCharms??1;
  const bySet=new Map(),fill=[];
  for(const c of [...cands].sort(talByValue)){
    if(!c.set){fill.push(c);continue}
    const g=bySet.get(c.set.key)||bySet.set(c.set.key,{set:c.set,pieces:[],seen:new Set()}).get(c.set.key);
    const k=talPieceKey(c.item);
    // Copies of one Charm can't be worn together: only the best copy is a candidate
    if(!g.seen.has(k)){g.seen.add(k);g.pieces.push(c)}
  }
  const groups=[...bySet.values()].sort((a,b)=>a.set.key.localeCompare(b.set.key));
  let best=null;
  const pick=(i,taken,used)=>{
    if(i===groups.length){
      const out=[...taken];let uniques=out.filter(c=>talIsUniqueCharm(c.item)).length;
      const names=new Set(out.map(c=>talPieceKey(c.item)));
      for(const c of fill){if(out.length>=slots)break;const k=talPieceKey(c.item);if(names.has(k))continue;if(talIsUniqueCharm(c.item)){if(uniques>=uniqueMax)continue;uniques++}if(c.value>0||c.equipped){out.push(c);names.add(k)}}
      const ev=talEvaluate(out,ctx);
      // Ties keep what is equipped, then lean toward the guide's sets
      const tie=out.filter(c=>c.equipped).length*0.01+out.filter(c=>c.set&&ctx.wanted.has(c.set.key)).length*0.005;
      const score=ev.wantedPts*1e8+ev.setPts*1e5+ev.namedVal*1e3+ev.total+tie+(ctx.boost&&out.some(c=>c.item.id===ctx.boost)?1e6:0);
      if(!best||score>best.score+1e-9)best={score,chosen:out,ev};
      return;
    }
    const g=groups[i];
    for(let k=0;k<=Math.min(g.pieces.length,slots-used);k++)pick(i+1,[...taken,...g.pieces.slice(0,k)],used+k);
  };
  pick(0,[],0);
  return best;
}

/**
 * The Charms to wear right now, set bonuses included.
 * @param o.character, o.build (effective build after limitTalisman: carries talismanLimits), o.items (all saved items),
 *   o.characters (for the shared stash), o.catalog (with sets), o.extra (scanned Charms not saved yet)
 * @returns {plan:[{item,value,set,equipped,duplicate}], current, value, currentValue, gain, changed, sets, horadric,
 *   equip:[items], remove:[items], steps:[text], skipped:[{item, why}], next:[{set, missing, tier}], limits}
 */
export function talCharmPlan({character,build,items=[],characters=[],catalog=null,extra=[],candidates=null,owned:ownedIn=null,horadric:horadricIn=null}={}){
  if(!character||!catalog?.sets)return null;
  const limits=build?.talismanLimits||talismanLimits(character,items);
  const equipment=character.equipment||{};
  const wornIds=new Set(TAL_CHARM_SLOTS.map(s=>equipment[s]).filter(Boolean));
  const bit=talClassBit(character);
  // ownedIn: the app's own list of what this character can take from its stash (same rules as the stash scan)
  const owned=candidates||(ownedIn?[...items.filter(i=>wornIds.has(i.id)),...ownedIn.filter(i=>talCharmItem(i)&&!wornIds.has(i.id))]:null)||items.filter(i=>talCharmItem(i)&&(wornIds.has(i.id)||(!['salvaged','ignored','removed','withdrawal'].includes(String(i.location||''))&&!i.ignored&&(i.ownerCharacterId===character.id||i.location==='stash'||!i.ownerCharacterId)&&!(characters||[]).some(o=>o.id!==character.id&&Object.values(o.equipment||{}).includes(i.id)))));
  const pool=[...owned,...extra.filter(talCharmItem)];
  const cands=[];
  const setFor=talResolveSets(pool,catalog);
  for(const item of pool){
    const set=setFor.get(item);
    // Class sets can't be worn by other classes
    if(set&&bit&&set.cls&&set.cls!==255&&!(set.cls&bit))continue;
    if(item.classIds?.length&&character.classId&&!item.classIds.includes(character.classId))continue;
    const v=talCharmValue(item,build);
    cands.push({item,set,value:v.value,affix:v.affix,named:v.named,equipped:wornIds.has(item.id),scanned:extra.includes(item)});
  }
  // A guide set named like a set the owned Charms resolved to ("Practiced Technique" is a pre-Torment and a Torment set)
  const sameSetName=(a,b)=>{const x=talStems(a.short||a.name),y=talStems(b.short||b.name);return x.length&&x.length===y.length&&x.every(w=>y.includes(w))};
  const wantedRaw=talWantedSets(build,catalog),wanted=new Map();
  for(const [k,w] of wantedRaw){const own=cands.find(c=>c.set&&c.set.key!==k&&sameSetName(c.set,w));const use=own?own.set:w;wanted.set(use.key,use)}
  const ownedCounts=new Map();
  for(const c of cands)if(c.set){const m=ownedCounts.get(c.set.key)||new Set();m.add(talPieceKey(c.item));ownedCounts.set(c.set.key,m)}
  // horadricIn: the Horadric items to count instead of the worn ones ("what if this ring were on", src/set-count.mjs)
  const horadric=(horadricIn||Object.entries(equipment).filter(([s,id])=>id&&!/^charm\d$/.test(s)&&s!=='seal').map(([,id])=>items.find(i=>i.id===id))).filter(i=>i?.setAspect).map(item=>({item,link:talHoradricLink(item,catalog)})).filter(h=>h.link);
  const ctx={limits,wanted,words:talBuildWords(build),horadric,sets:catalog.sets,build};
  const best=talSearch(cands,ctx);
  const currentChosen=cands.filter(c=>c.equipped).sort(talByValue);
  // Copies of one Charm worn together (older records): only the first counts
  const seen=new Set();const current=currentChosen.map(c=>{const k=talPieceKey(c.item);if(seen.has(k))return {...c,duplicate:true,value:0};seen.add(k);return c});
  const curEv=talEvaluate(current,ctx);
  const plan=best?best.chosen:[];
  const ev=best?best.ev:curEv;
  const planIds=new Set(plan.map(c=>c.item.id));
  const changed=plan.some(c=>!c.equipped)||current.some(c=>!planIds.has(c.item.id));
  const result={limits,plan,current,value:ev.total,currentValue:curEv.total,gain:talRound(ev.total-curEv.total),changed:changed&&ev.total>curEv.total+0.05,
    sets:ev.sets,currentSets:curEv.sets,horadric:ev.horadric,currentHoradric:curEv.horadric,wanted:[...ctx.wanted.values()],
    owned:Object.fromEntries([...ownedCounts].map(([k,v])=>[k,v.size])),
    equip:plan.filter(c=>!c.equipped).map(c=>c.item),remove:current.filter(c=>!planIds.has(c.item.id)).map(c=>c.item),skipped:[],next:[],steps:[]};
  if(!result.changed){result.equip=[];result.remove=[]}
  // Why each Charm worth wearing on its own (or from the guide's set) is left out: what wearing it would cost
  const label=i=>talLabel(i,items);
  const chosenNames=new Set(plan.map(c=>talPieceKey(c.item)));
  const leftOut=cands.filter(c=>!planIds.has(c.item.id)&&(c.named||(c.set&&ctx.wanted.has(c.set.key))||c.value>=Math.min(...plan.map(p=>p.value),Infinity)));
  for(const c of leftOut.slice(0,6)){
    const forced=talSearch(cands,{...ctx,boost:c.item.id});
    const loss=forced?talRound(ev.total-forced.ev.total):null;
    const s=c.set&&result.sets.find(r=>r.set.key===c.set.key);
    let why;
    if(c.set&&ctx.wanted.has(c.set.key)&&!(s?.active.length)){
      const have=new Set(cands.filter(x=>x.set?.key===c.set.key).map(x=>talPieceKey(x.item))).size,need=sealSetTier(c.set.tiers[0]?.required??2,limits);
      why=have<need?'you own '+have+' of the '+need+' '+c.set.name+' Charms its first bonus needs, so on '+(have===1?'its':'their')+' own '+(have===1?'it gives':'they give')+' no set bonus'+(loss!=null&&loss>0?', and wearing '+(have===1?'it':'them')+' would cost '+loss+' points':'')+'.'
        :'wearing it would cost '+loss+' points.';
    }else if(chosenNames.has(talPieceKey(c.item)))why='Another '+c.item.name+' is picked: two Charms with the same name can’t be worn together.';
    else why=loss!=null&&loss>0?'wearing it instead would cost '+loss+' points ('+(c.value)+' on its own).':'about the same value as what’s picked.';
    result.skipped.push({item:c.item,why,loss});
  }
  // Next: the guide's sets whose next tier is in reach
  for(const set of ctx.wanted.values()){
    // Counted from what is owned, not only what the plan wears
    const count=new Set(cands.filter(x=>x.set?.key===set.key).map(x=>talPieceKey(x.item))).size;
    const tier=set.tiers.map(t=>({...t,need:sealSetTier(t.required,limits)})).find(t=>t.need>count);
    if(tier&&tier.need<=limits.charms)result.next.push({set,have:count,missing:tier.need-count,tier});
  }
  result.steps=talPlanSteps(result,label);
  return result;
}

const talList=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1);
const talTierName=(set,t)=>t.required===set.tiers.at(-1).required&&set.tiers.length>1?'full-set ('+t.need+')':t.need+'-piece';

/** Plain steps for the Talisman tab and the upgrade queue. */
export function talPlanSteps(r,label=i=>i.name){
  const steps=[];
  if(!r.plan.length)return ['No Charms recorded yet. Scan your Charms to get a recommendation.'];
  const curActive=new Set(r.currentSets.flatMap(s=>s.active.map(t=>s.set.key+'|'+t.required)));
  for(const s of r.sets){
    if(!s.active.length)continue;
    const top=s.active.at(-1),isNew=!curActive.has(s.set.key+'|'+top.required);
    const names=s.pieces.map(c=>label(c.item)).sort((a,b)=>a.localeCompare(b));
    steps.push((r.changed&&s.pieces.some(c=>!c.equipped)?'Equip ':'Keep ')+talList(names)+': '+(isNew?'activates ':'keeps ')+s.set.name+'’s '+talTierName(s.set,top)+' bonus'+(s.active.length>1?' (and the '+s.active.slice(0,-1).map(t=>talTierName(s.set,t)).join(', ')+')':'')+(s.wanted?'':' (not the guide’s set, but it helps now)')+'.');
  }
  const loose=r.plan.filter(c=>!c.set||c.duplicate||!r.sets.find(s=>s.set.key===c.set.key)?.active.length);
  if(loose.length)steps.push((r.changed&&loose.some(c=>!c.equipped)?'Fill the other slot'+(loose.length===1?'':'s')+' with ':'Keep ')+talList(loose.map(c=>label(c.item)))+' for '+(loose.length===1?'its':'their')+' affixes.');
  for(const h of r.horadric){
    const before=r.currentHoradric.find(x=>x.item.id===h.item.id);
    const what=label(h.item)+' ('+h.setName+': '+(h.item.setAspect.stat||h.item.setAspect.name||'')+')';
    if(h.countBonus){if(h.set||h.setName)steps.push('Keep '+label(h.item)+': +'+h.countBonus+' Set count to '+(h.set?.name||h.setName)+', so it counts as '+h.countBonus+' '+(h.set?.name||h.setName)+' Charm'+(h.countBonus===1?'':'s')+' ('+h.count+' of the set in this plan).');continue}
    if(h.active)steps.push((before?.active?'The set aspect on '+what+' stays active':'Switches on the set aspect on '+what)+': '+h.count+' '+(h.set?.name||h.setName)+' Charm'+(h.count===1?'':'s')+' worn, '+h.needs+' needed.');
    else steps.push('The set aspect on '+what+' stays off: it needs '+h.needs+' '+(h.set?.name||h.setName)+' Charms, '+h.count+' in this plan. Its 2nd aspect still works.');
  }
  // Near-ties aren't worth a line; the guide's set pieces and real losses are
  for(const s of r.skipped)if(s.loss==null||s.loss>=0.5||/guide|same name|own \d/.test(s.why))steps.push('Skip '+label(s.item)+': '+s.why);
  if(r.remove.length)steps.push('Take off '+talList(r.remove.map(label))+' (back to the stash).');
  for(const n of r.next)steps.push('Next: '+n.missing+' more '+n.set.name+' Charm'+(n.missing===1?'':'s')+' (you own '+n.have+') turn'+(n.missing===1?'s':'')+' on its '+talTierName(n.set,n.tier)+' bonus: '+String(n.tier.text||'').slice(0,140)+(String(n.tier.text||'').length>140?'…':''));
  return steps;
}

/** Charm slots for the plan: kept Charms stay where they are, new ones fill the freed slots in order. */
export function talPlanSlots(character,plan,limits){
  const eq=character?.equipment||{},open=(limits?.slots||TAL_CHARM_SLOTS);
  const ids=new Set(plan.map(c=>c.item?.id||c.id));
  const out=[],used=new Set();
  for(const s of open)if(eq[s]&&ids.has(eq[s])){used.add(s);out.push({slot:s,itemId:eq[s],keep:true})}
  const freeSlots=open.filter(s=>!used.has(s));
  for(const c of plan){const id=c.item?.id||c.id;if(out.some(o=>o.itemId===id))continue;const s=freeSlots.shift();if(s)out.push({slot:s,itemId:id,keep:false})}
  const clear=open.filter(s=>eq[s]&&!ids.has(eq[s]));
  return {assign:out,clear:clear.filter(s=>!out.some(o=>o.slot===s))};
}

/** For a scanned Charm: would it make the best Charm combination, and why. */
export function talScanAdvice(scanned,ctx){
  if(!talCharmItem(scanned)||!ctx?.character)return null;
  const tmp={...scanned,id:scanned.id||'scan:new'};
  const before=talCharmPlan(ctx);
  const after=talCharmPlan({...ctx,extra:[tmp]});
  if(!before||!after)return null;
  const inPlan=after.plan.some(c=>c.item.id===tmp.id),gain=talRound(after.value-before.value);
  const set=talSetOf(tmp,ctx.catalog),row=set&&after.sets.find(s=>s.set.key===set.key);
  const tier=row?.active.at(-1);
  const text=inPlan&&gain>0.05?'Equip: it belongs in your best Charm combination (+'+gain+' points)'+(tier&&row.pieces.some(c=>c.item.id===tmp.id)?', '+(before.sets.find(s=>s.set.key===set.key)?.active.at(-1)?.required===tier.required?'keeps ':'activates ')+set.name+'’s '+talTierName(set,tier)+' bonus':'')+'.'
    :set?'Not in your best Charms right now'+(row?' ('+row.count+' '+set.short+' in the best plan)':'')+'. Keep it if you’re collecting '+set.short+'.':'Not in your best Charms right now.';
  return {equip:inPlan&&gain>0.05,gain,text,plan:after};
}

/** Talisman set progress for build fit: share of the guide's set tiers (that fit the Seal) active now, 0..1. */
export function talSetProgress({character,build,items=[],catalog=null}={}){
  if(!character||!catalog?.sets)return null;
  const wanted=talWantedSets(build,catalog);if(!wanted.size)return null;
  const limits=build?.talismanLimits||talismanLimits(character,items);
  const r=talCharmPlan({character,build,items,catalog,candidates:TAL_CHARM_SLOTS.map(s=>character.equipment?.[s]).filter(Boolean).map(id=>items.find(i=>i.id===id)).filter(Boolean)});
  let have=0,total=0;const parts=[];
  for(const set of wanted.values()){
    const row=r?.currentSets.find(s=>s.set.key===set.key);const count=row?.count||0;
    const reach=set.tiers.filter(t=>sealSetTier(t.required,limits)<=limits.charms);
    const on=reach.filter(t=>count>=sealSetTier(t.required,limits)).length;
    have+=on;total+=reach.length;parts.push(set.name+': '+on+' of '+reach.length+' bonus'+(reach.length===1?'':'es')+' on');
  }
  return total?{ratio:have/total,have,total,detail:parts.join(' · ')}:null;
}

/** Would equipping this Charm put two Charms with the same name on the character? Returns the worn copy, or null. */
export function talSameNameWorn(character,item,items=[]){
  if(!character||!talCharmItem(item))return null;
  const k=talPieceKey(item);
  for(const s of TAL_CHARM_SLOTS){const id=character.equipment?.[s];if(!id||id===item.id)continue;const o=items.find(i=>i.id===id);if(o&&talPieceKey(o)===k)return {slot:s,item:o}}
  return null;
}
