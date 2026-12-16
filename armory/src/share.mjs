// Backup and sharing (browser + Node, pure apart from the compression streams both provide):
// export one character with its builds and items to a file, import such a file (replace or add a copy),
// and share a build as a link. A link for a build imported from Maxroll carries only the planner address
// (the app re-imports it live); other builds travel compressed inside the link, trimmed to what the app
// uses. Personal records never go into a build link.

import {equipmentConflicts} from './core.mjs';

export const CHARACTER_FORMAT='sanctuary-armory/character';
export const BUILD_FORMAT='sanctuary-armory/build';
export const GEAR_STASH_FORMAT='sanctuary-armory/gear-and-stash';
export const SHARE_WEB_URL='https://nicksmith.app/armory/';
// Above this many characters a link gets unwieldy in messages; the app offers a file instead.
export const MAX_LINK_CHARS=24000;

const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
const shareLc=s=>String(s||'').trim().toLowerCase();

/** One character, the builds it owns or uses, the items it owns or wears, and its Codex entries. */
export function exportCharacter(state,characterId,{appVersion=null,now=new Date()}={}){
  const character=(state?.characters||[]).find(c=>c.id===characterId);
  if(!character)throw new Error('Character not found.');
  const worn=new Set(Object.values(character.equipment||{}));
  const builds=(state.builds||[]).filter(b=>b.characterId===characterId||b.id===character.activeBuildId);
  const items=(state.items||[]).filter(i=>worn.has(i.id)||i.ownerCharacterId===characterId);
  const codex=(state.codex||[]).filter(a=>!a.characterId||a.characterId===characterId);
  return clone({format:CHARACTER_FORMAT,formatVersion:1,appVersion,exportedAt:now.toISOString(),character,builds,items,codex});
}

// Keys dropped from every nested level of a compact report: photos and bulky scan/audit data.
const COMPACT_DROP=new Set(['images','rawText','ocr','cropData','history','versions','craftLog']);
const stripDeep=(v,drop)=>Array.isArray(v)?v.map(x=>stripDeep(x,drop)):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([k])=>!drop.has(k)).map(([k,x])=>[k,stripDeep(x,drop)])):v;
const asTime=t=>{const n=Date.parse(t);return Number.isFinite(n)?n:null};

/** Cached grade/triage are stamped when a scan is saved. Say when one is older than the item's last change, and never
 * let a salvage verdict stand on gear that is worn. */
function derivedNotes(item,worn=false){
  const out={},gradeAt=asTime(item.grade?.at),triageAt=asTime(item.triage?.at),changed=Math.max(asTime(item.manualEditedAt)||0,asTime(item.updatedAt)||0);
  if(gradeAt!=null&&changed>gradeAt)out.gradeStale=true;
  if(triageAt!=null&&changed>triageAt)out.triageStale=true;
  if(item.triage?.tier==='salvage'&&(worn||item.location!=='stash'))out.triageIgnored='A salvage verdict from an earlier scan; this item is not in the stash.';
  return out;
}
const gearExportNoPhotos=(item,{compact=false,worn=false}={})=>{
  if(!item||typeof item!=='object')return item;
  const {images,...rest}=item;
  let out={...rest,imageCount:Array.isArray(images)?images.length:0,...derivedNotes(item,worn)};
  if(compact)out=stripDeep(out,COMPACT_DROP);
  else if(Array.isArray(item.versions))out.versions=item.versions.map(v=>{if(!v||typeof v!=='object')return v;const {images:_i,...r}=v;return r});
  return out;
};

/** A readable JSON report (photos left out) of every character with its equipped gear, plus every item
 * in the stash. Meant for reading or pasting elsewhere, not for importing back (use the backup for that).
 * Each physical item appears once: a worn item is never also listed in the stash, and records that disagree
 * (saved as stash but worn, worn by two characters, a slot pointing at a missing item) are listed under `warnings`
 * rather than silently fixed. options.season limits characters and stash to one season (shared Eternal items stay);
 * options.compact also drops audit data (history, craft log, raw text) at every nesting level. */
export function exportGearAndStash(state,{appVersion=null,now=new Date(),season=null,compact=false}={}){
  const items=state?.items||[],byId=new Map(items.map(i=>[i.id,i]));
  const {worn,conflicts}=equipmentConflicts(state);
  const wornIds=new Set(worn.map(w=>w.itemId));
  for(const c of conflicts)if(c.type==='multiple-owners')wornIds.add(c.itemId);
  const inSeason=r=>season==null||r?.season==null||String(r.season)===String(season);
  const characters=(state?.characters||[]).filter(inSeason).map(c=>{
    const equipped={};
    for(const [slot,id] of Object.entries(c.equipment||{})){const it=byId.get(id);if(it)equipped[slot]=gearExportNoPhotos(it,{compact,worn:true})}
    const {equipment:_e,...info}=c;
    const build=(state.builds||[]).find(b=>b.id===c.activeBuildId);
    return {...info,activeBuildName:build?.name||null,equipped};
  });
  const stash=items.filter(i=>i.location==='stash'&&!wornIds.has(i.id)&&inSeason(i)).map(i=>gearExportNoPhotos(i,{compact}));
  const warnings=conflicts.map(c=>({...c,itemName:byId.get(c.itemId)?.name||null}));
  const counts={characters:characters.length,equipped:characters.reduce((n,c)=>n+Object.keys(c.equipped).length,0),stash:stash.length,warnings:warnings.length};
  return clone({format:GEAR_STASH_FORMAT,formatVersion:1,appVersion,exportedAt:now.toISOString(),scope:{season:season==null?'all':String(season),compact:Boolean(compact)},counts,warnings,characters,stash});
}

/** What kind of file this is: 'backup' (whole armory), 'character', 'build' or null. */
export function detectFile(data){
  if(!data||typeof data!=='object')return null;
  if(data.format===CHARACTER_FORMAT)return 'character';
  if(data.format===BUILD_FORMAT)return 'build';
  if(Array.isArray(data.characters)&&Array.isArray(data.items)&&Array.isArray(data.builds))return 'backup';
  if(data.character&&Array.isArray(data.gear))return 'backup';   // legacy Blood Wave tracker backup
  return null;
}

function newId(prefix,taken){
  let id;do id=prefix+'-'+Math.random().toString(36).slice(2,10);while(taken.has(id));
  taken.add(id);return id;
}

/**
 * Bring a character file into the armory.
 * mode 'replace': the character, builds and items with the same ids are overwritten (others are added).
 * mode 'copy': everything gets new ids, so it sits beside the existing character (name gets "(copy)" when taken).
 * @returns {state, characterId, added:{builds,items}, replaced:boolean}
 */
export function importCharacter(state,bundle,{mode='replace'}={}){
  if(detectFile(bundle)!=='character')throw new Error('This file is not a Sanctuary Armory character export.');
  const c=bundle.character;
  if(!c?.id||!c.name)throw new Error('The character in this file has no name or id.');
  if((bundle.items||[]).some(i=>!i.slot||!Array.isArray(i.affixes)))throw new Error('The file has item records without a slot or affixes.');
  const next=clone(state);
  next.characters||=[];next.builds||=[];next.items||=[];next.codex||=[];
  const character=clone(c),builds=clone(bundle.builds||[]),items=clone(bundle.items||[]);
  const exists=next.characters.some(x=>x.id===c.id);
  if(mode==='copy'){
    const taken=new Set([...next.characters,...next.builds,...next.items].map(x=>x.id));
    const ids=new Map();
    if(exists||taken.has(character.id))ids.set(character.id,newId('character',taken));
    for(const b of builds)if(taken.has(b.id))ids.set(b.id,newId('build',taken));else taken.add(b.id);
    for(const i of items)if(taken.has(i.id))ids.set(i.id,newId('item',taken));else taken.add(i.id);
    const map=id=>ids.get(id)||id;
    character.id=map(character.id);character.activeBuildId=map(character.activeBuildId);
    character.equipment=Object.fromEntries(Object.entries(character.equipment||{}).map(([s,id])=>[s,map(id)]));
    if(next.characters.some(x=>shareLc(x.name)===shareLc(character.name)))character.name+=' (copy)';
    for(const b of builds){b.id=map(b.id);if(b.characterId)b.characterId=map(b.characterId)}
    for(const i of items){i.id=map(i.id);if(i.ownerCharacterId)i.ownerCharacterId=map(i.ownerCharacterId)}
    next.characters.push(character);next.builds.push(...builds);next.items.push(...items);
  }else{
    const put=(list,rec)=>{const at=list.findIndex(x=>x.id===rec.id);if(at>=0)list[at]=rec;else list.push(rec)};
    put(next.characters,character);
    for(const b of builds)put(next.builds,b);
    for(const i of items)put(next.items,i);
  }
  // Codex: add aspects that aren't recorded yet, and keep the better record of ones that are
  for(const a of bundle.codex||[]){
    const have=next.codex.find(x=>shareLc(x.name)===shareLc(a.name)&&(x.characterId||null)===(a.characterId||null));
    if(!have)next.codex.push(clone(a));
    else{have.unlocked=have.unlocked||a.unlocked;if(a.bestValue!=null&&(have.bestValue==null||a.bestValue>have.bestValue))Object.assign(have,{actualRoll:a.actualRoll,bestValue:a.bestValue,bestUnit:a.bestUnit,bestMin:a.bestMin,bestMax:a.bestMax,bestFrom:a.bestFrom});else if(a.actualRoll!=null&&(have.actualRoll==null||a.actualRoll>have.actualRoll)&&have.bestValue==null)have.actualRoll=a.actualRoll}
  }
  next.history||=[];
  next.history.push({id:'import-'+Date.now().toString(36),at:new Date().toISOString(),type:'character_imported',characterId:character.id,note:'Imported '+character.name+' from a file ('+(mode==='copy'?'added as a copy':exists?'replaced the saved character':'new character')+')'});
  return {state:next,characterId:character.id,added:{builds:builds.length,items:items.length},replaced:mode!=='copy'&&exists};
}

// ---------------------------------------------------------------- build links

const MAXROLL_PLANNER=/^https:\/\/maxroll\.gg\/d4\/planner\/[a-z0-9]+(?:#\d+)?$/i;
/** The Maxroll planner address a build was imported from, if any. */
export function plannerUrl(build){
  const urls=[build?.sourceUrl,build?.url,...(build?.sources||[]).map(s=>s?.url)].filter(Boolean);
  return urls.find(u=>MAXROLL_PLANNER.test(String(u).trim()))||null;
}

// Fields a shared build keeps. Raw planner data and Paragon node coordinates are dropped: they are large
// and only needed to draw the planner, which the recipient can open from the source link.
const KEEP_BUILD=['name','classId','season','patch','stage','sourceUrl','sources','sourceStatus','slots','skills','talisman','priorityQueue','trackedStats','notes','rotation','classMechanics','seasonalMechanics','mercenaries','warplans','primeEvilPowers','acquisition','equipmentNotes','elixirs'];
const KEEP_VARIANT=['id','name','order','classId','slots','skills','talisman','priorityQueue','trackedStats','notes','acquisition','equipmentNotes','mercenaries','warplans','primeEvilPowers','elixirs','coverage'];
const sharePick=(o,keys)=>Object.fromEntries(keys.filter(k=>o?.[k]!=null).map(k=>[k,clone(o[k])]));
function slimParagon(p){
  if(!p)return null;
  return {points:p.points??null,boards:(p.boards||[]).map(b=>({name:b.name,order:b.order,rotation:b.rotation,glyph:b.glyph,glyphLevel:b.glyphLevel}))};
}
function slimSkills(s){
  if(!s)return null;
  return {...sharePick(s,['notes','bar']),entries:(s.entries||[]).map(e=>({name:e.name,rank:e.rank}))};
}
/** A build trimmed for sharing: guide data only, no characters, items or history. */
export function shareableBuild(build){
  if(!build)throw new Error('No build to share.');
  const out={format:BUILD_FORMAT,formatVersion:1,...sharePick(build,KEEP_BUILD),paragon:slimParagon(build.paragon),skills:slimSkills(build.skills)};
  out.variants=(build.variants||[]).map(v=>({...sharePick(v,KEEP_VARIANT),paragon:slimParagon(v.paragon),skills:slimSkills(v.skills)}));
  out.activeVariantName=(build.variants||[]).find(v=>v.id===build.activeVariantId)?.name||null;
  for(const v of [out,...out.variants]){for(const k of ['paragon','skills'])if(v[k]==null)delete v[k]}
  return out;
}

const b64url={
  encode(bytes){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')},
  decode(text){const s=atob(String(text).replace(/-/g,'+').replace(/_/g,'/'));const out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out}
};
async function pipe(bytes,stream){
  const out=new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
const hasCompression=()=>typeof CompressionStream==='function'&&typeof DecompressionStream==='function';

/**
 * Encode a share payload for a link fragment.
 *   'u.' + planner address (+ '|' + variant name): re-imported from Maxroll on open
 *   'z.' + deflated JSON (base64url) of shareableBuild(), or 'j.' + plain base64url JSON without compression
 */
export async function encodeBuildLink(build,{base=SHARE_WEB_URL}={}){
  const url=plannerUrl(build);
  const variant=(build.variants||[]).find(v=>v.id===build.activeVariantId)?.name||'';
  let payload;
  if(url)payload='u.'+b64url.encode(new TextEncoder().encode(url+(variant?'|'+variant:'')));
  else{
    const json=new TextEncoder().encode(JSON.stringify(shareableBuild(build)));
    payload=hasCompression()?'z.'+b64url.encode(await pipe(json,new CompressionStream('deflate-raw'))):'j.'+b64url.encode(json);
  }
  const link=base.replace(/#.*$/,'')+'#share='+payload;
  return {link,kind:url?'planner':'data',length:link.length,tooLong:link.length>MAX_LINK_CHARS};
}

/** Read a link (or just its fragment). Returns {kind:'planner',url,variant} or {kind:'build',build}, or null. */
export async function decodeBuildLink(text){
  const m=String(text||'').match(/(?:^|[#&])share=([ujz])\.([A-Za-z0-9_-]+)/);
  if(!m)return null;
  const [,kind,data]=m;
  if(kind==='u'){
    const [url,variant]=new TextDecoder().decode(b64url.decode(data)).split('|');
    if(!MAXROLL_PLANNER.test(url))throw new Error('This link points somewhere other than a Maxroll planner.');
    return {kind:'planner',url,variant:variant||null};
  }
  let bytes=b64url.decode(data);
  if(kind==='z'){
    if(!hasCompression())throw new Error('This browser can’t open compressed build links. Update it or use a file.');
    bytes=await pipe(bytes,new DecompressionStream('deflate-raw'));
  }
  const build=JSON.parse(new TextDecoder().decode(bytes));
  if(build?.format!==BUILD_FORMAT||!build.name)throw new Error('The link doesn’t contain a Sanctuary Armory build.');
  return {kind:'build',build};
}

/** A shared build (link or file) as an import draft for commitBuildImport. */
export function buildToDraft(shared){
  const d=clone(shared);
  delete d.format;delete d.formatVersion;
  d.provider='Shared build';
  const active=(d.variants||[]).find(v=>v.name===d.activeVariantName)||d.variants?.[0];
  d.activeVariantId=active?.id||null;
  delete d.activeVariantName;
  return d;
}
