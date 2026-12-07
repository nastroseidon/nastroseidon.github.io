// Maxroll guide/planner retrieval shared by the local server (src/import-service.mjs) and the web
// edition (runs in the browser). Only fixed Maxroll endpoints are read; readPublic(url) returns
// {text, contentType, retrievedAt}. Browsers can read the planner API and game data (CORS) but
// not guide pages, so the web edition asks for the planner link when a guide page can't be read.
import {maxrollReference,discoverMaxrollPlanners,normalizeMaxroll} from './importers/maxroll.mjs';
import {enrichMaxrollDraft} from './importers/maxroll-enrich.mjs';

export const MAXROLL_GAME_DATA='https://assets-ng.maxroll.gg/d4-tools/game/data.min.json';
export const MAXROLL_GAME_TEXT='https://assets-ng.maxroll.gg/d4-tools/game/data.enus.json';
export const MAXROLL_PLANNER_API='https://planners.maxroll.gg/profiles/load/d4/';

/**
 * Maxroll's CDN serves its game data files with a one-year cache, so the bare address kept returning
 * November's pre-season data (3.2.1) after Season 16 launched; Maxroll's own planner adds a version query.
 * Add a query that changes every day (or every call with {unique:true}) so a fresh copy is read.
 */
export function freshGameDataUrl(url,{now=new Date(),unique=false}={}){
  const u=String(url||'');
  if(!/^https:\/\/assets-ng\.maxroll\.gg\/d4-tools\/game\/data\.[a-z]+(?:\.min)?\.json$/.test(u))return u;
  return u+'?v='+(unique?now.getTime():now.toISOString().slice(0,10).replace(/-/g,''));
}

export function readJson(result){
  if(!/json/i.test(result.contentType||'')&&!/^[\s]*[\[{]/.test(result.text||''))throw new Error('Source did not return JSON.');
  return JSON.parse(result.text);
}

/** Returns null when the URL is not a Maxroll guide/planner (the caller handles other sites). */
export async function retrieveMaxroll(href,{readPublic,readDefinition=readPublic,plannerUrl=null,guideUnavailable=null}={}){
  const ref=maxrollReference(href);
  if(!ref)return null;
  let id=ref.id,profileIndex=ref.profileIndex,guide=null;const guideNotes=[];
  if(plannerUrl){const chosen=maxrollReference(plannerUrl);if(chosen?.type!=='planner')throw new Error('Use a Maxroll planner URL for the planner selection.');id=chosen.id;profileIndex=chosen.profileIndex}
  if(ref.type==='guide'&&!id){
    if(guideUnavailable)return {provider:'maxroll',needsPlannerUrl:true,warnings:[guideUnavailable]};
    try{guide=await readPublic(href)}catch(error){return {provider:'maxroll',needsPlannerUrl:true,warnings:['The guide page could not be read: '+error.message+'. Paste its planner link to retrieve structured variants.']}}
    const page=guide.text.replace(/\\\//g,'/'),candidates=discoverMaxrollPlanners(page);
    // The guide page embeds its own planner profile; when exactly one is embedded it is the guide's main build.
    const embedded=[...new Set([...page.matchAll(/"plannerProfile":\{"id":"([a-zA-Z0-9_-]{4,64})"/g)].map(m=>m[1]))];
    if(embedded.length===1){
      id=embedded[0];
      const others=candidates.filter(c=>c!==id);
      if(others.length)guideNotes.push('This guide also links '+(others.length===1?'another planner':'other planners')+' ('+others.map(o=>'https://maxroll.gg/d4/planner/'+o).join(', ')+'). The guide’s embedded main planner was imported; paste another planner link to import it separately.');
    }
    else if(candidates.length!==1)return {provider:'maxroll',needsPlannerUrl:candidates.length===0,plannerCandidates:candidates,warnings:[candidates.length?'This guide links multiple planners. Choose which planner to import.':'No planner link was discoverable in the guide response. Paste its planner link.']};
    else id=candidates[0];
  }
  const [profile,game,labels]=await Promise.all([readPublic(MAXROLL_PLANNER_API+id),readDefinition(MAXROLL_GAME_DATA),readDefinition(MAXROLL_GAME_TEXT)]);
  const draft=draftFromProfile(readJson(profile),readJson(game),readJson(labels),{url:href,profileIndex});
  draft.sources=draft.sources.map((source,index)=>({...source,retrievedAt:[profile,game,labels][index]?.retrievedAt||draft.importedAt}));
  if(guide)draft.sources.push({url:href,kind:'guide-discovery',retrievedAt:guide.retrievedAt||draft.importedAt});
  if(guideNotes.length)draft.importWarnings=[...guideNotes,...(draft.importWarnings||[])];
  return {provider:'maxroll',draft,warnings:draft.importWarnings};
}

/** Planner profile (API response shape) + game definitions → review draft. */
export function draftFromProfile(profile,gameJson,labelsJson,{url=null,profileIndex}={}){
  const draft=normalizeMaxroll(profile,gameJson,labelsJson,{url,profileIndex});
  try{enrichMaxrollDraft(draft,gameJson,labelsJson)}catch(error){draft.importWarnings=[...(draft.importWarnings||[]),'Extra decoding was skipped: '+error.message]}
  return draft;
}

/** An exported planner profile (browser extension .json): only the game definitions are read. */
export async function draftFromExportedProfile(profile,{readDefinition,url=null}){
  const [game,labels]=await Promise.all([readDefinition(MAXROLL_GAME_DATA),readDefinition(MAXROLL_GAME_TEXT)]);
  const draft=draftFromProfile(profile,readJson(game),readJson(labels),{url});
  draft.sources=[{url:url||'https://maxroll.gg/d4/planner/'+profile.id,kind:'extension-export',retrievedAt:profile.date||draft.importedAt},...draft.sources.slice(1).map((source,index)=>({...source,retrievedAt:[game,labels][index]?.retrievedAt||draft.importedAt}))];
  return draft;
}
