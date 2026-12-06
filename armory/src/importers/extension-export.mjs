// Files exported by the Maxroll browser extension (Export build → .json or .md).
// The .json carries the guide's full planner data under `raw` (the same payload the Maxroll planner
// API returns in `data`), so it imports every variant, skill and Paragon board without reaching the
// planner. The .md carries the planner link, which imports the same way a pasted planner link does.

const PLANNER=/https?:\/\/(?:www\.)?maxroll\.gg\/d4\/planner\/([a-zA-Z0-9_-]{4,64})/i;
const GUIDE=/https?:\/\/(?:www\.)?maxroll\.gg\/d4\/build-guides\/[a-z0-9-]+/i;

/** True when the text looks like a file the browser extension exported. */
export function isExtensionExport(text){
  const s=String(text||'').trimStart();
  if(s.startsWith('{')){try{const d=JSON.parse(s);return Boolean(d?.raw?.profiles||d?.variants&&(d.guide||d.planner))}catch{return false}}
  return /^#\s+.+/m.test(s)&&/^(Guide|Planner):\s*https?:\/\/(www\.)?maxroll\.gg\//im.test(s);
}

/**
 * Reads an extension export. Returns
 *  { format:'json'|'md', title, guideUrl, plannerUrl, plannerId, author, profile, variantNames, text }
 * where `profile` (JSON exports only) is shaped like a planner API response for normalizeMaxroll.
 */
export function readExtensionExport(text){
  const s=String(text||'').replace(/^﻿/,'').trim();
  if(!s)throw new Error('That file is empty.');
  if(s.startsWith('{')){
    let d;try{d=JSON.parse(s)}catch{throw new Error('That .json file could not be read. Export it from the browser extension again.')}
    const plannerUrl=d.planner?.url||(d.planner?.id?'https://maxroll.gg/d4/planner/'+d.planner.id:null);
    const plannerId=d.planner?.id||plannerUrl?.match(PLANNER)?.[1]||null;
    const raw=d.raw&&Array.isArray(d.raw.profiles)&&d.raw.profiles.length?d.raw:null;
    if(!raw&&!plannerId)throw new Error('This .json file has no planner data or planner link. Export it again from the extension while the guide page is open.');
    const profile=raw?{id:plannerId||'extension-export',name:d.planner?.name||d.guide?.title||'Imported build',class:d.planner?.class||d.variants?.[0]?.class||null,date:d.planner?.updated||d.exportedAt||null,season:raw.season??null,user:d.guide?.author?{username:d.guide.author}:null,data:raw}:null;
    return {format:'json',title:d.guide?.title||d.planner?.name||null,guideUrl:d.guide?.url||null,plannerUrl,plannerId,author:d.guide?.author||null,profile,variantNames:(d.variants||[]).map(v=>v.name).filter(Boolean),text:null};
  }
  const planner=s.match(/^Planner:\s*(\S+)/im)?.[1]?.match(PLANNER)||s.match(PLANNER);
  const guideUrl=s.match(/^Guide:\s*(\S+)/im)?.[1]?.match(GUIDE)?.[0]||s.match(GUIDE)?.[0]||null;
  const title=s.match(/^#\s+(.+)$/m)?.[1]?.trim()||null;
  const author=s.match(/^Guide:.*\(by ([^)]+)\)/im)?.[1]?.trim()||null;
  const variantNames=[...s.matchAll(/^##\s+(.+)$/gm)].map(m=>m[1].trim());
  return {format:'md',title,guideUrl,plannerUrl:planner?'https://maxroll.gg/d4/planner/'+planner[1]:null,plannerId:planner?.[1]||null,author,profile:null,variantNames,text:s};
}
