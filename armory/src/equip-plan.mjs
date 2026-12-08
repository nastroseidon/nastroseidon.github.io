// Which equipment slot each scanned item goes into when the person chooses to equip it instead of keeping
// it in the stash (single scan, bulk scan and the character gear scan). Pure: no state is changed here.

export const RING_FAMILY=['ring1','ring2'];
export const CHARM_FAMILY=['charm1','charm2','charm3','charm4','charm5','charm6'];

/** The slots an item of this slot can go in: both rings, all six charms, or just its own slot. */
export function equipFamily(slot){
  if(RING_FAMILY.includes(slot)||slot==='ring')return RING_FAMILY;
  if(CHARM_FAMILY.includes(slot)||slot==='charm'||slot==='charms')return CHARM_FAMILY;
  return slot?[slot]:[];
}

/**
 * Assign a slot to each item picked to equip, in order.
 * picks: [{key, slot, itemId?}] (itemId: a saved item being equipped, so its current slot counts as free).
 * Rings and charms fill an empty slot of their family first, then replace the earliest slot not already
 * taken in this batch. Two picks for one single slot: the first gets it, the later one gets slot null.
 * Returns [{key, slot, replaces}] where replaces is the item id now in that slot (null when empty).
 */
export function assignEquipSlots(character,picks,{charmSlots=null,items=null}={}){
  const equipment=character?.equipment||{},taken=new Set(),out=[];
  for(const p of picks){
    // charmSlots: the Charm slots the equipped Seal opens (src/talisman.mjs); default all six
    const fam=equipFamily(p.slot),open=fam===CHARM_FAMILY&&charmSlots?.length?charmSlots:fam;
    const family=open.filter(s=>!taken.has(s));
    let slot=null;
    if(family.length===1)slot=family[0];
    else if(family.length){
      const already=family.find(s=>p.itemId&&equipment[s]===p.itemId);
      // A Charm with the same name as one worn replaces that one: the game never allows both
      const nk=n=>String(n||'').toLowerCase().replace(/\s+/g,' ').trim();
      const sameName=fam===CHARM_FAMILY&&p.name&&items?family.find(s=>equipment[s]&&nk(items.find(i=>i.id===equipment[s])?.name)===nk(p.name)):null;
      const preferred=family.includes(p.slot)&&!equipment[p.slot]?p.slot:null;
      slot=already||sameName||preferred||family.find(s=>!equipment[s])||(family.includes(p.slot)?p.slot:family[0]);
    }
    if(slot)taken.add(slot);
    const current=slot?equipment[slot]||null:null;
    out.push({key:p.key,slot,replaces:current&&current!==p.itemId?current:null});
  }
  return out;
}

/** True when the character already wears this saved item (in any slot). */
export function isEquippedOn(character,itemId){
  return Boolean(itemId)&&Object.values(character?.equipment||{}).includes(itemId);
}
