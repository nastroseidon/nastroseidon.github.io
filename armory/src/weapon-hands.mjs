// Weapon hands: a two-handed weapon (Polearm, Staff, Bow, Crossbow, Glaive, Quarterstaff, Two-Handed Axe / Mace /
// Scythe / Sword) leaves no hand free for an offhand (Shield, Focus, Totem). With a one-handed weapon the offhand
// counts normally. Like the Seal's Charm slots (src/talisman.mjs), a build's offhand target that the character
// can't wear shows as locked, not missing: it is left out of needs, upgrades, Farm, stash and scan suggestions
// and the build fit score.
// Pure functions (browser + Node). Top-level names start with hand/HAND/weaponHands because the portable edition
// concatenates every module into one script.
//
// Source (2026-12-08): game data itemTypes (Maxroll data.min.json): item label 8 = one-handed, 9 = two-handed.
//   Two-handed: Axe2H, Mace2H, Scythe2H, Sword2H, Polearm, Staff (all classes), Bow, Crossbow2H, Glaive, Quarterstaff.
//   One-handed: Axe, Berserker Axe, Dagger, Flail, Mace, Phase Blade, Scythe, Sword, Wand.
// Barbarian (Arsenal: two-handed bludgeoning + slashing, dual-wield), Rogue (dual-wield + ranged) and Spiritborn
// (Glaive / Quarterstaff / Polearm only) have no offhand slot at all.

export const HAND_TWO_TYPES=['Bow','Crossbow','Glaive','Polearm','Quarterstaff','Staff','Two-Handed Axe','Two-Handed Mace','Two-Handed Scythe','Two-Handed Sword'];
export const HAND_ONE_TYPES=['Axe','Berserker Axe','Dagger','Flail','Mace','Phase Blade','Scythe','Sword','Wand'];
export const HAND_NO_OFFHAND={barbarian:'Barbarians use the Arsenal (two-handed and dual-wield weapons), not an offhand.',rogue:'Rogues dual-wield and carry a ranged weapon, not an offhand.',spiritborn:'Spiritborn only wield two-handed weapons (Glaive, Quarterstaff, Polearm).'};

/** The choices for "Which weapon do you wield?" (key -> hands). */
export const HAND_CHOICES=[
  {key:'1h',label:'One-handed weapon + offhand',hands:'1h'},
  {key:'2h',label:'Two-handed weapon (no offhand)',hands:'2h'},
];

/** Slot art Nick paints (WebP). The app falls back to the drawn icon when a file is missing. */
export const HAND_SLOT_ART={'1h':'assets/icons/slots/1h-weapon.webp','2h':'assets/icons/slots/2h-weapon.webp'};

const TWO=/\b(two[- ]?hand(ed)?|2[- ]?h(and(ed)?)?|polearm|quarter ?staff|staff|glaive|bow|crossbow)\b/i;
const ONE=/\b(one[- ]?hand(ed)?|1[- ]?h(and(ed)?)?|axe|dagger|flail|mace|phase blade|scythe|sword|wand)\b/i;

/** '2h', '1h' or null for a weapon type or a name that says it ("Insight (2H scythe)", "Two-Handed Sword"). */
export function handsOfType(text){
  const s=String(text||'').trim();if(!s)return null;
  if(/[a-z]2h$/i.test(s))return '2h';   // game type keys: Axe2H, Crossbow2H
  if(TWO.test(s))return '2h';
  if(ONE.test(s))return '1h';
  return null;
}

/** A weapon item's or build target's hands, from its type first, then its name; a catalog lookup by name helps uniques. */
export function handsOf(thing,catalog=null){
  if(!thing)return null;
  for(const k of ['weaponType','itemType','typeName','baseType','type']){const h=handsOfType(thing[k]);if(h)return h}
  const name=thing.name||thing.item;
  if(catalog?.items&&name){
    const n=String(name).toLowerCase().replace(/\s*\(.*\)\s*$/,'');
    const hit=catalog.items.find(i=>i.slot==='weapon'&&String(i.name).toLowerCase()===n);
    if(hit){const h=handsOfType(hit.typeName);if(h)return h}
  }
  return handsOfType(name);
}

const handLabel=h=>h==='2h'?'two-handed':h==='1h'?'one-handed':'unknown';

/**
 * What the character wields.
 * Order: the choice set by hand (character.weaponHands '1h'|'2h'), then the equipped weapon, then the build's
 * planned weapon, else unknown (the offhand counts, as before).
 * @returns {hands:'1h'|'2h'|null, source:'picked'|'equipped'|'planned'|'unknown', offhand:boolean, noOffhandClass,
 *           weapon:{name,hands}|null, planned:{name,hands}|null, art}
 */
export function weaponHands(character,items=[],build=null,catalog=null){
  const classNote=HAND_NO_OFFHAND[String(character?.classId||'').toLowerCase()]||null;
  const id=character?.equipment?.weapon,item=id?items.find(i=>i.id===id)||null:null;
  const weapon=item?{name:item.name||null,hands:handsOf(item,catalog)}:null;
  const t=build?.slots?.weapon,planned=t?{name:t.name||t.item||null,hands:handsOf(t,catalog)}:null;
  let hands=null,source='unknown';
  const picked=character?.weaponHands;
  if(picked==='1h'||picked==='2h'){hands=picked;source='picked'}
  else if(weapon?.hands){hands=weapon.hands;source='equipped'}
  else if(planned?.hands){hands=planned.hands;source='planned'}
  return {hands,source,offhand:!classNote&&hands!=='2h',noOffhandClass:classNote,weapon,planned,art:hands?HAND_SLOT_ART[hands]:null};
}

/**
 * Apply the hands to an effective build: with a two-handed weapon (or a class without an offhand) the offhand
 * target moves out of slots into offhandLock {slot, target, reason}.
 * @returns a new build with {slots, offhandLock|null, weaponHands}
 */
export function limitOffhand(build,hands){
  if(!build||!hands)return build;
  const slots={...(build.slots||{})};
  let lock=null;
  if(slots.offhand&&!hands.offhand){
    const weaponWord=hands.source==='picked'?'you set a two-handed weapon':hands.source==='planned'?'the build plans a two-handed weapon'+(hands.planned?.name?' ('+hands.planned.name+')':''):'your two-handed weapon'+(hands.weapon?.name?' ('+hands.weapon.name+')':'')+' leaves no hand free';
    lock={slot:'offhand',target:slots.offhand,reason:hands.noOffhandClass||('Locked: '+weaponWord+'.')};
    delete slots.offhand;
  }
  return {...build,slots,offhandLock:lock,weaponHands:hands};
}

/** Both limits a character puts on a build: the Seal's Charm slots are applied by the caller; this adds the offhand. */
export function limitHands(build,character,items=[],catalog=null){
  if(!build||!character)return build;
  return limitOffhand(build,weaponHands(character,items,build,catalog));
}

/** One line for the weapon box: what the character wields and where it came from. */
export function handsSummary(h){
  if(!h)return '';
  if(h.noOffhandClass)return h.noOffhandClass;
  if(!h.hands)return 'Weapon not recorded: the offhand counts. Set your weapon to lock the offhand for a two-hand weapon.';
  const from=h.source==='picked'?'set by you':h.source==='equipped'?'from '+(h.weapon?.name||'the equipped weapon'):'from the build’s planned '+(h.planned?.name||'weapon');
  const what=h.hands==='2h'?'Two-handed weapon, so no offhand':'One-handed weapon, so the offhand counts';
  const plan=h.planned?.hands&&h.planned.hands!==h.hands?' The build plans a '+handLabel(h.planned.hands)+' weapon'+(h.planned.hands==='1h'?' with an offhand':'')+'.':'';
  return what+' ('+from+').'+plan;
}
