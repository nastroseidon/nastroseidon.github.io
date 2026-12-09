// Protects the saved armory on the device. Safari (especially on iPhone) can fail a database read once,
// for example after a big save or when iOS reclaims memory ("Connection to Indexed Database server lost").
// Before 0.20.1 a failed read looked like a new install and the empty starter armory was saved over the
// user's data. Rules here: a failed read never leads to a write, reads are retried, and a photo-free
// recovery copy is kept beside the main record so an empty or unreadable armory can be restored.

export const RECOVERY_KEY='recovery';
export const READ_ATTEMPTS=4;
export const WRITE_ATTEMPTS=3;   // writes retry with a fresh connection too (Safari IndexedDB "internal error")

/** True when a state holds no characters, builds or items the user made. */
export function isEmptyArmory(s){
  return !s||!(s.characters?.length||s.builds?.length||(s.items||[]).some(i=>i&&i.location!=='salvaged'));
}

/** How much a state holds, for messages ("2 characters, 140 items"). */
export function armoryCounts(s){
  return {characters:s?.characters?.length||0,builds:s?.builds?.length||0,items:(s?.items||[]).filter(i=>i&&i.location!=='salvaged').length};
}

const noPhotos=item=>item&&typeof item==='object'?{...item,images:[],versions:(item.versions||[]).map(v=>v&&typeof v==='object'?{...v,images:[]}:v)}:item;

/** A copy of the state without photos (they are the bulk of the size), stamped with when it was made. */
export function recoveryCopy(s,at=new Date().toISOString()){
  if(!s||typeof s!=='object')return null;
  const copy={...s,items:(s.items||[]).map(noPhotos),recoveryAt:at};
  if(Array.isArray(s.removedItems))copy.removedItems=s.removedItems.map(r=>r&&r.item?{...r,item:noPhotos(r.item)}:noPhotos(r));
  return JSON.parse(JSON.stringify(copy));
}

/** Whether to replace the saved recovery copy: never let an empty armory replace one that has data. */
export function shouldUpdateRecovery(next,saved){
  return !isEmptyArmory(next)||isEmptyArmory(saved);
}

/**
 * What to do at start-up, from the outcome of reading the main record and the recovery copy.
 * read: {ok:true,value} or {ok:false,error}. recovery: the recovery copy, or null.
 * Returns {action:'use'|'locked'|'seed'|'offer-restore', ...}
 *  - 'locked': the database couldn't be read. Show the error, write nothing at all.
 *  - 'seed': a genuinely new device (read worked, nothing saved, no recovery copy): start with the starter armory.
 *  - 'offer-restore': the main record is missing or empty but the recovery copy has data.
 */
export function startupDecision(read,recovery){
  if(!read?.ok)return {action:'locked',error:read?.error};
  const value=read.value;
  if(value&&!isEmptyArmory(value))return {action:'use',state:value};
  if(!isEmptyArmory(recovery))return {action:'offer-restore',state:value||null,recovery};
  return value?{action:'use',state:value}:{action:'seed'};
}

/** Run an async read up to `attempts` times, waiting a little longer each time. */
export async function retryRead(fn,{attempts=READ_ATTEMPTS,wait=ms=>new Promise(r=>setTimeout(r,ms)),delay=250}={}){
  let error;
  for(let i=0;i<attempts;i++){
    try{return {ok:true,value:await fn()}}catch(e){error=e;if(i<attempts-1)await wait(delay*(i+1))}
  }
  return {ok:false,error};
}
