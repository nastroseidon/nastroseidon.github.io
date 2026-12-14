// 0.44.0 Stash sorting (pure). The stash page can be ordered by the item's score now for its best use,
// its potential (most crafting can reach) for that use, its 0-100 general value, or by item type.
// Each order runs high→low or low→high; ties are always alphabetical (Nick's list rule), and items
// without the value being sorted go last in either direction so they never crowd the top.

import {handsOf} from './weapon-hands.mjs';
export const STASH_SORTS=[
  {id:'upgrades',label:'Upgrades first',dirs:false},
  {id:'current',label:'Current score'},
  {id:'potential',label:'Potential score'},
  {id:'general',label:'General score'},
  {id:'grade',label:'Grade'},
  {id:'game',label:'Game order (favorites last)',dirs:false}
];
// 0.68.0 (Nick, 2026-12-12): "Grade" replaces "Item type, then grade". Item type is now a checkbox that packs the
// list into type sections whatever the sort is; "Same name together" is a second checkbox (see groupByName).
// Grade = the build score now, then potential, then the general value, so gear with no build score still sorts.
export const DEFAULT_STASH_SORT={key:'game',dir:'desc'};
export const DEFAULT_STASH_GROUP={type:true,name:false};
export function normalizeStashGroup(v){
  return {type:typeof v?.type==='boolean'?v.type:DEFAULT_STASH_GROUP.type,name:typeof v?.name==='boolean'?v.name:DEFAULT_STASH_GROUP.name};
}

// Item type families in Nick's order (2026-12-13): Helm, Chest, Offhand, 2H weapon, 1H weapon, Gloves, Pants,
// Boots, Amulet, Rings, then Seals and Charms. A weapon whose hands can't be read counts as one-handed.
let ssHandsCatalog=null;
/** The item catalog lets a weapon's hands be read from its base type; set once it has loaded. */
export function setStashSortCatalog(c){ssHandsCatalog=c||null}
const ssIsWeapon=s=>s==='weapon'||/^slot_(8|9|10|11)$/.test(s);
export const TYPE_FAMILIES=[
  ['helm','Helms',s=>s==='helm'],
  ['chest','Chest Armor',s=>s==='chest'],
  ['offhand','Offhands',s=>s==='offhand'||s==='slot_12'],
  ['weapon2h','Two-handed weapons',(s,item)=>ssIsWeapon(s)&&handsOf(item,ssHandsCatalog)==='2h'],
  ['weapon1h','One-handed weapons',s=>ssIsWeapon(s)],
  ['gloves','Gloves',s=>s==='gloves'],
  ['pants','Pants',s=>s==='pants'],
  ['boots','Boots',s=>s==='boots'],
  ['amulet','Amulets',s=>s==='amulet'],
  ['ring','Rings',s=>/^ring\d*$/.test(s)],
  ['talisman','Talisman',s=>s==='seal'||/^charms?\d*$/.test(s)]
];
const SS_OTHER=['other','Other items'];
/** Sort key for the type: the Talisman section lists its Seals before its Charms. */
const typeRank=item=>typeFamily(item).rank*2+(/^charms?\d*$/i.test(String(item?.slot||''))?1:0);
export function typeFamily(item){
  const s=String(item?.slot||'').toLowerCase();
  const i=TYPE_FAMILIES.findIndex(([, ,test])=>test(s,item));
  return i<0?{id:SS_OTHER[0],label:SS_OTHER[1],rank:TYPE_FAMILIES.length}:{id:TYPE_FAMILIES[i][0],label:TYPE_FAMILIES[i][1],rank:i};
}

export function normalizeStashSort(v){
  // the old combined "Item type, then grade" choice becomes Grade (its type half is the Item type checkbox now)
  if(v?.key==='type')return {key:'grade',dir:'desc'};
  const key=STASH_SORTS.some(s=>s.id===v?.key)?v.key:DEFAULT_STASH_SORT.key;
  return {key,dir:v?.dir==='asc'?'asc':'desc'};
}

// 0.53.0 (Nick, 2026-12-10): "Game order" copies the in-game Sort Stash button. Everything that is not
// a favorite comes first, best quality (rarity, then item power) to worst; then the favorites, same order.
const SS_RARITY_RANK={mythic:6,unique:5,set:4,legendary:4,rare:3,magic:2,common:1};
export function qualityRank(item){return SS_RARITY_RANK[String(item?.rarity||'').toLowerCase()]||0}
export function isFavorite(item){return item?.favorite===true}
// 0.75.0 (Nick, 2026-12-13): an item with Greater Affixes outranks the same item without them. The game's own
// Sort Stash goes rarity then item power; Greater Affixes lift item power, so this only breaks power ties.
export function greaterAffixCount(item){return (item?.affixes||[]).filter(a=>a&&a.greaterAffix===true&&a.kind!=='temper').length}
function gameOrderCmp(a,b){
  return (isFavorite(a.item)?1:0)-(isFavorite(b.item)?1:0)
    ||qualityRank(b.item)-qualityRank(a.item)
    ||(ssNum(b.item.itemPower)??-1)-(ssNum(a.item.itemPower)??-1)
    ||greaterAffixCount(b.item)-greaterAffixCount(a.item)
    ||ssCollator.compare(ssNameOf(a.item),ssNameOf(b.item));
}
/** Game order splits into two runs for headings: not favorites, then favorites. */
export function groupByFavorite(sorted){
  const groups=[{id:'normal',label:'Not favorites',items:[]},{id:'fav',label:'Favorites',items:[]}];
  for(const item of sorted||[])groups[isFavorite(item)?1:0].items.push(item);
  return groups.filter(g=>g.items.length);
}

const ssCollator=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});
const ssNameOf=i=>String(i?.name??'');
const ssNum=v=>typeof v==='number'&&Number.isFinite(v)?v:null;

/**
 * Sort stash items.
 * @param items  stash items
 * @param sort   {key, dir}
 * @param valueOf (item) => {current, potential, general, upgrade} — scores the app already shows on the row
 */
export function sortStashItems(items,sort,valueOf=()=>({}),opts={}){
  const {key,dir}=normalizeStashSort(sort),sign=dir==='asc'?1:-1;
  const rows=(items||[]).map(item=>({item,v:valueOf(item)||{}}));
  const byName=(a,b)=>ssCollator.compare(ssNameOf(a.item),ssNameOf(b.item));
  let cmp;
  if(key==='upgrades')cmp=(a,b)=>(b.v.upgrade?1:0)-(a.v.upgrade?1:0)||byName(a,b);
  else if(key==='game')cmp=gameOrderCmp;
  else if(key==='grade')cmp=(a,b)=>ssGradeCmp(a.v,b.v,sign)||byName(a,b);
  else cmp=(a,b)=>{
    const x=ssNum(a.v[key]),y=ssNum(b.v[key]);
    if(x==null||y==null)return (x==null)-(y==null)||byName(a,b);
    return sign*(x-y)||byName(a,b);
  };
  // Item type on: sections in character-screen order; the chosen sort orders items inside each section.
  const inner=cmp;
  if(opts.byType)cmp=(a,b)=>typeRank(a.item)-typeRank(b.item)||inner(a,b);
  return rows.sort(cmp).map(r=>r.item);
}

/** Same-name key: case, spacing and non-breaking spaces ignored. "copy N" labels are not part of item.name. */
export function stashNameKey(item){return String(item?.name??'').replace(/[\s\u00a0]+/g,' ').trim().toLocaleLowerCase()}
/**
 * "Same name together" (Nick, 2026-12-12): pull every item that shares a name into one group, placed where its
 * best (first) member sits in the given order, members kept in that order (best to worst under a score sort).
 * Names that occur once stay plain rows; items canGroup() rejects are always plain rows (0.74.3: only Charms group by name). Returns [{item}] and [{group:{key,name,items}}] entries in order.
 */
export function groupByName(sorted,canGroup=()=>true){
  const by=new Map(),out=[];
  for(const item of sorted||[]){
    const k=stashNameKey(item);
    if(!k||!canGroup(item)){out.push({item});continue}
    let g=by.get(k);
    if(!g){g={key:k,name:String(item.name).trim(),items:[]};by.set(k,g);out.push({group:g,item})}
    g.items.push(item);
  }
  return out.map(e=>e.group?(e.group.items.length>1?{group:e.group}:{item:e.group.items[0]}):e);
}

// Within one item type: build grade (score now) high → low, then potential, then general value; ungraded last.
function ssGradeCmp(x,y,sign=-1){
  for(const k of ['current','potential','general']){
    const a=ssNum(x?.[k]),b=ssNum(y?.[k]);
    if(a==null&&b==null)continue;
    if(a==null||b==null)return (a==null)-(b==null);
    if(a!==b)return sign*(a-b);
  }
  return 0;
}
const ssSlotOrder=s=>{const m=String(s||'').match(/(\d+)$/);return m?Number(m[1]):0};
/**
 * Any item list: item type in character-screen order, then build grade (high → low), then name.
 * @param list   rows
 * @param itemOf (row) => item (needs .slot and .name)
 * @param gradeOf (row) => {current, potential, general}
 */
export function sortByTypeThenGrade(list,itemOf=r=>r,gradeOf=()=>({})){
  return (list||[]).map(r=>({r,item:itemOf(r)||{},v:gradeOf(r)||{}})).sort((a,b)=>
    typeRank(a.item)-typeRank(b.item)||ssSlotOrder(a.item.slot)-ssSlotOrder(b.item.slot)||ssGradeCmp(a.v,b.v)||ssCollator.compare(ssNameOf(a.item),ssNameOf(b.item))
  ).map(x=>x.r);
}

/** Consecutive runs of one item type, for section headings when sorted by type. */
export function groupByType(sorted){
  const groups=[];
  for(const item of sorted||[]){
    const f=typeFamily(item),last=groups[groups.length-1];
    if(last&&last.id===f.id)last.items.push(item);else groups.push({...f,items:[item]});
  }
  return groups;
}

// 0.50.0 (Nick, 2026-12-10): item-type sections on the stash page can be collapsed. The list of
// collapsed section ids is remembered on this device; unknown ids are dropped so a renamed type
// can never hide items for good.
const SS_TYPE_IDS=new Set([...TYPE_FAMILIES.map(f=>f[0]),SS_OTHER[0]]);
// 0.70.1: the Charm sub-sections (Uniques, a set, a set piece) fold away too; their ids start with 'charm:'
const ssFoldable=id=>typeof id==='string'&&(SS_TYPE_IDS.has(id)||(id.startsWith('charm:')&&id.length<=200)||/^queue:(own|craft|farm|goal)$/.test(id));
export function normalizeCollapsedTypes(raw){
  return [...new Set((Array.isArray(raw)?raw:[]).filter(ssFoldable))];
}
export function toggleCollapsedType(list,id){
  const cur=normalizeCollapsedTypes(list);
  if(!ssFoldable(id))return cur;
  return cur.includes(id)?cur.filter(x=>x!==id):[...cur,id];
}

// 0.78.1: the Upgrade queue groups on the left rail fold too ('queue:own', 'queue:craft', 'queue:farm', 'queue:goal').

// 0.69.0 (Nick, 2026-12-12): inside the Charms section the stash is split into Uniques, then one section per Charm
// set (A-Z), and inside each set one section per set piece (Berú, Fer, Linta, Mlor, Phoba; A-Z). Items keep the order
// they come in (the chosen sort), so best-to-worst inside every section is unchanged.
const csCollator=new Intl.Collator('en',{sensitivity:'base',numeric:true});
const csFold=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
/** "Fer of the Red Wolf Moon" -> {piece:'Fer', set:'the Red Wolf Moon'} when the name has that shape. */
export function charmNameParts(name){
  const m=String(name||'').replace(/\s+\(.*\)\s*$/,'').match(/^(.+?)\s+of\s+(.+)$/i);
  return m?{piece:m[1].trim(),set:m[2].trim()}:null;
}
// Set pieces sit in the order the game lists them (Nick, 2026-12-12): Phoba, Fer, Mlor, Linta, Berú. Others follow A-Z.
const CS_PIECE_ORDER=['phoba','fer','mlor','linta','beru'];
const csPieceRank=label=>{const i=CS_PIECE_ORDER.indexOf(csFold(label));return i<0?CS_PIECE_ORDER.length:i};
/**
 * @param items  Charm items in display order
 * @param infoOf (item) => {kind:'unique'|'set'|'other', set?, piece?} (set = set name, from the game data when known)
 * @returns [{id:'unique'|'other', label, items}, {id:'set:<name>', label:<set>, pieces:[{id, label:<piece>, items}], count}]
 *          Uniques first, sets A-Z, pieces in game order (Phoba, Fer, Mlor, Linta, Berú), other charms last.
 */
export function groupCharmsBySet(items,infoOf){
  const uniques=[],other=[],sets=new Map();
  for(const item of items||[]){
    const info=infoOf(item)||{};
    if(info.kind==='unique')uniques.push(item);
    else if(info.kind==='set'&&info.set&&info.piece){
      const k=csFold(info.set);
      if(!sets.has(k))sets.set(k,{label:info.set,pieces:new Map()});
      const s=sets.get(k),pk=csFold(info.piece);
      if(!s.pieces.has(pk))s.pieces.set(pk,{label:info.piece,items:[]});
      s.pieces.get(pk).items.push(item);
    }else other.push(item);
  }
  const out=[];
  if(uniques.length)out.push({id:'unique',label:'Uniques',items:uniques});
  for(const [k,s] of [...sets].sort((a,b)=>csCollator.compare(a[1].label,b[1].label))){
    const pieces=[...s.pieces].sort((a,b)=>csPieceRank(a[1].label)-csPieceRank(b[1].label)||csCollator.compare(a[1].label,b[1].label)).map(([pk,p])=>({id:'set:'+k+':'+pk,label:p.label,items:p.items}));
    out.push({id:'set:'+k,label:s.label,pieces,count:pieces.reduce((n,p)=>n+p.items.length,0)});
  }
  if(other.length)out.push({id:'other',label:'Other charms',items:other});
  return out;
}
