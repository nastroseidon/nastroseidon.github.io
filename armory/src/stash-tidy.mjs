// 0.54.0 Stash tidy (pure). An item is "outclassed" when enough better items of the same kind are already
// in the stash (or in the same scan): it can be cleared from the in-game vault. Rules (Nick, 2026-12-10):
//  - ordinary gear is compared with the same item type (rings together, charms together) by general value
//    now, then potential, then item power; the best few of each type stay (3 rings, 7 charms, 2 otherwise)
//  - a Unique or Mythic is only replaced by another copy with the same name (a different Unique is a different item)
//  - a better item that is limited to some classes only outclasses items that are limited to those classes too
//  - a favorite (star) and anything the caller protects (an upgrade for a character) is never listed,
//    but it still counts as one of the better items
import {generalValue} from './stash-triage.mjs';
import {qualityRank,isFavorite} from './stash-sort.mjs';

export const TIDY_KEEP={ring:3,charm:7,other:2};
const tdFamily=slot=>/^ring\d*$/.test(slot||'')?'ring':/^charms?\d*$/.test(slot||'')?'charm':String(slot||'other');
export const tidyKeepCount=family=>TIDY_KEEP[family]??TIDY_KEEP.other;
const tdUnique=i=>qualityRank(i)>=5; // Unique, Mythic
const tdName=i=>String(i?.name||'').toLowerCase().replace(/\s+/g,' ').trim();
const tdNum=v=>typeof v==='number'&&Number.isFinite(v)?v:-1;
/** Can `better` stand in for `item` on every class that could use `item`? */
const tdCovers=(better,item)=>!better.classIds?.length||Boolean(item.classIds?.length&&item.classIds.every(c=>better.classIds.includes(c)));

const tdDefaultValue=i=>{const g=generalValue(i);return {score:g.score,potential:g.potential}};
function tdRank(i,valueOf,cache){
  if(!cache.has(i)){const v=valueOf(i)||{};cache.set(i,[tdNum(v.score),tdNum(v.potential),tdNum(i.itemPower)])}
  return cache.get(i);
}
function tdBeats(b,a,valueOf,cache){
  const x=tdRank(b,valueOf,cache),y=tdRank(a,valueOf,cache);
  for(let k=0;k<3;k++)if(x[k]!==y[k])return x[k]>y[k];
  return String(b.id??'')<String(a.id??''); // identical: a stable order keeps exactly one
}

/**
 * Which items in `pool` already cover `item`? Returns null when `item` is a keeper.
 * @returns {family, keep, better:[items best first]} | null
 */
export function outclassInfo(item,pool,{valueOf=tdDefaultValue,cache=new Map()}={}){
  const family=tdUnique(item)?'unique':tdFamily(item.slot),keep=family==='unique'?1:tidyKeepCount(family);
  const better=[];
  for(const o of pool||[]){
    if(o===item||(o.id!=null&&o.id===item.id))continue;
    if(family==='unique'){if(!tdUnique(o)||tdName(o)!==tdName(item))continue}
    else if(tdUnique(o)||tdFamily(o.slot)!==family)continue;
    if(!tdCovers(o,item))continue;
    if(tdBeats(o,item,valueOf,cache))better.push(o);
  }
  if(better.length<keep)return null;
  better.sort((a,b)=>tdBeats(a,b,valueOf,cache)?-1:1);
  return {family,keep,better};
}

/**
 * The stash items that no longer need to stay.
 * @param items       the stash items
 * @param isProtected (item) => true for items that must stay (e.g. an upgrade for a character). Favorites always stay.
 * @returns [{item, family, keep, better:[items], score}]
 */
export function tidyStash(items,{valueOf=tdDefaultValue,isProtected=()=>false}={}){
  const cache=new Map(),out=[];
  for(const item of items||[]){
    if(isFavorite(item)||isProtected(item))continue;
    const info=outclassInfo(item,items,{valueOf,cache});
    if(info)out.push({item,...info,score:tdRank(item,valueOf,cache)[0]});
  }
  return out;
}
