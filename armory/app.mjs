import {reconcileEquipment,cloneState,cloneStateSharingBuilds,applyPlannerAffixWeights,upgradeImportedTarget,commitBuildImport,effectiveBuild,assessProgression,saveVariant,activateVariant,itemUses,rolloverSeason,reviewWithdrawal,transferWithdrawal,createStore,createCharacter,editCharacter,stashKey,sharedStashItems,duplicateCharacter,archiveCharacter,deleteCharacter,addBuild,addItem,equipItem,unequipItem,switchBuild,scoreItem,priorityQueue,compatibleCharacters,stageGuideImport,applyGuideReview,diffBuild,rollPercent,affixPlan,importArmory} from './src/core.mjs';
import {parseGuideText,parseItemText} from './src/extract.mjs';
import {parseTooltip,extractTooltip} from './src/item-ocr.mjs';
import {APP_VERSION} from './src/version.mjs';
import {affixNameMatch,gradeItem,improvementPlan,recommendation,aspectMatch,upgradeVerdict,upgradeCheck,UPGRADE_LABEL,itemPotential,isTalismanItem,scoreOutOf,outOfLabel,outOfTitle} from './src/item-grade.mjs';
import {characterScore,variantAdvice} from './src/character-score.mjs';
import {howToGet,nextStep,nextTargetFor,equippedMatches,catalogEntry} from './src/acquisition.mjs';
import {githubClient,runSync} from './src/sync.mjs';
import {seasonFor,unavailableReason,seasonImpact,diffSize} from './src/season.mjs';
import {SEASON_RULES} from './src/season-rules.mjs';
import {changeAlerts,dataFreshness,noteStatus,changeKey,changesBannerDue} from './src/change-alerts.mjs';
import {codexFor,setCodexUnlocked,aspectLedgerStatus,recordAspectSalvage,codexRealm,codexInRealm} from './src/codex.mjs';
import {farmingGuide} from './src/farming.mjs';
import {stashScan,bestUses,ownedCandidates} from './src/stash-scan.mjs';
import {tidyStash,isNoValue} from './src/stash-tidy.mjs';
import {craftTargets,stashRoles,roleCounts,ROLE_LABEL} from './src/stash-roles.mjs';
import {STASH_SORTS,normalizeStashSort,normalizeStashGroup,groupByName,sortStashItems,groupByType,groupByFavorite,isFavorite,sortByTypeThenGrade,groupCharmsBySet,charmNameParts,typeFamily,normalizeCollapsedTypes,toggleCollapsedType,setStashSortCatalog} from './src/stash-sort.mjs';
import {kcActive,kcSlotKept,kcFilterUpgrades,kcRecord,kcAdd,kcRemove} from './src/kept-choices.mjs';
import {isEmptyArmory,armoryCounts,recoveryCopy,shouldUpdateRecovery,startupDecision,retryRead,RECOVERY_KEY,WRITE_ATTEMPTS} from './src/storage-guard.mjs';
import {stashCapacity,openTab,futureStageFits,futureStageNames,triageItems,sortTriage,triageSummary,describeStat,generalValue,GENERAL_KEEP_AT,GENERAL_POTENTIAL_AT,GOOD_AT,POTENTIAL_AT,WORTH_SWAP_AT,STASH_CAPACITY,TAB_SIZE,NEAR_FULL_AT,BATCH_SIZE} from './src/stash-triage.mjs';
import {recordCraft,undoLastCraft,uncheckCraft,markEnchanted,mergeEditedAffixes,manualConflicts,keepManualEntries,enchantedAffix,enchantable,craftLogLines,craftValueText,CRAFT_KINDS,MAX_TEMPERS} from './src/crafting-log.mjs';
import {findUpgradeMatches,isSameItem,upgradeConfidence,describeItemChanges,applyItemUpgrade,revertItemUpgrade,removeItems,restoreItems,purgeRemoved,MATCH_STRONG,noteFormerName,formerNameList} from './src/item-match.mjs';
import {assignEquipSlots,isEquippedOn,wornItems,sameTypeItems,equipTargets} from './src/equip-plan.mjs';
import {uniqueCharmRoutes,setCharmRerolls} from './src/charm-cube.mjs';
import {talismanLimits,limitTalisman,sealSetTier,charmSlotsFor,talismanSummary,nextSealHint,SEAL_CHOICES,setAspectStatus,TAL_HORADRIC_RULES,talSetHoradricRule,talGetHoradricRule,talIdentityText,talLabel,talAssignCopyNumbers,talSameName,talIsTalismanSlot,talCharmPlan,talScanAdvice,talPlanSlots,talSameNameWorn,talCharmValue,talSetOf} from './src/talisman.mjs';
import {limitRings,ringTargetSlot} from './src/ring-pair.mjs';
import {limitSetCount,setCountSuggestions,setCountOf} from './src/set-count.mjs';
import {handsOf,weaponHands,limitHands,handsSummary,HAND_CHOICES,HAND_SLOT_ART} from './src/weapon-hands.mjs';
import {exportCharacter,exportGearAndStash,importCharacter,detectFile,encodeBuildLink,decodeBuildLink,buildToDraft,shareableBuild} from './src/share.mjs';
import {compareVersions,updateInfo} from './src/updates.mjs';
import {importSavedGuide} from './src/importers/guide-pages.mjs';
import {isExtensionExport,readExtensionExport} from './src/importers/extension-export.mjs';
import {usageRecord} from './src/api-usage.mjs';
import {trimHistory,trimHistoryEntry} from './src/history-trim.mjs';
import {keepPhoto,photoFile,isPhotoReadError,smallPictureSize,heavyWorkBlocked,runPool,LOST_PHOTO_MESSAGE} from './src/bulk-photo.mjs';
import {bulkSplitClean} from './src/bulk-clean.mjs';
import {affixRangeFor,powerRangeFor,fillBlankRanges,searchItems,legendaryNameHint,scanClassFor,matchItemName,identifyItem,catalogRarity,applyCatalogItem,affixChoices,allAffixChoices,filterChoices,canonicalChoice,resolveTypeName,typesForSlot,typeByName,snapToTypePool,setAspectChoices,matchSetAspect,normalizeSetAspect,codexAspectName,imprintedItemName} from './src/catalog-match.mjs';
import {shouldCloseOnBackdrop} from './src/modal-dismiss.mjs';

const $=id=>document.getElementById(id);
// Editions: 'server' (local Node server on the Mac), 'portable' (single file, no server), 'web' (GitHub Pages / home screen app)
const EDITION=location.protocol==='file:'?'portable':document.querySelector('meta[name="armory-edition"]')?.content||'server';
const ON_SERVER=EDITION==='server',ON_WEB=EDITION==='web';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Charms and Seals: "Fervor of Survival #2" plus its base affixes, so copies with the same name can be told apart (0.40.0)
const tname=i=>i?talLabel(i,state?.items||[]):'';
const formerHtml=i=>{const f=formerNameList(i);return f.length?'<small class="formername">Formerly '+esc(f.slice(0,2).join(', '))+(f.length>2?' +'+(f.length-2)+' more':'')+'</small>':''};
const tid=(i,cls='itemid')=>{const t=talIdentityText(i);return t?'<small class="'+cls+'">'+esc(t)+'</small>':''};
const tfull=i=>{const t=talIdentityText(i);return tname(i)+(t?' ('+t+')':'')};
const fmt=value=>value===null||value===undefined||value===''?'Not captured':typeof value==='number'?value.toLocaleString():String(value);
const glyphs={necromancer:'☠',barbarian:'⚒',druid:'❋',rogue:'✣',sorcerer:'✦',spiritborn:'♜',paladin:'✝',warlock:'◆'};
const slotNames={helm:'Helm',chest:'Chest Armor',gloves:'Gloves',pants:'Pants',boots:'Boots',weapon:'Weapon',offhand:'Offhand',amulet:'Amulet',ring1:'Ring 1',ring2:'Ring 2',seal:'Seal',charm1:'Charm 1',charm2:'Charm 2',charm3:'Charm 3',charm4:'Charm 4',charm5:'Charm 5',charm6:'Charm 6',slot_8:'Bludgeoning Weapon',slot_9:'Slashing Weapon',slot_10:'Ranged Weapon',slot_11:'Dual-Wield Main Hand',slot_12:'Dual-Wield Off Hand'};
const statNames={level:'Level',paragon:'Paragon',gold:'Gold',weaponDamage:'Weapon Damage',toughness:'Toughness',intelligence:'Intelligence',strength:'Strength',willpower:'Willpower',dexterity:'Dexterity',maxLife:'Maximum Life',armor:'Armor',resistances:'Resistances',criticalStrikeChance:'Critical Strike Chance',criticalStrikeDamage:'Critical Strike Damage',attackSpeed:'Attack Speed',maxEssence:'Maximum Essence',essencePerSecond:'Essence / Second',resourceCostReduction:'Resource Cost Reduction',bloodWaveRank:'Blood Wave Rank'};
const dbName='sanctuary-armory-v2';
let initialSeed,state,view='home',selectedId=null,homeSearch='',homeFilter='all',homeSort='updated',showArchived=false,stashPool=null;
function db(){return new Promise((resolve,reject)=>{const request=indexedDB.open(dbName,1);request.onupgradeneeded=()=>request.result.createObjectStore('app');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
async function dbGet(key='state'){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('app','readonly');const r=tx.objectStore('app').get(key);r.onsuccess=()=>{d.close();resolve(r.result)};r.onerror=()=>{d.close();reject(r.error)}})}
async function dbPutOnce(value,key){const d=await db();return new Promise((resolve,reject)=>{let tx;const fail=e=>{try{d.close()}catch{}reject(e||new Error('IndexedDB write failed'))};try{tx=d.transaction('app','readwrite');tx.objectStore('app').put(value,key)}catch(e){fail(e);return}tx.oncomplete=()=>{d.close();resolve()};tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error)})}
// Safari sometimes answers "An internal error was encountered in the Indexed Database server" (often after the app was in the
// background). A fresh connection a moment later usually works, so writes are retried like reads (src/storage-guard.mjs).
async function dbPut(value,key='state'){const r=await retryRead(()=>dbPutOnce(value,key),{attempts:WRITE_ATTEMPTS});if(!r.ok)throw r.error;}
let stateVersion=0;
// storageLocked: the saved armory couldn't be read, so nothing may be written until the app is reopened
// (src/storage-guard.mjs). recoveryHasData: the photo-free recovery copy holds an armory with data.
let lastSaveOk=true,storageLocked=false,recoveryHasData=false,recoveryTimer=null,saveRun=null,saveAgain=false;
async function save(){
  if(storageLocked||!state){toast('Not saved: your saved armory couldn’t be opened. Close the app completely and open it again.');return false}
  stateVersion++;
  talAssignCopyNumbers(state.items||[]);
  // One write at a time: quick taps (Codex ticks) queue one more write of the newest state instead of racing.
  if(saveRun){saveAgain=true;return saveRun}
  saveRun=(async()=>{do{saveAgain=false;lastSaveOk=true;try{trail('save: writing to storage');await dbPut(state);scheduleRecoveryCopy()}catch(e){lastSaveOk=false;toast('Storage failed, this change wasn’t saved ('+(e?.message||'unknown error')+'). Close the app completely and open it again; your earlier data is still on this device.')}}while(saveAgain);saveRun=null})();
  await saveRun;
  scheduleSync();
  return lastSaveOk;
}
function scheduleRecoveryCopy(ms=3000){clearTimeout(recoveryTimer);recoveryTimer=setTimeout(writeRecoveryCopy,ms)}
async function writeRecoveryCopy(){
  if(storageLocked||!state)return;
  if(scanBusy()){scheduleRecoveryCopy(5000);return}
  trail('recovery copy');
  if(!shouldUpdateRecovery(state,recoveryHasData?{characters:[1]}:null))return;   // never replace a copy that has data with an empty armory
  try{await dbPut(recoveryCopy(state),RECOVERY_KEY);recoveryHasData=!isEmptyArmory(state)}catch{}
}

// ----- Optional sync with the user's private GitHub repository (src/sync.mjs). The token stays on this device.
const SYNC_KEY='sanctuaryArmory.sync';
function syncConfig(){try{return JSON.parse(localStorage.getItem(SYNC_KEY)||'null')}catch{return null}}
function setSyncConfig(c){try{if(c)localStorage.setItem(SYNC_KEY,JSON.stringify(c));else localStorage.removeItem(SYNC_KEY)}catch{toast('This browser won’t store settings (private browsing?). Sync can’t stay connected.')}}
function deviceName(){const ua=navigator.userAgent;return /iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Macintosh/.test(ua)?'Mac':/Windows/.test(ua)?'Windows PC':/Android/.test(ua)?'Android':'Browser'}
const ago=t=>{if(!t)return 'never';const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':new Date(t).toLocaleDateString()};
function showSyncStatus(text,cls=''){const el=$('syncStatus');if(!el)return;const c=syncConfig();el.className='syncstatus '+cls;el.textContent=text||(c?.token?(c.lastError?'Sync problem · tap Sync':'Synced '+ago(c.lastSyncAt)):'Not synced · this device only');const badge=document.querySelector('.localbadge');if(badge)badge.textContent=c?.token?'● SYNCED':'● LOCAL'}
let syncRun=null,syncTimer=null,syncAgain=false,lastAutoSync=0,renderAfterModal=false;
function scheduleSync(ms=4000){if(!syncConfig()?.token)return;clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncNow({quiet:true}),ms)}
async function syncNow({quiet=false}={}){
  const cfg=syncConfig();if(!cfg?.token||storageLocked||restorePending||!state)return null;
  if(quiet&&scanBusy()){scheduleSync(5000);return null}   // never during a photo read or an open scan dialog
  if(syncRun){syncAgain=true;return syncRun}
  syncRun=(async()=>{
    const startedVersion=stateVersion,startedState=state;
    try{
      const base=await dbGet('syncBase').catch(()=>null)||null;
      const pristine=!state.characters?.length&&!state.items?.length&&!state.builds?.length;
      showSyncStatus('Syncing…','busy');
      const opts={client:githubClient(cfg),local:state,base,device:cfg.device||deviceName(),prefer:base?'local':pristine?'remote':'local',onStep:t=>{trail('sync: '+t);showSyncStatus(t,'busy')}};
      let r;
      try{r=await runSync(opts)}
      catch(error){
        if(error.code!=='SYNC_SHRINK')throw error;
        // This device has lost most of what GitHub holds: never push that without asking
        const d=error.detail;
        const removeToo=confirm('This device has far less than your GitHub copy ('+d.after+' saved records here, '+d.before+' on GitHub). Something may have cleared this device.\n\nCancel (recommended): bring everything back to this device from GitHub.\nOK: also delete those '+(d.before-d.after)+' records from GitHub.');
        r=removeToo?await runSync({...opts,allowShrink:true}):await runSync({...opts,base:null,prefer:'remote'});
      }
      if(stateVersion===startedVersion&&state===startedState){
        if(r.pulled){state=r.state;await dbPut(state);if($('modal').open)renderAfterModal=true;else render()}
        await dbPut(r.base,'syncBase');
      }else syncAgain=true;   // edited while syncing: merge again with the old base so nothing is lost
      setSyncConfig({...syncConfig(),lastSyncAt:Date.now(),lastError:null});showSyncStatus();
      if(r.conflicts.length)toast('Synced. '+r.conflicts.length+' record'+(r.conflicts.length>1?'s were':' was')+' changed on both devices; the newer edit was kept.');
      else if(!quiet)toast(r.pulled?'Synced: changes from your other devices are in.':'Synced. Everything is up to date.');
      return r;
    }catch(error){
      setSyncConfig({...syncConfig(),lastError:error.message});showSyncStatus('Sync problem · tap Sync','error');
      if(!quiet)toast('Sync failed: '+error.message);return null;
    }finally{syncRun=null;if(syncAgain){syncAgain=false;scheduleSync(1500)}}
  })();
  return syncRun;
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkForUpdate()});
window.addEventListener('hashchange',()=>openShareLink());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastAutoSync>60000){lastAutoSync=Date.now();syncNow({quiet:true})}});
function syncDialog(){
  const c=syncConfig()||{};
  openModal('Sync across devices','PRIVATE GITHUB REPOSITORY','<p>Keep characters, builds and items the same on your iPhone and computer. Everything is stored in a <strong>private repository you own</strong>; the app talks to GitHub directly and nothing goes anywhere else. Each device keeps its own copy and works offline; changes merge record by record when it syncs.</p>'
    +(c.token?'<div class="notice">Connected to <strong>'+esc(c.owner+'/'+c.repo)+'</strong> as “'+esc(c.device||deviceName())+'”. Last sync: '+esc(ago(c.lastSyncAt))+(c.lastError?'<br>Last problem: '+esc(c.lastError):'')+'</div>':'')
    +'<details class="sectionbox"'+(c.token?'':' open')+'><summary>One-time setup (about 3 minutes)</summary><ol class="steps">'
    +'<li>On GitHub, <a href="https://github.com/new" target="_blank" rel="noopener">create a repository</a> named e.g. <code>armory-data</code>. Choose <strong>Private</strong>. Leave it empty.</li>'
    +'<li>Create a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">fine-grained token</a>: name it “Sanctuary Armory sync”, pick an expiration, <em>Repository access → Only select repositories →</em> your data repository, <em>Permissions → Repository permissions → Contents → Read and write</em>. Generate and copy it.</li>'
    +'<li>Enter the repository and token below on each device (computer and iPhone). Start with the device that has your data.</li></ol>'
    +'<p class="muted small">The token is stored only in this browser, can only touch that one repository, and you can revoke it on GitHub at any time. Don’t paste it anywhere else.</p></details>'
    +'<form id="syncForm" class="sectionbox" autocomplete="off">'+field('Data repository (owner/name)','repo',c.owner?c.owner+'/'+c.repo:'')+'<label class="field"><span class="fieldlabel">Token'+(c.token?' (saved · leave blank to keep)':'')+'</span><input name="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></label>'+field('This device’s name','device',c.device||deviceName())
    +'<div class="toolbar"><button type="submit" class="primary">'+(c.token?'Save &amp; sync now':'Connect &amp; sync')+'</button>'+(c.token?'<button type="button" class="secondary" id="syncNowBtn">Sync now</button><button type="button" class="danger" id="syncDisconnect">Disconnect this device</button>':'')+'</div></form>');
  const f=$('syncForm');
  f.onsubmit=async e=>{
    e.preventDefault();
    const [owner,repo]=f.elements.repo.value.trim().replace(/^https:\/\/github\.com\//,'').replace(/\.git$/,'').split('/');
    const token=f.elements.token.value.trim()||c.token;
    if(!owner||!repo||!token){toast('Enter owner/name and the token.');return}
    if(/^gh[pousr]_|^github_pat_/.test(token)===false&&!c.token){if(!confirm('That doesn’t look like a GitHub token. Use it anyway?'))return}
    const changedRepo=c.owner!==owner||c.repo!==repo;
    setSyncConfig({...c,owner,repo,token,device:f.elements.device.value.trim()||deviceName(),lastError:null,...(changedRepo?{lastSyncAt:null}:{})});
    if(changedRepo)await dbPut(null,'syncBase');
    closeModal();const r=await syncNow();if(r)toast(r.pulled?'Connected. Your data from GitHub is on this device now.':'Connected. This device’s data is saved to GitHub.');
  };
  $('syncNowBtn')?.addEventListener('click',()=>{closeModal();syncNow()});
  $('syncDisconnect')?.addEventListener('click',async()=>{if(!confirm('Remove the token from this device? Your data stays here and on GitHub.'))return;setSyncConfig(null);await dbPut(null,'syncBase');closeModal();showSyncStatus();toast('This device is no longer syncing.')});
}
// ----- Crash trail (0.73.2). iPhone Safari can drop the page with no message. The step the app is on is kept in
// localStorage; if the next start finds the app did not close normally, it says which step it died on. Script errors
// that would otherwise leave a frozen screen are shown in a red panel instead.
const TRAIL_KEY='sanctuaryArmory.trail';
function trail(step){try{localStorage.setItem(TRAIL_KEY,JSON.stringify({step,at:Date.now(),v:APP_VERSION,open:true}))}catch{}}
function trailDone(){try{const t=JSON.parse(localStorage.getItem(TRAIL_KEY)||'null');if(t){t.open=false;localStorage.setItem(TRAIL_KEY,JSON.stringify(t))}}catch{}}
function showFault(title,detail){
  try{
    let p=document.getElementById('faultPanel');
    if(!p){p=document.createElement('div');p.id='faultPanel';p.setAttribute('role','alert');p.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#5a1414;color:#fff;border:1px solid #ff6a6a;border-radius:8px;padding:10px 12px;font:13px/1.4 system-ui;max-height:45vh;overflow:auto';document.body.appendChild(p)}
    p.innerHTML='<strong>'+esc(title)+'</strong><div style="white-space:pre-wrap;word-break:break-word;margin-top:4px">'+esc(String(detail||'').slice(0,700))+'</div><button type="button" style="margin-top:6px" onclick="this.parentNode.remove()">Close</button>';
  }catch{}
}
window.addEventListener('error',e=>{showFault('Something broke ('+(APP_VERSION)+')',(e.message||'')+'\n'+String(e.error?.stack||'').split('\n').slice(0,4).join('\n'));try{localStorage.setItem('sanctuaryArmory.lastError',JSON.stringify({at:Date.now(),msg:e.message,step:JSON.parse(localStorage.getItem(TRAIL_KEY)||'{}').step}))}catch{}});
window.addEventListener('unhandledrejection',e=>{const r=e.reason;showFault('Something failed ('+(APP_VERSION)+')',(r?.message||String(r))+'\n'+String(r?.stack||'').split('\n').slice(0,4).join('\n'))});
window.addEventListener('pagehide',trailDone);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')trailDone()});   // sent to the background: a later kill by iOS is not a crash
// 0.73.3: saving and syncing the armory is heavy. Nick's synced armory is about 10 MB (builds are 9 MB of it) and one
// sync peaks at roughly 400 MB of memory (measured in Node with his real data). Run during a photo read, that is
// what made iPhone Safari drop the page ("It was at: bulk: reading photo 2"). So the periodic save/sync waits
// until no photo is being read and no scan dialog is open.
let photoReads=0;
// One-time clean-up of the photos already saved (see itemPictures): each is replaced by one small picture. The full-size
// originals stay in the GitHub data repository (old image files and history), so nothing is lost for good.
async function shrinkOldPhotos(){
  if(!state||storageLocked||state.photoShrinkRevision>=1)return;
  if(scanBusy()||syncRun){setTimeout(shrinkOldPhotos,10000);return}
  const big=x=>typeof x==='string'&&x.startsWith('data:image/')&&x.length>PICTURE_BYTES;
  const jobs=state.items.filter(i=>Array.isArray(i.images)&&i.images.some(big));
  let before=0,after=0,n=0;
  for(const item of jobs){
    if(scanBusy()){setTimeout(shrinkOldPhotos,10000);return}
    trail('shrinking old photos: '+(n+1)+' of '+jobs.length);
    const keep=item.images.filter(x=>!big(x)),first=item.images.find(big);
    const small=await shrinkDataURL(first,PICTURE_SIDE,PICTURE_QUALITY);
    if(small&&small.length<first.length){before+=item.images.filter(big).reduce((t,x)=>t+x.length,0);after+=small.length;item.images=[small,...keep];n++}
    await new Promise(r=>setTimeout(r,25));   // let go of this photo's pixels before the next
  }
  state.photoShrinkRevision=1;
  await save();
  if(n)toast('Shrank '+n+' saved photos from '+Math.round(before*.75/1e6)+' MB to '+Math.round(after*.75/1e6)+' MB. Your armory is lighter and faster.');
  trail('idle');
}
function scanBusy(){return heavyWorkBlocked({photoReads,bulk,modalOpen:Boolean($('modal')?.open)})}
let toastTimer=null;
// undo: {label, run} adds a button to the toast (Undo after a removal or an item update)
function toast(message,undo=null){
  const t=$('toast');t.textContent=message;
  if(undo){const b=document.createElement('button');b.type='button';b.className='toastundo';b.textContent=undo.label||'Undo';b.onclick=async()=>{t.classList.remove('show');try{await undo.run()}catch(e){toast(e.message)}};t.append(' ',b)}
  t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),undo?10000:4500);
}
function char(){return state.characters.find(c=>c.id===selectedId)||state.characters[0]||null}
function statEntries(c,b){
  const custom=state.settings?.statLabels?.[c.classId];
  if(custom)return Object.entries({...statNames,...custom}).filter(([key])=>key==='bloodWaveRank'?Boolean(b?.trackedStats?.includes(key)):!['maxEssence','essencePerSecond'].includes(key)||key in custom);
  return Object.entries(statNames).filter(([key])=>key==='bloodWaveRank'?Boolean(b?.trackedStats?.includes(key)):['maxEssence','essencePerSecond'].includes(key)?c.classId==='necromancer':true);
}
// The active variant, with Charm targets past the equipped Seal's slots moved to lockedSlots (src/talisman.mjs)
function talLimits(c){return c?talismanLimits(c,state.items):null}
// …and the offhand target locked while the character wields a two-handed weapon (src/weapon-hands.mjs)
// Codex of Power for one character: its own build's aspects, unlocks shared across the account
function codexOf(c){return c?codexFor({codex:state.codex||[],character:c,build:build(c),characters:state.characters}):[]}
// Best roll per aspect (0.55.0): what salvaging a scanned item would do to the Codex, and the record when it is salvaged
function aspectLedger(item){
  const name=codexAspectName(item,itemCatalog);
  return name?aspectLedgerStatus({codex:codexInRealm(state.codex||[],codexRealm(char()),state.characters),name,power:item.power,icon:item.power?.codexIcon||null}):null;
}
function aspectLedgerHtml(item){
  const st=aspectLedger(item);if(!st||!st.text)return '';
  return '<p class="codexnote small '+(st.teaches?'learns':'')+'"><strong>Codex of Power'+(st.teaches?' · learn this':'')+':</strong> '+esc(st.text)+'</p>';
}
function learnAspect(item,{at=new Date().toISOString(),realm=codexRealm(char())}={}){
  const name=codexAspectName(item,itemCatalog);if(!name)return null;
  state.codex||=[];
  const r=recordAspectSalvage(state.codex,{name,item,icon:item.power?.codexIcon||null,characterId:char()?.id||null,at,realm,characters:state.characters});
  return r.learned?{name,status:r.status}:null;
}
function build(c=char()){const b=effectiveBuild(savedBuild(c));return b&&c?limitRings(limitSetCount(limitHands(limitTalisman(b,talLimits(c)),c,state.items,itemCatalog),c,state.items,itemCatalog,{characters:state.characters}),c,state.items):b}
function poolLabel(record){return record?.realm==='eternal'?'Eternal':record?.realm==='seasonal'?'Seasonal · Season '+(record.season||'unassigned'):'Character type unassigned'}
function selectedStash(){
  const key=stashPool||stashKey(char())||'eternal';
  return key==='eternal'?{realm:'eternal',season:null}:{realm:'seasonal',season:key.slice(9)};
}
function targetSlot(b,slot){return b?.slots?.[slot]?slot:slot?.startsWith('charm')?'charms':slot}
// A ring that isn't worn is judged against the build's ring target that fits it best (src/ring-pair.mjs), not blindly ring 1
function itemTargetSlot(b,c,item,slot){const k=targetSlot(b,slot);return item&&!Object.values(c?.equipment||{}).includes(item.id)?ringTargetSlot(b?.slots,item,k):k}
function itemFor(c,slot){return state.items.find(i=>i.id===c?.equipment?.[slot])||null}
function activeTargets(b){return Object.entries(b?.slots||{}).filter(([slot])=>slot!=='charms')}
function completion(c){const b=build(c),q=priorityQueue(b,c.equipment,state.items);return q.length?Math.round(100*q.filter(x=>x.status==='ready').length/q.length):0}
// Build fit for the whole character, on the item grade's 0-100 scale, plus move up / stay / drop back advice
function charFit(c){const b=savedBuild(c);return {fit:b?characterScore(b,c,state.items,null,{catalog:itemCatalog}):null,advice:b?variantAdvice(b,c,state.items,{catalog:itemCatalog}):null,b}}
const verdictLabel={up:'Move up',stay:'Stay',down:'Drop back'};
function fitBadge(fit,label){return '<div class="fitbadge"><strong class="'+scoreBand(fit?.score)+'">'+(fit?.score??'—')+'<span>/100</span></strong><small>'+esc(label)+'</small></div>'}
function fitPanel(c){
  const {fit,advice,b}=charFit(c);if(!fit)return '';
  const comps=fit.components.map(x=>'<li><span>'+esc(x.label)+'</span><span>'+esc(x.detail)+'</span></li>').join('');
  const chips=advice?'<div class="variantchips">'+advice.scores.map(s=>{const cur=s.variant.id===advice.current.variant.id;return '<span class="vchip'+(cur?' on':'')+'"'+(cur?' title="Current variant"':'')+'><small>'+esc(s.variant.name)+'</small><b class="'+scoreBand(s.score)+'">'+(s.score??'—')+'</b></span>'}).join('')+'</div>':'';
  const target=advice?.verdict==='up'?advice.next:advice?.verdict==='down'?advice.previous:null;
  const adviceHtml=advice?'<div class="fitadvice"><div class="eyebrow">VARIANT CHECK</div><div class="fithead"><span class="pill verdict v-'+advice.verdict+'">'+verdictLabel[advice.verdict]+'</span><strong>'+esc(advice.headline)+'</strong><button type="button" class="fittoggle" data-action="fit-toggle" aria-expanded="false">Why?</button></div><div class="fitmore"><ul class="fitwhy">'+advice.reasons.map(r=>'<li>'+esc(r)+'</li>').join('')+'</ul>'+chips+'</div><div class="toolbar">'+(target?button('Switch to '+target.variant.name,'use-variant',b.id+'::'+target.variant.id,'primary'):'')+button('View Variants','open-progression',b.id,'quiet')+'</div></div>':'';
  return '<section class="fitstrip"><div class="fitscore"><div class="eyebrow">BUILD FIT</div>'+fitBadge(fit,'against '+(fit.variant?.name||b.name))+'<ul class="fitparts fitmore">'+comps+'</ul></div>'+adviceHtml+'</section>';
}
// Season check: build targets and equipped items the character's season (or the next one) doesn't have
const shortDate=iso=>{const d=new Date(iso+'T00:00:00');return isNaN(d)?iso:d.toLocaleDateString(undefined,{month:'short',day:'numeric'})};
function seasonPanel(c){
  const impact=seasonImpact({rules:SEASON_RULES,character:c,build:build(c),items:state.items,catalog:itemCatalog});
  // Once the season has started and nothing in the build is removed, there is nothing to warn about: no banner.
  // It comes back by itself before the next season starts, or when a build item is affected.
  if(!impact||(!impact.affected.length&&!(impact.upcoming&&impact.daysToStart>0)))return '';
  const when=impact.upcoming?(impact.daysToStart>0?'starts '+shortDate(impact.starts)+' · in '+impact.daysToStart+' day'+(impact.daysToStart===1?'':'s'):'started '+shortDate(impact.starts)):'your season';
  const n=impact.affected.length;
  const headline=n?n+' build item'+(n===1?'':'s')+' won’t be in Season '+impact.season:'Nothing in this build is removed in Season '+impact.season;
  const whereLabel={target:'Build target',equipped:'Equipped',both:'Equipped and build target'};
  const reasons=[...new Set(impact.affected.map(a=>a.reason))],shared=reasons.length===1?reasons[0]:null;
  const rows=impact.affected.map(a=>'<li><div class="seasonitem"><strong>'+esc(slotNames[a.slot]||a.slot)+': '+esc(a.name)+'</strong><span class="pill bad">'+esc(whereLabel[a.where])+'</span></div>'+(shared?'':'<p>'+esc(a.reason)+'</p>')+(a.alternatives.length?'<details class="seasonalts"><summary>'+a.alternatives.length+' uniques for this slot in the game data</summary><ul>'+a.alternatives.map(x=>'<li><strong>'+esc(x.name)+'</strong> <small>'+esc(x.rarity+' '+x.typeName)+'</small>'+(x.power?'<p>'+esc(x.power)+'</p>':'')+'</li>').join('')+'</ul></details>':'')+'</li>').join('');
  const changes=itemCatalog?.changes,count=diffSize(changes);
  const data=itemCatalog?'<p class="muted small">Item data: game data '+esc(itemCatalog.gameDataVersion||'?')+(itemCatalog.rangePower?' · affix ranges at item power '+esc(itemCatalog.rangePower):'')+(count?' · '+count+' changes from '+esc(changes.from||'the previous data'):'')+'.</p>'+freshnessHtml(c,true):'';
  const noteSeason={season:impact.season,starts:impact.starts};
  const noteLi=x=>{const n=typeof x==='string'?{text:x}:x,st=noteStatus(n,noteSeason);return '<li>'+(st.status==='unconfirmed'?'<span class="pill unconf" title="'+esc(st.detail)+'">'+esc(st.label)+'</span> ':'')+esc(n.text)+'</li>'};
  const hasPtr=impact.notes.some(x=>noteStatus(x,noteSeason).status==='unconfirmed');
  const sources=impact.sources.length?'<p class="small">Sources: '+impact.sources.map(x=>sourceAnchor(x.url,x.label)).join(' · ')+'</p>':'';
  return '<section class="seasonstrip'+(n?' alert':'')+'"><details'+(n?' open':'')+'><summary><span class="eyebrow">SEASON '+esc(impact.season)+' · '+esc(impact.name||'')+' · '+esc(when)+'</span><strong>'+esc(headline)+'</strong></summary>'+(shared?'<p class="seasonreason">'+esc(shared)+'</p>':'')+(rows?'<ul class="seasonlist">'+rows+'</ul>':'')+(impact.notes.length?'<h3 class="listgroup">Other changes this season</h3><ul class="seasonnotes">'+impact.notes.map(noteLi).join('')+'</ul>'+(hasPtr?'<p class="muted small">Numbers marked unconfirmed come from test-server (PTR) notes and can change before launch.</p>':''):'')+'<div class="toolbar">'+button('What changed for '+c.name,'what-changed',c.id,'secondary')+'</div>'+sources+data+'</details></section>';
}

// ----- What changed after a data refresh (catalog diff + season notes), flagged against the player's own things
const SEEN_KEY='sanctuaryArmory.seenChanges';
function currentChangeKey(){return changeKey({catalog:itemCatalog,rules:SEASON_RULES})}
function changesSeen(){try{return localStorage.getItem(SEEN_KEY)===currentChangeKey()}catch{return false}}
function markChangesSeen(){try{localStorage.setItem(SEEN_KEY,currentChangeKey())}catch{}}
function alertsFor(c){
  const changes=itemCatalog?.changes&&diffSize(itemCatalog.changes)?itemCatalog.changes:null;
  return changeAlerts({changes,season:seasonFor(SEASON_RULES,c),character:c,build:build(c),items:state.items,codex:codexOf(c)});
}
const changeKindLabel={removed:'Removed',nerf:'Nerfed',buff:'Buffed',changed:'Changed',added:'New'};
const changeKindCls={removed:'bad',nerf:'bad',buff:'good',changed:'',added:'prov'};
const changeWhereLabel={equipped:'Equipped',target:'Build target',skill:'Skill',stash:'In your stash',codex:'In your Codex',class:'Your class'};
function changeWhereHtml(a){
  const seen=new Set(),chips=[];
  for(const w of a.where){
    const label=changeWhereLabel[w.kind]+(w.kind==='skill'&&w.name?': '+w.name:w.kind==='class'?'':w.detail?': '+(slotNames[w.detail]||w.detail):w.name&&w.kind!=='codex'?': '+w.name:'');
    if(seen.has(label))continue;seen.add(label);chips.push('<span class="chgchip w-'+w.kind+'">'+esc(label)+'</span>');
  }
  return chips.length?'<div class="chgwhere">'+chips.join('')+'</div>':'';
}
function changeHtml(a){
  return '<li class="chg k-'+a.kind+'"><div class="chghead"><span class="pill '+changeKindCls[a.kind]+'">'+changeKindLabel[a.kind]+'</span>'+(a.status==='unconfirmed'?'<span class="pill unconf">'+esc(a.statusLabel)+'</span>':a.status==='announced'?'<span class="pill prov">Announced</span>':'')+'<strong>'+esc(a.title)+'</strong></div>'
    +(a.before!=null?'<p class="chgdiff"><del>'+esc(a.before)+'</del><span aria-hidden="true"> → </span><ins>'+esc(a.after)+'</ins></p>':'')+(a.text?'<p class="chgtext">'+esc(a.text)+'</p>':'')
    +(a.status==='unconfirmed'?'<p class="chgstatus">'+esc(a.statusDetail)+'</p>':'')+changeWhereHtml(a)+'</li>';
}
function freshnessHtml(c,compact=false){
  const f=dataFreshness({catalog:itemCatalog,rules:SEASON_RULES,season:c?seasonFor(SEASON_RULES,c):null});
  const rows=[f.catalog&&['Item data',(f.catalog.version?'Game data '+f.catalog.version:'Unknown version')+(f.catalog.builtAt?' · refreshed '+shortDate(f.catalog.builtAt.slice(0,10)):'')+(f.catalog.stale?' · over two weeks old':''),f.catalog.stale?'warn':''],
    f.rules&&['Season facts','Updated '+shortDate(f.rules.updated)+' (hand-checked from Blizzard and patch notes)',''],
    f.season&&['Season '+f.season.season,f.season.label,f.season.live?'':'warn']].filter(Boolean);
  if(!rows.length)return '';
  return '<dl class="freshness'+(compact?' compact':'')+'">'+rows.map(([k,v,cls])=>'<dt>'+esc(k)+'</dt><dd class="'+cls+'">'+esc(v)+'</dd>').join('')+'</dl>';
}
function changesStrip(c){
  if(changesSeen()||!changesBannerDue(seasonFor(SEASON_RULES,c)))return '';
  const r=alertsFor(c);if(!r.counts.mine)return '';
  const parts=[['removed','removed'],['nerf','nerfed'],['buff','buffed'],['changed','changed']].filter(([k])=>r.counts[k]).map(([k,l])=>r.counts[k]+' '+l);
  return '<button type="button" class="chgstrip" data-action="what-changed" data-id="'+esc(c.id)+'"><span class="eyebrow">WHAT CHANGED'+(r.season?' · SEASON '+esc(r.season):'')+'</span><strong>'+r.counts.mine+' change'+(r.counts.mine===1?'':'s')+' touch your build</strong><span class="chgsummary">'+esc(parts.join(' · '))+'</span><span class="chgcta">See what changed ›</span></button>';
}
function whatChangedDialog(id){
  const c=state.characters.find(x=>x.id===id)||char();if(!c)return;
  const r=alertsFor(c),mine=r.alerts.filter(a=>a.mine),other=r.alerts.filter(a=>!a.mine);
  const head=(r.from&&r.version&&r.from!==r.version?'<p>Game data '+esc(r.from)+' → '+esc(r.version)+'.</p>':'')+freshnessHtml(c);
  openModal('What changed','FOR '+String(c.name).toUpperCase()+(r.season?' · SEASON '+r.season:''),head
    +'<h3 class="listgroup">Your build, items and aspects <span>'+mine.length+'</span></h3>'+(mine.length?'<ul class="chglist">'+mine.map(changeHtml).join('')+'</ul>':'<p class="muted">Nothing in the latest data touches '+esc(c.name)+'’s items, aspects or skills.</p>')
    +(other.length?'<details class="sectionbox"><summary>Other changes ('+other.length+')</summary><ul class="chglist">'+other.map(changeHtml).join('')+'</ul></details>':'')
    +'<p class="muted small">Buffed and nerfed are read from the numbers that changed; a reworked effect shows as changed. Check the source before spending materials.</p><div class="toolbar"><button class="primary" id="changesSeen">Got it</button></div>');
  $('changesSeen').onclick=()=>{markChangesSeen();closeModal();render()};
}

// ----- Farming guide: where each missing piece drops and the best way to get it
function farmHtml(c,b){
  const season=seasonFor(SEASON_RULES,c);
  const g=farmingGuide({needs:priorityQueue(b,c.equipment,state.items).filter(n=>!(n.slot&&kcSlotKept(state,c,n.slot))),build:b,catalog:itemCatalog,classIndex:classIndexOf(c,b),seasonBlock:season?e=>unavailableReason(season,e,itemCatalog):null,codex:codexOf(c)});
  // Charm swaps come from the best-Charms plan (set bonuses), not slot by slot
  const owned=new Map(kcFilterUpgrades(state,c,stashScan({character:c,build:b,characters:state.characters,items:state.items,ctx:planCtx(c),by:upgradeBy}).upgrades).filter(u=>!(itemCatalog?.sets&&/^charm/.test(u.slot))).map(u=>[u.slot,u]));
  if(!g.pieces.length){const cp0=charmPlan(c,b);if(cp0?.next?.length)return '<p class="muted small">Every target slot is on target. Charm sets: '+esc(cp0.next.map(n=>n.missing+' more '+n.set.name+' Charm'+(n.missing===1?'':'s')+' for its '+n.tier.need+'-piece bonus').join('; '))+'.</p>'}
  if(!g.pieces.length)return '<div class="empty">'+(Object.keys(b?.slots||{}).length?'Nothing left to farm: every target slot is on target.':'Import the build’s gear targets to get a farming guide.')+'</div>';
  const piece=p=>'<article class="farmpiece'+(p.source.unavailable?' blocked':'')+'"><div class="farmtop"><span>'+esc(slotNames[p.slot]||p.slot)+'</span><span class="pill '+(p.status==='missing'?'bad':'prov')+'">'+(p.status==='missing'?'Missing':'Upgrade')+'</span></div><strong>'+esc(p.name)+(p.aspect?' <small>with '+esc(p.aspect)+'</small>':'')+'</strong><p class="farmbest">'+esc(p.source.best)+'</p><p class="farmwhere">'+esc(p.source.where)+'</p>'+(p.source.extras.length?acqLines(p.source.extras):'')+(owned.get(p.slot)?'<button type="button" class="ownednote" data-action="stash-compare" data-id="'+esc(owned.get(p.slot).item.id+'|'+p.slot)+'">✓ You already own '+esc(owned.get(p.slot).item.name)+' (+'+owned.get(p.slot).delta+' '+gainWord()+' for this slot, '+esc(stashFrom(owned.get(p.slot),c))+'). Compare ›</button>':'')+'<button type="button" class="linkish" data-action="item-detail" data-id="'+esc(p.slot)+'" data-slot="'+esc(p.slot)+'">Item details ›</button></article>';
  const routes=g.routes.length?'<h3 class="listgroup">Where to farm first</h3><div class="farmroutes">'+g.routes.map(r=>'<div class="farmroute"><div class="routehead"><strong>'+esc(r.label)+'</strong><b>'+r.pieces.length+' piece'+(r.pieces.length===1?'':'s')+'</b></div><p>'+esc(r.best)+'</p><div class="routechips">'+r.pieces.map(p=>'<span>'+esc(slotNames[p.slot]||p.slot)+': '+esc(p.name)+'</span>').join('')+'</div></div>').join('')+'</div>':'';
  const farm=sortByTypeThenGrade(g.pieces.filter(p=>!p.source.unavailable&&!p.source.improve),p=>({slot:p.slot,name:p.name}));
  g.improve=sortByTypeThenGrade(g.improve,p=>({slot:p.slot,name:p.name}),p=>slotGradeOf(c,b,p.slot));
  const lockedN=b?.lockedSlots?.length||0,sealHint=lockedN?nextSealHint(b.talismanLimits,lockedN):null;
  const cp=charmPlan(c,b),setNext=cp?.next?.length?'<h3 class="listgroup">Charm set bonuses within reach <span>'+cp.next.length+'</span></h3><div class="farmroutes">'+cp.next.map(n=>'<div class="farmroute"><div class="routehead"><strong>'+esc(n.set.name)+'</strong><b>'+n.missing+' more</b></div><p>You own '+n.have+'. '+n.missing+' more turn'+(n.missing===1?'s':'')+' on its '+n.tier.need+'-piece bonus: '+esc(n.tier.text||'')+'</p><div class="routechips">'+n.set.charms.map(k=>itemCatalog.items.find(i=>i.key===k||(i.aliases||[]).includes(k))?.name).filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).map(x=>'<span>'+esc(x)+'</span>').join('')+'</div></div>').join('')+'</div>':'';
  return setNext+'<p class="muted small farmintro">Where each piece you still need drops, from the game data’s loot tables and Torment tier notes. Boss summoning costs aren’t in the game data, so they aren’t listed.</p>'+(b?.offhandLock?'<p class="muted small farmintro">🔒 The guide’s offhand is left out: '+esc(b.offhandLock.reason.replace(/^Locked: /,''))+'</p>':'')+(lockedN?'<p class="muted small farmintro">🔒 '+lockedN+' of the guide’s Charm'+(lockedN===1?' is':'s are')+' left out until your Seal has room.'+(sealHint?' '+esc(sealHint):'')+'</p>':'')+routes
    +(farm.length?'<h3 class="listgroup">Each piece, by item type <span>'+farm.length+'</span></h3><div class="farmgrid masonry">'+farm.map(piece).join('')+'</div>':'')
    +(g.improve.length?'<h3 class="listgroup">Improve what you have <span>'+g.improve.length+'</span></h3><div class="farmgrid masonry">'+g.improve.map(piece).join('')+'</div>':'')
    +(g.unavailable.length?'<h3 class="listgroup">Not this season <span>'+g.unavailable.length+'</span></h3><div class="farmgrid masonry">'+g.unavailable.map(piece).join('')+'</div>':'');
}

// ----- Stash scan: items the player already owns that beat what this character wears
function stashFrom(u,c){return u.from.kind==='worn'?'worn by '+u.from.name:u.from.kind==='stash'?'in the shared stash':'in '+c.name+'’s inventory'}
function stashUpgradesHtml(c,b){
  const r=stashScan({character:c,build:b,characters:state.characters,items:state.items,ctx:planCtx(c),by:upgradeBy});
  if(!r.checked)return '';
  r.upgrades=kcFilterUpgrades(state,c,r.upgrades);
  // Charms are judged together (set bonuses), not one slot at a time: one "best Charms" row instead
  const p=charmPlan(c,b);
  if(p){r.upgrades=r.upgrades.filter(u=>!/^charm/.test(u.slot))}
  const planRow=p?.changed?'<button type="button" class="stashup" data-action="dash-tab" data-id="talisman"><span class="su-delta">+'+p.gain+'</span><span class="su-body"><strong>Equip your best Charms</strong><small>'+esc(charmPlanSummary(p))+'</small><small>Set bonuses counted · from your stash</small></span><span class="su-go">Talisman ›</span></button>':'';
  if(planRow)return '<section class="stashups"><h3 class="listgroup">'+(upgradeBy==='potential'?'Better potential, already owned':'Upgrades you already own')+' <span>'+(r.upgrades.length+1)+'</span></h3>'+planRow+r.upgrades.map(u=>stashUpRowHtml(u,c)).join('')+'</section>';
  if(!r.upgrades.length)return '<p class="stashnone">Stash scan: none of the '+r.checked+' item'+(r.checked===1?'':'s')+' you own '+(upgradeBy==='potential'?'has a higher potential than':'beats')+' what '+esc(c.name)+' wears'+(upgradeBy==='potential'?'':' right now')+'.</p>';
  return '<section class="stashups"><h3 class="listgroup">'+(upgradeBy==='potential'?'Better potential, already owned':'Upgrades you already own')+' <span>'+r.upgrades.length+'</span></h3>'+r.upgrades.map(u=>stashUpRowHtml(u,c)).join('')+'</section>';
}
function stashUpRowHtml(u,c){
  return '<div class="stashuprow"><button type="button" class="stashup" data-action="stash-compare" data-id="'+esc(u.item.id+'|'+u.slot)+'"><span class="su-delta">+'+u.delta+'<small>'+(u.by==='potential'?'pot.':'now')+'</small></span><span class="su-body"><strong>'+esc(tname(u.item))+'</strong>'+tid(u.item)+'<small>'+esc(slotNames[u.slot]||u.slot)+' · '+scoreLabel(u.item,u.score,u.potential)+' vs '+(u.current?esc(tname(u.current))+' '+scoreLabel(u.current,u.currentScore,u.currentPotential):'an empty slot')+'</small><small>'+esc(stashFrom(u,c))+'</small></span><span class="su-go">Compare ›</span></button>'
    +(u.current?'<button type="button" class="keepmini" data-action="keep-swap" data-id="'+esc(u.item.id+'|'+u.slot)+'" title="Stop suggesting '+esc(u.item.name)+' while you wear '+esc(u.current.name)+'">Keep mine</button>':'')+'</div>';
}
function bestUseHtml(u,item=null){
  if(!u||u.delta==null)return '';
  const it=item||u.item,tal=isTal(it)&&u.score!=null;
  return '<small class="bestuse'+(u.upgrade?' up':'')+'">'+(u.upgrade?'▲ Upgrade for ':'Best fit: ')+esc(u.character.name)+' · '+esc(slotNames[u.slot]||u.slot)+' · <span title="'+esc(tal?talScoreTitle(it,u.score):outOfTitle(u.score,u.potential))+'">'+scoreLabel(it,u.score,u.potential)+'</span>'+(u.upgrade?' (+'+u.delta+')':'')+'</small>';
}
function stashScanSummary(uses,items){
  if(!items.length)return '';
  const ups=items.filter(i=>uses.get(i.id)?.upgrade);
  return '<div class="stashsummary'+(ups.length?' found':'')+'"><strong>Stash scan</strong> · '+(ups.length?ups.length+' of '+items.length+' stored item'+(items.length===1?' is an upgrade':'s are upgrades')+' for a character here. They’re marked ▲ below.':'Scored '+items.length+' stored item'+(items.length===1?'':'s')+' against every character here: none beats what they wear.')+(stashRole.size?' <span class="rolesum">'+(c=>'Equip '+c.equip+' · Craft '+c.craft+' · Keep '+c.keep+' · Scrap '+c.scrap)(roleCounts(stashRole))+'</span>':'')+'</div>';
}

// ----- Backup and sharing
const BACKUP_KEY='sanctuaryArmory.lastBackup';
function lastBackup(){try{return Number(localStorage.getItem(BACKUP_KEY))||null}catch{return null}}
const fileSlug=s=>String(s||'armory').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'armory';
async function saveJsonFile(name,data,{share=false}={}){
  const text=JSON.stringify(data,null,1),file=new File([text],name,{type:'application/json'});
  // On a phone the share sheet saves to Files, AirDrops or messages the file
  if(share&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:name});return true}catch(e){if(e?.name==='AbortError')return false}}
  const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);return true;
}
async function exportArmoryBackup(){
  const ok=await saveJsonFile('sanctuary-armory-backup-'+new Date().toISOString().slice(0,10)+'.json',{...state,exportedWithVersion:APP_VERSION},{share:ON_WEB});
  if(ok){try{localStorage.setItem(BACKUP_KEY,String(Date.now()))}catch{}toast('Backup saved.')}
}
function backupDialog(){
  const last=lastBackup(),c=char();
  openModal('Backup & share','YOUR DATA','<section class="sectionbox"><h3>Whole armory</h3><p>Every character, build, item and history entry in one file. Keep it somewhere safe (Files, iCloud Drive, email to yourself).</p><p class="muted small">Last backup on this device: '+(last?esc(ago(last)):'never')+'.'+(syncConfig()?.token?' Sync to GitHub is on, which keeps a copy too.':'')+'</p><div class="toolbar"><button class="primary" id="bkAll">Save backup file</button><button class="secondary" id="bkImport">Import a file…</button></div><p class="muted small">Import takes a full backup, a character file or a shared build file. You choose what happens before anything is replaced.</p></section>'
    +'<section class="sectionbox"><h3>Gear &amp; stash as JSON</h3><p>Every character’s stats and equipped gear, plus every item in the stash, with all affixes and rolls. Photos are left out. For reading or sharing, not for importing back.</p><div class="toolbar"><button class="secondary" id="bkGearJson">Save gear &amp; stash JSON</button> <button class="secondary" id="bkGearCompact">Save compact JSON'+(c?.season?' (Season '+esc(c.season)+' only)':'')+'</button></div><p class="muted small">Compact leaves out history, craft logs and raw scan text, and lists only the selected character’s season. Nothing is sent anywhere; the file stays on your device.</p></section>'
    +(c?'<section class="sectionbox"><h3>'+esc(c.name)+'</h3><p>Share the build as a link, or save just this character with its builds and items.</p><div class="toolbar">'+button('Share '+c.name+'’s build','share-character',c.id,'secondary')+'</div></section>':''));
  $('bkAll').onclick=exportArmoryBackup;$('bkGearJson').onclick=async()=>{if(await saveJsonFile('sanctuary-armory-gear-stash-'+new Date().toISOString().slice(0,10)+'.json',exportGearAndStash(state,{appVersion:APP_VERSION}),{share:ON_WEB}))toast('Gear & stash JSON saved.')};$('bkGearCompact').onclick=async()=>{const x=exportGearAndStash(state,{appVersion:APP_VERSION,compact:true,season:c?.season||null});if(await saveJsonFile('sanctuary-armory-compact-'+new Date().toISOString().slice(0,10)+'.json',x,{share:ON_WEB}))toast('Compact JSON saved ('+x.counts.equipped+' equipped, '+x.counts.stash+' in stash'+(x.counts.warnings?', '+x.counts.warnings+' warning'+(x.counts.warnings===1?'':'s'):'')+').')};$('bkImport').onclick=()=>$('restoreFile').click();
}
async function shareDialog(id){
  const c=state.characters.find(x=>x.id===id)||char();if(!c)return;
  const saved=savedBuild(c),variant=saved?.variants?.find(v=>v.id===saved.activeVariantId),owned=state.builds.filter(b=>b.characterId===c.id).length;
  openModal('Share & back up',String(c.name).toUpperCase(),'<section class="sectionbox"><h3>Share this build</h3>'+(saved?'<p><strong>'+esc(saved.name)+'</strong>'+(variant?' · '+esc(variant.name):'')+'</p><div id="shareLinkBox"><p class="muted">Making the link…</p></div>':'<p class="muted">'+esc(c.name)+' has no saved build yet.</p>')+'<p class="muted small">A build link carries the guide’s targets only: never your characters, items or history.</p></section>'
    +'<section class="sectionbox"><h3>Back up '+esc(c.name)+'</h3><p>Saves '+esc(c.name)+', '+owned+' build'+(owned===1?'':'s')+' and the items '+esc(c.name)+' owns or wears to a file. Import it on another device, or keep it as a backup.</p><div class="toolbar"><button class="secondary" id="shareCharFile">Save character file</button></div></section>');
  $('shareCharFile').onclick=()=>saveJsonFile(fileSlug(c.name)+'-character.json',exportCharacter(state,c.id,{appVersion:APP_VERSION}),{share:ON_WEB});
  if(!saved)return;
  try{
    const r=await encodeBuildLink(saved,ON_WEB?{base:location.href}:{}),box=$('shareLinkBox');if(!box)return;
    if(r.tooLong){
      box.innerHTML='<p>This build has no Maxroll link and is too large for a message link ('+Math.round(r.length/1000)+'k characters). Share it as a file instead; it opens with Import a file.</p><div class="toolbar"><button class="primary" id="shareBuildFile">Share build file</button></div>';
      $('shareBuildFile').onclick=()=>saveJsonFile(fileSlug(saved.name)+'-build.json',shareableBuild(saved),{share:ON_WEB});
    }else{
      box.innerHTML='<label class="field"><span class="fieldlabel">'+(r.kind==='planner'?'Link (opens the Maxroll planner in the armory)':'Link (the build travels inside it)')+'</span><input id="shareLink" readonly value="'+esc(r.link)+'"></label><div class="toolbar"><button class="primary" id="shareLinkBtn">'+(navigator.share?'Share link…':'Copy link')+'</button>'+(navigator.share?'<button class="secondary" id="copyLinkBtn">Copy</button>':'')+'</div>';
      const copy=async()=>{try{await navigator.clipboard.writeText(r.link);toast('Link copied.')}catch{$('shareLink').select();toast('Select the link and copy it.')}};
      $('shareLinkBtn').onclick=async()=>{if(navigator.share){try{await navigator.share({title:saved.name,text:saved.name+' for Sanctuary Armory',url:r.link})}catch{}}else copy()};
      if($('copyLinkBtn'))$('copyLinkBtn').onclick=copy;
    }
  }catch(error){const box=$('shareLinkBox');if(box)box.innerHTML='<p class="notice">Couldn’t make a link: '+esc(error.message)+'</p>'}
}
function sharedBuildDialog(shared){
  const compatible=state.characters.filter(c=>!shared.classId||c.classId===shared.classId);
  openModal('Shared build','ADD TO YOUR BUILD LIBRARY','<p><strong>'+esc(shared.name)+'</strong></p><p class="muted">'+esc(classLabel(shared.classId))+(shared.season?' · Season '+esc(shared.season):'')+' · '+(shared.variants?.length||0)+' variant'+(shared.variants?.length===1?'':'s')+(shared.activeVariantName?' · shared at '+esc(shared.activeVariantName):'')+'</p><form id="sharedForm">'+select('Character','characterId',[...compatible.map(c=>({value:c.id,label:c.name+' · '+poolLabel(c)})),{value:'__new',label:'+ New '+classLabel(shared.classId||'unknown')+' character'}],char()&&compatible.some(c=>c.id===char().id)?char().id:compatible[0]?.id||'__new')+'<div id="sharedNewBox"'+(compatible.length?' hidden':'')+'>'+field('New character name','newName','')+'</div><label class="muted"><input type="checkbox" name="activate"> Make it the character’s active build</label><div class="toolbar"><button class="primary" type="submit">Save build</button></div></form>');
  const f=$('sharedForm');
  f.elements.characterId.onchange=e=>{$('sharedNewBox').hidden=e.target.value!=='__new'};
  f.onsubmit=async e=>{e.preventDefault();try{
    let cid=f.elements.characterId.value;
    if(cid==='__new'){const name=f.elements.newName.value.trim();if(!name)throw new Error('Name the new character.');state=createCharacter(state,{name,classId:shared.classId||'unknown',realm:shared.season?'seasonal':'eternal',season:shared.season||null});cid=state.characters.at(-1).id}
    const activate=f.elements.activate.checked;
    state=commitBuildImport(state,cid,buildToDraft(shared),{reviewed:true,activate});
    selectedId=cid;await save();closeModal();view=activate?'dashboard':'builds';render();toast('Saved '+shared.name+'.');
  }catch(error){toast(error.message)}};
}
function characterFileDialog(bundle){
  const c=bundle.character,exists=state.characters.find(x=>x.id===c.id);
  openModal('Import '+c.name,'CHARACTER FILE','<p><strong>'+esc(c.name)+'</strong> · '+esc(classLabel(c.classId))+' · '+esc(poolLabel(c))+'</p><p class="muted">'+(bundle.builds?.length||0)+' build'+(bundle.builds?.length===1?'':'s')+' · '+(bundle.items?.length||0)+' item'+(bundle.items?.length===1?'':'s')+(bundle.exportedAt?' · saved '+esc(new Date(bundle.exportedAt).toLocaleDateString()):'')+'</p>'+(exists?'<div class="notice">'+esc(exists.name)+' is already in this armory. Replace overwrites it with the file’s version; Add as a copy keeps both.</div>':'')+'<div class="toolbar">'+(exists?'<button class="primary" id="impReplace">Replace '+esc(exists.name)+'</button><button class="secondary" id="impCopy">Add as a copy</button>':'<button class="primary" id="impReplace">Add '+esc(c.name)+'</button>')+'</div>');
  const run=async mode=>{try{const r=importCharacter(state,bundle,{mode});state=r.state;selectedId=r.characterId;await save();closeModal();view='dashboard';render();toast(r.replaced?'Replaced '+c.name+'.':'Added '+state.characters.find(x=>x.id===r.characterId).name+'.')}catch(error){toast(error.message)}};
  $('impReplace').onclick=()=>run('replace');if($('impCopy'))$('impCopy').onclick=()=>run('copy');
}
async function importAnyFile(file){
  let data;try{data=JSON.parse(await file.text())}catch{toast('That file isn’t a Sanctuary Armory file.');return}
  const kind=detectFile(data);
  if(kind==='character')return characterFileDialog(data);
  if(kind==='build')return sharedBuildDialog(data);
  if(kind==='backup'){
    const imported=importArmory(data,initialSeed);
    if(!confirm('Replace all local armory data with this backup? Characters, builds and items on this device are overwritten.'))return;
    state=imported;selectedId=state.characters[0]?.id||null;await save();view='home';render();toast('Backup restored.');return;
  }
  toast('That file isn’t a Sanctuary Armory backup, character or build.');
}
let guidePrefillVariant=null;
async function openShareLink(){
  if(!/[#&]share=/.test(location.hash))return;
  const hash=location.hash;
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  try{
    const r=await decodeBuildLink(hash);if(!r)return;
    if(r.kind==='planner'){guidePrefillVariant=r.variant;guideDialog(null,{url:r.url})}
    else sharedBuildDialog(r.build);
  }catch(error){toast('Couldn’t open the shared build: '+error.message)}
}

// ----- Update banner (web edition): version.json is published with each build (scripts/build_web.mjs)
const LAST_RUN_KEY='sanctuaryArmory.lastRunVersion';
let updateCheckedAt=0,pendingUpdate=null;
async function fetchVersionInfo(){const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});return r.ok?r.json():null}
async function checkForUpdate(force=false){
  if(!ON_WEB||(!force&&Date.now()-updateCheckedAt<30*60000))return null;
  updateCheckedAt=Date.now();
  try{const info=updateInfo(await fetchVersionInfo(),APP_VERSION);if(info){pendingUpdate=info;showUpdateBanner(info)}return info}catch{return null}
}
function updateBanner(html){
  let el=$('updateBanner');
  if(!el){el=document.createElement('div');el.id='updateBanner';el.className='updatebanner';el.setAttribute('role','status');document.body.appendChild(el)}
  el.innerHTML=html;return el;
}
function showUpdateBanner(info){
  const el=updateBanner('<div class="ubtext"><strong>Version '+esc(info.version)+' is ready</strong><span>'+esc(info.entries[0]?.summary||'A new version of the armory is available.')+'</span></div><div class="ubactions"><button type="button" class="quiet" data-action="whats-new">What’s new</button><button type="button" class="primary" id="ubUpdate">Update now</button><button type="button" class="ubclose" id="ubClose" aria-label="Remind me later">✕</button></div>');
  $('ubUpdate').onclick=applyUpdate;$('ubClose').onclick=()=>el.remove();
}
async function applyUpdate(){
  window.__armoryUpdating=true;
  updateBanner('<div class="ubtext"><strong>Updating…</strong><span>The armory reloads in a moment. Your data stays on this device.</span></div>');
  try{
    const reg=await navigator.serviceWorker?.getRegistration();
    if(reg){
      const changed=new Promise(res=>{navigator.serviceWorker.addEventListener('controllerchange',res,{once:true});setTimeout(res,8000)});
      await reg.update();await changed;
    }
  }catch{}
  location.reload();
}
function whatsNewDialog(entries,title){
  openModal(title||'What’s new','SANCTUARY ARMORY '+APP_VERSION,entries.map(e=>'<section class="sectionbox whatsnew"><h3>'+esc(e.version)+(e.date?' <small>'+esc(e.date)+'</small>':'')+'</h3>'+(e.summary?'<p><strong>'+esc(e.summary)+'</strong></p>':'')+(e.details?.length?'<ul>'+e.details.map(d=>'<li>'+esc(d)+'</li>').join('')+'</ul>':'')+'</section>').join('')||'<p class="muted">No notes for this version.</p>');
}
async function afterUpdateNotice(){
  if(!ON_WEB)return;
  let last=null;try{last=localStorage.getItem(LAST_RUN_KEY);localStorage.setItem(LAST_RUN_KEY,APP_VERSION)}catch{}
  if(!last||compareVersions(APP_VERSION,last)<=0)return;
  let entries=[];try{entries=((await fetchVersionInfo())?.entries||[]).filter(e=>compareVersions(e.version,last)>0&&compareVersions(e.version,APP_VERSION)<=0)}catch{}
  pendingUpdate={version:APP_VERSION,entries,installed:true};
  const el=updateBanner('<div class="ubtext"><strong>Updated to '+esc(APP_VERSION)+'</strong><span>'+esc(entries[0]?.summary||'The armory was updated.')+'</span></div><div class="ubactions"><button type="button" class="primary" data-action="whats-new">What’s new</button><button type="button" class="ubclose" id="ubClose" aria-label="Close">✕</button></div>');
  $('ubClose').onclick=()=>el.remove();
}
function button(label,action,id='',cls='secondary'){return '<button class="'+cls+'" data-action="'+action+'" data-id="'+esc(id)+'">'+esc(label)+'</button>'}
// Flame delete (0.42.0): the Diablo-styled delete on saved items (item view, Armory inspector, stash rows).
// Scan results (bulk scan, single scan, merge review) keep their own Salvage / Mark salvaged buttons.
const FLAME_SVG='<svg class="flameicon" viewBox="0 0 24 26" aria-hidden="true" focusable="false"><path class="flameout" d="M12.6 1c.7 3.9-1.2 6-2.9 8.1-.4-1.3-1.2-2.3-2.3-3 .3 2.2-.8 3.6-1.9 5.2C4.4 13 3.5 14.8 3.5 17.2 3.5 22 7.3 25 12 25s8.5-3 8.5-7.6c0-3.4-1.7-5.6-3.4-7.6.2 1.7-.3 3.1-1.3 4 .1-5.1-1.2-9.6-3.2-12.8z"/><path class="flamein" d="M12 25c-2.2 0-3.7-1.5-3.7-3.5 0-2.1 1.6-3.4 2.6-5.2.6 1.4 1.2 2.1 2 2.6.3-.8.4-1.6.3-2.5 1.4 1.5 2.4 3 2.4 5 0 2.1-1.5 3.6-3.6 3.6z"/></svg>';
function flameButton(id,{label='Delete',compact=false,name=''}={}){return '<button type="button" class="flamebtn'+(compact?' compact':'')+'" data-action="remove-item" data-id="'+esc(id)+'" aria-label="Delete '+esc(name||'item')+'" title="Delete '+esc(name||'this item')+' (Undo on the next message)">'+FLAME_SVG+'<span>'+esc(label)+'</span></button>'}
function field(label,name,value='',type='text'){return '<label class="field"><span class="fieldlabel">'+esc(label)+'</span><input name="'+esc(name)+'" type="'+type+'" value="'+esc(value??'')+'"></label>'}
function decimalField(label,name,value=''){return '<label class="field"><span class="fieldlabel">'+esc(label)+'</span><input name="'+esc(name)+'" type="text" inputmode="decimal" data-numeric value="'+esc(value??'')+'"></label>'}
function select(label,name,options,value){return '<label class="field"><span class="fieldlabel">'+esc(label)+'</span><select name="'+esc(name)+'">'+options.map(o=>{const v=typeof o==='object'?o.value:o,l=typeof o==='object'?o.label:o;return '<option value="'+esc(v)+'" '+(String(v)===String(value)?'selected':'')+'>'+esc(l)+'</option>'}).join('')+'</select></label>'}
function panel(title,subtitle,body,tab=''){return '<section class="panel'+(tab?' dashtab'+(tab===dashTab?' on':'')+'" data-tab="'+tab:'')+'"><div class="panelhead"><div class="eyebrow">SANCTUARY RECORD</div><h2>'+esc(title)+'</h2><p>'+esc(subtitle)+'</p></div><div class="panelbody'+(tab==='gear'||tab==='talisman'?' masonry':'')+'">'+body+'</div></section>'}
function openModal(title,eyebrow,content){if($('modal').open)$('modal').close();delete $('modal').dataset.detail;$('modal').classList.remove('wide');$('modalTitle').textContent=title;$('modalEyebrow').textContent=eyebrow;$('modalContent').innerHTML=content;$('modal').showModal()}
function closeModal(){$('modal').close()}
// Build library and Season & history each hold two pages: a small switch between them
function subnavHtml(){
  const groups=[[['builds','Build library'],['progression','Build progression']],[['seasons','Season rollover'],['history','Change history']]];
  const g=groups.find(g=>g.some(([v])=>v===view));if(!g)return '';
  return '<nav class="subnav" aria-label="Section">'+g.map(([v,l])=>'<button type="button" data-view="'+v+'" class="'+(v===view?'on':'')+'"'+(v===view?' aria-current="page"':'')+'>'+l+'</button>').join('')+'</nav>';
}
// 0.47.0 Layout helpers run after each render: masonry card grids (no row gaps under short cards) and the
// inspector's "More below" hint when its content scrolls.
const MASONRY_ROW=4;
function layoutMasonry(){
  for(const grid of document.querySelectorAll('.masonry')){
    const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
    grid.classList.toggle('laid',cols>=2);
    const gap=parseFloat(getComputedStyle(grid).columnGap)||12;
    for(const el of grid.children){
      if(cols<2||!el.offsetParent){el.style.gridRowEnd='';continue}
      el.style.gridRowEnd='span '+Math.max(1,Math.ceil((el.getBoundingClientRect().height+gap)/MASONRY_ROW));
    }
  }
}
function insMoreHint(){
  const ins=document.getElementById('armInspector'),sc=document.getElementById('armInsScroll');if(!ins||!sc)return;
  const set=()=>ins.classList.toggle('hasmore',sc.scrollHeight-sc.clientHeight-sc.scrollTop>24);
  set();sc.onscroll=set;
}
function afterLayout(){layoutMasonry();insMoreHint();if(view==="inventory")updateSelectBar()}
let layoutTimer=null;
addEventListener('resize',()=>{clearTimeout(layoutTimer);layoutTimer=setTimeout(afterLayout,120)});
document.addEventListener('toggle',()=>requestAnimationFrame(layoutMasonry),true);
function render(){talSetHoradricRule(state.settings?.horadricRule);document.querySelectorAll('.nav').forEach(n=>{const on=(n.dataset.views||n.dataset.view).split(' ').includes(view);n.classList.toggle('active',on);if(on)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current')});$('railContext').innerHTML=railHtml();$('crumb').textContent=({home:'CHARACTER ARCHIVE',dashboard:'CHARACTER DASHBOARD',inventory:'SHARED INVENTORY',builds:'BUILD LIBRARY',history:'CHANGE HISTORY',seasons:'SEASON ROLLOVER',progression:'BUILD PROGRESSION'})[view];$('main').innerHTML=subnavHtml()+({home:renderHome,dashboard:renderDashboard,inventory:renderInventory,builds:renderBuilds,history:renderHistory,seasons:renderSeasons,progression:renderProgression})[view]();requestAnimationFrame(afterLayout)}
function charCard(c){
  const b=build(c),q=priorityQueue(b,c.equipment,state.items),high=q.find(x=>x.status!=='ready');
  const cls=String(c.classId||'').toLowerCase(),pct=completion(c),glyph=glyphs[cls]||'✦',{fit,advice}=charFit(c);
  return '<article class="character class-'+esc(cls)+'" data-glyph="'+esc(glyph)+'"><div class="characterbody"><span class="class">'+esc(c.classId)+' · '+esc(poolLabel(c))+'</span><h2>'+esc(c.name)+'</h2><div class="charstats"><span>Level '+fmt(c.level)+'</span><span>Paragon '+fmt(c.paragon)+'</span><span>Current build: '+esc(b?.name||'None')+'</span></div>'+(fit?.score!=null?'<div class="charfit">'+fitBadge(fit,'build fit · '+(fit.variant?.name||'current build'))+(advice?'<span class="pill verdict v-'+advice.verdict+'" title="'+esc(advice.reasons.join(' '))+'">'+esc(advice.headline)+'</span>':'')+'</div>':'')+'<div class="progress"><span style="width:'+pct+'%"></span></div><small>'+pct+'% target slots ready · Next: '+esc(high?.name||'Choose a build')+'</small><div class="cardfoot"><small>Updated '+esc(String(c.updatedAt||'').slice(0,10))+'</small>'+button('Open','open-character',c.id,'primary')+'</div><div class="toolbar" style="margin-top:10px">'+button('Edit','edit-character',c.id,'quiet')+button('Duplicate','duplicate-character',c.id,'quiet')+button(c.archived?'Restore':'Archive','archive-character',c.id,'quiet')+button('Delete','delete-character',c.id,'danger')+'</div></div></article>';
}
function renderHome(){
  let chars=state.characters.filter(c=>showArchived||!c.archived).filter(c=>homeFilter==='all'||c.classId===homeFilter).filter(c=>c.name.toLowerCase().includes(homeSearch.toLowerCase()));
  if(homeSort==='name')chars.sort((a,b)=>a.name.localeCompare(b.name));
  if(homeSort==='updated')chars.sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
  if(homeSort==='completion')chars.sort((a,b)=>completion(b)-completion(a));
  if(homeSort==='fit')chars.sort((a,b)=>(charFit(b).fit?.score??-1)-(charFit(a).fit?.score??-1));
  return '<div class="page"><div class="heading"><div><div class="eyebrow">YOUR HEROES</div><h1>Character Archive</h1><p class="lead">Every build, item and decision in one local armory. Open a character to see the next useful upgrade.</p></div>'+button('+ Create Character','create-character','','primary')+'</div><div class="headingcontrols" style="margin-bottom:20px"><input id="homeSearch" class="search" placeholder="Search characters" value="'+esc(homeSearch)+'" aria-label="Search characters"><select id="homeFilter" class="select" aria-label="Filter class"><option value="all">All classes</option>'+Object.keys(glyphs).map(k=>'<option '+(homeFilter===k?'selected':'')+'>'+k+'</option>').join('')+'</select><select id="homeSort" class="select" aria-label="Sort characters"><option value="updated">Recently updated</option><option value="name" '+(homeSort==='name'?'selected':'')+'>Name</option><option value="completion" '+(homeSort==='completion'?'selected':'')+'>Completion</option><option value="fit" '+(homeSort==='fit'?'selected':'')+'>Build fit</option></select><label class="muted"><input type="checkbox" id="showArchived" '+(showArchived?'checked':'')+'> Show archived</label></div><div class="gridcards">'+(chars.length?chars.map(charCard).join(''):'<div class="empty">No characters match this view.</div>')+'</div></div>';
}
function getQueue(c,b){
  const computed=priorityQueue(b,c.equipment,state.items).filter(x=>x.status!=='ready'&&!(x.slot&&kcSlotKept(state,c,x.slot)));
  const extras=(b?.priorityQueue||[]).filter(x=>x.status!=='completed').map(x=>({...x,slot:null,priority:Number(x.priority)||99}));
  return [...computed,...extras.map(x=>({...x,urgency:100/x.priority+15}))].sort((a,b)=>b.urgency-a.urgency||String(a.name).localeCompare(String(b.name)));
}
// Talisman tab: what the Seal allows, and the guide's Charms it can't hold yet (locked, not missing)
function sealBoxHtml(c,b){
  const l=b?.talismanLimits;if(!l)return '';
  return '<div class="sealbox'+(l.source==='unknown'?' unknown':'')+'"><div><strong>'+esc(l.source==='unknown'?'Which Seal is equipped?':l.label||'Seal')+'</strong><small>'+esc(l.label?talismanSummary(l).replace(l.label+': ',''):talismanSummary(l))+'</small>'+(l.note?'<small>'+esc(l.note)+'</small>':'')+'</div><button type="button" class="quiet small" data-action="set-seal" data-id="'+esc(c.id)+'">'+(l.source==='unknown'?'Set Seal':'Change')+'</button></div>'+horadricRuleHtml();
}
// 0.45.1: when a Horadric item's set aspect switches on (game data's 2-piece, or the whole set). A gold scan always wins.
function horadricRuleHtml(){
  const r=talGetHoradricRule(),opt=TAL_HORADRIC_RULES.find(x=>x.value===r);
  return '<div class="sealbox horadricrule"><div><strong>Horadric set aspects</strong><small>Switch on: '+esc(opt.label)+'. A gold set aspect in a scan always counts as active.</small></div><button type="button" class="quiet small" data-action="horadric-rule">Change</button></div>';
}
function horadricRuleForm(){
  const r=talGetHoradricRule();
  openModal('Horadric set aspects','TALISMAN · RULE','<p>A Horadric item’s first aspect names a Talisman set. The game data says it works once that set’s 2-piece bonus is on (Horadric jewelry counts as one Charm). If the game shows otherwise, switch to the whole set.</p><p class="muted small">Either way, scanning the item settles it: gold text = active, grey or green = not active when photographed.</p><form id="horadricRuleForm">'+select('Set aspect switches on with','rule',TAL_HORADRIC_RULES,r)+'<div class="toolbar" style="margin-top:12px"><button class="primary" type="submit">Save rule</button></div></form>');
  $('horadricRuleForm').onsubmit=async e=>{e.preventDefault();const rule=talSetHoradricRule(new FormData(e.target).get('rule'));const before=state.settings.horadricRule||'game';state.settings.horadricRule=rule;state.history.push({id:crypto.randomUUID(),at:new Date().toISOString(),type:'horadric_rule',before,after:rule});await save();closeModal();render();toast('Horadric set aspects: '+TAL_HORADRIC_RULES.find(x=>x.value===rule).label)};
}
function lockedCharmsHtml(b){
  const locked=b?.lockedSlots||[];if(!locked.length)return '';
  const hint=nextSealHint(b.talismanLimits,locked.length);
  return '<div class="lockedcharms"><h3 class="listgroup">Locked by your Seal <span>'+locked.length+'</span></h3><p class="muted small">Not counted as missing and not counted against your build fit.'+(hint?' '+esc(hint):'')+'</p>'+locked.map(l=>'<div class="entry locked"><div class="entrytop"><span>'+esc(slotNames[l.slot]||l.slot)+'</span><span>🔒</span></div><strong>'+esc(l.target?.name||'Charm')+'</strong><p>'+esc(String(l.reason).replace(/^./,ch=>ch.toUpperCase()))+'</p></div>').join('')+'</div>';
}
// ----- Best Charms right now (0.45.0, src/talisman.mjs talCharmPlan): set bonuses vs single Charm affixes, Seal slots,
// Unique limit, never two Charms with the same name; Horadric set aspects switch on with their set's 2-piece bonus
function charmOwned(c){return ownedCandidates(c,state.characters,state.items).filter(x=>x.from.kind!=='worn').map(x=>x.item)}
function charmPlan(c,b){return c&&b&&itemCatalog?.sets?talCharmPlan({character:c,build:b,items:state.items,characters:state.characters,catalog:itemCatalog,owned:charmOwned(c)}):null}
const setShort=s=>String(s.short||s.name).replace(/^the /,'');
function charmPlanSummary(p){
  const on=p.sets.filter(r=>r.active.length).map(r=>setShort(r.set)+' '+r.active.at(-1).need+'-piece');
  const h=p.horadric.filter(x=>x.active).length;
  return (on.length?on.join(' · '):'no set bonus')+(h?' · '+h+' Horadric set aspect'+(h===1?'':'s')+' on':'');
}
function setChipsHtml(p){
  const rows=p.sets.filter(r=>r.count>0);
  const wantedOff=p.wanted.filter(w=>!rows.some(r=>r.set.key===w.key));
  return '<div class="setchips">'+rows.map(r=>{const top=r.active.at(-1),max=r.tiers.at(-1).need;return '<span class="setchip'+(top?' on':'')+(r.wanted?' wanted':'')+'" title="'+esc(r.set.name)+'"><b>'+esc(setShort(r.set))+'</b> '+r.count+'/'+max+(top?' · '+top.need+'-piece on':' · needs '+r.tiers[0].need)+'</span>'}).join('')+wantedOff.map(w=>'<span class="setchip wanted"><b>'+esc(setShort(w))+'</b> '+(p.owned?.[w.key]||0)+'/'+w.tiers.at(-1).required+' owned · guide’s set</span>').join('')+'</div>';
}
function setTiersHtml(p){
  const sets=[...p.sets.filter(r=>r.count>0).map(r=>({set:r.set,tiers:r.tiers,count:r.count})),...p.wanted.filter(w=>!p.sets.some(r=>r.set.key===w.key)).map(w=>({set:w,tiers:w.tiers.map(t=>({...t,need:t.required,active:false})),count:0}))];
  if(!sets.length)return '';
  return '<details class="settiers"><summary>Set bonuses ('+sets.length+')</summary>'+sets.map(x=>'<div class="settier"><strong>'+esc(x.set.name)+'</strong> <small>'+x.count+' in this plan · '+(p.owned?.[x.set.key]||0)+' owned'+(x.set.unverified?' · effect text unverified':'')+'</small><ul>'+x.tiers.map(t=>'<li class="'+(t.active?'on':'off')+'"><b>'+t.need+'</b> '+esc(t.text||'')+'</li>').join('')+'</ul></div>').join('')+'</details>';
}
// ----- Set-count jewelry (0.67.0, src/set-count.mjs): a ring or amulet with "+1 Set count to <set>" is a free set point
function setCountJewelryHtml(c,b){
  if(!c||!b||!itemCatalog?.sets)return '';
  const list=setCountSuggestions({character:c,build:b,items:state.items,catalog:itemCatalog,characters:state.characters,owned:ownedCandidates(c,state.characters,state.items).filter(x=>x.from.kind!=='worn').map(x=>x.item)}).slice(0,3);
  if(!list.length)return '';
  return '<div class="setcountjewelry"><div class="eyebrow">SET COUNT JEWELRY</div><ul class="planlist">'+list.map(x=>'<li>Wear '+esc(tname(x.item))+(x.replaces?' instead of '+esc(tname(x.replaces)):' in the empty '+esc(x.slot))+': +'+x.perk.bonus+' Set count to '+esc(x.perk.setName)+' is worth +'+x.perk.gain+' points in your Charm plan (+'+x.perk.points+' on its build score).</li>').join('')+'</ul></div>';
}
function charmPlanHtml(c,b,{compact=false}={}){
  const p=charmPlan(c,b);if(!p||(!p.plan.length&&!p.current.length))return '';
  const head=p.changed?'A better Charm combination is in your stash':'Your Charms are the best combination you own';
  const steps=compact?p.steps.slice(0,3):p.steps;
  return '<section class="charmplan'+(p.changed?' better':'')+'"><div class="eyebrow">BEST CHARMS RIGHT NOW</div><strong class="cphead">'+esc(head)+'</strong><small class="cpsub">'+(p.changed?'+'+p.gain+' points · ':'')+esc(charmPlanSummary(p))+'</small>'+setChipsHtml(p)
    +'<ol class="planlist">'+steps.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>'+setCountJewelryHtml(c,b)+(compact&&p.steps.length>3?'<p class="muted small">'+(p.steps.length-3)+' more in the Talisman tab.</p>':'')
    +(p.changed?'<div class="toolbar">'+button('Equip these Charms','apply-charm-plan',c.id,'primary')+'</div>':'')
    +(compact?'':setTiersHtml(p)+'<p class="muted small">Set tiers from the game data ('+esc(itemCatalog.gameDataVersion||'')+'). Points only compare Charm choices; they aren’t damage. Two Charms with the same name are never picked together.</p>')+'</section>';
}
// ----- Horadric Cube for Charms (0.58.0, src/charm-cube.mjs): Craft Unique Charm, Reroll Charm Set, Charm affix rerolls
function charmCubeHtml(c,b){
  if(!c||!b)return '';
  const season=seasonFor(SEASON_RULES,c);
  if(!season?.crafting?.cube?.some(r=>r.scope==='talisman'))return '';
  const p=charmPlan(c,b);
  const lines=[];
  for(const r of uniqueCharmRoutes({build:b,items:state.items,season}))if(r.status!=='have'&&r.text)lines.push({title:'Unique Charm: '+r.target.name,text:r.text,ready:r.status==='ready'});
  if(p)for(const r of setCharmRerolls({plan:p,owned:charmOwned(c),catalog:itemCatalog,season}))lines.push({title:'Reroll Charm Set: '+tname(r.spare),text:'A spare '+r.spare.name+(r.spare.ancestral?' (Ancestral, stays Ancestral)':'')+' can become another '+setShort(r.set)+' Charm. '+r.missing.length+' of the '+(r.set.charms.length-1)+' other pieces are ones you don\u2019t own ('+r.missing.join(', ')+'), about '+Math.round(r.chance*100)+'% per try if each is equally likely. Cost: '+r.recipe.cost+'.',ready:true});
  lines.push({title:'3 to 1 Transmutation',text:'Three of the same Charm turn into one different Charm, with a new name, type and affixes. Charms can’t be enchanted or upgraded in place. A junk Charm can also go into a Horadric item: 1 Legendary item + 5 Set Charms.',ready:false});
  if(!lines.length)return '';
  return '<details class="charmcube"><summary>Horadric Cube for your Charms ('+lines.length+')</summary>'+lines.map(l=>'<div class="cubeline'+(l.ready?' ready':'')+'"><strong>'+esc(l.title)+'</strong><p>'+esc(l.text)+'</p></div>').join('')+'<p class="muted small">Recipes and costs from Maxroll\u2019s Horadric Cube page. A 3 to 1 Transmutation of Seals can add a sixth Charm slot or change the Seal’s aspect, affixes and Horadric set bonus.</p></details>';
}
function charmActsHtml(item,worn,inPlan=false){
  return '<div class="charmacts">'+(worn?button('Stash','charm-stash',item.id,'secondary small'):button('Equip','charm-equip',item.id,(inPlan?'primary':'secondary')+' small'))+flameButton(item.id,{label:'Scrap',compact:true,name:item.name})+'</div>';
}
function stashCharmsHtml(c,b){
  const own=ownedCandidates(c,state.characters,state.items).filter(x=>/^charms?\d*$/.test(x.item.slot||'')&&x.from.kind!=='worn').map(x=>x.item);
  if(!own.length)return '';
  const p=charmPlan(c,b),inPlan=new Set((p?.plan||[]).map(x=>x.item.id));
  const byGrade=list=>sortByTypeThenGrade(list,i=>({slot:'charm',name:i.name}),i=>({general:generalOf(i)}));
  const sorted=[...byGrade(own.filter(i=>inPlan.has(i.id))),...byGrade(own.filter(i=>!inPlan.has(i.id)))];
  return '<div class="stashcharms"><h3 class="listgroup">Charms in your stash <span>'+own.length+'</span></h3>'+sorted.map(i=>{const set=itemCatalog?.sets?talSetOf(i,itemCatalog):null;const same=talSameNameWorn(c,i,state.items);return '<div class="row charmrow'+(inPlan.has(i.id)?' inplan':'')+'"><button type="button" class="rowopen" data-action="item-detail" data-id="'+esc(i.id)+'" aria-label="Open '+esc(tname(i))+'"></button><div class="rowinfo"><strong>'+esc(tname(i))+'</strong>'+tid(i)+'<small>'+esc([set?set.name:i.rarity,inPlan.has(i.id)?'in your best Charms':'',same?'same name as '+slotNames[same.slot]+': equipping swaps them':''].filter(Boolean).join(' · '))+'</small></div>'+charmActsHtml(i,false,inPlan.has(i.id))+'</div>'}).join('')+'</div>';
}
function charmAdviceHtml(it,c,b){
  if(!c||!b||!it||!/^charms?\d*$/.test(it.slot||'')||!itemCatalog?.sets)return '';
  const a=talScanAdvice(it,{character:c,build:b,items:state.items,characters:state.characters,catalog:itemCatalog,owned:charmOwned(c)});
  if(!a)return '';
  const same=talSameNameWorn(c,it,state.items);
  return '<div class="charmadvice'+(a.equip?' up':'')+'"><span class="upgradetag">'+(a.equip?'Equip':'Keep in stash')+'</span><p>'+esc(a.text)+(same?' '+esc(c.name)+' already wears '+esc(tname(same.item))+' ('+esc(slotNames[same.slot])+'): two Charms with the same name can’t be worn together, so Equip swaps them.':'')+'</p></div>';
}
async function stashCharm(id){
  const c=char();if(!c)return;const it=state.items.find(i=>i.id===id);const slot=Object.keys(c.equipment||{}).find(s=>c.equipment[s]===id);
  state=unequipItem(state,c.id,id,{stashTab:openTab(sharedStashItems(state.items,c))});await save();render();
  toast((it?.name||'Charm')+' moved to the stash.',{label:'Undo',run:async()=>{state=equipItem(state,c.id,id,slot);await save();render()}});
}
async function equipCharm(id){
  const c=char();if(!c)throw new Error('Select a character first');
  const b=build(c),it=state.items.find(i=>i.id===id),open=b?.talismanLimits?.slots||charmSlotsFor(talLimits(c));
  const same=talSameNameWorn(c,it,state.items);
  let slot=same?.slot||open.find(s=>!c.equipment?.[s]);
  const worn=open.map(s=>({s,item:itemFor(c,s)})).filter(x=>x.item);
  // Unique Charm limit: a second Unique replaces the worn one
  const uniq=/^unique$/i.test(it.rarity||'')&&worn.filter(x=>/^unique$/i.test(x.item.rarity||'')).length>=(b?.talismanLimits?.uniqueCharms??1)?worn.find(x=>/^unique$/i.test(x.item.rarity||'')):null;
  if(!same&&uniq)slot=uniq.s;
  // All slots full: replace the Charm worth least to the build
  if(!slot)slot=worn.map(x=>({...x,v:talCharmValue(x.item,b).value})).sort((a,b2)=>a.v-b2.v||a.s.localeCompare(b2.s))[0]?.s;
  if(!slot)throw new Error('No Charm slot open on your Seal.');
  const before=cloneStateSharingBuilds(state),replaced=itemFor(c,slot);
  state=equipItem(state,c.id,id,slot,{stashTab:openTab(sharedStashItems(state.items,c))});
  const moved=state.items.find(i=>i.id===id);if(moved)moved.slot=slot;
  await save();render();
  toast(it.name+' equipped in '+slotNames[slot]+(replaced?'; '+replaced.name+' moved to the stash':'')+'.',{label:'Undo',run:async()=>{state=before;await save();render()}});
}
async function applyCharmPlan(){
  const c=char();if(!c)return;const b=build(c),p=charmPlan(c,b);if(!p?.changed){toast('Your Charms are already the best combination you own.');return}
  const before=cloneStateSharingBuilds(state),{assign,clear}=talPlanSlots(c,p.plan,p.limits);
  const changing=new Set([...clear,...assign.filter(a=>!a.keep).map(a=>a.slot)]);
  for(const s of changing){const id=c.equipment?.[s];if(id)state=unequipItem(state,c.id,id,{stashTab:openTab(sharedStashItems(state.items,c))})}
  for(const a of assign.filter(a=>!a.keep)){state=equipItem(state,c.id,a.itemId,a.slot);const m=state.items.find(i=>i.id===a.itemId);if(m)m.slot=a.slot}
  await save();render();
  toast('Equipped your best Charms: '+charmPlanSummary(p)+'.',{label:'Undo',run:async()=>{state=before;await save();render()}});
}
// Weapon hands (0.37.0): a two-handed weapon locks the offhand, like the Seal locks Charm slots (src/weapon-hands.mjs)
function handsOfChar(c,b){return b?.weaponHands||weaponHands(c,state.items,b,itemCatalog)}
function handsBoxHtml(c,b){
  if(!c)return '';
  const h=handsOfChar(c,b);
  const title=h.noOffhandClass?'No offhand for this class':!h.hands?'Which weapon do you wield?':h.hands==='2h'?'Two-handed weapon':'One-handed weapon + offhand';
  return '<div class="sealbox handsbox'+(!h.hands&&!h.noOffhandClass?' unknown':'')+'"><div><strong>'+esc(title)+'</strong><small>'+esc(handsSummary(h))+'</small></div>'+(h.noOffhandClass?'':'<button type="button" class="quiet small" data-action="set-hands" data-id="'+esc(c.id)+'">'+(h.source==='unknown'?'Set weapon':'Change')+'</button>')+'</div>';
}
function offhandLockedHtml(b){
  const l=b?.offhandLock;if(!l)return '';
  return '<div class="lockedcharms"><h3 class="listgroup">Locked by your weapon <span>1</span></h3><p class="muted small">Not counted as missing and not counted against your build fit.</p><div class="entry locked"><div class="entrytop"><span>Offhand</span><span>🔒</span></div><strong>'+esc(l.target?.name||'Offhand')+'</strong><p>'+esc(l.reason)+'</p></div></div>';
}
function offhandLockedVerdict(c,b){const l=b.offhandLock;return {verdict:'unusable',headline:b.weaponHands?.noOffhandClass||(c?.name||'This character')+' wields a two-handed weapon, so an offhand can’t be equipped.',reasons:[l.reason]}}
// Nick's painted 1h-weapon / 2h-weapon slot art: used once the file loads, else the drawn icon stays
const slotArtOk={};
function loadSlotArt(){for(const [k,u] of Object.entries(HAND_SLOT_ART)){const im=new Image();im.onload=()=>{slotArtOk[k]=u;if(state)render()};im.src=u}}
// 0.47.0 The bar under an aspect (Nick: "I still don't know what the heat bars are"): how good the aspect's roll is
// within the range it can roll, 0 = the lowest possible value, 100 = the best. Labelled on the card itself.
function rollBand(pos){return pos>=75?'top 25%':pos>=50?'above middle':pos>=25?'below middle':'low roll'}
function rollMeterHtml(item,pos){
  const p=item.power,u=p.unit||'',isUnique=['Unique','Mythic'].includes(item.rarity);
  const what=isUnique?'Unique roll':'Aspect roll';
  const range=Number.isFinite(p.min)&&Number.isFinite(p.max)?(p.direction==='lower'?p.max+'–'+p.min:p.min+'–'+p.max)+u.replace('[x]',''):'';
  const tip=(p.name||what)+' rolled '+p.value+u+(range?' in a range of '+range:'')+(p.direction==='lower'?' (lower is better)':'')+': '+pos+'% of the way from the worst to the best roll.';
  // 0.48.0 (Nick: "current score/potential instead of current/100"): the roll reads as a share of its range, so the
  // "now / potential" slash on the card belongs to the build score above it (itemScoreMeterHtml)
  return '<div class="rollmeter'+(pos>=75?' top':'')+'" title="'+esc(tip)+'"><div class="rollcap"><span>'+what+'</span><b>'+pos+'% of range · '+rollBand(pos)+'</b></div><div class="rollbar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pos+'" aria-label="'+esc(tip)+'"><span style="width:'+pos+'%"></span></div></div>';
}
// 0.48.0 Gear and Talisman cards: the item's build score now over its potential (most crafting can reach for this
// build), the same "32 / 74" as the inspector and stash, with the hatched bar up to the potential.
function itemScoreMeterHtml(item,target){
  if(!item||!target)return '';
  const g=gradeItem(item,target),now=g?.score;if(now==null)return '';
  if(isTal(item))return '<div class="scoremeter" title="'+esc(talScoreTitle(item,now))+'"><div class="rollcap"><span>Score</span><b class="'+scoreBand(now)+'">'+talScoreText(item,now)+' <small>general / build</small></b></div>'+fitBarHtml(now,now)+'</div>';
  const cap=itemPotential(item,target,g,planCtx(char())),o=scoreOutOf(now,cap),t=outOfTitle(now,cap,generalOf(item));
  return '<div class="scoremeter" title="'+esc(t)+'"><div class="rollcap"><span>Build score</span><b class="'+scoreBand(o.now)+'">'+o.now+' / '+(o.known?o.cap:'?')+' <small>now / potential</small></b></div>'+fitBarHtml(now,cap)+'</div>';
}
function entryHtml(item,slot,b,rank,kind){
  const target=b?.slots?.[targetSlot(b,slot)];
  const score=item?scoreItem({...item,slot:targetSlot(b,slot)},b):null;
  const pos=item?.power?rollPercent(item.power):null;
  const correctUnique=item&&['Unique','Mythic'].includes(item.rarity)&&target?.name===item.name;
  const badge=!item?'Missing':!target?'Targets not imported':correctUnique?'Correct Unique / review rolls':item.power?.name===target?.aspect?'Correct aspect / review base':score?.complete?'On target':score?.missing?.length>=2?'Upgrade item':'Review';
  const summary=kind!=='queue'&&target?priorityHtml(target,score,item):'';
  const needs=kind==='queue'&&item&&score?.missing?.length?'<p class="entryneeds">Needs '+esc(score.missing.map(a=>a.name).join(', '))+'</p>':'';
  return '<button class="entry '+(!item?'missing':'')+'" data-kind="'+(!item?'missing':score?.complete?'ready':'upgrade')+'" data-action="item-detail" data-id="'+esc(kind==='queue'?slot:item?.id||slot)+'" data-slot="'+esc(slot||'')+'"><div class="entrytop"><span>'+esc(slotNames[slot]||slot||'Objective')+'</span><span>#'+rank+'</span></div><strong>'+esc(item?tname(item):target?.name||'Unrecorded item')+(item?tid(item):'')+'</strong><p class="'+(item&&target?.aspect&&item.power?.name?(item.power.name.toLowerCase()===target.aspect.toLowerCase()?'a3':'a0'):'')+'">'+esc(item?.power?.name||target?.aspect||target?.item||'Open for acquisition details')+(item?.power?.value!=null?' · '+item.power.value+(item.power.unit||''):'')+'</p>'+(kind!=='queue'&&item&&target||pos!==null?'<div class="entrymeters">'+(kind!=='queue'?itemScoreMeterHtml(item,target):'')+(pos!==null?rollMeterHtml(item,pos):'')+'</div>':'')+'<span class="entrypills"><span class="pill '+(!item?'bad':score?.complete?'good':'prov')+'">'+esc(badge)+'</span></span>'+needs+summary+'</button>';
}
let dashTab='needs',needFilter='all';
try{const t=sessionStorage.getItem('armory-dash');if(t){const o=JSON.parse(t);dashTab=o.tab||dashTab;needFilter=o.filter||needFilter}}catch{}
function rememberDash(){try{sessionStorage.setItem('armory-dash',JSON.stringify({tab:dashTab,filter:needFilter}))}catch{}}
// Phone layout: one section at a time behind a sticky tab bar. Above 650px every section shows and the tabs are hidden.
function dashTabsHtml(tabs){return '<nav class="dashtabs" aria-label="Character sections">'+tabs.map(([key,label,count])=>'<button type="button" data-action="dash-tab" data-id="'+key+'" class="'+(key===dashTab?'on':'')+'" aria-pressed="'+(key===dashTab)+'">'+esc(label)+(count!=null?'<b>'+count+'</b>':'')+'</button>').join('')+'</nav>'}
function needFiltersHtml(counts){
  const opts=[['all','All'],['missing','Missing'],['upgrade','Upgrades'],['goal','Goals']].filter(([k])=>k==='all'||counts[k]);
  return opts.length>2?'<div class="needfilters" role="group" aria-label="Filter the list">'+opts.map(([k,l])=>'<button type="button" data-action="need-filter" data-id="'+k+'" class="'+(k===needFilter?'on':'')+'" aria-pressed="'+(k===needFilter)+'">'+l+' <span>'+counts[k]+'</span></button>').join('')+'</div>':'';
}
// The build's stat priority for one slot, compact: affixes in guide order with ✓/✕ against the equipped item,
// ↑ for the masterwork target, then the recommended temper, sockets and aspect
function priorityHtml(target,score,item){
  const plan=affixPlan(target),rows=[...plan.primary].sort((a,b)=>(a.priorityRank??99)-(b.priorityRank??99));
  const sockets=(target.sockets||[]).filter(x=>x?.name);
  if(!rows.length&&!target.temper&&!sockets.length)return '';
  const missing=new Set((score?.missing||[]).map(a=>a.name));
  const short=t=>{const first=String(t||'').split(/(?<=[.;])\s|\n/)[0];return first.length>70?first.slice(0,68)+'…':first};
  const list=rows.map((a,i)=>{const miss=item&&missing.has(a.name);return '<li class="'+(item?(miss?'miss':'have'):'')+'"><span class="pn">'+(i+1)+'.</span><span class="pa">'+esc(a.name)+(a.masterworkTarget?' <b class="mw" title="Masterwork this affix first">↑</b>':'')+(a.greaterAffix?' <b class="gax" title="Look for this as a Greater Affix">GA</b>':'')+'</span>'+(item?'<span class="pm" aria-label="'+(miss?'missing':'on your item')+'">'+(miss?'✕':'✓')+'</span>':'')+'</li>'}).join('');
  const line=(k,v)=>'<div class="prioline"><span class="pk">'+k+'</span><span>'+v+'</span></div>';
  return '<div class="prio">'+(list?'<ol>'+list+'</ol>':'')+(target.temper?line('Temper',esc(target.temper)):'')+(sockets.length?line('Sockets',sockets.map(x=>'<span class="sock" title="'+esc(x.text||'')+'">'+esc(x.name)+(x.text?' <small>'+esc(short(x.text))+'</small>':'')+'</span>').join('')):'')+(target.aspect&&!['Unique','Mythic'].includes(target.rarity)?line('Aspect',esc(target.aspect)):'')+'</div>';
}
// 0.50.0 Upgrades you own, judged two ways (src/stash-scan.mjs by): 'current' = beats what you wear right now;
// 'potential' = its best reachable score with crafting beats the equipped item's best. Remembered on this device.
let upgradeBy='current';
try{const t=localStorage.getItem('armory-upgrade-by');if(t==='potential')upgradeBy=t}catch{}
const gainWord=()=>upgradeBy==='potential'?'potential':'now';
function upgradeByHtml(){
  const opt=(k,l,h)=>'<button type="button" role="radio" data-action="upgrade-by" data-id="'+k+'" class="'+(upgradeBy===k?'on':'')+'" aria-checked="'+(upgradeBy===k)+'"><strong>'+l+'</strong><small>'+h+'</small></button>';
  return '<div class="upgradeby" role="radiogroup" aria-label="Recommend owned items by">'+opt('current','Better now','Beats your gear’s score today')+opt('potential','Better potential','Higher ceiling after crafting')+'</div>';
}
// ----- Armory workspace (0.33.0): equipment-first character view. A grouped upgrade queue (Already own / Craft /
// Farm), the character with labelled gear slots, and an inspector for the selected slot or task. Every name and
// number comes from the same calculations as before: stashScan, gradeItem, improvementPlan, farmingGuide.
const ARM_LEFT=['helm','chest','gloves','pants','boots'],ARM_RIGHT=['weapon','offhand','amulet','ring1','ring2'];
const SLOT_ICON={
  helm:'<path d="M5 14a7 7 0 0 1 14 0v6h-4v-5H9v5H5z"/><path d="M12 7v4"/>',
  chest:'<path d="M8 3l4 2 4-2 4 4-3 3v11H7V10L4 7z"/>',
  gloves:'<path d="M8 21v-6L6 10V6h2v4h1V3h2v7h1V3h2v7h1V5h2v9l-2 2v5z"/>',
  pants:'<path d="M6 3h12l1 18h-5l-2-11-2 11H5z"/>',
  boots:'<path d="M8 3h6v10l6 3v5H6v-3l2-1z"/>',
  weapon:'<path d="M20 4L9 15M20 4h-4M20 4v4M6 13l5 5M4 20l4-4"/>',
  offhand:'<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
  amulet:'<path d="M6 3c0 5 3 8 6 9 3-1 6-4 6-9M12 12l4 4-4 5-4-5z"/>',
  ring:'<circle cx="12" cy="14" r="6"/><path d="M10 4h4l1 3H9z"/>',
  talisman:'<path d="M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>'
};
function slotIcon(slot,hands=null){
  if(slot==='weapon'&&hands&&slotArtOk[hands])return '<span class="sloticon art" aria-hidden="true"><img src="'+esc(slotArtOk[hands])+'" alt=""></span>';
  const k=/^ring/.test(slot)?'ring':/^(seal|charm|talisman)/.test(slot)?'talisman':slot;return '<span class="sloticon" aria-hidden="true"><svg viewBox="0 0 24 24">'+(SLOT_ICON[k]||SLOT_ICON.talisman)+'</svg></span>'}
const slotShort=slot=>slot==='chest'?'Chest':slotNames[slot]||slot;
function planCtx(c){return {codex:codexOf(c),craftingRules:state.craftingRules||[],season:seasonFor(SEASON_RULES,c)}}
const boldOf=step=>{for(const line of [...(step?.bullets||[])].reverse()){const m=String(line).match(/\*\*(.+?)\*\*/);if(m)return m[1]}return ''};
function craftTitle(step,slot){
  const s=slotShort(slot).toLowerCase();
  return ({'Enchant Item':'Enchant your '+s,'Imprint Aspect':'Imprint your '+s,'Tempering':'Temper your '+s,'Masterworking':'Masterwork your '+s,'Add Sockets':'Socket your '+s,'Socket':'Socket your '+s})[step.action]||(step.station==='Horadric Cube'?'Reroll your '+s:step.action+': '+s);
}
// The queue: real actions only. A slot with an owned upgrade is listed once, under Already own.
function armoryTasks(c,b){
  const out={own:[],craft:[],farm:[],goal:[]};if(!c||!b)return out;
  const ownSlots=new Set(),ctx=planCtx(c);
  const cp=charmPlan(c,b);
  if(cp?.changed)out.own.push({key:'own:charms',kind:'own',slot:'talisman',title:'Equip your best Charms',sub:'Talisman · '+charmPlanSummary(cp),delta:null,plan:cp});
  for(const u of kcFilterUpgrades(state,c,stashScan({character:c,build:b,characters:state.characters,items:state.items,ctx:planCtx(c),by:upgradeBy}).upgrades)){
    if(cp&&/^charm/.test(u.slot))continue;
    if(ownSlots.has(u.slot))continue;ownSlots.add(u.slot);
    out.own.push({key:'own:'+u.slot,kind:'own',slot:u.slot,title:'Compare '+u.item.name,sub:slotShort(u.slot)+' · '+stashFrom(u,c),delta:u.delta,u});
  }
  const needs=priorityQueue(b,c.equipment,state.items);let guide=null;
  const piece=slot=>{guide??=farmingGuide({needs,build:b,catalog:itemCatalog,classIndex:classIndexOf(c,b),seasonBlock:(s=>s?e=>unavailableReason(s,e,itemCatalog):null)(seasonFor(SEASON_RULES,c)),codex:ctx.codex});return guide.pieces.find(p=>p.slot===slot)||null};
  for(const n of needs){
    if(n.status==='ready'||ownSlots.has(n.slot)||kcSlotKept(state,c,n.slot))continue;
    const target=b.slots?.[targetSlot(b,n.slot)];if(!target)continue;
    if(n.item){
      const fit=gradeItem(n.item,target),plan=fit?.score!=null?improvementPlan(n.item,target,fit,ctx):null,step=plan?.steps?.find(s=>!s.optional)||plan?.steps?.[0];
      if(step&&plan.verdict?.kind!=='replace'){out.craft.push({key:'craft:'+n.slot,kind:'craft',slot:n.slot,title:craftTitle(step,n.slot),sub:[boldOf(step),step.station].filter(Boolean).join(' · '),plan,fit});continue}
    }
    const p=piece(n.slot);
    out.farm.push({key:'farm:'+n.slot,kind:'farm',slot:n.slot,title:n.item?'Find '+(/^(gloves|pants|boots)$/.test(n.slot)?'better ':'a better ')+slotShort(n.slot).toLowerCase():'Find '+(target.name||slotShort(n.slot)),sub:slotShort(n.slot)+(p?.source?.label?' · '+p.source.label:''),piece:p});
  }
  for(const x of (b.priorityQueue||[]).filter(x=>x.status!=='completed'))out.goal.push({key:'goal:'+x.id,kind:'goal',slot:null,id:x.id,title:x.name,sub:x.group||x.status||'Goal'});
  return out;
}
let armSel=null;   // {char, key}: key is 'slot:<slot>' or a task key
try{const t=sessionStorage.getItem('armory-sel');if(t)armSel=JSON.parse(t)}catch{}
function rememberSel(){try{sessionStorage.setItem('armory-sel',JSON.stringify(armSel))}catch{}}
function armSelection(c,b,tasks){
  const all=[...tasks.own,...tasks.craft,...tasks.farm,...tasks.goal];
  let key=armSel?.char===c.id?armSel.key:null;
  if(key&&!key.startsWith('slot:')&&!all.some(t=>t.key===key))key=null;
  if(!key)key=all[0]?.key||'slot:'+(ARM_LEFT.find(s=>b?.slots?.[s]||c.equipment?.[s])||'helm');
  const picked=all.find(t=>t.key===key)||null,slot=picked?picked.slot:key.slice(5);
  return {key,slot,picked,task:picked||all.find(t=>t.slot===slot)||null};
}
function switcherHtml(c){
  if(!c)return '<div class="switcher none"><p class="muted small">No characters yet.</p>'+button('+ Create character','create-character','','secondary')+'</div>';
  const others=alpha(state.characters.filter(x=>!x.archived&&x.id!==c.id));
  const who=x=>'<span class="avatar class-'+esc(String(x.classId||'').toLowerCase())+'" aria-hidden="true"></span><span class="who"><strong>'+esc(x.name)+'</strong><small>'+esc(classLabel(x.classId))+' · Lv. '+esc(fmt(x.level))+'</small></span>';
  return '<details class="switcher"><summary aria-label="Character: '+esc(c.name)+'. Switch character">'+who(c)+'<span class="chev" aria-hidden="true">▾</span></summary><div class="switchmenu">'+others.map(o=>'<button type="button" data-action="open-character" data-id="'+esc(o.id)+'">'+who(o)+'</button>').join('')+'<button type="button" class="switchlink" data-view="home">All characters</button><button type="button" class="switchlink" data-action="create-character" data-id="">+ Create character</button></div></details>';
}
function queueHtml(c,b,tasks,sel){
  const groups=[['own','Already own'],['craft','Craft'],['farm','Farm'],['goal','Goals']];
  const total=groups.reduce((n,[k])=>n+tasks[k].length,0);
  const body=total?groups.map(([k,l])=>tasks[k].length?'<div class="qgroup q-'+k+(stashCollapsed.includes('queue:'+k)?' shut':'')+'"><button type="button" class="qlabel" data-action="queue-toggle" data-id="queue:'+k+'" aria-expanded="'+!stashCollapsed.includes('queue:'+k)+'" aria-label="'+l+', '+tasks[k].length+' item'+(tasks[k].length===1?'':'s')+'. Tap to '+(stashCollapsed.includes('queue:'+k)?'show':'hide')+'"><span><i class="qchev" aria-hidden="true">'+(stashCollapsed.includes('queue:'+k)?'▸':'▾')+'</i> '+l+'</span><b>'+tasks[k].length+'</b></button>'+(stashCollapsed.includes('queue:'+k)?'':tasks[k].map(t=>'<button type="button" class="qtask'+(t.key===sel?.key?' on':'')+'" data-action="arm-select" data-id="'+esc(t.key)+'" aria-pressed="'+(t.key===sel?.key)+'"><strong>'+esc(t.title)+'</strong><small>'+(t.delta!=null?'<span class="gain">+'+t.delta+(t.kind==='own'?' '+gainWord():' fit')+'</span> ':'')+esc(t.sub)+'</small></button>').join(''))+'</div>':'').join('')
    :'<p class="muted small qempty">'+(Object.keys(b?.slots||{}).length?'Nothing queued: every target slot is on target.':'Import a build to see what to upgrade.')+'</p>';
  return '<section class="queue" aria-label="Upgrade queue"><h2 class="queuehead">Upgrade queue</h2>'+body+'</section>';
}
function railHtml(){
  const c=char();if(!c)return switcherHtml(null);
  const b=build(c),tasks=armoryTasks(c,b);
  return switcherHtml(c)+'<div class="railqueue">'+queueHtml(c,b,tasks,armSelection(c,b,tasks))+'</div>';
}
function slotCardHtml(c,b,slot,tasks,sel){
  const target=b?.slots?.[targetSlot(b,slot)],item=itemFor(c,slot),lock=slot==='offhand'?b?.offhandLock:null,hands=b?.weaponHands?.hands||null;
  if(slot==='offhand'&&!target&&!item&&!lock)return '';
  if(lock){const on=sel.slot===slot;return '<button type="button" class="slotcard locked'+(on?' on':'')+'" data-action="arm-select" data-id="slot:offhand" aria-pressed="'+on+'" title="'+esc(lock.reason)+'">'+slotIcon(slot)+'<span class="slotbody"><strong>Offhand</strong><small>🔒 '+(b.weaponHands?.noOffhandClass?'Not for this class':'Locked · 2H')+'</small></span></button>'}
  const t=[...tasks.own,...tasks.craft,...tasks.farm].find(x=>x.slot===slot);
  const fg=item&&target?gradeItem(item,target):null,fit=fg?.score??null,fcap=fit!=null?itemPotential(item,target,fg,planCtx(c)):null;
  const [label,cls]=t?.kind==='own'?['Upgrade in stash','st-gain']:!item?[target?'Not recorded':'No target set','st-miss']:!target?['Equipped · no target','']:!t&&kcSlotKept(state,c,slot)?['Kept · your choice','st-unread']:t?.kind==='craft'?['Craft next','st-craft']:t?.kind==='farm'?['Missing target','st-miss']:['On target','st-match'];
  const on=sel.slot===slot;
  return '<button type="button" class="slotcard'+(on?' on':'')+'" data-action="arm-select" data-id="slot:'+esc(slot)+'" aria-pressed="'+on+'" title="'+esc((item?.name||target?.name||'')+(slot==='weapon'&&hands?' · '+(hands==='2h'?'two-handed':'one-handed'):''))+'">'+slotIcon(slot,hands)+'<span class="slotbody"><strong>'+esc(slotShort(slot))+'</strong><small class="'+cls+'">'+label+'</small></span>'+(fit!=null?'<b class="slotfit '+scoreBand(fit)+'" title="'+esc(isTal(item)?talScoreTitle(item,fit):outOfTitle(fit,fcap,generalOf(item)))+'">'+(isTal(item)?talScoreText(item,fit):fit+'<small>/'+(scoreOutOf(fit,fcap).cap??'?')+'</small>')+'</b>':'')+'</button>';
}
function talismanCardHtml(c,b,sel){
  const charms=Object.keys(c.equipment||{}).filter(s=>/^charm\d$/.test(s)&&c.equipment[s]).length,seal=itemFor(c,'seal');
  const open=b?.talismanLimits?.slots?.length,locked=b?.lockedSlots?.length||0,on=sel.slot==='talisman';
  const label=(seal?'Seal':'No Seal')+' · '+charms+(open?' of '+open:'')+' Charm'+(charms===1&&!open?'':'s')+(locked?' · '+locked+' locked':'');
  return '<button type="button" class="slotcard'+(on?' on':'')+'" data-action="arm-select" data-id="slot:talisman" aria-pressed="'+on+'">'+slotIcon('talisman')+'<span class="slotbody"><strong>Talisman</strong><small>'+esc(label)+'</small></span></button>';
}
const rollText=a=>a?.value==null||a.value===''?'not read':(typeof a.value==='number'&&a.unit!=='%'&&!/%/.test(a.unit||'')?'+':'')+a.value+(a.unit&&a.unit!=='flat'?a.unit:'');
function targetTableHtml(item,target,fit){
  if(!target)return '';
  let rows=[];
  if(fit?.identity)rows.push([target.name,fit.identity.matched?'This item':'Different item',fit.identity.matched?['Matches','st-match']:['Missing','st-miss']]);
  if(fit?.aspect)rows.push([target.aspect,fit.aspect.matched?(item.power?.value!=null?item.power.value+(item.power.unit||''):'imprinted'):'—',fit.aspect.matched?['Matches','st-match']:['Missing','st-miss']]);
  if(fit)for(const r of fit.affixRows.filter(r=>r.target))rows.push([r.target.name,r.item?rollText(r.item):'—',r.status==='present'?(r.item?.value==null?['Roll unread','st-unread']:['Matches','st-match']):r.status==='alternative'?['Alternative','st-craft']:r.substitute?['Alternative used','st-craft']:['Missing','st-miss']]);
  else{if(target.aspect&&!['Unique','Mythic'].includes(target.rarity))rows.push([target.aspect,'—',['Needed','st-miss']]);for(const a of affixPlan(target).primary)rows.push([a.name,'—',['Needed','st-miss']])}
  if(!rows.length)return '';
  return '<table class="targettable"><thead><tr><th scope="col">Build target</th><th scope="col">Roll</th><th scope="col">Status</th></tr></thead><tbody>'+rows.map(([n,r,[s,cl]])=>'<tr><td>'+esc(n)+'</td><td>'+esc(r)+'</td><td><span class="status '+cl+'">'+esc(s)+'</span></td></tr>').join('')+'</tbody></table>';
}
function inspectorHtml(c,b,sel){
  if(sel.slot==='talisman'){
    const n=Object.keys(c.equipment||{}).filter(s=>/^charm\d$/.test(s)&&c.equipment[s]).length;
    return '<div class="insmeta">TALISMAN</div><h2 class="institle">'+esc(itemFor(c,'seal')?tname(itemFor(c,'seal')):'Seal & Charms')+'</h2>'+tid(itemFor(c,'seal'))+sealBoxHtml(c,b)+(itemFor(c,'seal')?'<div class="insdelete"><span>Seal gone in game?</span>'+flameButton(itemFor(c,'seal').id,{name:itemFor(c,'seal').name})+'</div>':'')
      +charmPlanHtml(c,b,{compact:true})
      +'<div class="insaction"><div class="eyebrow">Next</div><strong>Review your Charms</strong><p>'+n+' Charm'+(n===1?'':'s')+' recorded'+(b?.lockedSlots?.length?', '+b.lockedSlots.length+' of the guide’s locked until your Seal has room':'')+'.</p><button type="button" class="primary" data-action="dash-tab" data-id="talisman">Open Talisman →</button></div>';
  }
  if(sel.slot==='offhand'&&b?.offhandLock){
    const it=itemFor(c,'offhand'),l=b.offhandLock;
    return '<div class="insmeta">OFFHAND · LOCKED</div><h2 class="institle">'+esc(it?.name||l.target?.name||'Offhand')+'</h2>'+handsBoxHtml(c,b)
      +'<div class="insaction"><div class="eyebrow">Locked by your weapon</div><strong>Not counted</strong><p>'+esc(l.reason)+' The build’s offhand ('+esc(l.target?.name||'target')+') isn’t listed as missing, isn’t farmed or suggested from the stash, and doesn’t lower your build fit. Switch to a one-handed weapon to count it again.</p></div>';
  }
  if(sel.picked?.kind==='goal'){const g=sel.picked;return '<div class="insmeta">GOAL</div><h2 class="institle">'+esc(g.title)+'</h2><div class="insaction"><p>'+esc(g.sub)+'</p><button type="button" class="primary" data-action="queue-detail" data-id="'+esc(g.id)+'">Open goal →</button></div>'}
  const slot=sel.slot,t=sel.task,target=b?.slots?.[targetSlot(b,slot)],own=t?.kind==='own'?t.u:null;
  const item=own?own.item:itemFor(c,slot);
  const where=own?(own.from.kind==='stash'?'Shared stash':own.from.kind==='worn'?'Worn by '+own.from.name:'Inventory'):item?'Equipped':'Not recorded';
  const fit=item&&target?gradeItem(item,target):null,score=fit?.score,cap=score!=null?itemPotential(item,target,fit,planCtx(c)):null,gen=generalOf(item);
  const rarity=item?.rarity||target?.rarity||'';
  const sub=item?(rarity?'<span class="rar">'+esc(rarity)+'</span>':'')+(item.itemPower?(rarity?' · ':'')+'Item power '+esc(item.itemPower):''):target?'Build target'+(rarity?' · <span class="rar">'+esc(rarity)+'</span>':''):'';
  let action;
  const btn=(label,act,id,s='')=>'<button type="button" class="primary" data-action="'+act+'" data-id="'+esc(id)+'"'+(s?' data-slot="'+esc(s)+'"':'')+'>'+esc(label)+' →</button>';
  if(own)action=[own.by==='potential'?(own.nowDelta>0?'Better now and after crafting':'Better after crafting'):'Compare before farming',own.item.name+' scores '+scoreLabel(own.item,own.score,own.potential)+(isTal(own.item)?' (general / build)':' (now / potential)')+' for this slot, '+(own.current?own.current.name+' scores '+scoreLabel(own.current,own.currentScore,own.currentPotential):'and the slot is empty')+(own.by==='potential'?' (+'+own.potentialDelta+' potential, '+(own.nowDelta>=0?'+':'')+own.nowDelta+' now).'+(own.nowDelta<0?' It needs crafting before it beats what you wear.':''):' (+'+own.delta+' now).')+' Compare the rolls before you equip it.',btn('Compare with equipped','stash-compare',own.item.id+'|'+slot)];
  else if(t?.kind==='craft'){const st=t.plan.steps[0];action=[t.plan.verdict?.title||'Craft next','Step 1 of '+t.plan.steps.length+': '+st.station+' — '+st.action+'. '+st.detail,btn('Open crafting plan','item-detail',item.id,slot)]}
  else if(t?.kind==='farm')action=[t.title,(t.piece?.source?.best||'See where it drops and what to look for.')+(t.piece?.source?.where?' '+t.piece.source.where:''),btn('Acquisition & sources','item-detail',item?.id||slot,slot)];
  else if(item&&kcSlotKept(state,c,slot)){const k=kcActive(state,c).find(r=>r.kind==='keep'&&r.slot===slot);action=['Kept by your choice','You chose to keep '+item.name+' here. Craft and farm suggestions for this slot are hidden while you wear it; stash items that score higher than it are still suggested.','<button type="button" class="secondary" data-action="unkeep" data-id="'+esc(k.id)+'">Show suggestions again</button>']}
  else if(!target)action=['No build target','The active build has no target for this slot, so it can’t be graded.',btn('Item details','item-detail',item?.id||slot,slot)];
  else if(!item)action=['Record this slot','Nothing is recorded here yet. Scan the item you wear to grade it.',btn('Item details','item-detail',slot,slot)];
  else action=['On target','Every target affix is on this item. Re-scan it after crafting to keep the record current.',btn('Item details','item-detail',item.id,slot)];
  const bname=b?.name?esc(b.name.replace(/\s+(Necromancer|Barbarian|Druid|Rogue|Sorcerer|Sorceress|Spiritborn|Paladin|Warlock)$/i,'')):'the build';
  return '<div class="insmeta">'+esc(slotShort(slot).toUpperCase())+' · '+esc(where.toUpperCase())+'</div><h2 class="institle">'+esc(item?.name||target?.name||slotShort(slot))+'</h2>'+(sub?'<p class="inssub">'+sub+'</p>':'')+(slot==='weapon'||slot==='offhand'?handsBoxHtml(c,b):'')
    +(score!=null?'<div class="insfit"><div class="insfitrow"><span>Fit to '+bname+' <small class="nowpot">'+(isTal(item)?'general / build':'now / potential')+'</small></span>'+outOfHtml(score,cap,{general:gen,item})+'</div>'+fitBarHtml(score,isTal(item)?score:cap)+(gen!=null&&!isTal(item)?'<div class="insgen"><span>General value</span><b title="How good the item is for any build: stats, rolls, Greater Affixes, item power">'+gen+' / 100</b></div>':'')+'</div>':'')
    +'<div class="insaction"><div class="eyebrow">Recommended action</div><strong>'+esc(action[0])+'</strong><p>'+esc(action[1])+'</p>'+action[2]+keepControlHtml(c,slot,t,own)+'</div>'
    +sameTypeStashHtml(c,b,slot,{excludeId:item?.id,currentId:own?itemFor(c,slot)?.id:item?.id})
    +targetTableHtml(item,target,fit)
    +(item&&!own?'<div class="insdelete"><span>Gone from your gear in game?</span>'+flameButton(item.id,{name:item.name})+'</div>':'')
    +'<div class="inslinks">'+(own?'<button type="button" class="linkish" data-action="item-detail" data-id="'+esc(itemFor(c,slot)?.id||slot)+'" data-slot="'+esc(slot)+'">Equipped item details →</button>':'')+'<button type="button" class="linkish" data-action="open-stash" data-id="">Open shared stash →</button><button type="button" class="linkish" data-action="item-detail" data-id="'+esc(item&&!own?item.id:slot)+'" data-slot="'+esc(slot)+'">Acquisition, other builds &amp; history →</button></div>';
}
// 0.47.0 Lists sort by item type, then build grade (src/stash-sort.mjs sortByTypeThenGrade). #rank keeps the priority.
function slotGradeOf(c,b,slot,item=itemFor(c,slot)){
  const target=b?.slots?.[targetSlot(b,slot)];
  const fit=item&&target?gradeItem(item,target):null;
  return {current:fit?.score??null,potential:null,general:item?generalOf(item):null};
}
// 0.47.0 Keep what you wear: dismiss one recommendation for one slot (src/kept-choices.mjs)
function keepControlHtml(c,slot,t,own){
  const worn=itemFor(c,slot);if(!worn||!t)return '';
  if(own)return '<button type="button" class="keepbtn" data-action="keep-swap" data-id="'+esc(own.item.id+'|'+slot)+'" title="Stop suggesting '+esc(own.item.name)+' for this slot while you wear '+esc(worn.name)+'. Other better items are still suggested.">Keep '+esc(worn.name)+' instead</button>';
  if(t.kind==='craft'||t.kind==='farm')return '<button type="button" class="keepbtn" data-action="keep-slot" data-id="'+esc(slot)+'" title="Hide craft and farm suggestions for this slot while you wear '+esc(worn.name)+'. Stash items that beat it are still suggested.">Keep wearing this for now</button>';
  return '';
}
function keptChoicesHtml(c){
  const list=kcActive(state,c);if(!list.length)return '';
  return '<section class="keptlist"><h3 class="listgroup">Kept by your choice <span>'+list.length+'</span></h3><p class="muted small">Suggestions you dismissed while you wear these items. Anything that scores higher than what you wear is still suggested.</p>'+list.map(r=>'<div class="row keptrow"><div class="rowinfo"><strong>'+esc(slotNames[r.slot]||r.slot)+': keep '+esc(itemFor(c,r.slot)?.name||r.keptName)+'</strong><small>'+esc(r.kind==='swap'?'Not suggesting '+(state.items.find(i=>i.id===r.candidateId)?.name||r.candidateName||'that item')+' instead':'Craft and farm suggestions hidden')+'</small></div><div class="rowactions"><button type="button" class="secondary small" data-action="unkeep" data-id="'+esc(r.id)+'">Show again</button></div></div>').join('')+'</section>';
}
async function keepChoice(kind,slot,candidateId){
  const c=char();const worn=itemFor(c,slot);if(!c||!worn)return;
  const cand=candidateId?state.items.find(i=>i.id===candidateId):null;
  const rec=kcRecord({character:c,slot,kind,candidateId,keptItemId:worn.id,keptName:worn.name,candidateName:cand?.name||''});
  state=kcAdd(state,rec);await save();render();
  toast(kind==='swap'?'Keeping '+worn.name+': '+(cand?.name||'that item')+' won’t be suggested for this slot.':'Keeping '+worn.name+': craft and farm suggestions for '+slotShort(slot).toLowerCase()+' are hidden.',{label:'Undo',run:async()=>{state=kcRemove(state,rec.id);await save();render()}});
}
function renderDashboard(){
  const c=char();if(!c)return '<div class="page"><h1>Armory</h1><div class="empty"><p>Create a character to see its equipment, upgrades and build guidance.</p>'+button('+ Create character','create-character','','primary')+'</div></div>';
  const b=build(c),q=getQueue(c,b),tasks=armoryTasks(c,b),sel=armSelection(c,b,tasks);
  const ranked=priorityQueue(b,c.equipment,state.items).map(x=>x.slot);
  const slots=[...ranked.filter(s=>c.equipment[s]),...Object.keys(c.equipment||{}).filter(s=>!ranked.includes(s))];
  const rankOf=new Map(slots.map((s,i)=>[s,i+1]));
  const byType=list=>sortByTypeThenGrade(list,s=>({slot:s,name:itemFor(c,s)?.name||''}),s=>slotGradeOf(c,b,s));
  const gear=byType(slots.filter(x=>x!=='seal'&&!x.startsWith('charm')));
  const talisman=byType(slots.filter(x=>x==='seal'||x.startsWith('charm')));
  const statRow=([key,label])=>'<div class="statrow"><span>'+esc(label)+'</span><span>'+esc(fmt(c.stats?.[key]??c[key]))+'</span></div>';
  const statList=statEntries(c,b),captured=statList.filter(([key])=>(c.stats?.[key]??c[key])!=null),uncaptured=statList.filter(([key])=>(c.stats?.[key]??c[key])==null);
  const stats='<div class="statgrid">'+captured.map(statRow).join('')+'</div>'+(c.sheetStats?.stats?.length?'<details class="uncaptured sheetextra"><summary>'+c.sheetStats.stats.length+' more from the character sheet</summary><div class="statgrid">'+c.sheetStats.stats.map(o=>'<div class="statrow"><span>'+esc(o.label)+'</span><span>'+esc(o.value)+'</span></div>').join('')+'</div></details>':'')+(uncaptured.length?'<details class="uncaptured"><summary>'+uncaptured.length+' more not recorded yet</summary>'+uncaptured.map(statRow).join('')+'</details>':'');
  const kindOf=x=>!x.slot?'goal':x.item?'upgrade':'missing';
  const counts={all:q.length,missing:0,upgrade:0,goal:0};for(const x of q)counts[kindOf(x)]++;
  if(needFilter!=='all'&&!counts[needFilter])needFilter='all';
  const needHtml=(x,i)=>x.slot?entryHtml(x.item,x.slot,b,i+1,'queue'):'<button class="entry missing" data-kind="goal" data-action="queue-detail" data-id="'+esc(x.id)+'"><div class="entrytop"><span>'+esc(x.group||'Objective')+'</span><span>#'+(i+1)+'</span></div><strong>'+esc(x.name)+'</strong><p>'+esc(x.status||'review')+'</p><span class="entrypills"><span class="pill prov">Provisional source</span></span></button>';
  // Sections: Equipment, Jewelry, Charms & Seals, then other goals; overall priority order (#rank) kept inside each
  const needGroups=[['Equipment',x=>x.slot&&!/^(ring\d|amulet|seal|charm\d*|charms)$/.test(x.slot)],['Jewelry',x=>/^(ring\d|amulet)$/.test(x.slot||'')],['Charms & Seals',x=>/^(seal|charm\d*|charms)$/.test(x.slot||'')],['Other goals',x=>!x.slot]];
  const indexedNeeds=q.map((x,i)=>({x,i}));
  const queueBody=q.length?needGroups.map(([label,test])=>{const list=sortByTypeThenGrade(indexedNeeds.filter(({x})=>test(x)),({x})=>({slot:x.slot||'',name:x.item?.name||x.name||''}),({x})=>x.slot?slotGradeOf(c,b,x.slot,x.item):{});if(!list.length)return '';const kinds=[...new Set(list.map(({x})=>kindOf(x)))];return '<section class="needgroup masonry '+kinds.map(k=>'has-'+k).join(' ')+'"><h3 class="listgroup">'+esc(label)+' <span>'+list.length+'</span></h3>'+list.map(({x,i})=>needHtml(x,i)).join('')+'</section>'}).join(''):'';
  const notice='<div class="notice buildnotice">'+(c.buildReviewRequired?'Season rollover recorded: review seasonal powers, skills and saved build requirements for Eternal. ':'')+'Build targets and farming routes follow this saved profile. Check its source status and game version before investing materials.</div>';
  const tabs=dashTabsHtml([['needs','Upgrades',q.length],['farm','Farm',null],['gear','Gear',gear.length],['talisman','Talisman',talisman.length],['stats','Stats',null],['build','Build',null]]);
  const cls=String(c.classId||'').toLowerCase(),{fit}=charFit(c);
  const head='<div class="armhead"><div><div class="eyebrow">'+esc(c.name)+' · '+esc(classLabel(c.classId))+' · Level '+esc(fmt(c.level))+'</div><h1>Equipment</h1><p class="lead">'+esc(poolLabel(c))+' · Paragon '+esc(fmt(c.paragon))+' · '+completion(c)+'% target slots ready</p></div>'
    +'<button type="button" class="variantchip" data-action="switch-build" data-id="'+esc(c.id)+'" aria-label="Build: '+esc(b?.name||'none')+'. Switch build"><strong>'+esc(b?.name||'No build')+'</strong><small>'+esc(fit?.variant?.name||b?.stage||'Choose a build')+' ▾</small></button></div>'
    +'<div class="toolbar charactions">'+button('Scan character','scan-character',c.id,'quiet')+button('Edit stats','edit-stats',c.id,'quiet')+button('Share','share-character',c.id,'quiet')+'</div>';
  const frame='<section class="equipframe class-'+esc(cls)+'" aria-label="Equipment slots"><div class="portrait" aria-hidden="true"></div><div class="slotcol">'+ARM_LEFT.map(s=>slotCardHtml(c,b,s,tasks,sel)).join('')+'</div><div class="slotcol">'+ARM_RIGHT.map(s=>slotCardHtml(c,b,s,tasks,sel)).join('')+talismanCardHtml(c,b,sel)+'</div></section>'
    +'<div class="equiplinks"><button type="button" data-action="dash-tab" data-id="build"><strong>Build fit · '+(fit?.score??'—')+' / 100</strong><small>Compare variants →</small></button><button type="button" data-action="dash-tab" data-id="farm"><strong>Farming routes</strong><small>Find missing gear →</small></button><button type="button" data-action="dash-tab" data-id="stats"><strong>Character stats</strong><small>Review recorded setup →</small></button></div>';
  const alerts=changesStrip(c)+seasonPanel(c)+dustPickHtml(c,b);
  return '<div class="page dash armory dash-filter-'+needFilter+'"><div class="phoneswitch">'+switcherHtml(c)+'</div>'+head
    // 0.47.0: the inspector is its own column, sticky beside everything below the portrait, so nothing waits under a gap
    +'<div class="armgrid"><div class="armcenter">'+upgradeByHtml()+frame+'</div><div class="insrail"><aside class="inspector" id="armInspector" aria-label="Selected slot"><div class="insscroll" id="armInsScroll">'+inspectorHtml(c,b,sel)+'</div><div class="insmore" aria-hidden="true">More below ▾</div></aside></div><div class="armrest">'
    +'<div class="phonequeue">'+queueHtml(c,b,tasks,sel)+'</div>'
    +(alerts?'<div class="armalerts">'+alerts+'</div>':'')
    +tabs+'<div class="four">'+panel('Missing & Upgrades','Highest impact first',stashUpgradesHtml(c,b)+(q.length?needFiltersHtml(counts):'')+(queueBody||'<div class="empty">'+(Object.keys(b?.slots||{}).length?'No open targets.':'Equipment targets have not been imported for this variant.')+'</div>')+offhandLockedHtml(b)+keptChoicesHtml(c),'needs')+panel('Character Stats','Snapshot and progression',stats+'<p class="muted" style="font-size:.73rem">Stats snapshot: '+esc(c.statsSnapshot||'not recorded')+'</p>','stats')+panel('Equipped Gear','Equipment and jewelry in priority order',handsBoxHtml(c,b)+gear.map(slot=>entryHtml(itemFor(c,slot),slot,b,rankOf.get(slot),'gear')).join('')||'<div class="empty">No equipped gear.'+(EDITION==='portable'?'':' '+button('Scan equipped gear','scan-gear',c.id,'quiet small'))+'</div>','gear')+panel('Talisman','Seal and Charms in priority order',sealBoxHtml(c,b)+charmPlanHtml(c,b)+charmCubeHtml(c,b)+(talisman.map(slot=>/^charm/.test(slot)&&itemFor(c,slot)?'<div class="charmwrap">'+entryHtml(itemFor(c,slot),slot,b,rankOf.get(slot),'talisman')+charmActsHtml(itemFor(c,slot),true)+'</div>':entryHtml(itemFor(c,slot),slot,b,rankOf.get(slot),'talisman')).join('')||'<div class="empty">No Talisman recorded.</div>')+stashCharmsHtml(c,b)+lockedCharmsHtml(b),'talisman')+'</div><section class="dashtab dashfarm sectionbox'+(dashTab==='farm'?' on':'')+'" data-tab="farm"><div class="eyebrow">FARMING GUIDE</div><h2>Where to find what you need</h2>'+farmHtml(c,b)+'</section><div class="dashtab dashbuild'+(dashTab==='build'?' on':'')+'" data-tab="build">'+fitPanel(c)+notice+'<section class="sectionbox"><h2>Build source & state</h2><p>'+esc(b?.sourceStatus||'No build source recorded')+'</p><div class="toolbar">'+button('Switch build','switch-build',c.id,'secondary')+button('Edit Build Targets','edit-build',b?.id||'','secondary')+button('Refresh Build','refresh-build',b?.id||'','quiet')+'</div></section>'+progressionSummary(c)+dashboardExtras(c,b)+'</div></div></div></div>';
}
// ----- Removing items: one at a time (Remove on each row and in the item view), or several with Select.
// Nothing is lost by accident: Undo on the toast puts them back exactly (photos too), and the last
// removed items stay under "Recently deleted" on the stash page to restore later (without photos).
// 0.68.0 (Nick, 2026-12-12): every stash row has its own checkbox, so there is no select mode. Ticked items stay
// ticked while you scroll, search or sort; the action bar (delete, move to tab) appears while anything is ticked.
let stashSelect=new Set();   // ids of ticked stash items (always only ones that are on screen)
let stashVisible=new Set();  // ids of the rows drawn by the last stash render
// 0.48.0 Stash tiles on a computer or tablet (Nick, 2026-12-09): each item shows the stats that matter without a
// tap: its aspect and roll, and up to four affixes, the ones its best build wants first (✓). Hidden on a phone.
function tileStatsHtml(i,u){
  const ch=u?.character||char(),b=ch?build(ch):null,target=b?.slots?.[targetSlot(b,u?.slot||i.slot)];
  const wanted=(target?.affixes||[]).map(a=>a.name).filter(Boolean);
  const isWanted=a=>wanted.some(w=>affixNameMatch(a.name,w));
  const affs=(i.affixes||[]).filter(a=>a?.name&&a.kind!=='implicit');
  const shown=[...affs.filter(isWanted),...affs.filter(a=>!isWanted(a))].slice(0,4);
  const val=a=>a.value==null||a.value===''?'':(typeof a.value==='number'&&!/%/.test(a.unit||'')?'+':'')+a.value+(a.unit&&a.unit!=='flat'?a.unit:'');
  const pos=i.power?rollPercent(i.power):null;
  const asp=i.power?.name?'<li class="tasp"><span title="'+esc(i.power.name)+'">'+esc(i.power.name)+'</span><b>'+esc(i.power.value!=null?i.power.value+(i.power.unit||''):'')+(pos!=null?' <small title="Roll within its range, 0-100">'+pos+'/100</small>':'')+'</b></li>':'';
  if(!asp&&!shown.length)return '';
  return '<ul class="tilestats">'+asp+shown.map(a=>'<li class="'+(isWanted(a)?'want':'')+'"><span title="'+esc(a.name)+'">'+(isWanted(a)?'✓ ':'')+(a.greaterAffix?'★ ':'')+esc(a.name)+'</span><b>'+esc(val(a))+'</b></li>').join('')+((i.affixes||[]).length>shown.length?'<li class="tmore">+'+((i.affixes||[]).length-shown.length)+' more</li>':'')+'</ul>';
}
function favButton(i,where=''){const on=isFavorite(i);return '<button type="button" class="favbtn'+(where?' '+where:'')+(on?' on':'')+'" data-action="toggle-favorite" data-id="'+esc(i.id)+'" aria-pressed="'+on+'" aria-label="'+(on?'Remove '+esc(tname(i))+' from favorites':'Mark '+esc(tname(i))+' as a favorite')+'" title="'+(on?'Favorite (tap to remove)':'Mark as favorite')+'"><span aria-hidden="true">'+(on?'★':'☆')+'</span></button>'}
function toggleFavorite(id){const it=state.items.find(x=>x.id===id);if(!it)return;if(it.favorite)delete it.favorite;else it.favorite=true;save();render()}
// 0.69.0 (Nick, 2026-12-12): stash items to scrap (a better one of the kind is kept, or no value) are drawn grey and
// can be the only ones shown. Same rule as Tidy stash (scrapRows), over the whole shared stash so tabs don't matter.
let stashScrap=new Map(),stashRole=new Map(),stashFuture=new Map();
let stashScrapOnly=(()=>{try{return localStorage.getItem('sanctuaryArmory.stashScrapOnly')==='1'}catch{return false}})();
function scrapWhy(r){return r.reason==='novalue'?'No value for any class or build: scrap it in game and here':'Scrap: '+r.better.length+' better '+(r.family==='unique'?'cop'+(r.better.length===1?'y':'ies'):'item'+(r.better.length===1?'':'s'))+' of this kind already kept'}
function roleTagHtml(id){
  const r=stashRole.get(id);if(!r||r.role==='scrap'||r.role==='keep')return '';// 0.74.3: "Keep" and the tier pill repeat the row's frame and General score
  const u=r.use,who=u?esc(u.character.name)+' · '+esc(slotNames[u.slot]||u.slot):'';
  const why=r.role==='equip'?'Best for '+who+' right now: wear it':r.role==='craft'?'Best potential for '+who+' ('+u.potential+' vs '+(u.currentPotential??'—')+' worn): craft it until it is the best now':'Kept for other builds by general value';
  return '<span class="roletag role-'+r.role+'" title="'+esc(why)+'">'+ROLE_LABEL[r.role]+(u?' · '+esc(u.character.name):'')+'</span>';
}
/** The solid gold banner across the top of an item that fits a later progression stage. */
function futureBannerHtml(names,inline=false){return names?.length?'<div class="futurebanner'+(inline?' inline':'')+'" title="Fits a later stage of the build and is at least as good as what is worn: keep it for the next step">★ Fits '+esc(names.join(' · '))+'</div>':''}
// 0.74.0 (Nick, 2026-12-12): the items a character wears show in the stash too, first in their item-type section,
// with a bright red border and "Equipped on <name>". They are extra rows: not counted in the stash, never ticked,
// scrapped or deleted from here.
function equippedRowHtml(i,uses){
  const owner=state.characters.find(c=>c.id===i.ownerCharacterId),who=owner?.name||'a character';
  const info='<div class="rowinfo"><strong title="'+esc(tname(i))+'">'+esc(tname(i))+'</strong>'+tid(i)+'<small>'+esc(/^charm\d$/.test(i.slot)?'Charm':slotNames[i.slot]||i.slot)+' · '+esc(i.rarity&&i.rarity!=='Unknown'?i.rarity+' · ':'')+(i.itemPower?i.itemPower+' IP':'')+(generalOf(i)!=null?(i.itemPower?' · ':'')+'General '+generalOf(i):'')+'</small>'+tileStatsHtml(i,undefined)+'</div>';
  return '<div class="row rowequipped"><span class="equippedtag">Equipped on '+esc(who)+'</span><button type="button" class="rowopen" data-action="item-detail" data-id="'+esc(i.id)+'" aria-label="Open '+esc(tname(i))+', equipped on '+esc(who)+'" title="Open item details"></button>'+info+'<div class="rowactions">'+button('Compare','compare-item',i.id,'secondary')+'</div></div>';
}
function stashRowHtml(i,uses,opts={}){
  if(opts.equipped)return equippedRowHtml(i,uses);
  const scrap=stashScrap.get(i.id);
  const fut=stashFuture.get(i)||[],futNames=futureStageNames(fut),role=stashRole.get(i.id)?.role,better=!scrap&&(role==='equip'||role==='craft'||fut.some(f=>f.better));
  const tab=Number(i.stashTab)||null,tri=i.triage?.tier;
  const info='<div><strong title="'+esc(tname(i))+'">'+esc(tname(i))+'</strong>'+tid(i)+formerHtml(i)+'<small>'+esc(/^charm\d$/.test(i.slot)?'Charm':slotNames[i.slot]||i.slot)+' · '+esc(i.rarity&&i.rarity!=='Unknown'?i.rarity+' · ':'')+(tab?'Tab '+tab:'No tab')+(generalOf(i)!=null?' · General '+generalOf(i):'')+'</small>'+roleTagHtml(i.id)+(scrap?'<span class="scraptag" title="'+esc(scrapWhy(scrap))+'">Scrap · '+esc(scrap.reason==='novalue'?'no value':'better kept')+'</span>':'')+bestUseHtml(uses.get(i.id),i)+tileStatsHtml(i,uses.get(i.id))+'</div>';
  stashVisible.add(i.id);
  const on=stashSelect.has(i.id);
  return '<div class="row'+(scrap?' rowscrap':'')+(better?' rowbetter':'')+(futNames.length?' rowfuture':'')+(tri?' rowtier-'+tri:'')+(opts.grouped?' ingroup':'')+(on?' picked':'')+'">'+futureBannerHtml(futNames)+'<button type="button" class="rowopen" data-action="item-detail" data-id="'+esc(i.id)+'" aria-label="Open '+esc(tname(i))+'" title="Open item details"></button><label class="rowpick" title="Select this item"><input type="checkbox" data-stash-pick="'+esc(i.id)+'"'+(on?' checked':'')+' aria-label="Select '+esc(tname(i))+'"></label>'+info.replace('<div>','<div class="rowinfo">')+favButton(i,'corner')+'<div class="rowactions">'+button('Equip','equip-pick',i.id,'primary')+button('Compare','compare-item',i.id,'secondary')+flameButton(i.id,{name:i.name})+'</div></div>';
}
// ----- 0.54.0 Tidy stash (src/stash-tidy.mjs): items better copies already cover, listed in Game order so they
// can be cleared from the in-game vault. Favorites and upgrades for a character never appear.
let tidyPick=null;
/** 0.69.0: which stash items to scrap, and why: a better copy of the same kind already kept ('covered'), or no value
 *  to any class or build ('novalue': weak for every class, and no character's build can use it now or after crafting). */
function scrapRows(items,uses){
  const gv=i=>{const g=generalValue(i);return {score:g.score,potential:g.potential}};
  const noValue=i=>isNoValue(generalValue(i),uses.get(i.id),{keepAt:GENERAL_KEEP_AT,potAt:GENERAL_POTENTIAL_AT,goodAt:GOOD_AT,swapAt:WORTH_SWAP_AT,potentialAt:POTENTIAL_AT,tal:isTal(i)});
  // 0.71.0: a craft target (best potential for a character's build) is never scrap
  const craft=craftTargets(items,uses);
  // 0.73.0 (Nick, 2026-12-12): an item that fits a LATER stage of a build's progression (Endgame, Pushing) is never scrap
  stashFuture=futureStageFits({items,builds:state.builds.filter(b=>!b.archived),characters:state.characters,allItems:state.items,ctx:{craftingRules:state.craftingRules||[]}});
  // 0.72.0: Charms are compared per set piece (Mlor of the Den Mother), worn copies included; the only one is always kept
  const key=stashKey(selectedStash()),wornIds=new Set(state.characters.filter(c=>stashKey(c)===key).flatMap(c=>Object.values(c.equipment||{})).filter(Boolean));
  const worn=state.items.filter(i=>wornIds.has(i.id)&&/^charms?\d*$/.test(i.slot||''));
  const charmKey=i=>{const c=charmInfo(i);return c.kind==='set'?String(c.set).toLowerCase()+'|'+String(c.piece).toLowerCase():null};
  return tidyStash(items,{valueOf:gv,charmKey,worn,isProtected:i=>Boolean(uses.get(i.id)?.upgrade)||craft.has(i.id)||stashFuture.has(i),noValue,hands:i=>handsOf(i,itemCatalog)});
}
function tidyCandidates(){
  const scope=selectedStash(),key=stashKey(scope),items=sharedStashItems(state.items,scope);
  const people=state.characters.filter(c=>stashKey(c)===key);
  const uses=bestUses({items:state.items,characters:people,resolveBuild:c=>build(c),ctxFor:planCtx});
  const found=scrapRows(items,uses);
  const by=new Map(found.map(f=>[f.item.id,f]));
  return {scope,total:items.length,rows:sortStashItems(found.map(f=>f.item),{key:'game'}).map(i=>by.get(i.id))};
}
function tidyDialog(){
  const {scope,total,rows}=tidyCandidates();
  const ids=new Set(rows.map(r=>r.item.id));
  tidyPick=new Set([...(tidyPick||ids)].filter(id=>ids.has(id)));
  const body=rows.length?'<p class="muted">These '+rows.length+' of '+total+' items in the '+esc(poolLabel(scope))+' stash can go: a better one of the same kind is already kept (best 3 rings and 2 of anything else; a set Charm is only compared with the same piece of the same set, so the only Mlor of a set always stays, and a worn better copy counts; two-handed weapons, one-handed weapons and offhands each compete among themselves; a Unique only counts against copies of itself), or the item is no use to any class or build. Listed in Game order so you can find them in your in-game vault. Tap ★ to keep one.</p><div class="list tidylist">'+rows.map(r=>{const i=r.item,top=r.better[0],tg=generalOf(top);return '<label class="row tidyrow"><input type="checkbox" data-tidy-pick="'+esc(i.id)+'"'+(tidyPick.has(i.id)?' checked':'')+' aria-label="Remove '+esc(tname(i))+'"><div class="rowinfo"><strong>'+esc(tname(i))+'</strong>'+tid(i)+'<small>'+esc((/^charm\d$/.test(i.slot)?'Charm':slotNames[i.slot]||i.slot)+' · '+(i.rarity&&i.rarity!=='Unknown'?i.rarity+' · ':'')+(i.itemPower?i.itemPower+' IP · ':'')+(Number(i.stashTab)?'Tab '+i.stashTab:'No tab')+(generalOf(i)!=null?' · General '+generalOf(i):''))+'</small><small class="tidywhy">'+esc(r.reason==='novalue'?'No value for any class or build':r.better.length+' better'+(r.family==='unique'?' cop'+(r.better.length===1?'y':'ies'):'')+' already kept'+(r.family==='unique'?'':'. Best: '+tname(top)+(tg!=null?' (General '+tg+')':'')))+'</small></div>'+favButton(i,'corner').replace('toggle-favorite','tidy-keep')+'</label>';}).join('')+'</div><div class="toolbar">'+button(tidyPick.size===rows.length?'Clear all':'Select all','tidy-all','','quiet')+'<button type="button" class="danger" data-action="tidy-remove" id="tidyRemove"'+(tidyPick.size?'':' disabled')+'>Remove '+tidyPick.size+'</button>'+button('Close','close-modal','','secondary')+'</div>':'<p class="muted">Nothing to tidy: no item in this stash is covered by better ones. Favorites and upgrades for your characters are never listed.</p><div class="toolbar">'+button('Close','close-modal','','secondary')+'</div>';
  openModal('Tidy stash','STASH',body);
}
function selectBarHtml(){
  const n=stashSelect.size;
  return '<div class="selectbar" role="toolbar" aria-label="Selected stash items"'+(n?'':' hidden')+'><div class="selhead"><span id="selCount">'+n+' selected</span><button type="button" class="danger" data-action="stash-remove-selected" id="selRemove">Delete'+(n?' '+n:'')+'</button></div><div class="selbtns">'+button('Select all','stash-select-all','','quiet')+button('Clear','stash-select-clear','','quiet')+'<select id="selTab" aria-label="Move selected items to a stash tab"><option value="">Move to tab…</option>'+Array.from({length:STASH_CAPACITY/TAB_SIZE},(_,k)=>'<option value="'+(k+1)+'">Tab '+(k+1)+'</option>').join('')+'</select></div></div>';
}
function removedHtml(){
  const list=state.removedItems||[];
  if(!list.length)return '';
  const when=at=>{const d=new Date(at);return isNaN(d)?'':d.toLocaleDateString(undefined,{month:'short',day:'numeric'})};
  return '<details class="sectionbox removedbox"><summary>Recently deleted <span>'+list.length+'</span></summary><p class="muted small">Restore puts an item back in the stash, or on the character that wore it if that slot is still empty. Photos aren’t kept here.</p><div class="list">'+list.map(r=>'<div class="row"><div><strong>'+esc(tname(r.item))+'</strong>'+tid(r.item)+'<small>'+esc(slotNames[r.item.slot]||r.item.slot)+' · removed '+esc(when(r.removedAt))+(r.equippedBy?.length?' · was equipped':'')+'</small></div><div class="rowactions">'+button('Restore','restore-removed',r.item.id,'secondary')+'</div></div>').join('')+'</div><div class="toolbar">'+button('Clear this list','purge-removed','','quiet')+'</div></details>';
}
/** Bring the action bar, row ticks and group ticks in line with stashSelect without re-drawing the page. */
function updateSelectBar(){
  const n=stashSelect.size;
  for(const box of document.querySelectorAll('[data-stash-pick]')){const on=stashSelect.has(box.dataset.stashPick);box.checked=on;box.closest('.row')?.classList.toggle('picked',on)}
  for(const box of document.querySelectorAll('[data-stash-pick-group]')){
    const ids=box.dataset.stashPickGroup.split(' ').filter(Boolean),c=ids.filter(id=>stashSelect.has(id)).length;
    box.checked=c>0&&c===ids.length;box.indeterminate=c>0&&c<ids.length;
  }
  const bar=document.querySelector('.selectbar');if(!bar)return;
  bar.hidden=!n;
  if($('selCount'))$('selCount').textContent=n+' selected';
  const rm=$('selRemove');if(rm)rm.textContent='Delete'+(n?' '+n:'');
  if($('selTab')&&!n)$('selTab').value='';
}
async function moveToTab(ids,tab){
  const items=sharedStashItems(state.items,selectedStash()),cap=stashCapacity(items),moving=ids.filter(id=>Number(state.items.find(i=>i.id===id)?.stashTab)!==tab);
  const room=cap.tabs[tab-1].free;
  if(moving.length>room){toast('Tab '+tab+' has room for '+room+' more item'+(room===1?'':'s')+', and '+moving.length+' are selected.');render();return}
  for(const id of moving){const it=state.items.find(i=>i.id===id);if(it)it.stashTab=tab}
  stashSelect.clear();await save();render();toast('Moved '+moving.length+' item'+(moving.length===1?'':'s')+' to tab '+tab+'.');
}
async function removeWithUndo(ids){
  const r=removeItems(state,ids);if(!r.removed.length)return;
  state=r.state;for(const x of r.removed)stashSelect.delete(x.item.id);await save();if($('modal').open)closeModal();render();
  const names=r.removed.map(x=>x.item.name),one=names.length===1;
  const was=r.removed.filter(x=>x.equippedBy?.length).length;
  toast((one?'Deleted '+names[0]:'Deleted '+names.length+' items')+(was?(one?' and cleared its slot':' and cleared '+was+' equipped slot'+(was===1?'':'s')):'')+'.',{label:'Undo',run:async()=>{state=restoreItems(state,r.removed);await save();render();toast(one?names[0]+' is back.':names.length+' items are back.')}});
}
// ----- 0.44.0 Stash sort (src/stash-sort.mjs): current score, potential, general value or item type, either
// direction, remembered on this device. Ties are alphabetical; unscored items go last.
const STASH_SORT_KEY='sanctuaryArmory.stashSort';
let stashSort=(()=>{try{return normalizeStashSort(JSON.parse(localStorage.getItem(STASH_SORT_KEY)||'null'))}catch{return normalizeStashSort(null)}})();
function setStashSort(next){stashSort=normalizeStashSort(next);try{localStorage.setItem(STASH_SORT_KEY,JSON.stringify(stashSort))}catch{}render()}
// 0.68.0: "Item type" (sections) and "Same name together" are checkboxes on top of the sort, remembered on this device.
const STASH_GROUP_KEY='sanctuaryArmory.stashGroup';
let stashGroup=(()=>{try{return normalizeStashGroup(JSON.parse(localStorage.getItem(STASH_GROUP_KEY)||'null'))}catch{return normalizeStashGroup(null)}})();
function setStashGroup(next){stashGroup=normalizeStashGroup({...stashGroup,...next});try{localStorage.setItem(STASH_GROUP_KEY,JSON.stringify(stashGroup))}catch{}render()}
function stashValue(i,uses){
  const u=uses.get(i.id),t=i.triage?.basis==='this build'?i.triage:null;
  const current=u?.score??t?.current??null;
  // Charms and Seals can't be upgraded in place (0.66.0): no potential, so it sorts as the score now
  return {current,potential:isTal(i)?current:(u?.potential??t?.potential??null),general:generalOf(i),upgrade:Boolean(u?.upgrade)};
}
function stashSortHtml(){
  const {key,dir}=stashSort,meta=STASH_SORTS.find(s=>s.id===key);
  const dirLabel=dir==='desc'?'High → low':'Low → high';
  return '<div class="stashsort"><label for="stashSort">Sort</label><select id="stashSort" aria-label="Sort stash items">'+STASH_SORTS.map(s=>'<option value="'+s.id+'"'+(s.id===key?' selected':'')+'>'+esc(s.label)+'</option>').join('')+'</select>'
    +(meta?.dirs===false?'':'<button type="button" class="quiet sortdir" data-action="stash-sort-dir" aria-label="Sort direction: '+esc(dirLabel)+'. Tap to reverse"><span class="sortdir-icon" aria-hidden="true">'+(dir==='desc'?'▼':'▲')+'</span><span class="sortdir-label">'+esc(dirLabel)+'</span></button>')+'</div>'
    +'<div class="stashchecks"><label class="stashcheck"><input type="checkbox" id="stashByType"'+(stashGroup.type?' checked':'')+'><span>Item type</span></label><label class="stashcheck"><input type="checkbox" id="stashByName"'+(stashGroup.name?' checked':'')+'><span>Same name together</span></label></div>';
}
function groupPickHtml(ids,label){
  return '<label class="grouppick" title="Select all in this group"><input type="checkbox" data-stash-pick-group="'+esc(ids.join(' '))+'" aria-label="Select all '+esc(label)+'"></label>';
}
/** Rows of one list; with "Same name together" on, items sharing a name sit under one heading, best first. */
function stashRunHtml(list,uses,byName=false){
  // 0.74.3 (Nick): named groups are for Charms only; a weapon or armour with two copies stays as ordinary rows
  if(!stashGroup.name||!byName)return list.map(i=>stashRowHtml(i,uses)).join('');
  return groupByName(list,i=>/^charms?\d*$/.test(i.slot||'')).map(e=>{
    if(!e.group)return stashRowHtml(e.item,uses);
    const g=e.group;
    return '<h4 class="listgroup namegroup"><span class="nametitle">'+esc(g.name)+' <span class="typecount">'+g.items.length+'</span></span>'+groupPickHtml(g.items.map(i=>i.id),g.items.length+' '+g.name)+'</h4>'
      +g.items.map(i=>stashRowHtml(i,uses,{grouped:true})).join('');
  }).join('');
}
// Charm sub-sections: Uniques, then each set (A-Z) with a section per piece (A-Z). Set names come from the game data.
function charmInfo(i){
  if(/^(unique|mythic)$/i.test(i.rarity||''))return {kind:'unique'};
  const n=String(i.name||'').toLowerCase().replace(/\s+/g,' ').trim(),entry=itemCatalog?.items?.find(x=>x.typeName==='Charm'&&x.name.toLowerCase()===n);
  const parts=charmNameParts(i.name);
  if(entry?.rarity==='Unique'||entry?.rarity==='Mythic')return {kind:'unique'};
  const set=entry?.setKey&&itemCatalog.sets?.[entry.setKey];
  if(set&&parts)return {kind:'set',set:set.name||set.short||parts.set,piece:parts.piece};
  if(/^set$/i.test(i.rarity||'')&&parts)return {kind:'set',set:parts.set,piece:parts.piece};
  return {kind:'other'};
}
// A folding heading for a Charm sub-section: same look, storage (stashCollapsed) and toggle as the type sections.
function charmHeadHtml(tag,cls,id,label,count,ids,extra=''){
  const key='charm:'+id,shut=!stashSearch.trim()&&stashCollapsed.includes(key);
  return '<'+tag+' class="listgroup namegroup '+cls+(shut?' shut':'')+'"><button type="button" class="typetoggle charmtoggle" data-action="stash-type-toggle" data-id="'+esc(key)+'" aria-expanded="'+!shut+'" aria-label="'+esc(label)+', '+count+' item'+(count===1?'':'s')+'. Tap to '+(shut?'show':'hide')+'"><span class="typechev" aria-hidden="true">'+(shut?'▸':'▾')+'</span><span class="nametitle">'+esc(label)+' <span class="typecount">'+count+'</span>'+extra+'</span></button>'+(shut||!ids.length?'':groupPickHtml(ids,count+' '+label))+'</'+tag+'>';
}
function charmSectionsHtml(list,uses){
  const open=id=>stashSearch.trim()||!stashCollapsed.includes('charm:'+id);
  return groupCharmsBySet(list,charmInfo).map(g=>{
    if(!g.pieces)return charmHeadHtml('h4','charmset',g.id,g.label,g.items.length,g.items.map(i=>i.id))+(open(g.id)?stashRunHtml(g.items,uses,true):'');
    return charmHeadHtml('h4','charmset',g.id,g.label,g.count,g.pieces.flatMap(p=>p.items.map(i=>i.id)))
      +(open(g.id)?g.pieces.map(p=>charmHeadHtml('h5','charmpiece',p.id,p.label,p.items.length,p.items.map(i=>i.id))+(open(p.id)?stashRunHtml(p.items,uses,true):'')).join(''):'');
  }).join('');
}
// 0.77.2 (Nick, 2026-12-13): Seals and Charms share one Talisman section, with a Seals and a Charms subsection.
// Each subsection counts its own worn items; a worn row is any item a character's equipment slots hold.
let worn_for_render=new Set();
function talismanSectionsHtml(list,uses){
  const wornSet=worn_for_render,isWorn=i=>wornSet.has(i);
  const part=(label,test)=>{
    const all=list.filter(i=>test(i.slot||'')),mine=all.filter(i=>!isWorn(i)),w=all.filter(isWorn);
    if(!all.length)return '';
    const id='talisman-'+label.toLowerCase(),shut=!stashSearch.trim()&&stashCollapsed.includes('charm:'+id);
    const extra=w.length?' <span class="typecount wearcount" title="Worn by a character, not in the stash">+'+w.length+' equipped</span>':'';
    const head=charmHeadHtml('h4','talismansub',id,label,mine.length,mine.map(i=>i.id),extra);
    if(shut)return head;
    return head+'<div class="talisman-body">'+w.map(i=>stashRowHtml(i,uses,{equipped:true})).join('')
      +(label==='Charms'?'<div class="talcharms">'+charmSectionsHtml(mine,uses)+'</div>':stashRunHtml(mine,uses))+'</div>';
  };
  return part('Seals',s=>s==='seal')+part('Charms',s=>/^charms?\d*$/.test(s));
}
function sortedStashRowsHtml(items,uses,worn=[]){
  stashVisible=new Set();
  const wornIds=new Set(worn.map(i=>i.id)),sorted=sortStashItems([...items.filter(i=>!wornIds.has(i.id)),...worn],stashSort,i=>stashValue(i,uses),{byType:stashGroup.type});
  worn_for_render=new Set(worn);const wornSet=worn_for_render,isWorn=i=>wornSet.has(i),wornRows=l=>l.filter(isWorn).map(i=>stashRowHtml(i,uses,{equipped:true})).join(''),stashOnly=l=>l.filter(i=>!isWorn(i));
  if(!stashGroup.type){
    if(stashSort.key!=='game')return wornRows(sorted)+stashRunHtml(stashOnly(sorted),uses);
    return wornRows(sorted)+groupByFavorite(stashOnly(sorted)).map(g=>'<h3 class="listgroup stashtype stashfavgroup"><span>'+(g.id==='fav'?'<span class="favstar" aria-hidden="true">★</span> ':'')+esc(g.label)+' <span class="typecount">'+g.items.length+'</span></span></h3>'+stashRunHtml(g.items,uses)).join('');
  }
  // 0.50.0: each type heading folds its section away; the count stays on the heading. A typed search
  // opens every section so matches are never hidden. 0.74.0: worn items lead each section and are not in the count.
  const searching=Boolean(stashSearch.trim());
  return groupByType(sorted).map(g=>{
    const shut=!searching&&stashCollapsed.includes(g.id),mine=stashOnly(g.items),wornN=g.items.length-mine.length;
    const extra=wornN?' <span class="typecount wearcount" title="Worn by a character, not in the stash">+'+wornN+' equipped</span>':'';
    return '<h3 class="listgroup stashtype'+(shut?' shut':'')+'"><button type="button" class="typetoggle" data-action="stash-type-toggle" data-id="'+esc(g.id)+'" aria-expanded="'+!shut+'" aria-label="'+esc(g.label)+', '+mine.length+' item'+(mine.length===1?'':'s')+(wornN?', plus '+wornN+' equipped':'')+'. Tap to '+(shut?'show':'hide')+'"><span class="typechev" aria-hidden="true">'+(shut?'▸':'▾')+'</span>'+esc(g.label)+' <span class="typecount">'+mine.length+'</span>'+extra+'</button>'+(shut||!mine.length?'':groupPickHtml(mine.map(i=>i.id),mine.length+' '+g.label))+'</h3>'
      +(shut?'':g.id==='talisman'?talismanSectionsHtml(g.items,uses):wornRows(g.items)+stashRunHtml(mine,uses));
  }).join('');
}
const STASH_COLLAPSE_KEY='sanctuaryArmory.stashCollapsed';
function stashFoldAllHtml(items){
  const ids=[...new Set(items.map(i=>typeFamily(i).id))],allShut=ids.length>0&&ids.every(id=>stashCollapsed.includes(id));
  return '<button type="button" class="quiet foldall" data-action="stash-fold-all" data-id="'+(allShut?'open':'shut')+'">'+(allShut?'Open all':'Collapse all')+'</button>';
}
function foldAllStash(mode,items){
  const ids=[...new Set(items.map(i=>typeFamily(i).id))];
  stashCollapsed=mode==='open'?stashCollapsed.filter(x=>!ids.includes(x)):normalizeCollapsedTypes([...stashCollapsed,...ids]);
  try{localStorage.setItem(STASH_COLLAPSE_KEY,JSON.stringify(stashCollapsed))}catch{}render();
}
let stashCollapsed=(()=>{try{return normalizeCollapsedTypes(JSON.parse(localStorage.getItem(STASH_COLLAPSE_KEY)||'[]'))}catch{return []}})();
function toggleStashType(id){stashCollapsed=toggleCollapsedType(stashCollapsed,id);try{localStorage.setItem(STASH_COLLAPSE_KEY,JSON.stringify(stashCollapsed))}catch{}render()}
// ----- Stash space: 7 tabs × 50 items per shared stash (src/stash-triage.mjs). The inventory isn't counted.
let stashTabFilter=null;   // show one tab on the stash page (null = all, 0 = items with no tab)
let stashSearch='';
function capacityLine(cap){return cap.used+' of '+cap.capacity+' spaces used · '+cap.free+' free'}
function capacityNote(scope=selectedStash()){const cap=stashCapacity(sharedStashItems(state.items,scope));return cap.level==='ok'?'':' Stash '+cap.used+'/'+cap.capacity+(cap.level==='near'?': nearly full.':': full.')}
function capacityTabsHtml(items){
  const cap=stashCapacity(items);
  const chip=(id,label,count,level,on)=>'<button type="button" class="captab lv-'+level+(on?' on':'')+'" data-action="stash-tab" data-id="'+id+'" aria-pressed="'+on+'"><b>'+esc(label)+'</b><small>'+count+'</small></button>';
  return '<nav class="captabs" aria-label="Filter stash by tab">'+chip('all','All',cap.used,'ok',stashTabFilter==null)+cap.tabs.map(t=>chip(t.tab,'Tab '+t.tab,t.count+'/'+TAB_SIZE,t.level,stashTabFilter===t.tab)).join('')+(cap.noTab?chip(0,'No tab',cap.noTab,'ok',stashTabFilter===0):'')+'</nav>';
}
function capacityHtml(items){
  const cap=stashCapacity(items),pct=Math.min(100,Math.round(100*cap.used/cap.capacity));
  const warn=cap.level==='ok'?'':'<p class="capwarn">'+(cap.level==='near'?'Nearly full: '+cap.free+' spaces left.':cap.level==='full'?'The stash is full.':'More items are recorded than the stash holds ('+cap.used+' of '+cap.capacity+'). Some may already be salvaged in game.')+' Use Bulk scan to find what is safe to salvage.</p>';
  return '<section class="stashcap lv-'+cap.level+'"><div class="caphead"><strong>Stash space</strong><span>'+esc(capacityLine(cap))+'</span></div><div class="capbar"><i style="width:'+pct+'%"></i></div>'
    +warn
    +'<p class="muted small">'+STASH_CAPACITY/TAB_SIZE+' tabs of '+TAB_SIZE+' items. Your character’s inventory isn’t counted.'+(cap.noTab?' '+cap.noTab+' item'+(cap.noTab===1?' has':'s have')+' no tab yet: tick them, then use Move to tab.':'')+'</p></section>';
}
function stashSearchText(item,uses){
  const use=uses.get(item.id),tri=item.triage||{};
  return [item.id,tname(item),...formerNameList(item),item.slot,slotNames[item.slot],item.rarity,item.itemPower,item.power?.name,item.power?.value,
    ...(item.affixes||[]).flatMap(a=>[a.name,a.value,a.unit]),tri.tier,TIER_TAG[tri.tier],tri.score,tri.current,tri.potential,
    generalOf(item),use?.character?.name,use?.slot,slotNames[use?.slot],use?.score,use?.potential]
    .filter(value=>value!==null&&value!==undefined&&value!=='').join(' ').toLocaleLowerCase();
}
function renderInventory(){
  const scope=selectedStash(),key=stashKey(scope),items=sharedStashItems(state.items,scope);
  const tabItems=stashTabFilter==null?items:items.filter(i=>(Number(i.stashTab)||0)===stashTabFilter);
  const pools=new Map([['eternal',{realm:'eternal'}]]);
  for(const record of [...state.characters,...state.items]){const k=stashKey(record);if(k)pools.set(k,record)}
  if(key)pools.set(key,scope);
  const people=state.characters.filter(c=>stashKey(c)===key);
  const unassigned=state.items.filter(i=>i.location==='stash'&&!stashKey(i));
  const uses=bestUses({items:state.items,characters:people,resolveBuild:c=>build(c),ctxFor:planCtx});
  stashScrap=new Map(scrapRows(items,uses).map(r=>[r.item.id,r]));
  stashRole=stashRoles(items,uses,{scrapIds:new Set(stashScrap.keys())});
  const query=stashSearch.trim().toLocaleLowerCase(),found=query?tabItems.filter(i=>stashSearchText(i,uses).includes(query)):tabItems;
  const scrapInTab=tabItems.filter(i=>stashScrap.has(i.id)).length;
  const shown=stashScrapOnly?found.filter(i=>stashScrap.has(i.id)):found;
  // Draw the rows first: it notes which items are on screen, and only those can stay ticked.
  // 0.74.0: worn gear shows too (whole-stash view only, hidden by the scrap-only filter), matching the search
  // 0.77.1: only what a character's equipment slots point at (stale location flags had listed 10 Charms)
  const wornAll=wornItems(people,state.items);
  const worn=stashTabFilter==null&&!stashScrapOnly?(query?wornAll.filter(i=>stashSearchText(i,uses).includes(query)):wornAll):[];
  const rowsHtml=shown.length||worn.length?sortedStashRowsHtml(shown,uses,worn):'';
  if(!shown.length)stashVisible=new Set();
  for(const id of [...stashSelect])if(!stashVisible.has(id))stashSelect.delete(id);
  const options=[...pools].sort(([a],[b])=>a.localeCompare(b)).map(([k,r])=>'<option value="'+esc(k)+'" '+(k===key?'selected':'')+'>'+esc(poolLabel(r))+'</option>').join('');
  return '<div class="page"><div class="heading"><div><div class="eyebrow">SHARED STORAGE</div><h1>'+esc(poolLabel(scope))+' Stash</h1><p class="lead">Characters share storage by Seasonal or Eternal status. Seasonal storage is kept separate for each season.</p></div><div class="headbtns">'+button('Bulk scan','bulk-scan','','secondary')+button('Scan or Add Item','scan-item','','primary')+'</div></div><div class="headingcontrols"><label class="field"><span class="fieldlabel">Shared stash</span><select id="stashPool">'+options+'</select></label></div><div class="uselabel">Character:</div><div class="personlist">'+(alpha(people).map(c=>'<div>'+esc(c.name)+'</div>').join('')||'<div>No saved characters in this stash</div>')+'</div><p class="muted">'+items.length+' stored items. All classes can share this stash; equipping still checks class restrictions.</p>'+(unassigned.length?'<div class="notice">'+unassigned.length+' stored items have unassigned character type or season. Set these fields in their item records before they can enter a shared stash.</div>':'')+'<div class="toolbar">'+button('Tidy stash','tidy-stash','','secondary')+button('Season Rollover & Withdrawals','open-seasons','','secondary')+button('Season-end merge review','merge-review',scope.realm==='seasonal'?scope.season:'','secondary')+'</div>'+capacityHtml(items)+stashScanSummary(uses,items)+'<div class="stashbrowse stashtabsbar">'+capacityTabsHtml(items)+selectBarHtml()+'</div><div class="stashbrowse stashfilters"><div class="stashfilterrow"><label class="stashsearch"><span class="fieldlabel">Find items</span><input id="stashSearch" class="search" type="search" placeholder="Name, affix, rarity, score" value="'+esc(stashSearch)+'" aria-label="Search stash item names, affixes, rarity, and scores" autocomplete="off"></label>'+(tabItems.length>1?stashSortHtml():'')+'</div><div class="stashscraprow"><label class="stashcheck scrapcheck"><input type="checkbox" id="stashScrapOnly"'+(stashScrapOnly?' checked':'')+'><span>Only items to scrap ('+scrapInTab+')</span></label><small class="muted">Grey rows: a better one of the kind is already kept, or no use to any class or build.</small></div><div class="stashcountrow">'+(stashGroup.type&&tabItems.length>1&&!stashSearch.trim()?stashFoldAllHtml(shown):'')+'<small class="stashmatchcount" aria-live="polite">'+shown.length+' of '+tabItems.length+' items shown</small></div></div><div class="list stashlist">'+(rowsHtml||'<div class="empty">'+(stashScrapOnly&&found.length?'Nothing to scrap here: every item in this view is worth keeping.':query?'No items match this search in the selected tab.':items.length?'No items recorded in this tab.':'No items in this stash. Scan an item and choose Store to add it here, or use Bulk scan for several at once.')+'</div>')+'</div>'+(unassigned.length?'<section class="sectionbox"><h2>Unassigned storage</h2>'+alpha(unassigned).map(i=>'<div class="row"><strong>'+esc(i.name)+'</strong><div class="rowactions">'+button('Inspect / Assign','item-detail',i.id,'quiet')+flameButton(i.id,{name:i.name})+'</div></div>').join('')+'</section>':'')+removedHtml()+'</div>';
}
const setupLabels={gear:'Equipment & Talisman',skills:'Skills',paragon:'Paragon',mercenaries:'Mercenaries',warplans:'War Plans',primeEvilPowers:'Prime Evil Powers'};
let progressionBuildId=null,progressionVariantId=null;
function savedBuild(c=char()){return state.builds.find(b=>b.id===c?.activeBuildId)||null}
function progressionSummary(c){
  const b=savedBuild(c);if(!b?.variants?.length)return '';
  const result=assessProgression(b,c,state.items);
  return '<section class="sectionbox"><div class="eyebrow">BUILD PROGRESSION</div><h2>'+esc(b.name)+' · '+esc(result.selected?.variant.name||'Choose variant')+'</h2><p>Assessed phase: <strong>'+esc(result.current?.variant.name||'Not yet determined')+'</strong>. '+(result.current?'All recorded requirements for this phase are met.':'Requirements or current setup are still unverified; the saved phase is not a readiness verdict.')+'</p><p>Next comparison: '+esc(result.next?.variant.name||'No later saved variant')+(result.next?' · '+result.next.missing+' unmet checks · '+result.next.unknown+' need verification':'')+'</p>'+button('View Variants & Paragon','open-progression',b.id,'primary')+'</section>';
}
function requirementRows(assessment,section){
  const rank={missing:0,unknown:1,met:2},rows=assessment.requirements.filter(r=>r.section===section).map((r,i)=>({r,i})).sort((a,b)=>(rank[a.r.status]??1)-(rank[b.r.status]??1)||a.i-b.i).map(x=>x.r);
  return rows.length?rows.map(r=>'<div class="row requirement"><div><strong>'+esc(r.label)+'</strong>'+(r.details?'<small>'+esc(r.details)+'</small>':'')+'</div><span class="pill '+(r.status==='met'?'good':r.status==='missing'?'bad':'prov')+'">'+esc(r.status==='unknown'?'Needs verification':r.status==='missing'?'Needed':'Met')+'</span></div>').join(''):'<p class="muted">'+(assessment.variant.coverage?.[section]==='not-provided'?'The guide does not specify this optional section. It is excluded from this guide’s readiness checklist.':'Explicitly marked not applicable for this variant.')+'</p>';
}
function boardNodesCell(b){
  const plain=n=>/^\[\d+\]\s*(Node \d+|Board Attachment Gate|Glyph Socket|Start(ing)? Node)$/i.test(String(n).trim());
  const named=b.nodes.filter(n=>!plain(n)).map(n=>String(n).replace(/^\[\d+\]\s*/,''));
  return (named.length?'<div class="nodechips">'+named.map(n=>'<span class="chip">'+esc(n)+'</span>').join('')+'</div>':'')+'<small>'+b.nodes.length+' nodes on this board'+(named.length&&named.length<b.nodes.length?' · '+named.length+' named, the rest are stat nodes on the path':'')+'</small>';
}
function boardTable(paragon){
  const boards=paragon?.boards||[];
  return (paragon?.points!=null?'<p>Paragon points: '+esc(paragon.points)+'</p>':'')+(boards.length?'<div class="tablewrap"><table class="boardtable"><thead><tr><th>Order</th><th>Board / Rotation</th><th>Glyph / Level</th><th>Nodes & path</th></tr></thead><tbody>'+[...boards].sort((a,b)=>(a.order||0)-(b.order||0)).map(b=>'<tr><td>'+esc(b.order||'?')+'</td><td>'+esc(b.name)+'<small>'+esc(b.rotation??'?')+'°</small></td><td>'+esc(b.glyph||'Not recorded')+'<small>Level '+esc(b.glyphLevel??'?')+'</small></td><td>'+((b.nodes||[]).length?boardNodesCell(b):'Not recorded')+(b.pathNotes?'<small>'+esc(b.pathNotes)+'</small>':'')+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">Board order and glyph setup have not been captured.</p>');
}
function sourceAnchor(url,label='Open saved guide'){
  return /^https:\/\//i.test(url||'')?'<a target="_blank" rel="noopener" href="'+esc(url)+'">'+esc(label)+'</a>':'<span class="muted">No source URL</span>';
}
function renderProgression(){
  const b=state.builds.find(b=>b.id===progressionBuildId)||savedBuild(),c=state.characters.find(c=>c.id===b?.characterId);
  if(!b||!c)return '<div class="page"><div class="empty">Choose a saved build first.</div></div>';
  const result=assessProgression(b,c,state.items),selected=result.assessments.find(a=>a.variant.id===(progressionVariantId||b.activeVariantId))||result.assessments[0];
  const cards=result.assessments.map(a=>'<article class="phasecard '+(a.variant.id===selected?.variant.id?'selected':'')+'"><div class="eyebrow">'+(a.variant.id===b.activeVariantId?'CURRENT TARGET':'SAVED VARIANT')+'</div><h2>'+esc(a.variant.name)+'</h2><p>'+a.met+' met · '+a.missing+' needed · '+a.unknown+' unverified</p><span class="pill '+(a.ready?'good':'prov')+'">'+(a.ready?'Recorded requirements met':'Not yet confirmed ready')+'</span><div class="toolbar">'+button('Inspect Variant','inspect-variant',b.id+'::'+a.variant.id,'quiet')+button('Use Variant','use-variant',b.id+'::'+a.variant.id,'secondary')+'</div></article>').join('');
  const details=selected?'<section class="sectionbox variantdetail"><div class="heading"><div><h2>'+esc(selected.variant.name)+' requirements</h2><p>'+esc(selected.variant.sourceStatus||'Requirements need source review')+'</p>'+sourceAnchor(selected.variant.sourceUrl||b.sourceUrl||b.sources?.[0]?.url)+'</div><div class="toolbar">'+button('Edit Setup Targets','edit-variant',b.id+'::'+selected.variant.id,'primary')+button('Edit Gear Targets','edit-variant-gear',b.id+'::'+selected.variant.id,'secondary')+'</div></div>'+Object.entries(setupLabels).map(([key,label])=>setupSectionHtml(b,c,selected,key,label)).join('')+plannerViewerHtml(b,selected.variant)+buildExtrasHtml(selected.variant)+(selected.variant.images?.length?'<details><summary>Saved planner screenshots</summary>'+selected.variant.images.map(src=>'<img class="preview" src="'+esc(src)+'" alt="Saved variant reference">').join('')+'</details>':'')+'</section>':'';
  const next=result.next;
  return '<div class="page progpage"><div class="eyebrow">BUILD REPOSITORY / PROGRESSION</div><div class="heading"><div><h1>'+esc(b.name)+'</h1><p class="lead">Character: '+esc(c.name)+' · '+esc(classLabel(c.classId))+' · '+esc(poolLabel(c))+'</p><p>Saved variant: '+esc(result.selected?.variant.name||'None')+' · Assessed phase: <strong>'+esc(result.current?.variant.name||'Not yet determined')+'</strong></p></div><div class="toolbar">'+button('Record Current Setup','edit-current-setup',c.id,'primary')+button('+ Add Variant','new-variant',b.id,'secondary')+'</div></div><div class="notice">A phase is confirmed only when its requirements are reviewed and its recorded checks are met. Missing guide data and unknown current allocations never count as completed. Switching targets does not equip gear or respec the character.</div><div class="phasegrid">'+(cards||'<div class="empty">Add a variant to begin progression tracking.</div>')+'</div><section class="sectionbox nextvariant"><h2>Next variant: '+esc(next?.variant.name||'No later saved variant')+'</h2><p>'+(result.current?'Based on the highest confirmed phase.':'Based on your saved target variant; current phase is still unconfirmed.')+'</p>'+(next?'<p>'+next.missing+' unmet requirements · '+next.unknown+' need verification.</p>'+'<details><summary>View next variant checklist</summary>'+next.requirements.filter(r=>r.status!=='met').map(r=>'<div class="row"><div><small>'+esc(setupLabels[r.section])+'</small><strong>'+esc(r.label)+'</strong></div><span class="pill '+(r.status==='missing'?'bad':'prov')+'">'+esc(r.status==='missing'?'Needed':'Verify')+'</span></div>').join('')+'</details>':'<p>No next phase has been defined. Add one if this guide has more variants.</p>')+'</section>'+details+'<section class="sectionbox availability"><h2>Availability & game version</h2><p>Prime Evil Powers are documented through the Season 15 questline. Starting a character in Seasonal does not by itself confirm Eternal availability. The announced carryover content does not explicitly confirm this entire power tree; verify before using it on Eternal.</p><p>War Plans availability and allocations are recorded per variant. Do not import a new season’s system into an older saved profile automatically.</p>'+sourceAnchor('https://news.blizzard.com/en-us/article/24295394/celebrate-30-years-of-diablo-in-season-of-hell-s-legacy','Blizzard Season 15 systems')+' · '+sourceAnchor('https://news.blizzard.com/en-us/article/24316979/advance-the-war-against-death-in-season-of-tyraels-gambit','Blizzard announced carryover')+'</section></div>';
}
function setupTextarea(label,name,value,hint=''){
  return '<label class="field"><span class="fieldlabel">'+esc(label)+'</span>'+(hint?'<small class="muted">'+esc(hint)+'</small>':'')+'<textarea name="'+esc(name)+'" rows="4">'+esc(value||'')+'</textarea></label>';
}
function entryText(section){return (section?.entries||[]).map(e=>e.name+' | '+(e.rank??'')).join('\n')}
function setupFields(data,variantMode){
  const coverage=key=>variantMode?select('Requirement source status','coverage_'+key,[{value:'unknown',label:'Unknown — source needed'},{value:'provisional',label:'Provisional — not yet checked'},{value:'reviewed',label:'Reviewed against guide'},{value:'not-applicable',label:'Not applicable to this variant'},{value:'not-provided',label:'Guide does not specify this section'}],data.coverage?.[key]||'unknown'):'';
  let html=variantMode?'<fieldset class="targeteditor"><legend>Equipment & Talisman</legend>'+coverage('gear')+'<p>Use Edit Gear Targets to manage this variant’s items, affixes and aspects independently.</p></fieldset>':'';
  html+='<fieldset class="targeteditor"><legend>Skills</legend>'+coverage('skills')+setupTextarea('Skill allocations','skills',entryText(data.skills),'One skill per line: Skill name | Rank. Include passive ranks you need to check.')+'</fieldset>';
  const boards=(data.paragon?.boards||[]).map(b=>[b.order,b.name,b.rotation??'',b.glyph||'',b.glyphLevel??'',(b.nodes||[]).join(', '),b.pathNotes||''].join(' | ')).join('\n');
  html+='<fieldset class="targeteditor"><legend>Paragon</legend>'+coverage('paragon')+field(variantMode?'Required allocated points':'Currently allocated points','paragonPoints',data.paragon?.points??'','number')+setupTextarea('Ordered boards, glyphs and nodes','boards',boards,'One board per line: Order | Board name | Rotation (0/90/180/270) | Glyph | Glyph level | Node names, separated by commas | Path notes')+(!variantMode?'<label><input type="checkbox" name="pathsConfirmed" '+(data.paragon?.boards?.length&&data.paragon.boards.every(b=>b.pathConfirmed)?'checked':'')+'> I checked these recorded board paths against the guide.</label>':'')+'</fieldset>';
  html+='<fieldset class="targeteditor"><legend>Mercenaries</legend>'+coverage('mercenaries')+field('Hired mercenary','hired',data.mercenaries?.hired||'')+field('Reinforcement','reinforcement',data.mercenaries?.reinforcement||'')+setupTextarea('Mercenary skill allocations','mercSkills',entryText(data.mercenaries),'One per line: Mercenary skill / node name | Rank')+'</fieldset>';
  for(const key of ['warplans','primeEvilPowers'])html+='<fieldset class="targeteditor"><legend>'+esc(setupLabels[key])+'</legend>'+coverage(key)+(variantMode?select('Applies to realm',key+'_realm',[{value:'',label:'Unspecified — verify source'},{value:'seasonal',label:'Seasonal'},{value:'eternal',label:'Eternal'},{value:'both',label:'Both'}],data[key]?.scope?.realms?.length===2?'both':data[key]?.scope?.realms?.[0]||'')+field('Applicable season (blank = unspecified)',key+'_season',data[key]?.scope?.seasons?.join(', ')||''):'')+select(variantMode?'Variant availability':'Character availability',key+'_availability',variantMode?[{value:'unknown',label:'Unknown'},{value:'required',label:'Required'},{value:'optional',label:'Optional'},{value:'not-applicable',label:'Not applicable'}]:[{value:'unknown',label:'Unknown'},{value:'available',label:'Available / unlocked'},{value:'unavailable',label:'Unavailable / locked'}],data[key]?.availability||'unknown')+field(key==='primeEvilPowers'?'Selected Prime Evil / Splinter':'Plan / tree name',key+'_choice',data[key]?.choice||'')+setupTextarea('Allocations',key+'_entries',entryText(data[key]),'One per line: Power / tree node name | Rank')+'</fieldset>';
  return html+setupTextarea('Class mechanics / rotation / notes','setupNotes',data.notes||'')+'<label class="field"><span class="fieldlabel">Attach planner or setup screenshots</span><input id="setupImages" type="file" multiple accept="image/*"></label>';
}
function readSetupForm(form,previous={}){
  const f=new FormData(form),read=name=>String(f.get(name)||'').trim();
  const number=(value,label)=>{if(value==='')return null;const n=Number(value);if(!Number.isFinite(n)||n<0||!Number.isInteger(n))throw new Error(label+' must be a nonnegative whole number');return n};
  const entries=name=>read(name).split('\n').filter(l=>l.trim()).map(line=>{const [name,rank='']=line.split('|').map(s=>s.trim());if(!name)throw new Error('Allocation name required');return {name,rank:number(rank,name+' rank')}});
  const boards=read('boards').split('\n').filter(l=>l.trim()).map(line=>{const [order='',name='',rotation='',glyph='',level='',nodes='',pathNotes='']=line.split('|').map(s=>s.trim());if(!name)throw new Error('Paragon board name required');const rot=number(rotation,'Board rotation');if(rot!=null&&![0,90,180,270].includes(rot))throw new Error('Use 0, 90, 180 or 270 for board rotation');return {order:number(order,'Board order'),name,rotation:rot,glyph,glyphLevel:number(level,'Glyph level'),nodes:nodes.split(',').map(s=>s.trim()).filter(Boolean),pathNotes,pathConfirmed:f.has('pathsConfirmed')}});
  const result={...structuredClone(previous),skills:{...previous.skills,entries:entries('skills')},paragon:{...previous.paragon,points:number(read('paragonPoints'),'Paragon points'),boards},mercenaries:{...previous.mercenaries,hired:read('hired'),reinforcement:read('reinforcement'),entries:entries('mercSkills')},notes:read('setupNotes')};
  for(const key of ['warplans','primeEvilPowers']){result[key]={...previous[key],availability:read(key+'_availability'),choice:read(key+'_choice'),entries:entries(key+'_entries')};if(f.has(key+'_realm')){const realm=read(key+'_realm'),seasons=read(key+'_season').split(',').map(s=>s.trim()).filter(Boolean);result[key].scope={...(realm?{realms:realm==='both'?['seasonal','eternal']:[realm]}:{}),...(seasons.length?{seasons}:{})}}}
  return result;
}
function variantEditor(buildId,variantId=null){
  const b=state.builds.find(b=>b.id===buildId);if(!b)return;
  const existing=b.variants?.find(v=>v.id===variantId)||{id:crypto.randomUUID(),name:'',order:b.variants?.length||0,slots:{},coverage:{}};
  openModal(existing.name||'Add Variant','VARIANT SETUP TARGETS','<form id="setupForm">'+field('Variant name','variantName',existing.name)+field('Progression order (0 = first)','variantOrder',existing.order??0,'number')+field('Variant source URL','variantUrl',existing.sourceUrl||b.sourceUrl||b.sources?.[0]?.url||'','url')+setupFields(existing,true)+'<div class="toolbar"><button class="primary" type="submit">Save Variant Targets</button></div></form>');
  $('setupForm').onsubmit=async e=>{e.preventDefault();try{const f=new FormData(e.target),v=readSetupForm(e.target,existing);v.name=String(f.get('variantName')).trim();v.order=Number(f.get('variantOrder'));v.sourceUrl=String(f.get('variantUrl')).trim();v.coverage=Object.fromEntries(Object.keys(setupLabels).map(k=>[k,String(f.get('coverage_'+k)||'unknown')]));v.sourceStatus='Manual requirements — review coverage for each section';v.images=[...(existing.images||[])];for(const image of $('setupImages').files)v.images.push(await readAsDataURL(image));state=saveVariant(state,buildId,v);progressionBuildId=buildId;progressionVariantId=v.id;await save();closeModal();view='progression';render()}catch(error){toast(error.message)}};
}
function currentSetupEditor(characterId){
  const c=state.characters.find(c=>c.id===characterId);if(!c)return;
  openModal(c.name+' — Current Setup','ACTUAL CHARACTER RECORD','<p>Record what is currently allocated in game. Switching a build or variant never changes this record. Blank fields stay unknown.</p><form id="setupForm">'+setupFields(c.setup||{},false)+'<div class="toolbar"><button class="primary" type="submit">Save Current Setup</button></div></form>');
  $('setupForm').onsubmit=async e=>{e.preventDefault();try{const before=structuredClone(c.setup||{}),setup=readSetupForm(e.target,c.setup||{});setup.recordedAt=new Date().toISOString();setup.scope={realm:c.realm,season:c.season,patch:c.patch};setup.images=[...(before.images||[])];for(const image of $('setupImages').files)setup.images.push(await readAsDataURL(image));c.setup=setup;c.updatedAt=setup.recordedAt;state.history.push({id:crypto.randomUUID(),at:setup.recordedAt,type:'character_setup_recorded',characterId:c.id,before,after:structuredClone(setup)});await save();closeModal();render()}catch(error){toast(error.message)}};
}

const nameCollator=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});
function byName(get=x=>x?.name){return (a,b)=>nameCollator.compare(String(get(a)??''),String(get(b)??''))}
function alpha(list,get){return [...list].sort(byName(get))}
function codexGroup(title,list){return list.length?'<h3 class="listgroup">'+esc(title)+' <span>'+list.length+'</span></h3><div class="codexgrid">'+list.map(a=>'<label><input type="checkbox" data-codex="'+esc(a.name)+'" '+(a.unlocked?'checked':'')+'> '+esc(a.name)+(a.bestValue!=null?' · best '+Math.round(a.bestValue*100)/100+(a.bestUnit&&a.bestUnit!=='flat'?String(a.bestUnit).replace('[x]',''):'')+(a.actualRoll!=null?' ('+a.actualRoll+'% of its range)':''):a.actualRoll!=null?' · '+a.actualRoll+'%':'')+'</label>').join('')+'</div>':''}
function dashboardExtras(c,b){
  const counts={};for(const slot of Object.keys(c.equipment||{})){const i=itemFor(c,slot);if(slot.startsWith('charm')&&i?.setName)counts[i.setName]=(counts[i.setName]||0)+1}
  const sets=alpha(Object.entries(counts),([name])=>name).map(([name,count])=>'<div class="row"><div><strong>'+esc(name)+' · '+count+' pieces</strong><small>'+esc(Object.entries(b?.talisman?.setBonuses?.[name]||{}).filter(([k])=>/^\d+$/.test(k)&&sealSetTier(k,b?.talismanLimits)<=count).map(([,v])=>v).join('; ')||'Set effect unverified')+'</small></div></div>').join('');
  const codex=codexOf(c);
  return (sets?'<section class="sectionbox"><h2>Active Talisman Sets</h2>'+sets+'</section>':'')+(codex.length?'<section class="sectionbox"><h2>Codex of Power</h2><p class="muted">'+codex.filter(a=>a.unlocked).length+' of '+codex.length+' recorded aspects unlocked</p>'+codexGroup('Still needed',alpha(codex.filter(a=>!a.unlocked)))+codexGroup('Unlocked',alpha(codex.filter(a=>a.unlocked)))+'</section>':'');
}
function renderBuilds(){
  const c=char();
  return '<div class="page"><div class="heading"><div><div class="eyebrow">BUILD PROFILES</div><h1>Build Library</h1><p class="lead">Guide imports remain review drafts until you approve them. Saved builds keep their source and game version.</p></div><div class="headingcontrols">'+button('Create Manually','create-build',c?.id||'','secondary')+button('Import Guide','import-guide','','primary')+'</div></div><div class="list">'+[...alpha(state.builds.filter(b=>!b.archived)),...alpha(state.builds.filter(b=>b.archived))].map(b=>{const owner=state.characters.find(c=>c.id===b.characterId);return '<div class="row"><div><span class="pill '+(b.status==='provisional'?'prov':'')+'">'+esc(b.archived?'archived':b.status)+'</span><strong>'+esc(b.name)+'</strong><small>'+esc(owner?.name||'Unassigned')+' · '+esc(b.classId||'class unknown')+' · '+esc(b.variants?.map(v=>v.name).join(' → ')||b.stage||'stage unknown')+' · Season '+esc(b.season||'?')+' · '+esc(b.patch||'patch unverified')+'</small></div><div class="rowactions">'+button('Variants & Paragon','open-progression',b.id,'primary')+button('Inspect / Edit','edit-build',b.id,'quiet')+button(b.archived?'Restore Build':'Archive Build','archive-build',b.id,'quiet')+button('Activate','activate-build',b.id,'secondary')+button('Refresh','refresh-build',b.id,'quiet')+'</div></div>'}).join('')+'</div></div>';
}
function renderHistory(){
  const entries=[...state.history].reverse();
  return '<div class="page"><div class="heading"><div><div class="eyebrow">AUDIT TRAIL</div><h1>Equipment History</h1><p class="lead">Equipment and build changes remain available after a switch or replacement.</p></div></div><div class="list">'+(entries.length?entries.map(h=>'<div class="row"><div><strong>'+esc(h.type.replaceAll('_',' '))+'</strong><small>'+esc(h.at)+' · '+esc(state.characters.find(c=>c.id===h.characterId)?.name||'Character')+'</small><div class="muted">'+esc(h.note||[h.before?.name,h.after?.name].filter(Boolean).join(' → '))+'</div></div></div>').join(''):'<div class="empty">No changes recorded yet.</div>')+'</div></div>';
}
function affixTier(affix,target){
  const a=(target?.affixes||[]).find(t=>t.name?.toLowerCase()===affix.name?.toLowerCase()||Boolean(t.id&&affix.id&&t.id===affix.id));
  return a?.weight??((target?.rejectedAffixes||[]).includes(affix.name)?0:'unknown');
}
function affixHtml(affix,target){
  const tier=affixTier(affix,target),pct=rollPercent(affix);
  return '<div class="affix a'+tier+'"><span>'+esc(affix.name)+' <small class="muted">'+esc(affix.kind||'')+'</small></span><span>'+esc(affix.value??'?')+esc(affix.unit==='flat'?'':affix.unit||'')+(affix.greaterAffix?' <span class="pink">Greater Affix</span>':'')+(pct!==null&&pct>=75?' <span class="pink">Top 25% · '+pct+'%</span>':pct!==null?' <small>'+pct+'% roll</small>':'')+'</span></div>';
}
function targetHtml(target,currentItem=null){
  if(!target)return '<p class="muted">No build target recorded.</p>';
  const plan=affixPlan(target);
  const rows=list=>list.map((a,i)=>'<div class="affix a'+a.weight+'"><span>'+(i+1)+'. '+esc(a.name)+'</span><span>'+esc(a.tier||'recommended')+(a.priorityRank?' · Maxroll priority #'+a.priorityRank:'')+(a.idealValue!=null?' · '+esc(a.idealValue):'')+'</span></div>').join('');
  const available=currentItem?plan.masterworkPriority.filter(name=>(currentItem.affixes||[]).some(a=>a.name.toLowerCase()===name.toLowerCase())):[];
  return '<p><strong>'+esc(target.name||'Item identity not specified')+'</strong></p><p class="muted">'+(plan.affixSlots?plan.affixSlots+' base-affix targets':'Affix count depends on item')+'</p><div class="list">'+rows(plan.primary)+'</div>'+(plan.alternatives.length?'<details><summary>Alternative affixes</summary>'+rows(plan.alternatives)+'</details>':'')+'<h3>Greater Affixes to seek on drops</h3><p>'+esc(plan.greaterAffixPriority.join(' → ')||'Not specified — review build')+'</p><h3>Blacksmith capstone priority</h3><p>'+esc(plan.masterworkPriority.join(' → ')||'No verified Blacksmith target')+'</p>'+(currentItem?'<p>Present on this item: '+esc(available.join(' → ')||'None of the listed priorities; improve the base before investing.')+'</p>':'')+'<p class="muted">'+esc(target.masterworkNote||'Check item eligibility and active patch before upgrading.')+'</p><p class="muted">'+esc(target.upgradeNote||'Confirm item affix pool before crafting.')+'</p><p>Aspect: '+esc(target.aspect||target.temporaryAspect||'not specified')+'</p><p>Temper: '+esc(target.temper||'not specified')+'</p>'+targetPowerHtml(target);
}
// Item catalog (game data): embedded in the portable file, served by the local server otherwise
let itemCatalog=null,catalogPromise=null;
function loadCatalog(){
  if(itemCatalog||catalogPromise)return catalogPromise||Promise.resolve(itemCatalog);
  const embedded=document.getElementById('itemCatalog');
  if(embedded){try{itemCatalog=JSON.parse(embedded.textContent);setStashSortCatalog(itemCatalog)}catch{}return Promise.resolve(itemCatalog)}
  catalogPromise=fetch(ON_SERVER?'api/catalog':'data/item-catalog.json').then(r=>r.ok?r.json():null).then(c=>{itemCatalog=c;setStashSortCatalog(c);return c}).catch(()=>null);
  return catalogPromise;
}
function classIndexOf(c,b){const i=itemCatalog?.classes?.indexOf(c?.classId||b?.classId);return i>=0?i:null}
function nextVariantOf(c){
  const saved=savedBuild(c),list=[...(saved?.variants||[])].sort((a,b)=>(a.order??99)-(b.order??99));
  const i=list.findIndex(v=>v.id===saved?.activeVariantId);
  return i>=0?list[i+1]||null:null;
}
const acqLines=lines=>lines.length?'<dl class="acqlist">'+lines.map(l=>'<dt>'+esc(l.label)+'</dt><dd>'+esc(l.text)+'</dd>').join('')+'</dl>':'';
/** Per-slot "how to get it" + "next variant" for the guide's item in this slot. */
function acquisitionHtml(c,b,slot,item){
  const key=targetSlot(b,slot),target=b?.slots?.[key];
  if(!target)return '<p class="muted">No guide item recorded for this slot.</p>';
  const season=seasonFor(SEASON_RULES,c);
  const ctx={catalog:itemCatalog,classIndex:classIndexOf(c,b),codex:codexOf(c),seasonBlock:season?e=>unavailableReason(season,e,itemCatalog):null};
  const have=equippedMatches(item,target),lines=howToGet(target,ctx);
  const keep=new Set(['Not this season','Greater Affixes','Blacksmith','Jeweler']);
  let html=have?'<p class="havebadge">✓ You have the guide’s item for this slot'+(item?.name?' ('+esc(item.name)+')':'')+'.</p>'+acqLines(lines.filter(l=>keep.has(l.label)))
    :'<p><strong>'+esc(target.name||slotNames[slot])+'</strong>'+(target.aspect&&!target.identityRequired?' with '+esc(target.aspect):'')+'</p>'+acqLines(lines);
  if(!itemCatalog)html+='<p class="muted small">Item data is still loading; boss loot tables appear once it is ready.</p>';
  const next=nextVariantOf(c);
  if(next){
    const saved=savedBuild(c),current=saved?.variants?.find(v=>v.id===saved.activeVariantId);
    const nt=nextTargetFor(key,current?.slots||b.slots,next.slots);
    const step=nt?nextStep(target,{name:next.name,target:nt},ctx):null;
    html+='<h3>Next variant: '+esc(next.name)+'</h3>'+(!Object.keys(next.slots||{}).length?'<p class="muted">'+esc(next.name)+' has no gear recorded yet. Re-import the guide link to fill in every variant.</p>':step?'<p class="nextkind '+step.kind+'">'+esc(step.title)+'</p>'+acqLines(step.lines):'<p class="muted">'+esc(next.name)+' has no item for this slot.</p>');
  }
  const notes=target.acquisition?.text||b?.acquisition?.text;
  if(notes)html+='<details class="guidenotes"><summary>Guide notes for this variant</summary><p>'+esc(notes)+'</p></details>';
  return html;
}
function classLabel(classId){return state.settings?.classes?.find(c=>c.id===classId)?.label||classId?.replace(/\b\w/g,c=>c.toUpperCase())||'Unknown class'}
function usesHtml(item){
  const uses=itemUses(item,state.characters,state.builds);
  return '<div class="itemuses"><div class="uselabel">Character:</div><div class="personlist">'+(alpha(uses.characters).map(c=>'<div>'+esc(c.name)+'</div>').join('')||'<div class="muted">No compatible saved characters</div>')+'</div><div class="uselabel">Build:</div>'+ (alpha(uses.groups,g=>classLabel(g.classId)).map(g=>'<div class="usebuildgroup"><div class="useclass">'+esc(classLabel(g.classId))+' -</div><div class="usebuildnames">'+alpha(g.builds).map(b=>'<div>'+esc(b.name)+'</div>').join('')+'</div></div>').join('')||'<div class="muted">No matching saved builds</div>')+'</div>';
}
function renderSeasons(){
  const seasons=[...new Set([...state.characters.filter(c=>c.realm==='seasonal').map(c=>String(c.season||'')),...state.items.filter(i=>i.realm==='seasonal').map(i=>String(i.season||'')),...(state.settings?.seasonTransitions||[]).map(s=>String(s.fromSeason))])].filter(Boolean).sort((a,b)=>Number(b)-Number(a));
  const pending=state.items.filter(i=>i.location==='withdrawal');
  const calendar=(state.settings?.seasonTransitions||[]).map(entry=>{
    const starts=new Date(entry.nextSeasonStartsAt),due=Date.now()>=starts.getTime();
    return '<div class="notice"><strong>Season '+esc(entry.nextSeason)+' starts '+esc(starts.toLocaleString('en-US',{timeZone:'America/Indiana/Indianapolis',dateStyle:'long',timeStyle:'short'}))+' Eastern</strong><p>'+ (due?'Scheduled start has passed. Confirm the rollover in game, then update your tracker.':'Upcoming season reminder. The calendar will not move characters or items.')+'</p><a target="_blank" rel="noopener" href="'+esc(entry.sourceUrl)+'">Blizzard announcement</a> · Checked '+esc(entry.verifiedAt)+'</div>';
  }).join('');
  return '<div class="page"><div class="eyebrow">MANUAL SEASON CONTROL</div><h1>Season Rollover</h1><p class="lead">The game moves Seasonal characters to Eternal. Use the switch below after confirming this in game. The tracker does not connect to your game account.</p>'+calendar+'<section class="sectionbox mergebox"><h2>Season-end merge review</h2><p>When the season’s stash has to fit into Eternal, photograph its items '+BATCH_SIZE+' at a time. Each item is rated as gear in general (main stat, crit chance, crit damage, rolls, Greater Affixes, item power), not for particular characters, so you can see what to keep and what to salvage.</p><div class="toolbar">'+button('Start merge review','merge-review',seasons[0]||'','primary')+'</div></section>'+'<section class="sectionbox"><h2>Move a season to Eternal</h2><p>Characters and their equipped gear move together. Stored items enter withdrawal-only storage for individual review and manual transfer. Saved builds keep their original source season and patch.</p>'+seasons.map(season=>{const chars=state.characters.filter(c=>c.realm==='seasonal'&&String(c.season)===season),items=sharedStashItems(state.items,{realm:'seasonal',season});return '<div class="row"><div><strong>Season '+esc(season)+'</strong><div class="personlist">'+(alpha(chars).map(c=>'<div>'+esc(c.name)+'</div>').join('')||'<div class="muted">No Seasonal characters</div>')+'</div><small>'+items.length+' stored items</small></div><div class="rowactions">'+button('Merge review','merge-review',season,'secondary')+button('Review Rollover','rollover-season',season,'secondary')+'</div></div>'}).join('')+'</section><section class="sectionbox"><h2>Withdrawal-only storage</h2><p>Confirm each item is permitted and move it in game before recording a transfer to Eternal shared storage. Season-only and blocked items cannot transfer. Unknown items wait for review.</p><p class="muted">Blizzard’s published rollover guidance gives the following season to collect withdrawals. Confirm the current in-game deadline. This tracker never deletes records when a deadline passes.</p><a target="_blank" rel="noopener" href="https://news.blizzard.com/en-us/article/24009152/bite-down-on-darkness-in-season-of-blood">Blizzard rollover guidance (historical policy)</a><div class="list">'+(alpha(pending).map(i=>'<div class="row"><div><strong>'+esc(i.name)+'</strong><small>From Season '+esc(i.originSeason||'?')+' · '+esc(i.transferEligibility||'unknown')+'</small></div><div class="rowactions">'+button('Review / Transfer','review-withdrawal',i.id,'secondary')+flameButton(i.id,{name:i.name})+'</div></div>').join('')||'<div class="empty">No items awaiting withdrawal.</div>')+'</div></section></div>';
}
function rolloverDialog(season){
  const chars=state.characters.filter(c=>c.realm==='seasonal'&&String(c.season)===String(season));
  const stored=sharedStashItems(state.items,{realm:'seasonal',season});
  openModal('Season '+season+' → Eternal','ROLLOVER REVIEW','<p>This updates all saved characters in this season and its shared stash.</p><div class="personlist">'+(alpha(chars).map(c=>'<div><strong>'+esc(c.name)+'</strong><div class="muted">'+esc(classLabel(c.classId))+' - '+esc(build(c)?.name||'No active build')+'</div></div>').join('')||'<div>No characters to move</div>')+'</div><p>'+stored.length+' stored items will enter withdrawal-only storage. Permitted equipped items move with each character; items flagged season-only or blocked are held for review. No saved build rules will change.</p><label class="field"><span><input id="confirmRollover" type="checkbox"> I have confirmed that this season has ended and the characters are Eternal in game.</span></label><div class="toolbar"><button id="applyRollover" class="primary" disabled>Move Season to Eternal</button></div>');
  $('confirmRollover').onchange=()=>{$('applyRollover').disabled=!$('confirmRollover').checked};
  $('applyRollover').onclick=async()=>{if(!$('confirmRollover').checked)return;state=rolloverSeason(state,season);stashPool='eternal';await save();closeModal();view='seasons';render();toast('Character rollover recorded. Stash withdrawals remain manual.')};
}
function withdrawalDialog(id){
  const item=state.items.find(i=>i.id===id);if(item?.location!=='withdrawal')return;
  openModal(item.name,'WITHDRAWAL REVIEW','<p>From Season '+esc(item.originSeason||'?')+'. Check the current item and its transfer eligibility in game. Item-specific seasonal rules are not inferred.</p>'+(item.seasonalOnly?'<div class="notice">This record is marked season-only and cannot transfer. Correct that flag in Edit Item only if the record is wrong.</div>':'')+'<form id="withdrawalForm">'+select('Transfer eligibility','eligibility',[{value:'unknown',label:'Unknown — needs review'},{value:'permitted',label:'Permitted — confirmed in game'},{value:'blocked',label:'Blocked / season-only'}],item.transferEligibility||'unknown')+field('Review notes','note',item.transferReview?.note||'')+'<label class="field"><span><input type="checkbox" name="moved"> I have manually moved this item into Eternal storage in game.</span></label><div class="toolbar"><button type="button" id="saveWithdrawalReview" class="secondary">Save Review</button><button type="submit" id="transferWithdrawal" class="primary" disabled>Record Transfer to Eternal</button>'+button('Inspect Item','item-detail',item.id,'quiet')+'</div></form>');
  const form=$('withdrawalForm'),ready=()=>{$('transferWithdrawal').disabled=form.elements.eligibility.value!=='permitted'||!form.elements.moved.checked||item.seasonalOnly===true};
  form.onchange=ready;
  const reviewed=()=>reviewWithdrawal(state,id,form.elements.eligibility.value,form.elements.note.value);
  $('saveWithdrawalReview').onclick=async()=>{try{state=reviewed();await save();closeModal();render()}catch(e){toast(e.message)}};
  form.onsubmit=async e=>{e.preventDefault();if($('transferWithdrawal').disabled)return;try{state=transferWithdrawal(reviewed(),id);await save();closeModal();render();toast('Item recorded in Eternal shared stash.')}catch(e){toast(e.message)}};
}
/** Upgrade steps in the order to do them: a keep / rework verdict, then "N. Station — Action" with one or two
 *  short bullets each, then what crafting can't reach (not in the best score). */
function upgradePlanHtml(plan,score,{intro=true}={}){
  const best=plan.potential!=null&&score!=null&&plan.potential>score;
  const bold=t=>esc(t).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  const v=plan.verdict&&plan.verdict.kind!=='replace'?'<div class="planverdict '+plan.verdict.kind+'"><strong>'+esc(plan.verdict.title)+'.</strong> '+esc(plan.verdict.text)+'</div>':'';
  const head=intro&&best?'<p class="muted small">Up to <strong>'+plan.potential+'</strong> for this build (from '+score+' now) if the green steps land top rolls.</p>':'';
  const steps=(plan.steps||[]).length?'<ol class="planlist">'+plan.steps.map(st=>'<li class="step'+(st.scored?' scored':'')+(st.optional?' optional':'')+'"><span class="stepno">'+st.step+'</span><div><strong class="steptitle">'+esc(st.station)+' — '+esc(st.action)+(st.optional?' <span class="opttag">Optional</span>':'')+'</strong>'+((st.bullets||[]).length?'<ul class="stepbul">'+st.bullets.map(x=>'<li>'+bold(x)+'</li>').join('')+'</ul>':st.detail?'<p>'+esc(st.detail)+'</p>':'')+'</div></li>').join('')+'</ol>':'';
  const heldNote=((plan.held||[]).length?'<p class="muted small">Held back: '+plan.held.map(n=>esc(n.what)+' ('+esc(n.why)+')').join(' ')+'</p>':'');
  const out=heldNote+((plan.notReachable||[]).length?'<details class="unreachable"><summary>Not reachable by crafting ('+plan.notReachable.length+')</summary><ul>'+plan.notReachable.map(n=>'<li>'+esc(n.what)+': '+esc(n.why)+'</li>').join('')+'</ul></details>':'');
  return v+head+steps+rerollSkipHtml(plan)+out;
}
// 0.49.0: Attuned Primordial Dust is scarce. When the plan leaves the Affix Value Reroll out, say why in one line.
function rerollSkipHtml(plan){
  const r=plan?.reroll;if(!r||r.worth)return '';
  const pc=x=>Math.round(x*100)+'%';
  const why=r.averageGain<0?'a roll is more likely to lower this item than raise it ('+pc(r.chanceWorse)+' worse, '+pc(r.chanceBetter)+' better)'
    :r.chanceBetter<0.5?'one roll beats this item only '+pc(r.chanceBetter)+' of the time':'one roll adds only +'+r.averageGain+' fit on average';
  return '<p class="rerollskip muted small">'+esc(r.recipe)+' left out: '+why+'.'+(r.scarce?' Keep your '+esc(r.scarce)+' for a better candidate.':'')+'</p>';
}
// The equipped item where one Affix Value Reroll helps the build most (the season's dust is scarce).
function dustPicks(c,b){
  if(!c||!b)return null;
  const ctx=planCtx(c),recipe=(ctx.season?.crafting?.cube||[]).find(r=>r.key==='affix-value-reroll');
  if(!recipe?.scarce)return null;
  const picks=[];
  for(const slot of Object.keys(c.equipment||{})){
    const item=itemFor(c,slot),target=b.slots?.[targetSlot(b,slot)];if(!item||!target)continue;
    const fit=gradeItem(item,target);if(fit?.score==null)continue;
    const r=improvementPlan(item,target,fit,ctx).reroll;
    if(r?.worth)picks.push({slot,item,r});
  }
  picks.sort((x,y)=>y.r.averageGain-x.r.averageGain||y.r.chanceBetter-x.r.chanceBetter);
  return {recipe,picks};
}
function dustPickHtml(c,b){
  const d=dustPicks(c,b);if(!d)return '';
  const line=(p,first)=>'<button type="button" class="dustpick'+(first?' best':'')+'" data-action="arm-select" data-id="slot:'+esc(p.slot)+'"><strong>'+esc(slotShort(p.slot))+': '+esc(p.item.name||'')+'</strong><small>'+Math.round(p.r.chanceBetter*100)+'% chance one roll improves it · average +'+p.r.averageGain+' fit · 1 in 10 rolls +'+p.r.goodRoll+' or more</small></button>';
  const body=d.picks.length?line(d.picks[0],true)+(d.picks.length>1?'<details class="dustmore"><summary>'+(d.picks.length-1)+' more worth a reroll</summary>'+d.picks.slice(1,5).map(p=>line(p,false)).join('')+'</details>':'')
    :'<p class="muted small">No equipped item is likely to improve with a reroll right now. Save your '+esc(d.recipe.scarce)+'.</p>';
  return '<section class="sectionbox dustbox"><h2>Best use of your '+esc(d.recipe.scarce)+'</h2><p class="muted small">'+esc(d.recipe.name)+' costs '+esc(d.recipe.cost)+' and rerolls every base value except enchanted, tempered and Greater affixes. '+esc(d.recipe.scarceNote||'')+'</p>'+body+'</section>';
}
function versionsHtml(item){
  const v=item.versions||[];if(!v.length)return '';
  return '<details class="sectionbox versionsbox"><summary>Upgrade history <span>'+v.length+'</span></summary><p class="muted small">Each re-scan keeps the version before it (photos aren’t kept).</p><ol class="versionlist">'+v.map(x=>'<li><strong>'+esc(new Date(x.at).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))+'</strong>'+(x.changes?.length?'<ul>'+x.changes.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'<small> re-scanned, no changes</small>')+'</li>').join('')+'</ol><div class="toolbar">'+button('Undo the last update','revert-item',item.id,'quiet')+'</div></details>';
}
// ----- Item details as a crafting workspace (0.35.0): the plan first (station, the affix to replace and what to
// roll), current fit and conditional potential kept apart, then acquisition, other builds and history.
const PLAINTXT=t=>String(t).replace(/\*\*/g,'');
function craftStepHtml(st,first,itemId=null,index=0){
  const bolds=[...(st.bullets||[]).join(' ').matchAll(/\*\*(.+?)\*\*/g)].map(m=>m[1]);
  const bold=t=>esc(t).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  const again=st.kind==='enchant'&&st.from&&st.from===st.to;
  const swap=st.action==='Enchant Item'&&bolds.length>=2
    ?'<div class="swap"><div class="swapfrom"><small>'+(again?'Your enchanted affix':'Replace this affix')+'</small><strong>'+esc(bolds[0])+'</strong></div><span class="swaparrow" aria-hidden="true">→</span><div class="swapto"><small>'+(again?'Enchant it again for':'Roll for')+'</small><strong>'+esc(again?bolds[1]+' '+st.to:bolds[1])+'</strong>'+(again?'<small>'+esc(PLAINTXT((st.bullets||[])[1]||'').replace(/^.*\(now /,'now ').replace(/\)\.?$/,''))+'</small>':'')+'</div></div><p class="muted small">An item keeps one enchanted affix, and only that one can be changed again. Re-scan after the change to update the record.</p>'
    :'';
  const where=st.station==='Horadric Cube'?'Use the Horadric Cube':st.station==='Drops'?'Look for it on drops':'Visit the '+st.station;
  const done=itemId&&st.kind&&st.kind!=='drops'?'<button type="button" class="stepdone" data-action="craft-step" data-id="'+esc(itemId+'|'+index)+'" aria-label="Mark step '+st.step+' done and record the result"><span class="stepbox" aria-hidden="true"></span>Done? Record it</button>':'';
  const swapNote=swap?swap.replace('Re-scan after the change to update the record.','Tick Done after the change and enter what you got.'):'';
  return '<li class="craftstep'+(first?' first':'')+(st.scored?' scored':'')+(st.optional?' optional':'')+'"><span class="stepno">'+st.step+'</span><div class="stepbody"><div class="stephead"><div><strong>'+esc(st.action)+(st.optional?' <span class="opttag">Optional</span>':'')+'</strong><small>'+esc(where)+(st.scored?' · counts toward potential':'')+'</small></div>'+done+'</div>'+((itemId?swapNote:swap)||((st.bullets||[]).length?'<ul class="stepbul">'+st.bullets.map(x=>'<li>'+bold(x)+'</li>').join('')+'</ul>':''))+'</div></li>';
}
// ----- Crafting record (0.46.0): tick a plan step once it's done in game and type in what it rolled. The entry is
// the item's truth until it changes again; the plan is worked out from it (src/crafting-log.mjs).
function enchantMarkHtml(item){
  const list=enchantable(item);if(!list.length)return '';
  const e=enchantedAffix(item);
  if(e)return '<p class="enchantmark small"><span class="enchtag">Enchanted</span> <strong>'+esc(e.a.name)+'</strong> is this item’s enchanted affix, the only one the Occultist can change. <button type="button" class="linkbtn" data-action="mark-enchanted" data-id="'+esc(item.id)+'">Change</button></p>';
  return '<p class="enchantmark small muted">Already enchanted this item in game? <button type="button" class="linkbtn" data-action="mark-enchanted" data-id="'+esc(item.id)+'">Mark which affix</button> so the plan only offers that one.</p>';
}
function craftDoneHtml(item){
  const log=craftLogLines(item);if(!log.length)return '';
  const day=at=>new Date(at).toLocaleDateString(undefined,{month:'short',day:'numeric'});
  return '<details class="craftdone"'+(log.length?' open':'')+'><summary>Done so far ('+log.length+')</summary><ul>'+log.slice(0,6).map(e=>'<li><button type="button" class="stepbox on" role="checkbox" aria-checked="true" aria-label="Done: '+esc(e.label)+'. Tap to untick" title="Untick: take this step back" data-action="uncheck-craft" data-id="'+esc(item.id)+'" data-entry="'+esc(e.id)+'"></button><div><strong>'+esc(e.label)+'</strong> <small>'+esc(day(e.at))+'</small><br><span class="small">'+esc(e.changes.join(' · '))+'</span></div></li>').join('')+'</ul><p class="small muted">Tap a tick to take that step back, for example when you find a better roll, aspect or temper. Its recorded roll and range are cleared; the other steps stay.</p><div class="toolbar">'+button('Undo the last entry','undo-craft',item.id,'quiet')+'</div></details>';
}
function craftAffixChoices(item,target){
  const c=char(),b=build(c);
  let pool=[];
  try{if(itemCatalog){const type=scanTypeKey(item);const ci=scanClassFor(itemCatalog,item,classIndexOf(c,b));pool=type?affixChoices(itemCatalog,type,ci):[];if(!pool.length)pool=allAffixChoices(itemCatalog,ci)}}catch{pool=[]}
  const guide=(target?.affixes||[]).map(a=>a.name).concat((target?.tempers||[]).map(t=>t.name));
  return [...new Set([...guide,...pool])].filter(Boolean);
}
function craftDatalist(id,names){return '<datalist id="'+id+'">'+names.map(n=>'<option value="'+esc(n)+'"></option>').join('')+'</datalist>'}
const craftNum=(name,label,value,ph='',auto=false)=>'<label class="field"><span class="fieldlabel">'+esc(label)+'</span><input name="'+esc(name)+'" inputmode="decimal" value="'+esc(value??'')+'" placeholder="'+esc(ph)+'"'+(auto?' data-auto="1"':'')+'></label>';
// 0.63.0 The game data already knows an affix's roll range, so the record forms start from it. An item below the
// catalog's item power has a lower range the data doesn't hold: the field stays open and says where it tops out.
function craftRangeFor(item,name){
  const r=itemCatalog&&name?affixRangeFor(itemCatalog,item,name):null;
  return r?{min:r.atPower?r.min:'',max:r.atPower?r.max:'',lo:r.min,hi:r.max,exact:r.atPower,top:r.rangePower}:null;
}
function craftAspectRangeFor(item,name,value=null){
  if(!itemCatalog||!name)return null;
  const r=powerRangeFor(itemCatalog,{rarity:'Legendary',itemPower:item.itemPower,power:{name}},value);
  return r?{min:r.atPower?r.min:'',max:r.atPower?r.max:'',lo:r.min,hi:r.max,exact:r.atPower,top:r.rangePower}:null;
}
const craftRangeNote=r=>r?(r.exact?'Range filled from the game data.':'This item is below item power '+r.top+', so its range is lower than the game data’s '+r.lo+'–'+r.hi+'. Copy it from the tooltip bracket.'):'The game data has no range for this one. Copy it from the bracket in the tooltip ([min - max]).';
/** Keep a name field's min/max inputs in step with the game data until the player types their own. */
function craftAutoRange(form,nameField,minField,maxField,lookup,noteId){
  const name=form.elements[nameField],lo=form.elements[minField],hi=form.elements[maxField];if(!name||!lo||!hi)return;
  const sync=()=>{
    const r=lookup(name.value);
    for(const inp of [lo,hi])if(inp.dataset.auto==='1')inp.value='';
    if(r?.exact){if(!lo.value)lo.value=r.min;if(!hi.value)hi.value=r.max;lo.dataset.auto=hi.dataset.auto='1'}
    lo.placeholder=r&&!r.exact?String(r.lo):'low';hi.placeholder=r&&!r.exact?String(r.hi):'high';
    const note=$(noteId);if(note)note.textContent=craftRangeNote(r);
  };
  for(const inp of [lo,hi])inp.addEventListener('input',()=>{inp.dataset.auto='0'});
  name.addEventListener('change',sync);name.addEventListener('input',sync);
  if(!lo.value&&!hi.value)sync();
}
function craftAffixRows(item,{only=null,note=''}={}){
  const rows=(item.affixes||[]).map((a,i)=>({a,i})).filter(({a})=>!only||only(a));
  return '<div class="craftrows">'+(note?'<p class="muted small">'+esc(note)+'</p>':'')+rows.map(({a,i})=>'<fieldset class="craftrow"><legend>'+esc(a.name)+(a.enchanted?' <span class="enchtag">Enchanted</span>':'')+(a.kind==='temper'?' <span class="tmptag">Tempered</span>':'')+(a.greaterAffix?' <span class="gatag">Greater</span>':'')+'</legend><input type="hidden" name="idx" value="'+i+'">'+craftNum('val'+i,'Value now',a.value)+craftNum('min'+i,'Range min',a.min??craftRangeFor(item,a.name)?.min,'low',a.min==null)+craftNum('max'+i,'Range max',a.max??craftRangeFor(item,a.name)?.max,'high',a.max==null)+'</fieldset>').join('')+'</div>';
}
/** The dialog for one ticked plan step: what it became, the roll and its range. */
function craftRecordDialog(itemId,index){
  const item=state.items.find(i=>i.id===itemId);if(!item)return;
  const c=char(),b=build(c),target=b?.slots?.[itemTargetSlot(b,c,item,item.slot)];
  const fit=target?gradeItem(item,target):null,plan=fit?.score!=null?improvementPlan(item,target,fit,planCtx(c)):null;
  const st=plan?.steps?.[Number(index)];if(!st){toast('That step is no longer in the plan.');itemDetail(itemId);return}
  const names=craftAffixChoices(item,target);
  const affixOpt=(sel)=>(item.affixes||[]).map((a,i)=>({a,i})).filter(({a})=>a.kind!=='temper'&&a.kind!=='implicit').map(({a,i})=>'<option value="'+i+'"'+(sel===i?' selected':'')+'>'+esc(a.name+' '+craftValueText(a))+(a.enchanted?' (enchanted)':'')+'</option>').join('');
  let body='',kind=st.kind;
  const e=enchantedAffix(item);
  if(kind==='enchant'){
    const fromIdx=e?e.i:(item.affixes||[]).findIndex(a=>a.name===st.from);
    body='<p class="muted small">'+(e?'Only <strong>'+esc(e.a.name)+'</strong> can be enchanted again on this item.':'The affix you pick becomes the item’s one enchanted affix. After that, only it can be enchanted again.')+'</p>'
      +'<label class="field"><span class="fieldlabel">Affix you enchanted</span><select name="from"'+(e?' disabled':'')+'>'+affixOpt(fromIdx)+'</select></label>'
      +'<label class="field"><span class="fieldlabel">It’s now</span><input name="toName" list="craftNames" value="'+esc(st.to||'')+'" autocomplete="off" required></label>'+craftDatalist('craftNames',names)
      +'<div class="craftnums">'+craftNum('toValue','Value you got','', st.goal!=null?'guide '+st.goal:'')+craftNum('toMin','Range min',craftRangeFor(item,st.to)?.min,'low',true)+craftNum('toMax','Range max',craftRangeFor(item,st.to)?.max,'high',true)+'</div>'
      +'<p class="muted small" id="craftRangeNote">'+esc(craftRangeNote(craftRangeFor(item,st.to)))+'</p>';
  }else if(kind==='temper'){
    const tempers=(item.affixes||[]).map((a,i)=>({a,i})).filter(({a})=>a.kind==='temper');
    body='<label class="field"><span class="fieldlabel">Tempered affix you got</span><input name="toName" list="craftNames" value="'+esc(st.to||'')+'" autocomplete="off" required></label>'+craftDatalist('craftNames',names)
      +(tempers.length?'<label class="field"><span class="fieldlabel">Where it went</span><select name="replace"><option value=""'+(tempers.length>=MAX_TEMPERS?' disabled':'')+'>A new temper slot'+(tempers.length>=MAX_TEMPERS?' (both used)':'')+'</option>'+tempers.map(({a,i},k)=>'<option value="'+i+'"'+(tempers.length>=MAX_TEMPERS&&k===0?' selected':'')+'>Replaced '+esc(a.name+' '+craftValueText(a))+'</option>').join('')+'</select></label>':'')
      +'<div class="craftnums">'+craftNum('toValue','Value you got','',st.goal!=null?'guide '+st.goal:'')+craftNum('toMin','Range min',craftRangeFor(item,st.to)?.min,'low',true)+craftNum('toMax','Range max',craftRangeFor(item,st.to)?.max,'high',true)+'</div><p class="muted small" id="craftRangeNote">'+esc(craftRangeNote(craftRangeFor(item,st.to)))+'</p>';
  }else if(kind==='imprint'){
    const codex=codexOf(c).map(a=>a.name);
    body='<label class="field"><span class="fieldlabel">Aspect you imprinted</span><input name="aspect" list="craftAspects" value="'+esc(st.aspect||'')+'" autocomplete="off" required></label>'+craftDatalist('craftAspects',[...new Set([st.aspect,...codex].filter(Boolean))])
      +'<div class="craftnums">'+craftNum('aspValue','Value you got','',st.ideal!=null?'ideal '+st.ideal:'')+craftNum('aspMin','Range min',craftAspectRangeFor(item,st.aspect)?.min,'low',true)+craftNum('aspMax','Range max',craftAspectRangeFor(item,st.aspect)?.max,'high',true)+'</div><p class="muted small" id="craftRangeNote">'+esc(craftRangeNote(craftAspectRangeFor(item,st.aspect)))+'</p>'
      +'<label class="field"><span class="fieldlabel">Item name in game now</span><input name="newName" value="'+esc(imprintedItemName(itemCatalog,item,st.aspect)||item.name||'')+'" autocomplete="off"></label><p class="muted small" id="craftNameNote"></p>';
  }else if(kind==='masterwork'){
    const rank=item.crafted?.masterwork?.rank??item.masterwork??'';
    body='<label class="field"><span class="fieldlabel">Masterwork rank now</span><select name="rank">'+Array.from({length:13},(_,n)=>'<option'+(String(n)===String(rank===''?12:rank)?' selected':'')+'>'+n+'</option>').join('')+'</select></label>'
      +'<p class="muted small">Masterworking raises every affix. Update the values that changed (rank 12 finishes this step).</p>'+craftAffixRows(item);
  }else if(kind==='socket'){
    body='<p>Marks the sockets as done for this item. Nothing else changes.</p>';
  }else{
    body=craftAffixRows(item,{only:kind==='reroll'?a=>a.kind!=='temper'&&a.kind!=='implicit':null,note:kind==='reroll'?'A reroll can change several values at once. Update every affix that changed. Enchanted, tempered and Greater affixes keep theirs.':'Update every affix that changed.'});
  }
  openModal('Record: '+st.action,(st.station+' · step '+st.step).toUpperCase(),'<form id="craftForm" class="craftform">'+body+'<div class="toolbar"><button type="submit" class="primary">Save what I got</button><button type="button" class="quiet" id="craftCancel">Back to the plan</button></div></form><p class="muted small">What you enter becomes this item’s record until you change it again. A later re-scan that reads something different asks before replacing it.</p>');
  $('craftCancel').onclick=()=>itemDetail(itemId);
  if(kind==='enchant'||kind==='temper')craftAutoRange($('craftForm'),'toName','toMin','toMax',n=>craftRangeFor(item,n),'craftRangeNote');
  else if(kind==='imprint'){
    craftAutoRange($('craftForm'),'aspect','aspMin','aspMax',n=>craftAspectRangeFor(item,n),'craftRangeNote');
    const f=$('craftForm'),asp=f.elements.aspect,nm=f.elements.newName,note=$('craftNameNote');
    const nameSync=()=>{
      const d=imprintedItemName(itemCatalog,item,asp.value);
      if(nm.dataset.auto!=='manual'){nm.value=d||item.name||'';nm.dataset.auto=d?'1':''}
      note.textContent=nm.dataset.auto==='1'?'Worked out from the Aspect’s name in the game data. If the game shows something different, type it here. The old name stays on the item as “Formerly”.':'A new Aspect renames the item in game. Type the name it shows now so the stash matches; the old name stays on the item as “Formerly”.';
    };
    nm.addEventListener('input',()=>{nm.dataset.auto='manual';nameSync()});
    asp.addEventListener('input',nameSync);asp.addEventListener('change',nameSync);nameSync();
  }
  $('craftForm').onsubmit=async ev=>{
    ev.preventDefault();const f=new FormData(ev.target);
    const entry={kind,stepKey:kind+':'+(st.to||st.aspect||''),label:st.action};
    if(kind==='enchant'){entry.from=e?e.i:Number(f.get('from'));entry.to={name:f.get('toName'),value:f.get('toValue'),min:f.get('toMin'),max:f.get('toMax'),unit:unitFor(f.get('toName'),item)}}
    else if(kind==='temper'){entry.to={name:f.get('toName'),value:f.get('toValue'),min:f.get('toMin'),max:f.get('toMax'),unit:unitFor(f.get('toName'),item)};entry.replace=f.get('replace')??''}
    else if(kind==='imprint'){entry.aspect={name:f.get('aspect'),value:f.get('aspValue'),min:f.get('aspMin'),max:f.get('aspMax')};entry.newName=f.get('newName')}
    if(entry.to&&!(String(entry.to.min||'').trim()&&String(entry.to.max||'').trim())){const r=craftRangeFor(item,entry.to.name);if(r?.exact){entry.to.min=entry.to.min||r.min;entry.to.max=entry.to.max||r.max}}
    if(entry.aspect&&!(String(entry.aspect.min||'').trim()&&String(entry.aspect.max||'').trim())){const r=craftAspectRangeFor(item,entry.aspect.name,entry.aspect.value);if(r?.exact){entry.aspect.min=entry.aspect.min||r.min;entry.aspect.max=entry.aspect.max||r.max}}
    else if(kind==='masterwork')entry.rank=f.get('rank');
    if(kind!=='enchant'&&kind!=='temper'&&kind!=='imprint'&&kind!=='socket')entry.affixes=f.getAll('idx').map(i=>({index:Number(i),value:f.get('val'+i),min:f.get('min'+i),max:f.get('max'+i)}));
    try{
      const at=state.items.findIndex(i=>i.id===itemId),before=structuredClone(state.items[at]);
      state.items[at]=recordCraft(state.items[at],entry);
      state.history.push({id:crypto.randomUUID(),at:new Date().toISOString(),type:'item_crafted',itemId,characterId:state.items[at].ownerCharacterId||null,note:(before.name||'Item')+' · '+st.action+': '+state.items[at].craftLog[0].changes.join('; ')});
      for(const ch of state.characters||[])if(Object.values(ch.equipment||{}).includes(itemId))ch.statsSnapshot='Stale after item upgrade';
      await save();itemDetail(itemId);render();toast(st.action+' recorded.');
    }catch(err){toast(err.message)}
  };
}
// Unit for an affix name: the item's own line, else the guide's value, else flat
function unitFor(name,item){
  const own=(item.affixes||[]).find(a=>affixNameMatch(a.name,name));if(own?.unit)return own.unit;
  const b=build(),t=b?.slots?.[targetSlot(b,item.slot)],g=[...(t?.affixes||[]),...(t?.tempers||[])].find(a=>affixNameMatch(a.name,name));
  if(g?.idealValue!=null)return /%/.test(String(g.idealValue))?(/multiplier/i.test(String(name))?'%[x]':'%'):'flat';
  return /multiplier/i.test(String(name))?'%[x]':/chance|reduction|speed|generation|percent/i.test(String(name))?'%':'flat';
}
function markEnchantedDialog(itemId){
  const item=state.items.find(i=>i.id===itemId);if(!item)return;
  const e=enchantedAffix(item);
  openModal('Which affix is enchanted?','OCCULTIST','<form id="enchForm"><p class="muted">An item keeps one enchanted affix, and only that one can be enchanted again. Pick the one you changed at the Occultist (its value stays as recorded).</p><div class="radiolist">'+enchantable(item).map(({a,i})=>'<label class="radiorow"><input type="radio" name="ench" value="'+i+'"'+(e?.i===i?' checked':'')+'> <span>'+esc(a.name)+' <small>'+esc(craftValueText(a))+'</small></span></label>').join('')+'<label class="radiorow"><input type="radio" name="ench" value=""'+(!e?' checked':'')+'> <span>None yet</span></label></div><div class="toolbar"><button class="primary" type="submit">Save</button><button type="button" class="quiet" id="enchCancel">Back</button></div></form>');
  $('enchCancel').onclick=()=>itemDetail(itemId);
  $('enchForm').onsubmit=async ev=>{ev.preventDefault();const v=new FormData(ev.target).get('ench');try{const at=state.items.findIndex(i=>i.id===itemId);state.items[at]=markEnchanted(state.items[at],v===''?null:Number(v));await save();itemDetail(itemId);render();toast(v===''?'No enchanted affix marked.':state.items[at].affixes[Number(v)].name+' marked as the enchanted affix.')}catch(err){toast(err.message)}};
}
function itemDetail(id,slot){
  // Boss loot tables come from the item catalog: redraw once it arrives if it was not ready yet
  if(!itemCatalog)loadCatalog().then(()=>{if(itemCatalog&&$('modal').open&&$('modal').dataset.detail===(id||'')+'|'+(slot||''))itemDetail(id,slot)});
  const c=char(),b=build(c),item=state.items.find(i=>i.id===id)||itemFor(c,slot);
  slot=slot||item?.slot;
  const target=b?.slots?.[itemTargetSlot(b,c,item,slot)];
  const img=item?.images?.find(x=>x.startsWith?.('data:'));
  const sourceImg=item?.source||item?.images?.find(x=>typeof x==='string'&&!x.startsWith('img:'));
  const fit=item&&target?gradeItem(item,target):null;
  const plan=fit?.score!=null?improvementPlan(item,target,fit,planCtx(c)):null;
  const wornBy=item?state.characters.find(x=>Object.values(x.equipment||{}).includes(item.id)):null;
  const where=!item?'Not recorded':wornBy?'Equipped on '+wornBy.name:item.location==='stash'?'In the '+poolLabel(item)+' stash':item.location==='withdrawal'?'Season withdrawal':item.location||'Saved';
  const ctxLine=(item?.rarity?'<span class="rar">'+esc(item.rarity)+'</span> · ':'')+esc(where)+(talIdentityText(item)?' · '+esc(talIdentityText(item)):'')+(formerNameList(item).length?' · Formerly '+esc(formerNameList(item).join(', ')):'')+(b?' · '+esc(b.name)+(b.stage?' / '+esc(b.stage):''):'');
  const actions=(item?.location==='withdrawal'?button('Review / Transfer','review-withdrawal',item.id,'primary'):'')
    +(item?favButton(item)+(item.location==='stash'?button('Equip','equip-pick',item.id,'primary'):'')+button('Compare','compare-item',item.id,'secondary')+'<button type="button" class="oxbtn" data-action="rescan-item" data-id="'+esc(item.id)+'">Re-scan item</button>'+flameButton(item.id,{name:item.name}):'');
  // Crafting plan
  const v=plan?.verdict,vt={keep:['good','✓ Keep and improve'],done:['match','✓ Finished'],rework:['craft','Rework or replace'],replace:['bad','Replace this item']}[v?.kind]||null;
  const steps=plan?.steps||[];
  const planCard=item&&target&&!isTalismanItem(item)?'<section class="dcard"><header class="dcardhead"><h3>Crafting plan</h3><small>'+(steps.length?steps.length+' recommended step'+(steps.length===1?'':'s')+', in order':'Nothing to craft')+'</small></header><div class="dcardbody">'
      +(v&&vt?'<div class="verdictbar v-'+vt[0]+'"><strong>'+esc(vt[1])+'</strong><span>'+esc(v.kind==='rework'||v.kind==='replace'?v.title+'. '+v.text:v.text)+'</span></div>':'')
      +enchantMarkHtml(item)
      +(steps.length?'<ol class="craftsteps">'+steps.map((st,i)=>craftStepHtml(st,i===0,item.id,i)).join('')+'</ol>':'')
      +rerollSkipHtml(plan)
      +craftDoneHtml(item)
      +((plan?.held||[]).length?'<p class="muted small">Held back: '+plan.held.map(n=>esc(n.what)+' ('+esc(n.why)+')').join(' ')+'</p>':'')
      +((plan?.notReachable||[]).length?'<details class="unreachable"><summary>Not reachable by crafting ('+plan.notReachable.length+')</summary><ul>'+plan.notReachable.map(n=>'<li>'+esc(n.what)+': '+esc(n.why)+'</li>').join('')+'</ul></details>':'')
      +'</div></section>'
    :!target?'<section class="dcard"><header class="dcardhead"><h3>Crafting plan</h3></header><div class="dcardbody"><p class="muted">The active build has no target for this slot, so there’s nothing to plan against. Import or edit the build’s gear targets.</p></div></section>':'';
  const affixCard=target?'<section class="dcard"><header class="dcardhead"><h3>Affix comparison</h3><small>'+esc(b?.name||'')+' target</small></header><div class="dcardbody">'+targetTableHtml(item,target,fit)+'</div></section>':'';
  const acq='<section class="dcard"><header class="dcardhead"><h3>'+(item?'Acquisition':'How to get it')+'</h3></header><div class="dcardbody">'+(item?'<details class="inlinedetails"><summary>View sources and alternatives</summary>'+acquisitionHtml(c,b,slot,item)+'</details>':acquisitionHtml(c,b,slot,item))+'<p class="muted small">Source: game data item tables and the imported guide. Horadric Cube recipes and Codex unlock locations are not in the game data.</p></div></section>';
  const impact=fit?.score!=null?'<section class="dcard"><header class="dcardhead"><h3>Crafting impact</h3></header><div class="dcardbody"><div class="fitpair"><div><small>Now / potential</small>'+outOfHtml(fit.score,plan?.potential??fit.score,{general:generalOf(item),item})+'</div><div><small>General value</small><strong class="'+scoreBand(generalOf(item))+'">'+(generalOf(item)??'—')+'<small class="cap">/ 100</small></strong></div></div><p class="muted small">For '+esc(target.name||slotNames[slot]||'this slot')+' in this build: the first number is what the item scores today, the second is the most crafting can take it to (the steps marked “counts toward potential” at top rolls; random rerolls, masterwork and sockets aren’t counted). General value is out of 100 for any build.</p></div></section>':'';
  const record='<section class="dcard"><header class="dcardhead"><h3>Item record</h3></header><div class="dcardbody linkstack">'
    +'<details class="inlinedetails"><summary>Other build uses</summary>'+usesHtml(item||{})+'</details>'
    +(item?.versions?.length?versionsHtml(item).replace('class="sectionbox versionsbox"','class="inlinedetails versionsbox"'):'')
    +(item?'<details class="inlinedetails"><summary>Full rolls and ranges</summary><p><strong>'+esc(item.name)+'</strong> · '+esc(item.rarity||'')+' · '+esc(item.itemPower||'?')+' IP</p><p>'+esc(item.power?.name||'No power captured')+(item.power?.value!=null?' · '+item.power.value+esc(item.power.unit||''):'')+'</p>'+(item.affixes||[]).map(a=>affixHtml(a,target)).join('')+(target?'<h4 class="minihead">Guide targets</h4>'+targetHtml(target,item):'')+'</details>':'')
    +(img?'<details class="inlinedetails"><summary>Saved item photo</summary><img class="preview" src="'+esc(img)+'" alt="Saved item photo"></details>':sourceImg?'<p class="muted small">Original image reference: '+esc(sourceImg)+' (image file not supplied)</p>':'')
    +(item?'<div class="toolbar">'+button('Edit item details','edit-item',item.id,'quiet')+'</div>':'')
    +(item?.previousPower?'<p class="muted small">Previous power: '+esc(item.previousPower.name)+'</p>':'')
    +'</div></section>';
  const setCard=item?.setAspect?'<section class="dcard"><header class="dcardhead"><h3>Horadric aspects</h3><small>2 aspects</small></header><div class="dcardbody">'+setAspectHtml(item,wornBy||c)+'<p class="small"><span class="sastar">★</span> <strong>Legendary aspect:</strong> '+esc(item.power?.name||item.power?.description||'not recorded')+'</p></div></section>':'';
  const main=item?planCard+setCard+affixCard:acq+affixCard;
  const side=item?impact+acq+record:record;
  const body='<div class="crafthead"><p class="craftctx">'+ctxLine+'</p>'+(actions?'<div class="toolbar craftactions">'+actions+'</div>':'')+'</div>'
    +'<div class="decision-layout"><div class="decision-main">'+main+'</div><aside class="decision-side">'+side+'</aside></div>'
    +'<p class="muted small">Fit colour reflects this build only. Pink marks a top-quartile roll and doesn’t change fit. Scoring is heuristic, not a damage simulation.</p>';
  openModal((item?tname(item):'')||target?.name||slotNames[slot]||'Item',((slotNames[slot]||'Equipment')+(item?' · Crafting':' · Not recorded')).toUpperCase(),body);
  $('modal').classList.add('wide');
  $('modal').dataset.detail=(id||'')+'|'+(slot||'');
}
function queueDetail(id){
  const b=build(),q=b?.priorityQueue?.find(x=>x.id===id);
  if(!q)return;
  openModal(q.name,q.group+' · PRIORITY '+q.priority,'<div class="notice">'+esc(q.status)+' · '+esc(q.sourceStatus||'provisional')+'</div><h3>Acquisition and action</h3><p>'+esc(q.how)+'</p><p class="muted">Check current patch, boss table, material costs and in-game crafting preview before spending.</p><div class="toolbar">'+button('Mark completed','complete-queue',q.id,'primary')+'</div>');
}
function characterForm(id=null){
  const c=state.characters.find(x=>x.id===id);
  const body='<form id="characterForm" class="modalgrid">'+field('Character name','name',c?.name||'')+select('Class','classId',Object.keys(glyphs),c?.classId||'necromancer')+field('Level','level',c?.level??'','number')+field('Paragon','paragon',c?.paragon??'','number')+select('Character type','realm',[{value:'seasonal',label:'Seasonal'},{value:'eternal',label:'Eternal'}],c?.realm||'seasonal')+field('Season (Seasonal characters only)','season',c?.season||'')+field('Patch','patch',c?.patch||'')+select('Weapon','weaponHands',[{value:'',label:'Automatic (from the equipped weapon)'},...HAND_CHOICES.map(x=>({value:x.key,label:x.label}))],c?.weaponHands||'')+field('Last updated','updatedAt',c?.updatedAt?.slice(0,10)||new Date().toISOString().slice(0,10),'date')+'<div class="toolbar" style="grid-column:1/-1"><button class="primary" type="submit">'+(c?'Save Character':'Create Character')+'</button></div></form>';
  openModal(c?'Edit '+c.name:'Create Character','HERO RECORD',body+'<p class="muted">Character name and current build are separate. Character type determines shared stash access. Choosing Eternal for a Seasonal character opens the season rollover review. Stash withdrawals remain manual.</p>');
  const form=$('characterForm'),toggleSeason=()=>{form.elements.season.disabled=form.elements.realm.value==='eternal'};form.elements.realm.onchange=toggleSeason;toggleSeason();
  $('characterForm').onsubmit=async e=>{
    e.preventDefault();const f=new FormData(e.target),fields=Object.fromEntries(f);fields.level=fields.level===''?null:Number(fields.level);fields.paragon=fields.paragon===''?null:Number(fields.paragon);fields.weaponHands=fields.weaponHands||null;
    try{if(c?.realm==='seasonal'&&fields.realm==='eternal'){rolloverDialog(c.season);return}if(c){state=editCharacter(state,c.id,fields)}else{state=createCharacter(state,fields);selectedId=state.characters.at(-1).id}await save();closeModal();if(!c)view='dashboard';render();if(!c&&EDITION!=='portable')characterScanDialog(selectedId,{fresh:true})}catch(error){toast(error.message)}
  };
}
// Which Seal the character wears: sets how many Charm slots (and Unique Charms) the build is held to
function sealForm(id){
  const c=state.characters.find(x=>x.id===id)||char();if(!c)return;
  const seal=itemFor(c,'seal'),fromItem=talismanLimits({...c,talismanSeal:null},state.items);
  const auto=seal?'From the equipped '+(seal.name||'Seal')+(fromItem.source==='seal'?' ('+fromItem.charms+' Charm slots)':''):'From the equipped Seal (none recorded yet)';
  const current=c.talismanSeal?.key||'auto';
  const opts=[{value:'auto',label:auto},...SEAL_CHOICES.map(x=>({value:x.key,label:x.label+' · '+x.charms+' Charm slots'+(x.uniqueCharms>1?', '+x.uniqueCharms+' Unique':'')}))];
  openModal('Equipped Seal',c.name+' · TALISMAN','<p>The Seal decides how many Charms you can wear. The build only expects Charms for the slots your Seal opens; the rest show as locked and don’t lower your build fit.</p><p class="muted small">Magic 3 · Rare 4 · Legendary 5 (some roll 6, found or made in the Horadric Cube) · Ancestral Legendary, Unique and Mythic 6 (Severed Finger 5). One Unique Charm unless the Seal says otherwise. Scanning your Seal with Scan New Drop and equipping it sets this too.</p><form id="sealForm">'+select('Seal','seal',opts,current)+'<div class="toolbar" style="margin-top:12px"><button class="primary" type="submit">Save Seal</button></div></form>');
  $('sealForm').onsubmit=async e=>{e.preventDefault();const key=new FormData(e.target).get('seal');const before=c.talismanSeal||null;c.talismanSeal=key==='auto'?null:{key};c.updatedAt=new Date().toISOString();state.history.push({id:crypto.randomUUID(),at:c.updatedAt,type:'seal_set',characterId:c.id,before,after:c.talismanSeal});await save();closeModal();render();const l=talLimits(c);toast(l.charms+' Charm slot'+(l.charms===1?'':'s')+' open'+(build(c)?.lockedSlots?.length?' · '+build(c).lockedSlots.length+' locked':''))};
}
// Which weapon the character wields: a two-handed weapon locks the build's offhand (src/weapon-hands.mjs)
function handsForm(id){
  const c=state.characters.find(x=>x.id===id)||char();if(!c)return;
  const auto=weaponHands({...c,weaponHands:null},state.items,build(c),itemCatalog);
  const autoLabel='Automatic'+(auto.hands?' · '+auto.hands.toUpperCase()+' from '+(auto.source==='equipped'?'equipped weapon':'build’s weapon'):' · not known (offhand counts)');
  const opts=[{value:'auto',label:autoLabel},...HAND_CHOICES.map(x=>({value:x.key,label:x.label}))];
  openModal('Weapon',c.name+' · WEAPON & OFFHAND','<p>Two-handed weapons (Polearm, Staff, Bow, Crossbow, Glaive, Quarterstaff and every Two-Handed Axe, Mace, Scythe and Sword) leave no hand for an offhand. With a one-handed weapon the offhand (Shield, Focus or Totem) counts.</p><p class="muted small">Automatic reads the equipped weapon’s type, then the build’s planned weapon. Pick one here if the app guesses wrong. A locked offhand isn’t listed as missing and doesn’t lower your build fit.</p><form id="handsForm">'+select('Weapon','hands',opts,c.weaponHands||'auto')+'<div class="toolbar" style="margin-top:12px"><button class="primary" type="submit">Save weapon</button></div></form>');
  $('handsForm').onsubmit=async e=>{e.preventDefault();const key=new FormData(e.target).get('hands');const before=c.weaponHands||null;c.weaponHands=key==='auto'?null:key;c.updatedAt=new Date().toISOString();state.history.push({id:crypto.randomUUID(),at:c.updatedAt,type:'weapon_hands_set',characterId:c.id,before,after:c.weaponHands});await save();closeModal();render();const b=build(c);toast(b?.weaponHands?.hands==='2h'?'Two-handed: offhand locked':'Offhand counts')};
}
function statsForm(){
  const c=char();if(!c)return;
  const body='<form id="statsForm" class="modalgrid">'+statEntries(c,build(c)).map(([key,label])=>field(label,key,c.stats?.[key]??c[key]??'')).join('')+'<div class="toolbar" style="grid-column:1/-1"><button class="primary" type="submit">Save Stats</button></div></form>';
  openModal('Character Statistics',c.name+' · EDIT','<div class="toolbar sheetscanbar"><button type="button" class="secondary" data-action="scan-stats" data-id="'+esc(c.id)+'">Scan character sheet</button><small class="muted">Fill these from a photo of the in-game Character screen</small></div>'+body);
  $('statsForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);c.stats||={};for(const [k,v] of f)c.stats[k]=v===''?null:Number.isFinite(Number(v))?Number(v):v;c.level=c.stats.level;c.paragon=c.stats.paragon;c.statsSnapshot=new Date().toISOString();c.updatedAt=c.statsSnapshot;await save();closeModal();render()};
}
// ----- Scan Character: one place for the character's stats (photo of the Character screen) and equipped gear
// (a photo of each item's tooltip). Offered right after a character is created, and any time from the dashboard.
function characterScanDialog(id,{fresh=false,done=null,equipped=0,kept=0}={}){
  const c=state.characters.find(x=>x.id===id)||char();if(!c)return;selectedId=c.id;
  const worn=Object.values(c.equipment||{}).filter(Boolean).length;
  const when=v=>v&&!/^Stale|^Review/.test(v)&&!Number.isNaN(Date.parse(v))?new Date(v).toLocaleDateString(undefined,{month:'short',day:'numeric'}):null;
  const statsWhen=when(c.statsSnapshot),gearWhen=when(c.gearSnapshot);
  const doneNote=done==='stats'?'<div class="notice good">✓ Stats saved. Now the gear, or Done.</div>':done==='gear'?'<div class="notice good">✓ '+(equipped?equipped+' item'+(equipped===1?'':'s')+' equipped':'Gear checked')+(kept?', '+kept+' kept in the stash':'')+'.</div>':'';
  const card=(action,title,text,meta,primary)=>'<button type="button" class="scanchoice'+(primary?' next':'')+'" data-charscan="'+action+'"><strong>'+title+'</strong><span>'+text+'</span><small>'+meta+'</small></button>';
  openModal(fresh?'Scan '+c.name+' now?':'Scan Character',c.name+' · SCAN CHARACTER',doneNote
    +(fresh?'<p>Fill in '+esc(c.name)+' from the game instead of typing: take photos of the TV or choose screenshots. You can do this any time later from <strong>Scan Character</strong> on the dashboard.</p>':'<p>Update '+esc(c.name)+' from the game whenever you like. Each step shows what was read before anything is saved.</p>')
    +'<div class="scanchoices">'
    +card('stats','1 · Stats','Photos of the <b>Character</b> screen’s <b>Stats &amp; Materials</b> column, sections expanded, scrolling down. Usually 3 or 4, in any order.',statsWhen?'Last scanned '+esc(statsWhen):'Not scanned yet',done!=='stats'&&done!=='gear')
    +card('gear','2 · Equipped gear','One photo per item: open each equipped item’s tooltip on the Character screen. Each is equipped in its slot.',worn+' item'+(worn===1?'':'s')+' recorded'+(gearWhen?' · last scanned '+esc(gearWhen):''),done==='stats')
    +'</div><p class="muted small">Tip: <b>Take photo with camera</b> opens your phone’s own camera, so you can zoom in on the TV.</p>'
    +'<div class="toolbar"><button type="button" class="quiet" id="charScanDone">'+(fresh?'Skip for now':'Done')+'</button></div>');
  document.querySelectorAll('[data-charscan]').forEach(b=>b.onclick=()=>b.dataset.charscan==='stats'?sheetScanDialog({fromHub:true}):gearScanDialog(c.id,{fromHub:true}));
  $('charScanDone').onclick=()=>{closeModal();render()};
}
// ----- Scan the character sheet (src/character-sheet.mjs): photos of the Character screen's Stats & Materials
// column, as many as it takes and in any order. Every row is read as a stat name and the number to its right; the
// names are matched to the stats and the photos merged by name, then reviewed before saving. Claude reads each photo
// when set up; otherwise the Mac's text recognition (server) or Tesseract on this device, row by row.
let sheetScan=null;
function sheetScanDialog({fromHub=false}={}){
  const c=char();if(!c)return;
  if(EDITION==='portable'){toast('Scanning the character sheet runs in the local server and web editions. Use Edit Stats here.');return}
  sheetScan={characterId:c.id,fromHub,photos:[],seq:0,reviewing:false,mod:null};
  openModal('Scan Character Stats',c.name+' · STATS','<div class="sheetguide"><a href="assets/sheet-scan-guide.webp" target="_blank" rel="noopener" title="Open the example photos full size"><img class="sheetguideimg" src="assets/sheet-scan-guide.webp" alt="Four example photos of the Stats and Materials column, each with the column outlined: photo 1 Core Stats; photo 2 Armor and Resistances and the start of Offensive; photo 3 the rest of Offensive and the start of Defensive; photo 4 the rest of Defensive and Utility" width="1400" height="550"></a><p class="muted small">Tap the example to see it full size.</p><ol id="sheetGuideSteps"></ol></div>'
    +'<div class="toolbar sheetadd"><label class="primary filebtn"><input type="file" accept="image/*" capture="environment" data-sheetadd>Take photo</label><label class="secondary filebtn"><input type="file" accept="image/*" multiple data-sheetadd>Choose photos</label></div>'
    +'<p class="muted small" id="sheetStatus"></p><div id="sheetSteps" class="sheetsteps"></div><div id="sheetCoverage"></div><div id="sheetReview"></div>');
  claudeReady().then(on=>{if($('sheetStatus')&&!$('sheetStatus').textContent)$('sheetStatus').textContent=on?'Claude reads each photo (set up under Scan Item).':'Read on this device, row by row (about 15 seconds a photo). Claude reads TV photos better: turn on “Read items with Claude” under Scan Item.'});
  document.querySelectorAll('[data-sheetadd]').forEach(input=>input.onchange=e=>{const files=[...(e.target.files||[])];e.target.value='';files.forEach(f=>addSheetPhoto(f))});
  import('./src/character-sheet.mjs').then(mod=>{sheetScan.mod=mod;$('sheetGuideSteps').innerHTML=mod.SHEET_GUIDE.map(t=>'<li>'+esc(t)+'</li>').join('');renderSheetSteps()});
}
function sheetMerged(){const {mod,photos}=sheetScan;return mod.mergeSheets(photos.map(p=>p.status==='read'?{...p.sheet,photo:p.n}:null))}
function renderSheetSteps(){
  if(!sheetScan?.mod||!$('sheetSteps'))return;
  const {mod,photos}=sheetScan,c=state.characters.find(x=>x.id===sheetScan.characterId);if(!c)return;
  const merged=sheetMerged(),cover=mod.sheetCoverage(merged,{classId:merged.classId||c.classId});
  $('sheetSteps').innerHTML=photos.map(p=>{
    const read=p.status==='read'?Object.keys(p.sheet.values).filter(k=>k!=='resistances').length:0;
    const status=p.status==='reading'?'Reading…'+(p.progress?' '+p.progress:''):p.status==='read'?'✓ '+read+' stat'+(read===1?'':'s')+' read':'Could not read'+(p.message?': '+p.message:'');
    return '<div class="sheetstep s-'+p.status+'"><div class="sheetstephead"><strong>Photo '+p.n+'</strong><small class="sheetstepstatus">'+esc(status)+'</small></div>'
      +(p.status==='reading'?'':'<div class="toolbar">'+(p.status==='failed'?'<label class="secondary filebtn"><input type="file" accept="image/*" capture="environment" data-sheetretake="'+p.n+'">Retake</label>':'')+'<button type="button" class="quiet" data-sheetremove="'+p.n+'">Remove</button></div>')
      +'</div>';
  }).join('');
  const label=k=>mod.sheetLabel(k,merged);
  const anyRead=photos.some(p=>p.status==='read'),reading=photos.some(p=>p.status==='reading');
  $('sheetCoverage').innerHTML=anyRead?'<div class="sheetcover"><div class="sheetcoverhead"><strong>'+(cover.complete?'✓ Every stat captured':cover.read+' stats captured · '+cover.missing.length+' still missing')+'</strong></div>'
    +'<div class="sheetsections">'+cover.sections.map(x=>'<div class="sheetsection'+(x.missing.length?' gap':' full')+'"><span>'+esc(x.section)+'</span><b>'+x.read.length+'/'+(x.read.length+x.missing.length)+'</b></div>').join('')+'</div>'
    +(cover.missing.length?'<p class="small sheetmissing">Still missing: '+cover.sections.filter(x=>x.missing.length).map(x=>esc(x.missing.map(label).join(', '))+' <span class="muted">('+esc(x.section)+')</span>').join('; ')+'. Add a photo with those rows in view, or fill them in on the review.</p>':'')
    +(merged.unclear.length?'<p class="muted small">Check: '+esc(merged.unclear.join('; '))+'</p>':'')
    +(sheetScan.reviewing?'':'<div class="toolbar"><button type="button" class="'+(reading?'secondary':'primary')+'" id="sheetReviewBtn"'+(reading?' disabled':'')+'>Review '+cover.read+' stats</button></div>')+'</div>':'';
  document.querySelectorAll('[data-sheetretake]').forEach(input=>input.onchange=e=>{const file=e.target.files?.[0];e.target.value='';if(file)readSheetPhoto(photos.find(p=>p.n===Number(input.dataset.sheetretake)),file)});
  document.querySelectorAll('[data-sheetremove]').forEach(b=>b.onclick=()=>{sheetScan.photos=photos.filter(p=>p.n!==Number(b.dataset.sheetremove));sheetPhotosChanged()});
  if($('sheetReviewBtn'))$('sheetReviewBtn').onclick=()=>{sheetScan.reviewing=true;sheetPhotosChanged()};
}
// After a photo is read, retaken or removed: refresh the list, and the review once it is open.
function sheetPhotosChanged(){
  renderSheetSteps();
  const any=sheetScan.photos.some(p=>p.status==='read');
  if(any&&sheetScan.reviewing)showSheetReview();else if($('sheetReview'))$('sheetReview').innerHTML='';
}
function addSheetPhoto(file){
  if(!sheetScan)return;
  const photo={n:++sheetScan.seq,status:'reading',sheet:null,message:''};
  sheetScan.photos.push(photo);readSheetPhoto(photo,file);
}
// One photo at a time on the device (the text reader is shared); Claude and the Mac read in parallel.
let sheetQueue=Promise.resolve();
async function readSheet(file,onProgress){
  const mod=await import('./src/character-sheet.mjs');
  if(await claudeReady()){
    try{
      const reader=await import('./src/claude-reader.mjs'),image=await reader.prepareImage(file),c=claudeConfig(),model=c.model||reader.DEFAULT_MODEL;
      let reading;
      if(ON_SERVER){const response=await fetch('api/claude/sheet',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...image,model})}),result=await response.json();if(result?.usage)noteApiUsage(result.usage,result.model||model,'sheet');if(!response.ok)throw new Error(result.error);reading=result.reading}
      else reading=(await reader.callClaude(mod.buildSheetRequest({...image,model}),{apiKey:c.apiKey,browser:true,onUsage:(u,m)=>noteApiUsage(u,m,'sheet')})).reading;
      const sheet=mod.readingToSheet(reading);
      if(sheet.isSheet)return {...sheet,engine:'Claude ('+model+')'};
    }catch(error){toast(error.message+'. Using text recognition instead.')}
  }
  if(ON_SERVER){
    const response=await fetch('api/ocr',{method:'POST',headers:{'Content-Type':file.type},body:file}),result=await response.json();
    if(!response.ok)throw new Error(result.error);
    return {...mod.sheetFromLines(result.lines||[]),engine:result.engine||'text recognition'};
  }
  const run=sheetQueue.then(async()=>{
    const {recognizeStatColumn}=await import('./src/browser-ocr.mjs');
    const r=await recognizeStatColumn(file,{findColumn:mod.findStatColumn,labelOf:mod.rowLabelKey,onProgress});
    return {...mod.sheetFromRows(r.rows),engine:r.engine};
  });
  sheetQueue=run.catch(()=>{});
  return run;
}
async function readSheetPhoto(photo,file){
  const scan=sheetScan;if(!photo||!scan)return;
  const token={};photo.token=token;photo.status='reading';photo.message='';photo.progress='';renderSheetSteps();
  let sheet=null,error=null;
  try{sheet=await readSheet(file,p=>{if(photo.token!==token||!p?.status)return;photo.progress=p.status+(p.progress!=null?' '+Math.round(p.progress*100)+'%':'');const el=document.querySelector('.sheetstep.s-reading .sheetstepstatus');if(el&&scan.photos.filter(x=>x.status==='reading').length===1)el.textContent='Reading… '+photo.progress})}catch(e){error=e}
  if(sheetScan!==scan||photo.token!==token||!scan.photos.includes(photo))return; // closed, retaken or removed meanwhile
  if(error){photo.status='failed';photo.message=error.message}
  else if(!sheet.isSheet||!Object.keys(sheet.values).length){photo.status='failed';photo.message='no stat names found. Get the whole Stats & Materials column in the photo, names and numbers, and try again'}
  else{photo.status='read';photo.sheet=sheet;if($('sheetStatus'))$('sheetStatus').textContent='Read with '+sheet.engine+'.'}
  if($('sheetSteps'))sheetPhotosChanged();
}
function showSheetReview(){
  const c=state.characters.find(x=>x.id===sheetScan?.characterId);if(!c||!$('sheetReview'))return;
  const mod=sheetScan.mod,sheet=sheetMerged();sheetScan.sheet=sheet;
  const labels=Object.fromEntries(statEntries(c,build(c)));
  const rows=mod.sheetChanges(c,sheet,labels),changed=rows.filter(r=>r.changed).length;
  const order=[...mod.SHEET_SECTIONS,'Other'],grouped=order.map(sec=>[sec,rows.filter(r=>r.section===sec).sort((a,b)=>rows.indexOf(a)-rows.indexOf(b))]).filter(([,r])=>r.length);
  const warn=[];
  if(sheet.name&&c.name&&sheet.name.toLowerCase().replace(/[^a-z0-9]/g,'')!==c.name.toLowerCase().replace(/[^a-z0-9]/g,''))warn.push('The sheet shows <strong>'+esc(sheet.name)+'</strong>, not '+esc(c.name)+'. Check it is the right character.');
  const classDiffers=sheet.classId&&sheet.classId!==String(c.classId||'').toLowerCase();
  const extras=sheet.other||[];
  const row=r=>'<tr class="'+(r.changed?'changed':'same')+'"><td><input type="checkbox" name="keep" value="'+esc(r.key)+'"'+(r.changed?' checked':' disabled')+' aria-label="Update '+esc(r.label)+'"></td><td>'+esc(r.label)+'</td><td>'+esc(r.current==null?'—':r.key==='resistances'?String(r.current):mod.sheetValueText(r.key,r.current))+'</td><td><input class="sheetvalue" name="v_'+esc(r.key)+'" value="'+esc(r.value)+'" aria-label="'+esc(r.label)+' on the sheet"></td></tr>';
  $('sheetReview').innerHTML='<h3 class="sheetreviewtitle">Review</h3><p class="muted small">'+(changed?changed+' value'+(changed===1?'':'s')+' changed. Untick anything that was misread, or fix the number.':'Everything matches what is saved.')+'</p>'
    +(warn.length?'<div class="notice">'+warn.join('<br>')+'</div>':'')
    +'<form id="sheetForm"><div class="tablewrap"><table class="sheettable"><thead><tr><th></th><th>Stat</th><th>Saved</th><th>On the sheet</th></tr></thead>'
    +grouped.map(([sec,list])=>'<tbody><tr class="sheetsec"><th colspan="4">'+esc(sec)+'</th></tr>'+list.map(row).join('')+'</tbody>').join('')
    +'</table></div>'
    +(extras.length?'<details class="sheetother"><summary>'+extras.length+' other row'+(extras.length===1?'':'s')+'</summary><div class="statgrid">'+extras.map(o=>'<div class="statrow"><span>'+esc(o.label)+'</span><span>'+esc(o.value)+'</span></div>').join('')+'</div><label class="field inline"><input type="checkbox" name="keepOther" checked> Save these to the character too</label></details>':'')
    +(classDiffers?'<label class="field inline"><input type="checkbox" name="setClass"> Change class from '+esc(c.classId||'unknown')+' to '+esc(sheet.classId)+'</label>':'')
    +'<div class="toolbar"><button class="primary" type="submit">Save stats</button><button type="button" class="quiet" id="sheetRestart">Start over</button></div></form>';
  $('sheetRestart').onclick=()=>sheetScanDialog({fromHub:sheetScan?.fromHub});
  $('sheetForm').onsubmit=async e=>{
    e.preventDefault();const f=new FormData(e.target);
    const keys=f.getAll('keep');if(!keys.length&&!f.has('setClass')&&!f.has('keepOther')){toast('Nothing ticked to save');return}
    for(const k of keys){const raw=String(f.get('v_'+k)??'').trim();sheet.values[k]=k==='resistances'?raw:(mod.sheetNumber(raw)??sheet.values[k])}
    const next=mod.applySheet(c,sheet,keys,{keepOther:f.has('keepOther'),setClass:f.has('setClass')});
    Object.assign(c,next);await save();
    if(sheetScan?.fromHub){render();characterScanDialog(c.id,{done:'stats'});return}
    closeModal();render();toast('Stats updated from the character sheet');
  };
}
function switchBuildForm(){
  const c=char();if(!c)return;
  const builds=state.builds.filter(b=>b.characterId===c.id);
  openModal('Switch Build',c.name+' · LOADOUT','<p class="muted">Switching builds preserves currently equipped items and history. The dashboard recalculates what is missing.</p><form id="switchForm">'+select('Saved build','buildId',builds.map(x=>({value:x.id,label:x.name+' · '+(x.variants?.find(v=>v.id===x.activeVariantId)?.name||x.stage||'')})),c.activeBuildId)+'<div class="toolbar" style="margin-top:15px"><button class="primary" type="submit">Switch Build</button></div></form><div class="list" style="margin-top:15px">'+builds.map(b=>'<div class="row"><strong>'+esc(b.name)+'</strong><small>'+esc(b.stage)+' · '+esc(b.status)+'</small></div>').join('')+'</div>');
  $('switchForm').onsubmit=async e=>{e.preventDefault();try{state=switchBuild(state,c.id,new FormData(e.target).get('buildId'));await save();closeModal();render()}catch(error){toast(error.message)}};
}
function buildEditor(id=null,variantId=null){
  const parent=state.builds.find(x=>x.id===id),phase=parent?.variants?.find(v=>v.id===(variantId||parent.activeVariantId)),b=phase?{...parent,...phase,name:parent.name,stage:phase.name}:parent,c=char();
  const slots=b?.slots||{};
  const targetRow=(slot,t={})=>{
    const input=(label,key,value,type='text')=>'<label class="field"><span>'+label+'</span><input data-field="'+key+'" type="'+type+'" value="'+esc(value??'')+'"></label>';
    const plan=affixPlan(t);
    return '<fieldset class="targeteditor" data-target-slot="'+esc(slot)+'"><legend>'+esc(slotNames[slot]||slot)+'</legend><div class="modalgrid">'+input('Target item','name',t.name)+input('Priority (1 = highest)','priority',t.priority||50,'number')+input('Aspect','aspect',t.aspect)+input('Temper','temper',t.temper)+input('Base affix slots','affixSlots',t.affixSlots||4,'number')+(slot==='charms'?input('Required Charm count','count',t.count??'','number'):'')+input('Primary target affixes, in order','affixes',plan.primary.map(a=>a.name).join(', '))+input('Alternative affixes','alternatives',plan.alternatives.map(a=>a.name).join(', '))+input('Greater Affix priority','greaterAffixPriority',plan.greaterAffixPriority.join(', '))+input('Blacksmith capstone priority','masterworkPriority',plan.masterworkPriority.join(', '))+'</div></fieldset>';
  };
  const rows=Object.entries(slots).map(([slot,t])=>targetRow(slot,t)).join('');
  openModal(b?'Edit Build Targets':'Create Build','BUILD PROFILE','<form id="buildForm" class="modalgrid">'+field(phase?'Build name (phase name edited in Setup Targets)':'Build name','name',b?.name||'')+select('Class','classId',Object.keys(glyphs),b?.classId||c?.classId||'necromancer')+field('Stage','stage',b?.stage||'endgame')+field('Season','season',b?.season||c?.season||'')+field('Patch','patch',b?.patch||'')+field('Source URL','sourceUrl',b?.sources?.[0]?.url||'')+'<div style="grid-column:1/-1"><p class="muted">List every desired base affix. Keep drop Greater Affix priorities and Blacksmith capstone priorities separate.</p><div class="list" id="targetRows">'+rows+'</div><div class="toolbar">'+select('Add equipment slot','addSlot',[...Object.keys(slotNames).filter(s=>!s.startsWith('charm')),'charms'],'weapon')+'<button type="button" class="secondary" id="addTarget">Add Slot</button></div></div><div class="toolbar" style="grid-column:1/-1"><button class="primary" type="submit">Save Build</button></div></form>');
  $('addTarget').onclick=()=>{const slot=$('buildForm').elements.addSlot.value;if($('targetRows').querySelector('[data-target-slot="'+slot+'"]')){toast('That slot is already listed');return}$('targetRows').insertAdjacentHTML('beforeend',targetRow(slot))};
  $('buildForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const fields=Object.fromEntries(f);if(!fields.name.trim()){toast('Build name required');return}const targets=structuredClone(slots);
    $('targetRows').querySelectorAll('[data-target-slot]').forEach(row=>{
      const slot=row.dataset.targetSlot,read=k=>row.querySelector('[data-field="'+k+'"]').value,list=k=>read(k).split(',').map(x=>x.trim()).filter(Boolean);
      const old=targets[slot]||{},primary=list('affixes'),alternatives=list('alternatives');
      targets[slot]={...old,name:read('name'),priority:Number(read('priority'))||50,aspect:read('aspect')||null,temper:read('temper')||null,affixSlots:Number(read('affixSlots'))||null,...(slot==='charms'?{count:Number(read('count'))||null}:{}),greaterAffixPriority:list('greaterAffixPriority'),masterworkPriority:list('masterworkPriority'),affixes:[...primary,...alternatives].map((name,index)=>({...old.affixes?.find(a=>a.name===name),id:name.toLowerCase().replaceAll(' ','-'),name,weight:old.affixes?.find(a=>a.name===name)?.weight??(index<primary.length?3:1),primary:index<primary.length,tier:index<primary.length?'primary':'alternative'}))};
    });
    if(phase){state=saveVariant(state,parent.id,{...phase,slots:targets,sourceUrl:fields.sourceUrl||phase.sourceUrl})}else if(b){Object.assign(b,fields,{slots:targets,updatedAt:new Date().toISOString()})}else{state=addBuild(state,c.id,{...fields,slots:targets,status:'provisional'});selectedId=c.id}
    await save();closeModal();render();
  };
}
function itemEditor(id){
  const item=state.items.find(x=>x.id===id);if(!item)return;
  const enchanted=enchantedAffix(item);
  openModal('Edit Item',item.slot.toUpperCase(),'<form id="itemForm" class="itemform" autocomplete="off">'
    +'<section class="itemform-section"><h3>Item identity</h3><div class="fieldrow">'+field('Item name','name',item.name)+decimalField('Item power','itemPower',item.itemPower??'')+'</div>'
    +(item.slot==='seal'?'<div class="fieldrow">'+select('Charm slots (a Legendary Seal can have 6)','slotsUnlocked',[{value:'',label:'Not recorded (from rarity)'},...[3,4,5,6].map(n=>({value:String(n),label:n+' Charm slots'}))],item.slotsUnlocked==null?'':String(item.slotsUnlocked))+'</div>':'')
    +(item.location!=='equipped'?'<div class="fieldrow">'+select('Shared stash type','realm',[{value:'',label:'Unassigned'},{value:'seasonal',label:'Seasonal'},{value:'eternal',label:'Eternal'}],item.realm||'')+field('Season (Seasonal stash only)','season',item.season||'')+'</div>':'')
    +'<label class="checkfield"><input type="checkbox" name="seasonalOnly" '+(item.seasonalOnly?'checked':'')+'> <span>Season-only item (cannot transfer to Eternal)</span></label></section>'
    +'<section class="itemform-section"><h3>Affixes</h3><p class="muted small">Edit values, roll ranges, type, and Greater Affix marks. Existing crafting marks are retained when their line is unchanged.</p><div class="tablewrap"><table class="affixedit"><thead><tr><th scope="col">Affix</th><th scope="col">Value</th><th scope="col">Unit</th><th scope="col">Range</th><th scope="col">Type</th><th scope="col">Greater Affix</th><th scope="col"></th></tr></thead><tbody id="itemAffixRows"></tbody></table></div><button type="button" class="secondary" id="addItemAffix">+ Add affix</button></section>'
    +'<section class="itemform-section"><h3>Power</h3><div class="fieldrow">'+field('Aspect / unique power','powerName',item.power?.name||'')+decimalField('Power value','powerValue',item.power?.value??'')+decimalField('Power range minimum','powerMin',item.power?.min??'')+decimalField('Power range maximum','powerMax',item.power?.max??'')+'</div>'
    +select('Enchanted affix (only this one can be enchanted again)','enchanted',[{value:'__auto',label:enchanted?'Keep: '+enchanted.a.name:'Work it out from my edit'},{value:'',label:'None'},...enchantable(item).map(({a})=>({value:a.name,label:a.name}))],'__auto')
    +'<p class="muted small">Use the crafting plan’s “Done? Record it” action to record an enchant, temper, or reroll with its range.</p></section>'
    +'<div class="toolbar sticky formactions"><button type="button" class="quiet" id="cancelItemEdit">Cancel</button><button type="submit" class="primary">Save Item</button></div></form>');
  $('modal').classList.add('wide');
  const form=$('itemForm'),tbody=$('itemAffixRows');
  const readAffixDraft=()=>[...tbody.querySelectorAll('[data-affix-row]')].map(row=>{
    const get=key=>row.querySelector('[data-f="'+key+'"]');
    return {name:get('name').value,value:get('value').value,unit:get('unit').value,min:get('min').value,max:get('max').value,kind:get('kind').value,greaterAffix:get('ga').checked};
  });
  const renderAffixes=rows=>{
    tbody.innerHTML=rows.map((affix,index)=>affixRowHtml(affix,index)).join('');
    tbody.querySelectorAll('[data-remove-affix]').forEach(button=>button.onclick=()=>{
      const current=readAffixDraft();current.splice(Number(button.dataset.removeAffix),1);renderAffixes(current);
    });
  };
  renderAffixes(item.affixes||[]);
  watchAffixRanges(tbody,()=>({...item,itemPower:form.elements.itemPower?.value}));
  $('addItemAffix').onclick=()=>{const rows=readAffixDraft();rows.push({name:'',value:'',unit:'flat',min:'',max:'',kind:'base'});renderAffixes(rows);tbody.querySelector('[data-affix-row]:last-child [data-f="name"]')?.focus()};
  $('cancelItemEdit').onclick=()=>itemDetail(id);
  form.addEventListener('input',event=>{if(event.target.matches('[data-numeric], [name="name"], [data-f="name"]')){event.target.classList.remove('invalid');event.target.removeAttribute('aria-invalid')}});
  form.onsubmit=async event=>{
    event.preventDefault();
    const name=form.elements.name;
    if(!name.value.trim()){markInvalid(name,'Enter an item name.');return}
    if(!validateNumericFields(form))return;
    const fields=new FormData(form),before=structuredClone(item),draft=readAffixDraft();
    const numbers=raw=>String(raw??'').trim()===''?null:Number(String(raw).trim().replace(/,/g,''));
    const lines=draft.map(affix=>({...affix,name:affix.name.trim(),value:numbers(affix.value),min:numbers(affix.min),max:numbers(affix.max)})).filter(affix=>affix.name);
    item.name=name.value.trim();noteFormerName(item,before.name,new Date().toISOString());item.seasonalOnly=fields.has('seasonalOnly');if(item.seasonalOnly)item.transferEligibility='blocked';
    if(item.location!=='equipped'){item.realm=String(fields.get('realm'))||null;item.season=item.realm==='eternal'?null:String(fields.get('season')).trim()||null}
    if(item.slot==='seal'){const n=numbers(String(fields.get('slotsUnlocked')??''));if(n==null)delete item.slotsUnlocked;else item.slotsUnlocked=n}
    item.itemPower=numbers(String(fields.get('itemPower')??''));item.power={...(item.power||{}),name:String(fields.get('powerName')||''),value:numbers(String(fields.get('powerValue')??'')),min:numbers(String(fields.get('powerMin')??'')),max:numbers(String(fields.get('powerMax')??''))};
    const pick=String(fields.get('enchanted')),merged=mergeEditedAffixes(item.affixes,lines,{enchantedName:pick==='__auto'?undefined:pick});
    item.affixes=merged.affixes.map((affix,index)=>({...affix,unit:lines[index].unit,kind:lines[index].kind,greaterAffix:lines[index].greaterAffix}));
    if(pick==='__auto'&&enchantedAffix(before)&&!item.affixes.some(affix=>affix.enchanted)){const lost=enchantedAffix(before).a,same=item.affixes.find(affix=>affixNameMatch(affix.name,lost.name));if(same)same.enchanted=true}
    if(itemCatalog)fillBlankRanges(item,itemCatalog);
    item.manualEditedAt=new Date().toISOString();
    if(merged.guessedEnchant)setTimeout(()=>toast(merged.guessedEnchant+' marked as the enchanted affix (you replaced one affix). Change it in Edit item details.'),50);
    state.history.push({id:crypto.randomUUID(),at:new Date().toISOString(),type:'item_edited',itemId:id,characterId:item.ownerCharacterId,before,after:structuredClone(item)});
    state.history[state.history.length-1]=trimHistoryEntry(state.history.at(-1));
    await save();closeModal();render();
  };
}
/** Resolves once the page is on screen: requests made while an iPhone is locked or in another app fail. */
function whenVisible(){
  if(typeof document==='undefined'||document.visibilityState!=='hidden')return Promise.resolve();
  return new Promise(resolve=>{const on=()=>{if(document.visibilityState!=='hidden'){document.removeEventListener('visibilitychange',on);setTimeout(resolve,400)}};document.addEventListener('visibilitychange',on)});
}
async function readAsDataURL(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(file)})}
async function sha256(file){const bytes=await file.arrayBuffer();const hash=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const isRing=slot=>/^ring[12]$/.test(slot||'');
const CHARM_SLOTS=['charm1','charm2','charm3','charm4','charm5','charm6'];
// Slots a found item could go into: both rings, or every charm slot
function slotGroup(slot){return isRing(slot)?['ring1','ring2']:/^charm\d$/.test(slot||'')?CHARM_SLOTS:null}
// Talisman set bonuses a swap would lose or gain (thresholds come from the build's set bonuses)
function setSwapNotes(c,b,candidate,slot){
  if(!slot.startsWith('charm'))return [];
  const counts={};for(const s of CHARM_SLOTS){const i=itemFor(c,s);if(i?.setName&&i.id!==candidate.id)counts[i.setName]=(counts[i.setName]||0)+1}
  const after={...counts},out=itemFor(c,slot);
  if(out?.setName&&out.id!==candidate.id)after[out.setName]--;
  if(candidate.setName)after[candidate.setName]=(after[candidate.setName]||0)+1;
  const tiers=name=>Object.keys(b?.talisman?.setBonuses?.[name]||{}).filter(k=>/^\d+$/.test(k)).map(k=>sealSetTier(k,b?.talismanLimits));
  const notes=[];
  for(const name of new Set([...Object.keys(counts),...Object.keys(after)])){
    const was=counts[name]||0,now=after[name]||0;
    if(!tiers(name).length){if(now<was)notes.push({bad:true,soft:true,text:name+' set drops to '+now+(now===1?' piece':' pieces')});continue}
    for(const t of tiers(name)){
      if(was>=t&&now<t)notes.push({bad:true,text:'Breaks '+name+' '+t+'-piece bonus'});
      if(was<t&&now>=t)notes.push({bad:false,text:'Completes '+name+' '+t+'-piece bonus'});
    }
  }
  return notes;
}
function slotOptions(candidate,c,b=build(c)){
  // Charms: every filled slot plus the first open one (open slots are interchangeable)
  let group=slotGroup(candidate.slot)||[];
  if(group===CHARM_SLOTS){group=charmSlotsFor(talLimits(c));const open=group.filter(s=>!itemFor(c,s)||itemFor(c,s).id===candidate.id);group=group.filter(s=>!open.includes(s)||s===open[0])}
  const opts=group.map(s=>{const t=b?.slots?.[targetSlot(b,s)]||null,cur=itemFor(c,s),own=cur?.id===candidate.id,p=t?gradeItem(candidate,t)?.score:null,eg=cur&&!own&&t?gradeItem(cur,t):null,e=eg?.score??null;return {s,current:own?null:cur,currentScore:e,currentPotential:e!=null?itemPotential(cur,t,eg,planCtx(c)):null,delta:p!=null?p-(e??0):null,notes:setSwapNotes(c,b,candidate,s)}});
  // Breaking a set bonus counts against a slot when picking the best swap
  const rank=o=>(o.delta??-999)-o.notes.filter(n=>n.bad).reduce((t,n)=>t+(n.soft?8:25),0)+10*o.notes.filter(n=>!n.bad).length;
  const best=[...opts].sort((x,y)=>rank(y)-rank(x)||(x.current?1:0)-(y.current?1:0))[0];
  if(best)best.best=opts.filter(o=>rank(o)===rank(best)).length===1;
  opts.bestSlot=best?.s;return opts;
}
// All candidate slots side by side; the chosen one is what the rest of the screen compares against
function slotPickerHtml(opts,selected,attrs){
  const fmt=d=>d==null?'':d>0?'+'+d:String(d),charm=opts[0]?.s.startsWith('charm');
  return '<div class="ringpick'+(charm?' charmpick':'')+'"><div class="ringpick-label">Replace which '+(charm?'charm':'ring')+'?</div><div class="ringpick-opts">'+opts.map(o=>'<button type="button" class="ringopt'+(o.s===selected?' on':'')+'" '+attrs(o.s)+' aria-pressed="'+(o.s===selected)+'"><small>'+esc(slotNames[o.s])+(o.best?' · best swap':'')+'</small><strong>'+esc(o.current?tname(o.current):'Empty slot')+'</strong>'+(o.current?tid(o.current,'itemid setname'):'')+(o.current?.setName&&!talIdentityText(o.current)?'<small class="setname">'+esc(o.current.setName)+'</small>':'')+'<span><b class="'+scoreBand(o.currentScore)+'" title="'+esc(outOfTitle(o.currentScore,o.currentPotential))+'">'+(o.currentScore??'—')+'</b>'+(o.currentScore!=null?'/'+(scoreOutOf(o.currentScore,o.currentPotential).cap??'?'):'')+(o.delta!=null?' <em class="'+(o.delta>0?'up':o.delta<0?'down':'')+'">'+fmt(o.delta)+' if swapped</em>':'')+'</span>'+o.notes.map(n=>'<i class="setnote '+(n.bad?'bad':'good')+'">'+(n.bad?'⚠ ':'✓ ')+esc(n.text)+'</i>').join('')+'</button>').join('')+'</div></div>';
}
// ----- Decision-first comparison (0.34.0): the verdict and its reasons first, then equipped vs candidate, the
// gain or loss on each affix, and what Equip / Keep will actually do. Used by stash compares and the scan result.
// All numbers come from gradeItem / upgradeVerdict (src/item-grade.mjs); nothing here invents a roll.
const DECISION={upgrade:['Equip now','good'],afterCrafting:['Upgrade after crafting','craft'],sidegrade:['Sidegrade','craft'],worse:['Keep equipped','bad'],unknown:['Can’t compare','muted'],unusable:['Can’t use','bad'],worn:['Already equipped','muted']};
const numOf=v=>{const n=Number(String(v??'').replace(/[^\d.\-]/g,''));return v==null||v===''||!Number.isFinite(n)?null:n};
const affixVal=a=>a?(a.value==null||a.value===''?'not read':String(a.value)+(a.unit&&a.unit!=='flat'?a.unit:'')):'—';
// What the scan could not read: shown as unread, never as missing, and the verdict is marked provisional
function evidenceGaps(it,target,{scanned=false}={}){
  const unread=(it?.affixes||[]).filter(a=>a.kind!=='temper'&&a.kind!=='implicit'&&(a.value==null||a.value==='')).length;
  const few=(it?.affixes||[]).filter(a=>a.kind!=='temper').length<2;
  const noPower=Boolean(target?.aspect&&!['Unique','Mythic'].includes(target.rarity)&&/legendary/i.test(it?.rarity||'')&&!it?.power?.name);
  // A unique not matched to the game's item list: its fixed affixes aren't marked or ranged yet
  const unmatched=Boolean(scanned&&itemCatalog&&/unique|mythic/i.test(it?.rarity||'')&&!it?.catalogMatch&&!it?.catalogKey);
  const parts=[unread?unread+' affix value'+(unread===1?' wasn’t':'s weren’t')+' read':null,few?'fewer than 2 affixes recorded':null,noPower?'no aspect text read':null,unmatched?'unique not matched to a game item (pick its name in Edit scanned values)':null].filter(Boolean);
  return parts.length?parts:null;
}
function changeTableHtml(cand,cur,target,g,gc){
  if(!target)return '<p class="muted">The active build has no target for this slot, so affixes can’t be compared against it.</p>';
  const rows=[];
  if(target.aspect&&g?.aspect){
    const now=g.aspect.matched,was=gc?.aspect?.matched;
    rows.push([target.aspect+' <small>aspect</small>',cur?(was?'Has it':'—'):'—',now?'Has it':'—',now&&!was?['Required aspect gained','good']:!now&&was?['Aspect lost','bad']:now?['Same','muted']:['Still missing','miss']]);
  }
  if(g?.identity){const now=g.identity.matched,was=gc?.identity?.matched;rows.push([esc(target.name)+' <small>unique</small>',cur?(was?'Yes':'No'):'—',now?'Yes':'No',now&&!was?['Guide item gained','good']:!now&&was?['Guide item lost','bad']:now?['Same','muted']:['Not the guide item','miss']])}
  for(const t of (target.affixes||[]).filter(a=>a.primary!==false)){
    const n=g?.affixRows?.find(r=>r.target===t),o=gc?.affixRows?.find(r=>r.target===t);
    const nv=n?.item||n?.substitute||null,ov=o?.item||o?.substitute||null;
    let ch;
    if(nv&&!ov)ch=cur?['Required affix gained','good']:['On this item','good'];
    else if(!nv&&ov)ch=['Target affix lost','bad'];
    else if(!nv&&!ov)ch=['Still missing','miss'];
    else{const a=numOf(nv.value),b=numOf(ov.value);
      if(a==null||b==null)ch=['Roll unread: check in game','unread'];
      else{const d=Math.round((a-b)*100)/100,lower=t.direction==='lower'||nv.direction==='lower',better=lower?d<0:d>0;ch=d===0?['Same roll','muted']:[(d>0?'+':'')+d.toLocaleString(),better?'good':'bad']}}
    rows.push([esc(t.name),cur?esc(affixVal(ov)):'—',esc(affixVal(nv)),ch]);
  }
  for(const a of gc?.extras||[])rows.push([esc(a.name),esc(affixVal(a)),'—',[(numOf(a.value)!=null?'−'+a.value+' · ':'')+'Outside build targets','off']]);
  for(const a of g?.extras||[])rows.push([esc(a.name),'—',esc(affixVal(a)),['Outside build targets','off']]);
  if(!rows.length)return '<p class="muted">No affixes recorded to compare.</p>';
  return '<div class="tablewrap"><table class="changetable"><thead><tr><th scope="col">Affix</th><th scope="col">Equipped</th><th scope="col">This item</th><th scope="col">Change</th></tr></thead><tbody>'+rows.map(([n,o,c,[text,tone]])=>'<tr><td>'+n+'</td><td>'+o+'</td><td class="candcol">'+c+'</td><td class="ch-'+tone+'">'+esc(text)+'</td></tr>').join('')+'</tbody></table></div>';
}
/** The decision block. o: {cand, current, target, slot, b, upg, g, gc, origin, candLabel, actions, consequence, gaps, picker, before, side, after} */
function decisionHtml(o){
  const {cand,current,target,b,upg,g,gc}=o;
  const key=upg?(upg.afterCrafting?'afterCrafting':upg.verdict):'unknown';
  const [label,tone]=DECISION[key]||[UPGRADE_LABEL[key]||key,'muted'];
  const d=upg?.afterCrafting?upg.delta:upg?.nowDelta??upg?.delta;
  const chip=d!=null&&upg?.verdict!=='unknown'?'<b class="vchipd">'+(d>0?'+':'')+d+(upg?.afterCrafting?' after crafting':' build fit')+'</b>':'';
  const reasons=(upg?.reasons||[]).map(r=>'<li><span class="status '+(r.good?'st-gain':'st-craft')+'">'+(r.good?'Gain':'Trade-off')+'</span><p>'+esc(r.text)+'</p></li>');
  const lost=(g?.affixRows||[]).filter(r=>r.target&&r.status==='missing'&&gc?.affixRows?.some(x=>x.target===r.target&&x.status==='present'));
  for(const r of lost)if(!(upg?.reasons||[]).some(x=>x.text.includes(r.target.name)))reasons.push('<li><span class="status st-miss">Target lost</span><p>'+esc(r.target.name)+' is on the equipped item but not on this one.</p></li>');
  const extrasLost=(gc?.extras||[]).filter(a=>/armor|resist|life|damage reduction/i.test(a.name));
  for(const a of extrasLost.slice(0,2))reasons.push('<li><span class="status st-craft">Trade-off</span><p>'+esc(a.name)+' ('+esc(affixVal(a))+') isn’t a build target, but check your defenses in game before swapping.</p></li>');
  const whyTitle=tone==='good'?'Why this wins':tone==='bad'?'Why to keep what you wear':'What to weigh';
  // Now / potential for this build on both sides (0.43.0); general value as the any-build baseline
  const potOf=(it,gr,known)=>known??(gr?.score!=null&&target?itemPotential(it,target,gr,planCtx(char())):null);
  const pc=potOf(cand,g,upg?.candidate?.potential),pe=current&&gc?potOf(current,gc,upg?.equipped?.potential):null;
  const fitNum=(s,p,it)=>outOfHtml(s,p,{general:generalOf(it),item:it})+(it&&!isTal(it)&&generalOf(it)!=null?'<small>General '+generalOf(it)+' / 100</small>':'');
  return '<div class="decision-layout"><div class="decision-main">'+(o.before||'')+(o.picker||'')
    +'<section class="dcard"><header class="dcardhead"><h3>'+esc(tname(cand)||'Unidentified item')+'</h3>'+tid(cand)+'<small>'+esc(o.origin)+'</small></header><div class="dcardbody">'
    +(o.gaps?'<div class="gapwarn" role="note"><strong>Check the scan before deciding.</strong> '+esc(o.gaps.join(' · '))+'. Unread values count as unknown, not as missing, so this verdict is provisional.</div>':'')
    +'<div class="verdictbar v-'+tone+'" role="status"><strong>'+(tone==='good'?'✓ ':'')+esc(o.gaps&&tone==='good'?label+' (provisional)':label)+'</strong><span>'+esc(upg?.headline||'No verdict.')+'</span>'+chip+'</div>'
    +'<div class="vs"><div class="vsitem"><small>Equipped'+(o.slot?' · '+esc(slotNames[o.slot]||o.slot):'')+(gc?.score!=null?' · '+scoreLabel(current,gc.score,pe):'')+'</small><strong>'+esc(current?tname(current):'Nothing recorded')+'</strong>'+tid(current)+'</div><div class="vsitem cand"><small>'+esc(o.candLabel)+(g?.score!=null?' · '+scoreLabel(cand,g.score,pc):'')+'</small><strong>'+esc(tname(cand)||'Unidentified')+'</strong>'+tid(cand)+'</div></div>'
    +'<div class="toolbar dactions">'+o.actions+'</div>'+(o.consequence?'<div class="consequence">'+o.consequence+'</div>':'')
    +'</div></section>'
    +'<section class="dcard"><header class="dcardhead"><h3>What changes</h3><small>Against '+esc(b?.name||'the active build')+'</small></header><div class="dcardbody">'+changeTableHtml(cand,current,target,g,gc)+'</div></section>'
    +(o.after||'')+'</div>'
    +'<aside class="decision-side">'+(o.side||'')
    +'<section class="dcard"><header class="dcardhead"><h3>Build fit</h3></header><div class="dcardbody"><div class="fitpair"><div><small>Equipped</small>'+fitNum(gc?.score,pe,current)+'</div><div><small>'+esc(o.candLabel)+'</small>'+fitNum(g?.score,pc,cand)+'</div></div><p class="muted small">Each score is <strong>now / potential</strong> for the active build: what the item scores today over the most crafting can take it to. General value is out of 100 for any build. A higher score is a closer match to the guide, not a damage calculation.</p></div></section>'
    +(reasons.length?'<section class="dcard"><header class="dcardhead"><h3>'+whyTitle+'</h3></header><div class="dcardbody"><ul class="whylist">'+reasons.join('')+'</ul></div></section>':'')
    +'</aside></div>';
}

// ----- 0.63.0 Same-type stash items: pick another item of the same kind (other Boots for Boots) from the stash to
// compare against what is worn, or equip it straight away. Shown in the slot inspector, Compare and item details.
function sameTypeStashHtml(c,b,slot,{excludeId=null,currentId=null,open=false}={}){
  if(!c||!slot||slot==='goal')return '';
  const stash=sharedStashItems(state.items,c);
  const probe={slot,id:excludeId};
  const list=sameTypeItems(probe,stash).filter(i=>i.id!==excludeId&&compatibleCharacters(i,[c]).length);
  if(!list.length)return '';
  const target=b?.slots?.[targetSlot(b,slot)],ctx=planCtx(c);
  const cur=currentId&&currentId!==excludeId?state.items.find(i=>i.id===currentId):itemFor(c,slot);
  const rows=list.map(i=>{
    const fit=target?gradeItem(i,target):null,pot=fit?.score!=null?itemPotential(i,target,fit,ctx):null;
    return {i,score:fit?.score??null,pot};
  }).sort((x,y)=>(y.score??-1)-(x.score??-1)||String(x.i.name).localeCompare(String(y.i.name)));
  const label=slotGroup(slot)?(isRing(slot)?'rings':'Charms'):(slotNames[slot]||slot).toLowerCase();
  const body=rows.map(({i,score,pot})=>{
    const sid=i.id+'|'+slot;
    return '<div class="row sametype"><div class="rowinfo"><strong>'+esc(tname(i))+'</strong>'+tid(i)+'<small>'+esc([i.rarity&&i.rarity!=='Unknown'?i.rarity:'',i.itemPower?i.itemPower+' IP':'',score!=null?'Fit '+scoreLabel(i,score,pot):'No build target'].filter(Boolean).join(' · '))+'</small></div><div class="rowactions">'+button('Compare','stash-compare',sid,'secondary')+button('Equip','equip-saved',sid,'primary')+'</div></div>';
  }).join('');
  return '<details class="dcard sametypebox"'+(open?' open':'')+'><summary>Other '+esc(label)+' in your stash <span>'+rows.length+'</span></summary><div class="dcardbody"><p class="muted small">Pick one to compare against '+(cur?esc(tfull(cur)):'an empty slot')+', or equip it directly. '+(cur?esc(tfull(cur))+' goes to the stash.':'')+'</p><div class="list">'+body+'</div></div></details>';
}
// ----- 0.63.0 Equip a stash item on a character: every compatible character with class, level, build and what the slot holds
function equipPickDialog(itemId){
  const item=state.items.find(i=>i.id===itemId);if(!item)return;
  const targets=equipTargets(item,state.characters,state.items,{charmSlotsOf:c=>build(c)?.talismanLimits?.slots||charmSlotsFor(talLimits(c))});
  const ctxFor=planCtx;
  const rows=targets.map(({character:c,slot,current,worn})=>{
    const b=build(c),target=slot?b?.slots?.[targetSlot(b,slot)]:null;
    const fit=target?gradeItem(item,target):null,pot=fit?.score!=null?itemPotential(item,target,fit,ctxFor(c)):null;
    const cg=current&&target?gradeItem(current,target):null,cpot=cg?.score!=null?itemPotential(current,target,cg,ctxFor(c)):null;
    const locked=slot==='offhand'&&b?.offhandLock;
    const detail=[classLabel(c.classId),c.level!=null&&c.level!==''?'Level '+c.level:'',c.paragon?'Paragon '+c.paragon:'',poolLabel(c)].filter(Boolean).join(' · ');
    const slotLine=!slot?'No free slot for this item.':worn?'Already wears this item.':'Takes the '+(slotNames[slot]||slot)+' slot · '+(current?'wearing '+tfull(current)+(cg?.score!=null?' ('+scoreLabel(current,cg.score,cpot)+')':'')+', which moves to the stash':'empty');
    const fitLine=fit?.score!=null?'This item for '+(b?.name||'the build')+': '+scoreLabel(item,fit.score,pot)+(cg?.score!=null?' ('+(fit.score-cg.score>0?'+':'')+(fit.score-cg.score)+' now)':''):b?'No target for this slot in '+b.name+'.':'No active build.';
    const can=slot&&!worn&&!locked;
    return '<div class="row equipchoice"><div class="rowinfo"><strong>'+esc(c.name)+'</strong><small>'+esc(detail)+'</small><small>Build: '+esc(b?.name||'none')+'</small><small>'+esc(locked?'A two-handed weapon locks the offhand.':slotLine)+'</small><small>'+esc(fitLine)+'</small></div><div class="rowactions"><button type="button" class="primary" data-action="equip-on" data-id="'+esc(item.id+'|'+c.id+'|'+(slot||''))+'"'+(can?'':' disabled')+'>Equip</button></div></div>';
  }).join('');
  openModal('Equip '+tname(item),'EQUIP ON WHICH CHARACTER?','<p class="muted">'+esc(slotNames[item.slot]||item.slot)+' · '+esc(item.rarity&&item.rarity!=='Unknown'?item.rarity:'')+'. Only characters that can wear it are listed.</p>'+(rows?'<div class="list">'+rows+'</div>':'<div class="empty">No character can wear this item (class, season or Eternal/Seasonal doesn’t match).</div>')+'<div class="toolbar">'+button('Close','close-modal','','secondary')+'</div>');
}
async function equipOn(spec){
  const [itemId,characterId,slot]=spec.split('|');
  const c=state.characters.find(x=>x.id===characterId),item=state.items.find(i=>i.id===itemId);
  if(!c||!item||!slot)throw new Error('Pick a character and slot first');
  const before=cloneStateSharingBuilds(state),replaced=state.items.find(i=>i.id===c.equipment?.[slot]);
  state=equipItem(state,c.id,itemId,slot,{stashTab:openTab(sharedStashItems(state.items,c))});
  const moved=state.items.find(i=>i.id===itemId);if(moved&&slotGroup(slot))moved.slot=slot;
  await save();closeModal();render();
  toast(item.name+' equipped on '+c.name+' ('+(slotNames[slot]||slot)+')'+(replaced?'; '+replaced.name+' moved to the stash':'')+'.',{label:'Undo',run:async()=>{state=before;await save();render()}});
}
function compareSavedItem(id,ringSlot){
  const item=state.items.find(i=>i.id===id);if(!item)return;
  const c=char(),b=build(c);let slot=item.slot,picker='';
  if(slotGroup(slot)&&c){const opts=slotOptions(item,c,b);slot=ringSlot||opts.bestSlot;picker=slotPickerHtml(opts,slot,s=>'data-action="compare-ring" data-id="'+esc(item.id+'|'+s)+'"')}
  const current=itemFor(c,slot),target=b?.slots?.[targetSlot(b,slot)],ctx=planCtx(c);
  const g=target?gradeItem(item,target):null,gc=current&&target&&current.id!==item.id?gradeItem(current,target):null;
  const wornBy=state.characters.find(x=>Object.values(x.equipment||{}).includes(item.id));
  const usable=!c||compatibleCharacters(item,[c]).length>0;
  const upg=!c?null:current?.id===item.id?{verdict:'worn',headline:c.name+' already wears this item.',reasons:[]}:!usable?{verdict:'unusable',headline:'Can’t equip on '+c.name+': class, season or Eternal/Seasonal doesn’t match.',reasons:[]}:slot==='offhand'&&b?.offhandLock?offhandLockedVerdict(c,b):upgradeVerdict(item,current,target,ctx,{slotLabel:slotNames[slot]||slot});
  const where=wornBy?'Worn by '+wornBy.name:item.location==='stash'?'In the '+poolLabel(item)+' stash':item.location==='withdrawal'?'Season withdrawal':item.location?'Saved · '+item.location:'Saved item';
  const equipOK=c&&usable&&current?.id!==item.id;
  const good=upg&&upg.verdict==='upgrade';
  const actions=(equipOK?button('Equip '+(tname(item)||'item')+(slotGroup(slot)?' as '+slotNames[slot]:''),'equip-saved',id+'|'+slot,good?'primary':'secondary'):'')
    +button(wornBy&&wornBy.id!==c?.id?'Leave it on '+wornBy.name:item.location==='stash'?'Keep in stash':'Leave as is','keep-as-is','',good?'secondary':'primary')
    +button('Item details','item-detail',id,'quiet')+(wornBy?'':button('Mark ignored','ignore-saved',id,'quiet'));
  const consequence=(equipOK?'<p><strong>Equip:</strong> '+(current&&current.id!==item.id?esc(tfull(current))+' moves into the shared stash.':'the '+esc(slotNames[slot]||slot)+' slot is empty, so nothing moves.')+(wornBy&&wornBy.id!==c.id?' '+esc(wornBy.name)+' stops wearing it.':'')+'</p>':'')
    +'<p><strong>'+(wornBy&&wornBy.id!==c?.id?'Leave it':item.location==='stash'?'Keep in stash':'Leave as is')+':</strong> nothing changes'+(current?'; '+esc(c.name)+' keeps '+esc(tfull(current))+'.':'.')+'</p>';
  openModal('Compare '+(slotNames[slot]||'item').toLowerCase(),(c?c.name+' · '+(b?.name||'no build'):'SAVED ITEM').toUpperCase(),decisionHtml({cand:item,current:current?.id===item.id?null:current,target,slot,b,upg,g,gc,origin:where+(item.rarity?' · '+item.rarity:''),candLabel:wornBy?'Worn by '+wornBy.name:'This item',actions,consequence,gaps:evidenceGaps(item,target),picker,
    after:sameTypeStashHtml(c,b,slot,{excludeId:item.id,currentId:current?.id,open:true})+'<details class="dcard dmore"><summary>Other uses before salvage</summary><div class="dcardbody">'+usesHtml(item)+'</div></details>'}));
  $('modal').classList.add('wide');
}
// ----- Scan Item: 1 upload → 2 verify (item image left, editable fields right) → 3 grade against the build
let scan=null;
const scanKinds=[{value:'base',label:'Affix'},{value:'temper',label:'Tempered'},{value:'implicit',label:'Implicit'}];
// Lines that aren't one of the item's rolled affixes (the affix count leaves them out)
const notRolled=a=>a.kind==='temper'||a.kind==='implicit';
// A Horadric item's Talisman set aspect: an aspect, never an affix, active by the Horadric rule (2-piece or full set)
// or a gold scan (src/talisman.mjs setAspectStatus). character: whose Charms decide; null for a bulk/merge scan.
function setAspectInfo(it,character){return it?.setAspect?setAspectStatus(it,{character,items:state.items,catalog:itemCatalog}):null}
function setAspectHtml(it,character,{compact=false}={}){
  const st=setAspectInfo(it,character);if(!st)return '';
  const sa=it.setAspect,val=sa.value!=null?' '+sa.value+(sa.unit&&sa.unit!=='flat'?sa.unit:''):'';
  const cls=st.active?'sa-active':'sa-inactive',tag=st.active===true?(st.confirmed?'Active · gold':'Active'):st.active===false?'Inactive':'Unknown';
  if(compact)return '<p class="setaspect '+cls+' small"><span class="sastar">★</span> <strong>'+esc(st.short)+'</strong> · '+esc(sa.set)+'</p>';
  return '<div class="setaspect '+cls+'"><div class="sahead"><span class="sastar">★</span> <strong>Talisman set aspect</strong><span class="satag">'+tag+'</span></div><p class="saline">'+esc(sa.name||sa.description)+esc(val)+(sa.min!=null&&sa.max!=null?' <small>['+esc(sa.min)+' – '+esc(sa.max)+']</small>':'')+'</p><p class="small">'+esc(st.text)+(st.active?'':' Not counted in grades, fit or upgrade checks.')+'</p></div>';
}
const scanUnits=[{value:'flat',label:'—'},{value:'%',label:'%'},{value:'%[x]',label:'%[x]'}];
function markInvalid(input,message){
  input.classList.add('invalid');input.setAttribute('aria-invalid','true');input.focus();toast(message);
}
function validateNumericFields(form){
  for(const input of form.querySelectorAll('[data-numeric]')){
    const raw=input.value.trim();
    if(raw!==''&&!Number.isFinite(Number(raw.replace(/,/g,'')))){
      markInvalid(input,'Enter a valid number for '+(input.getAttribute('aria-label')||input.name||'this field')+'.');return false;
    }
  }
  for(const row of form.querySelectorAll('[data-affix-row]')){
    const name=row.querySelector('[data-f="name"]'),value=row.querySelector('[data-f="value"]'),min=row.querySelector('[data-f="min"]'),max=row.querySelector('[data-f="max"]'),unit=row.querySelector('[data-f="unit"]'),kind=row.querySelector('[data-f="kind"]'),ga=row.querySelector('[data-f="ga"]');
    if(!row.dataset.fixed&&!name.value.trim()&&([value,min,max].some(input=>input.value.trim())||unit.value!=='flat'||kind.value!=='base'||ga.checked)){
      markInvalid(name,'Enter an affix name before saving its values.');return false;
    }
  }
  const ranges=[...form.querySelectorAll('[data-affix-row]')].map(row=>[row.querySelector('[data-f="min"]'),row.querySelector('[data-f="max"]')]);
  for(const [lowName,highName] of [['powerMin','powerMax'],['setAspectMin','setAspectMax']]){
    const low=form.elements[lowName],high=form.elements[highName];
    if(low&&high)ranges.push([low,high]);
  }
  for(const [low,high] of ranges){
    if(low?.value.trim()&&high?.value.trim()&&Number(low.value.replace(/,/g,''))>Number(high.value.replace(/,/g,''))){
      markInvalid(high,'Range maximum must be greater than or equal to its minimum.');return false;
    }
  }
  return true;
}
function scanStep(step,title,html){
  openModal(title,(scan?.bulkId?'BULK SCAN · CHECK'+bulkPosition():'SCAN ITEM · STEP '+step+' OF 3'+(scan?.batch?.total>1?' · PHOTO '+scan.batch.index+' OF '+scan.batch.total:'')),html);
  const m=$('modal');m.classList.add('wide');m.scrollTop=0;
  if(step>1)stopPhonePoll();
}
const CROP_MAX_SIDE=960;   // 0.73.8: the review picture; the saved one is 640 px
async function cropToItem(file,bbox,into=null){
  if(!file||!bbox)return null;
  try{
    const bmp=await createImageBitmap(file);   // applies the photo's rotation, like Vision now does
    const sx=Math.round(bbox.left*bmp.width),sy=Math.round(bbox.top*bmp.height);
    const sw=Math.max(1,Math.round((bbox.right-bbox.left)*bmp.width)),sh=Math.max(1,Math.round((bbox.bottom-bbox.top)*bmp.height));
    const scale=Math.min(1,CROP_MAX_SIDE/sh),canvas=document.createElement('canvas');
    canvas.width=Math.round(sw*scale);canvas.height=Math.round(sh*scale);
    canvas.getContext('2d').drawImage(bmp,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
    bmp.close?.();
    const url=usableDataURL(canvas.toDataURL('image/jpeg',0.9));
    // A small copy for the list rows and result cards, which show the picture at about 58 x 72 px: a phone must not
    // decode a 1,000 x 1,600 px image for every one of them (the pixels pile up and iPhone Safari drops the page)
    if(into){const sz=smallPictureSize(canvas.width,canvas.height),small=document.createElement('canvas');small.width=sz.width;small.height=sz.height;
      small.getContext('2d').drawImage(canvas,0,0,small.width,small.height);into.cropSmall=usableDataURL(small.toDataURL('image/jpeg',0.8));small.width=small.height=0}
    canvas.width=canvas.height=0;   // iPhone Safari keeps a canvas's pixels until it is told to let go
    return url;
  }catch{return null}
}
let rescanId=null;   // set when the scan is a re-scan of a saved item after upgrading it in game
let scanPrevTo='stash';   // single scan: where the item it replaces goes when the scan is equipped (stash or salvaged)
// Where a scan was started (a build, the dashboard, the stash…): after saving, ignoring or salvaging the
// item the app goes back there instead of jumping to the stash.
let scanOrigin=null;
function rememberScanOrigin(){if($('modal').open&&scanOrigin&&/^(SCAN ITEM|BULK SCAN)/.test($('modalEyebrow').textContent))return;scanOrigin={view,dashTab,selectedId,progressionBuildId,progressionVariantId,scroll:scrollY}}
function returnToScanOrigin(fallback){
  const o=scanOrigin;scanOrigin=null;
  if(o&&o.view&&o.view!=='home'){view=o.view;dashTab=o.dashTab;selectedId=o.selectedId??selectedId;progressionBuildId=o.progressionBuildId;progressionVariantId=o.progressionVariantId;render();requestAnimationFrame(()=>scrollTo(0,o.scroll||0));return o.view}
  view=fallback;render();return fallback;
}
const openStashAction={label:'Open stash',run:async()=>{view='inventory';render();scrollTo(0,0)}};
function scanDialog(updateId=null){
  rememberScanOrigin();scan={};rescanId=updateId&&state.items.some(i=>i.id===updateId)?updateId:null;
  scanStep(1,'Scan Item','<p>Upload a screenshot or photo of the item tooltip. Only the item’s own text is read, top to bottom. Flavour text, requirements and game buttons such as Equip, Compare and Mark as Junk are ignored.</p><label class="dropzone"><input id="scanFile" type="file" accept="image/*" multiple><strong>'+(ON_WEB?'Take a photo or choose screenshots':'Choose item images')+'</strong><small>'+(ON_WEB?'Several at once is fine: each is reviewed in turn · read on this device':'PNG, JPEG, HEIC or WebP · several at once is fine · processed on this computer')+'</small></label><div id="scanStatus" role="status"></div>'+(rescanId?'':'<section class="sectionbox bulkbox"><h3>Several items?</h3><p class="muted">Bulk scan lets you photograph up to '+BATCH_SIZE+' items in a row with your phone’s camera (zoom works), then shows which are worth keeping for this build or another, and which to salvage.</p><button type="button" class="secondary" id="scanBulk">Bulk scan</button></section>')+claudeBoxHtml()+(ON_SERVER?'<section class="sectionbox phonebox"><h3>Send from your phone</h3><div id="phonePanel"></div></section>':'')+'<section class="sectionbox manualbox"><h3>No photo?</h3><p class="muted">Type the item’s name, pick it from the list, and fill in the numbers. Fixed affixes fill in automatically and only affixes the item can roll are offered.</p><button type="button" class="secondary" id="scanManual">Enter item manually</button></section><details id="scanPaste" class="sectionbox"><summary>Paste the tooltip text instead</summary><textarea id="scanText" rows="8" placeholder="Paste the item tooltip, top to bottom"></textarea><div class="toolbar"><button class="secondary" id="scanTextBtn" type="button">Review pasted text</button></div></details>');
  $('scanFile').onchange=()=>{const files=[...$('scanFile').files];if(files.length)scanFromFile(files[0],null,{queue:files.slice(1),total:files.length,index:1})};
  if(ON_SERVER)phonePanel(false);
  wireClaudeBox();
  if($('scanBulk'))$('scanBulk').onclick=bulkDialog;
  $('scanManual').onclick=async()=>{await loadCatalog();scan={item:{name:'',slot:scanDefaultSlot(),rarity:'Unknown',affixes:[]},manual:true};scanVerify();setTimeout(()=>$('verifyForm')?.elements.name.focus(),0)};
  if(rescanId){
    const saved=state.items.find(i=>i.id===rescanId);
    $('modalTitle').textContent='Re-scan '+saved.name;
    $('modalContent').insertAdjacentHTML('afterbegin','<div class="notice rescannote"><strong>Upgraded '+esc(saved.name)+' in game?</strong> Scan its tooltip again (or edit the saved values) and the saved item is updated in place: same stash spot or character, with the old version kept in its history.</div>');
    $('scanManual').textContent='Edit the saved values instead';
    $('scanManual').onclick=async()=>{await loadCatalog();const copy=structuredClone(saved);for(const k of ['id','images','versions','history','location','ownerCharacterId','grade','imageHash'])delete copy[k];scan={item:copy,manual:true};scanVerify()};
  }
  $('scanTextBtn').onclick=async()=>{const text=$('scanText').value;if(!text.trim()){toast('Paste the tooltip text first');return}await loadCatalog();scan={...scan,item:withCatalog(parseTooltip(text)),pasted:true};scanVerify()};
}
async function scanFromFile(file,phoneId=null,batch=null){
    scan={file,phoneId,batch,imageData:await readAsDataURL(file),hash:await sha256(file)};
    if(!$('scanStatus'))scanStep(1,'Scan Item','<div id="scanStatus" role="status"></div>');
    const duplicate=state.items.find(x=>x.imageHash===scan.hash);
    if(!ON_SERVER&&!ON_WEB){$('scanStatus').innerHTML='<div class="notice">Text recognition runs in the local server and web editions. Paste the tooltip text below, or enter the item manually.</div>';$('scanPaste').open=true;return}
    const status=text=>{if($('scanStatus'))$('scanStatus').innerHTML='<div class="notice">'+text+batchLabel()+(duplicate?' (this image was already saved with '+esc(duplicate.name)+')':'')+'</div>'};
    status('Reading the item…');trail('single scan: reading photo');
    try{
      const result=await recognizeFile(file,p=>{if(p?.status==='recognizing text')status('Reading the item… '+Math.round((p.progress||0)*100)+'%');else if(p?.status&&/load/i.test(p.status))status('Loading the text recognizer (first time only)…')});
      scan.ocr=result;await loadCatalog();scan.item=withCatalog(result.item||parseTooltip(result.text));
      scan.cropData=await cropToItem(file,result.tooltip?.bbox);
      scanVerify();
    }catch(error){if($('scanStatus')){$('scanStatus').innerHTML='<div class="notice">Could not read the image: '+esc(error.message)+'. Paste the tooltip text below or enter the item manually.</div>';if($('scanPaste'))$('scanPaste').open=true}}
}
function batchLabel(){return scan?.batch?.total>1?' · photo '+scan.batch.index+' of '+scan.batch.total:''}
// ----- Reading with Claude (src/claude-reader.mjs). Web edition: the viewer's own API key, stored only on
// this device. Server edition: the key comes from ANTHROPIC_API_KEY on the Mac and never reaches the browser.
const CLAUDE_KEY='sanctuaryArmory.claude';
function claudeConfig(){try{return JSON.parse(localStorage.getItem(CLAUDE_KEY)||'null')||{}}catch{return {}}}
function setClaudeConfig(c){try{localStorage.setItem(CLAUDE_KEY,JSON.stringify(c))}catch{toast('This browser won’t store settings (private browsing?)')}}
let claudeServerStatus=null;
async function claudeServerReady(){
  if(!ON_SERVER)return false;
  if(claudeServerStatus==null){try{claudeServerStatus=!!(await (await fetch('api/claude/status')).json()).configured}catch{claudeServerStatus=false}}
  return claudeServerStatus;
}
async function claudeReady(){const c=claudeConfig();if(c.enabled===false)return false;return ON_SERVER?claudeServerReady():ON_WEB&&!!c.apiKey}
async function readWithClaude(file,{onRetry,attempts=4,asIs=false}={}){
  const reader=await import('./src/claude-reader.mjs');
  await loadCatalog();
  const c=claudeConfig(),model=c.model||reader.DEFAULT_MODEL;
  // Before the photo is read the item's class is unknown, so the reader gets every class's affix names
  const knownAffixes=itemCatalog?allAffixChoices(itemCatalog,null):[];
  const image=await reader.prepareImage(file,undefined,{asIs});
  // A rate limit, an overloaded API or a dropped connection is waited out and asked again (withRetry), and
  // nothing is sent while the page is hidden (iPhone ends requests when the screen locks or the Camera opens)
  const once=async()=>{
    if(ON_SERVER){
      let response;
      try{response=await fetch('api/claude/read',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...image,knownAffixes,model})})}
      catch(error){throw Object.assign(new Error('Could not reach the Armory server ('+error.message+')'),{network:true})}
      const result=await response.json().catch(()=>({error:'HTTP '+response.status}));if(result?.usage)noteApiUsage(result.usage,result.model||model,'item');
      if(!response.ok)throw Object.assign(new Error(result.error),{status:response.status});
      return result.reading;
    }
    return (await reader.callClaude(reader.buildRequest({...image,knownAffixes,model}),{apiKey:c.apiKey,browser:true,onUsage:(u,m)=>noteApiUsage(u,m,'item')})).reading;
  };
  const reading=await reader.withRetry(once,{attempts,beforeAttempt:whenVisible,onRetry:({wait})=>onRetry?.(wait)});
  const item=reader.readingToItem(reading);
  return {engine:'Claude ('+model+')',text:item.rawText,fullText:item.rawText,item,reading,tooltip:{bbox:reader.readingBox(reading),skipped:[],lines:[]}};
}
function claudeBoxHtml(){
  if(!ON_WEB&&!ON_SERVER)return '';
  const c=claudeConfig();
  return '<details class="sectionbox" id="claudeBox"><summary>Read items with Claude '+(c.enabled!==false&&(c.apiKey||ON_SERVER)?'<small id="claudeState" class="muted"></small>':'<small class="muted">(off)</small>')+'</summary>'
    +'<p class="muted">Claude reads the photo directly, which is far more accurate than on-device text recognition on game fonts. Only the item’s own tooltip is read. Each photo is sent to Anthropic. On-device reading is used when Claude is off or unreachable.</p>'
    +(ON_WEB?'<label class="field"><span class="fieldlabel">Anthropic API key</span><input id="claudeKey" type="password" autocomplete="off" placeholder="sk-ant-…" value="'+esc(c.apiKey||'')+'"><small class="muted">Stored only on this device. Create one at console.anthropic.com.</small></label>'
      :'<p class="muted small" id="claudeServerNote">On this Mac, Claude uses the key in the ANTHROPIC_API_KEY environment variable when the server starts.</p>')
    +'<label class="field"><span class="fieldlabel">Model</span><select id="claudeModel"></select></label>'
    +'<label class="field inline"><input type="checkbox" id="claudeOn"'+(c.enabled===false?'':' checked')+'> Use Claude when available</label>'
    +'<div class="toolbar"><button type="button" class="secondary small" id="claudeSave">Save</button>'+(ON_WEB?'<button type="button" class="quiet small" id="claudeTest">Test key</button>':'')+'</div><p class="muted small" id="claudeTestResult" role="status"></p></details>';
}
async function wireClaudeBox(){
  if(!$('claudeBox'))return;
  const {CLAUDE_MODELS,DEFAULT_MODEL,cleanApiKey,looksLikeApiKey,testKey}=await import('./src/claude-reader.mjs'),c=claudeConfig();
  $('claudeModel').innerHTML=CLAUDE_MODELS.map(m=>'<option value="'+m.id+'"'+((c.model||DEFAULT_MODEL)===m.id?' selected':'')+'>'+esc(m.label)+'</option>').join('');
  if(ON_SERVER&&!(await claudeServerReady())&&$('claudeServerNote'))$('claudeServerNote').textContent='No ANTHROPIC_API_KEY is set on this Mac, so items are read on the device. Start the server with ANTHROPIC_API_KEY=sk-ant-… to use Claude.';
  if($('claudeState'))$('claudeState').textContent=(await claudeReady())?'(on)':'(off)';
  $('claudeSave').onclick=async()=>{
    const next={...claudeConfig(),model:$('claudeModel').value,enabled:$('claudeOn').checked};
    if($('claudeKey')){next.apiKey=cleanApiKey($('claudeKey').value);$('claudeKey').value=next.apiKey}
    setClaudeConfig(next);if($('claudeState'))$('claudeState').textContent=(await claudeReady())?'(on)':'(off)';
    if(next.apiKey&&!looksLikeApiKey(next.apiKey)){$('claudeTestResult').textContent='Saved, but this doesn’t look like an Anthropic API key: it should start with sk-ant- and be about 100 characters long.';return}
    toast((await claudeReady())?'Claude will read your item photos':'Claude reading is off');
  };
  if($('claudeTest'))$('claudeTest').onclick=async()=>{
    const out=$('claudeTestResult'),apiKey=cleanApiKey($('claudeKey').value),model=$('claudeModel').value;
    if(!apiKey){out.textContent='Paste your API key first.';return}
    out.textContent='Checking the key with Claude…';
    try{await testKey({apiKey,model,browser:true,onUsage:(u,m)=>noteApiUsage(u,m,'test')});out.textContent='✓ The key works with '+model+'. Tap Save if you haven’t yet.'}
    catch(error){out.textContent='✗ '+error.message}
  };
}
// ----- Claude API spending (src/api-usage.mjs). Anthropic doesn't tell an API key its remaining credit, so
// every billed Claude answer is priced and recorded in the armory (state.apiUsage, synced to GitHub), and the
// balance the Console shows is entered by hand (state.apiFunding). 
let apiUsageSaveTimer=null;
function noteApiUsage(usage,model,kind){
  if(!usage||!state||storageLocked)return;
  state.apiUsage||=[];
  state.apiUsage.push(usageRecord({usage,model,kind,device:syncConfig()?.device||deviceName()}));
  stateVersion++;   // a sync running now merges again, so the new record isn't dropped
  // Coalesce saves: a bulk scan reads many photos in a row, and each save writes the whole armory
  const later=()=>{apiUsageSaveTimer=null;if(scanBusy()){apiUsageSaveTimer=setTimeout(later,2500);return}save()};
  clearTimeout(apiUsageSaveTimer);apiUsageSaveTimer=setTimeout(later,2500);
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&apiUsageSaveTimer){clearTimeout(apiUsageSaveTimer);apiUsageSaveTimer=null;save()}});
// 0.47.0 (Nick, 2026-12-09): the sidebar's Claude API credit box is removed. Usage is still recorded above
// (state.apiUsage, synced), so a future view can use it; nothing shows it now.
/** Text recognition: Apple Vision through the local server, or Tesseract on this device in the web edition. */
// bulk: a bulk scan waits longer for Claude and never falls back to on-device reading. That reader loads a ~100 MB
// engine and decodes 2000 px canvases; on iPhone it ran the page out of memory (the app reloaded to the character
// screen) and it can't read photos of a TV anyway. A photo Claude can't read stays in the list for Read again.
async function recognizeFile(file,onProgress,opts={}){
  photoReads++;
  try{return await recognizeFileNow(file,onProgress,opts)}finally{photoReads--}
}
async function recognizeFileNow(file,onProgress,{bulk=false,asIs=false}={}){
  let claudeError=null;
  if(await claudeReady()){
    try{onProgress?.({status:'reading with Claude'});return await readWithClaude(file,{asIs,attempts:bulk?7:4,onRetry:wait=>onProgress?.({status:'Claude is busy: trying again in '+Math.round(wait/1000)+' s'})})}
    catch(error){
      claudeError=error.message;
      if(bulk)throw new Error(claudeError.replace(/\.$/,'')+'. Tap Read again in a moment');
      toast(error.message+'. Using on-device text recognition instead.')
    }
  }
  try{return {...await recognizeOnDevice(file,onProgress),claudeError}}
  catch(error){if(claudeError)throw new Error(claudeError.replace(/\.$/,'')+'. On-device reading failed too ('+error.message+')');throw error}
}
async function recognizeOnDevice(file,onProgress){
  if(ON_SERVER){
    const response=await fetch('api/ocr',{method:'POST',headers:{'Content-Type':file.type},body:file}),result=await response.json();
    if(!response.ok)throw new Error(result.error);
    return result;
  }
  const {recognizeImage}=await import('./src/browser-ocr.mjs');
  const r=await recognizeImage(file,{onProgress,extractTooltip});
  const tooltip=extractTooltip(r.lines);
  return {...r,fullText:r.text,text:tooltip.text,tooltip,item:parseTooltip(tooltip.text,{lines:tooltip.lines})};
}
function nextInBatch(){
  const b=scan?.batch;if(!b?.queue?.length)return false;
  const [next,...rest]=b.queue;scanFromFile(next,null,{queue:rest,total:b.total,index:b.index+1});return true;
}
// ----- Phone uploads: QR link + inbox (the phone page is served by the server's separate upload listener)
let phonePollTimer=null,phoneSignature='',phoneBadgeTimer=null;
function stopPhonePoll(){clearInterval(phonePollTimer);phonePollTimer=null}
function updateScanBadge(count){$('scanBtn').textContent='+ Scan drop'+(count?' ('+count+' from phone)':'')}
function watchPhoneBadge(){
  if(phoneBadgeTimer)return;
  phoneBadgeTimer=setInterval(async()=>{try{const st=await (await fetch('api/phone/status')).json();updateScanBadge(st.inbox?.length||0);if(!st.running&&!st.inbox?.length){clearInterval(phoneBadgeTimer);phoneBadgeTimer=null}}catch{}},8000);
}
async function phonePanel(start){
  const box=$('phonePanel');if(!box){stopPhonePoll();return}
  if(!ON_SERVER){box.innerHTML='<p class="muted">Phone uploads need the local server edition.</p>';return}
  let st;
  try{const r=await fetch(start?'api/phone/start':'api/phone/status',{method:start?'POST':'GET'});st=await r.json();if(!r.ok)throw new Error(st.error)}
  catch(error){box.innerHTML='<div class="notice">Phone uploads are unavailable: '+esc(error.message)+'</div>';return}
  if(!$('phonePanel'))return;
  updateScanBadge(st.inbox.length);
  const signature=JSON.stringify([st.running,st.urls,st.inbox.map(i=>i.id)]);
  if(signature!==phoneSignature||start){
    phoneSignature=signature;
    const until=st.expiresAt?new Date(st.expiresAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'';
    const link=st.urls?.[0];
    box.innerHTML=(st.running
      ?'<div class="phonelink"><div class="qr">'+st.qr+'</div><div><p><strong>Scan this with your phone’s camera</strong>, then take a photo of the item or choose screenshots. Your phone must be on the same Wi-Fi as this Mac.</p>'+(link?'<p class="mono">'+esc(link)+'</p>':'<p class="notice">This Mac has no Wi-Fi/Ethernet address right now.</p>')+(st.urls.length>1?'<details><summary>Other addresses</summary>'+st.urls.slice(1).map(u=>'<p class="mono">'+esc(u)+'</p>').join('')+'</details>':'')+'<p class="muted small">The link only accepts images and works until '+esc(until)+'. If macOS asks whether “node” may accept incoming connections, choose Allow.</p><button type="button" class="quiet small" id="phoneStop">Stop phone uploads</button></div></div>'
      :'<p class="muted">Take photos with your phone and send them straight here. Your phone needs to be on the same Wi-Fi as this Mac.</p><button type="button" class="secondary" id="phoneStart">Show phone QR code</button>')
      +(st.inbox.length?'<h4>Waiting from your phone</h4><div class="phoneinbox">'+st.inbox.map(i=>'<div class="phoneitem"><img src="api/phone/inbox/'+encodeURIComponent(i.id)+'" alt="'+esc(i.name)+'" loading="lazy"><div><strong>'+esc(i.name)+'</strong><small>'+esc(new Date(i.receivedAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}))+'</small></div><button type="button" class="primary small" data-phone-scan="'+esc(i.id)+'">Scan</button><button type="button" class="quiet small" data-phone-remove="'+esc(i.id)+'" aria-label="Remove">✕</button></div>').join('')+'</div>':st.running?'<p class="muted small">Waiting for photos…</p>':'');
    $('phoneStart')?.addEventListener('click',()=>phonePanel(true));
    $('phoneStop')?.addEventListener('click',async()=>{await fetch('api/phone/stop',{method:'POST'});phoneSignature='';phonePanel(false)});
    box.querySelectorAll('[data-phone-remove]').forEach(b=>b.onclick=async()=>{await fetch('api/phone/inbox/'+encodeURIComponent(b.dataset.phoneRemove),{method:'DELETE'});phonePanel(false)});
    box.querySelectorAll('[data-phone-scan]').forEach(b=>b.onclick=async()=>{
      const item=st.inbox.find(i=>i.id===b.dataset.phoneScan);
      try{const r=await fetch('api/phone/inbox/'+encodeURIComponent(item.id));if(!r.ok)throw new Error('image no longer waiting');const blob=await r.blob();stopPhonePoll();scanFromFile(new File([blob],item.name,{type:item.type}),item.id)}
      catch(error){toast('Could not open the phone image: '+error.message);phonePanel(false)}
    });
  }
  if(st.running||st.inbox.length){watchPhoneBadge();if(!phonePollTimer)phonePollTimer=setInterval(()=>phonePanel(false),3000)}else stopPhonePoll();
}
function scanDefaultSlot(){const b=build();return Object.keys(b?.slots||{}).find(s=>slotNames[s])||'helm'}
/** Match a scanned item to the game's item list: fixed affixes, slot, rarity and power come from the game data. */
function withCatalog(item){
  if(!itemCatalog||!item?.name&&!item?.affixes?.length)return item;
  const ci=scanClassIndexFor(item);
  const entry=matchItemName(itemCatalog,item.name,{classIndex:ci,slot:item.slot,itemType:item.itemType,rarity:item.rarity})||identifyItem(itemCatalog,{name:item.name,rarity:item.rarity,itemType:item.itemType,slot:item.slot,classIndex:ci,affixes:item.affixes,power:item.power});
  // A game item for another class (a cache can drop any class's gear) is read against its own class's lists
  if(entry)return applyCatalogItem(item,entry,itemCatalog,{classIndex:scanClassIndexFor({...item,catalogMatch:entry})});
  // No catalog item (legendaries, rares): snap the type line and the affix names to that type's pool
  return snapToTypePool(item,itemCatalog,{classIndex:ci});
}
function scanTypeKey(it){return it.catalogMatch?itemCatalog?.items.find(i=>i.key===it.catalogMatch.key)?.type:typeByName(itemCatalog,it.itemType,it.slot)?.type}
/** Which reader produced this scan, and why Claude wasn't used when it was meant to be. */
function engineNote(){
  const o=scan.ocr;if(!o)return '';
  if(o.claudeError)return '<p class="notice">Claude couldn’t read this photo: '+esc(o.claudeError)+'. It was read on this device instead, which is much less accurate, so check every value.</p>';
  return /^Claude/.test(o.engine||'')?'<p class="muted small">Read by '+esc(o.engine)+'.</p>':'';
}
function catalogBadge(it){
  if(!itemCatalog)return '';
  const m=it.catalogMatch;
  if(!m){
    if(!it.name)return '<p class="catalogbadge none">Start typing the item name and pick it from the list.</p>';
    const kind=[it.rarity,it.itemType].filter(r=>r&&!/^unknown$/i.test(r)).join(' ');
    // Legendaries and rares have no fixed affixes: there is nothing to look up, and every affix is on the photo
    if(it.rarity&&!/^unknown$/i.test(it.rarity)&&!catalogRarity(it.rarity))return '<p class="catalogbadge plain">'+esc(kind||it.rarity)+(it.horadric||it.setAspect?' (Horadric)':'')+': no fixed affixes to look up. '+esc(it.rarity)+' items roll all their affixes, so every affix is read from the photo and graded as read.</p>';
    if(!it.rarity||/^unknown$/i.test(it.rarity))return '<p class="catalogbadge none">Rarity not read. Set it below: only Unique, Mythic and Set items have fixed affixes to look up.</p>';
    return '<p class="catalogbadge none">Not matched to a game '+esc(it.rarity)+' item yet. Pick the name from the list to mark its fixed affixes and fill their ranges. Until then the affixes are graded as read, and the grade is marked provisional.</p>';
  }
  const random=Math.max(0,m.affixCount-m.fixed.length);
  return '<p class="catalogbadge">✓ Game item: <strong>'+esc(m.name)+'</strong> · '+esc(it.rarity)+' '+esc(it.itemType||'')+' · '+(m.fixed.length?m.fixed.length+' fixed affix'+(m.fixed.length>1?'es':'')+' + ':'')+random+' random'+(m.lootSource?' · '+(m.lootSource==='world'?'world drop':esc(m.lootSource)+' loot table'):'')+(m.score!=null&&m.score<1?' <small>(name matched '+Math.round(m.score*100)+'%)</small>':'')+'</p>';
}
function scanTarget(slot){const c=char(),b=build(c);return {c,b,target:b?.slots?.[targetSlot(b,slot)]||null}}
function affixRowHtml(a,i,{editableFixed=false,removableFixed=false}={}){
  const kinds=scanKinds.some(kind=>kind.value===(a.kind||'base'))?scanKinds:[{value:a.kind,label:(a.kind||'Unknown')+' (existing)'},...scanKinds];
  return '<tr data-affix-row="'+i+'"'+(a.fixed?' data-fixed="1" class="fixedaffix"':'')+'><td><input data-f="name" value="'+esc(a.name||'')+'" aria-label="Affix name"'+(a.fixed&&!editableFixed?' readonly title="Fixed affix of this item"':'')+'>'+(a.fixed?'<small class="fixedtag">fixed</small>':a.snappedFrom?'<small class="muted">read as “'+esc(a.snappedFrom)+'”</small>':'')+(a.check?'<small class="checkflag">⚠ check: '+esc(a.check)+'</small>':'')+'</td><td data-label="Value"><input data-f="value" data-numeric inputmode="decimal" value="'+esc(a.value??'')+'" aria-label="Value" placeholder="value"></td><td data-label="Unit"><select data-f="unit" aria-label="Unit">'+scanUnits.map(u=>'<option value="'+u.value+'"'+(u.value===(a.unit||'flat')?' selected':'')+'>'+u.label+'</option>').join('')+'</select></td><td class="range" data-label="Roll range"><input data-f="min" data-numeric inputmode="decimal" value="'+esc(a.min??'')+'" aria-label="Range minimum" placeholder="min"><span>–</span><input data-f="max" data-numeric inputmode="decimal" value="'+esc(a.max??'')+'" aria-label="Range maximum" placeholder="max"></td><td data-label="Affix type"><select data-f="kind" aria-label="Affix type">'+kinds.map(k=>'<option value="'+esc(k.value)+'"'+(k.value===(a.kind||'base')?' selected':'')+'>'+esc(k.label)+'</option>').join('')+'</select>'+(a.kindGuess?'<small class="muted">guess</small>':'')+'</td><td class="center" data-label="Greater Affix"><label class="affixga"><input type="checkbox" data-f="ga"'+(a.greaterAffix?' checked':'')+' aria-label="Greater Affix"></label></td><td data-label="Actions">'+(!a.fixed||removableFixed?'<button type="button" class="quiet small" data-remove-affix="'+i+'" aria-label="Remove affix">✕</button>':'')+'</td></tr>';
}
function affixCountHtml(it){
  const rolled=(it.affixes||[]).filter(a=>!notRolled(a)).length,fixed=(it.affixes||[]).filter(a=>a.fixed&&a.kind!=='implicit').length;
  const m=it.catalogMatch,max=Math.max(6,rolled);
  if(m&&/unique|mythic|set/i.test(it.rarity||''))return '<p class="muted small">'+esc(it.name)+' has '+m.affixCount+' affixes'+(fixed?' ('+fixed+' fixed)':'')+'. Tempers go in extra rows marked Tempered.</p>';
  return '<label class="field inline"><span class="fieldlabel">Number of affixes</span><select id="affixCount">'+Array.from({length:max-Math.max(fixed,0)+1},(_,i)=>i+fixed).map(n=>'<option'+(n===rolled?' selected':'')+'>'+n+'</option>').join('')+'</select></label>';
}
/** Affix names the verify form offers for a row: the item type's pool, or every class affix for tempers. */
// A bulk scan can hold items for any class (the stash is shared), so its affix lists and game-data matching
// aren't limited to the selected character's class
let bulkReadingNow=false;
// The class a scan is read against: the character's, widened to every class when the item belongs to another one
function scanClassIndexFor(item){return scan?.bulkId||bulkReadingNow?null:scanClassFor(itemCatalog,item,classIndexOf(char(),build()))}
function scanClassIndex(){return scanClassIndexFor(scan?.item)}
function scanAffixPool(it){return itemCatalog?affixChoices(itemCatalog,scanTypeKey(it),scanClassIndex()):[]}
function rowChoices(row){
  if(!itemCatalog)return {choices:[],strict:false};
  const kind=row?.querySelector('[data-f="kind"]')?.value||'base',ci=scanClassIndex();
  if(kind==='temper'||kind==='implicit')return {choices:allAffixChoices(itemCatalog,ci),strict:false};
  const pool=scanAffixPool(scan.item);
  // Uniques, mythics and runeword items carry their own lines (Insight's Essence Regeneration) that are in
  // neither the type's random pool nor the catalog's fixed list, so any known affix is accepted on them.
  if(/unique|mythic/i.test(scan.item.rarity||'')||scan.item.catalogKey&&/runeword/i.test(scan.item.catalogKey))
    return {choices:[...new Set([...pool,...allAffixChoices(itemCatalog,ci),...(scan.item.affixes||[]).filter(a=>a.fixed).map(a=>a.name)])].sort((a,b)=>a.localeCompare(b)),strict:false};
  return pool.length?{choices:pool,strict:true}:{choices:allAffixChoices(itemCatalog,ci),strict:false};
}
function affixPoolNote(it){
  if(!itemCatalog)return '';
  const n=scanAffixPool(it).length;
  return n?'<p class="muted small">Tap an affix name to search the '+n+' affixes a '+esc(it.itemType||'item of this type')+' can roll.</p>':'<p class="muted small">Choose the item type above to limit the affix list to what it can roll.</p>';
}
/**
 * Searchable dropdown on a text input. search(query) returns [{value, note?}]. With strict, a value not
 * in the list is marked invalid when the field is left. Works with touch (iPhone) and the keyboard.
 */
/** 0.63.0 A new affix name on a row with no range yet takes the game data's range (exact only at the catalog's item power). */
function autoAffixRange(row,item){
  if(!itemCatalog||!row)return;
  const get=k=>row.querySelector('[data-f="'+k+'"]'),name=get('name'),lo=get('min'),hi=get('max');
  if(!name||!lo||!hi||row.dataset.fixed)return;
  for(const inp of [lo,hi])if(inp.dataset.auto==='1'&&!inp.dataset.touched){inp.value='';delete inp.dataset.auto}
  if(lo.value.trim()||hi.value.trim())return;
  const r=affixRangeFor(itemCatalog,item,name.value.trim());
  if(!r){lo.placeholder='min';hi.placeholder='max';return}
  if(r.atPower){lo.value=r.min;hi.value=r.max;lo.dataset.auto=hi.dataset.auto='1'}
  else{lo.placeholder=String(r.min);hi.placeholder=String(r.max);lo.title=hi.title='This item is below item power '+r.rangePower+', so its range is lower than the game data’s '+r.min+'–'+r.max+'. Copy it from the tooltip.'}
}
function watchAffixRanges(container,itemOf){
  container.addEventListener('change',ev=>{if(ev.target.matches('[data-f="name"]'))autoAffixRange(ev.target.closest('[data-affix-row]'),itemOf())});
  container.addEventListener('input',ev=>{if(ev.target.matches('[data-f="min"],[data-f="max"]'))ev.target.dataset.touched='1'});
}
function attachPicker(input,{search,strict=false}){
  const host=input.closest('dialog')||document.body;
  const list=document.createElement('ul');list.className='pickerlist';list.setAttribute('role','listbox');list.hidden=true;host.appendChild(list);
  input.setAttribute('autocomplete','off');input.setAttribute('autocapitalize','off');input.setAttribute('spellcheck','false');input.setAttribute('role','combobox');input.setAttribute('aria-expanded','false');
  let items=[],active=-1;
  const isStrict=()=>typeof strict==='function'?strict():strict;
  const place=()=>{const r=input.getBoundingClientRect(),below=window.innerHeight-r.bottom,up=below<180&&r.top>below;list.style.left=Math.max(4,r.left)+'px';list.style.width=Math.max(r.width,220)+'px';list.style.maxHeight=Math.max(140,Math.min(320,(up?r.top:below)-12))+'px';list.style.top=up?'auto':r.bottom+2+'px';list.style.bottom=up?(window.innerHeight-r.top+2)+'px':'auto'};
  const render=()=>{
    items=search(input.value)||[];active=items.length?0:-1;
    list.innerHTML=items.length?items.map((o,i)=>'<li role="option" data-i="'+i+'"'+(i===active?' class="active"':'')+'>'+esc(o.value)+(o.note?'<small>'+esc(o.note)+'</small>':'')+'</li>').join(''):'<li class="none">'+(input.value?'No match':'Start typing')+'</li>';
    place();list.hidden=false;input.setAttribute('aria-expanded','true');
  };
  const close=()=>{list.hidden=true;input.setAttribute('aria-expanded','false')};
  const pick=i=>{const o=items[i];if(!o)return;input.value=o.value;input.classList.remove('invalid');close();input.dispatchEvent(new Event('change',{bubbles:true}))};
  const highlight=i=>{active=i;list.querySelectorAll('li[data-i]').forEach(li=>li.classList.toggle('active',Number(li.dataset.i)===i));list.querySelector('li.active')?.scrollIntoView({block:'nearest'})};
  input.addEventListener('focus',()=>{input.select?.();render()});
  input.addEventListener('input',()=>{input.classList.remove('invalid');render()});
  input.addEventListener('keydown',e=>{
    if(list.hidden&&e.key==='ArrowDown'){render();e.preventDefault();return}
    if(e.key==='ArrowDown'&&items.length){highlight((active+1)%items.length);e.preventDefault()}
    else if(e.key==='ArrowUp'&&items.length){highlight((active-1+items.length)%items.length);e.preventDefault()}
    else if(e.key==='Enter'&&!list.hidden&&active>=0){pick(active);e.preventDefault()}
    else if(e.key==='Escape'&&!list.hidden){close();e.preventDefault();e.stopPropagation()}
  });
  // pointerdown (not click) so the choice lands before the input loses focus
  list.addEventListener('pointerdown',e=>{const li=e.target.closest('li[data-i]');if(li){e.preventDefault();pick(Number(li.dataset.i))}});
  input.addEventListener('blur',()=>{
    close();
    const v=input.value.trim();if(!v||!isStrict())return;
    const all=search('').map(o=>o.value),canon=canonicalChoice(v,all);
    if(canon){if(canon!==input.value){input.value=canon;input.dispatchEvent(new Event('change',{bubbles:true}))}input.classList.remove('invalid')}
    else input.classList.add('invalid');
  });
  const reflow=()=>{if(!list.hidden)place()};
  window.addEventListener('resize',reflow);host.addEventListener('scroll',reflow,true);
  // Remove the list with its input (the verify form re-renders often)
  new MutationObserver((_,obs)=>{if(!input.isConnected){list.remove();window.removeEventListener('resize',reflow);host.removeEventListener('scroll',reflow,true);obs.disconnect()}}).observe(host,{childList:true,subtree:true});
}
/** Verify form: Aspect 1 of a Horadric item, the Talisman set aspect (kept apart from the affixes). */
function setAspectFormHtml(it){
  if(!it.setAspect&&!it.horadric)return '';
  const sa=it.setAspect||{},st=sa.set?setAspectInfo(it,scan?.bulkId?null:char()):null;
  const tones=[{value:'',label:'Not read'},{value:'grey',label:'Grey (equipped before)'},{value:'green',label:'Green (never equipped)'},{value:'gold',label:'Gold (active)'}];
  return '<h3>Aspect 1 · Talisman set aspect</h3><p class="muted small">Horadric items always have two aspects, each behind a gold star. This one isn’t an affix: it only works while enough of the set’s Charms are equipped, and its text turns gold. The colour you pick here settles it.</p>'
    +'<label class="field"><span class="fieldlabel">Set aspect</span><input name="setAspectName" value="'+esc(sa.name||'')+'" placeholder="Set name: bonus" aria-label="Talisman set aspect"></label>'
    +'<div class="fieldrow">'+decimalField('Value','setAspectValue',sa.value??'')+decimalField('Range min','setAspectMin',sa.min??'')+decimalField('Range max','setAspectMax',sa.max??'')+select('Text colour','setAspectTone',tones,sa.tone||'')+'</div>'
    +(st?'<p class="setaspectnote small '+(st.active?'sa-active':'sa-inactive')+'">'+esc(st.text)+'</p>':'');
}
function readVerifyForm({preserveEmpty=false}={}){
  const f=$('verifyForm');if(!f)return;
  const val=n=>f.elements[n]?.value?.trim()??'',numOrNull=v=>{const raw=String(v??'').trim();if(raw==='')return null;const n=Number(raw.replace(/,/g,''));return Number.isFinite(n)?n:raw};
  const it=scan.item;
  it.name=val('name');it.slot=val('slot');it.rarity=val('rarity');it.itemType=val('itemType')||null;it.itemPower=numOrNull(val('itemPower'));
  it.affixes=[...f.querySelectorAll('[data-affix-row]')].map(row=>{const g=k=>row.querySelector('[data-f="'+k+'"]');return {name:g('name').value.trim(),value:numOrNull(g('value').value.trim()),unit:g('unit').value,min:numOrNull(g('min').value.trim()),max:numOrNull(g('max').value.trim()),kind:g('kind').value,greaterAffix:g('ga').checked,...(row.dataset.fixed?{fixed:true}:{})}}).filter(a=>preserveEmpty||a.name||a.fixed);
  if(it.catalogMatch&&it.name!==it.catalogMatch.name){delete it.catalogMatch;delete it.catalogKey;it.affixes=it.affixes.filter(a=>!a.fixed||a.value!=null);for(const a of it.affixes)delete a.fixed}
  const description=val('powerDescription'),choice=val('powerChoice');
  it.power=description||choice?{name:choice==='other'||!choice?(/unique|mythic/i.test(it.rarity)?it.name:null):choice,description,value:numOrNull(val('powerValue')),min:numOrNull(val('powerMin')),max:numOrNull(val('powerMax')),unit:it.power?.unit||null}:null;
  if(f.elements.setAspectName){
    const nm=val('setAspectName');
    if(nm){
      const i=nm.indexOf(':'),set=i>0?nm.slice(0,i).trim():nm,stat=i>0?nm.slice(i+1).trim():'';
      const prev=it.setAspect||{};
      const next={...prev,set,stat,name:set+(stat?': '+stat:''),value:numOrNull(val('setAspectValue')),min:numOrNull(val('setAspectMin')),max:numOrNull(val('setAspectMax')),tone:val('setAspectTone')||null};
      if(prev.name!==next.name){delete next.key;next.description=next.name}
      it.setAspect=itemCatalog?matchSetAspect(next,itemCatalog,it,{classIndex:scanClassIndex()}):next;it.horadric=true;
    }else delete it.setAspect;
  }
  it.sockets=val('sockets').split(',').map(s=>s.trim()).filter(Boolean).map(name=>({name,empty:/^empty/i.test(name)}));
}
/**
 * A typed Legendary name on an item that wasn't read (rarity Unknown, nothing filled in): set the rarity, the slot its
 * base item points to and the aspect's text. What the reader or the user already set is left alone. True when changed.
 */
function applyLegendaryHint(it){
  if(!itemCatalog||it.catalogMatch||!it.name)return false;
  const unread=!it.rarity||/^unknown$/i.test(it.rarity);
  if(!unread&&!/^legendary$/i.test(it.rarity))return false;
  const hint=legendaryNameHint(itemCatalog,it.name,{classIndex:scanClassIndex()});if(!hint?.aspect)return false;
  let changed=false;
  if(unread){it.rarity='Legendary';changed=true}
  if(unread&&hint.slot&&hint.slot!==it.slot&&!(it.affixes||[]).some(a=>a.name)){it.slot=hint.slot;it.itemType=typesForSlot(itemCatalog,hint.slot).length===1?typesForSlot(itemCatalog,hint.slot)[0].typeName:(it.itemType||'');changed=true}
  if(!it.power?.description){it.power={name:hint.aspect.name,description:String(hint.aspect.text||''),value:null,min:null,max:null};changed=true}
  return changed;
}
function scanVerify(){
  trail('verify form');
  const it=scan.item;it.slot=it.slot&&slotNames[it.slot]?it.slot:'helm';
  const {target}=scanTarget(it.slot);
  const sim=target?aspectMatch(it,target):null,legendaryTarget=target&&target.aspect&&!/unique|mythic/i.test(target.rarity||'');
  const powerOptions=[{value:'',label:'Not specified'},...(legendaryTarget?[{value:target.aspect,label:'The guide’s '+target.aspect+(sim?.similarity?' · '+Math.round(sim.similarity*100)+'% text match':'')}]:[]),{value:'other',label:/unique|mythic/i.test(it.rarity||'')?'Unique power of '+(it.name||'this item'):'Another aspect / power'}];
  const powerChoice=it.power?.name&&legendaryTarget&&it.power.name===target.aspect?target.aspect:sim?.matched&&legendaryTarget?target.aspect:it.power?'other':'';
  const image=scan.cropData||scan.imageData;
  const skipped=scan.ocr?.tooltip?.skipped||[];
  const bulkEntry=scan.bulkId?bulk?.entries.find(x=>x.id===scan.bulkId):null,unread=bulkEntry?.status==='failed';
  const rereadHtml=unread?'<div class="rereadbox"><p class="small">'+esc(bulkEntry.error?'Not read: '+bulkEntry.error.replace(/\.$/,'')+'.':'This photo wasn’t read.')+'</p><button type="button" class="secondary small" id="scanReread"'+(bulk.reading?' disabled':'')+'>Read this photo again</button></div>':'';
  scanStep(2,'Verify the item','<div class="scanlayout"><div class="scanimage">'+rereadHtml+(image?'<img id="scanImg" src="'+esc(image)+'" alt="Scanned item">'+(scan.cropData?'<button type="button" class="quiet small" id="toggleCrop">Show full image</button>':''):'<div class="empty">'+(scan.manual?'Manual entry':'No image (pasted text)')+'</div>')+(skipped.length?'<details class="ignored"><summary>Ignored text ('+skipped.length+')</summary><ul>'+skipped.map(s=>'<li><span>'+esc(s.text)+'</span><small>'+esc(s.reason)+'</small></li>').join('')+'</ul></details>':'')+'</div>'
    +'<form id="verifyForm" class="scanfields itemform" autocomplete="off"><section class="itemform-section"><h3>Item identity</h3><p class="muted small">'+(scan.manual?'Pick the item from the list, then enter the numbers from the game.':'Check each value against the image. Mark tempered and Greater Affixes; the tooltip text alone can’t show them.')+'</p>'+engineNote()+catalogBadge(it)+'<div class="fieldrow">'+field('Item name','name',it.name)+select('Slot','slot',Object.keys(slotNames).map(s=>({value:s,label:slotNames[s]})),it.slot)+'</div><div class="fieldrow">'+select('Rarity','rarity',['Unknown','Legendary','Unique','Mythic','Set','Rare','Magic'],it.rarity||'Unknown')+(itemCatalog&&typesForSlot(itemCatalog,it.slot).length?select('Item type','itemType',[{value:'',label:'Choose…'},...[...new Set([...typesForSlot(itemCatalog,it.slot).map(t=>t.typeName),...(it.itemType?[it.itemType]:[])])].map(t=>({value:t,label:t}))],it.itemType||''):field('Item type','itemType',it.itemType||''))+decimalField('Item power','itemPower',it.itemPower??'')+'</div></section>'
    +'<section class="itemform-section"><h3>Affixes</h3>'+affixCountHtml(it)+affixPoolNote(it)+'<div class="tablewrap"><table class="affixedit"><thead><tr><th scope="col">Affix</th><th scope="col">Value</th><th scope="col">Unit</th><th scope="col">Range</th><th scope="col">Type</th><th scope="col" title="Greater Affix">Greater Affix</th><th scope="col"></th></tr></thead><tbody>'+(it.affixes||[]).map(affixRowHtml).join('')+'</tbody></table></div><button type="button" class="secondary" id="addAffix">+ Add affix</button></section>'
    +(it.setAspect||it.horadric?'<section class="itemform-section">'+setAspectFormHtml(it)+'</section>':'')
    +'<section class="itemform-section"><h3>'+(it.horadric||it.setAspect?'Aspect 2 · Legendary aspect':'Aspect / unique power')+'</h3>'+select('This power is','powerChoice',powerOptions,powerChoice)+'<label class="field"><span class="fieldlabel">Power text</span><textarea name="powerDescription" rows="3">'+esc(it.power?.description||'')+'</textarea></label><div class="fieldrow">'+decimalField('Value','powerValue',it.power?.value??'')+decimalField('Range min','powerMin',it.power?.min??'')+decimalField('Range max','powerMax',it.power?.max??'')+'</div>'
    +((it.extraPowers||[]).length?'<div class="sectionbox small"><strong>Second aspect read</strong>'+it.extraPowers.map(p=>'<p>'+esc(p.description)+'</p>').join('')+'</div>':'')
    +(!it.setAspect&&/^legendary$/i.test(it.rarity||'')?'<button type="button" class="secondary" id="addSetAspect">+ Horadric item: add its Talisman set aspect</button>':'')+'</section>'
    +'<section class="itemform-section"><h3>Other details</h3>'+field('Sockets (comma separated)','sockets',(it.sockets||[]).map(s=>s.name).join(', '))+'</section>'
    +'<div class="toolbar sticky"><button type="button" class="quiet" id="scanBack">Back</button><button type="submit" class="primary">'+(scan.bulkId?'Confirm':'Confirm &amp; grade')+'</button></div></form></div>');
  const f=$('verifyForm');
  f.addEventListener('input',event=>{if(event.target.matches('[data-numeric], [name="name"], [data-f="name"]')){event.target.classList.remove('invalid');event.target.removeAttribute('aria-invalid')}});
  $('scanBack').onclick=scan.bulkId?bulkCheck:scanDialog;
  if($('scanReread'))$('scanReread').onclick=()=>{bulkCheck();bulkReread([bulkEntry.id])};
  if($('toggleCrop'))$('toggleCrop').onclick=()=>{const full=$('scanImg').src===scan.imageData;$('scanImg').src=full?scan.cropData:scan.imageData;$('toggleCrop').textContent=full?'Show full image':'Show item only'};
  if($('addSetAspect'))$('addSetAspect').onclick=()=>{readVerifyForm({preserveEmpty:true});scan.item.horadric=true;scan.item.setAspect={set:'',stat:'',name:'',value:null,min:null,max:null,tone:null};scanVerify();setTimeout(()=>f.elements.setAspectName?.focus(),0)};
  if(f.elements.setAspectName&&itemCatalog)attachPicker(f.elements.setAspectName,{search:q=>filterChoices(setAspectChoices(itemCatalog,scanTypeKey(scan.item),scanClassIndex()),q).map(value=>({value})),strict:false});
  $('addAffix').onclick=()=>{readVerifyForm({preserveEmpty:true});scan.item.affixes.push({name:'',value:null,unit:'flat',kind:'base'});scanVerify();setTimeout(()=>{const rows=document.querySelectorAll('[data-affix-row] [data-f="name"]');rows[rows.length-1]?.focus()},0)};
  f.querySelectorAll('[data-remove-affix]').forEach(b=>b.onclick=()=>{readVerifyForm({preserveEmpty:true});scan.item.affixes.splice(Number(b.dataset.removeAffix),1);scanVerify()});
  f.elements.slot.onchange=()=>{readVerifyForm({preserveEmpty:true});scanVerify()};
  // A new rarity changes what can be looked up: try the item list again for a unique, else just redraw the note
  f.elements.rarity.onchange=()=>{readVerifyForm({preserveEmpty:true});if(!scan.item.catalogMatch&&catalogRarity(scan.item.rarity))scan.item=withCatalog(scan.item);scanVerify()};
  if(f.elements.itemType?.tagName==='SELECT')f.elements.itemType.onchange=()=>{readVerifyForm({preserveEmpty:true});scanVerify()};
  const nameInput=f.elements.name,ci=scanClassIndex();
  // Uniques, Mythics and Set items come from the list; a Legendary or rare name is used as typed, and its aspect
  // and base item are recognised (legendaryNameHint) so typing one no longer ends in "No match"
  if(itemCatalog)attachPicker(nameInput,{search:q=>{
    const listed=searchItems(itemCatalog,q,{classIndex:ci,slot:scan.item.slot,limit:25}).map(i=>({value:i.name,note:i.rarity+' '+i.typeName+(i.offClass?' · '+i.offClass+' only':'')}));
    const typed=String(q||'').trim();if(typed.length<3||listed.some(o=>o.value.toLowerCase()===typed.toLowerCase()))return listed;
    const hint=legendaryNameHint(itemCatalog,typed,{classIndex:ci});
    const note=hint?.aspect?'Legendary · '+hint.aspect.name+(hint.slot?' · '+(slotNames[hint.slot]||hint.slot):''):'Use this name (Legendaries and rares aren’t in the list)';
    return hint?.aspect?[{value:typed,note},...listed]:[...listed,{value:typed,note}];
  },strict:false});
  watchAffixRanges(f,()=>{readVerifyForm({preserveEmpty:true});return scan.item});
  // Affix names: a searchable list of the affixes this item type can roll (tempers: any affix for the class)
  f.querySelectorAll('[data-affix-row]:not([data-fixed]) [data-f="name"]').forEach(input=>{
    const row=input.closest('[data-affix-row]');
    attachPicker(input,{search:q=>filterChoices(rowChoices(row).choices,q).map(value=>({value})),strict:()=>rowChoices(row).strict});
  });
  nameInput.addEventListener('change',()=>{
    if(!itemCatalog)return;
    const entry=matchItemName(itemCatalog,nameInput.value,{classIndex:ci,slot:scan.item.slot,itemType:scan.item.itemType,rarity:f.elements.rarity?.value,threshold:0.9});
    readVerifyForm({preserveEmpty:true});
    if(entry&&entry.key!==scan.item.catalogMatch?.key){scan.item=applyCatalogItem(scan.item,entry,itemCatalog,{classIndex:ci});scanVerify();setTimeout(()=>document.querySelector('[data-affix-row] [data-f="value"]')?.focus(),0)}
    else if(!entry&&applyLegendaryHint(scan.item))scanVerify();
    else if(!entry&&scan.item.catalogMatch===undefined)scanVerify();
  });
  if($('affixCount'))$('affixCount').onchange=()=>{
    readVerifyForm({preserveEmpty:true});
    const want=Number($('affixCount').value),rows=scan.item.affixes,isRolled=a=>!notRolled(a);
    let have=rows.filter(isRolled).length;
    while(have<want){const at=rows.reduce((last,a,i)=>isRolled(a)?i:last,-1)+1;rows.splice(at,0,{name:'',value:null,unit:'flat',kind:'base'});have++}
    for(let i=rows.length-1;i>=0&&have>want;i--)if(isRolled(rows[i])&&!rows[i].fixed&&!rows[i].name){rows.splice(i,1);have--}
    for(let i=rows.length-1;i>=0&&have>want;i--)if(isRolled(rows[i])&&!rows[i].fixed){rows.splice(i,1);have--}
    scanVerify();
  };
  f.onsubmit=e=>{
    e.preventDefault();
    // Every affix must be one this item can roll: snap near misses, stop on anything else
    let bad=null;
    f.querySelectorAll('[data-affix-row]:not([data-fixed]) [data-f="name"]').forEach(input=>{
      const {choices,strict}=rowChoices(input.closest('[data-affix-row]'));
      if(!input.value.trim()||!choices.length)return;
      const canon=canonicalChoice(input.value,choices);
      if(canon){input.value=canon;input.classList.remove('invalid')}
      else if(strict){input.classList.add('invalid');bad??=input}
    });
    if(bad){markInvalid(bad,'“'+bad.value+'” isn’t an affix this '+(scan.item.itemType||'item')+' can roll. Pick one from the list.');return}
    const nameInput=f.elements.name;
    if(!nameInput.value.trim()){markInvalid(nameInput,'Enter the item name.');return}
    if(!validateNumericFields(f))return;
    readVerifyForm();
    if(itemCatalog)fillBlankRanges(scan.item,itemCatalog);
    if(scan.bulkId)bulkConfirmed();else scanGrade();
  };
}
const scoreBand=s=>s==null?'unknown':s>=80?'a3':s>=60?'a2':s>=40?'a1':'a0';
// ----- 0.43.0 Item scores read "now / potential": what the item scores for the active build today over the most
// crafting can take it to for that build (src/item-grade.mjs scoreOutOf). The 0-100 general value is the
// any-build baseline next to it.
// 0.66.0 Charms and Seals can't be enchanted, tempered or upgraded in place, so they have no "potential": their
// score reads "general / build" (general value out of 100, then what they're worth in this build), e.g. "62 / 48".
const isTal=i=>Boolean(i)&&typeof i==='object'&&talIsTalismanSlot(i.slot);
function talScoreText(item,build){const g=generalOf(item);return (g??'—')+' / '+(build==null?'—':Math.round(build))}
function talScoreTitle(item,build){const g=generalOf(item);return 'General value '+(g??'not known')+' / 100 (any build) · Value in this build '+(build==null?'not graded':Math.round(build))+'. Charms and Seals can’t be upgraded in place, so there is no potential.'}
function scoreLabel(item,score,potential){return isTal(item)&&score!=null?talScoreText(item,score):outOfLabel(score,potential)}
function outOfHtml(score,potential,{general=null,item=null}={}){
  if(isTal(item)&&score!=null){const t=esc(talScoreTitle(item,score));return '<strong class="outof '+scoreBand(score)+'" title="'+t+'" aria-label="'+t+'">'+talScoreText(item,score)+'<small class="cap">general / build</small></strong>'}
  const o=scoreOutOf(score,potential),t=esc(outOfTitle(score,potential,general));
  return '<strong class="outof '+scoreBand(o.now)+'" title="'+t+'" aria-label="'+t+'">'+(o.now??'—')+(o.now!=null?'<small class="cap">/ '+(o.known?o.cap:'?')+'</small>':'')+'</strong>';
}
/** Bar on the 0-100 scale: solid to the score now, lighter up to the potential. */
function fitBarHtml(score,potential){
  const o=scoreOutOf(score,potential);if(o.now==null)return '';
  return '<div class="fitbar" role="img" aria-label="'+esc(outOfTitle(score,potential))+'"><span style="width:'+o.now+'%"></span>'+(o.known&&o.room>0?'<i class="fitpot" style="left:'+o.now+'%;width:'+o.room+'%"></i>':'')+'</div>';
}
/** The item's 0-100 general value (any build). */
function generalOf(item){return item&&typeof item==='object'?generalValue(item).score??null:null}
/** Saved triage scores on a stash row: "32 / 74" for the build it was scanned for, else "General 58 / 100". */
function triageScoreText(t,item=null){return t?.basis==='this build'?scoreLabel(item,t.current,t.potential):'General '+(t?.current??t?.general??'—')+' / 100'}
function scoreCard(label,name,grade,potential){
  return '<div class="scorecard"><small>'+esc(label)+'</small><strong class="'+scoreBand(grade?.score)+'">'+(grade?.score??'—')+'<span>/'+(scoreOutOf(grade?.score,potential).cap??'?')+'</span></strong><div>'+esc(name||'Nothing recorded')+'</div></div>';
}
// Is the scanned item an upgrade on what the selected character wears, for its active build (potential vs potential)
function upgradeHtml(v,{compact=false,who=''}={}){
  if(!v)return '';
  const why=(v.reasons||[]).slice(0,compact?3:8);
  return '<div class="upgradebox up-'+esc(v.verdict)+(compact?' compact':'')+'"><div class="upgradehead"><span class="upgradetag">'+esc(UPGRADE_LABEL[v.afterCrafting?'afterCrafting':v.verdict]||v.verdict)+'</span>'+(who?'<small>vs '+esc(who)+'’s gear</small>':'')+'</div><p>'+esc(v.headline)+'</p>'
    +(why.length?'<ul class="upgradewhy">'+why.map(r=>'<li class="'+(r.good?'good':'bad')+'">'+esc(r.text)+'</li>').join('')+'</ul>':'')+'</div>';
}
// Shown at the top of the scan result when the scan looks like an item already saved
function itemWhere(item){
  if(item.location==='equipped'){const who=state.characters.find(c=>Object.values(c.equipment||{}).includes(item.id));return 'equipped'+(who?' on '+who.name:'')}
  if(item.location==='stash')return 'in the '+poolLabel(item)+' stash';
  return item.location?'in '+item.location:'saved';
}
const CHANGE_ICONS={enchant:'Occultist',imprint:'Occultist',temper:'Blacksmith',masterwork:'Blacksmith',socket:'Jeweler',value:'',affix:'',power:'',name:''};
function upgradeMatchHtml(matches,{rescan,strong}){
  const one=m=>{
    const ch=m.changes.length?'<ul class="changelist">'+m.changes.map(c=>'<li class="ck-'+c.kind+'">'+(CHANGE_ICONS[c.kind]?'<b>'+CHANGE_ICONS[c.kind]+'</b> ':'')+esc(c.text)+'</li>').join('')+'</ul>':'<p class="muted small">No changes found: it reads the same as the saved item.</p>';
    const weak=rescan&&m.confidence<MATCH_STRONG?'<p class="matchwarn">This doesn’t look much like the saved '+esc(tname(m.item))+' ('+esc(m.reasons.filter(r=>/differ|lower|different/i.test(r)).join('; ')||'few affixes match')+'). Check it’s the right item before updating.</p>':'';
    return '<div class="matchitem"><div class="matchhead"><div><strong>'+esc(tname(m.item))+'</strong>'+tid(m.item)+'<small>'+esc(slotNames[m.item.slot]||m.item.slot)+' · '+esc(itemWhere(m.item))+' · '+m.confidence+'% match</small></div><button type="button" class="'+(strong&&m===matches[0]?'primary':'secondary')+'" data-scan-upgrade="'+esc(m.item.id)+'">Update this item</button></div>'+weak+ch+'</div>';
  };
  const title=rescan?'Update '+esc(rescan.name):strong?'You already have this item':'Is this an item you already have?';
  const lead=rescan?'What changed since it was saved:':strong?'It matches a saved item, with these changes from enchanting, tempering, masterworking or sockets. Updating keeps it where it is, and the old version stays in its history.':'It’s close to '+(matches.length>1?'these saved items':'this saved item')+'. If it’s the same item after upgrades, update it instead of saving a copy.';
  return '<section class="matchbox'+(strong?' strong':'')+'"><h3>'+title+'</h3><p class="muted small">'+lead+'</p>'+matches.map(one).join('')+'</section>';
}
function scanGrade(){
  trail('single scan: compare screen');
  const it=scan.item,c=char();
  // Rings and charms: compare with the slot where this item helps most, or the one picked
  let slot=it.slot;
  const opts=c&&slotGroup(slot)?slotOptions(it,c):null;
  if(opts&&!scan.ringLocked){slot=opts.bestSlot;it.slot=slot}
  const ringPicker=opts?slotPickerHtml(opts,slot,s=>'data-ring-pick="'+s+'"'):'';
  const {b,target}=scanTarget(slot),current=itemFor(c,slot);
  const ctx={codex:codexOf(c),craftingRules:state.craftingRules||[],season:seasonFor(SEASON_RULES,c)};
  const g=gradeItem(it,target),gc=current?gradeItem(current,target):null;
  const plan=improvementPlan(it,target,g,ctx),planCurrent=current&&gc?improvementPlan(current,target,gc,ctx):null;
  const rec=recommendation(g,gc);
  const upg=c&&it.classIds?.length&&c.classId&&!it.classIds.includes(c.classId)?{verdict:'unusable',headline:(c.name||'This character')+'’s class can’t use this item.',reasons:[]}:c&&slot==='offhand'&&b?.offhandLock?offhandLockedVerdict(c,b):c?upgradeVerdict(it,current,target,ctx,{slotLabel:slotNames[slot]||slot}):null;
  const scope=view==='inventory'?selectedStash():c;
  it.season=scope?.realm==='eternal'?null:scope?.season||null;it.realm=scope?.realm||null;it.classIds=it.classIds||[];
  // Is this an item already saved, upgraded in game? (src/item-match.mjs)
  const rescan=rescanId?state.items.find(i=>i.id===rescanId):null;
  const matches=rescan?[{item:rescan,...upgradeConfidence(rescan,it),changes:describeItemChanges(rescan,it)}]:findUpgradeMatches(it,state.items,{scope});
  const strongMatch=Boolean(rescan)||matches[0]?.confidence>=MATCH_STRONG;
  const matchHtml=matches.length?upgradeMatchHtml(matches,{rescan,strong:strongMatch}):'';
  const compRows=(g?.components||[]).map(k=>{const o=gc?.components?.find(x=>x.key===k.key);return '<tr><td>'+esc(k.label)+'</td><td>'+(k.max?k.points+' / '+k.max:'+'+k.points)+'<small>'+esc(k.detail)+'</small></td><td>'+(o?(o.max?o.points+' / '+o.max:'+'+o.points)+'<small>'+esc(o.detail)+'</small>':'—')+'</td></tr>'}).join('');
  const affixRows=(target?.affixes||[]).map(t=>{
    const n=g?.affixRows?.find(r=>r.target===t),o=gc?.affixRows?.find(r=>r.target===t);
    const cell=r=>r?.item?esc(r.item.name)+' '+esc(r.item.value??'?')+esc(r.item.unit&&r.item.unit!=='flat'?r.item.unit:'')+(r.quality?'<small>'+esc(r.quality.basis)+'</small>':''):r?.substitute?'<small>alternative '+esc(r.substitute.name)+'</small>':'<span class="a0">missing</span>';
    return '<tr><td class="a'+t.weight+'">'+esc(t.name)+'<small>'+esc(t.tier||'')+(t.priorityRank?' · #'+t.priorityRank:'')+'</small></td><td>'+esc(t.idealValue??'—')+'</td><td>'+cell(n)+'</td><td>'+(current?cell(o):'—')+'</td></tr>';
  }).join('');
  const extras=(g?.extras||[]).map(a=>'<li>'+esc(a.name)+' '+esc(a.value??'')+'</li>').join('');
  const planHtml=plan.steps.length||plan.notReachable?.length?upgradePlanHtml(plan,g?.score,{intro:false}):'';
  const gaps=evidenceGaps(it,target,{scanned:true}),verdictOf=upg||{verdict:'unknown',headline:rec.text,reasons:[]};
  const good=(upg?upg.verdict==='upgrade':rec.verdict==='replace')&&!strongMatch;
  const actions=(c?'<button type="button" class="'+(good&&!gaps?'primary':'secondary')+'" data-scan-save="equip">Equip '+esc(it.name||'item')+(ringPicker?' as '+esc(slotNames[slot]):'')+'</button>':'')
    +'<button type="button" class="'+(!good&&!gaps&&!strongMatch?'primary':'secondary')+'" data-scan-save="stash">'+(strongMatch?'Keep as a new item':'Keep in stash')+'</button>'
    +'<button type="button" class="'+(gaps?'primary':'secondary')+'" data-scan-edit>Edit scanned values</button>'
    +'<button type="button" class="quiet" data-scan-save="ignore">Ignore</button><button type="button" class="danger" data-scan-save="salvaged">Mark salvaged</button>';
  const stashName=scope?poolLabel(scope)+' stash':'shared stash';
  const consequence=(c?'<p><strong>Equip:</strong> '+(current?'<label class="takeoff">'+esc(tfull(current))+' goes to <select data-scan-prevto aria-label="Where the replaced item goes"><option value="stash"'+(scanPrevTo==='stash'?' selected':'')+'>the stash</option><option value="salvaged"'+(scanPrevTo==='salvaged'?' selected':'')+'>salvage (mark salvaged)</option></select></label>':'nothing is equipped in '+esc(slotNames[slot]||slot)+', so nothing moves.')+'</p>':'')
    +'<p><strong>'+(strongMatch?'Keep as a new item':'Keep in stash')+':</strong> saves it to the '+esc(stashName)+(current?'; '+esc(c.name)+' keeps '+esc(tfull(current)):'')+'.'+(strongMatch?' To update the saved item instead, use <em>Update this item</em> above.':'')+'</p>';
  const steps='<ol class="scansteps"><li class="done">✓ Read item</li><li class="on" aria-current="step">Compare</li><li>Equip or stash</li></ol>';
  const side=((scan.cropData||scan.imageData)?'<section class="dcard scanphoto"><header class="dcardhead"><h3>Your photo</h3></header><div class="dcardbody"><img src="'+esc(scan.cropData||scan.imageData)+'" alt="Scanned item"></div></section>':'');
  const more=(it.setAspect?'<section class="dcard"><header class="dcardhead"><h3>Horadric aspects</h3></header><div class="dcardbody">'+setAspectHtml(it,c)+'</div></section>':'')+(planHtml?'<section class="dcard"><header class="dcardhead"><h3>Improve this item</h3><small>'+(plan.potential!=null&&plan.potential>(g?.score??0)?'up to '+plan.potential+' (now '+g.score+')':'')+'</small></header><div class="dcardbody">'+planHtml+'</div></section>':'')
    +(target?'<details class="dcard dmore"><summary>Full rolls and ranges</summary><div class="dcardbody"><p class="muted small">Graded for <strong>'+esc(b?.name||'no build')+(b?.variantName?' · '+esc(b.variantName):'')+'</strong> · '+esc(slotNames[slot]||slot)+' · guide item: <strong>'+esc(target.name||'any')+'</strong>'+(target.aspect?' with '+esc(target.aspect):'')+'</p><div class="tablewrap"><table class="gradetable"><thead><tr><th></th><th>This item</th><th>Equipped</th></tr></thead><tbody>'+compRows+'</tbody></table></div><div class="tablewrap"><table class="gradetable"><thead><tr><th>Guide affix</th><th>Guide value</th><th>This item<small>'+esc(it.name||'')+'</small></th><th>Equipped<small>'+esc(current?.name||'nothing equipped')+'</small></th></tr></thead><tbody>'+affixRows+'</tbody></table></div>'+(extras?'<p class="muted">Not used by the guide:</p><ul class="compactlist">'+extras+'</ul>':'')+'</div></details>':'')
    +(target?'<details class="dcard dmore"><summary>'+(equippedMatches(it,target)?'This is the guide’s item · next steps':'How to get the guide’s item')+'</summary><div class="dcardbody">'+acquisitionHtml(c,b,slot,equippedMatches(it,target)?it:current)+'</div></details>':'')
    +'<details class="dcard dmore"><summary>Other uses before salvage</summary><div class="dcardbody">'+usesHtml(it)+'</div></details>';
  scanStep(3,'Compare '+(slotNames[slot]||'item').toLowerCase(),steps+decisionHtml({cand:it,current,target,slot,b,upg:verdictOf,g,gc,origin:(rescan?'Re-scan of a saved item':strongMatch?'Possible duplicate of a saved item':'Scanned drop')+(it.rarity?' · '+it.rarity:''),candLabel:'Scanned',actions,consequence,gaps,picker:ringPicker,before:futureBannerHtml(futureStageNames(futureStageFits({items:[it],builds:state.builds.filter(x=>!x.archived),characters:state.characters,allItems:state.items,stashItems:sharedStashItems(state.items,scope),ctx}).get(it)),true)+aspectLedgerHtml(it)+charmAdviceHtml(it,c,b)+(strongMatch?'':sameNameHtml(it,{exclude:rescan?.id}))+matchHtml,side,after:more}));
  document.querySelectorAll('[data-scan-edit]').forEach(b=>b.onclick=scanVerify);
  document.querySelectorAll('[data-scan-prevto]').forEach(sel=>sel.onchange=()=>{scanPrevTo=sel.value;document.querySelectorAll('[data-scan-prevto]').forEach(o=>{o.value=sel.value})});
  document.querySelectorAll('[data-ring-pick]').forEach(btn=>btn.onclick=()=>{if(btn.dataset.ringPick===slot)return;const m=$('modal'),top=m.scrollTop;scan.ringLocked=true;it.slot=btn.dataset.ringPick;scanGrade();$('modal').scrollTop=top});
  const scanRecord=async()=>({...structuredClone(it),images:await itemPictures([scan.cropData,scan.imageData]),imageHash:scan.hash||null,ocrLines:scan.ocr?.tooltip?.lines||[],rawText:scan.ocr?.text||it.rawText||null,sourceStatus:'Scanned and reviewed by the user',grade:{score:g?.score??null,potential:plan.potential??null,equippedScore:gc?.score??null,build:b?.name||null,variant:b?.variantName||null,target:target?.name||null,at:new Date().toISOString()}});
  const afterScanSave=async(message,undo,goTo)=>{
    await save();
    if(scan.phoneId)fetch('api/phone/inbox/'+encodeURIComponent(scan.phoneId),{method:'DELETE'}).catch(()=>{});
    rescanId=null;
    if(nextInBatch()){render();toast(message+' Next photo…');return}
    closeModal();const went=returnToScanOrigin(goTo);
    toast(message+capacityNote(),undo||(goTo==='inventory'&&went!=='inventory'&&!/marked salvaged|ignored\.$/.test(message)?openStashAction:null));
  };
  document.querySelectorAll('[data-scan-upgrade]').forEach(btn=>btn.onclick=async()=>{
    const targetId=btn.dataset.scanUpgrade,before=state.items.find(i=>i.id===targetId);if(!before)return;
    let record=await scanRecord();
    // Values the player typed in on the crafting plan win until they confirm the scan's (0.46.0)
    const conflicts=manualConflicts(before,record);
    if(conflicts.length&&btn.dataset.resolved==null){
      const box=document.createElement('div');box.className='conflictbox';box.setAttribute('role','alertdialog');
      box.innerHTML='<h4>The scan reads some things differently from what you entered</h4><table class="changetable"><thead><tr><th>Affix</th><th>You entered</th><th>Scan reads</th></tr></thead><tbody>'+conflicts.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.manual)+'</td><td>'+esc(x.scanned)+'</td></tr>').join('')+'</tbody></table><p class="muted small">Your entries stay unless you choose the scan.</p><div class="toolbar"><button type="button" class="primary" data-resolve="keep">Keep my entries</button><button type="button" class="secondary" data-resolve="scan">Use the scan</button></div>';
      btn.closest('.matchitem').querySelector('.conflictbox')?.remove();btn.closest('.matchitem').appendChild(box);
      box.querySelectorAll('[data-resolve]').forEach(r=>r.onclick=()=>{btn.dataset.resolved=r.dataset.resolve;btn.click()});
      box.scrollIntoView({block:'nearest'});return;
    }
    if(btn.dataset.resolved==='keep')record=keepManualEntries(before,record);
    const changes=describeItemChanges(before,record);
    state=applyItemUpgrade(state,targetId,record,{images:record.images.length?record.images:null});
    const oldImages=before.images;
    await afterScanSave(before.name+' updated'+(changes.length?': '+changes.length+' change'+(changes.length===1?'':'s')+'.':', nothing changed.'),{label:'Undo',run:async()=>{state=revertItemUpgrade(state,targetId);const it=state.items.find(i=>i.id===targetId);if(it&&oldImages)it.images=oldImages;await save();render();toast(before.name+' is back to the saved version.')}},before.location==='equipped'?'dashboard':'inventory');
  });
  document.querySelectorAll('[data-scan-save]').forEach(btn=>btn.onclick=async()=>{
    const action=btn.dataset.scanSave;
    if(action==='equip'&&!c){toast('Create a character first');return}
    const record=await scanRecord();
    record.location=action==='equip'?'stash':action;record.ownerCharacterId=action==='equip'?c.id:null;
    state=addItem(state,record);const saved=state.items.at(-1);
    if(action==='equip'){try{const same=talSameNameWorn(c,saved,state.items);state=equipItem(state,c.id,saved.id,same?same.slot:saved.slot,{previous:scanPrevTo,stashTab:openTab(sharedStashItems(state.items,c))})}catch(error){state.items=state.items.filter(i=>i.id!==saved.id);toast(error.message);return}}
    else state.history.push({id:crypto.randomUUID(),at:new Date().toISOString(),type:'item_'+action,itemId:saved.id,characterId:c?.id||null,note:record.name+(g?.score!=null?' · scored '+g.score:'')});
    const learned=action==='salvaged'?learnAspect(record):null;
    if(learned)state.history.push({id:crypto.randomUUID(),at:new Date().toISOString(),type:'codex_learned',itemId:saved.id,characterId:c?.id||null,note:'Codex: '+learned.name+' · '+learned.status.text});
    await afterScanSave(action==='equip'?record.name+' equipped on '+c.name+(current?'. '+tfull(current)+(scanPrevTo==='salvaged'?' marked salvaged':' moved to the stash'):'')+'.':record.name+' '+(action==='stash'?'kept in stash':action==='salvaged'?'marked salvaged':'ignored')+'.'+(learned?' Codex updated: '+learned.name+'.':''),null,action==='equip'?'dashboard':'inventory');
  });
}

// ----- Bulk scan: capture many items (live camera, repeated photos or a multi-select), read them one after
// another in the background, confirm each against its photo, then rate the lot with src/stash-triage.mjs:
// keep as good gear (mythic frame), keep for this build (legendary frame), or salvage (muted).
let bulk=null;   // {entries:[{id,file,thumb,status,scan,decision}], tab, scope, reading, merge}
// Season-end merge review (bulk.merge): batches of up to BATCH_SIZE photos rated on general value only
// (no "this build", no other characters), kept items go to the Eternal stash, and a running total carries across batches.
//   merge: {season, batch, totals:{kept, salvaged, skipped}}
let bulkCam=null;   // live camera stream while the camera panel is open
const BULK_STEP={capture:1,check:2,results:3};
function bulkStep(step,title,html,{keepScroll=false}={}){
  const m0=$('modal');
  if(keepScroll&&m0.open){const top=m0.scrollTop;$('modalTitle').textContent=title;$('modalContent').innerHTML=html;m0.scrollTop=top;requestAnimationFrame(()=>{m0.scrollTop=top});return}
  openModal(title,'BULK SCAN'+(bulk?.gear?' · EQUIPPED GEAR':'')+(bulk?.merge?' · SEASON-END MERGE · BATCH '+bulk.merge.batch:'')+' · STEP '+step+' OF 3',html);
  const m=$('modal');m.classList.add('wide');m.scrollTop=0;
}
function bulkDialog(){
  rememberScanOrigin();
  if(!bulk||bulk.saved||bulk.gear||bulk.merge)bulk={entries:[],tab:null,reading:false,saved:false,merge:null};
  if(bulk.entries.some(e=>e.status!=='queued'))return bulkCheck();
  bulkCapture();
}
/** Scan what a character is wearing: one photo per equipped item's tooltip, each equipped in its slot after the check. */
function gearScanDialog(characterId,{fromHub=false}={}){
  const c=state.characters.find(x=>x.id===characterId)||char();if(!c)return;
  selectedId=c.id;rememberScanOrigin();
  if(bulk?.gear?.characterId===c.id&&!bulk.saved){bulk.gear.fromHub=fromHub;if(bulk.entries.some(e=>e.status!=='queued'))return bulkCheck();return bulkCapture()}
  bulk={entries:[],tab:null,reading:false,saved:false,merge:null,gear:{characterId:c.id,fromHub}};
  bulkCapture();
}
/** Start (or resume) a season-end merge review. season: the Seasonal stash being merged into Eternal. */
function mergeDialog(season=null){
  rememberScanOrigin();
  if(bulk?.merge&&!bulk.saved){if(season)bulk.merge.season=season;if(bulk.entries.some(e=>e.status!=='queued'))return bulkCheck();return bulkCapture()}
  bulk={entries:[],tab:null,reading:false,saved:false,merge:{season:season||null,batch:1,totals:{kept:0,salvaged:0,skipped:0}}};
  bulkCapture();
}
const MERGE_SCOPE={realm:'eternal',season:null};
/** A canvas data URL, or null when the browser gave back an empty one ("data:," when iPhone Safari is out of memory). */
function usableDataURL(url){return typeof url==='string'&&url.length>100&&/^data:image\//.test(url)?url:null}
// Each bulk photo is copied into memory when it is added: its hash, a thumbnail and a working copy at most
// BULK_WORK_SIDE px on the long side. Before 0.47.4 the reader went back to the camera's File for every step and
// decoded the full photo three times without letting go: on iPhone a photo could become unreadable later
// ("Couldn't read" with no photo to enter it by hand from), and once memory ran out every photo after it failed.
// 0.73.8: ONE working picture per photo, 1568 px long side (the most Claude uses anyway). It is what Claude reads, what the
// crop is cut from and what "Read again" re-reads: before there were a 2400 px copy, a 1568 px re-encode for Claude and
// three decodes (the camera frame, the copy, the copy again).
const BULK_WORK_SIDE=1568;
async function bulkPrepare(file){
  let bytes=null,hash=null;
  try{bytes=await file.arrayBuffer();hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('')}catch{}
  const original=bytes?new File([bytes],file.name||'photo.jpg',{type:file.type||'image/jpeg'}):file;
  let thumb=null,work=original,bmp=null,workJpeg=false;
  try{
    bmp=await createImageBitmap(original);
    const draw=(side,quality)=>{const scale=Math.min(1,side/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');c.width=Math.round(bmp.width*scale);c.height=Math.round(bmp.height*scale);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return {c,scale,url:()=>usableDataURL(c.toDataURL('image/jpeg',quality))}};
    const small=draw(240,0.7);thumb=small.url();small.c.width=small.c.height=0;
    const big=draw(BULK_WORK_SIDE,0.9);
    {const blob=await new Promise(r=>big.c.toBlob(r,'image/jpeg',0.9));if(blob?.size>1000){work=new File([blob],(file.name||'photo').replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'});workJpeg=true}}
    big.c.width=big.c.height=0;
  }catch{}
  finally{bmp?.close?.()}
  // 0.47.5: keep the bytes, not the Blob. On iPhone a Blob can go unreadable later (Safari lets go of its data,
  // e.g. while the Camera app is open), and "Read again" then failed instantly on the same dead Blob.
  const photo=work===original&&bytes?{bytes:new Uint8Array(bytes),name:original.name,type:original.type}:await keepPhoto(work,{name:work.name,type:work.type});
  return {file:photo?null:work,photo,thumb,hash,workJpeg};
}
async function bulkAddFiles(files){
  const images=[...files].filter(f=>/^image\//.test(f.type||'image/'));
  const room=Math.max(0,BATCH_SIZE-bulk.entries.length),left=images.length-room;
  if(left>0)toast('A batch holds '+BATCH_SIZE+' photos: '+left+' left out. Read this batch, then scan the next one.');
  for(const file of images.slice(0,room)){
    const p=await bulkPrepare(file);
    bulk.entries.push({id:crypto.randomUUID(),file:p.file,photo:p.photo,thumb:p.thumb,hash:p.hash,workJpeg:p.workJpeg,status:'queued',scan:null,decision:null,error:null});
  }
  bulkQueueRefresh();
}
function bulkQueueHtml(){
  const q=bulk.entries;
  if(!q.length)return '<p class="muted small">No photos yet. Each photo should show one item’s tooltip.</p>';
  return '<div class="bulkthumbs">'+q.map((e,i)=>'<figure class="bulkthumb">'+(e.thumb?'<img src="'+esc(e.thumb)+'" alt="Photo '+(i+1)+'">':'<div class="empty">Photo '+(i+1)+'</div>')+'<figcaption>'+(i+1)+'</figcaption><button type="button" class="thumbx" data-bulk-drop="'+esc(e.id)+'" aria-label="Remove photo '+(i+1)+'">✕</button></figure>').join('')+'</div>';
}
function bulkQueueRefresh(){
  if($('bulkQueue'))$('bulkQueue').innerHTML=bulkQueueHtml();
  const n=bulk.entries.length;
  const full=n>=BATCH_SIZE;
  if($('bulkCount'))$('bulkCount').textContent=n?n+' of '+BATCH_SIZE+' photos'+(full?' · batch full':''):'Up to '+BATCH_SIZE+' photos per batch';
  for(const el of ['bulkShot','bulkFiles','camShoot','bulkCam'])if($(el)){$(el).disabled=full;$(el).closest('label')?.classList.toggle('disabled',full)}
  if($('bulkRead')){$('bulkRead').disabled=!n;$('bulkRead').textContent=n?'Read '+n+(n===1?' Item':' Items'):'Read Items'}
  if($('camCount'))$('camCount').textContent=n+'/'+BATCH_SIZE;
  const own=$('bulkCam')?'Use the phone’s Camera app':'Take photo with camera';
  if($('bulkShotLabel'))$('bulkShotLabel').textContent=full?'Batch full: tap Read':n?(own==='Take photo with camera'?'Take next photo':'Camera app: next photo')+' ('+(n+1)+' of '+BATCH_SIZE+')':own;
  if($('bulkCam'))$('bulkCam').textContent=full?'Batch full: tap Read':n?'Take more photos ('+n+'/'+BATCH_SIZE+')':'Take photos';
  document.querySelectorAll('[data-bulk-drop]').forEach(b=>b.onclick=()=>{bulk.entries=bulk.entries.filter(e=>e.id!==b.dataset.bulkDrop);bulkQueueRefresh()});
}
function bulkCapture(){
  const merge=bulk.merge,gear=bulk.gear&&state.characters.find(x=>x.id===bulk.gear.characterId);
  if(gear)selectedId=gear.id;
  const scope=merge?MERGE_SCOPE:gear?gear:view==='inventory'?selectedStash():char()||selectedStash(),cap=stashCapacity(sharedStashItems(state.items,scope));
  const liveCam=ON_WEB||ON_SERVER?Boolean(navigator.mediaDevices?.getUserMedia):false;
  const intro=merge?'<p>Photograph up to '+BATCH_SIZE+' items'+(merge.season?' from the Season '+esc(merge.season)+' stash':'')+', check each one, and see what to keep in Eternal and what to salvage. Every item is rated as <strong>gear in general</strong>, not for any particular character: main stat, crit chance, crit damage and other widely wanted stats, how well they rolled, Greater Affixes, item power and rarity.</p>'+(merge.batch>1?'<p class="small muted">So far: kept '+merge.totals.kept+', salvaged '+merge.totals.salvaged+'.</p>':'')
    :gear?'<p>Record what <strong>'+esc(gear.name)+'</strong> is wearing. The Character screen shows only item icons, so open each equipped item’s tooltip there and take one photo per item (up to '+BATCH_SIZE+' at a time). You check each item, then each one is equipped in its slot. Anything it replaces goes to the stash unless you choose otherwise.</p>'
    :'<p>Photograph a batch of up to '+BATCH_SIZE+' items, then check each one and see which are good gear worth keeping, which are good for this build, and which are safe to salvage.</p>';
  bulkStep(BULK_STEP.capture,merge?'Season-end merge':gear?'Scan equipped gear':'Bulk Scan','<div id="camPanel"></div>'
    +'<div class="bulkcapture">'
    // 0.50.0: the camera that stays open comes first. iPhone Safari never reopens its own Camera screen without
    // a fresh tap (each picker session is one photo), so the Camera-app button always costs a tap per item.
    +(liveCam?'<button type="button" class="primary bigshot" id="bulkCam">Take photos</button>'
      +'<ul class="camtips muted small"><li>One photo per item: fill the frame with that item’s tooltip and hold steady.</li><li>Tap the shutter once per item. The camera stays open until you take '+BATCH_SIZE+' photos or tap <b>Cancel</b> / <b>✕</b>, and the photos you took are kept.</li><li>Shooting a TV from across the room? Use the <b>3×</b> or <b>5×</b> button (or pinch). The zoom is remembered.</li></ul>'
      :'<label class="primary filebtn bigshot"><input id="bulkShot" type="file" accept="image/*" capture="environment"><span id="bulkShotLabel">Take photo with camera</span></label>'
      +'<p class="muted small camhint">Opens your phone’s own camera, so you can zoom in on a TV across the room: pinch, or tap the 2× / 3× lens button. Tap <b>Use Photo</b>, then tap the button again for the next item.</p>')
    +'<label class="secondary filebtn"><input id="bulkFiles" type="file" accept="image/*" multiple>Choose photos or screenshots</label>'
    +'<p class="muted small camhint">Or take all the shots in the Camera app first, then choose them here in one go.</p></div>'
    +'<div class="bulkhead"><strong id="bulkCount"></strong></div><div id="bulkQueue"></div>'
    // 0.52.5: the buttons come first so Take photos is on screen without scrolling past the explanation
    +'<div class="bulkintro">'+intro+'</div>'
    +'<label class="field bulktab"><span class="fieldlabel">'+(merge?'Which Eternal stash tab will kept items go in?':gear?'Stash tab for anything taken off or kept':'Which stash tab are these items in?')+'</span><select id="bulkTab"><option value="">'+(merge?'First tab with room':'Not sure / new items')+'</option>'+cap.tabs.map(t=>'<option value="'+t.tab+'"'+(Number(bulk.tab)===t.tab?' selected':'')+'>Tab '+t.tab+' · '+t.count+' of '+TAB_SIZE+' recorded</option>').join('')+'</select><small class="muted">Kept items are recorded in this tab. '+esc(capacityLine(cap))+'</small></label>'
    +'<div class="toolbar sticky"><button type="button" class="quiet" id="bulkCancel">Cancel</button><button type="button" class="primary" id="bulkRead" disabled>Read Items</button></div>');
  bulkQueueRefresh();
  if($('bulkShot'))$('bulkShot').onchange=async()=>{const f=[...$('bulkShot').files];$('bulkShot').value='';await bulkAddFiles(f);if(f.length)toast('Photo '+bulk.entries.length+' added. Tap Take next photo, or Read.')};
  $('bulkFiles').onchange=async()=>{const f=[...$('bulkFiles').files];$('bulkFiles').value='';await bulkAddFiles(f)};
  $('bulkTab').onchange=()=>{bulk.tab=$('bulkTab').value?Number($('bulkTab').value):null};
  if($('bulkCam'))$('bulkCam').onclick=openBulkCamera;
  $('bulkCancel').onclick=()=>{if(bulkCam)return closeBulkCamera();stopBulkCamera();if(merge&&merge.batch>1)return mergeFinish();bulk=null;closeModal()};
  $('bulkRead').onclick=()=>{stopBulkCamera();bulk.scope=scope;bulkReadAll();bulkCheck()};
}
// Live camera: the stream stays open, each tap on the shutter grabs a full-resolution frame.
// 0.50.0: it is the main way to take bulk photos (no Use Photo / reopen per item), closes by itself when the batch
// is full, keeps the screen awake, supports pinch zoom and remembers the zoom for next time.
async function openBulkCamera(){
  const panel=$('camPanel');if(!panel)return;
  if(bulk.entries.length>=BATCH_SIZE){toast('This batch is full ('+BATCH_SIZE+' photos). Tap Read.');return}
  try{
    bulkCam=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:3840},height:{ideal:2160}},audio:false});
  }catch(error){toast('The camera isn’t available ('+(error.name==='NotAllowedError'?'permission was declined':error.message)+'). Use the phone’s Camera app instead.');return}
  const track=bulkCam.getVideoTracks()[0],caps=track?.getCapabilities?.()||{};
  bulkHwZoom=caps.zoom&&caps.zoom.max>1?caps.zoom:null;
  const zooms=camZoomSteps(bulkHwZoom);
  bulkZoom=clampZoom(savedCamZoom(),bulkHwZoom);
  panel.innerHTML='<div class="campanel"><div class="camview" id="camView"><video id="camVideo" playsinline autoplay muted></video><div class="camflash" id="camFlash"></div><span class="camzoomnow" id="camZoomNow"></span><div class="camzoom" role="group" aria-label="Zoom">'+zooms.map(z=>'<button type="button" class="quiet small" data-cam-zoom="'+z+'">'+z+'×</button>').join('')+'</div></div><div class="cambar"><button type="button" class="shutter" id="camShoot" aria-label="Capture item"></button><span class="camcount"><b id="camCount">'+bulk.entries.length+'/'+BATCH_SIZE+'</b> taken</span></div></div>';
  const v=$('camVideo');v.srcObject=bulkCam;
  panel.scrollIntoView?.({block:'start'});
  setBulkZoom(bulkZoom,track,v,false);
  document.querySelectorAll('[data-cam-zoom]').forEach(b=>b.onclick=()=>setBulkZoom(Number(b.dataset.camZoom),track,v));
  bindPinchZoom($('camView'),track,v);
  keepScreenOn(true);
  document.querySelector('.bulkcapture')?.classList.add('camopen');
  $('modal').classList.add('camactive');
  $('camShoot').onclick=async()=>{
    if(!v.videoWidth||bulkShooting)return;
    if(bulk.entries.length>=BATCH_SIZE){closeBulkCamera();toast('This batch is full ('+BATCH_SIZE+' photos). Tap Read.');return}
    bulkShooting=true;
    try{
      const c=document.createElement('canvas'),r=digitalCrop(v.videoWidth,v.videoHeight,bulkHwZoom?1:bulkZoom);
      c.width=r.w;c.height=r.h;c.getContext('2d').drawImage(v,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
      const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.92));c.width=c.height=0;if(!blob)return;
      const flash=$('camFlash');flash?.classList.add('on');setTimeout(()=>flash?.classList.remove('on'),160);
      navigator.vibrate?.(30);
      await bulkAddFiles([new File([blob],'item-'+(bulk.entries.length+1)+'.jpg',{type:'image/jpeg'})]);
    }finally{bulkShooting=false}
    if(bulk.entries.length>=BATCH_SIZE){closeBulkCamera();toast('Batch full: '+BATCH_SIZE+' photos. Tap Read.');$('bulkRead')?.scrollIntoView?.({block:'nearest'})}
  };
}
function closeBulkCamera(){
  stopBulkCamera();
  if($('camPanel'))$('camPanel').innerHTML='';
  document.querySelector('.bulkcapture')?.classList.remove('camopen');
  $('modal').classList.remove('camactive');
  bulkQueueRefresh();
  $('modal').scrollTop=0;
}
// Zoom for the in-app camera: real camera zoom where the browser offers it, otherwise a centre crop of the full-resolution frame
const CAM_ZOOMS=[1,3,5],CAM_ZOOM_KEY='sanctuary-armory-cam-zoom';
let bulkZoom=1,bulkHwZoom=null,bulkShooting=false,bulkWake=null;
function digitalCrop(w,h,zoom){const z=Math.max(1,zoom||1),cw=Math.round(w/z),ch=Math.round(h/z);return {x:Math.round((w-cw)/2),y:Math.round((h-ch)/2),w:cw,h:ch}}
/** 0.56.0: three zoom buttons only, 1× / 3× / 5× (real camera zoom where the phone offers it, a centre crop otherwise). */
function camZoomSteps(hw){return hw?CAM_ZOOMS.filter(z=>z<=hw.max+0.01&&z>=hw.min-0.01):CAM_ZOOMS}
/** The buttons stop at 5×; a pinch goes on up to the camera's own limit (10× at most, or 10× digital where the page can't zoom the camera). */
const CAM_ZOOM_MAX=10;
function clampZoom(z,hw){const lo=hw?Math.max(1,hw.min):1,hi=hw?Math.min(hw.max,CAM_ZOOM_MAX):CAM_ZOOM_MAX;return Math.min(hi,Math.max(lo,Number(z)||1))}
function savedCamZoom(){try{return Number(localStorage.getItem(CAM_ZOOM_KEY))||1}catch{return 1}}
async function setBulkZoom(zoom,track,video,remember=true){
  bulkZoom=clampZoom(zoom,bulkHwZoom);
  if(remember)try{localStorage.setItem(CAM_ZOOM_KEY,String(Math.round(bulkZoom*10)/10))}catch{}
  document.querySelectorAll('[data-cam-zoom]').forEach(b=>b.classList.toggle('on',Math.abs(Number(b.dataset.camZoom)-bulkZoom)<0.05));
  if($('camZoomNow'))$('camZoomNow').textContent=bulkZoom>1.04?(Math.round(bulkZoom*10)/10)+'×':'';
  if(bulkHwZoom){
    try{await track.applyConstraints({advanced:[{zoom:bulkZoom}]});video.style.transform='';return}
    catch{bulkHwZoom=null;bulkZoom=clampZoom(bulkZoom,null)}
  }
  video.style.transform=bulkZoom>1?'scale('+bulkZoom+')':'';
}
/** Two-finger pinch on the camera view zooms like the Camera app. */
function bindPinchZoom(el,track,video){
  if(!el)return;let start=null,startZoom=1,pending=null,busy=false;
  const gap=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  const apply=async()=>{if(busy)return;busy=true;while(pending!=null){const z=pending;pending=null;await setBulkZoom(z,track,video)}busy=false};
  el.addEventListener('touchstart',e=>{if(e.touches.length===2){start=gap(e.touches);startZoom=bulkZoom;e.preventDefault()}},{passive:false});
  el.addEventListener('touchmove',e=>{if(start&&e.touches.length===2){e.preventDefault();pending=startZoom*gap(e.touches)/start;apply()}},{passive:false});
  el.addEventListener('touchend',e=>{if(e.touches.length<2)start=null});
}
/** Keep the phone from locking while the camera is open (a locked screen ends Claude reads in flight). */
async function keepScreenOn(on){
  try{
    if(on&&!bulkWake&&navigator.wakeLock?.request)bulkWake=await navigator.wakeLock.request('screen');
    else if(!on&&bulkWake){const w=bulkWake;bulkWake=null;await w.release()}
  }catch{bulkWake=null}
}
function stopBulkCamera(){if(bulkCam){bulkCam.getTracks().forEach(t=>t.stop());bulkCam=null}keepScreenOn(false);$('modal').classList.remove('camactive')}
$('modal').addEventListener('close',stopBulkCamera);
// 0.56.0: inside the camera, ✕ and Esc go back to the capture screen (the photos taken stay); only there do they close the dialog
$('modal').addEventListener('cancel',e=>{if(bulkCam){e.preventDefault();closeBulkCamera()}});
// Read every queued photo, one at a time (OCR and Claude both work best one by one)
async function bulkReadAll(){
  if(bulk.reading)return;bulk.reading=true;const run=bulk;
  try{await bulkReadQueued(run)}finally{run.reading=false;bulkReadingNow=false;bulkCheckRefresh()}
  bulkSkipCheckIfClean(run);
}
// 0.57.0: the Check step only exists to fix what a read got wrong. When every photo read cleanly (nothing the Verify form
// would flag or refuse) the items are confirmed as read and the scan goes straight to the results. Only from the check
// list itself: not while an item is open, photos are being added or the camera is up.
function bulkCleanOptions(){
  return {slotNames,strictPool:it=>{
    if(!itemCatalog||/unique|mythic/i.test(it.rarity||'')||it.catalogKey&&/runeword/i.test(it.catalogKey))return null;
    return affixChoices(itemCatalog,scanTypeKey(it),null)}};
}
// 0.73.6: clean photos are confirmed one by one; before, a single flagged photo in a batch of 10 sent all 10 to the Check
// step (and "Check next" walked through the clean ones too). Now only the flagged photos wait for a person.
function bulkSkipCheckIfClean(run){
  if(bulk!==run||run.reading)return;
  const {clean,flagged}=bulkSplitClean(run.entries,bulkCleanOptions());
  for(const {entry:e} of clean){e.status='confirmed';e.decision=null;e.issues=null;if(e.photo&&e.scan)e.scan.imageData=e.thumb||null}
  for(const {entry:e,issues} of flagged)e.issues=issues;
  const waiting=run.entries.some(e=>['ready','failed','queued','reading'].includes(e.status));
  if(!clean.length&&!waiting)return;
  if(!$('modal').open||!$('bulkList')){return}
  if(waiting){
    if(clean.length)toast(clean.length+' read cleanly and '+(clean.length===1?'is':'are')+' confirmed. Check the other '+run.entries.filter(e=>e.status!=='confirmed').length+'.');
    bulkCheckRefresh();return;
  }
  const n=run.entries.filter(e=>e.status==='confirmed').length;
  toast(n===1?'Read cleanly, so there was nothing to check.':'All '+n+' read cleanly, so there was nothing to check.');
  bulkResults();
}
// 0.73.9: up to BULK_PARALLEL photos are with Claude at once (about 8 s each, almost all of it Claude writing its answer),
// so 10 photos take about 4 rounds instead of 10. Results land in photo order on screen whichever finishes first. A busy
// answer from Claude (429/529) drops the rest of the batch back to one at a time while the retry waits it out.
const BULK_PARALLEL=3;
async function bulkReadQueued(run){
  try{await loadCatalog()}catch{}
  run.parallel=BULK_PARALLEL;
  // Photos queued again ("Read again") while this runs are picked up too
  await runPool({keepGoing:()=>bulk===run,limit:()=>run.parallel,
    pick:()=>{const e=run.entries.find(x=>x.status==='queued');if(e)e.status='reading';return e||null},
    work:e=>bulkReadOne(run,e)});
}
async function bulkReadOne(run,e){
  e.error=null;e.note=null;trail('bulk: reading photo '+(run.entries.indexOf(e)+1));bulkCheckRefresh();
  // The photo is kept whatever happens below, so an item that can't be read can still be entered from it
  // A new File from the kept bytes for every read, so Read again never reuses a Blob that has gone unreadable
  const file=photoFile(e.photo,e.file);
  // 0.52.1: the scan no longer holds its own copy of the photo (a File and a full-size data URL per photo, on top of the
  // kept bytes). Only the thumbnail is held while reading; the full image is made from the kept bytes when it is shown or saved.
  e.scan={file:e.photo?null:file,imageData:e.thumb||null,hash:e.hash||null,bulkId:e.id};
  try{
    if(!e.scan.hash)e.scan.hash=await sha256(file).catch(()=>null);
    const result=await recognizeFile(file,p=>{if(/busy/.test(p?.status||'')){run.parallel=1;e.note=p.status;bulkCheckRefresh()}},{bulk:true,asIs:Boolean(e.workJpeg)});
    e.scan.ocr=result;
    bulkReadingNow=true;try{e.scan.item=withCatalog(result.item||parseTooltip(result.text))}finally{bulkReadingNow=false}
    trail('bulk: photo '+(run.entries.indexOf(e)+1)+' read, cropping');
    e.scan.cropData=await cropToItem(file,result.tooltip?.bbox,e.scan);
    e.status=e.scan.item?.name?'ready':'failed';
    if(e.status==='failed')e.error=lostPhotoError(e,result.claudeError)||result.claudeError||'No item name found in the photo';
  }catch(error){
    e.scan={...e.scan,item:{name:'',slot:scanDefaultSlot(),rarity:'Unknown',affixes:[]},manual:true,error:error.message};
    e.status='failed';e.error=lostPhotoError(e,error.message)||error.message;
  }
  e.note=null;
  // Let go of this read's decoded pixels and strings before the next photo (iPhone drops the page when they pile up)
  await new Promise(r=>setTimeout(r,60));
  // Safari let go of this read's File part way through: read once more from a fresh copy, without a tap
  if(e.status==='failed'&&e.photo&&isPhotoReadError(e.error)&&!e.photoRetried){e.photoRetried=true;e.status='queued';return}
  e.photoRetried=false;
  if(e.status==='failed'&&!e.scan.item?.affixes)e.scan.item={name:'',slot:scanDefaultSlot(),rarity:'Unknown',affixes:[]};
  bulkCheckRefresh();
}
/** A clear message when the photo's own data is gone and there are no kept bytes to read it from (older entries). */
function lostPhotoError(e,message){return !e.photo&&isPhotoReadError(message)?LOST_PHOTO_MESSAGE:null}
/** The first part of a read error, for the one-line reason under a failed photo (the Verify form shows all of it). */
function shortReadError(m){return String(m||'').split(/\. On-device/)[0].replace(/^Claude answered with an error: /,'Claude: ').replace(/\.$/,'')}
const BULK_STATUS={queued:'Waiting',reading:'Reading…',ready:'Ready to check',failed:'Couldn’t read: enter by hand',confirmed:'Confirmed'};
function bulkRowsHtml(){
  return bulk.entries.map((e,i)=>{
    const it=e.scan?.item,img=e.scan?.cropSmall||e.thumb||e.scan?.cropData;
    const sub=it?.name?esc(it.rarity&&it.rarity!=='Unknown'?it.rarity+' ':'')+esc(slotNames[it.slot]||it.slot||''):'';
    const why=e.status==='failed'&&e.error?'<small class="bulkwhy">'+esc(shortReadError(e.error))+'</small>':e.status==='ready'&&e.issues?.length?'<small class="bulkwhy">Check: '+esc(e.issues[0])+(e.issues.length>1?' (+'+(e.issues.length-1)+' more)':'')+'</small>':e.status==='reading'&&e.note?'<small class="bulkwhy">'+esc(e.note)+'</small>':'';
    const again=e.status==='failed'&&!bulk.reading?'<button type="button" class="quiet small" data-bulk-reread="'+esc(e.id)+'">Read again</button>':'';
    const btn='<span class="bulkbtns">'+again+(e.status==='ready'||e.status==='failed'?'<button type="button" class="'+(e.status==='ready'?'primary':'secondary')+' small" data-bulk-check="'+esc(e.id)+'">Check</button>':e.status==='confirmed'?'<button type="button" class="quiet small" data-bulk-check="'+esc(e.id)+'">Edit</button>':'')+'</span>';
    return '<div class="bulkrow st-'+e.status+'"><span class="bulknum">'+(i+1)+'</span>'+(img?'<img src="'+esc(img)+'" alt="">':'<span class="bulkimg"></span>')+'<div><strong>'+(it?.name?esc(it.name):'<span class="muted">Photo '+(i+1)+'</span>')+'</strong>'+tid(it)+'<small>'+sub+(sub?' · ':'')+'<span class="bulkst">'+(e.status==='confirmed'?'✓ ':'')+esc(BULK_STATUS[e.status])+'</span></small></div>'+btn+'<button type="button" class="quiet small thumbx2" data-bulk-remove="'+esc(e.id)+'" aria-label="Leave out photo '+(i+1)+'">✕</button>'+why+'</div>';
  }).join('');
}
function bulkCheck(){
  const done=bulk.entries.filter(e=>e.status==='confirmed').length;
  bulkStep(BULK_STEP.check,'Check each item','<p>Photos that read cleanly confirm themselves. Check the others against their photo and fix anything misread. Results use only confirmed items.</p><div class="bulkprogress" id="bulkProgress"></div><div class="bulklist" id="bulkList"></div>'
    +'<div class="toolbar sticky"><button type="button" class="quiet" id="bulkMore">Add more photos</button><button type="button" class="secondary" id="bulkRetry" hidden>Read failed again</button><button type="button" class="secondary" id="bulkNext">Check next</button><button type="button" class="primary" id="bulkResults"'+(done?'':' disabled')+'>See results</button></div>');
  $('bulkMore').onclick=()=>bulkCapture();
  if(bulk.entries.length>=BATCH_SIZE)$('bulkMore').hidden=true;
  $('bulkNext').onclick=()=>{const e=nextToCheck();if(e)bulkVerify(e.id);else toast(bulk.reading?'The next item is still being read.':'Every item is confirmed.')};
  $('bulkResults').onclick=()=>bulkResults();
  $('bulkRetry').onclick=()=>bulkReread(bulk.entries.filter(e=>e.status==='failed').map(e=>e.id));
  bulkCheckRefresh();
}
const nextToCheck=()=>bulk.entries.find(e=>e.status==='ready')||bulk.entries.find(e=>e.status==='failed');
function bulkCheckRefresh(){
  if(!$('bulkList')||!bulk)return;
  const n=bulk.entries.length,read=bulk.entries.filter(e=>!['queued','reading'].includes(e.status)).length,done=bulk.entries.filter(e=>e.status==='confirmed').length;
  $('bulkProgress').innerHTML='<div class="capbar"><i style="width:'+(n?Math.round(100*done/n):0)+'%"></i></div><small>'+done+' of '+n+' confirmed'+(read<n?' · reading '+(read+1)+' of '+n+'…':'')+'</small>';
  $('bulkList').innerHTML=bulkRowsHtml();
  $('bulkResults').disabled=!done;$('bulkResults').textContent=done&&done<n?'See results ('+done+' of '+n+')':'See results';
  $('bulkNext').hidden=!nextToCheck()&&!bulk.reading;
  const failed=bulk.entries.filter(e=>e.status==='failed').length;
  if($('bulkRetry')){$('bulkRetry').hidden=!failed||bulk.reading;$('bulkRetry').textContent='Read '+(failed===1?'the failed photo':'the '+failed+' failed photos')+' again'}
  document.querySelectorAll('[data-bulk-reread]').forEach(b=>b.onclick=()=>bulkReread([b.dataset.bulkReread]));
  document.querySelectorAll('[data-bulk-check]').forEach(b=>b.onclick=()=>bulkVerify(b.dataset.bulkCheck));
  document.querySelectorAll('[data-bulk-remove]').forEach(b=>b.onclick=()=>{bulk.entries=bulk.entries.filter(e=>e.id!==b.dataset.bulkRemove);bulkCheckRefresh()});
}
/** Send photos that couldn't be read back through the reader (after a rate limit or a dropped connection). */
function bulkReread(ids){
  for(const e of bulk.entries)if(ids.includes(e.id)&&e.status==='failed'){e.status='queued';e.scan=null;e.error=null}
  if(!$('bulkList'))bulkCheck();
  bulkReadAll();bulkCheckRefresh();
}
/** The full-size photo as a data URL, made from the kept bytes only when it is shown or saved. */
async function bulkFullImage(e){
  if(!e?.photo)return e?.scan?.imageData||null;
  try{return await readAsDataURL(photoFile(e.photo,e.file))}catch{return e.scan?.imageData||e.thumb||null}
}
async function bulkVerify(id){
  const e=bulk.entries.find(x=>x.id===id);if(!e?.scan)return;
  if(e.photo&&e.scan.imageData===e.thumb)e.scan.imageData=await bulkFullImage(e);
  if(!bulk.entries.includes(e))return;
  scan=e.scan;scan.bulkId=e.id;if(!scan.item)scan.item={name:'',slot:scanDefaultSlot(),rarity:'Unknown',affixes:[]};
  scanVerify();
}
// Called by the verify form when it is part of a bulk scan
function bulkConfirmed(){
  const e=bulk?.entries.find(x=>x.id===scan?.bulkId);if(!e)return bulkCheck();
  e.status='confirmed';e.decision=null;
  if(e.photo&&e.scan)e.scan.imageData=e.thumb||null;   // the full image is made again from the kept bytes when saving
  const next=nextToCheck();
  if(next){toast((e.scan.item.name||'Item')+' confirmed.');bulkVerify(next.id)}else bulkCheck();
}
function bulkPosition(){const i=bulk?.entries.findIndex(x=>x.id===scan?.bulkId);return i>=0?' · ITEM '+(i+1)+' OF '+bulk.entries.length:''}
// What the merged stash will hold: Eternal, plus the season's stash and its withdrawal-only items
function mergeStashItems(merge){
  const s=merge?.season;
  return [...sharedStashItems(state.items,MERGE_SCOPE),...(s?sharedStashItems(state.items,{realm:'seasonal',season:s}):[]),...state.items.filter(i=>i.location==='withdrawal'&&(!s||String(i.originSeason)===String(s)))];
}
function bulkTriage(){
  const merge=bulk.merge,c=merge?null:char(),scope=bulk.scope||selectedStash();
  const confirmed=bulk.entries.filter(e=>e.status==='confirmed');
  const items=confirmed.map(e=>({...structuredClone(e.scan.item),id:'bulk:'+e.id,realm:scope.realm||null,season:scope.realm==='eternal'?null:scope.season||null}));
  const ctx={codex:merge?codexInRealm(state.codex||[],'eternal',state.characters):codexOf(c),craftingRules:state.craftingRules||[]};
  const builds=state.builds.filter(b=>!b.archived),characters=state.characters.filter(x=>!x.archived);
  const rated=triageItems({items,character:c,builds,characters,catalog:itemCatalog,stashItems:merge?mergeStashItems(merge):sharedStashItems(state.items,scope),allItems:state.items,ctx,slotNames});
  // Merge: a scan of an item already recorded in the season's stash (or withdrawal storage) moves or
  // salvages that record instead of adding a second one
  const uc=char(),upCtx={codex:codexOf(uc),craftingRules:state.craftingRules||[]};
  const seasonPool=merge?mergeStashItems(merge).filter(x=>!(x.location==='stash'&&x.realm==='eternal')):[];
  return rated.map((r,i)=>{
    const e=confirmed[i];
    const dup=state.items.find(x=>e.scan.hash&&x.imageHash===e.scan.hash&&!seasonPool.includes(x))||findUpgradeMatches(r.item,state.items,{scope,limit:Infinity}).find(m=>m.confidence>=MATCH_STRONG&&isSameItem(m.item,r.item))?.item||null;
    const existing=dup?null:seasonPool.find(x=>e.scan.hash&&x.imageHash===e.scan.hash)||seasonPool.map(x=>({x,c:upgradeConfidence(x,r.item).confidence})).filter(m=>m.c>=MATCH_STRONG).sort((a,b)=>b.c-a.c)[0]?.x||null;
    // Scan Character's equipped gear: these are what the character wears right now, so every one is equipped
    const canEquip=!merge&&Boolean(c)&&(bulk.gear?true:dup?compatibleCharacters(dup,[c]).length>0||isEquippedOn(c,dup.id):compatibleCharacters({...r.item,classIds:r.item.classIds||[]},[c]).length>0);
    const worn=Boolean(dup&&c&&isEquippedOn(c,dup.id));
    if(bulk.gear)e.decision=worn?'skip':'equip';
    else if(!e.decision)e.decision=dup?'skip':r.suggestion;
    if(e.decision==='equip'&&!canEquip)e.decision=dup?'skip':r.suggestion;
    // The upgrade check is always for the selected character and its active build (never other characters)
    const upgrade=worn?{verdict:'worn',headline:(c?.name||'This character')+' already wears this item.',reasons:[]}:merge?(uc?upgradeCheck({item:{...r.item,id:dup?.id||r.item.id},character:uc,build:build(uc),items:state.items,ctx:upCtx,slotNames}):null):r.upgrade;
    return {...r,entry:e,photo:bulk.entries.indexOf(e)+1,duplicate:dup,existing,canEquip,worn,upgrade};
  });
}
const TIER_CLASS={any:'tier-any',build:'tier-build',salvage:'tier-salvage'};
const TIER_TAG={any:'Keep · good gear',build:'Keep · this build',salvage:'Salvage'};
const MERGE_TAG={any:'Keep',build:'Keep',salvage:'Salvage'};
function triageCardHtml(r){
  const it=r.item,img=r.entry.scan.cropSmall||r.entry.thumb||r.entry.scan.cropData,d=r.entry.decision;
  const sc=(n,label,cap='')=>'<div class="tscore"><small>'+label+'</small><strong class="'+scoreBand(n)+'">'+(n??'—')+(cap&&n!=null?'<small class="cap">'+cap+'</small>':'')+'</strong></div>';
  const line=(label,f)=>'<li><span>'+esc(label)+'</span><b title="'+esc(outOfTitle(f.score,f.potential))+'">'+scoreLabel(r.item,f.score,f.potential)+'</b>'+(f.redundant?'<em>better kept</em>':'')+'</li>';
  const merge=Boolean(bulk?.merge);
  // General value first; the build score only for the character this scan is for (never other characters)
  // 0.73.0 (Nick, 2026-12-12): less text. A poor item (Salvage) gets its name, scores and the buttons, nothing else.
  const poor=r.tier==='salvage',later=futureStageNames(r.future);
  const fits=merge||!r.thisBuild?'':line('This build · '+(slotNames[r.thisBuild.slot]||r.thisBuild.slot),r.thisBuild);
  const aspectNotes=r.reasons.filter(x=>/Codex|extract/i.test(x));
  return '<article class="tcard '+TIER_CLASS[r.tier]+(r.highlight?' tbetter':'')+(later.length?' tfuture':'')+'">'+futureBannerHtml(later)+'<div class="tcardtop">'+(img?'<img src="'+esc(img)+'" alt="">':'')+'<div class="tcardname"><span class="ttag">'+esc(r.entry.decision==='equip'?'Equip':(bulk?.merge?MERGE_TAG:TIER_TAG)[r.tier])+'</span><strong>'+esc(it.name)+'</strong>'+tid(it)+'<small>Photo '+r.photo+' · '+esc(it.rarity&&it.rarity!=='Unknown'?it.rarity+' · ':'')+esc(slotNames[it.slot]||it.slot)+'</small></div><div class="tscores">'+(!poor&&r.basis==='this build'?'<div class="tscore wide"><small>Now / potential</small>'+outOfHtml(r.current,r.potential,{general:r.general.score})+'</div>':'')+sc(r.general.score,'General','/ 100')+'</div></div>'
    +(r.worn?'<p class="matchnote small">Already equipped on '+esc(char()?.name||'this character')+'. Skipped.</p>':r.duplicate?'<p class="matchwarn">Already saved as '+esc(tfull(r.duplicate))+' ('+esc(itemWhere(r.duplicate))+'). '+(r.canEquip?'Equip uses that saved item; nothing is saved twice.':'Skipped so it isn’t saved twice.')+'</p>':'')
    +(r.existing?'<p class="matchnote small">Recorded as '+esc(tname(r.existing))+' ('+esc(r.existing.location==='withdrawal'?'withdrawal storage':'Season '+(r.existing.season||r.existing.originSeason||'?')+' stash')+'). Keep moves that record to Eternal; Salvage marks it salvaged.</p>':'')
    +(!poor&&r.general.standouts?.length?'<div class="tstats" aria-label="Standout stats">'+(r.strongStats?'<span class="tstatlabel">Strong stats</span>':'')+r.general.standouts.map(st=>'<span class="tstat'+(st.greaterAffix?' ga':'')+(st.played?.length?' main':'')+'">'+esc(describeStat(st))+'</span>').join('')+'</div>':'')
    +(poor?'':(it.setAspect?setAspectHtml(it,bulk?.merge?null:char(),{compact:true}):'')
    +(bulk?.merge?'':aspectLedgerHtml(it))
    +sameNameHtml(it,{exclude:r.duplicate?.id||r.existing?.id})
    +(fits?'<ul class="tfits">'+fits+'</ul>':'')+(r.worn||bulk?.gear?'':upgradeHtml(r.upgrade,{compact:true,who:char()?.name||''})+(merge?'':charmAdviceHtml(r.item,char(),char()?build(char()):null))))+(!bulk?.gear&&aspectNotes.length?'<ul class="treasons">'+aspectNotes.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')
    +equipNoteHtml(r)
    +replacesHtml(r)
    +(bulk?.gear?'</article>':'<div class="tdecide'+(r.canEquip?' four':'')+'" role="group" aria-label="Decision for '+esc(it.name+(talIdentityText(it)?', '+talIdentityText(it):''))+'">'+[['keep','Keep'],...(r.canEquip?[['equip','Equip']]:[]),['salvage','Salvage'],['skip','Skip']].map(([k,l])=>'<button type="button" class="'+(d===k?'on ':'')+'td-'+k+'" data-bulk-decide="'+esc(r.entry.id)+'|'+k+'" aria-pressed="'+(d===k)+'">'+l+'</button>').join('')+'</div></article>');
}
// Equip in a bulk scan: which slot each item picked to equip takes, and what it replaces
let bulkEquip=new Map();
function planBulkEquip(list,c){
  const picks=list.filter(r=>r.entry.decision==='equip').map(r=>({key:r.entry.id,slot:(r.duplicate||r.item).slot,itemId:r.duplicate?.id||null,name:(r.duplicate||r.item).name}));
  bulkEquip=new Map(assignEquipSlots(c,picks,{charmSlots:charmSlotsFor(talLimits(c)),items:state.items}).map(a=>[a.key,a]));
}
// A scanned Charm/Seal whose name you already have: list the saved copies with their affixes so it's clear which is which
function sameNameHtml(item,{exclude=null}={}){
  const list=talSameName(item,state.items).filter(i=>i.id!==exclude);if(!list.length)return '';
  return '<div class="samename small"><span>Same name as '+(list.length===1?'your saved copy':'your '+list.length+' saved copies')+':</span><ul>'+list.sort((a,b)=>(a.copyNo||99)-(b.copyNo||99)).map(i=>'<li><b>'+esc(tname(i))+'</b> '+esc(talIdentityText(i))+' <em>'+esc(itemWhere(i))+'</em></li>').join('')+'</ul></div>';
}
// 0.77.0: the stash items this kept scan makes redundant (they will show as scrap once it's in the stash)
function replacesHtml(r){
  const list=(r.replaces||[]).filter(i=>state.items.some(x=>x.id===i.id));
  if(!list.length||r.entry.decision==='salvage'||r.entry.decision==='skip')return '';
  return '<p class="matchnote small replaces">Replaces: '+list.slice(0,2).map(i=>'<strong>'+esc(tname(i))+'</strong>').join(', ')+(list.length>2?' +'+(list.length-2)+' more':'')+' in stash (will scrap)</p>';
}
function equipNoteHtml(r){
  if(r.entry.decision!=='equip')return '';
  const a=bulkEquip.get(r.entry.id),c=char();
  if(!a?.slot)return '<p class="equipnote warn small">Another item in this batch already takes '+esc(slotNames[(r.duplicate||r.item).slot]||'this slot')+'. This one will be kept in the stash.</p>';
  const old=a.replaces&&state.items.find(i=>i.id===a.replaces);
  return '<p class="equipnote small">Equips as <strong>'+esc(slotNames[a.slot]||a.slot)+'</strong> on '+esc(c?.name||'this character')+(old?' · '+esc(tfull(old))+' goes '+(bulk.prevTo==='salvaged'?'to salvage':'to the stash'):' · slot is empty')+'</p>';
}
function bulkResults({keepScroll=false}={}){
  trail('bulk results: building cards');
  const c=char(),b=build(c),scope=bulk.scope||selectedStash();
  // 0.52.6: results stay in the order the photos were taken, so marking them off matches walking through the inventory
  const list=[...bulkTriage()].sort((a,b)=>a.photo-b.photo),sum=triageSummary(list);
  planBulkEquip(list,c);
  const equipN=list.filter(r=>r.entry.decision==='equip'&&bulkEquip.get(r.entry.id)?.slot).length;
  const replacing=list.filter(r=>r.entry.decision==='equip'&&bulkEquip.get(r.entry.id)?.replaces).length;
  const stash=sharedStashItems(state.items,scope),cap=stashCapacity(stash);
  const keep=list.filter(r=>r.entry.decision==='keep'||(r.entry.decision==='equip'&&!bulkEquip.get(r.entry.id)?.slot)).length,salv=list.filter(r=>r.entry.decision==='salvage').length;
  const after=cap.used+keep+(bulk.prevTo==='salvaged'?0:replacing);
  const group=(tier,title,lead)=>{const rows=list.filter(r=>r.tier===tier);return rows.length?'<section class="tgroup"><h3>'+title+' <span>'+rows.length+'</span></h3><p class="muted small">'+lead+'</p><div class="tcards">'+rows.map(triageCardHtml).join('')+'</div></section>':''};
  const merge=bulk.merge;
  const equipBox=equipN||list.some(r=>r.canEquip)?'<div class="equipbox"><p><strong>'+equipN+'</strong> to equip on <strong>'+esc(c?.name||'')+'</strong>.'+(bulk.gear?'':' Tap <b>Equip</b> on a card to wear it instead of storing it.')+'</p>'+(replacing?'<label class="field inline"><span>'+replacing+' item'+(replacing===1?'':'s')+' taken off go'+(replacing===1?'es':'')+' to</span><select id="bulkPrevTo"><option value="stash">the stash</option><option value="salvaged"'+(bulk.prevTo==='salvaged'?' selected':'')+'>salvage (mark salvaged)</option></select></label>':'')+'</div>':'';
  if(bulk.gear){
    const order=list;
    bulkStep(BULK_STEP.results,'Equip on '+(c?.name||'character'),equipBox+'<p class="muted">These are what '+esc(c?.name||'this character')+' wears right now, so each item is equipped in its slot. Scores are for '+esc(b?.name||'any build')+' and any class.</p><div class="tcards">'+order.map(triageCardHtml).join('')+'</div>'
      +'<div class="toolbar sticky"><button type="button" class="quiet" id="bulkBack">Back to items</button><button type="button" class="primary" id="bulkSave">'+esc('Save · equip '+equipN+(keep?' · keep '+keep:'')+(salv?' · salvage '+salv:''))+'</button></div>',{keepScroll});
  }else bulkStep(BULK_STEP.results,'Keep or salvage',equipBox+(merge?'<p class="muted small">'+sum.total+' items rated as gear in general. Green border: better potential than what you have. Gold banner: fits a later stage of a build.</p>'
      +'<div class="tsummary two"><div class="tier-any"><b>'+sum.keep+'</b><small>Keep</small></div><div class="tier-salvage"><b>'+sum.salvage+'</b><small>Salvage</small></div></div>'
    :'<p class="muted small">'+sum.total+' items rated for <strong>'+esc(b?.name||'no build')+(b?.variantName?' · '+esc(b.variantName):'')+'</strong>. Green border: better potential than what you have. Gold banner: fits a later stage of a build.</p>'
    +'<div class="tsummary"><div class="tier-any"><b>'+sum.any+'</b><small>Keep · good gear</small></div><div class="tier-build"><b>'+sum.build+'</b><small>Keep · this build</small></div><div class="tier-salvage"><b>'+sum.salvage+'</b><small>Salvage</small></div></div>')
    +'<p class="small '+(after>=STASH_CAPACITY?'a0':after>=NEAR_FULL_AT?'a1':'muted')+'">Stash after saving: '+after+' of '+STASH_CAPACITY+(bulk.tab?' · tab '+bulk.tab+': '+(cap.tabs[bulk.tab-1].count+keep)+' of '+TAB_SIZE:'')+'.</p>'
    +(list.length?'<section class="tgroup"><h3>In the order you scanned them <span>'+list.length+'</span></h3><p class="muted small">Photo numbers match the order of your list.</p><div class="tcards">'+list.map(triageCardHtml).join('')+'</div></section>':'')
    +'<div class="toolbar sticky"><button type="button" class="quiet" id="bulkBack">Back to items</button><button type="button" class="primary" id="bulkSave">'+esc('Save · '+(equipN?'equip '+equipN+' · ':'')+'keep '+keep+' · salvage '+salv)+'</button></div>',{keepScroll});
  document.querySelectorAll('[data-bulk-decide]').forEach(btn=>btn.onclick=()=>{
    const [id,k]=btn.dataset.bulkDecide.split('|'),e=bulk.entries.find(x=>x.id===id);if(!e)return;
    e.decision=k;bulkResults({keepScroll:true});
  });
  if($('bulkPrevTo'))$('bulkPrevTo').onchange=()=>{bulk.prevTo=$('bulkPrevTo').value;bulkResults({keepScroll:true})};
  $('bulkBack').onclick=bulkCheck;
  $('bulkSave').onclick=()=>bulkSave(list,scope);
}
// Full-size phone photos are several MB each as text; a bulk save of many of them in one database write is
// what made Safari fail in 0.20.0. Kept bulk items store the full photo at most 1280 px on its long side.
async function shrinkDataURL(dataUrl,max=1280,quality=0.8){
  if(!dataUrl||!/^data:image\//.test(dataUrl))return dataUrl||null;
  try{
    const img=new Image();img.src=dataUrl;await img.decode();
    const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    if(scale===1&&dataUrl.length<600000)return dataUrl;
    const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);const out=c.toDataURL('image/jpeg',quality);c.width=c.height=0;return out;
  }catch{return null}
}
// 0.73.5 (Nick, 2026-12-12): a saved item keeps ONE small picture (long side 640 px, about 60 KB), not the 1,600 px crop
// plus a 1,280 px screenshot (about 700 KB). Nick's armory held ~260 full photos, 134 MB, inside the saved state: every save,
// undo copy and sync moved all of it, which iPhone Safari did not survive. Nothing needs the big photo after the review: the
// item's text is saved and the photo's fingerprint (imageHash) still finds duplicates.
const PICTURE_SIDE=640,PICTURE_QUALITY=0.7,PICTURE_BYTES=120000;   // data URL length above which a saved photo is shrunk
async function itemPictures(sources){
  for(const src of sources){
    if(!src)continue;
    const small=await shrinkDataURL(typeof src==='function'?await src():src,PICTURE_SIDE,PICTURE_QUALITY);
    if(small)return [small];
  }
  return [];
}
async function bulkSave(list,scope){
  const btn=$('bulkSave');if(btn){if(btn.disabled)return;btn.disabled=true}
  const stateBefore=state;
  try{await bulkSaveRun(list,scope)}
  catch(error){
    // Never fall back to the home screen with nothing saved: keep the results open and say what failed
    state=stateBefore;
    const b2=$('bulkSave');if(b2)b2.disabled=false;
    toast('Bulk save failed, nothing was saved ('+(error?.message||'unknown error')+'). Your photos are still here: tap Save again, or Back to items.');
  }
}
async function bulkSaveRun(list,scope){
  const stateBefore0=state;
  const c0=char();planBulkEquip(list,c0);
  const equipping=list.filter(r=>r.entry.decision==='equip'&&bulkEquip.get(r.entry.id)?.slot);
  const stash=sharedStashItems(state.items,scope),keepers=list.filter(r=>r.entry.decision==='keep'||(r.entry.decision==='equip'&&!equipping.includes(r))),salvaged=list.filter(r=>r.entry.decision==='salvage');
  if(stash.length+keepers.length>STASH_CAPACITY&&!confirm('Keeping '+keepers.length+' items puts the stash over '+STASH_CAPACITY+'. Save anyway?'))return;
  const at=new Date().toISOString(),c=char();
  let tabItems=[...stash],firstTab=null;
  const moveExisting=(r,fields)=>{
    const rec=state.items.find(x=>x.id===r.existing.id);if(!rec)return false;
    rec.originSeason??=rec.season||null;Object.assign(rec,fields,{triage:{tier:r.tier,current:r.current,potential:r.potential,basis:r.basis,general:r.general.score,at},updatedAt:at});
    return rec;
  };
  for(const r of keepers){
    // Items scanned from a tab are already in that tab in game; new items go to the first tab with room
    const e=r.entry,tab=bulk.tab||openTab(tabItems,null);firstTab??=tab;
    const moved=r.existing&&moveExisting(r,{location:'stash',realm:'eternal',season:null,ownerCharacterId:null,stashTab:tab,transferEligibility:'permitted'});
    if(moved){tabItems.push(moved);continue}
    trail('bulk save: photo of '+(r.entry.scan.item?.name||'item'));
    const record={...structuredClone(e.scan.item),images:await itemPictures([e.scan.cropData,()=>bulkFullImage(e)]),imageHash:e.scan.hash||null,rawText:e.scan.ocr?.text||e.scan.item.rawText||null,sourceStatus:'Bulk scanned and reviewed by the user',location:'stash',ownerCharacterId:null,stashTab:tab,realm:scope.realm||null,season:scope.realm==='eternal'?null:scope.season||null,classIds:e.scan.item.classIds||[],
      grade:bulk.merge?{score:r.current??null,potential:r.potential??null,build:r.basis,at}:{score:r.thisBuild?.score??null,potential:r.thisBuild?.potential??null,build:build(c)?.name||null,at},triage:{tier:r.tier,current:r.current,potential:r.potential,basis:r.basis,general:r.general.score,at}};
    state=addItem(state,record);tabItems.push(state.items.at(-1));
  }
  // Equip: the scanned item (or the saved copy it matches) goes on the character in its assigned slot; whatever
  // that slot held goes to the stash (first tab with room) or is marked salvaged, as chosen on the results page
  let equipped=0,takenOff=0;const failed=[];
  for(const r of equipping){
    const e=r.entry,slot=bulkEquip.get(e.id).slot;let itemId=r.duplicate?.id||null;
    if(!itemId){
      const record={...structuredClone(e.scan.item),slot,images:await itemPictures([e.scan.cropData,()=>bulkFullImage(e)]),imageHash:e.scan.hash||null,rawText:e.scan.ocr?.text||e.scan.item.rawText||null,sourceStatus:(bulk.gear?'Scanned from the character’s equipped gear':'Bulk scanned and equipped')+' and reviewed by the user',location:'stash',ownerCharacterId:null,realm:scope.realm||null,season:scope.realm==='eternal'?null:scope.season||null,classIds:e.scan.item.classIds||[],
        grade:{score:r.thisBuild?.score??null,potential:r.thisBuild?.potential??null,build:build(c0)?.name||null,at},triage:{tier:r.tier,current:r.current,potential:r.potential,basis:r.basis,general:r.general.score,at}};
      state=addItem(state,record);itemId=state.items.at(-1).id;
    }
    const before=c0.equipment?.[slot]||null;
    try{
      state=equipItem(state,c0.id,itemId,slot,{previous:bulk.prevTo==='salvaged'?'salvaged':'stash',stashTab:openTab(tabItems,bulk.tab)});
      const worn=state.items.find(i=>i.id===itemId);if(worn)worn.slot=slot;
      if(before&&before!==itemId){takenOff++;const off=state.items.find(i=>i.id===before);if(off?.location==='stash')tabItems.push(off)}
      equipped++;
    }catch(error){
      failed.push((e.scan.item.name||'Item')+': '+error.message);
      const rec=state.items.find(i=>i.id===itemId);if(rec&&!r.duplicate){rec.stashTab=openTab(tabItems,bulk.tab);tabItems.push(rec)}
    }
  }
  const learnedAspects=[];
  for(const r of salvaged){
    const e=r.entry;
    const learned=learnAspect(r.existing||e.scan.item,{at,realm:scope.realm==='eternal'?'eternal':scope.realm==='seasonal'?'seasonal':codexRealm(char())});if(learned)learnedAspects.push(learned.name);
    if(r.existing&&moveExisting(r,{location:'salvaged',ownerCharacterId:null}))continue;
    // Salvaged items are a record only: no photos, so a big clean-up doesn't fill the device's storage
    const record={...structuredClone(e.scan.item),images:[],imageHash:e.scan.hash||null,sourceStatus:'Bulk scanned and reviewed by the user',location:'salvaged',ownerCharacterId:null,realm:scope.realm||null,season:scope.realm==='eternal'?null:scope.season||null,triage:{tier:r.tier,current:r.current,potential:r.potential,basis:r.basis,general:r.general.score,at}};
    state=addItem(state,record);
  }
  const merge=bulk.merge,skipped=list.length-keepers.length-salvaged.length;
  state.history.push({id:crypto.randomUUID(),at,type:'bulk_scan',characterId:merge?null:c?.id||null,note:(merge?'Season-end merge'+(merge.season?' (Season '+merge.season+')':'')+', batch '+merge.batch+': ':bulk.gear?'Equipped gear scan: ':'Bulk scan: ')+(equipped?equipped+' equipped'+(takenOff?' ('+takenOff+' taken off, '+(bulk.prevTo==='salvaged'?'marked salvaged':'to the stash')+')':'')+', ':'')+keepers.length+' kept'+(firstTab?' (tab '+firstTab+')':'')+', '+salvaged.length+' marked salvaged, '+skipped+' skipped'+(learnedAspects.length?'. Codex updated: '+learnedAspects.join(', '):'')});
  trail('bulk save: writing the armory');
  if(!await save()){state=stateBefore0;throw new Error('the browser couldn’t write to storage')}
  trail('bulk save: written, closing');
  if(merge){
    merge.totals.kept+=keepers.length;merge.totals.salvaged+=salvaged.length;merge.totals.skipped+=skipped;
    bulk={entries:[],tab:bulk.tab,reading:false,saved:false,merge:{...merge,batch:merge.batch+1}};
    return mergeBatchDone(keepers.length,salvaged.length,firstTab);
  }
  const gear=bulk.gear,prevTo=bulk.prevTo;
  if(gear){const ch=state.characters.find(x=>x.id===gear.characterId);if(ch){ch.gearSnapshot=at;await save()}}
  bulk.saved=true;bulk=null;
  if(failed.length)toast('Not equipped, kept in the stash instead: '+failed.join('; '));
  if(gear&&gear.fromHub){characterScanDialog(gear.characterId,{done:'gear',equipped,kept:keepers.length});return}
  closeModal();const went=returnToScanOrigin(equipped&&!keepers.length?'dashboard':'inventory');
  if(failed.length)return;
  toast((equipped?'Equipped '+equipped+' on '+(c0?.name||'the character')+(takenOff?' ('+takenOff+' taken off → '+(prevTo==='salvaged'?'salvaged':'stash')+')':'')+'. ':'')+'Kept '+keepers.length+(firstTab?' in tab '+firstTab:'')+', marked '+salvaged.length+' salvaged.'+capacityNote(scope),went!=='inventory'&&keepers.length?openStashAction:null);
}

// After each merge batch: running totals, then the next batch or finish
function mergeBatchDone(kept,salvaged,tab){
  const m=bulk.merge,cap=stashCapacity(sharedStashItems(state.items,MERGE_SCOPE));
  openModal('Batch '+(m.batch-1)+' saved','BULK SCAN · SEASON-END MERGE','<p>Kept '+kept+(tab?' (Eternal tab '+tab+')':'')+', marked '+salvaged+' salvaged.</p>'
    +'<div class="tsummary two"><div class="tier-any"><b>'+m.totals.kept+'</b><small>Kept so far</small></div><div class="tier-salvage"><b>'+m.totals.salvaged+'</b><small>Salvaged so far</small></div></div>'
    +'<p class="small '+(cap.level==='ok'?'muted':'a1')+'">Eternal stash: '+esc(capacityLine(cap))+'.</p>'
    +'<p class="muted">Salvage the items marked Salvage in game, then photograph the next '+BATCH_SIZE+'.</p>'
    +'<div class="toolbar sticky"><button type="button" class="quiet" id="mergeFinish">Finish</button><button type="button" class="primary" id="mergeNext">Scan next batch · up to '+BATCH_SIZE+'</button></div>');
  $('modal').classList.add('wide');
  $('mergeNext').onclick=()=>bulkCapture();
  $('mergeFinish').onclick=mergeFinish;
}
function mergeFinish(){
  const m=bulk?.merge;bulk=null;closeModal();stashPool='eternal';
  const went=returnToScanOrigin('inventory');
  if(m)toast('Merge review: kept '+m.totals.kept+', marked '+m.totals.salvaged+' salvaged over '+(m.batch-1)+' batch'+(m.batch===2?'':'es')+'.'+capacityNote(MERGE_SCOPE),went!=='inventory'&&m.totals.kept?openStashAction:null);
}

// ----- Maxroll extras decoded by the planner engine (src/importers/maxroll-enrich.mjs)
function plannerViewerPath(b,variant){
  if(variant?.planner?.viewerPath)return variant.planner.viewerPath.replace(/^\/viewer\//,'viewer/');
  const id=b?.profileId||variant?.planner?.id;if(!id||!/^[a-zA-Z0-9_-]{4,64}$/.test(id))return null;
  const index=Number(String(variant?.id||'').match(/-(\d+)$/)?.[1]??variant?.order??0);
  return 'viewer/viewer.html?embed=1&src='+encodeURIComponent('https://maxroll.gg/d4/planner/'+id)+'&v='+index;
}
function plannerViewerHtml(b,variant,open=false){
  const path=plannerViewerPath(b,variant);if(!path)return '';
  if(EDITION==='portable')return '<details class="setupsection"><summary>Interactive planner</summary><p class="muted">The graphical Paragon boards and skill tree run in the local server edition.</p></details>';
  return '<details class="setupsection plannerview"'+(open?' open':'')+'><summary>Full planner view · all tabs for this variant</summary><p class="muted">Exact planner layout for <strong>'+esc(variant.name)+'</strong>, read from Maxroll'+(ON_SERVER?' by this computer’s local server':'')+'. <a href="'+esc(path.replace('embed=1&',''))+'" target="_blank" rel="noopener">Open in a new tab</a></p><iframe class="plannerframe" title="Interactive planner for '+esc(variant.name)+'" data-src="'+esc(path)+'" loading="lazy"></iframe></details>';
}
function chipList(list){return '<div class="chiplist">'+list.map(x=>'<span class="chip" title="'+esc(x.text||'')+'">'+esc(x.label)+'</span>').join('')+'</div>'}
function buildExtrasHtml(variant){
  const parts=[],m=variant.mercenaries||{};
  if(variant.skills?.bar?.length)parts.push('<h3>Skill bar</h3>'+chipList(variant.skills.bar.map(s=>({label:s.name}))));
  if(variant.classMechanics?.entries?.length){
    const groups={};for(const e of variant.classMechanics.entries)(groups[e.type]||=[]).push(e);
    parts.push('<h3>Class mechanic</h3>'+Object.entries(groups).map(([type,list])=>'<p><small class="muted">'+esc(type)+'</small></p>'+chipList(list.map(e=>({label:e.name,text:e.text})))).join(''));
  }
  if(m.hired||m.reinforcement)parts.push('<h3>Mercenaries</h3><div class="statrow"><span>Hired</span><span>'+esc(m.hired||'—')+'</span></div><div class="statrow"><span>Reinforcement</span><span>'+esc(m.reinforcement||'—')+'</span></div>'+(m.reinforcementSkill?'<div class="statrow"><span>Reinforcement skill</span><span title="'+esc(m.reinforcementSkill.text||'')+'">'+esc(m.reinforcementSkill.name)+'</span></div>':'')+(m.trigger?'<div class="statrow"><span>Trigger</span><span title="'+esc(m.trigger.text||'')+'">'+esc(m.trigger.name)+'</span></div>':'')+((m.entries||[]).length?chipList(m.entries.map(e=>({label:e.name,text:e.text}))):''));
  if(variant.primeEvilPowers?.entries?.some(e=>e.text))parts.push('<h3>Prime Evil Powers</h3>'+variant.primeEvilPowers.entries.map(e=>'<div class="powerline"><strong>'+esc(e.name)+'</strong> <small class="muted">'+esc(e.kind||'')+(e.rank>1?' · level '+esc(e.rank):'')+'</small><div>'+esc(e.text||'')+'</div></div>').join('')+'<p class="muted">Season '+esc((variant.primeEvilPowers.scope?.seasons||[]).join(', ')||'?')+' system. Availability on your realm still needs review.</p>');
  if(variant.warplans?.trees?.some(t=>t.entries?.length))parts.push('<h3>War Plans</h3>'+variant.warplans.trees.filter(t=>t.entries?.length).map(t=>'<p><small class="muted">'+esc(t.name)+'</small></p>'+chipList(t.entries.map(e=>({label:e.name})))).join(''));
  for(const g of variant.seasonalPowers||[])parts.push('<h3>'+esc(g.system)+(g.season?' <small class="muted">· Season '+esc(g.season)+' system</small>':'')+'</h3>'+chipList(g.powers.map(p=>({label:p.name+(p.level>1?' ('+p.level+')':''),text:p.text}))));
  if(variant.seasonalPowers?.length)parts.push('<p class="muted">'+esc(variant.seasonalPowersNote||'')+'</p>');
  if(variant.rotationPlan?.length)parts.push('<h3>Rotation</h3>'+variant.rotationPlan.map(r=>'<div class="statrow"><span>'+esc(r.name)+'</span><span>'+esc(r.skills.join(' → '))+'</span></div>').join(''));
  if(variant.elixirNames?.length)parts.push('<h3>Elixirs & incense</h3>'+chipList(variant.elixirNames.map(n=>({label:n}))));
  const sets=Object.entries(variant.talisman?.setBonuses||{});
  if(sets.length&&variant.planner)parts.push('<h3>Talisman sets</h3>'+sets.map(([name,s])=>'<div class="powerline"><strong>'+esc(name)+'</strong> <small class="muted">'+esc(s.equipped)+' of '+esc(s.total)+' pieces in the planner</small>'+Object.entries(s).filter(([k])=>/^\d+$/.test(k)).map(([k,v])=>'<div class="'+(Number(k)>s.equipped?'muted':'')+'">('+esc(k)+') '+esc(v)+'</div>').join('')+'</div>').join(''));
  const order=variant.paragon?.allocationOrder?.length?variant.paragon.allocationOrder:variant.paragon?.steps?.[variant.paragon?.activeStep]?.allocationOrder;
  if(order?.length)parts.push('<h3>Paragon allocation order</h3><ol class="ordered">'+order.map(o=>'<li>'+esc(o.boardName)+': '+esc(o.name)+'</li>').join('')+'</ol>');
  return parts.length?'<details class="setupsection"><summary>Build extras · class mechanic, mercenary setup, seasonal powers, rotation, sets</summary><div class="extras">'+parts.join('')+'</div></details>':'';
}
function targetPowerHtml(target){
  return (target.uniquePower?'<p><strong>Unique power:</strong> '+esc(target.uniquePower)+'</p>':'')+(target.aspectText?'<p><strong>'+esc(target.aspect||'Aspect')+':</strong> '+esc(target.aspectText)+'</p>':'')+((target.sockets||[]).some(s=>s.text)?'<p><strong>Sockets:</strong></p><ul class="compactlist">'+target.sockets.map(s=>'<li>'+esc(s.name)+(s.kind?' <small class="muted">'+esc(s.kind)+'</small>':'')+(s.text?' — '+esc(s.text):'')+'</li>').join('')+'</ul>':'');
}

// ----- Visual planner sections on Build Progression
const sectionViews={paragon:'paragon',skills:'skills',mercenaries:'systems'};
function sectionFrame(b,variant,view,eager){
  const base=plannerViewerPath(b,variant);
  if(!base||EDITION==='portable')return '';
  const src=base.replace('embed=1&','embed=1&section='+view+'&');
  return '<iframe class="sectionframe" title="'+esc(variant.name+' '+view)+'" '+(eager?'src':'data-src')+'="'+esc(src)+'"></iframe>';
}
function checklistHtml(assessment,key,extra=''){
  const rows=assessment.requirements.filter(r=>r.section===key),count=s=>rows.filter(r=>r.status===s).length;
  return '<details class="checklist"><summary>Checklist · '+count('met')+' met · '+count('missing')+' needed · '+count('unknown')+' to verify</summary>'+extra+requirementRows(assessment,key)+'</details>';
}
function setupSectionHtml(b,c,selected,key,label){
  const v=selected.variant,open=key==='paragon',frame=sectionViews[key]?sectionFrame(b,v,sectionViews[key],open):'';
  const notes=v[key]?.text?'<details><summary>Guide notes</summary><pre class="pre">'+esc(v[key].text)+'</pre></details>':'';
  let body;
  if(key==='paragon'){
    const recorded='<h3>'+esc(c.name)+' — recorded Paragon</h3>'+boardTable(c.setup?.paragon);
    body=frame?frame+notes+checklistHtml(selected,key,'<h3>Board order &amp; glyphs (guide)</h3>'+boardTable(v.paragon)+recorded)
      :'<div class="modalgrid"><div><h3>Variant Paragon target</h3>'+boardTable(v.paragon)+'</div><div>'+recorded+'</div></div>'+notes+requirementRows(selected,key);
  }else body=frame?frame+notes+checklistHtml(selected,key):notes+requirementRows(selected,key);
  return '<details class="setupsection'+(frame?' withmap':'')+'" '+(open?'open':'')+'><summary>'+esc(label)+' · '+esc(v.coverage?.[key]||'unknown')+'</summary>'+body+'</details>';
}
function sectionStateLabel(status){return ({present:'Included',empty:'Empty in guide',partial:'Needs review','not-provided':'Not supplied','notes-only':'Notes only'})[status]||'Not verified'}
function importVariantPreview(variant){
  const counts={gear:Object.keys(variant.slots||{}).length,skills:variant.skills?.entries?.length||0,paragon:variant.paragon?.boards?.length||0,mercenaries:variant.mercenaries?.hired?1:0,warplans:variant.warplans?.entries?.length||0,primeEvilPowers:variant.primeEvilPowers?.entries?.length||0};
  return '<details class="setupsection"><summary>'+esc(variant.name)+' · '+counts.gear+' items · '+counts.skills+' skill allocations · '+counts.paragon+' boards</summary><div class="importsections">'+Object.entries(setupLabels).map(([key,label])=>'<div class="statrow"><span>'+esc(label)+'</span><span>'+esc(sectionStateLabel(variant.sourceSections?.[key]))+'</span></div>').join('')+'</div><h3>Equipment targets</h3>'+Object.entries(variant.slots||{}).map(([slot,target])=>'<details class="importitem"><summary>'+esc(slotNames[slot]||slot)+' — '+esc(target.name)+'</summary><p class="muted">'+esc(target.rarity||'')+' · Item power '+esc(target.itemPower??'?')+' · Quality '+esc(target.quality??'?')+'</p>'+(target.affixes||[]).map(a=>'<div class="affix aunknown'+(a.alternative?' alt':'')+'"><span>'+esc(a.name)+(a.labelStatus==='internal-identifier'?' <small>(label needs review)</small>':'')+(a.alternative?' <small>(alternative)</small>':'')+'</span><span>'+esc(a.idealValue??'not specified')+(a.greaterAffix?' · GA':'')+(a.masterworkTarget?' · ↑ masterwork':'')+'</span></div>').join('')+'<p>Aspect / power: '+esc(target.aspect||target.powers?.map(p=>p.name).join(' / ')||'Not supplied')+'</p><p>Temper: '+esc(target.temper||'Not supplied')+'</p><p>Sockets: '+esc((target.sockets||[]).map(s=>s.name).join(' / ')||'Not supplied')+'</p>'+targetPowerHtml(target)+'</details>').join('')+'<h3>Skill allocations</h3><div class="sourceallocations">'+(variant.skills?.entries||[]).map(s=>'<div>'+esc(s.name)+' · '+esc(s.rank)+'</div>').join('')+'</div><h3>Paragon</h3>'+boardTable(variant.paragon)+'<p>Hired: '+esc(variant.mercenaries?.hired||'Not supplied')+' · Reinforcement: '+esc(variant.mercenaries?.reinforcement||'Not supplied')+'</p>'+buildExtrasHtml(variant)+(variant.notes?'<details><summary>Guide notes and instructions</summary><pre class="pre">'+esc(variant.notes)+'</pre></details>':'')+'</details>';
}
function guideDialog(existingId=null,prefill=null){
  if(!prefill)guidePrefillVariant=null;
  const existing=state.builds.find(b=>b.id===existingId);let pendingDraft=null,referenceImages=[];
  openModal(existing?'Refresh Saved Build':'Import Build Link','GUIDE → REVIEW → REPOSITORY','<p>Paste a Maxroll guide or planner link: every variant, skill and Paragon allocation imports. For <strong>Icy Veins</strong> or <strong>Mobalytics</strong>, use a saved page (below): those sites block automatic reading. Exported the build with the browser extension? Load its <strong>.json</strong> or <strong>.md</strong> file below.</p><form id="guideForm">'+field('Build guide or planner URL','url',existing?.sourceUrl||existing?.sources?.[0]?.url||'','url')+'<div class="toolbar"><button class="primary" id="fetchGuide" type="submit">Load Build</button></div></form><div id="guideLoading" role="status"></div><details class="sectionbox" id="savedPageBox"><summary>Icy Veins or Mobalytics: import a saved page</summary><ol class="steps"><li>On a computer, open the guide in your browser. On Icy Veins, pick the tab you want first (Starter, Endgame…).</li><li>Save it: <strong>File → Save Page As…</strong> (Windows: Ctrl+S, Mac: ⌘S), format “Web Page, Complete” or “HTML Only”.</li><li>Choose the saved <code>.html</code> file here. It is read on this device only.</li></ol><label class="field"><span class="fieldlabel">Saved guide page</span><input id="guideFile" type="file" accept=".html,.htm,text/html"></label></details><details class="sectionbox" id="extFileBox"><summary>Load a file from the browser extension (.json or .md)</summary><p>Use this when a Maxroll guide has no “Open in Planner” link. The <strong>.json</strong> file imports every variant, skill and Paragon board on its own; the <strong>.md</strong> file imports through the planner link inside it.</p><label class="field"><span class="fieldlabel">Exported build file</span><input id="extFile" type="file"></label><p class="muted">On iPhone, tap <strong>Choose File</strong>, then <strong>Choose File</strong> again in the menu to pick it from the Files app. Or paste the file’s contents:</p><label class="field"><span class="fieldlabel">Exported build text</span><textarea id="extText" rows="4" placeholder="Paste the .json or .md contents"></textarea></label><div class="toolbar"><button class="secondary" id="extPaste" type="button">Import Pasted Export</button></div></details><div id="guideReview"></div><details class="sectionbox"><summary>Use pasted text or a screenshot instead</summary><label class="field"><span class="fieldlabel">Guide text</span><textarea id="guideText" placeholder="Paste available guide sections"></textarea></label><label class="field"><span class="fieldlabel">Guide screenshot</span><input id="guideImage" type="file" accept="image/*"></label><div class="toolbar"><button class="secondary" id="ocrGuide" type="button">Read Screenshot</button><button class="secondary" id="reviewGuide" type="button">Review Pasted Text</button></div></details>');
  const showReview=draft=>{
    pendingDraft=structuredClone(draft);pendingDraft.referenceImages=[...(draft.referenceImages||[]),...referenceImages];
    const variants=draft.variants||[],owner=char(),compatible=state.characters.filter(c=>!draft.classId||c.classId===draft.classId),selectedOwner=existing?.characterId||compatible.find(c=>c.id===owner?.id)?.id||compatible[0]?.id||'';
    const oldName=existing?.variants?.find(v=>v.id===existing.activeVariantId)?.name||guidePrefillVariant,selectedPhase=variants.find(v=>v.name===oldName)?.id||draft.activeVariantId||variants[0]?.id||'';
    const changes=existing?diffBuild(existing,draft):[];
    $('guideReview').innerHTML='<section class="sectionbox"><div class="eyebrow">IMPORT REVIEW</div><h2>'+esc(draft.name||draft.title||'Imported build')+'</h2><p>'+esc(classLabel(draft.classId))+' · Season '+esc(draft.season||'unspecified')+' · '+esc(draft.provider||'text import')+'</p><p class="muted">Author: '+esc(draft.author||'Not supplied')+' · Profile updated: '+esc(draft.sourceUpdatedAt||'Not supplied')+' · Game data version: '+esc(draft.gameDataVersion||'Not supplied')+'</p><div class="notice">Review the supplied targets before saving. A missing section means the guide did not supply it; it does not prove the system is unavailable. Gear, skills and Paragon gaps remain unresolved. Planner numbers can include upgrades and bonuses.</div>'+(draft.importWarnings?.length?'<details><summary>'+draft.importWarnings.length+' source notes / unresolved fields</summary><ul>'+draft.importWarnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul></details>':'')+(existing?'<p>'+changes.length+' changed sections detected. Saving preserves the previous build in history.</p>':'')+'<form id="importReviewForm">'+field('Saved build name','name',draft.name||draft.title||'')+select('Character','characterId',[...compatible.map(c=>({value:c.id,label:c.name+' · '+poolLabel(c)})),{value:'__new',label:'+ New '+classLabel(draft.classId||'unknown')+' character'}],selectedOwner||'__new')+'<div id="newCharacterBox"'+(compatible.length?' hidden':'')+'>'+field('New character name','newCharacterName','')+'</div>'+field('Source season','season',draft.season||'')+field('Guide patch (if specified)','patch',draft.patch||'')+(variants.length?select('Variant to use','variantId',variants.map(v=>({value:v.id,label:v.name})),selectedPhase):'')+'<div class="toolbar"><label><input type="checkbox" id="activateImported" name="activate"> Use this build on the selected character after saving</label></div><label class="field"><span><input id="reviewedImported" type="checkbox" name="reviewed"> I reviewed the imported information and its missing or unresolved sections.</span></label><div class="toolbar"><button class="primary" id="approveGuide" type="submit" disabled>'+(existing?'Save Reviewed Update':'Save Reviewed Build')+'</button></div></form><div class="importvariants">'+(variants.length?variants.map(importVariantPreview).join(''):'<p>Detected '+Object.keys(draft.slots||{}).length+' equipment targets. This source has no structured variant profiles.</p><details><summary>Extracted fields</summary><pre class="pre">'+esc(JSON.stringify({slots:draft.slots,skills:draft.skills,paragon:draft.paragon,mercenaries:draft.mercenaries,warplans:draft.warplans,primeEvilPowers:draft.primeEvilPowers},null,2))+'</pre></details>')+'</div><details id="advancedImport"><summary>Advanced: correct structured import data</summary><button type="button" class="quiet" id="editImportJson">Open Data Editor</button><div id="importJsonEditor"></div></details></section>';
    $('reviewedImported').onchange=()=>{$('approveGuide').disabled=!$('reviewedImported').checked||!$('importReviewForm').elements.characterId.value};
    $('importReviewForm').elements.characterId.onchange=e=>{$('newCharacterBox').hidden=e.target.value!=='__new'};
    $('editImportJson').onclick=()=>{$('importJsonEditor').innerHTML='<label class="field"><span class="fieldlabel">Structured build data</span><textarea id="guideJson" rows="15"></textarea></label>';$('guideJson').value=JSON.stringify(pendingDraft,null,2);$('editImportJson').disabled=true};
    $('importReviewForm').onsubmit=async e=>{e.preventDefault();try{
      if(!$('reviewedImported').checked)throw new Error('Review the import before saving.');
      const fields=new FormData(e.target),reviewed=$('guideJson')?JSON.parse($('guideJson').value):structuredClone(pendingDraft);
      reviewed.name=String(fields.get('name')).trim();reviewed.season=String(fields.get('season')).trim()||null;reviewed.patch=String(fields.get('patch')).trim()||null;
      let characterId=String(fields.get('characterId'));const variantId=fields.get('variantId')||null;
      if(characterId==='__new'){const name=String(fields.get('newCharacterName')||'').trim();if(!name)throw new Error('Name the new character (it can be changed later).');state=createCharacter(state,{name,classId:reviewed.classId||draft.classId||'unknown',realm:reviewed.season?'seasonal':'eternal',season:reviewed.season||null});characterId=state.characters.at(-1).id}
      state=commitBuildImport(state,characterId,reviewed,{existingId,variantId,reviewed:true,activate:fields.has('activate')});
      selectedId=characterId;const saved=existingId?state.builds.find(b=>b.id===existingId):state.builds.at(-1);progressionBuildId=saved.id;progressionVariantId=saved.activeVariantId;
      for(const v of saved.variants||[])for(const slot of Object.keys(v.slots||{}))slotNames[slot]??=slot.replaceAll('_',' ');
      await save();closeModal();view=saved.variants?.length?'progression':'builds';render();toast('Build saved. Current equipment and allocations were preserved.');
    }catch(error){toast('Import review: '+error.message)}};
  };
  const load=async plannerUrl=>{
    const url=$('guideForm').elements.url.value.trim();if(!url){toast('Paste a build URL first.');return}
    if(/(^|\/\/|\.)(icy-veins\.com|mobalytics\.gg)\//i.test(url)){$('guideLoading').innerHTML='<div class="notice">Icy Veins and Mobalytics block automatic reading. Save the guide page from your browser and choose the file under “import a saved page”.</div>';$('savedPageBox').open=true;return}
    if(EDITION==='portable'){$('guideLoading').innerHTML='<div class="notice">Automatic link importing runs in the local server and web editions.</div>';return}
    $('fetchGuide').disabled=true;$('guideLoading').textContent='Reading the guide, variants and game definitions…';
    try{
      const result=await importBuildLink(url,plannerUrl);
      if(result.draft){$('guideLoading').textContent='Source loaded. Review the details below.';if(result.text)$('guideText').value=result.text;result.draft.importWarnings=[...(result.draft.importWarnings||[]),...(result.warnings||[]).filter(w=>!result.draft.importWarnings?.includes(w))];showReview(result.draft)}
      else{
        $('extFileBox').open=true;
        $('guideLoading').innerHTML='<div class="notice">'+esc(result.warnings?.join(' ')||'Choose a planner link.')+' No planner link in the guide? Load the file the browser extension exported, under “Load a file from the browser extension”.</div>'+(result.plannerCandidates?.length?select('Planner linked by this guide','plannerChoice',result.plannerCandidates.map(id=>({value:'https://maxroll.gg/d4/planner/'+id,label:'Planner '+id})),null):field('Planner link from this guide','plannerChoice','','url'))+'<button class="secondary" id="loadPlannerChoice">Load Selected Planner</button>';
        $('loadPlannerChoice').onclick=()=>load($('guideLoading').querySelector('[name="plannerChoice"]').value.trim());
      }
    }catch(error){$('guideLoading').innerHTML='<div class="notice">Could not retrieve this build: '+esc(error.message)+'. Try the direct planner URL or the text/screenshot option below.</div>'}
    finally{$('fetchGuide').disabled=false}
  };
  $('guideForm').onsubmit=e=>{e.preventDefault();load()};
  if(prefill?.url){$('guideForm').elements.url.value=prefill.url;$('guideLoading').innerHTML='<div class="notice">Opening a shared build from Maxroll…</div>';load()}
  $('guideFile').onchange=async()=>{
    const file=$('guideFile').files[0];if(!file)return;
    try{
      if(file.size>40_000_000)throw new Error('That file is too large to be a saved guide page.');
      const draft=importSavedGuide(await file.text());
      $('guideLoading').innerHTML='<div class="notice">Read '+esc(draft.provider==='icy-veins'?'Icy Veins':'Mobalytics')+' page “'+esc(draft.title)+'”. Review the details below.</div>';
      if(!$('guideForm').elements.url.value)$('guideForm').elements.url.value=draft.url||'';
      showReview(draft);
    }catch(error){$('guideLoading').innerHTML='<div class="notice">'+esc(error.message)+'</div>'}
  };
  const importExport=async(text,label)=>{
    let info;try{info=readExtensionExport(text)}catch(error){$('guideLoading').innerHTML='<div class="notice">'+esc(error.message)+'</div>';return}
    const urlField=$('guideForm').elements.url;if(!urlField.value.trim())urlField.value=info.guideUrl||info.plannerUrl||'';
    const name=info.title||label||'the exported build';
    if(info.profile&&EDITION!=='portable'){
      $('guideLoading').textContent='Reading “'+name+'” and the game definitions…';
      try{
        const draft=await importExportedProfile(info.profile,info.guideUrl||info.plannerUrl);
        draft.author??=info.author;
        $('guideLoading').innerHTML='<div class="notice">Read the extension export “'+esc(name)+'”: '+draft.variants.length+' variant'+(draft.variants.length===1?'':'s')+'. Review the details below.</div>';
        $('extFileBox').open=false;showReview(draft);return;
      }catch(error){if(!info.plannerUrl){$('guideLoading').innerHTML='<div class="notice">Could not read the exported build: '+esc(error.message)+'</div>';return}}
    }
    if(info.plannerUrl&&EDITION!=='portable'){await load(info.plannerUrl);return}
    if(info.text){const extracted=parseGuideText(info.text,info.guideUrl);$('guideLoading').innerHTML='<div class="notice">'+(EDITION==='portable'?'The portable edition reads the file’s text only; skills and Paragon import in the server and web editions.':'This file has no planner link, so only its text was read.')+'</div>';showReview(stageGuideImport({...extracted,url:info.guideUrl,title:info.title||extracted.title}));return}
    $('guideLoading').innerHTML='<div class="notice">Exported .json files import in the local server and web editions. In the portable edition, use the .md file.</div>';
  };
  $('extFile').onchange=async()=>{const file=$('extFile').files[0];if(!file)return;if(file.size>20_000_000){$('guideLoading').innerHTML='<div class="notice">That file is too large to be an exported build.</div>';return}const text=await file.text();if(!isExtensionExport(text)){$('guideLoading').innerHTML='<div class="notice">“'+esc(file.name)+'” isn’t a build exported by the browser extension. Choose the .json or .md file it saved.</div>';return}await importExport(text,file.name.replace(/\.(json|md|txt)$/i,''))};
  $('extPaste').onclick=()=>{const text=$('extText').value;if(!text.trim()){toast('Paste the exported .json or .md contents first.');return}if(!isExtensionExport(text)){toast('That text isn’t a build exported by the browser extension.');return}importExport(text)};
  $('reviewGuide').onclick=()=>{const text=$('guideText').value;if(!text.trim()){toast('Paste or recognize guide text first.');return}if(isExtensionExport(text)){importExport(text);return}const url=$('guideForm').elements.url.value.trim()||null,extracted=parseGuideText(text,url);showReview(stageGuideImport({...extracted,url,title:extracted.title}))};
  $('ocrGuide').onclick=async()=>{const image=$('guideImage').files[0];if(!image){toast('Choose a screenshot first.');return}if(EDITION==='portable'){toast('Screenshot reading runs in the local server and web editions.');return}try{const result=await recognizeFile(image);result.text=result.fullText||result.text;referenceImages.push(await readAsDataURL(image));$('guideText').value+=($('guideText').value?'\n':'')+result.text;toast('Screenshot text added for review.')}catch(error){toast('Screenshot reading failed: '+error.message)}};
}

/** Extension .json exports: the local server decodes them; the web edition reads Maxroll's game data directly. */
async function importExportedProfile(profile,url){
  if(ON_SERVER){
    const response=await fetch('api/import-export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile,url})}),result=await response.json();
    if(!response.ok)throw new Error(result.error||'Import request failed');
    return result.draft;
  }
  const {draftFromExportedProfile,freshGameDataUrl}=await import('./src/maxroll-retrieve.mjs');
  const readDefinition=async u=>{const r=await fetch(freshGameDataUrl(u));if(!r.ok)throw new Error('HTTP '+r.status+' reading game data');return {text:await r.text(),contentType:r.headers.get('content-type')||'',retrievedAt:new Date().toISOString()}};
  return draftFromExportedProfile(profile,{readDefinition,url});
}
/** Build links: the local server reads them; the web edition reads Maxroll's planner API directly. */
async function importBuildLink(url,plannerUrl){
  if(ON_SERVER){
    const response=await fetch('api/import-guide',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url,plannerUrl})}),result=await response.json();
    if(!response.ok)throw new Error(result.error||'Import request failed');
    return result;
  }
  const {retrieveMaxroll,freshGameDataUrl}=await import('./src/maxroll-retrieve.mjs');
  const readPublic=async u=>{const r=await fetch(freshGameDataUrl(u));if(!r.ok)throw new Error('HTTP '+r.status+' from '+new URL(u).hostname);return {text:await r.text(),contentType:r.headers.get('content-type')||'',retrievedAt:new Date().toISOString()}};
  let href;try{href=new URL(url).href}catch{throw new Error('Paste a full https:// link.')}
  const result=await retrieveMaxroll(href,{readPublic,plannerUrl,guideUnavailable:'Maxroll doesn’t let other websites read its guide pages, so the web edition needs the build’s planner link: in the guide, tap the planner link (“Open in Planner”) and paste that address here or below. Planner links import every variant.'});
  if(!result)throw new Error('The web edition reads Maxroll links directly. For Icy Veins or Mobalytics, import a saved page; for other sites, paste the guide text below.');
  return result;
}
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.data?.type!=='d4bv-height')return;
  for(const frame of document.querySelectorAll('iframe.sectionframe,iframe.plannerframe'))if(frame.contentWindow===event.source)frame.style.height=Math.min(Math.max(Number(event.data.height)||0,240),6000)+'px';
});
document.addEventListener('toggle',event=>{const frame=event.target.open&&event.target.querySelector?.('iframe[data-src]');if(frame&&!frame.getAttribute('src'))frame.setAttribute('src',frame.dataset.src)},true);
document.addEventListener('click',async event=>{
  const nav=event.target.closest('[data-view]');
  if(nav){view=nav.dataset.view;stashSelect.clear();nav.closest('details')?.removeAttribute('open');setMenuOpen(false);render();$('main').focus({preventScroll:true});scrollTo(0,0);return}
  const button=event.target.closest('[data-action]');if(!button)return;
  const action=button.dataset.action,id=button.dataset.id,slot=button.dataset.slot;
  try{
    if(action==='arm-select'){
      armSel={char:char()?.id,key:id};rememberSel();setMenuOpen(false);
      if(view!=='dashboard'){view='dashboard';render();scrollTo(0,0)}else render();
      [...document.querySelectorAll('[data-action="arm-select"][data-id="'+CSS.escape(id)+'"]')].find(el=>el.offsetParent)?.focus({preventScroll:true});
      // Inspector sits below the slots when the screen is narrow: bring it into view
      const ins=$('armInspector');if(ins&&matchMedia('(max-width:1250px)').matches)ins.scrollIntoView({block:'start',behavior:'smooth'});
      return;
    }
    if(action==='open-stash'){view='inventory';render();scrollTo(0,0);return}
    if(action==='dash-tab'){dashTab=id;rememberDash();render();const bar=document.querySelector('.dashtabs'),four=document.querySelector('.dash .four');if(bar&&four){const top=four.getBoundingClientRect().top+scrollY-bar.offsetHeight-($('menuBtn').closest('.topbar')?.offsetHeight||0);if(scrollY>top)scrollTo(0,top)}return}
    if(action==='keep-swap'){const [cid,s]=id.split('|');await keepChoice('swap',s,cid);return}
    if(action==='keep-slot'){await keepChoice('keep',id);return}
    if(action==='unkeep'){const r=(state.keptChoices||[]).find(x=>x.id===id);state=kcRemove(state,id);await save();render();toast('Suggestions for '+(slotNames[r?.slot]||'this slot')+' are back.');return}
    if(action==='need-filter'){needFilter=id;rememberDash();render();return}
    if(action==='upgrade-by'){upgradeBy=id==='potential'?'potential':'current';try{localStorage.setItem('armory-upgrade-by',upgradeBy)}catch{}render();return}
    if(action==='fit-toggle'){const strip=button.closest('.fitstrip'),open=strip.classList.toggle('open');button.setAttribute('aria-expanded',open);button.textContent=open?'Hide':'Why?';return}
    if(action==='open-progression'){progressionBuildId=id;progressionVariantId=null;view='progression';render()}
    else if(action==='inspect-variant'){[progressionBuildId,progressionVariantId]=id.split('::');view='progression';render()}
    else if(action==='use-variant'){const [bid,vid]=id.split('::'),b=state.builds.find(b=>b.id===bid);state=activateVariant(state,b.characterId,bid,vid);selectedId=b.characterId;progressionBuildId=bid;progressionVariantId=vid;await save();render();toast('Variant target changed. Actual equipment and allocations are unchanged.')}
    else if(action==='edit-variant'){const [bid,vid]=id.split('::');variantEditor(bid,vid)}
    else if(action==='edit-variant-gear'){const [bid,vid]=id.split('::');buildEditor(bid,vid)}
    else if(action==='new-variant')variantEditor(id);
    else if(action==='edit-current-setup')currentSetupEditor(id);
    else if(action==='archive-build'){const b=state.builds.find(b=>b.id===id);b.archived=!b.archived;state.history.push({id:crypto.randomUUID(),at:new Date().toISOString(),type:b.archived?'build_archived':'build_restored',buildId:id,characterId:b.characterId});await save();render()}
    else if(action==='open-character'){selectedId=id;stashPool=null;view='dashboard';render()}
    else if(action==='open-seasons'){view='seasons';render()}
    else if(action==='rollover-season')rolloverDialog(id);
    else if(action==='merge-review')mergeDialog(id||null);
    else if(action==='review-withdrawal')withdrawalDialog(id);
    else if(action==='create-character'||action==='edit-character')characterForm(action==='create-character'?null:id);
    else if(action==='duplicate-character'){state=duplicateCharacter(state,id);await save();render();toast('Character duplicated with saved builds.')}
    else if(action==='archive-character'){const c=state.characters.find(x=>x.id===id);state=archiveCharacter(state,id,!c.archived);await save();render()}
    else if(action==='delete-character'){const c=state.characters.find(x=>x.id===id);if(confirm('Delete '+c.name+'? A backup is recommended first.')){state=deleteCharacter(state,id);if(selectedId===id)selectedId=state.characters[0]?.id||null;await save();render()}}
    else if(action==='edit-stats')statsForm();
    else if(action==='set-seal')sealForm(id);
    else if(action==='horadric-rule')horadricRuleForm();
    else if(action==='set-hands')handsForm(id);
    else if(action==='scan-stats')sheetScanDialog();
    else if(action==='scan-character'){if(EDITION==='portable')toast('Scanning the character runs in the local server and web editions. Use Edit Stats here.');else characterScanDialog(id)}
    else if(action==='scan-gear')gearScanDialog(id);
    else if(action==='switch-build')switchBuildForm();
    else if(action==='scan-item')scanDialog();
    else if(action==='bulk-scan')bulkDialog();
    else if(action==='stash-type-toggle'||action==='queue-toggle')toggleStashType(id);
    else if(action==='stash-fold-all')foldAllStash(id,sharedStashItems(state.items,selectedStash()));
    else if(action==='stash-sort-dir'){setStashSort({key:stashSort.key,dir:stashSort.dir==='asc'?'desc':'asc'})}
    else if(action==='stash-tab'){
      stashTabFilter=id==='all'?null:Number(id);render();
      requestAnimationFrame(()=>document.querySelector('.captab.on')?.scrollIntoView({block:'nearest',inline:'nearest'}));
    }
    else if(action==='rescan-item')scanDialog(id);
    else if(action==='craft-step'){const [iid,ix]=id.split('|');craftRecordDialog(iid,Number(ix))}
    else if(action==='mark-enchanted')markEnchantedDialog(id);
    else if(action==='uncheck-craft'){const at=state.items.findIndex(i=>i.id===id);try{const r=uncheckCraft(state.items[at],button.dataset.entry);state.items[at]=r.item;await save();itemDetail(id);render();toast(r.undone.length>1?r.undone.join(', ')+' unticked (they built on each other).':r.undone[0]+' unticked.')}catch(err){toast(err.message)}}
    else if(action==='undo-craft'){const at=state.items.findIndex(i=>i.id===id);try{const label=state.items[at].craftLog?.[0]?.label;state.items[at]=undoLastCraft(state.items[at]);await save();itemDetail(id);render();toast((label||'Entry')+' undone.')}catch(err){toast(err.message)}}
    else if(action==='revert-item'){const it=state.items.find(i=>i.id===id);state=revertItemUpgrade(state,id);await save();itemDetail(id);render();toast(it.name+' is back to the version before its last update.')}
    else if(action==='remove-item')await removeWithUndo([id]);
    else if(action==='toggle-favorite')toggleFavorite(id);
    else if(action==='close-modal')closeModal();
    else if(action==='tidy-stash'){tidyPick=null;tidyDialog()}
    else if(action==='tidy-keep'){const it=state.items.find(x=>x.id===id);if(it){it.favorite=true;tidyPick?.delete(id);await save();tidyDialog();render()}}
    else if(action==='tidy-all'){const all=tidyCandidates().rows.map(r=>r.item.id);tidyPick=tidyPick&&tidyPick.size===all.length?new Set():new Set(all);tidyDialog()}
    else if(action==='tidy-remove'){const ids=[...(tidyPick||[])];tidyPick=null;if(ids.length)await removeWithUndo(ids)}
    else if(action==='charm-stash')await stashCharm(id);
    else if(action==='charm-equip')await equipCharm(id);
    else if(action==='apply-charm-plan')await applyCharmPlan();
    else if(action==='stash-select-all'){for(const id of stashVisible)stashSelect.add(id);updateSelectBar()}
    else if(action==='stash-select-clear'){stashSelect.clear();updateSelectBar()}
    else if(action==='stash-remove-selected'){if(stashSelect.size)await removeWithUndo([...stashSelect])}
    else if(action==='restore-removed'){const entry=(state.removedItems||[]).find(r=>r.item.id===id);if(entry){state=restoreItems(state,[entry]);await save();render();toast(entry.item.name+' restored.')}}
    else if(action==='purge-removed'){if(confirm('Forget the recently removed items? They can’t be restored after this.')){state=purgeRemoved(state);await save();render()}}
    else if(action==='compare-item')compareSavedItem(id);
    else if(action==='equip-pick')equipPickDialog(id);
    else if(action==='equip-on')await equipOn(id);
    else if(action==='keep-as-is'){closeModal();toast('Nothing changed.')}
    else if(action==='compare-ring'){const [itemId,slot]=id.split('|');const m=$('modal'),top=m?.scrollTop;compareSavedItem(itemId,slot);if(m)m.scrollTop=top}
    else if(action==='equip-saved'){const [itemId,slotPick]=id.split('|');const item=state.items.find(i=>i.id===itemId),slot=slotPick||item.slot;if(!char())throw new Error('Select a character first');state=equipItem(state,char().id,itemId,slot);const moved=state.items.find(i=>i.id===itemId);if(moved&&slotGroup(slot))moved.slot=slot;await save();closeModal();view='dashboard';render()}
    else if(action==='stash-saved'||action==='ignore-saved'){
      const item=state.items.find(i=>i.id===id);
      if(item.location==='withdrawal')throw new Error('Use Season Rollover & Withdrawals to review and transfer this item');
      for(const c of state.characters)for(const [slot,itemId] of Object.entries(c.equipment))if(itemId===id)delete c.equipment[slot];
      item.location=action==='stash-saved'?'stash':'ignored';item.ownerCharacterId=null;
      state.history.push({id:crypto.randomUUID(),at:new Date().toISOString(),type:'item_'+item.location,itemId:id,note:item.name});
      await save();closeModal();render();
    }
    else if(action==='item-detail')itemDetail(id,slot);
    else if(action==='queue-detail')queueDetail(id);
    else if(action==='complete-queue'){const q=build()?.priorityQueue?.find(x=>x.id===id);if(q){q.status='completed';await save();closeModal();render()}}
    else if(action==='edit-item')itemEditor(id);
    else if(action==='create-build')buildEditor();
    else if(action==='edit-build')buildEditor(id);
    else if(action==='refresh-build')guideDialog(id);
    else if(action==='import-guide')guideDialog();
    else if(action==='what-changed')whatChangedDialog(id);
    else if(action==='share-character')shareDialog(id);
    else if(action==='whats-new'){if(pendingUpdate)whatsNewDialog(pendingUpdate.entries,'What’s new in '+pendingUpdate.version)}
    else if(action==='stash-compare'){const [itemId,s]=id.split('|');compareSavedItem(itemId,slotGroup(s)?s:undefined)}
    else if(action==='activate-build'){const b=state.builds.find(x=>x.id===id);selectedId=b.characterId;state=switchBuild(state,selectedId,id);view='dashboard';await save();render()}
  }catch(error){toast(error.message)}
});
$('modalClose').onclick=()=>{if(bulkCam)closeBulkCamera();else closeModal()};
// 0.63.0: tapping outside the popup (on the dark backdrop) closes it like ✕; the bulk-scan camera is excluded
let modalDown=null;
$('modal').addEventListener('pointerdown',e=>{modalDown=e.target===$('modal')?{x:e.clientX,y:e.clientY}:null});
$('modal').addEventListener('click',e=>{
  if(e.target!==$('modal'))return;
  const down=modalDown;modalDown=null;
  if(shouldCloseOnBackdrop({rect:$('modal').getBoundingClientRect(),down,up:{x:e.clientX,y:e.clientY},cameraOpen:!!bulkCam||$('modal').classList.contains('camactive')}))closeModal();
});
$('syncBtn').onclick=()=>{setMenuOpen(false);syncDialog()};
$('modal').addEventListener('close',()=>{if(renderAfterModal){renderAfterModal=false;render()}});
function setMenuOpen(open){$('navigationRail').classList.toggle('open',open);document.body.classList.toggle('menuopen',open);$('menuBtn').setAttribute('aria-expanded',String(open))}
$('menuBtn').onclick=()=>setMenuOpen($('menuBtn').getAttribute('aria-expanded')!=='true');
$('menuBackdrop').onclick=()=>{setMenuOpen(false);$('menuBtn').focus()};
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('modal').open&&$('menuBtn').getAttribute('aria-expanded')==='true'){setMenuOpen(false);$('menuBtn').focus()}});
$('scanBtn').onclick=scanDialog;$('importGuideBtn').onclick=()=>guideDialog();
$('backupBtn').onclick=()=>{setMenuOpen(false);backupDialog()};
$('restoreBtn').onclick=()=>$('restoreFile').click();
$('restoreFile').onchange=async()=>{const file=$('restoreFile').files[0];if(!file)return;try{await importAnyFile(file)}catch(error){toast('Import failed: '+error.message)}finally{$('restoreFile').value=''}};
// Search boxes re-render the page; the stash one waits for a pause in typing (it scores every item per render).
let searchTimer=null;
function rerenderSearch(id){const el=$(id);const pos=el?.selectionStart??null;render();const input=$(id);if(input){input.focus();if(pos!=null)input.setSelectionRange(pos,pos)}}
document.addEventListener('input',event=>{const id=event.target.id;if(id==='homeSearch'){homeSearch=event.target.value;rerenderSearch(id)}else if(id==='stashSearch'){stashSearch=event.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(view==='inventory')rerenderSearch(id)},180)}});
document.addEventListener('change',event=>{
  const pick=event.target.dataset?.stashPick;
  if(event.target.id==='selTab'&&stashSelect.size&&event.target.value){moveToTab([...stashSelect],Number(event.target.value));return}
  const tp=event.target.dataset?.tidyPick;if(tp&&tidyPick){if(event.target.checked)tidyPick.add(tp);else tidyPick.delete(tp);const rm=$('tidyRemove');if(rm){rm.disabled=!tidyPick.size;rm.textContent='Remove '+tidyPick.size}return}
  if(pick){if(event.target.checked)stashSelect.add(pick);else stashSelect.delete(pick);updateSelectBar();return}
  const gp=event.target.dataset?.stashPickGroup;
  if(gp){for(const id of gp.split(' ').filter(Boolean)){if(event.target.checked)stashSelect.add(id);else stashSelect.delete(id)}updateSelectBar();return}
  if(event.target.id==='stashScrapOnly'){stashScrapOnly=event.target.checked;try{localStorage.setItem('sanctuaryArmory.stashScrapOnly',stashScrapOnly?'1':'0')}catch{}render();return}
  if(event.target.id==='stashByType'){setStashGroup({type:event.target.checked});return}
  if(event.target.id==='stashByName'){setStashGroup({name:event.target.checked});return}if(event.target.dataset.codex){state.codex=setCodexUnlocked(state.codex||[],{name:event.target.dataset.codex,characterId:char()?.id,unlocked:event.target.checked,realm:codexRealm(char()),characters:state.characters});save();render()}if(event.target.id==='stashPool'){stashPool=event.target.value;render()}if(event.target.id==='stashSort'){const k=event.target.value;setStashSort({key:k,dir:'desc'})}if(event.target.id==='homeFilter'){homeFilter=event.target.value;render()}if(event.target.id==='homeSort'){homeSort=event.target.value;render()}if(event.target.id==='showArchived'){showArchived=event.target.checked;render()}});
// Version shown bottom-left. The server reports its own version; a mismatch means an old server is still
// running or the browser kept an old page.
function showDataFreshness(){
  const el=$('dataFresh');if(!el||!itemCatalog)return;
  const f=dataFreshness({catalog:itemCatalog,rules:SEASON_RULES});
  el.textContent='Item data '+(f.catalog?.version||'?')+(f.catalog?.builtAt?' · '+shortDate(f.catalog.builtAt.slice(0,10)):'')+' · season facts '+shortDate(SEASON_RULES.updated);
  el.classList.toggle('stale',Boolean(f.catalog?.stale));
}
async function showVersion(){
  const el=$('appVersion');if(!el)return;
  el.textContent='Version '+APP_VERSION+(EDITION==='portable'?' · portable':ON_WEB?' · web':'');
  if(!ON_SERVER)return;
  try{
    const server=(await (await fetch('api/version',{cache:'no-store'})).json()).version;
    if(server&&server!==APP_VERSION){el.classList.add('mismatch');el.textContent='Page '+APP_VERSION+' · server '+server;toast('Version mismatch: this page is '+APP_VERSION+' but the running server is '+server+'. Stop the old server, start the new folder, then reload.')}
  }catch{el.classList.add('mismatch');el.textContent='Version '+APP_VERSION+' · server version unknown (restart the server from this folder)'}
}
async function init(){
  showVersion();loadCatalog();loadSlotArt();
  try{const t=JSON.parse(localStorage.getItem(TRAIL_KEY)||'null');if(t?.open&&Date.now()-t.at<30*60000)setTimeout(()=>showFault('The app closed by itself last time ('+t.v+')','It was at: '+t.step+'. Tell Claude this line.'),1500);trail('start')}catch{}
  // A failed read must never look like a new install: retry, and if it still fails, write nothing.
  const read=await retryRead(()=>dbGet());
  const recovery=read.ok?await retryRead(()=>dbGet(RECOVERY_KEY)).then(r=>r.ok?r.value||null:null):null;
  recoveryHasData=!isEmptyArmory(recovery);
  const start=startupDecision(read,recovery);
  if(start.action==='locked'){storageLocked=true;showStorageLocked(start.error);return}
  const seed=await (await fetch(ON_WEB?'data/seed-web.json':'src/data/seed.json')).json();initialSeed=seed;
  let offerRestore=null;
  if(start.action==='seed'){state=seed;await save()}
  else if(start.action==='offer-restore'){state=start.state||structuredClone(seed);offerRestore=start.recovery}
  else state=start.state;
  if(start.action==='use')scheduleRecoveryCopy(1500);
  if(start.action!=='seed'&&!state.affixPlanRevision){
    for(const b of state.builds||[]){
      const initial=seed.builds.find(x=>x.id===b.id);if(!initial)continue;
      for(const [slot,target] of Object.entries(b.slots||{})){
        const source=initial.slots[slot];if(!source)continue;
        for(const key of ['affixSlots','greaterAffixPriority','masterworkPriority','masterworkNote','upgradeNote'])target[key]??=source[key];
        if(!target.affixes?.some(a=>a.primary!==undefined))target.affixes=source.affixes;
      }
    }
    state.craftingRules??=seed.craftingRules;state.affixPlanRevision=1;await save();
  }
  state.history||=[];state.items||=[];state.builds||=[];state.characters||=[];
  // 0.52.3: history entries kept whole photos and whole builds (28 MB armory, 22 MB of it history); keep what happened, drop the copies
  {const t=trimHistory(state.history);if(t.changed){state.history=t.history;await save()}}
  // 0.80.0: an item a character wears must say so. Fixes only location/owner (the equipment map is the authority), records what
  // each one said before in history, and never removes anything; several wearers or a missing item are left alone.
  {const r=reconcileEquipment(state);if(r.fixed.length){state=r.state;state.history=[...(state.history||[]),{id:'equip-fix-'+Date.now().toString(36),at:new Date().toISOString(),type:'equipment_reconciled',note:'Marked '+r.fixed.length+' worn item'+(r.fixed.length===1?'':'s')+' as equipped (they were saved as in the stash)',fixed:r.fixed}];await save()}}
  // 0.39.0: a Horadric item's Talisman set line was saved as an affix (kind "horadric"); it is an aspect
  if(talAssignCopyNumbers(state.items||[]))await save();
  if(state.items.some(i=>(i.affixes||[]).some(a=>a.kind==='horadric'))){state.items=state.items.map(i=>(i.affixes||[]).some(a=>a.kind==='horadric')?normalizeSetAspect(i,null):i);await save()}
  // Builds imported before 0.5.0 have blank affix weights; fill them from the saved Maxroll stat priority.
  let weightsFilled=false;
  for(const b of state.builds)for(const v of [b,...(b.variants||[])])for(const t of Object.values(v.slots||{})){if(applyPlannerAffixWeights(t))weightsFilled=true;if(upgradeImportedTarget(t))weightsFilled=true}
  if(weightsFilled)await save();
  if((state.affixPlanRevision||0)<2){
    for(const b of state.builds){
      const source=seed.builds.find(x=>x.id===b.id);
      if(source&&!b.updatedAt){b.slots=structuredClone(source.slots);b.trackedStats=source.trackedStats}
    }
    const boots=state.items.find(i=>i.id==='nastro-boots');
    if(boots?.power?.name==='Necrotic Carapace Aspect')boots.power.rangeVerified=false;
    state.affixPlanRevision=2;await save();
  }
  if(!state.characterIdentityRevision){const nastro=state.characters.find(c=>c.id==='character-nastro');if(nastro?.name==='NASTRO')nastro.name='Nastro';state.characterIdentityRevision=1;await save()}
  if(!state.progressionRevision){
    for(const initial of seed.builds){
      const b=state.builds.find(b=>b.id===initial.id);if(!b||b.variants?.length)continue;
      b.variants=structuredClone(initial.variants||[]);b.activeVariantId=initial.activeVariantId;b.sourceUrl??=initial.sourceUrl;
      const mid=b.variants.find(v=>v.name==='Midgame');if(mid){for(const key of ['slots','talisman','priorityQueue','trackedStats','skills','paragon','mercenaries','warplans','primeEvilPowers'])if(b[key])mid[key]=structuredClone(b[key])}
    }
    state.progressionRevision=1;await save();
  }
  state.settings||=seed.settings||{};
  state.settings.statLabels??=seed.settings.statLabels;
  if(!state.settings.seasonTransitions){state.settings.seasonTransitions=seed.settings.seasonTransitions;await save()}
  if(!state.settings.classes?.length)state.settings.classes=seed.settings.classes;
  if(state.settings.classes?.length){for(const key of Object.keys(glyphs))delete glyphs[key];for(const c of state.settings.classes)glyphs[c.id]=c.glyph||'✦'}
  for(const slot of state.settings.slots||[])slotNames[slot.id]=slot.label||slot.id;
  for(const b of state.builds)for(const v of b.variants||[])for(const slot of Object.keys(v.slots||{}))slotNames[slot]??=slot.replaceAll('_',' ');
  selectedId=state.characters[0]?.id||null;render();
  loadCatalog().then(()=>{showDataFreshness();if(view==='dashboard'&&!$('modal').open)render()});
  openShareLink();afterUpdateNotice().then(()=>checkForUpdate());
  showSyncStatus();
  if(offerRestore){restorePending=true;showRestoreOffer(offerRestore);return}
  // Shrink the old photos first (once), then the start-up sync: one sync of a 190 MB armory is what the phone could not carry
  const lighten=state.photoShrinkRevision>=1?Promise.resolve():new Promise(r=>setTimeout(r,3000)).then(shrinkOldPhotos).catch(()=>{});
  if(syncConfig()?.token){lastAutoSync=Date.now();lighten.then(()=>syncNow({quiet:true}))}
}
// ----- Start-up protection (src/storage-guard.mjs)
let restorePending=false;
function countText(c){return [c.characters+' character'+(c.characters===1?'':'s'),c.builds+' build'+(c.builds===1?'':'s'),c.items+' item'+(c.items===1?'':'s')].join(', ')}
function showStorageLocked(error){
  $('main').innerHTML='<div class="page"><div class="notice storagelocked"><h2>Your saved armory couldn’t be opened</h2><p>The browser’s database didn’t answer'+(error?.message?' ('+esc(error.message)+')':'')+'. <strong>Nothing has been changed or deleted.</strong> This usually clears up when the app is closed completely and opened again.</p><p>On iPhone: swipe up from the bottom and hold, then swipe the armory away, and open it again. Please don’t clear Safari’s website data or remove the app: that would delete the saved armory.</p><div class="toolbar"><button type="button" class="primary" id="storageReload">Try again</button></div></div></div>';
  $('storageReload').onclick=()=>location.reload();
}
function showRestoreOffer(copy){
  const c=armoryCounts(copy),when=copy.recoveryAt?new Date(copy.recoveryAt).toLocaleString():'earlier';
  openModal('Restore your armory?','RECOVERY COPY','<p>Your saved armory is empty, but this device kept a recovery copy from <strong>'+esc(when)+'</strong> with '+esc(countText(c))+'.</p><p class="muted">Photos aren’t kept in the recovery copy, so items come back without their pictures. Everything else (characters, builds, items, stash tabs, history) is restored.</p><div class="toolbar"><button type="button" class="primary" id="restoreRecovery">Restore</button><button type="button" class="quiet" id="restoreLater">Not now</button></div><p class="muted">Not now keeps the recovery copy, and this question comes back next time the app opens.</p>');
  $('restoreRecovery').onclick=async()=>{
    const restored=structuredClone(copy);delete restored.recoveryAt;
    state=restored;restorePending=false;await save();closeModal();selectedId=state.characters[0]?.id||null;render();
    toast('Restored '+countText(c)+'.');if(syncConfig()?.token)syncNow({quiet:true});
  };
  $('restoreLater').onclick=()=>closeModal();
}
// A painted button whose label is cut off with "…" shows its full label as a tooltip
function titleCutLabel(e){const b=e.target.closest?.('button.primary,button.gold,.d4-btn-gold');if(!b)return;if(b.scrollWidth>b.clientWidth+1){if(!b.title)b.title=b.textContent.trim()}else if(b.title===b.textContent.trim())b.removeAttribute('title')}
document.addEventListener('pointerover',titleCutLabel);document.addEventListener('focusin',titleCutLabel);
init().catch(error=>{$('main').innerHTML='<div class="page"><div class="notice">Could not load the armory: '+esc(error.message)+'</div></div>'});
