// App updates (browser + Node, pure): the web edition publishes version.json next to the app
// (scripts/build_web.mjs, from CHANGELOG.md). The home-screen app checks it and shows a banner when a
// newer version is ready, and a "what's new" note after it updates.

/** -1, 0 or 1 comparing dotted versions such as 0.17.1 and 0.18.0. */
export function compareVersions(a,b){
  const pa=String(a||'0').split('.').map(n=>parseInt(n,10)||0),pb=String(b||'0').split('.').map(n=>parseInt(n,10)||0);
  for(let i=0;i<Math.max(pa.length,pb.length);i++){const d=(pa[i]||0)-(pb[i]||0);if(d)return d>0?1:-1}
  return 0;
}

/**
 * Entries of CHANGELOG.md, newest first: "## 0.18.0 — 2026-11-28", a summary bullet, then detail bullets.
 * @returns [{version,date,summary,details:[string]}]
 */
export function parseChangelog(markdown,{limit=5}={}){
  const out=[];let cur=null;
  for(const line of String(markdown||'').split('\n')){
    const h=line.match(/^##\s+(\d+\.\d+\.\d+)\s*(?:[—–-]\s*(\S+))?/);
    if(h){if(out.length>=limit)break;cur={version:h[1],date:h[2]||null,summary:null,details:[]};out.push(cur);continue}
    if(!cur)continue;
    const b=line.match(/^-\s+(.*)$/);
    if(!b)continue;
    // "**Title:** text" bullets keep their title as plain text
    const text=b[1].replace(/\*\*(.+?)\*\*/g,'$1').replace(/`([^`]+)`/g,'$1').trim();
    if(!cur.summary)cur.summary=text;else cur.details.push(text);
  }
  return out;
}

/** What to show for an update check result: null when up to date, else the entries newer than `current`. */
export function updateInfo(remote,current){
  if(!remote?.version||compareVersions(remote.version,current)<=0)return null;
  const entries=(remote.entries||[]).filter(e=>compareVersions(e.version,current)>0);
  return {version:remote.version,date:remote.date||null,entries:entries.length?entries:[{version:remote.version,date:remote.date||null,summary:remote.summary||null,details:[]}]};
}
