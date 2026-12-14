// Horadric Cube advice for Charms (0.58.0): how Charm powers and rolls really change.
//   Craft Unique Charm: an Ancestral Unique item (item power 900) is converted into a Unique Charm; the charm's power is
//     that item's Unique power. It is not a Codex aspect you pick.
//   Reroll Charm Set: a Set Charm becomes a different Charm of the same set (Ancestral stays Ancestral).
//   (0.66.0: Charms and Seals have no enchant or reroll; only 3 to 1 transmutation and Horadric-item fodder, see item-grade talismanPlan.)
// Costs come from the season's crafting.cube (src/season-rules.mjs; Maxroll Horadric Cube page, checked 2026-12-11).
// Pure functions (browser + Node). Top-level names start with cc/CC because the portable edition concatenates modules.
import {isNamedItem} from './item-grade.mjs';

const ccRecipe=(season,key)=>(season?.crafting?.cube||[]).find(r=>r.key===key)||null;
const ccCharmItem=i=>Boolean(i)&&/^charms?\d*$/i.test(String(i.slot||''));
const ccUnique=t=>/^unique$/i.test(String(t?.rarity||''));
const ccGone=i=>['salvaged','ignored','removed','withdrawal'].includes(String(i?.location||''))||i?.ignored;
const ccLc=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
export const CC_UNIQUE_POWER=900;

/**
 * Unique Charm targets the build wants and how to get each one: worn or owned already, or a way to make it by
 * converting an owned Ancestral Unique of that name (Craft Unique Charm).
 * @returns [{target, status: 'have'|'ready'|'needs'|'none', item?, recipe, text}]
 */
export function uniqueCharmRoutes({build,items=[],season=null}={}){
  const recipe=ccRecipe(season,'craft-unique-charm');
  const out=[];
  const seen=new Set();
  for(const [slot,t] of Object.entries(build?.slots||{})){
    if(!/^charms?\d*$/.test(slot)||!t||!ccUnique(t)||!t.name)continue;
    const key=ccLc(t.name);if(seen.has(key))continue;seen.add(key);
    const live=items.filter(i=>!ccGone(i));
    const charm=live.find(i=>ccCharmItem(i)&&isNamedItem(i,t.name));
    if(charm){out.push({target:t,status:'have',item:charm,recipe,text:t.name+' is already a Charm you own.'});continue}
    if(!recipe){out.push({target:t,status:'none',recipe:null,text:''});continue}
    const src=live.filter(i=>!ccCharmItem(i)&&/^unique$/i.test(String(i.rarity||''))&&isNamedItem(i,t.name));
    const ready=src.find(i=>i.ancestral&&Number(i.itemPower)>=CC_UNIQUE_POWER)||src.find(i=>i.ancestral&&!i.itemPower);
    const cost=' Cost: '+recipe.cost+'. It uses up the item, and the charm gets its Unique power.';
    if(ready){out.push({target:t,status:'ready',item:ready,recipe,text:'Craft Unique Charm: your Ancestral '+ready.name+' becomes the '+t.name+' Charm.'+cost});continue}
    if(src.length){
      const it=src[0];
      out.push({target:t,status:'needs',item:it,recipe,text:'You own '+it.name+', but Craft Unique Charm needs it Ancestral at item power '+CC_UNIQUE_POWER+(it.ancestral?'':' (yours isn’t Ancestral)')+(it.itemPower&&Number(it.itemPower)<CC_UNIQUE_POWER?' (yours is '+it.itemPower+')':'')+'.'+cost});
      continue;
    }
    out.push({target:t,status:'none',recipe,text:'Besides dropping as a Charm, '+t.name+' can be made by converting an Ancestral '+t.name+' (item power '+CC_UNIQUE_POWER+') with Craft Unique Charm.'+cost});
  }
  return out;
}

/**
 * Spare Set Charms (a second copy of a piece you already own) that Reroll Charm Set could turn into a piece the
 * guide's set still misses. A reroll gives a different Charm of the same set; the odds assume each other piece is
 * equally likely (the game doesn't publish them).
 * @returns [{set, spare, missing:[name], chance, recipe, needs}]
 */
export function setCharmRerolls({plan,owned=[],catalog=null,season=null}={}){
  const recipe=ccRecipe(season,'reroll-set-charm');
  if(!recipe||!plan||!catalog?.sets)return [];
  const out=[];
  const nameOf=key=>(catalog.items||[]).find(i=>i.key===key)?.name||key;
  const sets=[...(plan.wanted||[]),...(plan.sets||[]).filter(r=>r.wanted).map(r=>r.set)];
  const done=new Set();
  for(const set of sets){
    if(!set?.key||done.has(set.key))continue;done.add(set.key);
    const pieces=(set.charms||[]).map(nameOf);
    if(pieces.length<2)continue;
    const mine=owned.filter(i=>ccCharmItem(i)&&!ccGone(i)&&pieces.some(n=>ccLc(n)===ccLc(i.name)));
    const byName=new Map();
    for(const i of mine){const k=ccLc(i.name);(byName.get(k)||byName.set(k,[]).get(k)).push(i)}
    const have=new Set(byName.keys());
    const missing=pieces.filter(n=>!have.has(ccLc(n)));
    if(!missing.length)continue;
    const spares=[];
    for(const list of byName.values())if(list.length>1){
      // the worn copy (else the one with more rolled affixes) stays; the rest are spare
      const sorted=[...list].sort((a,b)=>(b.location==='equipped')-(a.location==='equipped')||(b.affixes?.length||0)-(a.affixes?.length||0));
      spares.push(...sorted.slice(1));
    }
    if(!spares.length)continue;
    const spare=spares.find(i=>i.ancestral)||spares[0];
    out.push({set,spare,missing,chance:Math.min(1,missing.length/(pieces.length-1)),recipe,
      needs:plan.next?.find(n=>n.set.key===set.key)||null});
  }
  return out;
}
