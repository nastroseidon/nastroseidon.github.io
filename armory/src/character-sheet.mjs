// Reading the in-game character sheet (the Character screen and its Materials & Stats side bar) from a
// screenshot or a photo of the TV, so a saved character's stats can be updated after a review.
// Claude reads the photo to JSON (same plain-fetch call as src/claude-reader.mjs); without Claude, the
// on-device text (Apple Vision on the Mac, Tesseract on the phone) is parsed line by line.

const num={anyOf:[{type:'number'},{type:'null'}]};
const str={anyOf:[{type:'string'},{type:'null'}]};
const obj=(properties)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});

/** The four photos of the Stats & Materials column (the eye tab on the Character screen), top to bottom after
 * every section is expanded. Each photo overlaps the next; the stats are merged by name. */
export const SHEET_PHOTOS=[
  {n:1,title:'Currency and Core Stats',hint:'Top of the column: Currency (Gold, Obols…) and Core Stats (Level, Strength, Intelligence, Willpower, Dexterity).'},
  {n:2,title:'Armor & Resistances and Offensive',hint:'Scroll down: Toughness, Armor, every Resistance, then Offensive from Base Weapon Damage to Damage with Fire.'},
  {n:3,title:'Rest of Offensive and Defensive',hint:'Scroll on: Damage with each element, Core, vs Elites, Thorns, then Defensive from Maximum Life to Life Regeneration.'},
  {n:4,title:'End of Defensive, Utility and PvP',hint:'Bottom of the column: All Damage Reduction, Barrier, Dodge, Utility (resource, Movement Speed, Cooldown Reduction, Lucky Hit, Experience) and PvP.'},
];
export const SHEET_SECTIONS=['Currency','Core Stats','Armor & Resistances','Offensive','Defensive','Utility','PvP'];

/** Every stat the armory reads from the sheet: key, label, section, which photo shows it, % unit, and the sheet
 * labels that mean it. core: kept on the Edit Stats form (app.mjs statNames); the rest are kept with the
 * character too and listed under "more from the character sheet". classOnly: only expected for that class.
 * optional: not on every sheet, so never reported missing. */
const S=(key,label,section,photo,match,extra={})=>({key,label,section,photo,match,...extra});
export const SHEET_STATS=[
  S('gold','Gold','Currency',1,[/^gold$/],{core:true}),
  S('level','Level','Core Stats',1,[/^level$/],{core:true}),
  S('paragon','Paragon','Core Stats',1,[/^paragon( level| points)?$/],{core:true,optional:true}),
  S('strength','Strength','Core Stats',1,[/^strength$/],{core:true}),
  S('intelligence','Intelligence','Core Stats',1,[/^intelligence$/],{core:true}),
  S('willpower','Willpower','Core Stats',1,[/^willpower$/],{core:true}),
  S('dexterity','Dexterity','Core Stats',1,[/^dexterity$/],{core:true}),
  S('weaponDamage','Weapon Damage','Core Stats',1,[/^(weapon )?damage$/],{core:true}),
  S('toughness','Toughness','Armor & Resistances',2,[/^toughness$/],{core:true}),
  S('armor','Armor','Armor & Resistances',2,[/^armor$/],{core:true}),
  S('physicalResistance','Physical Resistance','Armor & Resistances',2,[/^physical resistance$/]),
  S('fireResistance','Fire Resistance','Armor & Resistances',2,[/^fire resistance$/]),
  S('lightningResistance','Lightning Resistance','Armor & Resistances',2,[/^lightning resistance$/]),
  S('coldResistance','Cold Resistance','Armor & Resistances',2,[/^cold resistance$/]),
  S('poisonResistance','Poison Resistance','Armor & Resistances',2,[/^poison resistance$/]),
  S('shadowResistance','Shadow Resistance','Armor & Resistances',2,[/^shadow resistance$/]),
  S('baseWeaponDamage','Base Weapon Damage','Offensive',2,[/^base weapon damage$/]),
  S('weaponSpeed','Weapon Speed','Offensive',2,[/^weapon speed$/]),
  S('criticalStrikeChance','Critical Strike Chance','Offensive',2,[/^critical strike chance$/],{core:true,pct:true}),
  S('criticalStrikeDamage','Critical Strike Damage','Offensive',2,[/^critical strike damage( multiplier| bonus)?$/],{core:true,pct:true}),
  S('vulnerableDamage','Vulnerable Damage','Offensive',2,[/^vulnerable damage$/],{pct:true}),
  S('allDamage','All Damage','Offensive',2,[/^all damage$/],{pct:true}),
  S('damageWithPhysical','Damage with Physical','Offensive',2,[/^damage with physical$/],{pct:true}),
  S('damageWithFire','Damage with Fire','Offensive',2,[/^damage with fire$/],{pct:true}),
  S('damageWithLightning','Damage with Lightning','Offensive',3,[/^damage with lightning$/],{pct:true}),
  S('damageWithCold','Damage with Cold','Offensive',3,[/^damage with cold$/],{pct:true}),
  S('damageWithHoly','Damage with Holy','Offensive',3,[/^damage with holy$/],{pct:true,optional:true}),
  S('damageWithPoison','Damage with Poison','Offensive',3,[/^damage with poison$/],{pct:true}),
  S('damageWithShadow','Damage with Shadow','Offensive',3,[/^damage with shadow$/],{pct:true}),
  S('damageWithCore','Damage with Core','Offensive',3,[/^damage with core( skills)?$/],{pct:true,optional:true}),
  S('damageVsElites','Damage vs Elites','Offensive',3,[/^damage (vs\.?|versus|to) elites$/],{pct:true}),
  S('attackSpeed','Attack Speed','Offensive',3,[/^(attack speed|attack speed bonus)$/],{core:true,pct:true,optional:true}),
  S('thorns','Thorns','Offensive',3,[/^thorns$/]),
  S('maxLife','Maximum Life','Defensive',3,[/^(maximum )?life$/],{core:true}),
  S('potionCapacity','Potion Capacity','Defensive',3,[/^potion capacity$/]),
  S('healingReceived','Healing Received','Defensive',3,[/^healing received$/],{pct:true}),
  S('healingFromPotions','Healing from Potions','Defensive',3,[/^healing from potions$/],{pct:true}),
  S('lifeOnKill','Life on Kill','Defensive',3,[/^life on kill$/]),
  S('lifeRegeneration','Life Regeneration','Defensive',3,[/^life regeneration$/]),
  S('allDamageReduction','All Damage Reduction','Defensive',4,[/^all damage reduction$/],{pct:true}),
  S('barrierBonus','Barrier Bonus','Defensive',4,[/^barrier bonus$/],{pct:true}),
  S('dodgeChance','Dodge Chance','Defensive',4,[/^dodge chance$/],{pct:true}),
  S('maxEssence','Maximum Essence','Utility',4,[/^maximum essence$/],{core:true,classOnly:'necromancer'}),
  S('essencePerSecond','Essence / Second','Utility',4,[/^essence (per second|regeneration)$/],{core:true,classOnly:'necromancer',optional:true}),
  S('maxResource','Maximum Resource','Utility',4,[/^maximum (spirit|fury|mana|energy|faith|vigor|wrath|resource)$/]),
  S('resourceGeneration','Resource Generation','Utility',4,[/^(spirit|fury|mana|energy|essence|faith|vigor|wrath|resource) generation$/],{pct:true}),
  S('resourceOnKill','Resource on Kill','Utility',4,[/^(spirit|fury|mana|energy|essence|faith|vigor|wrath|resource) on kill$/],{optional:true}),
  S('resourceCostReduction','Resource Cost Reduction','Utility',4,[/^resource cost reduction$/],{core:true,pct:true,optional:true}),
  S('movementSpeed','Movement Speed','Utility',4,[/^movement speed$/],{pct:true}),
  S('cooldownReduction','Cooldown Reduction','Utility',4,[/^cooldown reduction$/],{pct:true}),
  S('luckyHitChance','Lucky Hit Chance Bonus','Utility',4,[/^lucky hit chance( bonus)?$/],{pct:true}),
  S('experienceBonus','Experience Bonus','Utility',4,[/^experience bonus$/],{pct:true}),
  S('pvpDamageReduction','PvP Damage Reduction','PvP',4,[/^(pvp )?damage reduction$/],{pct:true}),
];
const HEADER_KEYS=['level','paragon','gold'];
const RESISTANCES=['Physical','Fire','Lightning','Cold','Poison','Shadow'];
export const SHEET_CLASSES=['barbarian','druid','necromancer','rogue','sorcerer','spiritborn','paladin','warlock'];
const statByKey=Object.fromEntries(SHEET_STATS.map(s=>[s.key,s]));
/** Find the stat a sheet label means ("Damage with Lightning", "Maximum Spirit"…), or null. */
export function sheetStatFor(label){
  const norm=String(label||'').toLowerCase().replace(/[’']/g,'').replace(/[:.]+$/,'').replace(/\s+/g,' ').trim();
  return SHEET_STATS.find(s=>s.match.some(re=>re.test(norm)))||null;
}

/** JSON schema of Claude's answer. */
export const SHEET_SCHEMA=obj({
  is_character_sheet:{type:'boolean'},
  name:str,
  class:{anyOf:[{type:'string',enum:SHEET_CLASSES},{type:'null'}]},
  level:num,paragon:num,gold:num,item_power:num,
  resource_name:str,
  stats:obj(Object.fromEntries(SHEET_STATS.filter(s=>!HEADER_KEYS.includes(s.key)).map(s=>[s.key,num]))),
  materials:{type:'array',items:obj({label:{type:'string'},value:{type:'string'}})},
  other:{type:'array',items:obj({label:{type:'string'},value:{type:'string'}})},
  unclear:{type:'array',items:{type:'string'}},
});

const INSTRUCTIONS=`You read the Diablo IV Character screen from screenshots and from phone photos of a TV or monitor, which may be taken from across the room, at an angle, with glare, skew or moiré.

The left column of the Character screen is "Stats & Materials" (the eye tab). With every section expanded it is too long for one photo, so the player takes up to four photos while scrolling: (1) Currency and Core Stats, (2) Armor & Resistances and the start of Offensive, (3) the rest of Offensive and the start of Defensive, (4) the end of Defensive, Utility and PvP. You get one of them; read every row it shows, whatever part it is. The middle panel (Weapon Damage, Toughness, Strength, Intelligence, Willpower, Dexterity) is also read.

Report:
- is_character_sheet: false when the image does not show the Character screen or its Stats & Materials column (for example an item tooltip or the game world); then leave everything else null or empty.
- name and class (one of ${SHEET_CLASSES.join(', ')}, lower case) from the header when shown. level from the Level row in Core Stats (or the header), paragon when a Paragon level is shown.
- gold: the exact number at the bottom of the equipment panel (12,276,706) when shown, else the Gold row (12.2M -> 12200000).
- stats, by row label: ${SHEET_STATS.filter(s=>!HEADER_KEYS.includes(s.key)).map(s=>s.key+' = "'+s.label+'"').join('; ')}. weaponDamage is the middle panel's Weapon Damage, baseWeaponDamage the Offensive row Base Weapon Damage. The Resistances are the numbers shown (ratings like 8,840, not percentages). maxResource is the "Maximum <resource>" row (Maximum Spirit, Fury, Mana, Energy, Faith…), resourceGeneration "<resource> Generation", resourceOnKill "<resource> On Kill"; put the resource's name in resource_name ("Spirit"). maxEssence and essencePerSecond only for a Necromancer's Essence rows. pvpDamageReduction is the Damage Reduction row under PvP; allDamageReduction the All Damage Reduction row under Defensive. A label that wraps onto two lines ("Damage with / Lightning", "Lucky Hit Chance / Bonus") is one row. Percentages are the number without the % sign (34.2% -> 34.2). A row cut off at the top or bottom edge, or faded under the scroll fade, counts only when its value is clearly legible. Leave null every stat that is not in this photo.
- materials: the Currency rows other than Gold (Obols, Red Dust, Pale Marks, Citadel Coins, Favor, Marks of El'Druin…), value exactly as shown ("47 / 25,000").
- other: every other labelled number in the column not covered above (for example "Damage with Basic", "Damage Reduction from Close Enemies"), value exactly as shown ("12.5%", "1,204").
Numbers: drop thousands separators (1,204 -> 1204). A value written as 1.2M or 3.4K is 1200000 or 3400. The game draws zero as Ø: read it as 0. Never guess a number you cannot read: use null and say which row in unclear.`;

/** The Messages API request body for one photo of the character sheet. part: which of the four photos (1-4). */
export function buildSheetRequest({imageBase64,mediaType,model,part=null}){
  const photo=SHEET_PHOTOS.find(p=>p.n===Number(part));
  return {
    model,
    max_tokens:8000,
    system:[{type:'text',text:INSTRUCTIONS,cache_control:{type:'ephemeral'}}],
    output_config:{format:{type:'json_schema',schema:SHEET_SCHEMA}},
    messages:[{role:'user',content:[
      {type:'image',source:{type:'base64',media_type:mediaType,data:imageBase64}},
      {type:'text',text:'Read the Stats & Materials column and character panel in this image.'+(photo?' The player meant this as photo '+photo.n+' of 4 ('+photo.title+'), but read whatever rows it actually shows.':'')},
    ]}],
  };
}

/** Parse "1,204", "34.5%", "1.2M", "x150%" to a number; null when there is none. */
export function sheetNumber(value){
  if(value==null)return null;if(typeof value==='number')return Number.isFinite(value)?value:null;
  const m=String(value).replace(/[   ]/g,'').replace(/(\d),(?=\d{3}\b)/g,'$1').match(/-?\d+(?:\.\d+)?([kKmM])?/);
  if(!m)return null;let n=Number(m[0].replace(/[kKmM]$/,''));
  if(m[1])n*=/k/i.test(m[1])?1e3:1e6;
  return Number.isFinite(n)?Math.round(n*100)/100:null;
}

function fmtNum(v){return typeof v==='number'?v.toLocaleString('en-US',{maximumFractionDigits:2}):String(v)}
/** The joined resistances line kept on the Edit Stats form ("Physical 739 · Fire 8,840 · …"). */
function resistText(values){
  const parts=RESISTANCES.map(r=>[r,values[r.toLowerCase()+'Resistance']]).filter(([,v])=>v!=null);
  return parts.length?parts.map(([r,v])=>r+' '+fmtNum(v)).join(' · '):null;
}
/** A stat value for showing: 34.2 -> "34.2%" for percentage stats, 13241 -> "13,241". */
export function sheetValueText(key,value){
  if(value==null||value==='')return '—';
  return typeof value==='number'?fmtNum(value)+(statByKey[key]?.pct?'%':''):String(value);
}

/** Claude's reading (or the text parse) -> {isSheet, name, classId, resourceName, values:{statKey:number|string}, other, materials, unclear}. */
export function readingToSheet(r){
  if(!r||r.is_character_sheet===false)return {isSheet:false,name:null,classId:null,resourceName:null,values:{},other:[],materials:[],unclear:r?.unclear||[]};
  const values={};
  for(const k of HEADER_KEYS)if(r[k]!=null)values[k]=sheetNumber(r[k]);
  for(const [k,v] of Object.entries(r.stats||{}))if(v!=null&&statByKey[k])values[k]=sheetNumber(v);
  // older readings: resistances as {fire:70,…}
  for(const [k,v] of Object.entries(r.resistances||{}))if(v!=null&&statByKey[k+'Resistance']&&values[k+'Resistance']==null)values[k+'Resistance']=sheetNumber(v);
  for(const k of Object.keys(values))if(values[k]==null)delete values[k];
  const res=resistText(values);if(res)values.resistances=res;
  const pairs=list=>(list||[]).filter(o=>o?.label&&o.value!=null&&String(o.value).trim()).map(o=>({label:String(o.label).trim(),value:String(o.value).trim()}));
  const other=pairs(r.other);
  if(r.item_power!=null)other.unshift({label:'Item Power',value:String(r.item_power)});
  const classId=SHEET_CLASSES.includes(String(r.class||'').toLowerCase())?String(r.class).toLowerCase():null;
  return {isSheet:true,name:r.name?String(r.name).trim():null,classId,resourceName:r.resource_name?String(r.resource_name).trim():null,values,other,materials:pairs(r.materials),unclear:r.unclear||[]};
}

/** Merge the sheets read from several overlapping photos (in photo order) into one. A stat is counted once,
 * by its name: the first photo that shows it gives the value and later photos only fill gaps. When two photos
 * disagree, the photo where that stat belongs wins (a stat cut off at the edge of another photo is the likelier
 * misread) and the disagreement is listed in unclear. Empty slots (skipped photos) are ignored. */
export function mergeSheets(sheets){
  const list=(sheets||[]).map((s,i)=>s&&s.isSheet?{s,photo:s.photo??i+1}:null).filter(Boolean);
  const out={isSheet:list.length>0,name:null,classId:null,resourceName:null,values:{},from:{},other:[],materials:[],unclear:[]};
  const seen=(arr,label)=>arr.some(o=>o.label.toLowerCase()===label.toLowerCase());
  for(const {s,photo} of list){
    out.name??=s.name;out.classId??=s.classId;out.resourceName??=s.resourceName;
    for(const [k,v] of Object.entries(s.values||{})){
      if(k==='resistances')continue;
      if(!(k in out.values)){out.values[k]=v;out.from[k]=photo;continue}
      if(String(out.values[k])===String(v))continue;
      const home=statByKey[k]?.photo;
      out.unclear.push((statByKey[k]?.label||k)+' read as '+sheetValueText(k,out.values[k])+' in photo '+out.from[k]+' and '+sheetValueText(k,v)+' in photo '+photo);
      if(home===photo&&out.from[k]!==home){out.values[k]=v;out.from[k]=photo}
    }
    for(const o of s.other||[])if(!seen(out.other,o.label))out.other.push({...o});
    for(const o of s.materials||[])if(!seen(out.materials,o.label))out.materials.push({...o});
    for(const u of s.unclear||[])if(!out.unclear.includes(u))out.unclear.push(u);
  }
  const res=resistText(out.values);if(res)out.values.resistances=res;
  return out;
}

/** Which stats are read and which are still missing, grouped by section, for the guide in the scan dialog.
 * classId hides class-only stats of other classes; optional stats are never reported missing. */
export function sheetCoverage(sheet,{classId=null}={}){
  const values=sheet?.values||{};
  // a sheet that names another resource (Maximum Spirit…) is not a Necromancer's, whatever the saved class says
  const otherResource=values.maxResource!=null;
  const expected=SHEET_STATS.filter(s=>!s.classOnly||s.key in values||(s.classOnly===classId&&!otherResource));
  const sections=SHEET_SECTIONS.map(section=>{
    const stats=expected.filter(s=>s.section===section);
    const read=stats.filter(s=>values[s.key]!=null);
    const missing=stats.filter(s=>values[s.key]==null&&!s.optional);
    return {section,read:read.map(s=>s.key),missing:missing.map(s=>s.key),photos:[...new Set(stats.map(s=>s.photo))]};
  }).filter(x=>x.read.length||x.missing.length);
  const missing=sections.flatMap(x=>x.missing);
  const byPhoto=SHEET_PHOTOS.map(p=>({n:p.n,missing:expected.filter(s=>s.photo===p.n&&values[s.key]==null&&!s.optional).map(s=>s.key)}));
  return {sections,read:Object.keys(values).filter(k=>statByKey[k]).length,missing,byPhoto,complete:missing.length===0};
}

function labelForResource(key,resourceName){
  const name=resourceName&&/^[A-Za-z]{3,12}$/.test(resourceName)?resourceName[0].toUpperCase()+resourceName.slice(1).toLowerCase():null;
  if(!name)return null;
  return key==='maxResource'?'Maximum '+name:key==='resourceGeneration'?name+' Generation':key==='resourceOnKill'?name+' on Kill':null;
}
/** The label to show for a stat key ("Maximum Spirit" when the sheet named the resource). */
export function sheetLabel(key,sheet=null,labels={}){
  return labels[key]||labelForResource(key,sheet?.resourceName)||statByKey[key]?.label||(key==='resistances'?'Resistances':key);
}

const RES_LINE=new RegExp('^('+RESISTANCES.join('|').toLowerCase()+') resistance$');
const VALUE=/^[-+x]?\d[\d,. ØO]*\s*(?:%|[kKmM]\b)?(?:\s*\/\s*[\d,.]+)?$/;
/** On-device text (one stat per line, label then number, as both OCR engines give the side bar) -> a reading. */
export function parseSheetText(text){
  const r={is_character_sheet:false,name:null,class:null,level:null,paragon:null,gold:null,item_power:null,resource_name:null,stats:{},materials:[],other:[],unclear:[]};
  const lines=String(text||'').split(/\n+/).map(l=>l.trim()).filter(Boolean);
  let hits=0;
  const take=(label,value)=>{
    const norm=label.toLowerCase().replace(/[’']/g,'').replace(/\s+/g,' ');
    if(/^(paragon( level)?)$/.test(norm))return true;
    const stat=sheetStatFor(norm);
    if(stat){
      if(HEADER_KEYS.includes(stat.key)){if(r[stat.key]==null)r[stat.key]=sheetNumber(value)}
      else if(r.stats[stat.key]==null)r.stats[stat.key]=sheetNumber(value);
      const res=norm.match(/^maximum (spirit|fury|mana|energy|faith|vigor|wrath)$/);if(res)r.resource_name=res[1];
      hits++;return true;
    }
    if(norm==='item power'){r.item_power=sheetNumber(value);hits++;return true}
    if(/^(obols|red dust|pale marks|citadel coins|favor|marks of el ?druin|artificers stones|marks of wisdom|murmuring obols)$/.test(norm)){r.materials.push({label,value});hits++;return true}
    return false;
  };
  for(let i=0;i<lines.length;i++){
    const line=lines[i].replace(/Ø/g,'0');
    // "Level 70 Spiritborn" / "Level 60 Paragon 212"
    const lvl=line.match(/^level\s*(\d{1,3})\b(?:\s+([a-z]+))?/i);
    if(lvl&&r.level==null){r.level=Number(lvl[1]);const cls=String(lvl[2]||'').toLowerCase();if(SHEET_CLASSES.includes(cls))r.class=cls;hits++;continue}
    const para=line.match(/\bparagon(?:\s*level)?\s*(\d{1,4})\b/i);if(para&&r.paragon==null){r.paragon=Number(para[1]);hits++}
    for(const cls of SHEET_CLASSES)if(!r.class&&new RegExp('\\b'+cls+'\\b','i').test(line)&&line.length<40)r.class=cls;
    // label and value on one line, or the value alone on the next line; a label that wrapped ("Damage with" / "Lightning 6.0%")
    let m=line.match(/^([A-Za-z][A-Za-z '’/:-]*?)[\s:.|]*([-+x]?\d[\d,. ]*\s*(?:%|[kKmM]\b)?(?:\s*\/\s*[\d,.]+)?)$/);
    const next=(lines[i+1]||'').replace(/Ø/g,'0');
    if(!m&&/^[A-Za-z][A-Za-z '’/-]+$/.test(line)){
      const nm=next.match(/^([A-Za-z][A-Za-z '’/-]*?)[\s:.|]*([-+x]?\d[\d,. ]*\s*%?)$/);
      if(nm&&sheetStatFor(line+' '+nm[1])){m=[null,line+' '+nm[1],nm[2]];i++}
      else if(VALUE.test(next)){m=[null,line,next];i++}
    }
    if(!m)continue;
    const label=m[1].replace(/[:.|]+$/,'').trim(),value=m[2].trim();
    if(take(label,value))continue;
    const norm=label.toLowerCase();
    if(norm.match(RES_LINE)){hits++;continue}
    if(label.length>=4&&label.length<=40&&!/^(close|equipment|character)$/i.test(label)){r.other.push({label,value});hits++}
  }
  r.is_character_sheet=hits>=3;
  return r;
}

/** Rows for the review: every value read, with the saved one beside it and whether it changes. */
export function sheetChanges(character,sheet,labels={}){
  const current=k=>character?.stats?.[k]??character?.[k]??null;
  const same=(a,b)=>a!=null&&b!=null&&(String(a)===String(b)||Number(a)===Number(b));
  const order=k=>{const i=SHEET_STATS.findIndex(s=>s.key===k);return i<0?(k==='resistances'?SHEET_STATS.findIndex(s=>s.key==='physicalResistance')-0.5:999):i};
  // the six resistances are reviewed as one Resistances row
  return Object.entries(sheet.values).filter(([key])=>!(/Resistance$/.test(key)&&'resistances' in sheet.values)).map(([key,value])=>({key,label:sheetLabel(key,sheet,labels),section:statByKey[key]?.section||(key==='resistances'?'Armor & Resistances':'Other'),core:Boolean(statByKey[key]?.core||key==='resistances'),current:current(key),value,changed:!same(current(key),value)}))
    .sort((a,b)=>Number(b.changed)-Number(a.changed)||order(a.key)-order(b.key));
}

/** Apply the rows the person kept (keys) to a copy of the character's stats. Never writes a null.
 * The full sheet (every stat kept, plus materials and other rows) is also kept as character.sheetStats for showing. */
export function applySheet(character,sheet,keys,{now=new Date().toISOString(),keepOther=true,setClass=false}={}){
  const c={...character,stats:{...(character.stats||{})}};
  for(const key of keys){const v=sheet.values[key];if(v==null)continue;c.stats[key]=v;if(key==='level'||key==='paragon')c[key]=v}
  if(keys.includes('resistances'))for(const r of RESISTANCES){const k=r.toLowerCase()+'Resistance';if(sheet.values[k]!=null)c.stats[k]=sheet.values[k]}
  if(sheet.resourceName&&keys.some(k=>/^(maxResource|resourceGeneration|resourceOnKill)$/.test(k)))c.stats.resourceName=sheet.resourceName;
  const detail=SHEET_STATS.filter(s=>!s.core&&!/Resistance$/.test(s.key)&&c.stats[s.key]!=null)
    .map(s=>({key:s.key,section:s.section,label:sheetLabel(s.key,{resourceName:c.stats.resourceName}),value:sheetValueText(s.key,c.stats[s.key])}));
  const extra=keepOther?[...(sheet.materials||[]).map(o=>({...o,section:'Currency'})),...(sheet.other||[]).map(o=>({...o}))]:(character.sheetStats?.stats||[]).filter(o=>!o.key);
  if(detail.length||extra.length)c.sheetStats={capturedAt:keepOther||keys.length?now:character.sheetStats?.capturedAt||now,stats:[...detail,...extra]};
  if(setClass&&sheet.classId)c.classId=sheet.classId;
  c.statsSnapshot=now;c.updatedAt=now;
  return c;
}

/** Vision-style OCR lines ({text,x,y,w,h}, y from the bottom) -> one text line per screen row, left to right,
 * so "Strength" and "1,204" read as "Strength 1,204" even when the engine returns them as separate pieces. */
export function linesToRows(lines){
  const sorted=[...(lines||[])].filter(l=>String(l?.text||'').trim()).sort((a,b)=>(b.y+b.h/2)-(a.y+a.h/2));
  const rows=[];
  for(const l of sorted){
    const mid=l.y+l.h/2,row=rows.at(-1);
    if(row&&Math.abs(row.mid-mid)<Math.max(row.h,l.h)*0.6){row.items.push(l);row.h=Math.max(row.h,l.h)}
    else rows.push({mid,h:l.h,items:[l]});
  }
  return rows.map(r=>r.items.sort((a,b)=>a.x-b.x).map(l=>String(l.text).trim()).join(' ')).join('\n');
}
