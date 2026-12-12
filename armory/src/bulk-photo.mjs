// Bulk-scan photos are kept as bytes in the page's own memory, not as the Blob/File they arrived in.
//
// 0.47.5: on iPhone, Safari keeps a Blob's data outside the page (in its networking process). When iOS
// reclaims that memory, for example while the Camera app is open for the next photo, every Blob made
// before then becomes unreadable: createImageBitmap fails at once with "An error occured reading the
// Blob argument to createImageBitmap", and so does FileReader. 0.47.4 kept the same Blob for "Read again",
// so every retry hit the same dead Blob and failed instantly. Bytes in an ArrayBuffer live in the page
// itself, and a fresh File made from them for each read is always readable.

/** Copy a photo into page memory. Returns {bytes,name,type}, or null if the photo can't be read now. */
export async function keepPhoto(blob,{name,type}={}){
  if(!blob)return null;
  try{
    const bytes=new Uint8Array(await blob.arrayBuffer());
    if(!bytes.length)return null;
    return {bytes,name:name||blob.name||'photo.jpg',type:type||blob.type||'image/jpeg'};
  }catch{return null}
}

/** A new File for one read of a kept photo, so no read ever reuses a Blob that may have gone stale. */
export function photoFile(photo,fallback=null){
  if(photo?.bytes?.length)return new File([photo.bytes],photo.name||'photo.jpg',{type:photo.type||'image/jpeg'});
  return fallback;
}

/** True for the browser errors that mean the photo's data itself could not be read (not a reading failure). */
export function isPhotoReadError(message){
  return /reading the Blob|NotReadableError|could not be read|NotFoundError.*(file|blob)/i.test(String(message||''));
}

export const LOST_PHOTO_MESSAGE='This phone let go of the photo, so it can’t be read again. Remove it and add the photo again, or enter the item by hand';

/** Size of the small picture shown in list rows and result cards (they display it at about 58 x 72 px): the long side
 *  is at most `max` px, never enlarged. The full crop (up to 1,600 px tall) is only for the Verify form and saving. */
export function smallPictureSize(width,height,max=320){
  const k=Math.min(1,max/Math.max(1,height,width));
  return {width:Math.max(1,Math.round(width*k)),height:Math.max(1,Math.round(height*k))};
}

/** True while saving/syncing the whole armory must wait: a photo is being read, or a bulk scan dialog is open and
 *  not yet saved. One sync of a 10 MB armory peaks at ~400 MB, which iPhone Safari does not survive next to a photo read. */
export function heavyWorkBlocked({photoReads=0,bulk=null,modalOpen=false}={}){
  return photoReads>0||Boolean(bulk&&(bulk.reading||(!bulk.saved&&modalOpen)));
}

/** 0.73.9: keep up to `limit()` jobs running at once. `pick()` returns the next job or null (it must mark the job taken),
 *  `work(job)` is async. The limit is asked again before every start, so it can drop to 1 while a rate limit is waited out.
 *  Resolves when nothing is left to pick and every running job has finished; a job that throws never stops the others. */
export async function runPool({pick,work,limit=()=>1,keepGoing=()=>true}){
  const active=new Set();
  while(keepGoing()){
    while(active.size<Math.max(1,limit())){
      const job=pick();if(job==null)break;
      const task=Promise.resolve().then(()=>work(job)).catch(()=>{}).finally(()=>active.delete(task));
      active.add(task);
    }
    if(!active.size)break;
    await Promise.race(active);
  }
  await Promise.allSettled([...active]);
}
