// 0.71.0 Stash roles (pure). Nick (2026-12-12): players only ever swap to a better version for their build, so every
// stored item gets one job, in this order:
//   equip  · the best item for a character's build right now (it beats what is worn, today)
//   craft  · for the build being worked on: the best POTENTIAL after upgrades, until it becomes the best now.
//            One per slot per character (two rings), and it is never offered for scrap.
//   keep   · everything left over is kept by general value (widely wanted stats, rolls, Greater Affixes, item power),
//            so a new build can use it. Only the weakest of a kind, or items worth nothing to any class, are scrap.
//   scrap  · from Tidy stash / the grey rows (src/stash-tidy.mjs)
// An item that is both a craft target and a keeper is labelled Craft (the more specific job).
import {POTENTIAL_UPGRADE_AT} from './stash-scan.mjs';

export const ROLE_ORDER={equip:0,craft:1,keep:2,scrap:3};
export const ROLE_LABEL={equip:'Equip',craft:'Craft',keep:'Keep',scrap:'Scrap'};
const srCharm=slot=>/^charms?\d*$/.test(slot||'');
const srFamily=slot=>/^ring\d?$/.test(slot||'')?'ring':String(slot||'');
const srSlots=family=>family==='ring'?2:1;

/**
 * Craft targets: per character and slot, the stored items whose potential beats what that character wears
 * (potentialDelta >= 1) but that do not beat it now. Best potential gain first; ties by potential, then now.
 * Charms are left to the Charm plan. `uses` is bestUses() (item id -> best use).
 * @returns Map(itemId -> use)
 */
export function craftTargets(items,uses){
  const groups=new Map();
  for(const i of items||[]){
    const u=uses?.get(i.id);
    if(!u||u.upgrade||srCharm(u.slot)||srCharm(i.slot))continue;
    if((u.potentialDelta??-Infinity)<POTENTIAL_UPGRADE_AT)continue;
    const k=(u.character?.id||'')+'|'+srFamily(u.slot);
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push({i,u});
  }
  const out=new Map();
  for(const [k,list] of groups){
    list.sort((a,b)=>b.u.potentialDelta-a.u.potentialDelta||(b.u.potential??0)-(a.u.potential??0)||(b.u.score??0)-(a.u.score??0)||String(a.i.id).localeCompare(String(b.i.id)));
    for(const {i,u} of list.slice(0,srSlots(k.split('|')[1])))out.set(i.id,u);
  }
  return out;
}

/** The job of every stored item: Map(itemId -> {role, use|null}). `scrapIds`: ids on the scrap list. */
export function stashRoles(items,uses,{scrapIds=new Set(),craft=craftTargets(items,uses)}={}){
  const out=new Map();
  for(const i of items||[]){
    const u=uses?.get(i.id)||null;
    const role=scrapIds.has(i.id)?'scrap':u?.upgrade?'equip':craft.has(i.id)?'craft':'keep';
    out.set(i.id,{role,use:role==='equip'||role==='craft'?u:null});
  }
  return out;
}
export function roleCounts(roles){
  const n={equip:0,craft:0,keep:0,scrap:0};
  for(const r of roles.values())n[r.role]++;
  return n;
}
