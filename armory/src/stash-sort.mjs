// 0.44.0 Stash sorting (pure). The stash page can be ordered by the item's score now for its best use,
// its potential (most crafting can reach) for that use, its 0-100 general value, or by item type.
// Each order runs high→low or low→high; ties are always alphabetical (Nick's list rule), and items
// without the value being sorted go last in either direction so they never crowd the top.

export const STASH_SORTS=[
  {id:'upgrades',label:'Upgrades first',dirs:false},
  {id:'current',label:'Current score'},
  {id:'potential',label:'Potential score'},
  {id:'general',label:'General score'},
  {id:'type',label:'Item type, then grade'},
  {id:'game',label:'Game order (favorites last)',dirs:false}
];
// 0.47.0 (Nick, 2026-12-09): items sort by item type first, then by build grade when a build is active
export const DEFAULT_STASH_SORT={key:'type',dir:'asc'};

// Item type families, in the order the game's character screen lists them.
export const TYPE_FAMILIES=[
  ['helm','Helms',s=>s==='helm'],
  ['chest','Chest Armor',s=>s==='chest'],
  ['gloves','Gloves',s=>s==='gloves'],
  ['pants','Pants',s=>s==='pants'],
  ['boots','Boots',s=>s==='boots'],
  ['weapon','Weapons',s=>s==='weapon'||/^slot_(8|9|10|11)$/.test(s)],
  ['offhand','Offhands',s=>s==='offhand'||s==='slot_12'],
  ['amulet','Amulets',s=>s==='amulet'],
  ['ring','Rings',s=>/^ring\d*$/.test(s)],
  ['seal','Seals',s=>s==='seal'],
  ['charm','Charms',s=>/^charms?\d*$/.test(s)]
];
const SS_OTHER=['other','Other items'];
export function typeFamily(item){
  const s=String(item?.slot||'').toLowerCase();
  const i=TYPE_FAMILIES.findIndex(([, ,test])=>test(s));
  return i<0?{id:SS_OTHER[0],label:SS_OTHER[1],rank:TYPE_FAMILIES.length}:{id:TYPE_FAMILIES[i][0],label:TYPE_FAMILIES[i][1],rank:i};
}

export function normalizeStashSort(v){
  const key=STASH_SORTS.some(s=>s.id===v?.key)?v.key:DEFAULT_STASH_SORT.key;
  const dir=v?.dir==='asc'?'asc':key==='type'&&v?.dir!=='desc'?'asc':v?.dir==='desc'?'desc':key==='type'?'asc':'desc';
  return {key,dir};
}

// 0.53.0 (Nick, 2026-12-10): "Game order" copies the in-game Sort Stash button. Everything that is not
// a favorite comes first, best quality (rarity, then item power) to worst; then the favorites, same order.
const SS_RARITY_RANK={mythic:6,unique:5,set:4,legendary:4,rare:3,magic:2,common:1};
export function qualityRank(item){return SS_RARITY_RANK[String(item?.rarity||'').toLowerCase()]||0}
export function isFavorite(item){return item?.favorite===true}
function gameOrderCmp(a,b){
  return (isFavorite(a.item)?1:0)-(isFavorite(b.item)?1:0)
    ||qualityRank(b.item)-qualityRank(a.item)
    ||(ssNum(b.item.itemPower)??-1)-(ssNum(a.item.itemPower)??-1)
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
export function sortStashItems(items,sort,valueOf=()=>({})){
  const {key,dir}=normalizeStashSort(sort),sign=dir==='asc'?1:-1;
  const rows=(items||[]).map(item=>({item,v:valueOf(item)||{}}));
  const byName=(a,b)=>ssCollator.compare(ssNameOf(a.item),ssNameOf(b.item));
  let cmp;
  if(key==='upgrades')cmp=(a,b)=>(b.v.upgrade?1:0)-(a.v.upgrade?1:0)||byName(a,b);
  else if(key==='game')cmp=gameOrderCmp;
  else if(key==='type')cmp=(a,b)=>sign*(typeFamily(a.item).rank-typeFamily(b.item).rank)||ssGradeCmp(a.v,b.v)||byName(a,b);
  else cmp=(a,b)=>{
    const x=ssNum(a.v[key]),y=ssNum(b.v[key]);
    if(x==null||y==null)return (x==null)-(y==null)||byName(a,b);
    return sign*(x-y)||byName(a,b);
  };
  return rows.sort(cmp).map(r=>r.item);
}

// Within one item type: build grade (score now) high → low, then potential, then general value; ungraded last.
function ssGradeCmp(x,y){
  for(const k of ['current','potential','general']){
    const a=ssNum(x?.[k]),b=ssNum(y?.[k]);
    if(a==null&&b==null)continue;
    if(a==null||b==null)return (a==null)-(b==null);
    if(a!==b)return b-a;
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
    typeFamily(a.item).rank-typeFamily(b.item).rank||ssSlotOrder(a.item.slot)-ssSlotOrder(b.item.slot)||ssGradeCmp(a.v,b.v)||ssCollator.compare(ssNameOf(a.item),ssNameOf(b.item))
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
export function normalizeCollapsedTypes(raw){
  return [...new Set((Array.isArray(raw)?raw:[]).filter(id=>typeof id==='string'&&SS_TYPE_IDS.has(id)))];
}
export function toggleCollapsedType(list,id){
  const cur=normalizeCollapsedTypes(list);
  if(!SS_TYPE_IDS.has(id))return cur;
  return cur.includes(id)?cur.filter(x=>x!==id):[...cur,id];
}
