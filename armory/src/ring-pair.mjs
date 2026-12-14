// Ring 1 and Ring 2 are one kind of item: only a placement, like the Charms on the Talisman. A guide lists two
// ring targets (ring1, ring2); whichever ring sits in whichever slot, the pair is scored against the two targets
// in the best arrangement, so moving a ring from slot 1 to slot 2 never changes its score or the plan.
// limitRings(build, character, items) returns the build with ring1/ring2 targets handed to the worn rings.
// Pure functions (browser + Node). Top-level names start with ring/RING: the portable edition concatenates modules.
import {gradeItem,affixNameMatch} from './item-grade.mjs';

export const RING_SLOTS=['ring1','ring2'];

// A temper can't be undone, so a ring already tempered with a ring's guide temper belongs to that target before the
// score is looked at (0.77.9: Nick's ring had the Critical Strike Damage temper of ring 1's target, but ring 2's target
// scored higher because ring 1's wants an imprinted aspect, so the plan pushed ring 2's Restore Primary Resource temper).
const ringTemperNames=t=>t?.tempers?.length?t.tempers.map(x=>x.name):t?.temper?String(t.temper).split('/').map(x=>x.trim()).filter(Boolean):[];
const ringTemperHits=(item,target)=>{
  const have=(item?.affixes||[]).filter(a=>a.kind==='temper');
  return have.length?ringTemperNames(target).filter(n=>have.some(a=>affixNameMatch(a.name,n))).length:0;
};
const ringScore=(item,target)=>{if(!item||!target)return 0;const g=gradeItem(item,target);return (g?.score??0)+1000*ringTemperHits(item,target)};

/**
 * Hand the build's two ring targets to the worn rings so the pair scores best. Ties and empty slots keep the
 * guide's order. A target is moved, never changed (it keeps its affixes; fromSlot records where it was listed).
 */
export function limitRings(build,character,items=[]){
  const slots=build?.slots;
  if(!slots||!character||!slots.ring1||!slots.ring2)return build;
  const eq=character.equipment||{},worn=RING_SLOTS.map(s=>items.find(i=>i.id===eq[s])||null);
  if(!worn[0]&&!worn[1])return build;
  const [t1,t2]=[slots.ring1,slots.ring2];
  const keep=ringScore(worn[0],t1)+ringScore(worn[1],t2),swap=ringScore(worn[0],t2)+ringScore(worn[1],t1);
  if(swap<=keep+1e-9)return build;
  return {...build,slots:{...slots,ring1:{...t2,fromSlot:'ring2'},ring2:{...t1,fromSlot:'ring1'}}};
}

/**
 * Which ring target an item is judged against (0.77.7). A ring that isn't worn keeps the slot a scan gave it (ring1),
 * so its plan was written against ring 1's guide ring even when it is built for ring 2: a ring already tempered
 * with the Archdruid's Critical Strike Damage was told to temper for Restore Primary Resource (Vehement Brawler's).
 * Pick whichever of the build's two ring targets fits it best; a tie keeps the given slot.
 */
export function ringTargetSlot(slots,item,slot){
  if(!/^ring[12]$/.test(slot||'')||!slots?.ring1||!slots?.ring2||!item)return slot;
  const other=slot==='ring1'?'ring2':'ring1';
  return ringScore(item,slots[other])>ringScore(item,slots[slot])+1e-9?other:slot;
}
