// Codex of Power per character.
// The game's Codex is shared across an account's characters, so an aspect unlocked on one character is
// unlocked for all. What a character still needs comes from its own build, never from another character's list.

const codexKey=name=>String(name||'').trim().toLowerCase();

/** The character that owns Codex records saved before records carried a characterId (the original seed character). */
export function legacyCodexOwner(characters=[]){
  return (characters.find(c=>c.id==='character-nastro')||characters[0])?.id||null;
}

/** Seasonal and Eternal characters each have their own Codex: every character of the same realm shares one. */
export const codexRealm=character=>character?.realm==='eternal'?'eternal':'seasonal';

/** The realm a Codex record belongs to: its own, else its character's, else (older records) the original character's. */
export function recordRealm(a,characters=[]){
  if(a?.realm)return a.realm==='eternal'?'eternal':'seasonal';
  const id=a?.characterId||legacyCodexOwner(characters);
  return codexRealm(characters.find(c=>c.id===id));
}

/** The records of one realm's Codex. */
export const codexInRealm=(codex=[],realm,characters=[])=>codex.filter(a=>a?.name&&recordRealm(a,characters)===realm);

/** Aspect names a build's equipment targets ask for, in slot order. */
export function buildAspects(build){
  const out=[];
  for(const target of Object.values(build?.slots||{})){
    const name=target?.aspect;
    if(name&&!out.some(n=>codexKey(n)===codexKey(name)))out.push(name);
  }
  return out;
}

/**
 * The Codex list for one character: aspects its build uses plus records saved for it.
 * Unlocked status and best roll are shared across every record of the same aspect.
 */
export function codexFor({codex=[],character,build=null,characters=[]}={}){
  if(!character)return [];
  const legacy=legacyCodexOwner(characters);
  const owner=a=>a.characterId||legacy;
  const byName=new Map();
  codex=codexInRealm(codex,codexRealm(character),characters);
  for(const a of codex){
    const k=codexKey(a.name),seen=byName.get(k)||{unlocked:false,actualRoll:null,best:null};
    if(a.unlocked){
      seen.unlocked=true;if(a.actualRoll!=null&&(seen.actualRoll==null||a.actualRoll>seen.actualRoll))seen.actualRoll=a.actualRoll;
      if(a.bestValue!=null&&(!seen.best||a.bestValue>seen.best.bestValue))seen.best=a;
    }
    byName.set(k,seen);
  }
  const names=[...buildAspects(build)];
  for(const a of codex)if(a?.name&&owner(a)===character.id&&!names.some(n=>codexKey(n)===codexKey(a.name)))names.push(a.name);
  return names.map(name=>{
    const s=byName.get(codexKey(name)),b=s?.unlocked?s.best:null;
    return {name,unlocked:Boolean(s?.unlocked),actualRoll:s?.unlocked?s.actualRoll:null,bestValue:b?b.bestValue:null,bestUnit:b?.bestUnit||null,bestMax:b?.bestMax??null,bestFrom:b?.bestFrom||null};
  });
}

/** Tick or untick an aspect for a character; every record of that aspect follows, so other characters agree. */
export function setCodexUnlocked(codex=[],{name,characterId,unlocked,realm=null,characters=[]}){
  const k=codexKey(name),list=codex.filter(a=>codexKey(a?.name)===k&&(!realm||recordRealm(a,characters)===realm));
  for(const a of list)a.unlocked=unlocked;
  if(!list.length)codex.push({name,unlocked,actualRoll:null,characterId,...(realm?{realm}:{})});
  return codex;
}

// ---------------------------------------------------------------- best roll per aspect (0.55.0)
// The game's Codex keeps the best roll of every Legendary aspect you have salvaged, and the Occultist imprints that
// roll onto another item. Stat ranges rise with item quality (Legendary, Ancestral, Ancestral Horadric), so the
// number that matters is the value itself, not the % of one item's range. Only salvaging teaches the Codex: an
// item that is saved or worn teaches nothing. The game marks an item that would teach with crossed swords.

const cxNum=v=>v==null||v===''||Number.isNaN(Number(v))?null:Number(v);

/** The rolled number of an item's aspect ({value,min,max,unit,pct}), or null when it has no number (fixed text). */
export function aspectRoll(power){
  const value=cxNum(power?.value);
  if(value==null)return null;
  const min=cxNum(power?.min),max=cxNum(power?.max);
  const pct=min!=null&&max!=null&&max>min?Math.max(0,Math.min(100,Math.round((value-min)/(max-min)*100))):null;
  return {value,min,max,unit:power?.unit||null,pct};
}

const shown=(v,unit)=>String(Math.round(v*100)/100)+(unit&&unit!=='flat'?unit.replace('[x]',''):'');

/**
 * What salvaging this item would do to the Codex. icon is what the game shows on the tooltip:
 * 'yes' (crossed swords), 'no' (none), anything else unknown. The game wins when it says yes or no.
 * kind: new | better | known | unrecorded | capped | none. teaches: salvaging it records its roll.
 */
export function aspectLedgerStatus({codex=[],name,power,icon=null}={}){
  if(!name||!power?.description)return {kind:'none',teaches:false,name:name||null,text:''};
  const roll=aspectRoll(power),key=codexKey(name);
  const recs=codex.filter(a=>a?.name&&codexKey(a.name)===key);
  const unlocked=recs.some(a=>a.unlocked);
  const best=recs.filter(a=>a.unlocked&&a.bestValue!=null).sort((a,b)=>b.bestValue-a.bestValue)[0]||null;
  const out=(kind,teaches,text,extra={})=>({kind,teaches,name,text,roll,best:best?.bestValue??null,...extra});
  if(icon==='no')return out('known',false,'Your Codex already has '+name+' at this roll or better (the game shows no crossed swords). Nothing to learn here.');
  if(!unlocked)return out('new',true,'New aspect: salvaging this adds '+name+' to your Codex'+(roll?' at '+shown(roll.value,roll.unit):'')+'.');
  if(!roll)return out('known',false,name+' is already in your Codex.');
  if(!best)return icon==='yes'
    ?out('better',true,'Salvaging this improves '+name+' in your Codex to '+shown(roll.value,roll.unit)+' (the game shows crossed swords).')
    :out('unrecorded',false,name+' is unlocked, but your best roll is not recorded yet. The crossed swords in game show if this one beats it.');
  if(roll.value>best.bestValue)return out('better',true,'Better roll: '+shown(roll.value,roll.unit)+' beats your Codex best of '+shown(best.bestValue,best.bestUnit)+'. Salvaging it updates '+name+'.');
  if(icon==='yes')return out('better',true,'The game shows crossed swords, so this beats the Codex roll recorded here ('+shown(best.bestValue,best.bestUnit)+'). Salvaging it updates '+name+'.');
  const capped=roll.max!=null&&roll.max<best.bestValue;
  return out(capped?'capped':'known',false,capped
    ?'Can’t beat your Codex: this quality tops out at '+shown(roll.max,roll.unit)+', and your Codex has '+name+' at '+shown(best.bestValue,best.bestUnit)+'.'
    :name+' is already in your Codex at '+shown(best.bestValue,best.bestUnit)+', this roll is '+shown(roll.value,roll.unit)+'. Nothing to learn here.');
}

/**
 * Salvaged: record this aspect's roll in the Codex when it teaches (new, or better than the best on record).
 * Every record of the aspect in that realm's Codex follows, as with unlocks. Returns {codex,learned,status}.
 */
export function recordAspectSalvage(codex=[],{name,item,icon=null,characterId=null,at=null,realm=null,characters=[]}={}){
  const status=aspectLedgerStatus({codex:realm?codexInRealm(codex,realm,characters):codex,name,power:item?.power,icon});
  if(!status.teaches)return {codex,learned:false,status};
  const roll=status.roll,key=codexKey(name);
  const fields={unlocked:true,...(roll?{actualRoll:roll.pct,bestValue:roll.value,bestUnit:roll.unit,bestMin:roll.min,bestMax:roll.max,bestFrom:{item:item?.name||null,quality:[item?.ancestral?'Ancestral':'',item?.horadric?'Horadric':'',item?.rarity||''].filter(Boolean).join(' '),at}}:{})};
  const list=codex.filter(a=>a?.name&&codexKey(a.name)===key&&(!realm||recordRealm(a,characters)===realm));
  if(list.length)for(const a of list)Object.assign(a,fields);
  else codex.push({name,characterId,...(realm?{realm}:{}),...fields});
  return {codex,learned:true,status};
}
