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
import {handsOf} from './weapon-hands.mjs';

export const TIDY_KEEP={ring:3,charm:7,other:2};
const tdFamily=slot=>/^ring\d*$/.test(slot||'')?'ring':/^charms?\d*$/.test(slot||'')?'charm':String(slot||'other');
// 0.69.0 (Nick, 2026-12-12): weapons are compared by hands, not by the one 'weapon' slot: every two-handed weapon
// (a 2H Mace and a 2H Axe alike) against the others, every one-handed weapon against the others, every offhand
// (Shield, Focus, Totem) against the others, except class-specific offhands, which only compete inside their class
// (Druid Totems against Druid Totems, a Necromancer-only offhand against the same). A weapon whose hands are unknown stays in a group of its own.
const tdHands=(i,hands)=>{const h=(hands||handsOf)(i);return h==='2h'||h==='1h'?h:null};
// 0.72.0 (Nick, 2026-12-12): a Charm is compared only with Charms of the same piece in the same set (Mlor of the Den Mother
// against other Mlors of the Den Mother): the only one is always kept, and with two or more the better one stays (worn
// copies count). `charmKey(item)` gives that key; a Charm it can't place (no set known) keeps the old shared-charm rule.
const tdGroup=(i,hands,charmKey)=>{
  const f=tdFamily(i.slot);
  if(f==='charm'&&charmKey){const k=charmKey(i);if(k)return 'charmset:'+k}
  if(f==='weapon')return 'weapon-'+(tdHands(i,hands)||'unknown');
  if(f==='offhand'){const c=tdClasses(i);return c.length?'offhand-'+[...c].sort().join('+'):'offhand'}
  return f;
};
/** The classes an item is limited to: its own list, else the ones its type implies (a Totem is Druid only). */
const tdClasses=i=>i.classIds?.length?i.classIds:/^totem$/i.test(String(i.itemType||i.typeName||''))?['druid']:[];
export const tidyKeepCount=family=>/^charmset:/.test(family)?1:TIDY_KEEP[family]??TIDY_KEEP.other;
export const tdUnique=i=>qualityRank(i)>=5; // Unique, Mythic
const tdName=i=>String(i?.name||'').toLowerCase().replace(/\s+/g,' ').trim();
const tdNum=v=>typeof v==='number'&&Number.isFinite(v)?v:-1;
/** Can `better` stand in for `item` on every class that could use `item`? */
const tdCovers=(better,item)=>{const b=tdClasses(better),a=tdClasses(item);return !b.length||Boolean(a.length&&a.every(c=>b.includes(c)))};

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
export function outclassInfo(item,pool,{valueOf=tdDefaultValue,cache=new Map(),hands=null,charmKey=null}={}){
  const family=tdUnique(item)?'unique':tdGroup(item,hands,charmKey),keep=family==='unique'?1:tidyKeepCount(family);
  const better=[];
  for(const o of pool||[]){
    if(o===item||(o.id!=null&&o.id===item.id))continue;
    if(family==='unique'){if(!tdUnique(o)||tdName(o)!==tdName(item))continue}
    else if(tdUnique(o)||tdGroup(o,hands,charmKey)!==family)continue;
    if(!tdCovers(o,item))continue;
    if(tdBeats(o,item,valueOf,cache))better.push(o);
  }
  if(better.length<keep)return null;
  better.sort((a,b)=>tdBeats(a,b,valueOf,cache)?-1:1);
  return {family,keep,better};
}

/**
 * 0.74.4: the one "no value" rule, shared by the stash (scrapRows) and the scan (triageItems): weak for every class
 * (general score under `keepAt`, and potential under `potAt` unless a Talisman) and no character's build can use it
 * (`use` = {upgrade, score, potential} for the best build use, or null when there is none).
 */
export function isNoValue(general,use,{keepAt,potAt,goodAt,swapAt,potentialAt,tal=false}){
  if(general.score==null||general.score>=keepAt||(!tal&&(general.potential??0)>=potAt))return false;
  if(!use)return true;
  return !(use.upgrade||use.score>=goodAt||(!tal&&use.score>=swapAt&&use.potential>=potentialAt));
}
/**
 * The stash items that no longer need to stay.
 * @param items       the stash items
 * @param isProtected (item) => true for items that must stay (e.g. an upgrade for a character). Favorites always stay.
 * @param noValue     (item) => true for an item that is worth nothing to any class or build (listed even when no
 *                    better copy exists). Uniques and Mythics are never "no value": only a same-name copy replaces them.
 * @param hands       (item) => '1h' | '2h' | null, to tell weapons apart (default: the item's own type or name)
 * @param charmKey   (item) => 'set|piece' for a set Charm, else null (see tdGroup); worn: items worn by characters, counted as better copies only
 * @returns [{item, reason:'covered'|'novalue', family, keep, better:[items], score}]
 */
export function tidyStash(items,{valueOf=tdDefaultValue,isProtected=()=>false,noValue=()=>false,hands=null,charmKey=null,worn=[]}={}){
  const cache=new Map(),out=[],pool=worn.length?[...items,...worn]:items;
  for(const item of items||[]){
    if(isFavorite(item)||isProtected(item))continue;
    const info=outclassInfo(item,pool,{valueOf,cache,hands,charmKey});
    if(info)out.push({item,reason:'covered',...info,score:tdRank(item,valueOf,cache)[0]});
    else if(!tdUnique(item)&&!/^charmset:/.test(tdGroup(item,hands,charmKey))&&noValue(item))out.push({item,reason:'novalue',family:tdGroup(item,hands,charmKey),keep:0,better:[],score:tdRank(item,valueOf,cache)[0]});
  }
  return out;
}
