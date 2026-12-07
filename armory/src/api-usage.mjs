// Claude API spending: what reading photos with Claude has cost, and an estimate of the credit left.
//
// Anthropic's API does not tell a normal API key how much prepaid credit the account has left (the
// balance is only shown in the Console, under Billing). So the app keeps its own tally: every Claude
// answer reports the tokens it used, which this module prices with Anthropic's published per-model
// rates. The user enters the balance the Console shows (and any top-ups); "left" is that balance minus
// what the app has spent since. Spending outside this app (other tools on the same account) isn't seen,
// so the figure is an estimate and re-entering the Console balance now and then puts it right.
//
// Records live in the armory state (state.apiUsage, state.apiFunding), one record per call / per
// balance entry with its own id, so they sync record by record between devices like items do.

/** USD per million tokens, from https://platform.claude.com/docs/en/about-claude/pricing (checked PRICES_CHECKED).
 * cw5m / cw1h: cache writes (5-minute, 1-hour), cr: cache reads. long: rates once a prompt passes longAbove tokens. */
export const PRICES={
  'claude-haiku-5-5':{label:'Haiku 5.5',input:0.10,output:0.50,cw5m:0.125,cw1h:0.20,cr:0.01,longAbove:100000,long:{input:0.50,output:2.50,cw5m:0.625,cw1h:1.00,cr:0.05}},
  'claude-sonnet-5-5':{label:'Sonnet 5.5',input:2,output:10,cw5m:2.50,cw1h:4,cr:0.10},
  'claude-opus-5-5':{label:'Opus 5.5',input:4,output:20,cw5m:5,cw1h:8,cr:0.20},
};
export const PRICES_CHECKED='2026-12-07';
/** Under this much estimated credit (or this many scans left), the sidebar shows the balance as low. */
export const LOW_BALANCE_USD=1;
export const LOW_SCANS=50;

const toNum=v=>Number.isFinite(Number(v))?Number(v):0;
const round6=v=>Math.round(v*1e6)/1e6;

/** Price table for a model id as the API reports it (also accepts dated or suffixed ids). */
export function priceFor(model){
  const id=String(model||'');
  return PRICES[id]||Object.entries(PRICES).find(([k])=>id.startsWith(k))?.[1]||null;
}

/** Tokens in a Messages API usage object, split the way they are billed. */
export function usageTokens(usage){
  const u=usage||{},cc=u.cache_creation||{};
  const cacheWrite=toNum(u.cache_creation_input_tokens);
  const cw1h=toNum(cc.ephemeral_1h_input_tokens),cw5m=cc.ephemeral_5m_input_tokens!=null?toNum(cc.ephemeral_5m_input_tokens):Math.max(0,cacheWrite-cw1h);
  return {input:toNum(u.input_tokens),output:toNum(u.output_tokens),cw5m,cw1h,cr:toNum(u.cache_read_input_tokens)};
}

/** Cost in USD of one answer, or null when the model's price isn't known. */
export function usageCost(usage,model){
  const p=priceFor(model);if(!p)return null;
  const t=usageTokens(usage),prompt=t.input+t.cw5m+t.cw1h+t.cr;
  const r=p.long&&prompt>p.longAbove?{...p,...p.long}:p;
  return round6((t.input*r.input+t.output*r.output+t.cw5m*r.cw5m+t.cw1h*r.cw1h+t.cr*r.cr)/1e6);
}

const usageId=(prefix,at)=>prefix+'-'+Date.parse(at).toString(36)+'-'+Math.random().toString(36).slice(2,8);

/** A compact usage record for state.apiUsage. kind: 'item' (item photo), 'sheet' (character screen), 'test' (key check). */
export function usageRecord({usage,model,kind='item',device='',at=new Date().toISOString(),id}){
  const t=usageTokens(usage),cost=usageCost(usage,model);
  return {id:id||usageId('use',at),at,model:String(model||''),kind,device,in:t.input,out:t.output,cw:t.cw5m+t.cw1h,cr:t.cr,cost:cost??0,...(cost==null?{unpriced:true}:{})};
}

/** A funding record for state.apiFunding. kind 'balance': the Console showed this balance at `at`; 'topup': credit added. */
export function fundingRecord({amount,kind='balance',at=new Date().toISOString(),note='',id}){
  const value=Math.round(toNum(amount)*100)/100;
  if(!(value>=0)||(kind==='topup'&&value<=0))throw new Error(kind==='topup'?'Enter the amount you added, in dollars.':'Enter the balance in dollars.');
  return {id:id||usageId('fund',at),at,kind,amount:value,...(note?{note:String(note).slice(0,80)}:{})};
}

const atMs=r=>Date.parse(r?.at||'')||0;

/**
 * Totals for the sidebar and the details dialog.
 * left: the latest entered balance + top-ups after it - spending after it (null until a balance is entered).
 */
export function apiSummary(state,{now=Date.now()}={}){
  const uses=(state?.apiUsage||[]).filter(r=>r&&atMs(r)).sort((a,b)=>atMs(a)-atMs(b));
  const funding=(state?.apiFunding||[]).filter(r=>r&&atMs(r)).sort((a,b)=>atMs(a)-atMs(b));
  const sum=list=>round6(list.reduce((s,r)=>s+toNum(r.cost),0));
  const balance=[...funding].reverse().find(r=>r.kind==='balance')||null;
  const since=balance?atMs(balance):-Infinity;
  const usedSince=sum(uses.filter(r=>atMs(r)>since));
  const topups=funding.filter(r=>r.kind==='topup'&&atMs(r)>since);
  const funded=balance?round6(balance.amount+topups.reduce((s,r)=>s+toNum(r.amount),0)):null;
  const left=funded==null?null:round6(funded-usedSince);
  const scans=uses.filter(r=>r.kind!=='test');
  const recent=scans.slice(-50);
  const perScan=recent.length?sum(recent)/recent.length:null;
  const scansLeft=left!=null&&perScan>0?Math.max(0,Math.floor(left/perScan)):null;
  const day=86400000,last30=sum(uses.filter(r=>atMs(r)>now-30*day)),today=sum(uses.filter(r=>atMs(r)>now-day));
  const byModel={};
  for(const r of uses){const m=byModel[r.model]||={model:r.model,label:priceFor(r.model)?.label||r.model,calls:0,cost:0,in:0,out:0};m.calls++;m.cost=round6(m.cost+toNum(r.cost));m.in+=toNum(r.in)+toNum(r.cw)+toNum(r.cr);m.out+=toNum(r.out)}
  const status=left==null?'unset':left<=0?'out':(left<LOW_BALANCE_USD||(scansLeft!=null&&scansLeft<LOW_SCANS))?'low':'ok';
  return {usedTotal:sum(uses),usedSince,calls:uses.length,scans:scans.length,funded,left,balance,topups,perScan,scansLeft,last30,today,
    byModel:Object.values(byModel).sort((a,b)=>b.cost-a.cost),lastAt:uses.at(-1)?.at||null,unpriced:uses.filter(r=>r.unpriced).length,status};
}

/** Dollars for display: cents normally, fractions of a cent for tiny amounts. */
export function money(v){
  if(v==null||!Number.isFinite(v))return '—';
  const a=Math.abs(v),sign=v<0?'-':'';
  if(a===0)return '$0.00';
  if(a<0.01)return sign+(a*100).toFixed(a<0.001?3:2)+'¢';
  return sign+'$'+a.toFixed(2);
}
