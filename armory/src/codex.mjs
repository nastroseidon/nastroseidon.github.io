// Codex of Power per character.
// The game's Codex is shared across an account's characters, so an aspect unlocked on one character is
// unlocked for all. What a character still needs comes from its own build, never from another character's list.

const codexKey=name=>String(name||'').trim().toLowerCase();

/** The character that owns Codex records saved before records carried a characterId (the original seed character). */
export function legacyCodexOwner(characters=[]){
  return (characters.find(c=>c.id==='character-nastro')||characters[0])?.id||null;
}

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
  for(const a of codex){
    if(!a?.name)continue;
    const k=codexKey(a.name),seen=byName.get(k)||{unlocked:false,actualRoll:null};
    if(a.unlocked){seen.unlocked=true;if(a.actualRoll!=null&&(seen.actualRoll==null||a.actualRoll>seen.actualRoll))seen.actualRoll=a.actualRoll}
    byName.set(k,seen);
  }
  const names=[...buildAspects(build)];
  for(const a of codex)if(a?.name&&owner(a)===character.id&&!names.some(n=>codexKey(n)===codexKey(a.name)))names.push(a.name);
  return names.map(name=>{const s=byName.get(codexKey(name));return {name,unlocked:Boolean(s?.unlocked),actualRoll:s?.unlocked?s.actualRoll:null}});
}

/** Tick or untick an aspect for a character; every record of that aspect follows, so other characters agree. */
export function setCodexUnlocked(codex=[],{name,characterId,unlocked}){
  const k=codexKey(name),list=codex.filter(a=>codexKey(a?.name)===k);
  for(const a of list)a.unlocked=unlocked;
  if(!list.length)codex.push({name,unlocked,actualRoll:null,characterId});
  return codex;
}
