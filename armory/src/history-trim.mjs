// 0.52.3: the change history kept whole copies of what it recorded: an item edit kept the item's photos before and after
// (megabytes each) and a build import kept the whole build, which is already saved in the build library. Nick's armory
// reached 28 MB, 22 MB of it history, so every save, sync and start-up on the iPhone parsed and wrote all of it.
// History only needs to say what happened; these trims keep the names and drop the copies.

/** A short stand-in for a whole saved build. */
export function buildStub(b){
  if(!b||typeof b!=='object')return b??null;
  return {id:b.id,name:b.name,classId:b.classId,updatedAt:b.updatedAt,trimmed:true};
}
/** An item copy without its photos. */
export function itemNoImages(item){
  if(!item||typeof item!=='object'||!('images' in item)||(Array.isArray(item.images)&&!item.images.length))return item;
  const {images,...rest}=item;return {...rest,images:[],imagesTrimmed:Array.isArray(images)?images.length:0};
}
/** One history entry, trimmed. Returns the same object when there is nothing to trim. */
export function trimHistoryEntry(e){
  if(!e||typeof e!=='object')return e;
  if(e.type==='item_edited'){
    const before=itemNoImages(e.before),after=itemNoImages(e.after);
    return before===e.before&&after===e.after?e:{...e,before,after};
  }
  if(e.type==='build_imported'||e.type==='build_refreshed'){
    const big=x=>x&&typeof x==='object'&&!x.trimmed&&JSON.stringify(x).length>20000;
    if(!big(e.before)&&!big(e.after))return e;
    return {...e,before:big(e.before)?buildStub(e.before):e.before,after:big(e.after)?buildStub(e.after):e.after};
  }
  return e;
}
/** Trim a whole history list. {history, changed}. */
export function trimHistory(history){
  let changed=false;
  const out=(history||[]).map(e=>{const t=trimHistoryEntry(e);if(t!==e)changed=true;return t});
  return {history:out,changed};
}
