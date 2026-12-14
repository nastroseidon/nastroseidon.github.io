// Item reading with Claude: the photo goes to Claude's vision model, which returns the item as JSON in a
// fixed shape (structured outputs), so there is no text to re-parse. Shared by the browser (web edition,
// the viewer's own API key) and the local server (key from ANTHROPIC_API_KEY).
//
// Plain fetch instead of the Anthropic SDK: the web edition is a static, no-build site served from
// GitHub Pages, and the server has no npm dependencies. The request is a single Messages API call.

import {slotFromType} from './item-ocr.mjs';

export const CLAUDE_MODELS=[
  {id:'claude-haiku-5-5',label:'Haiku 5.5 (cheapest, well under 0.1¢ per item)'},
  {id:'claude-sonnet-5-5',label:'Sonnet 5.5 (more careful, about 1¢ per item)'},
];
export const DEFAULT_MODEL='claude-haiku-5-5';
const API_URL='https://api.anthropic.com/v1/messages';
const API_VERSION='2026-10-21';

// The API refuses a structured-output schema with more than 16 parameters that are nullable or unions
// (anyOf / type arrays, nested ones included). Only the fields where null carries meaning stay nullable;
// the rest are plain numbers/strings where 0 or '' means "not shown" (see absent() in readingToItem).
// tests/claude-schema-unions.test.mjs keeps every request schema well under the limit.
const num={anyOf:[{type:'number'},{type:'null'}]};
const str={anyOf:[{type:'string'},{type:'null'}]};
const zero={type:'number'};
const obj=(properties)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});

/** JSON schema of Claude's answer. */
export const ITEM_SCHEMA=obj({
  tooltip_box:obj({left:{type:'number'},top:{type:'number'},right:{type:'number'},bottom:{type:'number'}}),
  name:{type:'string'},
  rarity:{type:'string',enum:['Common','Magic','Rare','Legendary','Unique','Mythic','Set','Unknown']},
  ancestral:{type:'boolean'},
  item_type:{type:'string'},
  item_power:num,
  quality_level:num,
  charm_slots:zero,
  label:str,
  stats:obj({armor:zero,damage_per_second:zero,damage_per_hit_min:zero,damage_per_hit_max:zero,attacks_per_second:zero,block_chance:zero,all_resist:zero}),
  affixes:{type:'array',items:obj({
    text:{type:'string'},name:{type:'string'},value:num,
    unit:{type:'string',enum:['flat','%','%[x]']},min:num,max:num,
    kind:{type:'string',enum:['implicit','base','temper']},greater_affix:{type:'boolean'},enchanted:{type:'boolean'},
  })},
  set_aspect:obj({set_name:{type:'string'},stat:{type:'string'},text:{type:'string'},value:zero,unit:{type:'string',enum:['flat','%','%[x]']},min:zero,max:zero,
    color:{type:'string',enum:['grey','green','gold','unknown']}}),
  aspect:obj({description:{type:'string'},imprinted:{type:'boolean'},codex_icon:{type:'string',enum:['swords','none','unclear']},value:zero,unit:{type:'string',enum:['flat','%','%[x]']},min:zero,max:zero}),
  sockets:{type:'array',items:obj({text:{type:'string'},kind:{type:'string',enum:['empty','gem','rune','other']}})},
  unclear:{type:'array',items:{type:'string'}},
});

const INSTRUCTIONS=`You read Diablo IV item tooltips from screenshots and phone photos of a screen.

Read ONLY the primary item: the single tooltip whose decorated border is fully (or most fully) inside the photo, usually the largest one. Ignore everything outside that border: a second tooltip beside it (compare view), the character sheet, button prompts (Equip, Unequip, Scroll Down, Mark as Favorite, Show/Hide Transmog, Slot Transmog), the "EQUIPPED" header above the border, help pop-ups such as "Fortify is ...", and the game world. Report the primary tooltip's border as tooltip_box, as fractions (0 to 1) of the image width and height, measured from the top-left.

Inside the tooltip, from top to bottom:
- name: the title in capitals, joined into one line when it wraps ("NECROTIC CARAPACE SKOVOSIAN BUSKIN"), written in title case.
- rarity and item_type from the type line ("Unique Two-Handed Scythe": rarity Unique, item_type "Two-Handed Scythe"). ancestral is true when the type line says Ancestral.
- item_power from "850 Item Power"; quality_level from a line like "3 (+3/25) Quality" (3), else null.
- charm_slots: for a Talisman Seal only, the number of Charm slots it has (3 to 6) when the tooltip or photo shows it (count the slots if they are drawn); 0 when it isn't shown or the item is not a Seal. A Legendary Seal can have 6.
- label: a short line of joined rune names under the separator, such as "RalTirTalSol" or "TalEth", else null.
- stats: armor, damage per second, damage per hit range and attacks per second and, on rings and amulets, All Resist from the base stat lines, 0 for any the item doesn't show. These are not affixes: the All Resist number printed under the item power on a ring or amulet (a plain number with no ◆ bullet and no [min - max] bracket, like the Armor line on armour or the Damage Per Second line on a weapon) goes in stats.all_resist, never in affixes. A real All Resist affix has a ◆ bullet, a + sign and a bracket range, and stays an affix.
- affixes: every bulleted stat line, in order. text is the line exactly as shown, joined when it wraps. name is the stat without numbers ("Maximum Life", "Critical Strike Damage Multiplier"); when one of the KNOWN AFFIX NAMES below matches, use it exactly. value is the rolled number; unit is "%[x]" for multiplicative lines that start with "x", "%" for other percentages, else "flat". min and max come from the bracket after it ("[168 - 281]": 168 and 281; a single fixed value "[30]": min and max both 30); null when there is no bracket. A value may sit slightly above its bracket because of Quality upgrades: copy what is shown, do not correct it. kind is "temper" for tempered affixes: they come after the normal ◆ affixes and have a different, larger bullet icon (crossed tools, a shield or a flask shape) instead of the small ◆. "implicit" is for lines above the separator line, else "base". Any non-◆ bullet after the ◆ rows is a temper, not a greater affix. greater_affix is true only for a ◆-position line whose bullet is clearly the greater affix star; when unsure, false. enchanted is true only when the line itself shows the Occultist's enchant marker (a small enchant or reroll icon beside the line, or the line drawn in the enchant highlight); never guess it from the stat, and when unsure, false.
- Affixes are written in white text after a small ◆ bullet. A line that starts with a gold star (★) is an ASPECT, never an affix, whatever colour its text is and even when it starts with a number or has a bracket ("You deal 102%[x] [80 - 110]% increased Non-Physical damage to enemies that are Hindered or Weakened."). Aspect text can be gold (Legendary), purple (Mythic), cream (Ancestral), orange, green or grey. Put every line of a star sentence, joined, in aspect or set_aspect, and none of it in affixes.
- Horadric items: the type line says "Horadric Legendary <type>" (for example "Horadric Legendary Pants"). They ALWAYS have exactly two star lines after the ◆ affixes:
  1. set_aspect, the Talisman set aspect: a set name and a colon, then its bonus, such as "Song of the Old Mountain:" over "+10%[x] [7 - 10]% Damage to Crowd Controlled enemies". set_name is the name before the colon, stat the bonus without numbers ("Damage to Crowd Controlled enemies"), text the whole line joined, value/unit/min/max from its numbers (min and max 0 when there is no bracket). color is its text colour: green when the item was never equipped, grey once it has been equipped, gold only when the full Charm set is worn.
  2. aspect, the Legendary aspect: gold text, often with blue or underlined keywords inside ("Gain up to 40% Damage Reduction based on how Injured you are.").
  A Horadric item's ◆ affixes are only the white ◆ lines; the grey or green set line is never an affix. For every other item set_aspect has empty set_name, stat and text, 0 for value, min and max, and color "unknown".
- aspect: the legendary aspect or unique power sentence (may start with "Imprinted:"), joined into one description, with its first number and bracket (0 for a number or bracket that isn't there). When the item has no aspect, description is empty and the numbers are 0.
- aspect.codex_icon: whether the tooltip shows a crossed-swords icon (white or red) for the aspect: it means salvaging this item adds the aspect to the Codex of Power or improves its roll. "swords" when you see it, "none" only when the whole tooltip is clearly visible and has no such icon, else "unclear" (a cut-off tooltip, or you cannot tell). The zigzag line and the gold loadout emblem are different icons, not swords.
- sockets: "Empty Socket" lines (kind empty), socketed gems (gem), runes such as "x20% Physical Damage Multiplier" with a rune icon or "Que (Missing Rune of Ritual)" (rune).
Stop before flavour text, "Requires Level", "Account Bound" and sell value.
Numbers: drop thousands separators (1,204 -> 1204). Never guess a number you cannot see: use null and say what was hidden in unclear (for example a row covered by the Scroll Down prompt).`;

/** The Messages API request body for one photo. knownAffixes: affix labels the class can roll. */
export function buildRequest({imageBase64,mediaType,knownAffixes=[],model=DEFAULT_MODEL}){
  return {
    model,
    max_tokens:16000,
    system:[{type:'text',text:INSTRUCTIONS+'\n\nKNOWN AFFIX NAMES:\n'+knownAffixes.join('\n'),cache_control:{type:'ephemeral'}}],
    output_config:{format:{type:'json_schema',schema:ITEM_SCHEMA}},
    messages:[{role:'user',content:[
      {type:'image',source:{type:'base64',media_type:mediaType,data:imageBase64}},
      {type:'text',text:'Read the primary item tooltip in this image.'},
    ]}],
  };
}

// onUsage(usage, model): called for every answer Claude bills (src/api-usage.mjs keeps the tally), also when
// the answer is then rejected here (refusal, cut off). Error answers (4xx/5xx) aren't billed and aren't reported.
async function post(body,{apiKey,fetchImpl=globalThis.fetch,browser=false,signal,onUsage}={}){
  if(!apiKey)throw new Error('No Anthropic API key set');
  const headers={'content-type':'application/json','x-api-key':apiKey,'anthropic-version':API_VERSION};
  if(browser)headers['anthropic-dangerous-direct-browser-access']='true';
  let response;
  try{response=await fetchImpl(API_URL,{method:'POST',headers,body:JSON.stringify(body),signal})}
  catch(error){if(error?.name==='AbortError')throw error;throw Object.assign(new Error('Could not reach Claude ('+(error?.message||'network error')+')'),{network:true})}
  const data=await response.json().catch(()=>null);
  if(!response.ok){
    const message=data?.error?.message||('HTTP '+response.status);
    const err=new Error(response.status===401?'The Anthropic API key was not accepted ('+message+')'
      :response.status===429?'Claude is busy or the key is over its limit, try again shortly'
      :/credit balance/i.test(message)?'The Anthropic account has no credit left: add some at console.anthropic.com'
      :'Claude answered with an error: '+message);
    err.status=response.status;err.retryAfter=Number(response.headers?.get?.('retry-after'))||0;throw err;
  }
  if(data?.usage){try{onUsage?.(data.usage,data.model||body.model)}catch{}}
  return data;
}

// Answers worth asking again: rate limit, overloaded, a server hiccup, or the phone dropping the connection
// (a locked screen or a switch to the Camera app ends requests in flight on iPhone).
export const RETRYABLE_STATUS=new Set([408,409,429,500,502,503,504,529]);
export function isRetryable(error){
  if(!error||error.name==='AbortError')return false;
  return error.status?RETRYABLE_STATUS.has(error.status):Boolean(error.network);
}
/**
 * Run fn, and when it fails with a passing error (above) wait and run it again: retry-after when the API sends one,
 * else 2 s, 4 s, 8 s… (at most maxDelay). Before 0.47.4 one 429 in a bulk scan sent that photo and, while the
 * limit lasted, every photo after it to on-device reading, which can't read TV photos: the whole rest of the batch
 * came back "Couldn't read". beforeAttempt runs before each try (the app waits there until the page is visible).
 */
export async function withRetry(fn,{attempts=4,baseDelay=2000,maxDelay=20000,sleep=ms=>new Promise(r=>setTimeout(r,ms)),onRetry,beforeAttempt}={}){
  for(let attempt=1;;attempt++){
    await beforeAttempt?.(attempt);
    try{return await fn(attempt)}
    catch(error){
      if(attempt>=attempts||!isRetryable(error))throw error;
      const wait=Math.min(maxDelay,error.retryAfter>0?error.retryAfter*1000:baseDelay*2**(attempt-1));
      onRetry?.({attempt,wait,error});
      await sleep(wait);
    }
  }
}

/** Send the request. Browser calls need the direct-access header (the viewer's own key, on their own device). */
export async function callClaude(body,options={}){
  const data=await post(body,options);
  // A billed answer that can't be used still carries its usage, so the server can pass it on to the app
  const fail=message=>Object.assign(new Error(message),{usage:data.usage,model:data.model||body.model});
  if(data.stop_reason==='refusal')throw fail('Claude declined to read this image');
  if(data.stop_reason==='max_tokens')throw fail('Claude’s answer was cut off');
  const text=(data.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('');
  let parsed;try{parsed=JSON.parse(text)}catch{throw fail('Claude returned an answer that is not item data')}
  return {reading:parsed,usage:data.usage,model:data.model};
}

/** A tiny request (a few tokens, no image) that checks the key and the model. Throws the same errors as callClaude. */
export async function testKey({model=DEFAULT_MODEL,...options}){
  await post({model,max_tokens:5,messages:[{role:'user',content:'Reply with OK.'}]},options);
  return true;
}

/** Remove what pasting on a phone can add to a key: spaces, line breaks, zero-width characters, quotes. */
export function cleanApiKey(key){return String(key||'').replace(/[\s\u200b-\u200d\u2060\ufeff"'“”‘’]/g,'')}
/** Does this look like an Anthropic API key? */
export function looksLikeApiKey(key){return /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key)}

const title=s=>/[a-z]/.test(s)?s:String(s||'').toLowerCase().replace(/\b([a-z])/g,c=>c.toUpperCase()).replace(/'S\b/g,"'s");
const clamp=v=>Math.max(0,Math.min(1,Number(v)||0));

// Numbers the schema can't make null (see ITEM_SCHEMA): 0 means "not shown". Older answers may still hold null.
const shown=v=>v!=null&&v!==0;
const orNull=v=>shown(v)?v:null;
/** min/max of a bracket, both null when there was none (0 and 0, or nulls). A real [0 - 5] keeps its 0. */
const range=x=>shown(x?.min)||shown(x?.max)?{min:x.min??null,max:x.max??null}:{min:null,max:null};

/** Claude's reading -> the item record parseTooltip produces, so the rest of the scan flow is unchanged. */
export function readingToItem(r,{slot=null}={}){
  const itemType=String(r.item_type||'').trim()||null;
  const stats={},st=r.stats||{};
  if(shown(st.armor))stats.armor=st.armor;
  if(shown(st.damage_per_second))stats['damage per second']=st.damage_per_second;
  if(shown(st.attacks_per_second))stats['attacks per second']=st.attacks_per_second;
  if(shown(st.block_chance))stats['block chance']=st.block_chance;
  if(shown(st.all_resist))stats['all resist']=st.all_resist;
  if(shown(st.damage_per_hit_min))stats['damage per hit']=st.damage_per_hit_min;
  const affixes=(r.affixes||[]).map(a=>({name:a.name,value:a.value,unit:a.unit||'flat',min:a.min,max:a.max,kind:a.kind||'base',greaterAffix:!!a.greater_affix,...(a.enchanted&&a.kind!=='temper'?{enchanted:true,enchantedFrom:'scan'}:{}),sourceText:a.text}));
  const rarity=r.rarity&&r.rarity!=='Unknown'?r.rarity:'Unknown';
  const item={name:title(r.name||'')||'Unidentified item',rarity,itemType,ancestral:!!r.ancestral,slot:slot||slotFromType(itemType),itemPower:r.item_power??null,affixes,
    sockets:(r.sockets||[]).map(s=>s.kind==='empty'?{name:'Empty socket',empty:true}:{name:s.text,kind:s.kind}),stats,power:null,rawText:readingText(r)};
  if(r.label)item.label=r.label;
  if(shown(r.charm_slots)&&r.charm_slots>=1&&r.charm_slots<=6&&/seal/i.test(item.slot||itemType||''))item.slotsUnlocked=Math.round(r.charm_slots);
  if(r.quality_level!=null)item.quality=r.quality_level;
  const sa=r.set_aspect?.set_name||r.set_aspect?.text?r.set_aspect:null;
  if(sa){
    const set=String(sa.set_name||String(sa.text).split(':')[0]).replace(/:\s*$/,'').trim(),stat=String(sa.stat||String(sa.text||'').split(':').slice(1).join(':')).trim();
    item.setAspect={set,stat,name:set+': '+stat,value:orNull(sa.value),unit:sa.unit||null,...range(sa),description:String(sa.text||set+': '+stat).replace(/\s+/g,' ').trim(),tone:['grey','green','gold'].includes(sa.color)?sa.color:null};
  }
  if(sa||/\bhoradric\b/i.test(itemType||'')&&!/\bseal\b/i.test(itemType||'')){item.horadric=true;if(item.itemType)item.itemType=item.itemType.replace(/\b(?:horadric|ancestral|legendary)\s+/gi,'').trim()}
  if(r.aspect?.description)item.power={name:rarity==='Unique'||rarity==='Mythic'?item.name:null,description:r.aspect.description.replace(/^imprinted:\s*/i,''),imprinted:!!r.aspect.imprinted,codexIcon:r.aspect.codex_icon==='swords'?'yes':r.aspect.codex_icon==='none'?'no':null,value:orNull(r.aspect.value),unit:r.aspect.unit,...range(r.aspect)};
  if(r.unclear?.length)item.unclear=r.unclear;
  return item;
}

/** A plain-text view of the reading (stored as the scan's text, and shown under "what was read"). */
export function readingText(r){
  return [r.name,[r.ancestral?'Ancestral':'',r.rarity,r.item_type].filter(Boolean).join(' '),r.item_power!=null?r.item_power+' Item Power':'',r.label||'',
    ...(r.affixes||[]).map(a=>(a.kind==='temper'?'✦ ':'◆ ')+a.text),r.set_aspect?.text?'★ '+r.set_aspect.text:'',r.aspect?.description?(r.set_aspect?.text?'★ ':'')+r.aspect.description:'',...(r.sockets||[]).map(s=>s.text)].filter(Boolean).join('\n');
}

/** Tooltip box (fractions, top-left origin) in the same shape extractTooltip gives, for cropping the preview. */
export function readingBox(r){
  const b=r.tooltip_box;if(!b)return null;
  const box={left:clamp(b.left),top:clamp(b.top),right:clamp(b.right),bottom:clamp(b.bottom)};
  return box.right>box.left&&box.bottom>box.top?box:null;
}

/** Resize a photo for upload (long side 1568 px is the most the model uses) and return base64 JPEG. Browser only. */
export async function prepareImage(file,maxSide=1568,{asIs=false}={}){
  // 0.73.8: a bulk photo is already the 1568 px JPEG made when it was added: send its bytes, no decode and no re-encode
  if(asIs){
    const bytes=new Uint8Array(await file.arrayBuffer());let bin='';
    for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));
    return {imageBase64:btoa(bin),mediaType:'image/jpeg'};
  }
  const bmp=await createImageBitmap(file);
  const scale=Math.min(1,maxSide/Math.max(bmp.width,bmp.height));
  const canvas=document.createElement('canvas');canvas.width=Math.round(bmp.width*scale);canvas.height=Math.round(bmp.height*scale);
  canvas.getContext('2d').drawImage(bmp,0,0,canvas.width,canvas.height);
  bmp.close?.();   // a decoded photo holds tens of MB until closed; iPhone runs out after a few
  const url=canvas.toDataURL('image/jpeg',0.9);
  canvas.width=canvas.height=0;   // and so does a canvas's pixels, until it is told to let go
  // iPhone Safari answers "data:," instead of throwing when it has no memory left for the canvas
  if(url.length<100)throw new Error('This phone ran out of memory preparing the photo');
  return {imageBase64:url.slice(url.indexOf(',')+1),mediaType:'image/jpeg'};
}
