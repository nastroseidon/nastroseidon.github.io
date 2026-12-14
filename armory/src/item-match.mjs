// Re-scan recognition and stash removal (browser + Node, pure).
// When a scanned item is one the player already saved, changed in game by the Occultist (enchant, imprint),
// the Blacksmith (temper, masterwork) or the Jeweler (sockets), the app updates that saved item instead of
// adding a second copy. Matching follows what those crafts can and can't change in Diablo IV:
//   can change: one base affix (enchant), the aspect and so the legendary's name (imprint), tempered affixes,
//               affix values going up (masterwork), sockets and gems
//   can't change: the slot, item power, Greater Affixes, the other base affixes, a unique's name
import {cloneStateSharingBuilds as cloneState} from './core.mjs';
import {affixNameMatch} from './item-grade.mjs';

export const MATCH_STRONG=70;     // offer "Update" as the default choice
export const MATCH_POSSIBLE=50;   // list it as "might be"
export const MAX_ITEM_VERSIONS=5; // earlier versions kept on each item
export const MAX_FORMER_NAMES=6;  // earlier in-game names kept on each item
export const MAX_REMOVED=40;      // recently removed items kept for restore

const imName=s=>String(s||'').toLowerCase().replace(/[’'`]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const imNum=v=>{if(v==null||v==='')return null;const n=Number(String(v).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/)?.[0]);return Number.isFinite(n)?n:null};
const imIsTemper=a=>a?.kind==='temper';
const imSlotFamily=s=>{const x=String(s||'');return /^ring\d?$/.test(x)?'ring':/^charms?\d*$/.test(x)?'charm':x};
const imNamed=r=>/unique|mythic/i.test(r||'');
const imVal=a=>a?.value==null?'?':String(a.value)+(a.unit&&a.unit!=='flat'?a.unit.replace(/\[.\]/,''):'');
/**
 * An imprint (or any new Aspect) renames a legendary in game. When a saved item takes a new name, the old one is
 * kept on `item.formerNames` (newest first, no photos) so the item can still be traced from what it used to be.
 * Mutates `item`. Returns true when a name was added.
 */
export function noteFormerName(item,oldName,at=null){
  const old=String(oldName||'').trim();
  if(!item||!old||imName(old)===imName(item.name))return false;
  const rest=(item.formerNames||[]).filter(f=>imName(f?.name)!==imName(old));
  item.formerNames=[{name:old,at:at||new Date().toISOString()},...rest].slice(0,MAX_FORMER_NAMES);
  return true;
}
/** Earlier in-game names of a saved item, newest first. */
export const formerNameList=item=>(item?.formerNames||[]).map(f=>f?.name).filter(n=>n&&imName(n)!==imName(item.name));
const imKnownAs=(item,name)=>imName(name)&&(imName(item?.name)===imName(name)||formerNameList(item).some(f=>imName(f)===imName(name)));
const IM_GONE=new Set(['salvaged','ignore','ignored','removed']);

function imPairAffixes(oldList,newList){
  const used=new Set(),pairs=[],added=[];
  for(const n of newList){
    const i=oldList.findIndex((o,k)=>!used.has(k)&&affixNameMatch(o.name,n.name));
    if(i>=0){used.add(i);pairs.push([oldList[i],n])}else added.push(n);
  }
  return {pairs,added,removed:oldList.filter((_,k)=>!used.has(k))};
}
const imAffixList=item=>(item?.affixes||[]).filter(a=>a&&a.kind!=='implicit');

/**
 * Sort out the affixes a re-scan added. Tempered affixes read like ordinary affixes in a tooltip, after the
 * base ones, so: one lost affix plus a new one is the enchant (the one marked enchanted, else the first new
 * one); every other new affix is a temper (an item takes up to two).
 * @returns {pairs:[[old,new]], removed:[old], enchant:{from,to}|null, tempers:[new], unexplained:[new]}
 */
export function classifyAffixChanges(before,after){
  const {pairs,added,removed}=imPairAffixes(imAffixList(before),imAffixList(after));
  let enchant=null,rest=[...added];
  if(removed.length===1&&added.length){
    const to=added.find(a=>a.enchanted)||added.find(a=>!imIsTemper(a))||added[0];
    enchant={from:removed[0],to};rest=added.filter(a=>a!==to);
  }
  const oldTempers=imAffixList(before).filter(imIsTemper).length;
  const room=removed.length<=1?Math.max(0,2-oldTempers):0;
  const tempers=rest.filter(a=>imIsTemper(a)).concat(rest.filter(a=>!imIsTemper(a)).slice(0,Math.max(0,room-rest.filter(imIsTemper).length)));
  return {pairs,removed,enchant,tempers,unexplained:rest.filter(a=>!tempers.includes(a))};
}

/**
 * How likely `scanned` is the saved item `saved` after in-game upgrades. 0-100, or 0 when it can't be.
 * @returns {confidence, reasons:[string]}
 */
export function upgradeConfidence(saved,scanned){
  const reasons=[];
  if(!saved||!scanned)return {confidence:0,reasons:['Nothing to compare']};
  if(imSlotFamily(saved.slot)!==imSlotFamily(scanned.slot))return {confidence:0,reasons:['Different slot']};
  const sameName=Boolean(imName(saved.name)&&(imName(saved.name)===imName(scanned.name)||imKnownAs(saved,scanned.name)||imKnownAs(scanned,saved.name)));
  if((imNamed(saved.rarity)||imNamed(scanned.rarity))&&!sameName)return {confidence:0,reasons:['A different unique']};
  if(/mythic/i.test(saved.rarity||'')!==/mythic/i.test(scanned.rarity||'')&&saved.rarity&&scanned.rarity)return {confidence:0,reasons:['Different rarity']};
  let score=0;
  if(sameName){score+=30;reasons.push('Same name')}
  else if(/rare/i.test(saved.rarity||'')&&/legendary/i.test(scanned.rarity||''))reasons.push('Rare → Legendary (an imprint renames it)');
  else if(/legendary/i.test(saved.rarity||'')&&/legendary/i.test(scanned.rarity||'')&&saved.power?.name&&scanned.power?.name&&imName(saved.power.name)!==imName(scanned.power.name))reasons.push('Different aspect (an imprint renames it)');
  else if(imName(saved.name)&&imName(scanned.name)){score-=15;reasons.push('Different name')}
  const oldList=imAffixList(saved),newList=imAffixList(scanned);
  const cls=classifyAffixChanges(saved,scanned),pairs=cls.pairs;
  const most=oldList.length;
  if(most||newList.length){
    if(cls.removed.length>1)return {confidence:0,reasons:[cls.removed.length+' of its affixes are gone (an enchant changes only one)']};
    if(cls.unexplained.length)return {confidence:0,reasons:['It has affixes the saved item doesn’t, beyond one enchant and two tempers']};
    score+=45*(most?pairs.length/most:0);
    reasons.push(pairs.length+' of '+most+' affixes match'+(cls.enchant?', one enchanted':'')+(cls.tempers.length?', '+cls.tempers.length+' tempered':''));
    let lower=0,checked=0;
    for(const [o,n] of pairs){const a=imNum(o.value),b=imNum(n.value);if(a==null||b==null||imIsTemper(o))continue;checked++;if(b<a*0.98-0.05)lower++}
    if(lower){score-=15*lower;reasons.push(lower+' affix value'+(lower>1?'s are':' is')+' lower (upgrades only raise them)')}
    else if(checked){score+=10;reasons.push('No affix value went down')}
  }else if(sameName)score+=20;
  const ip0=imNum(saved.itemPower),ip1=imNum(scanned.itemPower);
  if(ip0&&ip1){if(ip0===ip1){score+=10;reasons.push('Same item power')}else{score-=30;reasons.push('Item power differs ('+ip0+' vs '+ip1+')')}}
  const ga=list=>(list||[]).filter(a=>a.greaterAffix).length;
  if(ga(saved.affixes)===ga(scanned.affixes)){score+=5}else{score-=20;reasons.push('Different Greater Affixes')}
  return {confidence:Math.max(0,Math.min(100,Math.round(score))),reasons};
}

/**
 * Saved items the scan could be an upgrade of, best first. Items salvaged, ignored, waiting in a season
 * withdrawal, or in a different shared stash than `scope` are skipped.
 * @returns [{item, confidence, reasons, changes}]
 */
export function findUpgradeMatches(scanned,items,{scope=null,min=MATCH_POSSIBLE,limit=3}={}){
  const out=[];
  for(const item of items||[]){
    if(IM_GONE.has(item.location)||item.location==='withdrawal')continue;
    if(scope?.realm&&item.realm&&item.location!=='equipped'&&(item.realm!==scope.realm||(scope.realm==='seasonal'&&String(item.season||'')!==String(scope.season||''))))continue;
    const m=upgradeConfidence(item,scanned);
    if(m.confidence>=min)out.push({item,...m,changes:describeItemChanges(item,scanned)});
  }
  // Equal confidence (two copies of one Charm, both "no value went down") ranks the unchanged copy first, then the
  // copy whose values are closest, so a re-scan names the right copy and the cut at `limit` never drops it.
  for(const m of out){m.exact=isSameItem(m.item,scanned);m.gap=imValueGap(m.item,scanned)}
  return out.sort((a,b)=>b.confidence-a.confidence||(b.exact-a.exact)||a.gap-b.gap).slice(0,limit);
}

/** How far apart the paired affix values are (relative), so the closest saved copy sorts first. */
function imValueGap(saved,scanned){
  let gap=0;
  for(const [o,n] of classifyAffixChanges(saved,scanned).pairs){
    const a=imNum(o.value),b=imNum(n.value);
    if(a!=null&&b!=null)gap+=Math.abs(a-b)/Math.max(1,Math.abs(a),Math.abs(b));
  }
  return gap;
}

/**
 * Is the scan this very item, unchanged? Used where a scan must not be mistaken for a second copy that merely
 * looks alike (a bulk scan of new drops). Same name and slot, the same affixes with the same values, the same
 * item power and Greater Affixes. A copy with a higher roll or another affix is a different item.
 */
export function isSameItem(saved,scanned){
  if(upgradeConfidence(saved,scanned).confidence<MATCH_STRONG)return false;
  const a=imAffixList(saved),b=imAffixList(scanned);
  if(a.length!==b.length)return false;
  const cls=classifyAffixChanges(saved,scanned);
  if(cls.removed.length||cls.enchant||cls.tempers.length||cls.unexplained.length||cls.pairs.length!==a.length)return false;
  for(const [o,n] of cls.pairs){const x=imNum(o.value),y=imNum(n.value);if(x==null||y==null?(x!==y):Math.abs(x-y)>1e-9)return false}
  if(imNum(saved.power?.value)!==imNum(scanned.power?.value))return false;
  return true;
}

/**
 * What changed between the saved item and the new scan, named after the craft that does it.
 * @returns [{kind:'enchant'|'imprint'|'temper'|'masterwork'|'value'|'socket'|'affix'|'power'|'name', text}]
 */
export function describeItemChanges(before,after){
  const out=[],add=(kind,text)=>out.push({kind,text});
  if(!before||!after)return out;
  if((before.rarity||'')!==(after.rarity||'')&&before.rarity&&after.rarity)add('imprint',before.rarity+' → '+after.rarity);
  const p0=before.power||{},p1=after.power||{};
  if(p1.name&&imName(p0.name)!==imName(p1.name)&&!imNamed(after.rarity))add('imprint','Imprinted '+p1.name+(p0.name?' (was '+p0.name+')':''));
  else if(imNum(p0.value)!=null&&imNum(p1.value)!=null&&imNum(p0.value)!==imNum(p1.value))add('power',(p1.name||'Power')+' '+p0.value+' → '+p1.value);
  if(imName(before.name)!==imName(after.name)&&after.name)add('name','Name: '+(before.name||'?')+' → '+after.name);
  const cls=classifyAffixChanges(before,after);
  if(cls.enchant)add('enchant','Enchanted '+cls.enchant.from.name+' → '+cls.enchant.to.name+' '+imVal(cls.enchant.to));
  else for(const a of cls.removed)add('affix','Lost '+a.name);
  for(const a of cls.tempers)add('temper','Tempered '+a.name+' '+imVal(a));
  for(const a of cls.unexplained)add('affix','New affix '+a.name+' '+imVal(a));
  const raised=[],other=[];
  for(const [o,n] of cls.pairs){
    const a=imNum(o.value),b=imNum(n.value);
    if(a==null||b==null||Math.abs(a-b)<1e-9)continue;
    (b>a?raised:other).push(n.name+' '+imVal(o)+' → '+imVal(n));
  }
  if(raised.length)add(raised.length>=2||after.masterwork!=null?'masterwork':'value',(raised.length>=2?'Masterworked: ':'Raised: ')+raised.join(', '));
  for(const t of other)add('value','Changed: '+t);
  const s0=before.sockets||[],s1=after.sockets||[];
  if(s0.length!==s1.length)add('socket','Sockets '+s0.length+' → '+s1.length);
  else{
    const gems=s=>s.map(x=>x.empty?'empty':imName(x.name||x.description)).sort().join('|');
    if(gems(s0)!==gems(s1))add('socket','Gems changed');
  }
  if(imNum(before.itemPower)&&imNum(after.itemPower)&&imNum(before.itemPower)!==imNum(after.itemPower))add('value','Item power '+before.itemPower+' → '+after.itemPower);
  return out;
}

// Fields a re-scan replaces. Where the item lives, who wears it, its stash and its history stay.
const IM_SCANNED_FIELDS=['name','rarity','itemPower','affixes','power','sockets','stats','armor','label','itemType','tempersRemaining','tempersMaximum','masterwork','ancestral','rawText','ocrLines','sourceStatus','grade','imageHash','typeName','catalogId','runeword','classRestriction','slotsUnlocked','formerNames'];
const imWithoutImages=item=>{const {images,versions,...rest}=item;return {...rest,imageCount:Array.isArray(images)?images.length:0}};
const imNow=()=>new Date().toISOString();
const imId=()=>globalThis.crypto?.randomUUID?.()||'id-'+Date.now()+'-'+Math.random().toString(36).slice(2);

/**
 * Update a saved item from a re-scan of the same item after upgrades. Keeps its id, place, owner and stash,
 * so equipment, stash scan and Needs/Farm views follow automatically. The previous state goes into
 * `item.versions` (newest first, photos not kept) and a history entry lists what changed.
 */
export function applyItemUpgrade(state,itemId,scanned,{images=null}={}){
  const next=cloneState(state),item=next.items.find(i=>i.id===itemId);
  if(!item)throw new Error('Item not found');
  const changes=describeItemChanges(item,scanned),at=imNow();
  item.versions=[{at,changes:changes.map(c=>c.text),snapshot:imWithoutImages(item)},...(item.versions||[])].slice(0,MAX_ITEM_VERSIONS);
  const oldName=item.name;
  const cls=classifyAffixChanges(item,scanned),tempers=new Set(cls.tempers),wasTemper=new Set(cls.pairs.filter(([o])=>imIsTemper(o)).map(([,n])=>n));
  const keepFlags=new Map(cls.pairs.map(([o,n])=>[n,o]));
  for(const k of IM_SCANNED_FIELDS)if(k in scanned)item[k]=structuredClone(scanned[k]);
  noteFormerName(item,oldName,at); // the loop above already gave the item its new name
  // Carry what the tooltip doesn't show: which affix is enchanted, which are tempers
  item.affixes=(scanned.affixes||[]).map(a=>{
    const out=structuredClone(a),o=keepFlags.get(a);
    if(tempers.has(a)||wasTemper.has(a))out.kind='temper';
    if(cls.enchant?.to===a||o?.enchanted)out.enchanted=true;
    return out;
  });
  // Rings and charms keep the slot they're in (ring1 vs ring2), everything else takes the scan's slot
  if(imSlotFamily(item.slot)!==imSlotFamily(scanned.slot))item.slot=scanned.slot;
  if(scanned.classIds?.length)item.classIds=[...new Set([...(item.classIds||[]),...scanned.classIds])];
  if(images?.length)item.images=[...images];
  item.updatedAt=at;
  for(const c of next.characters||[])if(Object.values(c.equipment||{}).includes(itemId))c.statsSnapshot='Stale after item upgrade';
  next.history.push({id:imId(),at,type:'item_upgraded',itemId,note:item.name+(changes.length?' · '+changes.map(c=>c.text).join('; '):' · re-scanned, no changes found')});
  return next;
}

/** Put a saved item back to the version before its last re-scan. */
export function revertItemUpgrade(state,itemId){
  const next=cloneState(state),item=next.items.find(i=>i.id===itemId);
  if(!item?.versions?.length)throw new Error('No earlier version saved');
  const [last,...rest]=item.versions,snap=last.snapshot;
  for(const k of IM_SCANNED_FIELDS){if(k in snap)item[k]=structuredClone(snap[k]);else delete item[k]}
  item.slot=snap.slot||item.slot;item.versions=rest;item.updatedAt=imNow();
  next.history.push({id:imId(),at:item.updatedAt,type:'item_upgrade_undone',itemId,note:item.name+' back to the version from '+String(snap.updatedAt||last.at).slice(0,10)});
  return next;
}

/**
 * Remove items from the armory (stash, inventory or equipped). Equipped items come off their character.
 * The removed items go to `state.removedItems` (newest first, photos not kept) so they can be restored.
 * @returns {state, removed:[{item, equippedBy:[{characterId,slot}]}]}  `removed` keeps full items for an undo.
 */
export function removeItems(state,ids){
  const want=new Set(ids||[]),next=cloneState(state),removed=[],at=imNow();
  for(const item of next.items.filter(i=>want.has(i.id))){
    const equippedBy=[];
    for(const c of next.characters||[])for(const [slot,itemId] of Object.entries(c.equipment||{}))if(itemId===item.id){delete c.equipment[slot];c.statsSnapshot='Stale after equipment change';equippedBy.push({characterId:c.id,slot})}
    removed.push({item,equippedBy});
  }
  if(!removed.length)return {state:next,removed};
  next.items=next.items.filter(i=>!want.has(i.id));
  next.removedItems=[...removed.map(r=>({item:imWithoutImages(r.item),equippedBy:r.equippedBy,removedAt:at})),...(next.removedItems||[]).filter(r=>!want.has(r.item?.id))].slice(0,MAX_REMOVED);
  for(const r of removed)next.history.push({id:imId(),at,type:'item_removed',itemId:r.item.id,note:r.item.name+(r.equippedBy.length?' (was equipped)':'')});
  return {state:next,removed:structuredClone(removed)};
}

/**
 * Bring removed items back: to the slot they were equipped in when it's still free, otherwise to the stash.
 * entries: [{item, equippedBy}] from removeItems (full items, for an undo) or from state.removedItems.
 */
export function restoreItems(state,entries){
  const next=cloneState(state),ids=new Set(),at=imNow();
  for(const {item,equippedBy=[]} of entries||[]){
    if(!item?.id||next.items.some(i=>i.id===item.id))continue;
    const back=structuredClone(item);delete back.imageCount;
    if(!Array.isArray(back.images))back.images=[];
    let worn=false;
    for(const e of equippedBy){
      const c=next.characters.find(x=>x.id===e.characterId);
      if(c&&!c.equipment?.[e.slot]){c.equipment||={};c.equipment[e.slot]=back.id;c.statsSnapshot='Stale after equipment change';back.location='equipped';back.ownerCharacterId=c.id;worn=true;break}
    }
    if(!worn&&back.location==='equipped'){back.location='stash';back.ownerCharacterId=null}
    next.items.push(back);ids.add(back.id);
    next.history.push({id:imId(),at,type:'item_restored',itemId:back.id,note:back.name+(worn?' (equipped again)':' (back in the stash)')});
  }
  next.removedItems=(next.removedItems||[]).filter(r=>!ids.has(r.item?.id));
  return next;
}

/** Forget recently removed items for good. ids: item ids, or null for all. */
export function purgeRemoved(state,ids=null){
  const next=cloneState(state),drop=ids?new Set(ids):null;
  next.removedItems=drop?(next.removedItems||[]).filter(r=>!drop.has(r.item?.id)):[];
  return next;
}
