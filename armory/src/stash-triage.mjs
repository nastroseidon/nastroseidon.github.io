// Stash triage (browser + Node, pure): how full the shared stash is, and which scanned items are worth
// keeping. Every item gets a current score and a potential score (the best it can reach with crafting)
// for the character's own build, for every other saved build that can use it, and a general value for
// any class. The tier decides the frame the item is shown in:
//   'any'     · mythic-style frame: good for another saved build or class, or a strong item for anyone
//   'build'   · legendary-style frame: good for this character's build
//   'salvage' · muted: nothing saved can use it well, or better copies are already kept
// Scores use the same 0-100 build-fit grade as the rest of the app (src/item-grade.mjs).
import {gradeItem,improvementPlan,affixQuality,affixKey,aspectMatch} from './item-grade.mjs';
import {effectiveBuild} from './core.mjs';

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
// Affixes nearly every build wants, and ones many builds use. Main stats count as "many" unless a saved
// character's class uses that stat as its main stat: then they count as widely wanted. Everything else
// counts a little (it still fills a slot on some build).
const PREMIUM=[/^critical strike chance$/,/^critical strike damage/,/^attack speed$/,/^cooldown reduction$/,/^maximum life$/,/^movement speed$/,/^resource cost reduction$/,/^(\d+ )?ranks? (to|of) /,/ranks? to all/,/^all stats$/];
const USEFUL=[/^(strength|intelligence|dexterity|willpower)$/,/^armor$/,/^all resistance$/,/^lucky hit chance$/,/^vulnerable damage/,/^overpower damage/,/^damage reduction$/,/^maximum resource$/,/^resource generation$/,/^resource regeneration$/,/^life on hit$/,/^dodge chance$/,/^barrier generation$/,/^maximum evade/,/^evade charges$/];
// Each class's main (damage) stat, from game data (classes[].damageAttribute in Maxroll's data.min.json)
export const MAIN_STAT={strength:['barbarian','paladin'],intelligence:['necromancer','sorcerer'],willpower:['druid','warlock'],dexterity:['rogue','spiritborn']};
/** The classes that use this affix as their main stat ([] when it isn't a main stat). */
const statKey=name=>affixKey(name).replace(/^[\d.,]+\s+/,'');
export function mainStatClasses(name){return MAIN_STAT[statKey(name)]||[]}
/**
 * How widely wanted an affix is (0-1). opts.classes: the classes of saved characters and builds; a main
 * stat one of them uses counts as widely wanted.
 */
export function affixWorth(name,{classes=[]}={}){
  const k=affixKey(name);
  if(!k)return 0.2;
  if(PREMIUM.some(r=>r.test(k)))return 1;
  if(mainStatClasses(name).some(c=>classes.includes(c)))return 1;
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
    out.push({name:a.name,value:a.value??null,roll:rollPct(q.roll),greaterAffix:Boolean(a.greaterAffix),mainStatFor:main,played:main.filter(c=>classes.includes(c))});
  }
  return out;
}
const classWord=s=>String(s).replace(/\b\w/g,c=>c.toUpperCase());
/** "Intelligence 92 (top roll · main stat for Necromancer, Sorcerer)" */
export function describeStat(s){
  const bits=[];
  if(s.greaterAffix)bits.push('Greater Affix');
  if(s.roll!=null)bits.push(s.roll>=90?'top roll':s.roll+'% roll');
  if(s.mainStatFor.length)bits.push('main stat for '+(s.played.length?s.played:s.mainStatFor).map(classWord).join(', '));
  return s.name+(s.value!=null&&s.value!==''?' '+s.value:'')+(bits.length?' ('+bits.join(' · ')+')':'');
}

/**
 * How good an item is for any class, without a build: its affixes (how widely wanted, how well rolled),
 * Greater Affixes, item power and rarity. Potential: the weakest affix enchanted into a widely wanted one
 * at a top roll (Mythic Uniques can't be enchanted, and Greater Affixes are kept).
 * opts.classes: classes of saved characters and builds (their main stats count as widely wanted).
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
    rolled.forEach((a,i)=>{if(a.greaterAffix)return;const v=affixWorth(a.name,opts)*affixQuality(a).q;if(v<worstVal){worstVal=v;worst=i}});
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
const keepCount=family=>family==='ring'?3:family==='charm'?CHARMS.length+1:2;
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
      for(const slot of slotsFor(item.slot)){
        const t=triTarget(st.eff,slot);if(!t)continue;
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

// ---------------------------------------------------------------- triage
export const GOOD_AT=60;          // a current score this high is a usable item for that build
export const POTENTIAL_AT=75;     // …or crafting can take it this high (from at least WORTH_SWAP_AT now)
export const WORTH_SWAP_AT=40;   // beating the equipped item only counts from the weak band up (an empty slot is easy to beat)
export const GENERAL_KEEP_AT=70;  // general value worth keeping for some class
export const GENERAL_POTENTIAL_AT=80;
export const TIER_ORDER={any:0,build:1,salvage:2};
export const TIER_LABEL={any:'Keep · good for any build',build:'Keep · good for this build',salvage:'Salvage'};
// Bulk scans (and the season-end merge review) take at most this many photos per batch
export const BATCH_SIZE=10;

const value=f=>Math.max(f.score??0,f.potential??0);
// Good on its own merits (before counting better copies): usable now, or close enough that crafting gets it there
const fitsWell=f=>f.score>=GOOD_AT||f.score>=WORTH_SWAP_AT&&f.potential>=POTENTIAL_AT;
const goodFit=f=>!f.redundant&&fitsWell(f);

/**
 * Rate a batch of scanned items.
 * @param items       the scanned items (not saved yet, or saved: they are left out of the competition)
 * @param character   the character whose build is "this build"
 * @param builds      every saved build (all classes)
 * @param characters  every character (names for "good for X", and what they wear)
 * @param stashItems  items already kept in the same stash: better copies make an item redundant
 * @param allItems    every saved item (to find what characters wear)
 * @param codex       Codex of Power entries ({name, unlocked, actualRoll}) for the aspect advice
 * Without a character (season-end merge), every saved build counts equally and nothing is "this build".
 * @returns [{item, tier, suggestion:'keep'|'salvage', current, potential, thisBuild, others[], general,
 *            strongStats, aspect:{name,users[],codex:'missing'|'better'|'have'}|null,
 *            equipped:{name,score,delta}|null, reasons[]}] in the input order
 */
export function triageItems({items=[],character=null,builds=[],characters=[],stashItems=[],allItems=[],ctx={},codex=null}={}){
  const thisBuildId=character?.activeBuildId||null;
  const classes=playedClasses(characters,builds);
  const codexList=codex||ctx.codex||[];
  const nameOf=b=>{const who=characters.find(c=>c.id===b.characterId);return (who?who.name+' · ':'')+b.buildName+(b.variantName?' · '+b.variantName:'')};
  const fitCache=new Map();
  const fitsOf=it=>{const k=it.id||it;if(!fitCache.has(k))fitCache.set(k,buildFits(it,builds,ctx));return fitCache.get(k)};
  const batchIds=new Set(items.map(i=>i.id).filter(Boolean));
  // What each build's character wears, plus what is kept in the stash, compete with the batch
  const worn=builds.flatMap(b=>{const c=characters.find(x=>x.id===b.characterId);return Object.values(c?.equipment||{}).map(id=>allItems.find(i=>i.id===id)).filter(Boolean)});
  const competitors=[...new Map([...stashItems,...worn].filter(i=>!batchIds.has(i.id)).map(i=>[i.id,i])).values()];
  const rated=items.map(item=>({item,fits:fitsOf(item),general:generalValue(item,{classes})}));
  // Redundant for a build: enough better items of the same kind already kept or worn (or earlier in the batch)
  for(const r of rated){
    for(const f of r.fits){
      const allowed=keepCount(f.family),mine=value(f);
      let better=0;
      for(const other of competitors){
        if(triFamily(other.slot)!==f.family)continue;
        const of=fitsOf(other).find(x=>x.buildId===f.buildId);
        if(of&&value(of)>mine)better++;
      }
      for(const o of rated){
        if(o===r)continue;
        const of=o.fits.find(x=>x.buildId===f.buildId&&x.family===f.family);
        if(of&&(value(of)>mine||value(of)===mine&&rated.indexOf(o)<rated.indexOf(r)))better++;
      }
      f.better=better;f.redundant=better>=allowed;
    }
  }
  const active=character?builds.find(b=>b.id===thisBuildId):null;
  const activeEff=active?effectiveBuild(active):null;
  return rated.map(({item,fits,general})=>{
    const thisBuild=fits.find(f=>f.buildId===thisBuildId)||null;
    const others=fits.filter(f=>f.buildId!==thisBuildId).sort((a,b)=>value(b)-value(a)).map(f=>({...f,label:nameOf(f)}));
    // Against what the character wears right now (active stage only)
    let equipped=null;
    if(activeEff&&character){
      for(const slot of slotsFor(item.slot).flatMap(s=>s==='charm1'?CHARMS:[s])){
        const t=triTarget(activeEff,slot);if(!t)continue;
        const cur=allItems.find(i=>i.id===character.equipment?.[slot])||null;
        const mine=gradeItem(item,t)?.score;if(mine==null)continue;
        const theirs=cur?gradeItem(cur,t)?.score??0:0,delta=mine-theirs;
        if(!equipped||delta>equipped.delta)equipped={slot,name:cur?.name||null,score:cur?theirs:null,delta};
      }
    }
    const reasons=[];
    const beats=Boolean(equipped&&equipped.delta>=3&&!thisBuild?.redundant&&(thisBuild?.score??0)>=WORTH_SWAP_AT);
    const thisGood=Boolean(thisBuild&&goodFit(thisBuild))||beats;
    const goodOthers=others.filter(goodFit);
    const mythic=/mythic/i.test(item.rarity||'');
    // Strong stats (e.g. main stat, crit chance and crit damage, all well rolled) are worth setting aside for
    // some build, unless every saved build that could wear the item already has better copies kept or worn
    const standouts=general.standouts||[];
    const allCovered=fits.length>0&&fits.filter(fitsWell).length>0&&fits.filter(fitsWell).every(f=>f.redundant);
    const strongStats=standouts.length>=STRONG_STATS_AT&&!allCovered;
    const scoreHigh=mythic||general.score>=GENERAL_KEEP_AT||general.potential>=GENERAL_POTENTIAL_AT;
    // Strong stats move an item to the any-build frame only when this build has no use for it
    const generalHigh=scoreHigh||strongStats&&!thisGood;
    if(goodOthers.length)reasons.push('Good for '+goodOthers.slice(0,2).map(f=>f.label+' ('+f.score+(f.potential>f.score?' → '+f.potential:'')+')').join(', ')+(goodOthers.length>2?' and '+(goodOthers.length-2)+' more':''));
    if(mythic)reasons.push('Mythic Unique: worth keeping for any class');
    else if(strongStats)reasons.push('Strong stats: '+standouts.map(describeStat).join(', '));
    else if(scoreHigh)reasons.push('Strong for any class: general value '+general.score+(general.potential>general.score?' → '+general.potential:''));
    if(beats)reasons.push('Beats the equipped '+(equipped.name||'(empty slot)')+' by '+equipped.delta+' for this build');
    else if(thisBuild&&goodFit(thisBuild))reasons.push('Good for this build ('+thisBuild.score+(thisBuild.potential>thisBuild.score?' → '+thisBuild.potential+' with crafting':'')+')');
    if(thisBuild?.redundant&&fitsWell(thisBuild))reasons.push(thisBuild.better+' better '+familyLabel(thisBuild.family)+' already kept or worn for this build');
    const tier=goodOthers.length||generalHigh?'any':thisGood?'build':'salvage';
    // The legendary aspect: which saved builds use it, and whether extracting it improves the Codex
    let aspect=null;
    const users=aspectUsers(item,builds);
    if(users.length){
      const name=users[0].aspect,entry=codexList.find(c=>c.unlocked!==false&&affixKey(c.name)===affixKey(name));
      const r=affixQuality({value:item.power?.value,min:item.power?.min,max:item.power?.max}).roll;
      const mine=r==null?null:Math.round(r*100),theirs=triNum(entry?.actualRoll);
      const status=!entry?'missing':mine!=null&&theirs!=null&&mine>theirs?'better':'have';
      aspect={name,users:users.map(u=>({...u,label:nameOf(u)})),codex:status,roll:mine};
      const who=aspect.users.slice(0,2).map(u=>u.label).join(', ')+(users.length>2?' and '+(users.length-2)+' more':'');
      if(status==='missing')reasons.push(name+' is used by '+who+' and isn’t in your Codex yet: extract it at the Occultist'+(tier==='salvage'?' before salvaging':''));
      else if(status==='better')reasons.push(name+' rolls higher here ('+mine+'%) than your Codex ('+theirs+'%): extract it'+(tier==='salvage'?' before salvaging':'')+' · used by '+who);
    }
    if(tier==='salvage'){
      const covered=others.filter(f=>f.redundant&&fitsWell(f));
      if(!fits.length)reasons.push('No saved build has a target for this slot that this item can fill');
      else if(covered.length)reasons.push('Better copies are already kept for '+covered.map(f=>f.label).join(', '));
      else if(!(thisBuild?.redundant&&fitsWell(thisBuild)))reasons.push('Low fit for every saved build: best '+Math.max(...fits.map(f=>f.score))+' now, '+Math.max(...fits.map(value))+' after crafting');
    }
    // The headline scores: this build when it can use the item, else the best other build, else general
    // (an item kept only for its stats or as a Mythic shows its general value instead of a weak build score)
    const head=thisGood?thisBuild:goodOthers[0]||(generalHigh?null:thisBuild||others[0])||null;
    return {item,tier,suggestion:tier==='salvage'?'salvage':'keep',current:head?head.score:general.score,potential:head?head.potential:general.potential,basis:head?(head===thisBuild?'this build':head.label):'any class',thisBuild,others,general,strongStats,aspect,equipped,reasons};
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
