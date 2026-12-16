// Reading the in-game Character screen's Stats & Materials column (the eye tab) from photos of the TV or
// screenshots, so a saved character's stats can be updated after a review.
//
// Every photo is read the same way, in any order and any number: each row is a stat name on the left and a
// number on the right. The name is matched against the stats below (forgiving OCR slips), the number is read,
// and photos are merged by stat name. Currency/Materials and PvP are ignored.
//
// Claude reads a photo to plain {label, value} rows (src/claude-reader.mjs's plain-fetch call). The JSON schema
// has no optional or nullable fields: structured outputs refuse schemas with more than 16 nullable fields
// ("Schema is too complex"), which is what broke the 0.38.0 reader. Without Claude, on-device text
// (Apple Vision on the Mac, Tesseract on the phone) is parsed row by row with the same matching.

const obj=(properties)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});

/** The sections of the column that hold stats, top to bottom. */
export const SHEET_SECTIONS=['Core Stats','Armor & Resistances','Offensive','Defensive','Utility'];

/** How to take the photos, shown in the scan dialog with the example image (assets/sheet-scan-guide.webp). */
export const SHEET_GUIDE=[
  'On the Character screen, open Stats & Materials (the eye tab) and expand Core Stats, Armor & Resistances, Offensive, Defensive and Utility. Currency and PvP are not needed.',
  'Take the photo straight on, so the whole column is in it and sharp: every stat name and the number to its right. The rest of the screen can be in the photo too.',
  'Scroll down a few rows with the right stick and take the next one, until Utility is in a photo. Three or four photos usually cover it; any order, overlap is fine.',
];

/** Every stat the armory reads from the column: key, label, section, % unit, and the labels that mean it.
 * core: kept on the Edit Stats form (app.mjs statNames); the rest are kept with the character too and listed
 * under "more from the character sheet". classOnly: only expected for that class. optional: not on every
 * sheet (or only in the middle panel), so never reported missing. dec: decimals the game always shows. */
const S=(key,label,section,names,extra={})=>({key,label,section,names,...extra});
export const SHEET_STATS=[
  S('level','Level','Core Stats',['Level'],{core:true}),
  S('strength','Strength','Core Stats',['Strength'],{core:true}),
  S('intelligence','Intelligence','Core Stats',['Intelligence'],{core:true}),
  S('willpower','Willpower','Core Stats',['Willpower'],{core:true}),
  S('dexterity','Dexterity','Core Stats',['Dexterity'],{core:true}),
  S('paragon','Paragon','Core Stats',['Paragon','Paragon Level'],{core:true,optional:true}),
  S('weaponDamage','Weapon Damage','Core Stats',['Weapon Damage'],{core:true,optional:true}),
  S('toughness','Toughness','Armor & Resistances',['Toughness'],{core:true}),
  S('armor','Armor','Armor & Resistances',['Armor'],{core:true}),
  S('physicalResistance','Physical Resistance','Armor & Resistances',['Physical Resistance']),
  S('fireResistance','Fire Resistance','Armor & Resistances',['Fire Resistance']),
  S('lightningResistance','Lightning Resistance','Armor & Resistances',['Lightning Resistance']),
  S('coldResistance','Cold Resistance','Armor & Resistances',['Cold Resistance']),
  S('poisonResistance','Poison Resistance','Armor & Resistances',['Poison Resistance']),
  S('shadowResistance','Shadow Resistance','Armor & Resistances',['Shadow Resistance']),
  S('baseWeaponDamage','Base Weapon Damage','Offensive',['Base Weapon Damage']),
  S('weaponSpeed','Weapon Speed','Offensive',['Weapon Speed'],{dec:2}),
  S('criticalStrikeChance','Critical Strike Chance','Offensive',['Critical Strike Chance'],{core:true,pct:true}),
  S('criticalStrikeDamage','Critical Strike Damage','Offensive',['Critical Strike Damage'],{core:true,pct:true}),
  S('vulnerableDamage','Vulnerable Damage','Offensive',['Vulnerable Damage'],{pct:true}),
  S('allDamage','All Damage','Offensive',['All Damage'],{pct:true}),
  S('damageWithPhysical','Damage with Physical','Offensive',['Damage with Physical'],{pct:true}),
  S('damageWithFire','Damage with Fire','Offensive',['Damage with Fire'],{pct:true}),
  S('damageWithLightning','Damage with Lightning','Offensive',['Damage with Lightning'],{pct:true}),
  S('damageWithCold','Damage with Cold','Offensive',['Damage with Cold'],{pct:true}),
  S('damageWithHoly','Damage with Holy','Offensive',['Damage with Holy'],{pct:true,optional:true}),
  S('damageWithPoison','Damage with Poison','Offensive',['Damage with Poison'],{pct:true}),
  S('damageWithShadow','Damage with Shadow','Offensive',['Damage with Shadow'],{pct:true}),
  S('damageWithCore','Damage with Core','Offensive',['Damage with Core','Damage with Core Skills'],{pct:true,optional:true}),
  S('damageVsElites','Damage vs Elites','Offensive',['Damage vs Elites','Damage vs. Elites','Damage to Elites'],{pct:true}),
  S('attackSpeed','Attack Speed','Offensive',['Attack Speed','Attack Speed Bonus'],{core:true,pct:true,optional:true}),
  // 0.80.0 (handoff SA-08): Druid form / proximity rows and the Lucky Hit slow, each its own stat. Optional: not on every
  // class's sheet, so never reported missing; the row labels below are the ones the game and its guides use.
  S('damageWithShapeshifting','Damage with Shapeshifting','Offensive',['Damage with Shapeshifting','Damage with Shapeshifting Skills'],{pct:true,optional:true}),
  S('damageWithWerewolf','Damage with Werewolf','Offensive',['Damage with Werewolf','Damage with Werewolf Skills','Werewolf Skill Damage'],{pct:true,optional:true}),
  S('damageWhileWerewolf','Damage while Werewolf','Offensive',['Damage while Werewolf','Damage while in Werewolf Form'],{pct:true,optional:true}),
  S('damageVsClose','Damage vs Close','Offensive',['Damage vs Close','Damage vs. Close','Damage to Close Enemies','Damage vs Close Enemies'],{pct:true,optional:true}),
  S('luckyHitSlow','Lucky Hit Slow','Utility',['Lucky Hit Slow','Lucky Hit: Slow Chance'],{pct:true,optional:true}),
  S('thorns','Thorns','Offensive',['Thorns']),
  S('maxLife','Maximum Life','Defensive',['Maximum Life'],{core:true}),
  S('potionCapacity','Potion Capacity','Defensive',['Potion Capacity']),
  S('healingReceived','Healing Received','Defensive',['Healing Received'],{pct:true}),
  S('healingFromPotions','Healing from Potions','Defensive',['Healing from Potions'],{pct:true}),
  S('lifeOnKill','Life on Kill','Defensive',['Life on Kill']),
  S('lifeRegeneration','Life Regeneration','Defensive',['Life Regeneration']),
  S('allDamageReduction','All Damage Reduction','Defensive',['All Damage Reduction'],{pct:true}),
  S('barrierBonus','Barrier Bonus','Defensive',['Barrier Bonus'],{pct:true}),
  S('dodgeChance','Dodge Chance','Defensive',['Dodge Chance'],{pct:true}),
  S('maxEssence','Maximum Essence','Utility',['Maximum Essence'],{core:true,classOnly:'necromancer'}),
  S('essencePerSecond','Essence / Second','Utility',['Essence per Second','Essence Regeneration'],{core:true,classOnly:'necromancer',optional:true}),
  S('maxResource','Maximum Resource','Utility',['Maximum Spirit','Maximum Fury','Maximum Mana','Maximum Energy','Maximum Faith','Maximum Vigor','Maximum Wrath','Maximum Resource']),
  S('resourceGeneration','Resource Generation','Utility',['Spirit Generation','Fury Generation','Mana Generation','Energy Generation','Essence Generation','Faith Generation','Vigor Generation','Wrath Generation','Resource Generation'],{pct:true}),
  S('resourceOnKill','Resource on Kill','Utility',['Spirit on Kill','Fury on Kill','Mana on Kill','Energy on Kill','Essence on Kill','Faith on Kill','Vigor on Kill','Wrath on Kill','Resource on Kill'],{optional:true}),
  S('resourceCostReduction','Resource Cost Reduction','Utility',['Resource Cost Reduction'],{core:true,pct:true,optional:true}),
  S('movementSpeed','Movement Speed','Utility',['Movement Speed'],{pct:true}),
  S('cooldownReduction','Cooldown Reduction','Utility',['Cooldown Reduction'],{pct:true}),
  S('luckyHitChance','Lucky Hit Chance Bonus','Utility',['Lucky Hit Chance Bonus','Lucky Hit Chance'],{pct:true}),
  S('experienceBonus','Experience Bonus','Utility',['Experience Bonus'],{pct:true}),
];
const RESISTANCES=['Physical','Fire','Lightning','Cold','Poison','Shadow'];
const RESOURCES=['spirit','fury','mana','energy','essence','faith','vigor','wrath'];
export const SHEET_CLASSES=['barbarian','druid','necromancer','rogue','sorcerer','spiritborn','paladin','warlock'];
const statByKey=Object.fromEntries(SHEET_STATS.map(s=>[s.key,s]));
// Rows that are never stats: Currency/Materials, PvP, section headers and the screen's own labels
const IGNORED=['Gold','Obols','Red Dust','Pale Marks','Citadel Coins','Favor',"Marks of El'Druin",'Artificers Stones','Marks of Wisdom','Murmuring Obols',
  'Damage Reduction','PvP','Currency','Core Stats','Armor & Resistances','Offensive','Defensive','Utility','Active Effects','Stats & Materials','Equipment','Close','Character','No Title Selected'];

// ---- matching a label read from a photo to a stat
// 'rn' and 'm' look alike in the game's font on a TV photo ("Thoms"), so both sides read 'rn' as 'm'
const squash=s=>String(s||'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z]+/g,'').replace(/rn/g,'m');
function editDistance(a,b){
  if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return Math.max(m,n);
  let prev=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){const cur=[i];for(let j=1;j<=n;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}
  return prev[n];
}
const NAMES=[...SHEET_STATS.flatMap(s=>s.names.map(name=>({name,key:s.key,sq:squash(name)}))),...IGNORED.map(name=>({name,key:null,sq:squash(name)}))];
/** The stat a label means ("Lightning Resistance", "Toughn", "FireResstnce", "Maximum Spirit"…): {key,name} with
 * key null for a row that is known but not kept (Gold, PvP Damage Reduction), or null when nothing is close. */
export function matchSheetLabel(label){
  const q=squash(label);if(q.length<3)return null;
  let best=null;
  for(const n of NAMES){
    const d=editDistance(q,n.sq),len=Math.max(q.length,n.sq.length);
    // a label cut off at the photo's edge ("Toughn", "Damage with") matches the start of a name
    const prefix=q!==n.sq&&q.length>=6&&n.sq.startsWith(q)&&q.length/n.sq.length>=0.6?0.12:null;
    const score=prefix??d/len;
    if(!best||score<best.score||score===best.score&&n.sq.length>best.n.sq.length)best={n,score};
  }
  if(!best||best.score>(q.length<=6?0.17:q.length>=10?0.3:0.26))return null;
  // "Damage with" alone is the first line of a wrapped label; it means nothing by itself
  if(best.score>0&&NAMES.filter(n=>n.sq.startsWith(q)).length>1)return null;
  const resource=RESOURCES.find(r=>best.n.sq.startsWith('maximum'+r)||best.n.sq.startsWith(r));
  return {key:best.n.key,name:best.n.name,resource:best.n.key&&/^(maxResource|resourceGeneration|resourceOnKill)$/.test(best.n.key)?resource:null};
}
/** Kept for callers that only need the stat definition. */
export function sheetStatFor(label){const m=matchSheetLabel(label);return m?.key?statByKey[m.key]:null}

// ---- numbers
/** Parse "1,204", "34.5%", "1.2M", "x150%" to a number; null when there is none. */
export function sheetNumber(value){
  if(value==null)return null;if(typeof value==='number')return Number.isFinite(value)?value:null;
  const m=String(value).replace(/[\s  ]/g,'').replace(/[ØøOo](?=[\d,.%]|$)/g,'0').replace(/(\d),(?=\d{3}\b)/g,'$1').match(/-?\d+(?:\.\d+)?([kKmM])?/);
  if(!m)return null;let n=Number(m[0].replace(/[kKmM]$/,''));
  if(m[1])n*=/k/i.test(m[1])?1e3:1e6;
  return Number.isFinite(n)?Math.round(n*100)/100:null;
}
/** A value read for a stat, with the game's fixed format restoring a decimal point OCR dropped:
 * percentages always show one decimal (34.2%, 400.0%), Weapon Speed two (1.10). */
export function statValue(key,raw){
  const s=statByKey[key];if(!s||typeof raw==='number')return sheetNumber(raw);
  const text=String(raw??'').replace(/[ØøOo]/g,'0').replace(/[lI](?=\d)|(?<=\d)[lI]/g,'1').replace(/[Ss](?=\d)/g,'5');
  let n=sheetNumber(text);if(n==null)return null;
  const digits=text.replace(/[^\d.,]/g,'');
  if(!digits.includes('.')){
    if(s.pct&&digits.replace(/,/g,'').length>=2)n=Math.round(Number(digits.replace(/,/g,''))*10)/100;
    else if(s.dec===2&&digits.length>=3)n=Number(digits)/100;
  }
  return n;
}

// ---- Claude
/** JSON schema of Claude's answer: no optional or nullable fields (see the top of this file). */
export const SHEET_SCHEMA=obj({
  is_character_sheet:{type:'boolean'},
  name:{type:'string'},
  rows:{type:'array',items:obj({label:{type:'string'},value:{type:'string'}})},
  unclear:{type:'array',items:{type:'string'}},
});

const INSTRUCTIONS=`You read the Diablo IV Character screen from phone photos of a TV (taken across the room, at an angle, with glare, skew or moiré) and from screenshots.

The left column is "Stats & Materials". Each row is a stat name on the left and its number on the right, under section headers: Core Stats, Armor & Resistances, Offensive, Defensive, Utility (also Currency and PvP, which are not needed). A photo usually shows only part of the column; read every row it shows.

Report:
- is_character_sheet: false when the image shows neither the Character screen nor its Stats & Materials column (an item tooltip, the game world); then leave name empty and rows empty.
- name: the character's name in the header when shown, else "".
- rows: one entry per row of Core Stats, Armor & Resistances, Offensive, Defensive and Utility, top to bottom: label exactly as written ("Lightning Resistance", "Damage with Fire", "Maximum Spirit", "Lucky Hit Chance Bonus"), value exactly as shown ("3,839", "34.2%", "1.10", "0"). A label that wraps onto two lines ("Damage with / Lightning") is one row. Leave out Currency rows (Gold, Obols, Red Dust…), PvP rows and section headers. Also add the middle panel's "Weapon Damage" row when it is shown. A row cut off at the top or bottom edge counts only when both its label and value are legible.
- unclear: rows you could not read with certainty, by label.
The game draws zero as Ø: write 0. Never guess a number you cannot read: leave that row out and name it in unclear.`;

/** The Messages API request body for one photo of the character sheet. */
export function buildSheetRequest({imageBase64,mediaType,model}){
  return {
    model,
    max_tokens:8000,
    system:[{type:'text',text:INSTRUCTIONS,cache_control:{type:'ephemeral'}}],
    output_config:{format:{type:'json_schema',schema:SHEET_SCHEMA}},
    messages:[{role:'user',content:[
      {type:'image',source:{type:'base64',media_type:mediaType,data:imageBase64}},
      {type:'text',text:'Read every stat row of the Stats & Materials column in this photo.'},
    ]}],
  };
}

// ---- readings -> sheet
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

/** {label,value} rows (from Claude or the on-device parse) -> a sheet: values by stat key, unmatched rows kept. */
export function rowsToSheet(rows,{name=null,unclear=[]}={}){
  const values={},other=[];let resourceName=null;
  for(const row of rows||[]){
    const label=String(row?.label??'').trim(),raw=typeof row?.value==='number'?row.value:String(row?.value??'').trim();if(!label||raw==='')continue;
    const m=matchSheetLabel(label);
    if(m&&!m.key)continue;                       // Currency, PvP, headers
    if(!m){if(/\d/.test(String(raw))&&label.length<=40&&!/^(gold|obols?)\b/i.test(label))other.push({label,value:raw});continue}
    const v=statValue(m.key,raw);if(v==null||m.key in values)continue;
    values[m.key]=v;if(m.resource)resourceName??=m.resource;
  }
  const res=resistText(values);if(res)values.resistances=res;
  const isSheet=Object.keys(values).length>=2;
  return {isSheet,name:name||null,classId:null,resourceName:resourceName?resourceName[0].toUpperCase()+resourceName.slice(1):null,values,other,unclear};
}

/** Claude's reading -> a sheet. Older readings with a stats object are still understood. */
export function readingToSheet(r){
  if(!r||r.is_character_sheet===false)return {isSheet:false,name:null,classId:null,resourceName:null,values:{},other:[],unclear:r?.unclear||[]};
  const rows=[...(r.rows||[])];
  for(const [k,v] of Object.entries(r.stats||{}))if(v!=null&&statByKey[k])rows.push({label:statByKey[k].names[0],value:v});
  for(const k of ['level','paragon'])if(r[k]!=null)rows.push({label:statByKey[k].label,value:r[k]});
  const sheet=rowsToSheet(rows,{name:r.name?String(r.name).trim():null,unclear:r.unclear||[]});
  if(r.resource_name)sheet.resourceName=String(r.resource_name);
  const cls=String(r.class||'').toLowerCase();if(SHEET_CLASSES.includes(cls))sheet.classId=cls;
  if(rows.length&&r.is_character_sheet!==false&&Object.keys(sheet.values).length)sheet.isSheet=true;
  return sheet;
}

/** One photo read several ways on the device: the value most readings agree on wins, quietly. */
export function votePasses(sheets){const m=mergeSheets(sheets);return {...m,unclear:[]}}

/** Merge the sheets read from several overlapping photos, in the order taken. A stat is counted once, by name:
 * the first photo that shows it gives the value and later photos only fill gaps. When photos disagree, the
 * value most photos agree on wins (ties: the first), and the disagreement is listed in unclear. */
export function mergeSheets(sheets){
  const list=(sheets||[]).map((s,i)=>s&&s.isSheet?{s,photo:s.photo??i+1}:null).filter(Boolean);
  const out={isSheet:list.length>0,name:null,classId:null,resourceName:null,values:{},from:{},other:[],unclear:[]};
  const votes={};
  for(const {s,photo} of list){
    out.name??=s.name;out.classId??=s.classId;out.resourceName??=s.resourceName;
    for(const [k,v] of Object.entries(s.values||{})){
      if(k==='resistances')continue;
      (votes[k]||=[]).push({v,photo});
    }
    for(const o of s.other||[])if(!out.other.some(x=>x.label.toLowerCase()===o.label.toLowerCase()))out.other.push({...o});
    for(const u of s.unclear||[])if(!out.unclear.includes(u))out.unclear.push(u);
  }
  for(const [k,vs] of Object.entries(votes)){
    // a reading that lost digits off the end (1,324 next to 13,241) gives way to the full one
    const digits=v=>String(v).replace(/\D/g,'');
    for(const x of vs){const full=vs.find(y=>digits(y.v).length>digits(x.v).length&&digits(y.v).startsWith(digits(x.v))&&digits(x.v).length>=3);if(full)x.v=full.v}
    const counts=new Map();for(const x of vs)counts.set(String(x.v),(counts.get(String(x.v))||0)+1);
    const top=Math.max(...counts.values()),win=vs.find(x=>counts.get(String(x.v))===top);
    out.values[k]=win.v;out.from[k]=win.photo;
    if(counts.size>1)out.unclear.push((statByKey[k]?.label||k)+' read as '+vs.map(x=>sheetValueText(k,x.v)+' (photo '+x.photo+')').join(' and '));
  }
  // keep the column's order
  out.values=Object.fromEntries(SHEET_STATS.filter(s=>s.key in out.values).map(s=>[s.key,out.values[s.key]]));
  const res=resistText(out.values);if(res)out.values.resistances=res;
  return out;
}

/** Which stats are read and which are still missing, by section, for the scan dialog. classId hides
 * class-only stats of other classes; optional stats are never reported missing. */
export function sheetCoverage(sheet,{classId=null}={}){
  const values=sheet?.values||{};
  // a sheet that names another resource (Maximum Spirit…) is not a Necromancer's, whatever the saved class says
  const otherResource=values.maxResource!=null;
  const expected=SHEET_STATS.filter(s=>!s.classOnly||s.key in values||(s.classOnly===classId&&!otherResource));
  const sections=SHEET_SECTIONS.map(section=>{
    const stats=expected.filter(s=>s.section===section);
    return {section,read:stats.filter(s=>values[s.key]!=null).map(s=>s.key),missing:stats.filter(s=>values[s.key]==null&&!s.optional).map(s=>s.key)};
  });
  const missing=sections.flatMap(x=>x.missing);
  return {sections,read:Object.keys(values).filter(k=>statByKey[k]).length,missing,complete:missing.length===0};
}

/** The label to show for a stat key ("Maximum Spirit" when the sheet named the resource). */
export function sheetLabel(key,sheet=null,labels={}){
  const name=sheet?.resourceName&&/^[A-Za-z]{3,12}$/.test(sheet.resourceName)?sheet.resourceName[0].toUpperCase()+sheet.resourceName.slice(1).toLowerCase():null;
  const res=name&&(key==='maxResource'?'Maximum '+name:key==='resourceGeneration'?name+' Generation':key==='resourceOnKill'?name+' on Kill':null);
  return labels[key]||res||statByKey[key]?.label||(key==='resistances'?'Resistances':key);
}

// ---- on-device text
const NUM=/[-+x]?[\dØOo][\d,.ØOo ]*\s*(?:%|[kKmM]\b)?/;
/** Split one text row into {label, value}: the words before the first number are the label. */
function splitRow(text){
  const t=String(text||'').replace(/[|}{\[\]¦]+/g,' ').replace(/\s+/g,' ').trim();
  const m=t.match(/^(.*?[A-Za-z][A-Za-z '’&./-]*?)[\s:.,;~=_-]*([-+x]?\d[\d,.ØOo]*\s*%?)/);
  if(!m)return null;
  const label=m[1].replace(/^[^A-Za-z]+/,'').replace(/[\s:.,;~=_-]+$/,'').trim();
  return label?{label,value:m[2].trim()}:null;
}
/** On-device text (one row per line, as linesToRows gives it) -> {label,value} rows. A label that wrapped
 * onto two lines ("Damage with" / "Lightning 6.0%") is joined. */
export function textToRows(text){
  const lines=String(text||'').split(/\n+/).map(l=>l.trim()).filter(Boolean),rows=[];
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(!/\d/.test(line)&&/[A-Za-z]{3}/.test(line)){
      // label alone: the value (and the rest of the label) is on the next line
      const next=splitRow(lines[i+1]);
      const head=line.replace(/[^A-Za-z '’&-]+/g,' ').trim();
      if(next&&matchSheetLabel(head+' '+next.label)?.key&&!matchSheetLabel(next.label)?.key){rows.push({label:head+' '+next.label,value:next.value});i++;continue}
      const lone=lines[i+1]?.match(/^\s*([-+x]?\d[\d,.]*\s*%?)\s*$/);
      if(lone&&matchSheetLabel(head)){rows.push({label:head,value:lone[1]});i++;continue}
      continue;
    }
    const r=splitRow(line);if(r)rows.push(r);
  }
  return rows;
}
/** On-device text -> a reading in the same shape as Claude's. */
export function parseSheetText(text){
  const rows=textToRows(text),sheet=rowsToSheet(rows);
  return {is_character_sheet:sheet.isSheet,name:'',rows,unclear:[]};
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
 * The full sheet (every stat kept, plus other rows) is also kept as character.sheetStats for showing. */
export function applySheet(character,sheet,keys,{now=new Date().toISOString(),keepOther=true,setClass=false}={}){
  const c={...character,stats:{...(character.stats||{})}};
  for(const key of keys){const v=sheet.values[key];if(v==null)continue;c.stats[key]=v;if(key==='level'||key==='paragon')c[key]=v}
  if(keys.includes('resistances'))for(const r of RESISTANCES){const k=r.toLowerCase()+'Resistance';if(sheet.values[k]!=null)c.stats[k]=sheet.values[k]}
  if(sheet.resourceName&&keys.some(k=>/^(maxResource|resourceGeneration|resourceOnKill)$/.test(k)))c.stats.resourceName=sheet.resourceName;
  const detail=SHEET_STATS.filter(s=>!s.core&&!/Resistance$/.test(s.key)&&c.stats[s.key]!=null)
    .map(s=>({key:s.key,section:s.section,label:sheetLabel(s.key,{resourceName:c.stats.resourceName}),value:sheetValueText(s.key,c.stats[s.key])}));
  const extra=keepOther?(sheet.other||[]).map(o=>({...o})):(character.sheetStats?.stats||[]).filter(o=>!o.key&&o.section!=='Currency');
  if(detail.length||extra.length)c.sheetStats={capturedAt:now,stats:[...detail,...extra]};
  if(setClass&&sheet.classId)c.classId=sheet.classId;
  // 0.80.0: when each stat was last read. The snapshot time above is the last scan of anything; a scan of only some rows
  // must not make the rest look fresh, so freshness is per stat (statCapturedAt[key]).
  const stamped={...(character.statCapturedAt||{})};
  for(const key of keys){
    if(key==='resistances'){for(const r of RESISTANCES){const k=r.toLowerCase()+'Resistance';if(sheet.values[k]!=null)stamped[k]=now}}
    else if(sheet.values[key]!=null)stamped[key]=now;
  }
  c.statCapturedAt=stamped;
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

/** Where the Stats & Materials column is in a photo, from a first rough reading (Vision-style lines):
 * {left,top,right,bottom} (normalized, top-down) around the rows whose label matches a stat, or null. */
export function findStatColumn(lines){
  const hits=[];
  for(const l of lines||[]){
    const r=splitRow(l.text),head=r?r.label:String(l.text||'').replace(/[^A-Za-z '&-]+/g,' ').trim();
    const m=matchSheetLabel(head);
    if(m)hits.push({l,m});
  }
  if(hits.length<2)return null;
  const left=Math.min(...hits.map(h=>h.l.x));
  // rows read with their number end at the column's right edge
  const ends=hits.filter(h=>/\d/.test(h.l.text)).map(h=>h.l.x+h.l.w);
  // the middle panel (Stats & Materials header, Weapon Damage, the four attributes) starts right of the column
  // (the column is about a third of a full-screen photo wide; its numbers end at its right edge)
  const panel=(lines||[]).filter(l=>l.x>left+0.27&&/stats|weapon damage|strength|intelligence|willpower|dexterity|toughness|title selected/i.test(l.text)).map(l=>l.x);
  const right=Math.min(1,panel.length?Math.min(...panel)-0.005:1,ends.length?Math.max(...ends)+0.03:left+0.4);
  // the full height: rows the rough pass missed are often above or below the ones it found
  return {left:Math.max(0,left-0.03),right:Math.max(left+0.2,right),top:0,bottom:1};
}

/** The stat key a text line's label names (the words before its number, or the whole line), or null. */
export function rowLabelKey(text){return rowLabel(text)?.key||null}
const lettersOf=t=>String(t||'').replace(/[^A-Za-z '’&-]+/g,' ').replace(/\s+/g,' ').trim();
/** The stat a row's text names: the words before its number, else all its words (a two-line name read
 * together comes back as "Damage with 6.0% Lightning"). */
function rowLabel(text){
  const sp=splitRow(text);
  const m=sp?matchRowLabel(sp.label):null;
  if(m?.key)return m;
  return matchRowLabel(lettersOf(text))||m;
}
/** A row's label with OCR crumbs around it ("Armor bo", "| Liteon Kil"): the whole label, then without short
 * stray words at the end or the start. */
function matchRowLabel(label){
  let words=String(label||'').split(/\s+/).filter(Boolean);
  const tries=[words.join(' ')];
  while(words.length>1&&words[words.length-1].length<=3){words=words.slice(0,-1);tries.push(words.join(' '))}
  while(words.length>1&&words[0].length<=2){words=words.slice(1);tries.push(words.join(' '))}
  let first=null;
  for(const t of tries){if(t.length<3)continue;const m=matchSheetLabel(t);if(m?.key)return m;first??=m}
  return first;
}
/** The number in the row's text is read best; the digits-only reading of the same spot steps in when the
 * text has none or lost digits off the end (text 33, digits 3380). */
function pickRowValue(key,textValue,digitsValue){
  const t=textValue?statValue(key,textValue):null;
  const ds=String(digitsValue||'').replace(/\s+/g,'').replace(/^[^\d]+/,'');
  const d=/\d/.test(ds)?statValue(key,ds):null;
  if(t==null)return d;
  const td=String(textValue).replace(/\D/g,''),dd=ds.replace(/\D/g,'');
  if(d!=null&&dd.length>td.length&&dd.startsWith(td))return d;
  // Weapon Speed is 0.5–3: a text reading of 10 for 1.10 lost its first digit
  if(key==='weaponSpeed'&&t>=5&&d!=null&&d<5)return d;
  return t;
}
/** Rows read one by one on the device ({text, value: digits-only reading of the number}) -> a sheet. The row's
 * words name the stat; the digits-only number wins over the number in the row's text when it reads cleanly.
 * Rows read more than once (several thresholds) are voted on. */
export function sheetFromRows(rows){
  const votes={};let resourceName=null;const order=[];
  const add=(key,v)=>{if(v==null||v===''||Number.isNaN(Number(v)))return;(votes[key]??=[]).push(v);if(!order.includes(key))order.push(key)};
  for(let i=0;i<(rows||[]).length;i++){
    const r=rows[i],sp=splitRow(r.text);
    const label=sp?sp.label:lettersOf(r.text);
    let m=rowLabel(r.text);
    // a label that wrapped: "Lucky Hit Chance" / "Bonus", "Damage with" / "Lightning"
    const nxt=rows[i+1]&&!/\d/.test(rows[i+1].text)?rows[i+1].text.replace(/[^A-Za-z '’&-]+/g,' ').trim():'';
    if(nxt&&rows[i+1].pass===r.pass){const j=matchSheetLabel(label+' '+nxt);if(j?.key&&(!m?.key||j.key!==m.key&&j.name.length>label.length))m=j}
    if(!m?.key)continue;
    add(m.key,pickRowValue(m.key,sp?.value,r.value));if(m.resource)resourceName??=m.resource;
  }
  const out=[];
  for(const key of order){
    const c=new Map();for(const v of votes[key])c.set(String(v),(c.get(String(v))||0)+1);
    const best=[...c.entries()].sort((a,b)=>b[1]-a[1])[0][0];
    out.push({label:statByKey[key].names[0],value:Number(best)});
  }
  const sheet=rowsToSheet(out);
  sheet.resourceName=resourceName?resourceName[0].toUpperCase()+resourceName.slice(1):null;
  return sheet;
}
/** Whole-photo text lines (the Mac's text recognition, normalized, y from the bottom) -> a sheet: only the lines
 * inside the Stats & Materials column count, so the middle panel and the gear don't mix into its rows. */
export function sheetFromLines(lines){
  const box=findStatColumn(lines);
  const inCol=box?(lines||[]).filter(l=>{const cx=l.x+(l.w||0)/2;return cx>=box.left&&cx<=box.right}):(lines||[]);
  return readingToSheet(parseSheetText(linesToRows(inCol)));
}
