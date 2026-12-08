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
    cap=sealCapacity(choice?{name:choice.name,rarity:choice.rarity,ancestral:choice.ancestral,slotsUnlocked:picked.charms??null}:picked);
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
//      Controlled enemies). Green text before the item was ever equipped, grey once it has been, and gold only
//      while the character wears all five Charms of that set. Only the gold one does anything.
//   2. the normal Legendary aspect (gold text).
// The set aspect is never an affix, never an imprintable aspect, and never counts toward grades or fit
// unless it is active. Items keep it as item.setAspect = {set, stat, name, value, unit, min, max, description,
// tone, key}.
export const TAL_SET_CHARMS_NEEDED=5;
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
 * Is a Horadric item's set aspect active for this character? Active only when the character wears every Charm
 * the set needs (five; one fewer with Seal of the Diamond Mind). Without a character or Charm records, the
 * tooltip colour decides: only gold is active.
 * @returns {active:true|false|null, worn, needed, known, text, short, tone}
 */
export function setAspectStatus(item,{character=null,items=[],catalog=null}={}){
  const sa=item?.setAspect;if(!sa)return null;
  const limits=character?talismanLimits(character,items):null;
  const setCharms=talSetCharms(catalog,sa),keys=new Set(setCharms.map(c=>c.key)),names=new Set(setCharms.map(c=>c.name.toLowerCase()));
  // Class sets have five Charms; the small generic sets two or three
  const needed=sealSetTier(Math.min(TAL_SET_CHARMS_NEEDED,setCharms.length||TAL_SET_CHARMS_NEEDED),limits);
  const want=talStems(sa.set);
  const isSetCharm=i=>Boolean(i)&&(keys.has(i.catalogKey)||names.has(String(i.name||'').toLowerCase().trim())
    ||!setCharms.length&&/^set$/i.test(i.rarity||'')&&want.length>0&&talStems(String(i.name||'').replace(/^.*?\bof\b/i,'')).every(w=>want.includes(w)));
  let worn=null;
  // Only when the character's Charms are recorded at all; otherwise the tooltip colour is the evidence
  const charmItems=character?TAL_CHARM_SLOTS.map(s=>character.equipment?.[s]).filter(Boolean).map(id=>items.find(x=>x.id===id)).filter(Boolean):[];
  if(charmItems.length){
    const seen=new Set();
    for(const i of charmItems)if(isSetCharm(i))seen.add((i.catalogKey||i.name).toLowerCase());
    worn=seen.size;
  }
  const tone=sa.tone||null,setName=sa.set;
  let active;
  if(worn!=null)active=worn>=needed;
  else active=tone==='gold'?true:tone?false:null;
  const charmWord=n=>n+' '+setName+' Charm'+(n===1?'':'s');
  const text=active===true?(worn!=null?'Active: '+charmWord(worn)+' equipped.':'Active: shown in gold, so the full '+setName+' set is equipped.')
    :worn!=null?'Inactive: '+needed+' '+setName+' Charms needed, '+worn+' equipped. It doesn’t count until the set is complete.'
    :'Inactive unless all '+needed+' '+setName+' Charms are equipped'+(tone==='grey'?' (grey in game: the set isn’t complete).':tone==='green'?' (green in game: the item hasn’t been equipped yet).':'.');
  return {active,worn,needed,known:worn!=null||tone!=null,tone,text,short:active===true?'Set aspect: active':'Set aspect: inactive, '+needed+' charms needed'+(worn!=null?' ('+worn+' worn)':'')};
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
