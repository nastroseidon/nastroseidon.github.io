// Farming guide (browser + Node, pure): for every piece the character still needs, where it drops and the
// best way to get it, plus a route that groups the pieces by where to farm them (the source that covers
// the most pieces first). Facts come from the item catalog (game data loot tables, Torment tier notes,
// Mythic crafting) and the guide's target; nothing is invented. Boss summoning costs aren't in the game
// data the app reads, so they aren't listed.
import {catalogEntry,targetRarity,gaCount,tempersOf,equippedMatches} from './acquisition.mjs';

const farmLc=s=>String(s||'').trim().toLowerCase();

/** The first Torment tier whose notes say something drops more often (e.g. /Set Charms/). */
export function tormentTierFor(rules,pattern){
  for(const t of rules?.tiers||[]){
    const note=(t.notes||[]).find(n=>pattern.test(n));
    if(note)return {name:t.name,note,unlock:t.unlock||null};
  }
  return null;
}
const farmTierText=t=>t?t.name+' and up':null;

/**
 * Where one guide item comes from.
 * @returns {key,label,where,best,tier,extras:[{label,text}],unavailable?}
 *   key groups pieces that are farmed in the same place; best is the one-line "best way".
 */
export function farmSource(target,{catalog=null,classIndex=null,seasonBlock=null,codex=[],item=null}={}){
  const rules=catalog?.rules||{};
  const entry=catalogEntry(catalog,target,classIndex),rarity=targetRarity(target,entry);
  const typeName=entry?.typeName||target.itemType||null;
  const slot=String(target.slot||'');
  const isCharm=/charm/i.test(typeName||'')||/^charm/.test(slot);
  const isSeal=/seal/i.test(typeName||'')||slot==='seal';
  const blocked=seasonBlock?seasonBlock(entry||target):null;
  const extras=[];
  let src;
  if(blocked){
    src={key:'unavailable',label:'Not this season',where:blocked,best:'Plan a replacement: this item can’t be farmed this season.',unavailable:true};
  }else if(entry?.runeword){
    const tier=tormentTierFor(rules,/legendary runes/i);
    src={key:'runes',label:'Runes',where:'Runeword '+(entry.runeword||'')+(typeName?' on a '+typeName:''),best:'Collect the runes and combine them at the Jeweler.'+(tier?' Legendary Runes drop more often from '+farmTierText(tier)+'.':''),tier};
  }else if((rarity==='Unique'||rarity==='Mythic')&&entry?.lootSource&&entry.lootSource!=='world'){
    src={key:'boss:'+entry.lootSource,label:entry.lootSource,where:'In '+entry.lootSource+'’s loot table (game data).',best:'Farm '+entry.lootSource+': it’s a targeted drop there, and can also drop anywhere as a regular '+(rarity==='Mythic'?'Mythic':'Unique')+'.'};
    if(rarity==='Mythic'&&rules.mythicCrafting)extras.push({label:'Craft',text:'Or craft it at the Jeweler with '+rules.mythicCrafting.material+'s (salvage unwanted Mythics for them).'});
  }else if(rarity==='Mythic'){
    const tier=isSeal?tormentTierFor(rules,/mythic horadric seals/i):null;
    const mythicNote=(rules.tiers?.[0]?.notes||[]).find(n=>/mythic/i.test(n));
    src={key:'mythic',label:'Mythic Uniques',where:'Drops in Torment difficulties'+(mythicNote?' ('+mythicNote+')':'')+'.',best:rules.mythicCrafting?'Farm Torment content, and save '+rules.mythicCrafting.material+'s to craft it at the Jeweler (salvage unwanted Mythics for them).':'Farm Torment content; any Mythic can drop anywhere Uniques drop.',tier};
  }else if(rarity==='Unique'&&isCharm){
    const tier=tormentTierFor(rules,/unique charms/i);
    src={key:'charms:unique',label:'Unique Charms',where:'Drops as a regular Unique Charm.',best:'Farm high Torment tiers'+(tier?'; Unique Charms drop more often from '+farmTierText(tier):'')+'.',tier};
    extras.push({label:'Craft',text:'Or convert an Ancestral Unique item (item power 900) of the same name with the Horadric Cube recipe Craft Unique Charm: the charm gets that item\u2019s Unique power.'});
  }else if(rarity==='Unique'){
    src={key:'world:unique',label:'Unique drops anywhere',where:entry?.lootSource==='world'?'No boss loot table: it drops anywhere Uniques drop.':'The game data lists no boss loot table; it drops as a regular Unique.',best:'Farm your fastest Torment content: higher tiers drop more Uniques.'};
  }else if(rarity==='Set'||isCharm){
    const tier=tormentTierFor(rules,/set charms/i),set=target.setName||entry?.setName;
    src={key:'charms:set',label:'Set Charms',where:(set?set.replace(/^the /i,'')+' set charm. ':'')+'Drops as a regular charm.',best:'Farm Torment content'+(tier?'; Set Charms drop more often from '+farmTierText(tier):'')+'.',tier};
  }else if(isSeal){
    src={key:'seals',label:'Horadric Seals',where:'Drops as a regular Seal.',best:'Any '+(rarity||'Legendary')+' Seal works as a base; farm Torment content.'};
  }else if(target.aspect){
    const known=codex.find(c=>farmLc(c.name)===farmLc(target.aspect));
    src={key:'legendary:'+(typeName||slot),label:'Legendary '+(typeName||'items'),where:'Any Legendary '+(typeName||'item for this slot')+' with the right affixes.',
      best:known?.unlocked?'Farm a Legendary '+(typeName||'base')+' with the right affixes and imprint '+target.aspect+' from your Codex.':'Unlock '+target.aspect+' first (salvage a Legendary that has it), then imprint it on a good '+(typeName||'base')+'.'};
    if(!known?.unlocked)extras.push({label:'Aspect',text:target.aspect+' isn’t marked unlocked in your Codex of Power.'});
  }else{
    src={key:'legendary:'+(typeName||slot),label:(rarity||'Legendary')+' '+(typeName||'items'),where:'Any '+(rarity||'Legendary')+' '+(typeName||'item')+' with the right affixes.',best:'Farm Torment content and keep copies with the target affixes.'};
  }
  // What makes the guide's version better than a plain drop
  if(!src.unavailable){
    const ga=gaCount(target);
    if(ga){const anc=rules.ancestralTier;extras.push({label:'Greater Affixes',text:'The guide wants '+ga+' Greater Affix'+(ga===1?'':'es')+' ('+(target.greaterAffixTargets||target.greaterAffixPriority||[]).join(', ')+'): only Ancestral copies roll them'+(anc?', from '+anc.name:'')+'.'})}
    const tempers=tempersOf(target);
    if(tempers.length){const t=tormentTierFor(rules,/temper manuals/i);extras.push({label:'Tempers',text:tempers.join(', ')+(t?'. Legendary Temper Manuals drop more often from '+t.name+'.':'.')})}
    if(Number(target.quality)>0){const t=tormentTierFor(rules,/neathiron/i);extras.push({label:'Masterwork',text:'Rank '+target.quality+(t?'. Neathiron drops more often from '+t.name+'.':'.')})}
  }
  // The right item is already equipped: the best way is to improve it, not farm a new one
  if(item&&equippedMatches(item,target)&&!src.unavailable){
    src={...src,improve:true,best:'You have it: improve your '+(item.name||'item')+' (enchant, temper, masterwork) before farming another copy'+(gaCount(target)?', or look for an Ancestral copy with more Greater Affixes':'')+'.'};
  }
  return {...src,extras,rarity:rarity||null,typeName};
}

/**
 * The farming guide for a character's open needs.
 * needs: the app's priority queue entries [{slot,name,status,item}] (ready ones are skipped), in priority order.
 * build: effective build (slots by slot key; charm1..n may share one "charms" target).
 * @returns {pieces:[{slot,name,status,source}], routes:[{key,label,best,pieces:[...]}], unavailable:[...]}
 */
export function farmingGuide({needs=[],build,catalog=null,classIndex=null,seasonBlock=null,codex=[]}={}){
  const pieces=[];
  for(const n of needs){
    if(!n.slot||n.status==='ready')continue;
    const target=build?.slots?.[n.slot]||(/^charm/.test(n.slot)?build?.slots?.charms:null);
    if(!target)continue;
    const source=farmSource({...target,slot:target.slot||n.slot},{catalog,classIndex,seasonBlock,codex,item:n.item||null});
    pieces.push({slot:n.slot,name:target.name||n.name,aspect:target.identityRequired?null:target.aspect||null,status:n.status,source});
  }
  const groups=new Map();
  for(const p of pieces){
    if(p.source.unavailable||p.source.improve)continue;
    if(!groups.has(p.source.key))groups.set(p.source.key,{key:p.source.key,label:p.source.label,best:p.source.best,tier:p.source.tier||null,pieces:[]});
    groups.get(p.source.key).pieces.push(p);
  }
  for(const g of groups.values())g.pieces.sort((a,b)=>String(a.name).localeCompare(String(b.name),undefined,{sensitivity:'base',numeric:true}));
  // Where to farm first: the source covering the most pieces, then A to Z
  const routes=[...groups.values()].sort((a,b)=>b.pieces.length-a.pieces.length||a.label.localeCompare(b.label,undefined,{sensitivity:'base'}));
  return {pieces,routes,improve:pieces.filter(p=>p.source.improve),unavailable:pieces.filter(p=>p.source.unavailable)};
}
