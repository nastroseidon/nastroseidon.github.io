// Stash triage (browser + Node, pure): how full the shared stash is, and which scanned items are worth
// keeping. Items are judged on their own merits: a general value for any class (widely wanted stats such as
// main stats, crit chance and crit damage, how well they rolled, Greater Affixes, item power, rarity). Other
// characters' builds are not compared (0.27.0). The character the scan is for still gets a build score.
// The tier decides the frame the item is shown in:
//   'any'     · mythic-style frame: good gear worth keeping (strong stats, high general value, or a Mythic)
//   'build'   · legendary-style frame: not special on its own, but good for this character's build
//   'salvage' · muted: neither
// Scores use the same 0-100 build-fit grade as the rest of the app (src/item-grade.mjs).
import {gradeItem,improvementPlan,affixQuality,affixKey,aspectMatch,upgradeCheck,isTalismanItem} from './item-grade.mjs';
import {effectiveBuild} from './core.mjs';
import {talismanLimits,limitTalisman} from './talisman.mjs';
import {limitRings} from './ring-pair.mjs';
import {limitSetCount} from './set-count.mjs';
import {weaponHands,limitOffhand} from './weapon-hands.mjs';
import {outclassInfo,isNoValue,tdUnique} from './stash-tidy.mjs';
import {isFavorite} from './stash-sort.mjs';

// ---------------------------------------------------------------- stash capacity
// Diablo IV's shared stash: 7 tabs of 50 items once every tab is unlocked. The player's own inventory is
// separate and not counted. Seasonal and Eternal (and each season) have their own stash.
// Highest item power in current game data (same as ANCESTRAL_POWER in catalog-ranges.mjs, kept here so this
// module needs nothing the browser editions don't ship)
const TRIAGE_MAX_POWER=900;
export const STASH_TABS=7;
export const TAB_SIZE=50;
export const STASH_CAPACITY=STASH_TABS*TAB_SIZE;
export const NEAR_FULL_AT=Math.round(STASH_CAPACITY*0.9);   // 315: start warning

const tabOf=i=>{const n=Number(i?.stashTab);return Number.isInteger(n)&&n>=1&&n<=STASH_TABS?n:null};

/**
 * Space used in one shared stash. `items` are the items stored there (location 'stash').
 * @returns {used, capacity, free, level:'ok'|'near'|'full'|'over', tabs:[{tab,count,free,level}], noTab}
 */
export function stashCapacity(items=[]){
  const tabs=Array.from({length:STASH_TABS},(_,i)=>({tab:i+1,count:0}));
  let noTab=0;
  for(const i of items){const t=tabOf(i);if(t)tabs[t-1].count++;else noTab++}
  for(const t of tabs){t.free=Math.max(0,TAB_SIZE-t.count);t.level=t.count>TAB_SIZE?'over':t.count===TAB_SIZE?'full':t.count>=TAB_SIZE-5?'near':'ok'}
  const used=items.length,free=Math.max(0,STASH_CAPACITY-used);
  const level=used>STASH_CAPACITY?'over':used===STASH_CAPACITY?'full':used>=NEAR_FULL_AT?'near':'ok';
  return {used,capacity:STASH_CAPACITY,free,level,tabs,noTab};
}

/** The tab to put new items in: the one asked for if it has room, else the first tab with room. */
export function openTab(items=[],preferred=null){
  const cap=stashCapacity(items);
  const want=cap.tabs[Number(preferred)-1];
  if(want&&want.free>0)return want.tab;
  return cap.tabs.find(t=>t.free>0)?.tab??null;
}

// ---------------------------------------------------------------- general value (any class)
// Affixes nearly every build wants, and ones many builds use. Main stats (Strength, Intelligence, Willpower,
// Dexterity: each is the damage stat of two classes) count as widely wanted. Everything else counts a little
// (it still fills a slot on some build).
const PREMIUM=[/^critical strike chance$/,/^critical strike damage/,/^attack speed$/,/^cooldown reduction$/,/^maximum life$/,/^movement speed$/,/^resource cost reduction$/,/^(\d+ )?ranks? (to|of) /,/ranks? to all/,/^all stats$/];
const USEFUL=[/^armor$/,/^all resistance$/,/^lucky hit chance$/,/^vulnerable damage/,/^overpower damage/,/^damage reduction$/,/^maximum resource$/,/^resource generation$/,/^resource regeneration$/,/^life on hit$/,/^dodge chance$/,/^barrier generation$/,/^maximum evade/,/^evade charges$/];
// Each class's main (damage) stat, from game data (classes[].damageAttribute in Maxroll's data.min.json)
export const MAIN_STAT={strength:['barbarian','paladin'],intelligence:['necromancer','sorcerer'],willpower:['druid','warlock'],dexterity:['rogue','spiritborn']};
/** The classes that use this affix as their main stat ([] when it isn't a main stat). */
// Horadric lines ("Sescheron's Fury: Maximum Life") are rated by their stat
const setless=name=>String(name||'').replace(/^[^:\d]{3,40}:\s+(?=[A-Za-z+])/,'');
const statKey=name=>affixKey(setless(name)).replace(/^[\d.,]+\s+/,'');
export function mainStatClasses(name){return MAIN_STAT[statKey(name)]||[]}
/** How widely wanted an affix is (0-1), for any class. */
export function affixWorth(name){
  const k=affixKey(setless(name));
  if(!k)return 0.2;
  if(PREMIUM.some(r=>r.test(k)))return 1;
  if(mainStatClasses(name).length)return 1;
  if(USEFUL.some(r=>r.test(k)))return 0.6;
  return 0.25;
}
const RARITY_POINTS={mythic:15,unique:10,legendary:8,set:8,rare:2,magic:0};
const rolledAffixes=item=>(item?.affixes||[]).filter(a=>a.kind!=='temper'&&a.kind!=='implicit'&&!a.fixed);
const triNum=v=>{if(v==null||v==='')return null;const m=String(v).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);return m?Number(m[0]):null};

function generalPoints(affixes,item,opts){
  const rolled=affixes;
  const slots=Math.max(3,rolled.length);
  const affixPts=50*rolled.reduce((s,a)=>s+affixWorth(a.name,opts)*affixQuality(a).q,0)/slots;
  const gas=rolled.filter(a=>a.greaterAffix);
  const gaPts=Math.min(25,gas.reduce((s,a)=>s+(25/3)*(0.5+0.5*affixWorth(a.name,opts)),0));
  const ip=triNum(item.itemPower),powerPts=ip?10*Math.min(1,ip/TRIAGE_MAX_POWER):5;
  const rarityPts=RARITY_POINTS[String(item.rarity||'').toLowerCase()]??0;
  return {affixPts,gaPts,powerPts,rarityPts,total:Math.round(Math.min(100,affixPts+gaPts+powerPts+rarityPts))};
}

// A stat counts as a standout when it is widely wanted and rolled at least this well (q 0.8 = half its range),
// or is a Greater Affix. Two standouts on one item make it worth setting aside for some build.
export const STANDOUT_Q=0.8;
export const STRONG_STATS_AT=2;
const rollPct=r=>r==null?null:Math.round(r*100);

/**
 * The item's best stats for any class: widely wanted affixes with good rolls, and Greater Affixes.
 * @returns [{name, value, roll (0-100 of its range, or null), greaterAffix, mainStatFor[], played[]}]
 */
export function standoutStats(item,{classes=[]}={}){
  const out=[];
  for(const a of rolledAffixes(item)){
    const worth=affixWorth(a.name,{classes}),q=affixQuality(a);
    const main=mainStatClasses(a.name);
    if(worth<1&&!(a.greaterAffix&&worth>=0.6))continue;
    if(q.q<STANDOUT_Q&&!a.greaterAffix)continue;
    out.push({name:a.name,value:a.value??null,roll:rollPct(q.roll),greaterAffix:Boolean(a.greaterAffix),mainStatFor:main,played:main});
  }
  return out;
}
const classWord=s=>String(s).replace(/\b\w/g,c=>c.toUpperCase());
/** "Intelligence 92 (top roll · main stat for Necromancer, Sorcerer)" */
export function describeStat(s){
  const bits=[];
  if(s.greaterAffix)bits.push('Greater Affix');
  if(s.roll!=null)bits.push(s.roll>=90?'top roll':s.roll+'% roll');
  if(s.mainStatFor.length)bits.push('main stat for '+s.mainStatFor.map(classWord).join(', '));
  return s.name+(s.value!=null&&s.value!==''?' '+s.value:'')+(bits.length?' ('+bits.join(' · ')+')':'');
}

/**
 * How good an item is for any class, without a build: its affixes (how widely wanted, how well rolled),
 * Greater Affixes, item power and rarity. Potential: the weakest affix enchanted into a widely wanted one
 * at a top roll (Mythic Uniques can't be enchanted, and Greater Affixes are kept).
 * @returns {score, potential, notes[], standouts[]}
 */
export function generalValue(item,opts={}){
  if(!item)return {score:null,potential:null,notes:[],standouts:[]};
  const rolled=rolledAffixes(item);
  const now=generalPoints(rolled,item,opts);
  let potential=now.total;
  const mythic=/mythic/i.test(item.rarity||'');
  if(!mythic&&rolled.length){
    let worst=-1,worstVal=Infinity;
    // An item keeps one enchanted affix and only that one can be enchanted again (crafting record, 0.46.0), so once
    // it has one (scanned, or ticked "Done" on the plan) that affix, at whatever roll it has now, is what the
    // potential re-rolls. Only an item with no enchanted affix swaps its weakest one. (0.61.0)
    const ei=rolled.findIndex(a=>a.enchanted&&!a.greaterAffix);
    if(ei>=0){worst=ei;worstVal=affixWorth(rolled[ei].name,opts)*affixQuality(rolled[ei]).q}
    else rolled.forEach((a,i)=>{if(a.greaterAffix)return;const v=affixWorth(a.name,opts)*affixQuality(a).q;if(v<worstVal){worstVal=v;worst=i}});
    if(worst>=0&&worstVal<1){const sim=rolled.slice();sim[worst]={name:'Critical Strike Chance',kind:'base',assumed:'best'};potential=Math.max(now.total,generalPoints(sim,item,opts).total)}
  }
  const notes=[];
  const gaCount=rolled.filter(a=>a.greaterAffix).length;
  if(mythic)notes.push('Mythic Unique: rare for every class');
  if(gaCount)notes.push(gaCount+' Greater Affix'+(gaCount>1?'es':''));
  const premium=rolled.filter(a=>affixWorth(a.name,opts)===1).map(a=>a.name);
  if(premium.length)notes.push('Widely wanted: '+premium.join(', '));
  return {score:now.total,potential,notes,standouts:standoutStats(item,opts)};
}

/** Every class that appears on a saved character or build. */
export function playedClasses(characters=[],builds=[]){
  return [...new Set([...characters.map(c=>c.classId),...builds.map(b=>b.classId)].filter(c=>c&&c!=='unknown'))];
}

// ---------------------------------------------------------------- aspects
/**
 * Saved builds whose gear targets (any stage, any slot) use this legendary item's aspect. The aspect can be
 * extracted to the Codex of Power at the Occultist, whatever slot the item is.
 * @returns [{buildId, buildName, characterId, aspect}]
 */
export function aspectUsers(item,builds=[]){
  if(!item?.power?.description&&!item?.power?.name)return [];
  if(/unique|mythic/i.test(item.rarity||''))return [];
  const out=[];
  for(const b of builds){
    let hit=null;
    for(const st of buildStages(b)){
      for(const t of Object.values(st.eff?.slots||{})){
        if(t?.aspect&&aspectMatch(item,t).matched){hit=t.aspect;break}
      }
      if(hit)break;
    }
    if(hit)out.push({buildId:b.id,buildName:b.name,characterId:b.characterId||null,aspect:hit});
  }
  return out;
}

// ---------------------------------------------------------------- build fits
const CHARMS=['charm1','charm2','charm3','charm4','charm5','charm6'];
function slotsFor(slot){
  const s=String(slot||'');
  if(/^ring\d?$/.test(s))return ['ring1','ring2'];
  if(/^charms?\d*$/.test(s))return ['charm1'];   // charm targets are shared: one is enough to grade
  return s?[s]:[];
}
const triFamily=slot=>/^ring\d?$/.test(slot||'')?'ring':/^charms?\d*$/.test(slot||'')?'charm':String(slot||'');
// How many of one kind are worth holding for a build: the ones worn plus one spare
// Charms: the slots the character's Seal opens (all six when there's no character, e.g. the merge review)
const keepCount=(family,charmSlots=CHARMS.length)=>family==='ring'?3:family==='charm'?charmSlots+1:2;
const triTarget=(b,slot)=>b?.slots?.[slot]||(/^charm\d$/.test(slot)?b?.slots?.charms:null)||null;

/** Every stage of a saved build as its own effective build (a build without variants is one stage). */
export function buildStages(build){
  if(!build)return [];
  if(!build.variants?.length)return [{build,variantId:null,variantName:null,eff:build}];
  return build.variants.map(v=>({build,variantId:v.id,variantName:v.name,eff:effectiveBuild({...build,activeVariantId:v.id})}));
}
/** Can this item go on a character of this class? (empty classIds = any class) */
const classFits=(item,classId)=>!item?.classIds?.length||!classId||item.classIds.includes(classId);

/**
 * The item's best fit for each saved build: best stage and slot by potential, then score.
 * @returns [{buildId, buildName, classId, characterId, variantId, variantName, slot, family, score, potential, target}]
 */
export function buildFits(item,builds=[],ctx={}){
  const out=[];
  for(const b of builds){
    if(!classFits(item,b.classId))continue;
    let best=null;
    for(const st of buildStages(b)){
      // ctx.talismanLimits: hold the stage to the character's Seal (a locked Unique Charm isn't a fit yet)
      // ctx.weaponHands: no offhand under a two-handed weapon
      const held=(e=>ctx.weaponHands?limitOffhand(e,ctx.weaponHands):e)(ctx.talismanLimits?limitTalisman(st.eff,ctx.talismanLimits):st.eff);
      // ctx.setCount: set-count rings and amulets are worth what their +N adds to the Charm plan (src/set-count.mjs)
      const eff=ctx.setCount?limitSetCount(held,ctx.setCount.character,ctx.setCount.items,ctx.setCount.catalog,{characters:ctx.setCount.characters}):held;
      for(const slot of slotsFor(item.slot)){
        const t=triTarget(eff,slot);if(!t)continue;
        const g=gradeItem(item,t);if(g?.score==null)continue;
        const potential=improvementPlan(item,t,g,ctx).potential??g.score;
        const fit={buildId:b.id,buildName:b.name,classId:b.classId||null,characterId:b.characterId||null,variantId:st.variantId,variantName:st.variantName,slot,family:triFamily(slot),score:g.score,potential,target:t.name||null};
        if(!best||fit.potential>best.potential||fit.potential===best.potential&&fit.score>best.score)best=fit;
      }
    }
    if(best)out.push(best);
  }
  return out;
}

// ---------------------------------------------------------------- later progression stages
// 0.73.0 (Nick, 2026-12-12): a build's variants are its progression (Midgame, Endgame, Pushing, in order). The
// stage a character is on is build.activeVariantId; every stage after it is a "later stage". Moving up needs
// several items collected and upgraded first (skills, paragon and gear all change), so an item that fits a later
// stage is never scrap, and it is shown with a gold banner naming the stage.
/** The stages after the build's active one, in order (a build without variants has none). */
export function laterStages(build){
  const st=buildStages(build);if(st.length<2)return [];
  const at=st.findIndex(s=>s.variantId===build.activeVariantId);
  return st.slice(at<0?1:at+1);
}
const sfSlots=family=>family==='ring'?2:1;
/**
 * Which later progression stages each item fits. An item fits a stage when it is a usable item there (the same
 * "good fit" rule as triage: 60+ now, or 40+ now and 75+ with crafting). `better` marks an item whose potential
 * beats what the characters on that build wear and every other item in the stash for that slot (two for rings).
 * An item that the worn gear of that kind already outclasses (worn is better by potential, then now-score) is not
 * listed at all, so it is neither kept for a later stage nor shown with the gold banner.
 * @param items       the items to look up (stash rows or a scan batch)
 * @param stashItems  the stash they compete with (default: `items`)
 * @returns Map(item object -> [{buildId,buildName,variantId,variantName,slot,score,potential,better}])
 */
export function futureStageFits({items=[],builds=[],characters=[],allItems=[],stashItems=null,ctx={}}={}){
  const out=new Map(),byId=new Map((allItems||[]).map(i=>[i.id,i]));
  const pool0=stashItems||items,mineSet=new Set(items);
  for(const b of builds||[]){
    if(b.archived)continue;
    const later=laterStages(b);if(!later.length)continue;
    const worn=[...new Set((characters||[]).filter(c=>c.activeBuildId===b.id).flatMap(c=>Object.values(c.equipment||{})))].map(id=>byId.get(id)).filter(Boolean);
    const field=[...new Map([...pool0,...worn].filter(i=>!mineSet.has(i)).map(i=>[i,i])).keys()];   // what they compete with
    for(const st of later){
      const one={...b,variants:b.variants.filter(v=>v.id===st.variantId),activeVariantId:st.variantId};
      const cache=new Map(),fitOf=i=>{if(!cache.has(i))cache.set(i,buildFits(i,[one],ctx)[0]||null);return cache.get(i)};
      const rank=[...field,...items].map((i,n)=>({i,n,f:fitOf(i)})).filter(x=>x.f);
      items.forEach(item=>{
        const f=fitOf(item);if(!f||!fitsWell(f))return;
        // 0.74.2: the worn item of that kind comes first. A later-stage item is kept only when it is at least as good
        // (potential, then now-score) as the weakest worn one in its family (two rings: the weaker ring); a slot with
        // nothing worn keeps the old rule.
        const wornFits=worn.filter(w=>w!==item).map(fitOf).filter(x=>x&&x.family===f.family);
        if(wornFits.length&&wornFits.every(o=>o.potential>f.potential||o.potential===f.potential&&o.score>f.score))return;
        const me=rank.find(x=>x.i===item);
        const ahead=rank.filter(o=>o.i!==item&&(o.f.family===f.family)&&(o.f.potential>f.potential||o.f.potential===f.potential&&(o.f.score>f.score||o.f.score===f.score&&o.n<me.n))).length;
        if(!out.has(item))out.set(item,[]);
        out.get(item).push({buildId:b.id,buildName:b.name,variantId:st.variantId,variantName:st.variantName,slot:f.slot,score:f.score,potential:f.potential,better:ahead<sfSlots(f.family)});
      });
    }
  }
  return out;
}
/** "Endgame · Pushing": the stage names of a futureStageFits entry, in the order found, without repeats. */
export const futureStageNames=list=>[...new Set((list||[]).map(f=>f.variantName).filter(Boolean))];

// ---------------------------------------------------------------- triage
export const GOOD_AT=60;          // a current score this high is a usable item for that build
export const POTENTIAL_AT=75;     // …or crafting can take it this high (from at least WORTH_SWAP_AT now)
export const WORTH_SWAP_AT=40;   // beating the equipped item only counts from the weak band up (an empty slot is easy to beat)
export const GENERAL_KEEP_AT=70;  // general value worth keeping for some class
export const GENERAL_POTENTIAL_AT=80;
export const TIER_ORDER={any:0,build:1,salvage:2};
export const TIER_LABEL={any:'Keep · good gear',build:'Keep · this build',salvage:'Salvage'};
// Bulk scans (and the season-end merge review) take at most this many photos per batch
export const BATCH_SIZE=10;

const value=f=>Math.max(f.score??0,f.potential??0);
// Good on its own merits (before counting better copies): usable now, or close enough that crafting gets it there
export const fitsWell=f=>f.score>=GOOD_AT||f.score>=WORTH_SWAP_AT&&f.potential>=POTENTIAL_AT;
const goodFit=f=>!f.redundant&&fitsWell(f);

/**
 * Rate a batch of scanned items. Items are judged on their own merits (general value: widely wanted stats,
 * roll quality, Greater Affixes, item power, rarity), not on whether some other character's build could use
 * them. Only the character the scan is for (when there is one) gets a build score.
 * @param items       the scanned items (not saved yet, or saved: they are left out of the competition)
 * @param character   the character whose build is "this build" (null for the season-end merge review)
 * @param builds      saved builds (only the character's active build is used)
 * @param characters  saved characters (unused for rating; kept for callers)
 * @param stashItems  items already kept in the same stash: better copies for this build make an item redundant
 * @param allItems    every saved item (to find what the character wears)
 * @param codex       Codex of Power entries ({name, unlocked, actualRoll}) for the aspect advice
 * @returns [{item, tier, suggestion:'keep'|'salvage', current, potential, basis, thisBuild, general,
 *            strongStats, aspect:{name,codex:'missing'|'better'|'have',roll}|null,
 *            equipped:{slot,name,score,delta}|null, upgrade (item-grade upgradeCheck)|null, reasons[]}] in the input order
 */
export function triageItems({items=[],character=null,builds=[],stashItems=[],allItems=[],ctx={},codex=null,slotNames={},catalog=null,characters=[]}={}){
  const thisBuildId=character?.activeBuildId||null;
  const talLimitsFor=character?talismanLimits(character,allItems):null,charmCap=talLimitsFor?talLimitsFor.charms:CHARMS.length;
  const active=thisBuildId?builds.find(b=>b.id===thisBuildId)||null:null;
  const mine=active?[active]:[];
  const handsFor=character?weaponHands(character,allItems,active?effectiveBuild(active):null):null;
  const codexList=codex||ctx.codex||[];
  const fitCache=new Map();
  const fitOf=it=>{const k=it.id||it;if(!fitCache.has(k))fitCache.set(k,buildFits(it,mine,character?{...ctx,talismanLimits:talLimitsFor,weaponHands:handsFor,setCount:catalog?{character,items:allItems,catalog,characters}:null}:ctx)[0]||null);return fitCache.get(k)};
  const batchIds=new Set(items.map(i=>i.id).filter(Boolean));
  // What this character wears, plus what is kept in the stash, compete with the batch for this build
  const worn=Object.values(character?.equipment||{}).map(id=>allItems.find(i=>i.id===id)).filter(Boolean);
  const competitors=[...new Map([...stashItems,...worn].filter(i=>!batchIds.has(i.id)).map(i=>[i.id,i])).values()];
  const genCache=new Map(),generalOf=i=>{if(!genCache.has(i))genCache.set(i,generalValue(i));return genCache.get(i)},outCache=new Map();
  const gvOf=i=>{const g=generalOf(i);return {score:g.score,potential:g.potential}};
  const rated=items.map(item=>({item,fit:fitOf(item),general:generalOf(item)}));
  // Later progression stages (Nick, 2026-12-12): such an item is never salvage
  const futureMap=futureStageFits({items,builds,characters,allItems,stashItems:[...stashItems.filter(i=>!batchIds.has(i.id)),...competitors.filter(i=>!batchIds.has(i.id))],ctx});
  // Redundant for this build: enough better items of the same kind already kept or worn (or earlier in the batch)
  for(const r of rated){
    const f=r.fit;if(!f)continue;
    const mineV=value(f);let better=0;
    for(const other of competitors){
      if(triFamily(other.slot)!==f.family)continue;
      const of=fitOf(other);if(of&&value(of)>mineV)better++;
    }
    for(const o of rated){
      if(o===r||!o.fit||o.fit.family!==f.family)continue;
      if(value(o.fit)>mineV||value(o.fit)===mineV&&rated.indexOf(o)<rated.indexOf(r))better++;
    }
    f.better=better;f.redundant=better>=keepCount(f.family,charmCap);
  }
  const activeEff=active?(character?limitRings(limitSetCount(limitOffhand(limitTalisman(effectiveBuild(active),talLimitsFor),handsFor),character,allItems,catalog,{characters}),character,allItems):effectiveBuild(active)):null;
  return rated.map(({item,fit:thisBuild,general})=>{
    // Upgrade over what the character wears right now, on potential for the active build
    const upgrade=activeEff&&character?upgradeCheck({item,character,build:activeEff,items:allItems,ctx,slotNames}):null;
    const equipped=upgrade?.slot&&upgrade.verdict!=='unknown'?{slot:upgrade.slot,name:upgrade.equipped?.name||null,score:upgrade.equipped?.score??null,delta:upgrade.delta}:null;
    const reasons=[];
    const beats=Boolean(upgrade?.verdict==='upgrade'&&!thisBuild?.redundant&&(thisBuild?.score??0)>=WORTH_SWAP_AT);
    const thisGood=Boolean(thisBuild&&goodFit(thisBuild))||beats;
    const mythic=/mythic/i.test(item.rarity||'');
    // Good gear on its own: a Mythic, a high general value, or two or more strong stats (e.g. a high main stat
    // with crit chance and crit damage, all well rolled)
    const standouts=general.standouts||[];
    const strongStats=standouts.length>=STRONG_STATS_AT;
    const scoreHigh=mythic||general.score>=GENERAL_KEEP_AT||general.potential>=GENERAL_POTENTIAL_AT;
    const generalHigh=scoreHigh||strongStats;
    if(mythic)reasons.push('Mythic Unique: worth keeping');
    else if(strongStats)reasons.push('Strong stats: '+standouts.map(describeStat).join(', '));
    else if(scoreHigh)reasons.push('Good gear: general value '+general.score+(general.potential>general.score?' → '+general.potential:''));
    if(thisBuild&&goodFit(thisBuild))reasons.push('Good for this build ('+thisBuild.score+(thisBuild.potential>thisBuild.score?' → '+thisBuild.potential+' with crafting':'')+')');
    if(!generalHigh&&thisBuild?.redundant&&fitsWell(thisBuild))reasons.push(thisBuild.better+' better '+familyLabel(thisBuild.family)+' already kept or worn for this build');
    // 0.54.0 (Nick, 2026-12-10): good general gear is only worth keeping if the stash doesn't already hold
    // enough better items of that kind. Mythics and anything good for this build stay.
    const future=futureMap.get(item)||[];
    let outclassed=null;
    // 0.74.4 (Nick, 2026-12-13): the scan follows the stash's scrap rule for every item: covered by better copies of its
    // kind, or no value to any class or build. Only an upgrade over worn gear, a Later-stage fit or a Mythic's own name is protected.
    const protectedUp=upgrade?.verdict==='upgrade'||future.length>0;
    if(!protectedUp){
      const pool=[...stashItems.filter(i=>!batchIds.has(i.id)),...rated.map(r=>r.item).filter(i=>i!==item)];
      outclassed=outclassInfo(item,pool,{valueOf:i=>{const g=i===item?general:generalOf(i);return {score:g.score,potential:g.potential}},cache:outCache});
    }
    const noVal=!outclassed&&!protectedUp&&!tdUnique(item)&&isNoValue(general,thisBuild?{upgrade:false,score:thisBuild.score,potential:thisBuild.potential}:null,{keepAt:GENERAL_KEEP_AT,potAt:GENERAL_POTENTIAL_AT,goodAt:GOOD_AT,swapAt:WORTH_SWAP_AT,potentialAt:POTENTIAL_AT,tal:isTalismanItem(item)});
    const tier=outclassed||noVal?'salvage':generalHigh?'any':thisGood||future.length?'build':'salvage';
    if(outclassed){const top=outclassed.better[0],tg=generalOf(top);reasons.length=0;reasons.push('Already covered: '+outclassed.better.length+' better '+(outclassed.family==='unique'?'cop'+(outclassed.better.length===1?'y':'ies')+' of '+item.name:familyLabel(outclassed.family))+' in your stash'+(outclassed.family==='unique'?'':' (best: '+top.name+', general '+tg.score+' vs '+general.score+')'))}
    if(noVal){reasons.length=0;reasons.push('No value for any class or build: the stash would mark it scrap')}
    // 0.77.0 (Nick, 2026-12-13): a kept scan can make a stash item redundant: name the stash items it newly covers
    let replaces=[];
    if(tier!=='salvage'){
      const stashPool=stashItems.filter(i=>!batchIds.has(i.id));
      for(const s of stashPool){
        if(isFavorite(s))continue;
        const withIt=outclassInfo(s,[...stashPool,item],{valueOf:i=>gvOf(i),cache:outCache});
        if(!withIt||!withIt.better.includes(item))continue;
        if(outclassInfo(s,stashPool,{valueOf:i=>gvOf(i),cache:outCache}))continue;
        replaces.push(s);
      }
    }
    // The legendary aspect: worth extracting when the Codex doesn't have it, or has a lower roll
    let aspect=null;
    const aspectName=item.power?.name&&!/unique|mythic/i.test(item.rarity||'')?item.power.name:aspectUsers(item,builds)[0]?.aspect||null;
    if(aspectName){
      const entry=codexList.find(c=>c.unlocked!==false&&affixKey(c.name)===affixKey(aspectName));
      const r=affixQuality({value:item.power?.value,min:item.power?.min,max:item.power?.max}).roll;
      const roll=r==null?null:Math.round(r*100),theirs=triNum(entry?.actualRoll);
      const status=!entry?'missing':roll!=null&&theirs!=null&&roll>theirs?'better':'have';
      aspect={name:aspectName,codex:status,roll};
      if(status==='missing')reasons.push(aspectName+' isn’t in your Codex yet: extract it at the Occultist'+(tier==='salvage'?' before salvaging':''));
      else if(status==='better')reasons.push(aspectName+' rolls higher here ('+roll+'%) than your Codex ('+theirs+'%): extract it'+(tier==='salvage'?' before salvaging':''));
    }
    if(tier==='salvage'&&!outclassed&&!noVal&&!(thisBuild?.redundant&&fitsWell(thisBuild)))reasons.push('Not strong enough to keep: general value '+general.score+(general.potential>general.score?' → '+general.potential+' after crafting':'')+(standouts.length?', one strong stat':', no strong stats'));
    // The headline scores: this build when it is kept for this build, else the general value
    const head=!generalHigh&&thisGood?thisBuild:null;
    // Better potential than what is worn or already kept for this build's slot (rings: top two). Charms are the Charm plan's.
    const betterNow=Boolean(thisBuild&&thisBuild.family!=='charm'&&fitsWell(thisBuild)&&thisBuild.better<sfSlots(thisBuild.family));
    const futureBetter=future.some(f=>f.better);
    return {item,tier,suggestion:tier==='salvage'?'salvage':'keep',current:head?head.score:general.score,potential:head?head.potential:general.potential,basis:head?'this build':'general value',thisBuild,general,strongStats,aspect,equipped,upgrade,reasons,replaces,future,betterNow,futureBetter,highlight:betterNow||futureBetter};
  });
}
const familyLabel=f=>f==='ring'?'rings':f==='charm'?'charms':({helm:'helms',chest:'chest armors',gloves:'gloves',pants:'pants',boots:'boots',amulet:'amulets',weapon:'weapons',offhand:'off-hands'}[f]||f+' items');

/** Results in the order to show them: tier, then best potential, then name. */
export function sortTriage(list){
  return [...list].sort((a,b)=>TIER_ORDER[a.tier]-TIER_ORDER[b.tier]||(b.potential??-1)-(a.potential??-1)||String(a.item.name).localeCompare(String(b.item.name),undefined,{sensitivity:'base',numeric:true}));
}
export function triageSummary(list){
  const n={any:0,build:0,salvage:0};
  for(const r of list)n[r.tier]++;
  return {...n,keep:n.any+n.build,total:list.length};
}
