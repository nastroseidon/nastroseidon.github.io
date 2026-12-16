// Build-fit grading for a scanned item: 0-100 against the active variant's target for that slot,
// a comparison with the equipped item, and an improvement plan per crafting station.
// Pure functions (browser + Node). This is a build-fit checklist score, not a damage calculation.
import {textSimilarity} from './item-ocr.mjs';
import {SEASON_RULES} from './season-rules.mjs';
import {similarity} from './catalog-match.mjs';

// ---------------------------------------------------------------- affix name matching
const SYNONYMS=[
  [/^resistance to all elements$/,'all resistance'],[/^all resist(ance)?s?$/,'all resistance'],
  [/^maximum evade charges?$/,'evade charges'],[/^evade charges?$/,'evade charges'],
  [/^maximum life %?$/,'maximum life'],[/^life$/,'maximum life'],
  [/^crit(ical)? strike chance$/,'critical strike chance'],
  [/^crit(ical)? strike damage( multiplier)?$/,'critical strike damage multiplier'],
  [/^vulnerable damage( multiplier)?$/,'vulnerable damage multiplier'],
  [/^(essence|resource) regeneration( \/ second| per second)?$/,'resource regeneration'],
  [/^resource regeneration \/ second$/,'resource regeneration'],
];
// 0.52.4: affixKey is a pure function of the name and is called many thousands of times per screen (every Talisman and
// charm comparison matches every affix against every other); on Nick's armory a single tap spent 8 s in it. Cached by name.
const KEY_CACHE=new Map();
import {sealCapacity,talIsTalismanSlot} from './talisman.mjs';
export function affixKey(name){
  const raw=typeof name==='string'?name:String(name||'');
  let hit=KEY_CACHE.get(raw);
  if(hit!==undefined)return hit;
  hit=computeAffixKey(raw);
  if(KEY_CACHE.size>5000)KEY_CACHE.clear();
  KEY_CACHE.set(raw,hit);
  return hit;
}
function computeAffixKey(name){
  let k=String(name||'').toLowerCase().replace(/\+?\[\s*[\d.,]+[\d.,\s%–-]*\]?%?/g,' ').replace(/\[[x+×]\]/g,' ').replace(/[#%+:]/g,' ').replace(/^to\s+/,'').replace(/\s+/g,' ').trim();
  for(const [re,to] of SYNONYMS)if(re.test(k)){k=to;break}
  return k;
}
export function affixNameMatch(a,b){
  const x=affixKey(a),y=affixKey(b);
  if(!x||!y)return false;
  if(x===y)return true;
  const short=x.length<y.length?x:y,long=x.length<y.length?y:x;
  return short.split(' ').length>=2&&long.includes(short);
}
/** 0.80.0 (handoff SA-04): additive vs multiplicative. The name key folds "[x]" and "Multiplier" away, so the two kinds of
 * "Critical Strike Damage" matched each other. Operation comes from what the line itself says: a "[x]" / "Multiplier" tag
 * or the unit ('%[x]' multiplies; a plain '%' on a scanned item adds). null = the line doesn't say (guide labels often don't). */
export function affixOperation(a){
  const name=String(a?.name||'');
  if(/\[\s*[x×]\s*\]|multiplier/i.test(name))return 'x';
  if(/\[\s*\+\s*\]/.test(name))return '+';
  const u=String(a?.unit||'');
  if(/\[\s*[x×]\s*\]/i.test(u))return 'x';
  if(/\[\s*\+\s*\]/.test(u)||u==='%')return '+';
  return null;
}
/** Same stat AND no known operation clash. Use for crafting legality and grading; the plain name match stays for OCR fuzziness. */
export function affixSameStat(a,b){
  if(!affixNameMatch(a?.name,b?.name))return false;
  const x=affixOperation(a),y=affixOperation(b);
  return !(x&&y&&x!==y);
}
/**
 * How much one guide affix counts (0.77.8, Nick 2026-12-14: "the guide ranks affixes top to bottom, the app must follow
 * that"). A ranked affix (the guide's 1., 2., 3. ...) is weighted by its place: #1-2 best, #3-4 good, the rest useful,
 * and a small bonus inside each band so #1 always outweighs #2, #2 outweighs #3 and so on. The arrow (Greater Affix /
 * masterwork) no longer lifts a low rank. Unranked targets keep their colour-band weight.
 */
export function affixWeight(t){
  const r=Number(t?.priorityRank);
  if(t&&t.primary!==false&&t.alternative!==true&&Number.isFinite(r)&&r>=1&&r<99)return (r<=2?3:r<=4?2:1)+(10-Math.min(r,10))/40;
  return Number(t?.weight)||1;
}
const ASSUMED_NEW_ROLL=0.75; // quality assumed for an affix added by crafting (average roll)
const parseNumber=v=>{if(v==null||v==='')return null;const m=String(v).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);return m?Number(m[0]):null};

/** The value an affix first showed in the item's crafting record while it was inside its own range (null when unknown). */
export function originalAffixValue(item,affix){
  const key=affixKey(affix?.name);if(!key)return null;
  for(const e of [...(item?.craftLog||[])].reverse()){
    const b=(e.before?.affixes||[]).find(x=>affixKey(x.name)===key);
    const v=parseNumber(b?.value),lo=parseNumber(b?.min),hi=parseNumber(b?.max);
    if(v!=null&&lo!=null&&hi!=null&&v>=lo&&v<=hi)return v;
  }
  return null;
}
/** Quality (0-1) of an affix roll: own [min-max] range when known, else vs the guide's value. */
export function affixQuality(affix,targetAffix){
  if(affix?.assumed==='best')return {q:1,basis:'best roll reachable by crafting'};
  if(affix?.assumed)return {q:ASSUMED_NEW_ROLL,basis:'estimate: average roll after crafting'};
  const v=parseNumber(affix?.value);
  if(v==null)return {q:0.8,basis:'value not read'};
  const min=parseNumber(affix.min),max=parseNumber(affix.max);
  if(min!=null&&max!=null&&max===min&&v===min)return {q:1,basis:'fixed value (always rolls '+v+')'};
  if(min!=null&&max!=null&&max>min){
    if(affix.rangeVerified===false)return {q:0.8,basis:'its roll range isn’t verified, so the roll can’t be rated',roll:null,unknown:true};
    // 0.80.0 (handoff SA-05): a value outside the item's own base range was changed after it rolled (masterwork, Greater
    // Affix, enchant). Rate the original roll when the crafting record has it; otherwise say it's unknown, not "perfect".
    if(v<min||v>max){
      const o=parseNumber(affix.originalValue);
      if(o!=null&&o>=min&&o<=max){const r=(o-min)/(max-min);return {q:0.6+0.4*r,basis:Math.round(r*100)+'% of its roll range when it was rolled ('+o+')',roll:r,original:o}}
      return {q:0.8,basis:'now '+v+', outside its base range ['+min+' - '+max+'] after crafting: original roll unknown',roll:null,unknown:true,outOfRange:true};
    }
    const r=(v-min)/(max-min);return {q:0.6+0.4*r,basis:Math.round(r*100)+'% of its roll range',roll:r};
  }
  const ideal=parseNumber(targetAffix?.idealValue);
  if(ideal){const r=Math.max(0,Math.min(1,v/ideal));return {q:Math.max(0.3,r),basis:Math.round(r*100)+'% of the guide value ('+targetAffix.idealValue+')'}}
  return {q:0.8,basis:'no range or guide value to compare'};
}

// ---------------------------------------------------------------- target helpers
const primaryTargets=t=>(t?.affixes||[]).filter(a=>a.primary!==false&&a.alternative!==true);
const alternativeTargets=t=>(t?.affixes||[]).filter(a=>a.primary===false||a.alternative===true);
const temperTargets=t=>t?.tempers?.length?t.tempers.map(x=>({name:x.name,recipe:x.recipe||null,value:x.idealValue??null})):t?.temper?String(t.temper).split('/').map(s=>({name:s.trim(),recipe:null})).filter(x=>x.name):[];
const gaTargets=t=>t?.greaterAffixPriority?.length?t.greaterAffixPriority:t?.greaterAffixTargets||[];
const uniqueTarget=t=>Boolean(t&&(t.identityRequired===true||/^(unique|mythic)$/i.test(t.rarity||'')));
const sameItemName=(a,b)=>nameKey(a)===nameKey(b);
// Item names as guides and scans write them: "Insight (2H scythe)", "Insight 2H Scythe", "INSIGHT Unique
// Two-Handed Scythe", "Bone Breaker’s Sparr". Compare the name itself, without case, curly quotes, a
// parenthetical, or a trailing rarity / item type.
const NAME_TAIL=new Set('ancestral sacred common magic rare legendary unique mythic set 1h 2h one two handed one-handed two-handed helm chest armor gloves pants boots amulet ring sword axe mace scythe polearm staff quarterstaff wand dagger bow crossbow focus totem shield glaive flail charm seal horadric weapon'.split(' '));
function nameKey(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘`]/g,"'").replace(/\([^)]*\)/g,' ').replace(/[^a-z0-9' -]+/g,' ').replace(/\s+/g,' ').trim()}
function baseName(s){const w=nameKey(s).split(' ');while(w.length>1&&NAME_TAIL.has(w.at(-1)))w.pop();while(w.length>1&&NAME_TAIL.has(w.at(-1).replace(/-.*/,'')))w.pop();return w.join(' ')}
/** Is this item the named unique? Uses the game-data match when the scan has one. */
export function isNamedItem(item,targetName){
  if(!item||!targetName)return false;
  const names=[item.name,item.catalogMatch?.name].filter(Boolean);
  if(names.some(n=>sameItemName(n,targetName)||baseName(n)===baseName(targetName)))return true;
  // A title the scan misread and the game data didn't match ("STEAITH", "Harlequin Crest Unique Helm"): a close
  // name still counts, so a reading slip doesn't cost the 30 "Correct unique" points
  return !item.catalogMatch&&Boolean(item.name)&&similarity(baseName(item.name),baseName(targetName))>=0.85;
}

/** Does the item's power match the target aspect / unique power? */
export function aspectMatch(item,target){
  if(!target)return {matched:false,similarity:0};
  if(target.aspect&&sameItemName(item?.power?.name,target.aspect))return {matched:true,similarity:1,by:'name'};
  const desc=item?.power?.description||'';
  const ref=target.aspectText||target.uniquePower||'';
  const sim=desc&&ref?textSimilarity(desc,ref):0;
  return {matched:sim>=0.55,similarity:sim,by:sim?'text':null};
}

// ---------------------------------------------------------------- scoring
/**
 * @param item   {name, rarity, itemPower, affixes:[{name,value,min,max,kind,greaterAffix}], power:{name,description,value,min,max}}
 * @param target build target for the slot (Maxroll import or manual)
 * @returns {score, components[], affixRows[], aspect, identity}
 */
export function gradeItem(item,target){
  if(!item)return null;
  if(!target)return {score:null,components:[],affixRows:[],note:'The active build has no target for this slot.'};
  const comps=[];
  const isUniqueTarget=uniqueTarget(target);
  let identity=null;
  if(isUniqueTarget){
    identity={matched:isNamedItem(item,target.name),wanted:target.name};
    comps.push({key:'identity',label:'Correct unique',max:30,points:identity.matched?30:0,detail:identity.matched?'This is the guide’s '+target.name+'.':'The guide uses '+target.name+' here. '+(item.name||'This item')+' is a different item and can’t be crafted into it.'});
  }
  let aspect=null;
  if(!isUniqueTarget&&target.aspect){
    aspect=aspectMatch(item,target);
    const pv=item.power,range=pv&&parseNumber(pv.min)!=null&&parseNumber(pv.max)!=null&&parseNumber(pv.max)>parseNumber(pv.min);
    const roll=range?Math.max(0,Math.min(1,(parseNumber(pv.value)-parseNumber(pv.min))/(parseNumber(pv.max)-parseNumber(pv.min)))):null;
    const q=aspect.matched?(pv?.assumed==='best'?1:pv?.assumed?0.85:roll!=null?0.7+0.3*roll:1):0;
    comps.push({key:'aspect',label:'Aspect',max:25,points:25*q,detail:aspect.matched?target.aspect+(roll!=null?' · '+Math.round(roll*100)+'% of its range':''):'Needs '+target.aspect+(item.power?.description?' (this item has a different power)':' (no power text read)')});
  }
  // Affixes (base + implicit), weighted by the target's colour bands
  const itemAffixes=(item.affixes||[]).filter(a=>a.kind!=='temper');
  const used=new Set(),rows=[];
  let earned=0,total=0;
  for(const t of primaryTargets(target)){
    const w=affixWeight(t);total+=w;
    const found=itemAffixes.find((a,i)=>!used.has(i)&&affixSameStat(a,t)&&(used.add(i),true));
    if(found){const q=affixQuality(found.originalValue!=null?found:{...found,originalValue:originalAffixValue(item,found)},t);earned+=w*q.q;rows.push({target:t,item:found,status:'present',quality:q})}
    else rows.push({target:t,item:null,status:'missing'});
  }
  // An alternative the guide lists can stand in for a missing primary at half credit
  for(const t of alternativeTargets(target)){
    const i=itemAffixes.findIndex((a,ix)=>!used.has(ix)&&affixSameStat(a,t));
    if(i>=0){used.add(i);const missing=rows.find(r=>r.status==='missing'&&!r.substitute);if(missing){earned+=0.5*affixWeight(missing.target)*affixQuality(itemAffixes[i],t).q;missing.substitute=itemAffixes[i]}rows.push({target:t,item:itemAffixes[i],status:'alternative',quality:affixQuality(itemAffixes[i],t)})}
  }
  const extras=itemAffixes.filter((a,i)=>!used.has(i));
  for(const a of extras)rows.push({target:null,item:a,status:'not in guide'});
  if(total)comps.push({key:'affixes',label:'Target affixes & rolls',max:40,points:40*earned/total,detail:rows.filter(r=>r.status==='present').length+' of '+primaryTargets(target).length+' target affixes'});
  // Greater Affixes the guide wants
  const gas=gaTargets(target);
  if(gas.length){
    const hit=gas.filter(n=>(item.affixes||[]).some(a=>a.greaterAffix&&affixNameMatch(a.name,n))).length;
    comps.push({key:'greater',label:'Greater Affixes',max:10,points:10*hit/gas.length,detail:hit+' of '+gas.length+' wanted ('+gas.join(', ')+')'});
  }
  // Tempers
  const tempers=temperTargets(target);
  if(tempers.length){
    const have=(item.affixes||[]).filter(a=>a.kind==='temper');
    const hit=tempers.filter(t=>have.some(a=>affixNameMatch(a.name,t.name))).length;
    comps.push({key:'tempers',label:'Tempers',max:10,points:10*hit/tempers.length,detail:hit+' of '+tempers.length+' ('+tempers.map(t=>t.name).join(', ')+')'});
  }
  // A Seal's Charm slots (3 to 6) decide how many Charms it can hold; rarity doesn't fix that, a Legendary can roll 6
  if(/^seal$/i.test(item.slot||'')){
    const cap=sealCapacity(item);
    // 0.77.5 (Nick): a 6-slot Seal is worth clearly more than a 5-slot one: each missing slot costs 30% of this component
    if(cap)comps.push({key:'slots',label:'Charm slots',max:30,points:30*Math.max(0,1-0.3*(6-cap.charms)),detail:cap.charms+' of 6 Charm slots'});
  }
  const tip=parseNumber(target.itemPower),ip=parseNumber(item.itemPower);
  if(tip&&ip)comps.push({key:'power',label:'Item power',max:5,points:5*Math.min(1,ip/tip),detail:ip+' of '+tip});
  const max=comps.reduce((s,c)=>s+c.max,0),pts=comps.reduce((s,c)=>s+c.points,0);
  let raw=max?100*pts/max:null;
  // Set-count jewelry (0.67.0, src/set-count.mjs): "+N Set count to <set>" is worth what it adds to the best Charm
  // combination, as score points on top of the item's own fit. It is a line the game gives, not a craft: the same now and as potential.
  const perk=raw!=null&&typeof target.setCountPerk==='function'?target.setCountPerk(item):null;
  if(perk?.points>0){raw=Math.min(100,raw+perk.points);comps.push({key:'setcount',label:'Set count +'+perk.bonus+' ('+perk.setName+')',max:0,points:perk.points,detail:perk.detail,perk:true})}
  return {score:raw!=null?Math.round(raw):null,raw,components:comps.map(c=>({...c,points:Math.round(c.points*10)/10})),affixRows:rows,aspect,identity,extras,setCount:perk||null};
}

// ---------------------------------------------------------------- improvement plan

const PLAIN=s=>String(s).replace(/\*\*/g,'');
const fmtNum=(v,unit)=>{const n=parseNumber(v);if(n==null)return String(v??'');const s=n.toLocaleString('en-US',{maximumFractionDigits:1});return /^%/.test(unit||'')||/%/.test(String(v))?s+'%':s};
const listText=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1);
/** The season's crafting facts: ctx.season when given (null = none), else the newest season that has started. */
function seasonOf(ctx){
  if(ctx.season!==undefined)return ctx.season;
  const today=new Date(),list=[...(SEASON_RULES.seasons||[])].sort((a,b)=>a.season-b.season);
  return list.filter(s=>!s.starts||new Date(s.starts+'T00:00:00')<=today).at(-1)||list.at(-1)||null;
}
const cubeRecipe=(season,key)=>(season?.crafting?.cube||[]).find(r=>r.key===key)||null;
// Target value for an affix the guide wants: the guide's own value, else the top of the item's range
const wantedValue=(t,a)=>parseNumber(t?.idealValue)!=null?t.idealValue:a?.max!=null?a.max:null;

// ---------------------------------------------------------------- Affix Value Reroll odds (0.49.0)
// The recipe rerolls every base affix value except the enchanted, tempered and Greater ones. The fit score is
// linear in each affix's place in its range, so each rerolled affix adds weight × (new roll − old roll); the
// weights come from grading the item with that affix at the bottom and at the top of its range. New rolls are
// assumed to land evenly across the range (the game doesn't publish the odds). Sampled with a fixed seed, so
// the same item always gets the same numbers.
export const REROLL_WORTH={chance:0.5,gain:1};   // offer the reroll when it beats the item at least half the time, +1 fit on average
const REROLL_SAMPLES=2000;
const pctText=p=>Math.round(p*100)+'%';
function seededRandom(seed=20261210){let s=seed>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
/**
 * Odds that one Affix Value Reroll improves this item's fit for the target.
 * @returns {affixes:[{name,value,min,max,unit,wanted,goal,roll}], chanceBetter, chanceWorse, averageGain, goodRoll} or null
 *   goodRoll: the gain one roll in ten reaches or beats. protect: name of an affix the plan enchants first.
 */
// 0.52.4: the odds are worked out from the item and its target alone (the random numbers are seeded), and the upgrade
// plan asked for them again on every screen draw, thousands of simulated rolls per item. Cached while the item and target are the same objects.
const ODDS_CACHE=new WeakMap();
export function rerollOdds(item,target,grade,opts={}){
  if(!item||!target||typeof item!=='object'||typeof target!=='object')return rerollOddsCalc(item,target,grade,opts);
  let byTarget=ODDS_CACHE.get(item);if(!byTarget)ODDS_CACHE.set(item,byTarget=new WeakMap());
  const key=String(opts?.protect??'');
  let byProtect=byTarget.get(target);if(!byProtect)byTarget.set(target,byProtect=new Map());
  if(byProtect.has(key))return byProtect.get(key);
  const out=rerollOddsCalc(item,target,grade,opts);
  byProtect.set(key,out);return out;
}
function rerollOddsCalc(item,target,grade=gradeItem(item,target),{protect=null}={}){
  if(!item||!target||grade?.raw==null)return null;
  const base=grade.raw,list=[];
  (item.affixes||[]).forEach((a,i)=>{
    if(!a||a.kind==='temper'||a.kind==='implicit'||a.enchanted||a.greaterAffix||(protect&&a.name===protect))return;
    const min=parseNumber(a.min),max=parseNumber(a.max),v=parseNumber(a.value);
    if(min==null||max==null||v==null||!(max>min))return;
    const at=val=>{const sim={...item,affixes:item.affixes.map((x,k)=>k===i?{...x,value:val}:x)};return gradeItem(sim,target)?.raw??base};
    const low=at(min),high=at(max),row=grade.affixRows.find(r=>r.item===a&&r.target);
    list.push({name:a.name,value:a.value,min:a.min,max:a.max,unit:a.unit,roll:Math.max(0,Math.min(1,(v-min)/(max-min))),weight:high-low,wanted:Boolean(row&&high>low),goal:row?wantedValue(row.target,a):null});
  });
  if(!list.length)return null;
  const rnd=seededRandom(),gains=[];
  let better=0,worse=0,sum=0;
  for(let n=0;n<REROLL_SAMPLES;n++){
    let g=0;for(const a of list)if(a.weight)g+=a.weight*(rnd()-a.roll);
    gains.push(g);sum+=g;if(g>0.05)better++;else if(g<-0.05)worse++;
  }
  gains.sort((a,b)=>a-b);
  const r1=x=>Math.round(x*10)/10;
  return {affixes:list.map(({weight,...a})=>a),chanceBetter:better/REROLL_SAMPLES,chanceWorse:worse/REROLL_SAMPLES,averageGain:r1(sum/REROLL_SAMPLES),goodRoll:r1(gains[Math.floor(REROLL_SAMPLES*0.9)]),current:r1(base)};
}

/** Charms and Seals: items in a Talisman slot (seal, charm1-6, charms). */
export function isTalismanItem(item){return Boolean(item)&&talIsTalismanSlot(item.slot)}
/**
 * The plan for a Charm or Seal (0.68.0, Nick 2026-12-12): none. They can't be enchanted, tempered or upgraded in place,
 * so there is no potential beyond the score now, and the Cube's 3 to 1 Transmutation and Horadric-item fodder are not
 * steps to tick off one by one (0.66.0 listed them; Nick doesn't want to record the 3 used or the 5 Set Charms).
 * The score ("general / build") and the general value stay; Charm/Seal advice lives on the Talisman tab.
 */
function talismanPlan(item,grade){
  return {steps:[],potential:grade.score,notReachable:[],verdict:null,reroll:null};
}

/**
 * The upgrade path for an item as an ordered crafting plan: only what this item still needs, in the order the
 * work has to happen so a later step never undoes an earlier one.
 *   1. Occultist, Enchant Item: swap the affix the guide doesn't use (or re-enchant a low enchanted roll).
 *   2. Horadric Cube, Affix Value Reroll (when the season has it): rerolls the other base affixes' values and
 *      keeps the enchanted affix, so it comes after the enchant and before tempering.
 *   3. Recorded Horadric Cube recipes (the player's own crafting rules).
 *   4. Occultist, Imprint Aspect.
 *   5. Blacksmith, Tempering, then 6. Masterworking (after tempers so they are boosted too).
 *   7. Jeweler: sockets, gems and runes last (they can be swapped any time).
 * Each step: {step, station, action, bullets:[short lines, **bold** marks], detail (bullets as plain text), scored}.
 * `potential` counts only the scored steps, each at its best roll: an enchanted or tempered affix at the top of
 * its range, the imprinted aspect at full value. Random rerolls, masterwork and sockets aren't counted.
 * `verdict`: {kind: keep | rework | replace | done, title, text}: whether this item is worth finishing.
 * ctx: {codex:[{name,unlocked,actualRoll}], craftingRules:[{station,name,description}], season (season rules)}
 */
export function improvementPlan(item,target,grade,ctx={}){
  const steps=[],notReachable=[];
  if(!target||!grade||grade.score==null)return {steps,potential:null,notReachable,verdict:null};
  const season=seasonOf(ctx);
  const sim=structuredClone(item);sim.affixes=[...(sim.affixes||[])];
  const add=(station,action,bullets,scored,meta={})=>{bullets=bullets.filter(Boolean);steps.push({step:steps.length+1,station,action,bullets,detail:bullets.map(PLAIN).join(' '),scored,...meta})};
  const wrongUnique=grade.identity&&!grade.identity.matched;
  if(wrongUnique){
    add('Drops','Find '+target.name,['The guide uses **'+target.name+'** here. Crafting can’t turn '+(item.name||'this item')+' into it.'],false,{kind:'drops'});
    return {steps,potential:grade.score,notReachable,verdict:{kind:'replace',title:'Replace this item',text:'It isn’t the guide’s '+target.name+', so don’t spend materials on it for this build.'}};
  }
  // Charms and Seals (0.66.0): nothing can be enchanted, tempered, imprinted or upgraded in place. They change only
  // by the Horadric Cube: three of the same kind become one different one, and a junk Charm can be spent on a Horadric item.
  if(isTalismanItem(item))return talismanPlan(item,grade);
  const rarity=item.rarity||'';
  const mythic=/mythic/i.test(rarity),unique=/unique|mythic/i.test(rarity);
  // Guide gear is endgame gear: a lower item power can't roll the guide's top values yet (0.46.0)
  const ip=parseNumber(item.itemPower),tip=parseNumber(target.itemPower);
  const lowPower=ip&&tip&&ip<tip-10?'The guide’s value is for item power '+tip+'; at '+ip+' the top roll is lower.':null;
  // 1. Occultist: enchant one affix (an item keeps one enchanted affix; only that one can be changed again)
  const missing=grade.affixRows.filter(r=>r.status==='missing'&&!r.substitute).sort((a,b)=>affixWeight(b.target)-affixWeight(a.target));
  const enchanted=(item.affixes||[]).find(a=>a.enchanted);
  const enchantedRow=enchanted?grade.affixRows.find(r=>r.item===enchanted&&(r.status==='present'||r.status==='alternative')):null;
  let enchantedNow=enchanted||null,enchantAdds=null;
  const reEnchantRoll=()=>{
    // No affix worth swapping: re-enchanting the enchanted affix can still raise its roll
    const row=grade.affixRows.find(r=>r.item===enchanted&&r.status==='present');
    // Still short of its goal (0.60.0): a roll the player recorded as a stopgap (goal 1000, rolled 750, out of
    // materials) keeps its potential at the goal until it is reached. Judged by the range when there is one,
    // else by the value against the goal, so an entry typed without a range doesn't lose its potential either.
    const goalNum=parseNumber(wantedValue(row?.target,enchanted)),valNum=parseNumber(enchanted.value);
    const short=row&&(row.quality?.roll!=null?row.quality.roll<0.95:goalNum!=null&&valNum!=null&&valNum<goalNum*0.95);
    if(short){
      const idx=sim.affixes.indexOf(sim.affixes.find(a=>a.name===enchanted.name&&a.value===enchanted.value));
      if(idx>=0)sim.affixes[idx]={...sim.affixes[idx],assumed:'best'};
      const goal=wantedValue(row.target,enchanted);
      add('Occultist','Enchant Item',['Select **'+enchanted.name+'** (your enchanted affix).','Reroll it until it’s near **'+(goal!=null?fmtNum(goal,enchanted.unit):'the top of its range')+'** (now '+fmtNum(enchanted.value,enchanted.unit)+').'],true,{kind:'enchant',from:enchanted.name,to:enchanted.name,goal:goal??null});
    }
  };
  if(!mythic&&missing.length){
    // The enchanted affix is the only one that can change. When it's already a target affix, swap it only for a
    // more important one; otherwise keep it and the missing ones are out of reach.
    const enchantedWeight=enchantedRow?affixWeight(enchantedRow.target):0;
    const swapEnchanted=enchanted&&(!enchantedRow||affixWeight(missing[0].target)>enchantedWeight);
    const replace=enchanted?(swapEnchanted?enchanted:null):grade.extras.filter(a=>a.kind!=='temper'&&a.kind!=='implicit').sort((a,b)=>(a.greaterAffix?1:0)-(b.greaterAffix?1:0))[0]||null;
    if(replace){
      const want=missing[0].target;enchantAdds=want.name;const goal=want.idealValue!=null?'+'+fmtNum(want.idealValue)+' '+want.name:want.name+' (a high roll)';
      const idx=sim.affixes.findIndex(a=>a.name===replace.name&&a.value===replace.value);
      if(idx>=0){sim.affixes[idx]={name:want.name,value:null,kind:'base',enchanted:true,assumed:'best'};enchantedNow=sim.affixes[idx]}
      add('Occultist','Enchant Item',['Select **'+replace.name+'**.'+(enchanted?' It’s already the enchanted affix, the only one you can change.':''),'Reroll until you get **'+goal+'**.',enchantedRow?'You lose '+enchanted.name+', which the guide uses less.':null,lowPower],true,{kind:'enchant',from:replace.name,to:want.name,goal:want.idealValue??null});
      for(const r of missing.slice(1))notReachable.push({what:r.target.name,why:'Only one affix per item can be enchanted, and it goes to '+want.name+'.'});
    }else if(enchanted){
      for(const r of missing)notReachable.push({what:r.target.name,why:enchanted.name+' is this item’s enchanted affix, the only one that can change, and the guide needs it too.'});
      reEnchantRoll();
    }else{
      for(const r of missing)notReachable.push({what:r.target.name,why:'Every affix on this item is already one the guide uses, so enchanting would trade one target affix for another.'});
    }
  }else if(!mythic&&enchanted){
    reEnchantRoll();
  }else if(mythic&&missing.length){
    for(const r of missing)notReachable.push({what:r.target.name,why:'Mythic Uniques can’t be enchanted.'});
  }
  // 2. Horadric Cube: Affix Value Reroll (keeps the enchanted, tempered and Greater affixes). It costs an Attuned
  // Primordial Dust, which is scarce in Season 16 (Nick had 3 in the first week), and it rerolls EVERY other base
  // value at once, so good rolls can drop too. Offered only when one roll is likely to help (rerollOdds), as an
  // optional step; otherwise plan.reroll says why it was left out. (0.49.0)
  const avr=cubeRecipe(season,'affix-value-reroll');
  let avrOdds=null;
  if(avr&&!mythic&&!/common|magic/i.test(rarity)){
    const low=grade.affixRows.filter(r=>r.status==='present'&&r.item&&r.item!==enchanted&&!r.item.enchanted&&!r.item.greaterAffix&&r.item.kind!=='temper'&&r.quality?.roll!=null&&r.quality.roll<0.9);
    if(low.length){
      const swapped=steps.find(s=>s.kind==='enchant'&&s.from&&s.from!==s.to)?.from;
      const odds=rerollOdds(item,target,grade,{protect:swapped});
      if(odds){
        avrOdds={...odds,recipe:avr.name,cost:avr.cost,scarce:avr.scarce||null,worth:odds.chanceBetter>=REROLL_WORTH.chance&&odds.averageGain>=REROLL_WORTH.gain};
        if(avrOdds.worth){
          const parts=odds.affixes.map(a=>a.name+' '+fmtNum(a.value,a.unit)+(a.wanted?(a.goal!=null?' → '+fmtNum(a.goal,a.unit):''):' (not used by the guide)'));
          add('Horadric Cube',avr.name,[
            avr.scarce?'Only if you have a spare **'+avr.scarce+'**.':null,
            'Rerolls every base value: **'+listText(parts)+'**.',
            'About **'+pctText(odds.chanceBetter)+'** chance one roll beats this item (average +'+fmtNum(odds.averageGain)+' fit). Rolls you like can drop too.',
            (enchantedNow?'Keeps your enchanted '+enchantedNow.name+'. ':'Keeps the affix types. ')+'Cost: '+avr.cost+' per roll.'],false,{kind:'reroll',optional:Boolean(avr.scarce),affixes:odds.affixes.map(a=>a.name),odds:{chanceBetter:odds.chanceBetter,averageGain:odds.averageGain}});
        }
      }
    }
  }
  // 3. Horadric Cube: recipes the player has recorded
  const cube=(ctx.craftingRules||[]).filter(r=>/cube/i.test(r.station||''));
  if(cube.length)add('Horadric Cube',cube.map(r=>r.name||r.description).join('; '),['From your recorded crafting rules; confirm it in game.'],false,{kind:'cube'});
  // 4. Occultist: imprint the guide's aspect on a legendary
  if(grade.aspect&&!grade.aspect.matched&&!unique){
    const entry=(ctx.codex||[]).find(c=>sameItemName(c.name,target.aspect));
    const ready=entry?.unlocked;
    sim.power={name:target.aspect,description:target.aspectText||'',assumed:ready?'best':true};
    const ideal=target.aspectValue??((target.aspectText||'').match(/\[\s*[\d.]+\s*[-–]\s*([\d.]+)\s*\]\s*%/)||[])[1];
    add('Occultist','Imprint Aspect',['Select **'+target.aspect+'**.',!entry?'Not in your Codex of Power yet: find it on a drop first.':!ready?'Unlock it in your Codex of Power first.':entry.actualRoll!=null?'Your Codex has '+entry.actualRoll+'%'+(ideal?' (ideal '+ideal+'%)':'')+'.':ideal?'Ideal is '+ideal+'%.':null],true,{kind:'imprint',aspect:target.aspect,ideal:ideal??null});
  }
  // 4b. An imprinted aspect that still rolled low (0.60.0): imprinting again can raise it, so it keeps its potential
  if(grade.aspect?.matched&&!unique&&item.power&&(item.power.imprinted||item.power.manual)&&!steps.some(x=>x.kind==='imprint')){
    const pv=item.power,lo=parseNumber(pv.min),hi=parseNumber(pv.max),val=parseNumber(pv.value);
    const ideal=target.aspectValue??((target.aspectText||'').match(/\[\s*[\d.]+\s*[-–]\s*([\d.]+)\s*\]\s*%/)||[])[1];
    const idealNum=parseNumber(ideal);
    const lowRoll=val!=null&&(lo!=null&&hi!=null&&hi>lo?(val-lo)/(hi-lo)<0.95:idealNum!=null&&val<idealNum*0.95);
    if(lowRoll){
      sim.power={...pv,assumed:'best'};
      add('Occultist','Imprint Aspect',['Imprint **'+(pv.name||target.aspect)+'** again for a higher roll (now '+fmtNum(val,pv.unit)+(ideal?', ideal '+ideal+'%':hi!=null?', up to '+fmtNum(hi,pv.unit):'')+').'],true,{kind:'imprint',aspect:pv.name||target.aspect,ideal:ideal??null});
    }
  }
  // 5. Blacksmith: tempers. The guide's affix list is a priority order (0.78.0, Nick 2026-12-14): the temper is the 5th
  // line after the top four affixes, whichever ring target asks for it, so it comes only once every top affix is on
  // the item (a tempered affix counts). Rings also go for the other ring's temper (target.pairTempers).
  const haveTemper=(item.affixes||[]).filter(a=>a.kind==='temper');
  const ownTempers=temperTargets(target);
  const tempers=[...ownTempers,...temperTargets({tempers:target.pairTempers}).filter(t=>!ownTempers.some(o=>affixNameMatch(o.name,t.name)))];
  const wantTempers=tempers.filter(t=>!haveTemper.some(a=>affixNameMatch(a.name,t.name)));
  const topRows=grade.affixRows.filter(r=>r.target&&r.status!=='not in guide'&&r.target.primary!==false&&r.target.alternative!==true&&(!Number.isFinite(Number(r.target.priorityRank))||Number(r.target.priorityRank)<=4));
  const topMissing=topRows.filter(r=>r.status==='missing'&&!r.substitute&&!haveTemper.some(a=>affixNameMatch(a.name,r.target.name))&&!(enchantAdds&&affixNameMatch(enchantAdds,r.target.name))).map(r=>r.target.name);
  const held=[];
  if(wantTempers.length&&topMissing.length){
    for(const t of wantTempers){sim.affixes.push({name:t.name,value:null,kind:'temper',assumed:'best'});held.push({what:'Tempering: '+t.name,why:'Later, once the top affixes are on the item. Still missing: '+topMissing.join(', ')+'.'})}   // held back from the steps, but the ceiling still counts it
  }else for(const t of wantTempers){
    sim.affixes.push({name:t.name,value:null,kind:'temper',assumed:'best'});
    add('Blacksmith','Tempering',[t.recipe?'Use the **'+t.recipe+'** manual.':'Use a manual that rolls '+t.name+'.','Aim for **'+(t.value!=null?'+'+fmtNum(t.value)+' ':'')+t.name+'**.'+(haveTemper.length>=2?' Check it still has temper charges.':'')],true,{kind:'temper',to:t.name,goal:t.value??null});
  }
  // 6. Blacksmith: masterwork capstone (after tempers, so they are boosted too). Skipped once recorded as done.
  const mwRank=parseNumber(item.crafted?.masterwork?.rank??item.masterwork);
  const mw=(target.masterworkPriority||[]).filter(n=>(sim.affixes||[]).some(a=>affixNameMatch(a.name,n)));
  if(target.masterworkPriority?.length&&!(mwRank>=12))add('Blacksmith','Masterworking',[mw.length?'Aim the capstone at **'+mw.join(' / ')+'**.':'Upgrade it fully.',mwRank?'Rank '+mwRank+' of 12 now.':'After tempering, so the tempers get the boost too.'],false,{kind:'masterwork'});
  // 7. Jeweler: sockets, gems and runes from the guide
  const want=(target.sockets||[]).filter(s=>s.name),have=(item.sockets||[]);
  if(want.length&&!item.crafted?.sockets){
    const filled=have.filter(s=>!s.empty&&s.name);
    const todo=want.filter(w=>!filled.some(f=>sameItemName(f.name,w.name)));
    const runes=todo.filter(s=>/rune/i.test(s.kind||''));
    const noRunewords=runes.length&&(season?.unavailable||[]).find(u=>u.kind==='runeword');
    const addN=Math.max(0,want.length-have.length);
    if(addN||todo.length)add('Jeweler',addN?'Add Sockets':'Socket',[addN?'Add '+(addN===1?'a socket':addN+' sockets')+'.':null,
      noRunewords?'The guide’s **'+runes.map(s=>s.name).join(' + ')+'** runeword isn’t in Season '+season.season+': socket gems for now.':null,
      todo.length>(noRunewords?runes.length:0)?'Insert **'+listText(todo.filter(s=>!noRunewords||!runes.includes(s)).map(s=>s.name))+'**.':null],false,{kind:'socket'});
  }
  // Greater Affixes only come on drops
  const gas=gaTargets(target).filter(n=>!(item.affixes||[]).some(a=>a.greaterAffix&&affixNameMatch(a.name,n)));
  for(const n of gas)notReachable.push({what:'Greater '+n,why:'Greater Affixes only roll on drops.'});
  // Best reachable score: regrade with only the scored changes, each at its best roll
  const regrade=gradeItem(sim,target);
  const potential=regrade?.score==null?null:Math.max(grade.score,regrade.score);
  // Is it worth finishing? Close = every target affix it lacks can be crafted (the one enchant covers it).
  const affixGaps=notReachable.filter(n=>!/^Greater /.test(n.what)).length;
  const reroll=cubeRecipe(season,'chaotic-reroll');
  let verdict;
  if(!steps.length)verdict={kind:'done',title:'Finished',text:'Nothing left to craft on this item for this build.'};
  else if(affixGaps)verdict={kind:'rework',title:affixGaps+' target affix'+(affixGaps>1?'es':'')+' out of reach',text:(reroll&&!unique?'Only a '+reroll.name+' (random) or a better base can add '+(affixGaps>1?'them':'it')+'. ':'A better base is the way to get '+(affixGaps>1?'them':'it')+'. ')+'The steps below still help in the meantime.'};
  else verdict={kind:'keep',title:'Keep this item',text:'Every missing piece can be crafted'+(reroll&&!unique?', so don’t '+reroll.name+' it again':'')+'.'};
  return {steps,potential,notReachable,held,verdict,reroll:avrOdds};
}

/** Compare a candidate with the equipped item for the same slot. */
export function recommendation(candidate,equipped){
  if(candidate?.score==null)return {verdict:'unknown',text:'No target recorded for this slot, so the app can’t grade it. Add the slot to the build’s gear targets.'};
  if(!equipped)return {verdict:'replace',text:'Nothing is recorded in this slot. Equip this item.'};
  if(equipped.score==null)return {verdict:'replace',text:'The equipped item has no recorded details to grade. Compare the two in game.'};
  const d=candidate.score-equipped.score;
  if(d>=3)return {verdict:'replace',text:'Replace: this item scores '+d+' points higher for the build.'};
  if(d<=-3)return {verdict:'keep',text:'Keep the equipped item: it scores '+(-d)+' points higher.'};
  return {verdict:'similar',text:'About the same build fit ('+(d>0?'+':'')+d+'). Compare item power, defenses and crafting potential.'};
}

// ---------------------------------------------------------------- upgrade over the equipped item
// Is a scanned item an upgrade on what the character wears, for the character's active build? Both items are
// measured by their potential: the best score crafting can take them to for that build (improvementPlan), so
// a well-rolled base that still needs an enchant beats a finished item with a lower ceiling.
export const UPGRADE_MARGIN=3;   // same "about the same" band as recommendation()
export const UPGRADE_LABEL={upgrade:'Upgrade',afterCrafting:'Upgrade after crafting',sidegrade:'Sidegrade',worse:'Not an upgrade',unknown:'Can’t compare',worn:'Equipped',unusable:'Can’t use'};
const potentialOf=(item,target,grade,ctx)=>grade?.score==null?null:Math.max(grade.score,improvementPlan(item,target,grade,ctx).potential??grade.score);
/** The best score crafting can take this item to for the target (never below its score now). null when it can't be graded. */
export function itemPotential(item,target,grade=gradeItem(item,target),ctx={}){return potentialOf(item,target,grade,ctx)}

// ---------------------------------------------------------------- "now / potential" score (0.43.0)
// An item's build score is shown as what it scores now over the most it can reach for this build with crafting:
// "32 / 74" instead of "32 / 100". The 0-100 general value (src/stash-triage.mjs generalValue) stays as the
// baseline that compares any item with any other.
/**
 * @returns {now, cap, room, known, maxed}  now and cap rounded; cap is never below now. known=false when the
 *   potential can't be worked out (then cap is null and the label shows "?").
 */
export function scoreOutOf(score,potential){
  const n=Number(score);
  if(score==null||score===''||!Number.isFinite(n))return {now:null,cap:null,room:null,known:false,maxed:false};
  const now=Math.round(n),p=Number(potential);
  if(potential==null||potential===''||!Number.isFinite(p))return {now,cap:null,room:null,known:false,maxed:false};
  const cap=Math.max(now,Math.round(p));
  return {now,cap,room:cap-now,known:true,maxed:cap===now};
}
/** "32 / 74", "74 / 74", "32 / ?" (potential unknown) or "—" (no score). */
export function outOfLabel(score,potential){
  const o=scoreOutOf(score,potential);
  return o.now==null?'—':o.now+' / '+(o.known?o.cap:'?');
}
/** Plain-words explanation for tooltips and screen readers. general: the 0-100 general value, optional. */
export function outOfTitle(score,potential,general){
  const o=scoreOutOf(score,potential),g=Number(general),gen=general!=null&&general!==''&&Number.isFinite(g)?' · General value '+Math.round(g)+' / 100 (any build)':'';
  if(o.now==null)return 'Not graded for this build'+gen;
  const pot=!o.known?'potential not known':o.maxed?'potential '+o.cap+': nothing left to craft for this build':'potential '+o.cap+' with crafting for this build';
  return 'Now '+o.now+' · '+pot+gen;
}
const presentCount=g=>(g?.affixRows||[]).filter(r=>r.status==='present').length;
const gradeComp=(g,key)=>(g?.components||[]).find(c=>c.key===key)||null;
const UPGRADE_CHARMS=['charm1','charm2','charm3','charm4','charm5','charm6'];

/** Why one item beats or trails the other for the target: [{good, text}], biggest differences first. */
export function upgradeReasons(item,grade,equipped,egrade,target,{potential,epotential}={}){
  const out=[];
  const say=(good,text)=>out.push({good,text});
  if(grade.identity&&egrade.identity&&grade.identity.matched!==egrade.identity.matched)
    say(grade.identity.matched,grade.identity.matched?'It is the guide’s '+target.name+'; the equipped item isn’t':'The equipped item is the guide’s '+target.name+'; this one isn’t');
  if(grade.aspect&&egrade.aspect){
    if(grade.aspect.matched!==egrade.aspect.matched)say(grade.aspect.matched,grade.aspect.matched?'Has the guide’s aspect ('+target.aspect+'); the equipped item doesn’t':'Missing the guide’s aspect ('+target.aspect+'), which the equipped item has');
    else if(grade.aspect.matched){const a=gradeComp(grade,'aspect')?.points??0,b=gradeComp(egrade,'aspect')?.points??0;if(Math.abs(a-b)>=1)say(a>b,'Aspect rolls '+(a>b?'higher':'lower')+' than on the equipped item')}
  }
  const want=(target?.affixes||[]).filter(a=>a.primary!==false&&a.alternative!==true).length;
  const n=presentCount(grade),m=presentCount(egrade);
  if(want&&n!==m)say(n>m,n+' of '+want+' target affixes (equipped: '+m+')');
  else if(want){const a=gradeComp(grade,'affixes')?.points??0,b=gradeComp(egrade,'affixes')?.points??0;if(Math.abs(a-b)>=1.5)say(a>b,(a>b?'Better':'Lower')+' rolls on the target affixes than the equipped item')}
  const ga=c=>Number(String(c?.detail||'').match(/^(\d+)/)?.[1]||0);
  const gaA=gradeComp(grade,'greater'),gaB=gradeComp(egrade,'greater');
  if(gaA&&gaB&&ga(gaA)!==ga(gaB))say(ga(gaA)>ga(gaB),ga(gaA)+' wanted Greater Affix'+(ga(gaA)===1?'':'es')+' (equipped: '+ga(gaB)+')');
  const tA=gradeComp(grade,'tempers'),tB=gradeComp(egrade,'tempers');
  if(tA&&tB&&Math.abs(tA.points-tB.points)>=1)say(tA.points>tB.points,(tA.points>tB.points?'More':'Fewer')+' of the guide’s tempers already on it');
  const ip=parseNumber(item?.itemPower),eip=parseNumber(equipped?.itemPower);
  if(ip&&eip&&ip!==eip)say(ip>eip,'Item power '+ip+' vs '+eip);
  const room=(potential??grade.score)-grade.score,eroom=(epotential??egrade.score)-egrade.score;
  // Crafting room only matters when it flips the order: behind now but ahead after crafting, or the reverse
  const pot=potential??grade.score,epot=epotential??egrade.score;
  if(room>eroom+2&&grade.score<=egrade.score&&pot>epot)say(true,'More room to improve with crafting (+'+room+' vs +'+eroom+')');
  else if(eroom>room+2&&grade.score>=egrade.score&&pot<epot)say(false,'Less room to improve with crafting (+'+room+' vs +'+eroom+')');
  return out;
}

/**
 * Compare a candidate with the item worn in one slot, for that slot's target in the active build.
 * @returns {verdict:'upgrade'|'sidegrade'|'worse'|'unknown', headline, reasons:[{good,text}], delta (potential),
 *           nowDelta, candidate:{score,potential}, equipped:{name,score,potential}|null, empty}
 */
export function upgradeVerdict(item,equipped,target,ctx={},{slotLabel='this slot'}={}){
  const g=target?gradeItem(item,target):null;
  if(!target||g?.score==null)return {verdict:'unknown',headline:'Can’t tell if it’s an upgrade: the active build has no target for '+slotLabel+'.',reasons:[],delta:null,nowDelta:null,candidate:null,equipped:null};
  const potential=potentialOf(item,target,g,ctx),candidate={score:g.score,potential};
  if(!equipped)return {verdict:'upgrade',empty:true,headline:'Upgrade: nothing is equipped in '+slotLabel+'.',reasons:[{good:true,text:'Fills an empty slot (potential '+potential+' for this build)'}],delta:potential,nowDelta:g.score,candidate,equipped:null};
  const ge=gradeItem(equipped,target);
  if(ge?.score==null)return {verdict:'unknown',headline:'The equipped '+(equipped.name||'item')+' has no recorded details to grade. Compare the two in game.',reasons:[],delta:null,nowDelta:null,candidate,equipped:{name:equipped.name||null,score:null,potential:null}};
  const epotential=potentialOf(equipped,target,ge,ctx);
  const delta=potential-epotential,nowDelta=g.score-ge.score,name=equipped.name||'item';
  const verdict=delta>=UPGRADE_MARGIN?'upgrade':delta<=-UPGRADE_MARGIN?'worse':'sidegrade';
  const nums=' (potential '+potential+' vs '+epotential+')';
  let headline=verdict==='upgrade'?'Upgrade over your equipped '+name+nums+'.'
    :verdict==='worse'?'Not an upgrade: your equipped '+name+' has the higher potential'+nums+'.'
    :'Sidegrade: about the same potential as your equipped '+name+nums+'.';
  if(verdict==='upgrade'&&nowDelta<=-UPGRADE_MARGIN)headline+=' It needs crafting first: right now it scores '+g.score+' vs '+ge.score+'.';
  else if(verdict==='upgrade'&&nowDelta>=UPGRADE_MARGIN)headline+=' Better right away too ('+g.score+' vs '+ge.score+' now).';
  else if(verdict==='sidegrade'&&Math.abs(nowDelta)>=UPGRADE_MARGIN)headline+=' Right now it scores '+(nowDelta>0?'higher':'lower')+' ('+g.score+' vs '+ge.score+').';
  else if(verdict==='worse'&&nowDelta>=UPGRADE_MARGIN)headline+=' It scores higher right now ('+g.score+' vs '+ge.score+'), but crafting takes the equipped item further.';
  const reasons=upgradeReasons(item,g,equipped,ge,target,{potential,epotential}).sort((a,b)=>verdict==='worse'?a.good-b.good:b.good-a.good);
  return {verdict,headline,reasons,delta,nowDelta,afterCrafting:verdict==='upgrade'&&nowDelta<=-UPGRADE_MARGIN,candidate,equipped:{name:equipped.name||null,score:ge.score,potential:epotential}};
}

/**
 * Upgrade check for a scanned item against the selected character's equipped gear and active build.
 * Rings compare with the weaker ring, charms with the weakest charm (or an open charm slot).
 * build: the effective build (with .slots). items: every saved item (to look up what is worn).
 * @returns upgradeVerdict(...) plus {slot}, or {verdict:'worn'|'unusable'|'unknown', headline, reasons:[]}
 */
export function upgradeCheck({item,character,build,items=[],ctx={},slotNames={}}={}){
  if(!item||!character)return null;
  const who=character.name||'This character';
  if(item.id&&Object.values(character.equipment||{}).includes(item.id))return {verdict:'worn',headline:who+' already wears this item.',reasons:[]};
  if(item.classIds?.length&&character.classId&&!item.classIds.includes(character.classId))return {verdict:'unusable',headline:who+'’s class can’t use this item.',reasons:[]};
  if(!build?.slots)return {verdict:'unknown',headline:'Pick an active build for '+who+' to see if this is an upgrade.',reasons:[]};
  const s=String(item.slot||'');
  // Offhand under a two-handed weapon (src/weapon-hands.mjs limitOffhand): locked, not an upgrade
  if(s==='offhand'&&build.offhandLock)return {verdict:'unusable',headline:who+' wields a two-handed weapon, so an offhand can’t be equipped.',reasons:[build.offhandLock.reason]};
  const eq=character.equipment||{},worn=slot=>items.find(i=>i.id===eq[slot])||null;
  const charmSlots=build.talismanLimits?.slots?.length?build.talismanLimits.slots:UPGRADE_CHARMS;   // the Seal's open Charm slots
  let slots=/^ring\d?$/.test(s)?['ring1','ring2']:/^charms?\d*$/.test(s)?charmSlots:s?[s]:[];
  if(slots===charmSlots){const open=slots.filter(x=>!worn(x));slots=slots.filter(x=>!open.includes(x)||x===open[0])}
  let best=null;
  for(const slot of slots){
    const target=build.slots[slot]||(/^charm\d$/.test(slot)?build.slots.charms:null)||null;
    const cur=worn(slot),v={...upgradeVerdict(item,cur,target,ctx,{slotLabel:slotNames[slot]||slot}),slot};
    // Rings and charms: say which one it is compared with
    if(slots.length>1&&cur?.name&&v.equipped)v.headline=v.headline.replace(cur.name,cur.name+' ('+(slotNames[slot]||slot)+')');
    const rank=x=>x.verdict==='unknown'?-Infinity:x.delta;
    if(!best||rank(v)>rank(best))best=v;
  }
  return best||{verdict:'unknown',headline:'Can’t tell which slot this item goes in.',reasons:[]};
}
