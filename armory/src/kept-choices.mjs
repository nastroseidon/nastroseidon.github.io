// 0.47.0 Kept choices (pure): the player can dismiss a recommendation for one slot and keep what they wear.
// Nick (2026-12-09): "Sometimes the player will prefer an item over the recommendation until they find the
// actual item that is needed." Two kinds, both tied to the exact items involved so nothing else is hidden:
//   swap: "don't suggest stash item X instead of worn item Y in this slot". Any other stash item that beats
//         Y is still suggested, and so is X once Y is no longer worn there.
//   keep: "keep wearing Y in this slot": the slot's craft / farm recommendations are hidden while Y is worn
//         there. Stash items that score higher than Y are still suggested (genuinely better finds).
// Records live in state.keptChoices (synced per record by id); removing a record brings the suggestion back.

export function kcList(state){return Array.isArray(state?.keptChoices)?state.keptChoices:[]}

const kcWorn=(character,slot)=>character?.equipment?.[slot]||null;

/** Records for this character that still apply (the kept item is still worn in that slot). */
export function kcActive(state,character){
  if(!character)return [];
  return kcList(state).filter(r=>r.characterId===character.id&&r.keptItemId&&kcWorn(character,r.slot)===r.keptItemId);
}

export function kcSwapKept(state,character,slot,candidateId){
  const worn=kcWorn(character,slot);
  return kcActive(state,character).some(r=>r.kind==='swap'&&r.slot===slot&&r.candidateId===candidateId&&r.keptItemId===worn);
}

export function kcSlotKept(state,character,slot){
  return kcActive(state,character).some(r=>r.kind==='keep'&&r.slot===slot);
}

/** Stash-scan upgrades without the swaps the player dismissed. */
export function kcFilterUpgrades(state,character,upgrades){
  return (upgrades||[]).filter(u=>!kcSwapKept(state,character,u.slot,u.item?.id));
}

/** A new record. kind 'swap' needs candidateId; 'keep' doesn't. */
export function kcRecord({character,slot,kind,candidateId=null,keptItemId,keptName='',candidateName='',now=new Date().toISOString(),id}){
  if(!character||!slot||!keptItemId)throw new Error('A kept choice needs a character, a slot and the worn item.');
  if(kind!=='swap'&&kind!=='keep')throw new Error('Unknown kept-choice kind: '+kind);
  if(kind==='swap'&&!candidateId)throw new Error('A dismissed swap needs the suggested item.');
  return {id:id||('kc-'+Math.random().toString(36).slice(2,10)+Date.now().toString(36)),characterId:character.id,slot,kind,keptItemId,keptName,candidateId:kind==='swap'?candidateId:null,candidateName:kind==='swap'?candidateName:'',at:now};
}

/** Add a record, replacing an identical one (same character, slot, kind, items). */
export function kcAdd(state,record){
  const same=r=>r.characterId===record.characterId&&r.slot===record.slot&&r.kind===record.kind&&r.keptItemId===record.keptItemId&&(r.candidateId||null)===(record.candidateId||null);
  return {...state,keptChoices:[...kcList(state).filter(r=>!same(r)),record]};
}

export function kcRemove(state,id){
  return {...state,keptChoices:kcList(state).filter(r=>r.id!==id)};
}
