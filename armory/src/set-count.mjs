// Set-count jewelry (0.67.0). Nick (2026-12-12): some rings and amulets carry a Horadric line "+1 Set count to <Talisman set>"
// (stat "Set count", value 1; "possibly more"). Worn, the item counts as that many pieces of the set, a free set point:
// four Charms of the build's set plus the ring reach the full-set bonus, and the fifth Charm slot goes to a Charm of another
// set for a second stack of bonuses. The app used to read the line only as a note, so a ring tuned for the build's set graded
// like any ring and was never suggested.
//
// The reading: a set-count item is worth what the best Charm plan gains from its +N (src/talisman.mjs talCharmPlan with the
// item's Set count added), measured in plan points and turned into item-score points (SETCOUNT_MAX at most) that are added
// to its build score, now and potential alike (a Set count line can't be crafted, so it never changes). The base it is
// measured against is the other set-count jewelry the character wears: an amulet replaces the worn amulet; a ring that is
// not worn replaces a ring, so at most one other set-count ring stays in the base; a worn item is measured without itself.
// gradeItem reads target.setCountPerk(item) (a function limitSetCount puts on the ring and amulet targets).
// Pure functions (browser + Node). Top-level names start with setCount/SETCOUNT: the portable edition concatenates modules.
import {talCharmPlan,talHoradricLink,talismanLimits} from './talisman.mjs';
import {gradeItem} from './item-grade.mjs';

export const SETCOUNT_MAX=20;                       // item-score points a full perk can add (a 0-100 score)
export const SETCOUNT_SLOTS=['ring1','ring2','amulet'];
const setCountJewelry=slot=>/^(ring\d?|amulet)$/.test(String(slot||''));

/** {set, setName, bonus} for an item with a "+N Set count to <Set>" line, else null. Needs the catalog's sets. */
export function setCountOf(item,catalog){
  if(!item?.setAspect||!catalog?.sets)return null;
  const link=talHoradricLink(item,catalog);
  return link?.countBonus>0&&link.set?{set:link.set,setName:link.setName,bonus:link.countBonus}:null;
}

const setCountCache=new Map();
const setCountItemSig=i=>[i.id,i.catalogKey||i.name,i.location,i.ownerCharacterId||'',(i.affixes||[]).map(a=>a.name+':'+a.value).join(',')].join('~');
function setCountSignature({character,build,items,catalog,base,item,link}){
  const charms=items.filter(i=>/^charms?\d*$/.test(String(i.slot||''))&&!['salvaged','ignored','removed','withdrawal'].includes(String(i.location||''))).map(setCountItemSig).sort().join('|');
  const targets=Object.entries(build?.slots||{}).filter(([s])=>/^charms?\d*$/.test(s)).map(([s,t])=>s+':'+(t?.name||'')+(t?.setName||'')+(t?.affixes||[]).map(a=>a.name+a.weight).join(',')).join('|');
  return [character.id,JSON.stringify(character.equipment||{}),JSON.stringify(build?.talismanLimits||null),targets,JSON.stringify(Object.keys(build?.talisman?.setBonuses||{})),charms,link.set.key,link.countBonus,base.map(i=>i.id+':'+(i.setAspect?.set||'')).join(','),catalog.gameDataVersion||''].join('#');
}

/** Worn set-count jewelry that stays on when `item` is the piece being judged (see the reading at the top of this file). */
function setCountBase(item,character,items,catalog){
  const eq=character.equipment||{};
  const worn=Object.entries(eq).filter(([s,id])=>id&&setCountJewelry(s)&&id!==item.id).map(([s,id])=>({slot:s,item:items.find(i=>i.id===id)})).filter(w=>w.item&&setCountOf(w.item,catalog));
  const amulet=/^amulet$/.test(String(item.slot||'')),isWorn=Object.values(eq).includes(item.id);
  // An amulet replaces the worn amulet; every worn ring stays
  let keep=amulet?worn.filter(w=>w.slot!=='amulet'):worn;
  // A ring that isn't worn replaces a ring: of the worn rings only the best set-count one stays
  if(!amulet&&!isWorn){
    const rings=worn.filter(w=>w.slot!=='amulet').sort((a,b)=>setCountOf(b.item,catalog).bonus-setCountOf(a.item,catalog).bonus||a.slot.localeCompare(b.slot));
    keep=[...worn.filter(w=>w.slot==='amulet'),...rings.slice(0,1)];
  }
  return keep.map(w=>w.item);
}

/**
 * What a set-count item adds for this character's build: {points (item-score points, 0..SETCOUNT_MAX), gain (plan points),
 * set, setName, bonus, detail, plan}. null when the item has no Set count line or the game data has no set for it.
 */
export function setCountPerk(item,{character,build,items=[],catalog=null,characters=[]}={}){
  const link=setCountOf(item,catalog);
  if(!link||!character||!build)return null;
  const base=setCountBase(item,character,items,catalog);
  const sig=setCountSignature({character,build,items,catalog,base,item,link:{set:link.set,countBonus:link.bonus}});
  let hit=setCountCache.get(sig);
  if(!hit){
    const run=horadric=>talCharmPlan({character,build,items,characters,catalog,horadric});
    const without=run(base),withIt=run([...base,item]);
    hit={without:without?.value??0,withIt:withIt?.value??0,sets:withIt?.sets||[],changed:Boolean(withIt?.changed),plan:withIt};
    if(setCountCache.size>300)setCountCache.clear();
    setCountCache.set(sig,hit);
  }
  const gain=Math.max(0,Math.round((hit.withIt-hit.without)*10)/10);
  const points=Math.min(SETCOUNT_MAX,Math.round(gain));
  const row=hit.sets.find(s=>s.set.key===link.set.key);
  const detail=gain>0
    ?'+'+link.bonus+' Set count to '+link.setName+' counts as '+link.bonus+' more '+link.setName+' Charm'+(link.bonus===1?'':'s')+' ('+(row?row.count:link.bonus)+' of the set with it), worth '+gain+' plan points in your best Charm combination'
    :'+'+link.bonus+' Set count to '+link.setName+': it doesn’t reach another bonus tier for this build, so it adds nothing to the score';
  return {points,gain,set:link.set,setName:link.setName,bonus:link.bonus,detail,plan:hit.plan};
}

/**
 * Put target.setCountPerk(item) on the ring and amulet targets so gradeItem can add the perk. Apply after limitTalisman
 * (the Seal's Charm slots decide how many Charms the set count competes with). Without game data sets nothing changes.
 */
export function limitSetCount(build,character,items=[],catalog=null,{characters=[]}={}){
  if(!build?.slots||!character||!catalog?.sets)return build;
  const slots={...build.slots};let any=false;
  const ctx={character,build,items,catalog,characters};
  for(const s of SETCOUNT_SLOTS)if(slots[s]){slots[s]={...slots[s],setCountPerk:item=>setCountPerk(item,ctx)};any=true}
  return any?{...build,slots}:build;
}

/**
 * Is wearing `item` in place of `worn` safe for the build? False when the build's target needs an aspect (or a named unique)
 * that the worn piece has and `item` lacks (Blood Howl on the amulet), or when `item` fits the target worse than the worn piece
 * on its own, set count left out. An empty slot is always safe.
 */
export function setCountSwapSafe(item,worn,target){
  if(!worn||!target)return true;
  const bare={...target};delete bare.setCountPerk;
  const a=gradeItem(item,bare),b=gradeItem(worn,bare);
  if(b?.aspect?.matched&&!a?.aspect?.matched)return false;
  if(b?.identity?.matched&&!a?.identity?.matched)return false;
  return (a?.raw??0)>=(b?.raw??0)-0.001;
}

/**
 * Set-count jewelry the character doesn't wear that would raise the Charm plan: [{item, slot, perk, replaces}], best first.
 * `replaces` is the worn piece it would take the place of (null for an empty slot).
 */
export function setCountSuggestions({character,build,items=[],catalog=null,characters=[],owned=null}={}){
  if(!character||!build||!catalog?.sets)return [];
  const eq=character.equipment||{},wornIds=new Set(Object.values(eq));
  const pool=(owned||items).filter(i=>setCountJewelry(i.slot)&&!wornIds.has(i.id)&&!['salvaged','ignored','removed','withdrawal'].includes(String(i.location||''))&&!i.ignored&&!(i.classIds?.length&&character.classId&&!i.classIds.includes(character.classId)));
  const out=[];
  for(const item of pool){
    const perk=setCountPerk(item,{character,build,items,catalog,characters});
    if(!perk||perk.gain<=0.05)continue;
    const amulet=/^amulet$/.test(String(item.slot));
    const slots=amulet?['amulet']:['ring1','ring2'];
    const cands=slots.map(s=>({slot:s,cur:items.find(i=>i.id===eq[s])||null}));
    // Nick (2026-12-12): the set count never overrides the build. Only slots where the swap keeps what the build needs are offered
    const safe=cands.filter(c=>setCountSwapSafe(item,c.cur,build.slots?.[c.slot]));
    if(!safe.length)continue;
    // Replace the empty slot first, else the worn piece without a set count, else the first
    const pick=safe.find(c=>!c.cur)||safe.find(c=>!setCountOf(c.cur,catalog))||safe[0];
    out.push({item,slot:pick.slot,perk,replaces:pick.cur});
  }
  return out.sort((a,b)=>b.perk.gain-a.perk.gain||String(a.item.name).localeCompare(String(b.item.name)));
}
