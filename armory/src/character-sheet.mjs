// Reading the in-game character sheet (the Character screen and its Materials & Stats side bar) from a
// screenshot or a photo of the TV, so a saved character's stats can be updated after a review.
// Claude reads the photo to JSON (same plain-fetch call as src/claude-reader.mjs); without Claude, the
// on-device text (Apple Vision on the Mac, Tesseract on the phone) is parsed line by line.

const num={anyOf:[{type:'number'},{type:'null'}]};
const str={anyOf:[{type:'string'},{type:'null'}]};
const obj=(properties)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});

/** The stats the armory keeps (keys of app.mjs statNames), with the sheet labels that mean them. */
export const SHEET_STATS=[
  {key:'level',label:'Level',match:[/^level$/]},
  {key:'paragon',label:'Paragon',match:[/^paragon( level| points)?$/]},
  {key:'gold',label:'Gold',match:[/^gold$/]},
  {key:'weaponDamage',label:'Weapon Damage',match:[/^(weapon )?damage$/]},
  {key:'toughness',label:'Toughness',match:[/^toughness$/]},
  {key:'strength',label:'Strength',match:[/^strength$/]},
  {key:'intelligence',label:'Intelligence',match:[/^intelligence$/]},
  {key:'willpower',label:'Willpower',match:[/^willpower$/]},
  {key:'dexterity',label:'Dexterity',match:[/^dexterity$/]},
  {key:'maxLife',label:'Maximum Life',match:[/^(maximum )?life$/]},
  {key:'armor',label:'Armor',match:[/^armor$/]},
  {key:'criticalStrikeChance',label:'Critical Strike Chance',match:[/^critical strike chance$/]},
  {key:'criticalStrikeDamage',label:'Critical Strike Damage',match:[/^critical strike damage( multiplier| bonus)?$/]},
  {key:'attackSpeed',label:'Attack Speed',match:[/^(attack speed|attack speed bonus)$/]},
  {key:'maxEssence',label:'Maximum Essence',match:[/^maximum essence$/]},
  {key:'essencePerSecond',label:'Essence / Second',match:[/^essence (per second|regeneration)$/]},
  {key:'resourceCostReduction',label:'Resource Cost Reduction',match:[/^resource cost reduction$/]},
];
const RESISTANCES=['Fire','Cold','Lightning','Poison','Shadow'];
export const SHEET_CLASSES=['barbarian','druid','necromancer','rogue','sorcerer','spiritborn','paladin','warlock'];

/** JSON schema of Claude's answer. */
export const SHEET_SCHEMA=obj({
  is_character_sheet:{type:'boolean'},
  name:str,
  class:{anyOf:[{type:'string',enum:SHEET_CLASSES},{type:'null'}]},
  level:num,paragon:num,gold:num,item_power:num,
  stats:obj(Object.fromEntries(SHEET_STATS.filter(s=>!['level','paragon','gold'].includes(s.key)).map(s=>[s.key,num]))),
  resistances:obj(Object.fromEntries(RESISTANCES.map(r=>[r.toLowerCase(),num]))),
  other:{type:'array',items:obj({label:{type:'string'},value:{type:'string'}})},
  unclear:{type:'array',items:{type:'string'}},
});

const INSTRUCTIONS=`You read the Diablo IV Character screen from screenshots and from phone photos of a TV or monitor, which may be taken from across the room, at an angle, with glare or moiré.

Report:
- is_character_sheet: false when the image does not show the Character screen or its stats side bar (for example an item tooltip or the game world); then leave everything else null or empty.
- name, class (one of ${SHEET_CLASSES.join(', ')}, lower case), level (the character level, 1 to 60) and paragon (the Paragon level when shown) from the header, gold when shown, item_power when an average item power is shown.
- stats: the numbers in the stats panel and the Materials & Stats side bar. weaponDamage is the Weapon Damage or Damage line, toughness the Toughness line, maxLife the Life or Maximum Life line, armor the Armor line, strength/intelligence/willpower/dexterity the four attributes. Percentages are reported as the number without the % sign (Critical Strike Chance 34.5% -> 34.5). maxEssence and essencePerSecond only for a Necromancer's Essence lines. resourceCostReduction from Resource Cost Reduction.
- resistances: the Fire, Cold, Lightning, Poison and Shadow resistance percentages.
- other: every other labelled number on the side bar that is not covered above (for example "Maximum Spirit", "Lucky Hit Chance", "Movement Speed", "Damage Reduction"), with value exactly as shown ("12.5%", "1,204").
Numbers: drop thousands separators (1,204 -> 1204). A value written as 1.2M or 3.4K is 1200000 or 3400. Never guess a number you cannot read: use null and say which line in unclear.`;

/** The Messages API request body for one photo of the character sheet. */
export function buildSheetRequest({imageBase64,mediaType,model}){
  return {
    model,
    max_tokens:8000,
    system:[{type:'text',text:INSTRUCTIONS,cache_control:{type:'ephemeral'}}],
    output_config:{format:{type:'json_schema',schema:SHEET_SCHEMA}},
    messages:[{role:'user',content:[
      {type:'image',source:{type:'base64',media_type:mediaType,data:imageBase64}},
      {type:'text',text:'Read the character sheet and stats side bar in this image.'},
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

function resistText(res){
  const parts=RESISTANCES.map(r=>[r,res?.[r.toLowerCase()]]).filter(([,v])=>v!=null);
  return parts.length?parts.map(([r,v])=>r+' '+v+'%').join(' · '):null;
}

/** Claude's reading (or the text parse) -> {name, classId, values:{statKey:number|string}, other:[{label,value}], unclear}. */
export function readingToSheet(r){
  if(!r||r.is_character_sheet===false)return {isSheet:false,name:null,classId:null,values:{},other:[],unclear:r?.unclear||[]};
  const values={};
  for(const k of ['level','paragon','gold'])if(r[k]!=null)values[k]=sheetNumber(r[k]);
  for(const [k,v] of Object.entries(r.stats||{}))if(v!=null)values[k]=sheetNumber(v);
  const res=resistText(r.resistances);if(res)values.resistances=res;
  const other=(r.other||[]).filter(o=>o?.label&&o.value!=null&&String(o.value).trim()).map(o=>({label:String(o.label).trim(),value:String(o.value).trim()}));
  if(r.item_power!=null)other.unshift({label:'Item Power',value:String(r.item_power)});
  const classId=SHEET_CLASSES.includes(String(r.class||'').toLowerCase())?String(r.class).toLowerCase():null;
  for(const k of Object.keys(values))if(values[k]==null)delete values[k];
  return {isSheet:true,name:r.name?String(r.name).trim():null,classId,values,other,unclear:r.unclear||[]};
}

const RES_LINE=new RegExp('^('+RESISTANCES.join('|').toLowerCase()+') resistance$');
/** On-device text (one stat per line, label then number, as both OCR engines give the side bar) -> a reading. */
export function parseSheetText(text){
  const r={is_character_sheet:false,name:null,class:null,level:null,paragon:null,gold:null,item_power:null,stats:{},resistances:{},other:[],unclear:[]};
  const lines=String(text||'').split(/\n+/).map(l=>l.trim()).filter(Boolean);
  let hits=0;
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    // "Level 60 Druid" / "Level 60 Paragon 212"
    const lvl=line.match(/\blevel\s*(\d{1,2})\b(?:\s+([a-z]+))?/i);
    if(lvl&&r.level==null&&/^level\b/i.test(line)){r.level=Number(lvl[1]);const cls=String(lvl[2]||'').toLowerCase();if(SHEET_CLASSES.includes(cls))r.class=cls;hits++}
    const para=line.match(/\bparagon(?:\s*level)?\s*(\d{1,4})\b/i);if(para&&r.paragon==null){r.paragon=Number(para[1]);hits++}
    for(const cls of SHEET_CLASSES)if(!r.class&&new RegExp('\\b'+cls+'\\b','i').test(line)&&line.length<40)r.class=cls;
    // label and value on one line, or the value alone on the next line
    let m=line.match(/^([A-Za-z][A-Za-z '/:-]*?)[\s:.]*([-+x]?\d[\d,. ]*\s*[%kKmM]?)$/);
    if(!m&&/^[A-Za-z][A-Za-z '/-]+$/.test(line)&&/^[-+x]?\d[\d,.]*\s*[%kKmM]?$/.test(lines[i+1]||'')){m=[null,line,lines[i+1]];i++}
    if(!m)continue;
    const label=m[1].replace(/[:.]+$/,'').trim(),norm=label.toLowerCase().replace(/\s+/g,' '),value=m[2].trim();
    if(/^(level|paragon( level)?)$/.test(norm))continue;
    const res=norm.match(RES_LINE);
    if(res){r.resistances[res[1].toLowerCase()]=sheetNumber(value);hits++;continue}
    const stat=SHEET_STATS.find(s=>s.match.some(re=>re.test(norm)));
    if(stat){if(['level','paragon','gold'].includes(stat.key))r[stat.key]=sheetNumber(value);else r.stats[stat.key]=sheetNumber(value);hits++}
    else if(norm==='item power'){r.item_power=sheetNumber(value);hits++}
    else if(label.length>=4&&label.length<=40){r.other.push({label,value});hits++}
  }
  r.is_character_sheet=hits>=3;
  return r;
}

/** Rows for the review: every value read, with the saved one beside it and whether it changes. */
export function sheetChanges(character,sheet,labels={}){
  const label=k=>labels[k]||SHEET_STATS.find(s=>s.key===k)?.label||(k==='resistances'?'Resistances':k);
  const current=k=>character?.stats?.[k]??character?.[k]??null;
  const same=(a,b)=>a!=null&&b!=null&&(String(a)===String(b)||Number(a)===Number(b));
  return Object.entries(sheet.values).map(([key,value])=>({key,label:label(key),current:current(key),value,changed:!same(current(key),value)}))
    .sort((a,b)=>Number(b.changed)-Number(a.changed));
}

/** Apply the rows the person kept (keys) to a copy of the character's stats. Never writes a null. */
export function applySheet(character,sheet,keys,{now=new Date().toISOString(),keepOther=true,setClass=false}={}){
  const c={...character,stats:{...(character.stats||{})}};
  for(const key of keys){const v=sheet.values[key];if(v==null)continue;c.stats[key]=v;if(key==='level'||key==='paragon')c[key]=v}
  if(keepOther&&sheet.other?.length)c.sheetStats={capturedAt:now,stats:sheet.other.map(o=>({...o}))};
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
