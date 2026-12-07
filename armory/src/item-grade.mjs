// Build-fit grading for a scanned item: 0-100 against the active variant's target for that slot,
// a comparison with the equipped item, and an improvement plan per crafting station.
// Pure functions (browser + Node). This is a build-fit checklist score, not a damage calculation.
import {textSimilarity} from './item-ocr.mjs';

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
export function affixKey(name){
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
const ASSUMED_NEW_ROLL=0.75; // quality assumed for an affix added by crafting (average roll)
const parseNumber=v=>{if(v==null||v==='')return null;const m=String(v).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);return m?Number(m[0]):null};

/** Quality (0-1) of an affix roll: own [min-max] range when known, else vs the guide's value. */
export function affixQuality(affix,targetAffix){
  if(affix?.assumed==='best')return {q:1,basis:'best roll reachable by crafting'};
  if(affix?.assumed)return {q:ASSUMED_NEW_ROLL,basis:'estimate: average roll after crafting'};
  const v=parseNumber(affix?.value);
  if(v==null)return {q:0.8,basis:'value not read'};
  const min=parseNumber(affix.min),max=parseNumber(affix.max);
  if(min!=null&&max!=null&&max===min&&v===min)return {q:1,basis:'fixed value (always rolls '+v+')'};
  if(min!=null&&max!=null&&max>min){const r=Math.max(0,Math.min(1,(v-min)/(max-min)));return {q:0.6+0.4*r,basis:Math.round(r*100)+'% of its roll range',roll:r}}
  const ideal=parseNumber(targetAffix?.idealValue);
  if(ideal){const r=Math.max(0,Math.min(1,v/ideal));return {q:Math.max(0.3,r),basis:Math.round(r*100)+'% of the guide value ('+targetAffix.idealValue+')'}}
  return {q:0.8,basis:'no range or guide value to compare'};
}

// ---------------------------------------------------------------- target helpers
const primaryTargets=t=>(t?.affixes||[]).filter(a=>a.primary!==false&&a.alternative!==true);
const alternativeTargets=t=>(t?.affixes||[]).filter(a=>a.primary===false||a.alternative===true);
const temperTargets=t=>t?.tempers?.length?t.tempers.map(x=>({name:x.name,recipe:x.recipe||null})):t?.temper?String(t.temper).split('/').map(s=>({name:s.trim(),recipe:null})).filter(x=>x.name):[];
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
  return names.some(n=>sameItemName(n,targetName)||baseName(n)===baseName(targetName));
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
    const w=Number(t.weight)||1;total+=w;
    const found=itemAffixes.find((a,i)=>!used.has(i)&&affixNameMatch(a.name,t.name)&&(used.add(i),true));
    if(found){const q=affixQuality(found,t);earned+=w*q.q;rows.push({target:t,item:found,status:'present',quality:q})}
    else rows.push({target:t,item:null,status:'missing'});
  }
  // An alternative the guide lists can stand in for a missing primary at half credit
  for(const t of alternativeTargets(target)){
    const i=itemAffixes.findIndex((a,ix)=>!used.has(ix)&&affixNameMatch(a.name,t.name));
    if(i>=0){used.add(i);const missing=rows.find(r=>r.status==='missing'&&!r.substitute);if(missing){earned+=0.5*(Number(missing.target.weight)||1)*affixQuality(itemAffixes[i],t).q;missing.substitute=itemAffixes[i]}rows.push({target:t,item:itemAffixes[i],status:'alternative',quality:affixQuality(itemAffixes[i],t)})}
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
  const tip=parseNumber(target.itemPower),ip=parseNumber(item.itemPower);
  if(tip&&ip)comps.push({key:'power',label:'Item power',max:5,points:5*Math.min(1,ip/tip),detail:ip+' of '+tip});
  const max=comps.reduce((s,c)=>s+c.max,0),pts=comps.reduce((s,c)=>s+c.points,0);
  return {score:max?Math.round(100*pts/max):null,components:comps.map(c=>({...c,points:Math.round(c.points*10)/10})),affixRows:rows,aspect,identity,extras};
}

// ---------------------------------------------------------------- improvement plan

/**
 * The upgrade path for an item, in the order the player does it in game, and the best score that path can
 * reach. Order: (1) Occultist enchant, (2) Occultist imprint, (3) Blacksmith tempers, (4) recorded Horadric
 * Cube recipes, (5) Blacksmith masterwork (after tempering, so it boosts the tempered affixes too),
 * (6) Jeweler sockets (gems can be swapped any time, so they go last).
 * `potential` counts only what these steps can actually do, each at its best roll: an enchanted or tempered
 * affix at the top of its range, the imprinted aspect at full value. What crafting can't change (Greater
 * Affixes, the other affixes' rolls, a different unique) stays as it is and is listed in `notReachable`.
 * ctx: {codex:[{name,unlocked,actualRoll}], craftingRules:[{station,name,description}]}
 * @returns {steps:[{step,station,action,detail,scored}], potential, notReachable:[{what,why}]}
 */
export function improvementPlan(item,target,grade,ctx={}){
  const steps=[],notReachable=[];
  if(!target||!grade||grade.score==null)return {steps,potential:null,notReachable};
  const sim=structuredClone(item);sim.affixes=[...(sim.affixes||[])];
  const add=(station,action,detail,scored)=>steps.push({step:steps.length+1,station,action,detail,scored});
  const wrongUnique=grade.identity&&!grade.identity.matched;
  if(wrongUnique){
    add('Drops','Find '+target.name,'The guide uses '+target.name+' in this slot. Crafting can’t turn '+(item.name||'this item')+' into it, so upgrading this item isn’t worth materials for this build. It may suit another build or character (see below).',false);
    return {steps,potential:grade.score,notReachable};
  }
  const mythic=/mythic/i.test(item.rarity||'');
  // 1. Occultist: enchant one affix (an item keeps one enchanted affix; only that one can be changed again)
  const missing=grade.affixRows.filter(r=>r.status==='missing'&&!r.substitute).sort((a,b)=>(Number(b.target.weight)||1)-(Number(a.target.weight)||1));
  const enchanted=(item.affixes||[]).find(a=>a.enchanted);
  if(!mythic&&missing.length){
    const replace=enchanted||grade.extras.filter(a=>a.kind!=='temper')[0]||null;
    if(replace){
      const want=missing[0].target;
      const idx=sim.affixes.findIndex(a=>a.name===replace.name&&a.value===replace.value);
      if(idx>=0)sim.affixes[idx]={name:want.name,value:null,kind:'base',enchanted:true,assumed:'best'};
      add('Occultist','Enchant '+replace.name+' → '+want.name,(enchanted?'This item’s enchanted affix is '+enchanted.name+'; only it can be changed. ':'Replace the affix the guide doesn’t use. ')+'Do this first: if it rolls badly you can re-enchant before spending temper and masterwork materials. The best score assumes you re-enchant until it rolls near the top of its range.',true);
      for(const r of missing.slice(1))notReachable.push({what:r.target.name,why:'Only one affix per item can be enchanted, and it goes to '+want.name+'.'});
    }else{
      for(const r of missing)notReachable.push({what:r.target.name,why:'Every affix on this item is already one the guide uses, so enchanting would trade one target affix for another.'});
    }
  }else if(!mythic&&enchanted){
    // No affix to swap: re-enchanting the enchanted affix can still raise its roll
    const row=grade.affixRows.find(r=>r.item===enchanted&&r.status==='present');
    if(row&&row.quality?.roll!=null&&row.quality.roll<0.95){
      const idx=sim.affixes.indexOf(sim.affixes.find(a=>a.name===enchanted.name&&a.value===enchanted.value));
      if(idx>=0)sim.affixes[idx]={...sim.affixes[idx],assumed:'best'};
      add('Occultist','Re-enchant '+enchanted.name+' for a higher roll','It is at '+Math.round(row.quality.roll*100)+'% of its range. Re-enchanting it as '+enchanted.name+' rerolls the value; the best score assumes a top roll.',true);
    }
  }else if(mythic&&missing.length){
    for(const r of missing)notReachable.push({what:r.target.name,why:'Mythic Uniques can’t be enchanted.'});
  }
  // 2. Occultist: imprint the guide's aspect on a legendary
  if(grade.aspect&&!grade.aspect.matched&&!/unique|mythic/i.test(item.rarity||'')){
    const entry=(ctx.codex||[]).find(c=>sameItemName(c.name,target.aspect));
    const ready=entry?.unlocked;
    sim.power={name:target.aspect,description:target.aspectText||'',assumed:ready?'best':true};
    add('Occultist','Imprint '+target.aspect,entry?(ready?'Unlocked in your Codex of Power'+(entry.actualRoll!=null?' (your best roll: '+entry.actualRoll+'%)':'')+'. The imprint uses your Codex value, so the best score counts it in full.':'Recorded in your Codex but not marked unlocked. Unlock it first.'):'Not recorded in your Codex of Power yet. Find it on a drop to unlock it first.',true);
  }
  // 3. Blacksmith: tempers the guide uses
  const tempers=temperTargets(target),haveTemper=(item.affixes||[]).filter(a=>a.kind==='temper');
  for(const t of tempers.filter(t=>!haveTemper.some(a=>affixNameMatch(a.name,t.name)))){
    sim.affixes.push({name:t.name,value:null,kind:'temper',assumed:'best'});
    add('Blacksmith','Temper '+t.name,(t.recipe?'Recipe: '+t.recipe+'. ':'')+(haveTemper.length>=2?'This item already shows two tempers; check it still has temper charges. ':'')+'Temper before masterworking. Rolls are random within the recipe; rerolling to the top uses temper charges and isn’t guaranteed.',true);
  }
  // 4. Horadric Cube: only recipes the user has recorded (the game data has none)
  const cube=(ctx.craftingRules||[]).filter(r=>/cube/i.test(r.station||''));
  if(cube.length)add('Horadric Cube',cube.map(r=>r.name||r.description).join('; '),'From your recorded crafting rules; confirm in the current client. Use it after tempering and before masterworking.',false);
  // 5. Blacksmith: masterwork capstone (after tempers, so they are boosted too)
  const mw=(target.masterworkPriority||[]).filter(n=>(sim.affixes||[]).some(a=>affixNameMatch(a.name,n)));
  if(mw.length||target.masterworkPriority?.length){
    const rule=(ctx.craftingRules||[]).find(r=>/blacksmith/i.test(r.station||'')&&/capstone|quality/i.test(r.description||''));
    add('Blacksmith','Masterwork'+(mw.length?' and aim the capstone at '+mw.join(' / '):''),'Do this after the steps above so every affix, including tempers, gets the boost. '+(mw.length?'':'The guide’s masterwork affix ('+target.masterworkPriority.join(', ')+') isn’t on this item. ')+(rule?rule.description+' ':'')+'It raises values beyond the roll ranges, so it isn’t in the score.',false);
  }
  // 6. Jeweler: sockets, gems and runes from the guide
  const want=(target.sockets||[]).map(s=>s.name).filter(Boolean),have=(item.sockets||[]);
  if(want.length){
    const empty=have.filter(s=>s.empty).length;
    add('Jeweler','Sockets: '+want.join(' + '),(have.length?have.length+' socket'+(have.length>1?'s':'')+' read on this item'+(empty?' ('+empty+' empty)':'')+'. ':'No sockets read on this item. ')+(have.length<want.length?'Add sockets if this item type allows it, then socket':'Socket')+' what the guide uses. Last, because gems can be swapped at any time.',false);
  }
  // Greater Affixes only come on drops
  const gas=gaTargets(target).filter(n=>!(item.affixes||[]).some(a=>a.greaterAffix&&affixNameMatch(a.name,n)));
  for(const n of gas)notReachable.push({what:'Greater '+n,why:'Greater Affixes only roll on drops.'});
  // Best reachable score: regrade with only the changes above, each at its best roll
  const regrade=gradeItem(sim,target);
  const potential=regrade?.score==null?null:Math.max(grade.score,regrade.score);
  return {steps,potential,notReachable};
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
  const eq=character.equipment||{},worn=slot=>items.find(i=>i.id===eq[slot])||null;
  let slots=/^ring\d?$/.test(s)?['ring1','ring2']:/^charms?\d*$/.test(s)?UPGRADE_CHARMS:s?[s]:[];
  if(slots===UPGRADE_CHARMS){const open=slots.filter(x=>!worn(x));slots=slots.filter(x=>!open.includes(x)||x===open[0])}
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
