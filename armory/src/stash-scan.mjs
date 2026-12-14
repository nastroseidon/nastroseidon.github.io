// Stash scan (browser + Node, pure): score every item the player already owns against a character's build
// and list the ones that beat what is equipped. Uses the same 0-100 item grade as the rest of the app
// (src/item-grade.mjs gradeItem), so "+12" here means the same as "+12 if swapped" in Compare.
import {gradeItem,itemPotential} from './item-grade.mjs';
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
 * Each entry also carries potential / currentPotential: the best score crafting can reach for this build (0.43.0),
 * shown as "now / potential". ctx: improvementPlan's context (codex, crafting rules, season).
 * @returns {upgrades:[{item,from,slot,score,potential,current,currentScore,currentPotential,delta,nowDelta,potentialDelta,by}], checked, scored}
 *   One entry per item (its best slot). Sorted by points gained, biggest first.
 */
export const UPGRADE_BY=['current','potential'];
// 0.62.0: by potential, any whole point of higher potential counts (98 vs 96 used to be hidden as "about the same")
export const POTENTIAL_UPGRADE_AT=1;
export const upgradeMargin=(by,threshold=UPGRADE_AT)=>by==='potential'?Math.min(threshold,POTENTIAL_UPGRADE_AT):threshold;
/**
 * by (0.50.0): 'current' (default) = an item is an upgrade when it scores more NOW than the equipped item scores now;
 * 'potential' = when its POTENTIAL (best reachable with crafting) beats the equipped item's potential.
 * Every entry carries both gains: nowDelta and potentialDelta; delta is the one `by` ranks on.
 */
export function stashScan({character,build,characters=[],items=[],threshold=UPGRADE_AT,ctx={},by='current'}={}){
  const byPotential=by==='potential';
  threshold=upgradeMargin(by,threshold);
  const b=build&&build.slots?build:effectiveBuild(build);
  const out={upgrades:[],checked:0,scored:0,close:[]};
  if(!character||!b)return out;
  const candidates=ownedCandidates(character,characters,items);
  out.checked=candidates.length;
  const equippedGrade=new Map();
  const gradeOf=slot=>{
    if(equippedGrade.has(slot))return equippedGrade.get(slot);
    const t=stashTargetFor(b,slot),cur=items.find(i=>i.id===character.equipment?.[slot])||null;
    const cg=cur&&t?gradeItem(cur,t):null;
    const g={item:cur,score:cg?.score??null,potential:cg?.score!=null?itemPotential(cur,t,cg,ctx):null};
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
      const grade=gradeItem(item,t),score=grade?.score;if(score==null)continue;
      const cur=gradeOf(slot),nowDelta=score-(cur.score??0);
      // By potential every candidate slot needs its own potential (rings/charms differ by what is worn there)
      const potential=byPotential?itemPotential(item,t,grade,ctx):undefined;
      const delta=byPotential?Math.round((potential??score)-(cur.potential??cur.score??0)):nowDelta;
      if(!best||delta>best.delta)best={item,from,slot,score,potential,current:cur.item,currentScore:cur.score,currentPotential:cur.potential,delta,nowDelta,target:t.name||null,_t:t,_g:grade};
    }
    if(!best)continue;
    // By current: potential only for the slot shown (an improvement plan per item, not per slot)
    if(!byPotential)best.potential=itemPotential(item,best._t,best._g,ctx);
    delete best._t;delete best._g;
    best.potentialDelta=Math.round((best.potential??best.score)-(best.currentPotential??best.currentScore??0));
    best.by=byPotential?'potential':'current';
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
 * @returns Map(itemId -> {character, slot, score, potential, delta, upgrade})
 */
export function bestUses({items=[],characters=[],resolveBuild,ctxFor}={}){
  const uses=new Map();
  for(const c of characters){
    const b=resolveBuild?.(c);if(!b)continue;
    const r=stashScan({character:c,build:b,characters,items,threshold:-Infinity,ctx:ctxFor?.(c)||{}});
    for(const u of r.upgrades){
      const have=uses.get(u.item.id);
      if(!have||u.delta>have.delta)uses.set(u.item.id,{character:c,slot:u.slot,score:u.score,potential:u.potential,delta:u.delta,potentialDelta:u.potentialDelta,currentPotential:u.currentPotential,upgrade:u.delta>=UPGRADE_AT});
    }
  }
  return uses;
}
