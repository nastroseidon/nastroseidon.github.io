// Stash scan (browser + Node, pure): score every item the player already owns against a character's build
// and list the ones that beat what is equipped. Uses the same 0-100 item grade as the rest of the app
// (src/item-grade.mjs gradeItem), so "+12" here means the same as "+12 if swapped" in Compare.
import {gradeItem} from './item-grade.mjs';
import {effectiveBuild,compatibleCharacters,stashKey} from './core.mjs';

// Same threshold as recommendation() in item-grade.mjs: under 3 points is "about the same"
export const UPGRADE_AT=3;
const STASH_CHARMS=['charm1','charm2','charm3','charm4','charm5','charm6'];

/** The character slots an item could go in. */
export function slotsForItem(slot){
  const s=String(slot||'');
  if(/^ring\d?$/.test(s))return ['ring1','ring2'];
  if(/^charms?\d*$/.test(s))return STASH_CHARMS;
  return s?[s]:[];
}
const stashTargetFor=(build,slot)=>build?.slots?.[slot]||(/^charm\d$/.test(slot)?build?.slots?.charms:null)||null;

/**
 * Items the character could use that it isn't wearing: its shared stash, its own unequipped items, and
 * (marked) items other characters in the same stash wear.
 */
export function ownedCandidates(character,characters,items){
  const worn=new Set(Object.values(character?.equipment||{}));
  const key=stashKey(character);
  const wornBy=new Map();
  for(const other of characters||[])if(other.id!==character?.id)for(const id of Object.values(other.equipment||{}))wornBy.set(id,other);
  return (items||[]).filter(i=>!worn.has(i.id)&&i.location!=='withdrawal'&&i.location!=='ignored'&&!i.ignored)
    .filter(i=>i.ownerCharacterId===character?.id||(key&&stashKey(i)===key&&(i.location==='stash'||wornBy.has(i.id))))
    .filter(i=>compatibleCharacters(i,[character]).length)
    .map(i=>({item:i,from:wornBy.has(i.id)?{kind:'worn',name:wornBy.get(i.id).name}:i.location==='stash'?{kind:'stash'}:{kind:'inventory'}}));
}

/**
 * Upgrades the player already owns for one character's active build variant.
 * @returns {upgrades:[{item,from,slot,score,current,currentScore,delta}], checked, scored}
 *   One entry per item (its best slot). Sorted by points gained, biggest first.
 */
export function stashScan({character,build,characters=[],items=[],threshold=UPGRADE_AT}={}){
  const b=build&&build.slots?build:effectiveBuild(build);
  const out={upgrades:[],checked:0,scored:0,close:[]};
  if(!character||!b)return out;
  const candidates=ownedCandidates(character,characters,items);
  out.checked=candidates.length;
  const equippedGrade=new Map();
  const gradeOf=slot=>{
    if(equippedGrade.has(slot))return equippedGrade.get(slot);
    const t=stashTargetFor(b,slot),cur=items.find(i=>i.id===character.equipment?.[slot])||null;
    const g={item:cur,score:cur&&t?gradeItem(cur,t)?.score??null:null};
    equippedGrade.set(slot,g);return g;
  };
  for(const {item,from} of candidates){
    let best=null;
    // Only the Charm slots the equipped Seal opens (build from limitTalisman carries talismanLimits)
    const open=b.talismanLimits?.slots;
    for(const slot of slotsForItem(item.slot)){
      if(open&&/^charm\d$/.test(slot)&&!open.includes(slot))continue;
      const t=stashTargetFor(b,slot);if(!t)continue;
      // Charm slots past the ones the character has (and the build lists) aren't real options
      if(/^charm\d$/.test(slot)&&!character.equipment?.[slot]&&!b.slots?.[slot]&&slot!==STASH_CHARMS.find(s=>!character.equipment?.[s]))continue;
      const score=gradeItem(item,t)?.score;if(score==null)continue;
      const cur=gradeOf(slot),delta=score-(cur.score??0);
      if(!best||delta>best.delta)best={item,from,slot,score,current:cur.item,currentScore:cur.score,delta,target:t.name||null};
    }
    if(!best)continue;
    out.scored++;
    if(best.delta>=threshold)out.upgrades.push(best);
    else if(best.delta>-threshold)out.close.push(best);
  }
  const byGain=(x,y)=>y.delta-x.delta||String(x.item.name).localeCompare(String(y.item.name),undefined,{sensitivity:'base',numeric:true});
  out.upgrades.sort(byGain);out.close.sort(byGain);
  return out;
}

/**
 * For the Shared Stash page: each stored item's best use among the characters that share the stash.
 * resolveBuild(character) returns that character's effective build.
 * @returns Map(itemId -> {character, slot, score, delta, upgrade})
 */
export function bestUses({items=[],characters=[],resolveBuild}={}){
  const uses=new Map();
  for(const c of characters){
    const b=resolveBuild?.(c);if(!b)continue;
    const r=stashScan({character:c,build:b,characters,items,threshold:-Infinity});
    for(const u of r.upgrades){
      const have=uses.get(u.item.id);
      if(!have||u.delta>have.delta)uses.set(u.item.id,{character:c,slot:u.slot,score:u.score,delta:u.delta,upgrade:u.delta>=UPGRADE_AT});
    }
  }
  return uses;
}
