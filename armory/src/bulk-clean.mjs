// 0.57.0 (0.73.6: clean items are confirmed one by one, see bulkSplitClean)
// 0.57.0: is a bulk-scan read clean? A photo that read without anything to fix needs no Check step, so when every
// photo in a batch is clean the scan goes straight to the results. Anything the Verify form would flag, snap or
// refuse counts as an issue here, so the form is still shown for exactly those items.
import {catalogRarity,canonicalChoice} from './catalog-match.mjs';

/**
 * Why this read needs a person's eyes (an empty list means it is clean).
 * `entry` is a bulk entry ({scan:{item,ocr}}). `slotNames` is the map of valid slots.
 * `strictPool(item)` returns the affix names a rolled affix must come from (or null when any known affix is fine).
 */
export function bulkReadIssues(entry,{slotNames=null,strictPool=null}={}){
  const issues=[],scan=entry?.scan,it=scan?.item;
  if(!it?.name)return ['No item name was read'];
  if(scan.ocr?.claudeError)issues.push('Read on the device, not by Claude');
  if(slotNames&&!(it.slot&&slotNames[it.slot]))issues.push('Slot not read');
  if(!it.rarity||/^unknown$/i.test(it.rarity))issues.push('Rarity not read');
  else if(catalogRarity(it.rarity)&&!it.catalogMatch)issues.push('Not matched to a game '+it.rarity+' item');
  const affixes=it.affixes||[];
  if(!affixes.length)issues.push('No affixes read');
  const pool=strictPool?strictPool(it):null;
  for(const a of affixes){
    const label=a.name||'An affix';
    if(a.check)issues.push(label+': '+a.check);
    // 0.73.6: a correction that only changed capitals, spacing or punctuation ("Life on Hit" -> "Life On Hit") is not a doubt
    if(a.snappedFrom&&plain(a.snappedFrom)!==plain(a.name))issues.push(label+' was corrected from “'+a.snappedFrom+'”');
    if(!a.fixed&&!String(a.name||'').trim()){
      // An empty placeholder row is not a missing affix by itself: the catalog's affix count can include a line that was
      // read as an implicit (a Set Charm's Gold Drop Rate), which left a blank row padding the list. It only matters when
      // fewer affix lines were read than the item has (checked after the loop).
      if(a.value!=null&&a.value!=='')issues.push('An affix has no name');
      continue;
    }
    for(const k of ['value','min','max'])if(a[k]!=null&&a[k]!==''&&!Number.isFinite(Number(String(a[k]).replace(/,/g,''))))issues.push(label+': '+k+' isn’t a number');
    if(a.min!=null&&a.max!=null&&Number(a.min)>Number(a.max))issues.push(label+': range is backwards');
    if(pool?.length&&!a.fixed&&(a.kind||'base')==='base'&&a.name&&!canonicalChoice(a.name,pool))issues.push(label+' isn’t an affix this item can roll');
  }
  const expected=Number(it.catalogMatch?.affixCount)||0;
  if(expected){
    const read=affixes.filter(a=>String(a.name||'').trim()&&a.kind!=='temper'&&!(a.kind==='implicit'&&a.fixed)).length;
    if(read<expected)issues.push((expected-read)+(expected-read===1?' affix line':' affix lines')+' not read');
  }else if(affixes.some(a=>!a.fixed&&!String(a.name||'').trim()))issues.push('An affix has no name');
  return issues;
}
const plain=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'');

/** 0.73.6: split a batch into entries that can be confirmed as read and entries that need a person's eyes. */
export function bulkSplitClean(entries,options){
  const clean=[],flagged=[];
  for(const e of entries||[]){
    if(e.status!=='ready')continue;
    const issues=bulkReadIssues(e,options);
    (issues.length?flagged:clean).push({entry:e,issues});
  }
  return {clean,flagged};
}

/** True when the batch can skip the Check step: every entry is already confirmed or read cleanly, and at least one is waiting. */
export function bulkBatchClean(entries,options){
  if(!entries?.length)return false;
  let waiting=0;
  for(const e of entries){
    if(e.status==='confirmed')continue;
    if(e.status!=='ready'||bulkReadIssues(e,options).length)return false;
    waiting++;
  }
  return waiting>0;
}
