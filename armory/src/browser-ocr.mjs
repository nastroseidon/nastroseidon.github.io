// Text recognition in the browser (web edition, iPhone): Tesseract.js, self-hosted under vendor/tesseract.
// Tesseract's lines are converted to the same shape Apple Vision returns on the Mac ({text, x, y, w, h},
// normalized, y measured from the bottom), split where a line jumps across a wide gap (tooltip vs. side
// panel), so src/item-ocr.mjs reads both the same way.

/** Convert Tesseract.js page data (lines with words and pixel boxes) to Vision-style lines. */
export function tesseractToLines(data,width,height){
  const out=[];
  for(const line of data?.lines||[]){
    const words=(line.words||[]).filter(w=>String(w.text||'').trim()&&w.confidence>=0);
    let seg=null,lastRight=null;
    const flush=()=>{if(seg){out.push(seg);seg=null}};
    for(const w of words){
      // A lone bar is the tooltip border seen in a photo: the text after it belongs to the next panel
      if(/^[|│¦\[\]]+$/.test(String(w.text).trim())){flush();lastRight=null;continue}
      const {x0,y0,x1,y1}=w.bbox,h=y1-y0;
      if(seg&&lastRight!=null&&x0-lastRight>Math.max(width*0.027,2.5*h))flush();
      if(!seg)seg={words:[],l:x0,t:y0,r:x1,b:y1,conf:[]};
      seg.words.push(String(w.text).trim());seg.l=Math.min(seg.l,x0);seg.t=Math.min(seg.t,y0);seg.r=Math.max(seg.r,x1);seg.b=Math.max(seg.b,y1);seg.conf.push(w.confidence);
      lastRight=x1;
    }
    flush();
  }
  return out.map(s=>({text:s.words.join(' '),x:s.l/width,y:1-s.b/height,w:(s.r-s.l)/width,h:(s.b-s.t)/height,confidence:s.conf.reduce((a,b)=>a+b,0)/s.conf.length/100}))
    // Photos of a screen give low-confidence fragments from borders, icons and the panels beside the tooltip
    .filter(l=>!(l.confidence<0.25||l.confidence<0.5&&l.text.replace(/[^\p{L}\p{N}]/gu,'').length<=5))
    .sort((a,b)=>(b.y+b.h)-(a.y+a.h)||a.x-b.x);
}

/** Grayscale + contrast stretch (light game text on dark backgrounds), applied in place to RGBA pixels. */
export function enhancePixels(px){
  let lo=255,hi=0;const n=px.length/4,gray=new Uint8ClampedArray(n);
  for(let i=0;i<n;i++){const g=0.299*px[i*4]+0.587*px[i*4+1]+0.114*px[i*4+2];gray[i]=g}
  // 2nd and 98th percentile so a few bright highlights don't flatten the stretch
  const hist=new Uint32Array(256);for(const g of gray)hist[g]++;
  let acc=0;for(let v=0;v<256;v++){acc+=hist[v];if(acc>=n*0.02){lo=v;break}}
  acc=0;for(let v=255;v>=0;v--){acc+=hist[v];if(acc>=n*0.02){hi=v;break}}
  const span=Math.max(1,hi-lo);
  for(let i=0;i<n;i++){const v=255-Math.max(0,Math.min(255,(gray[i]-lo)*255/span));px[i*4]=px[i*4+1]=px[i*4+2]=v;px[i*4+3]=255}
  return px;
}

/**
 * Text colour of one line from its RGBA pixels: the brighter pixels are the letters. The very brightest are
 * left out because a photo of a TV blows them out to white; the next band keeps the hue (gold, purple, grey).
 * Returns {h (0-360), s (0-1), v (0-1)} or null.
 */
export function measureColor(px){
  const n=Math.floor((px?.length||0)/4);if(n<4)return null;
  const idx=Array.from({length:n},(_,i)=>i),lum=i=>0.299*px[i*4]+0.587*px[i*4+1]+0.114*px[i*4+2];
  const L=new Float32Array(n);for(let i=0;i<n;i++)L[i]=lum(i);
  idx.sort((a,b)=>L[b]-L[a]);
  const band=idx.slice(Math.floor(n*0.05),Math.max(Math.floor(n*0.05)+1,Math.floor(n*0.3)));
  let r=0,g=0,b=0;for(const i of band){r+=px[i*4];g+=px[i*4+1];b+=px[i*4+2]}
  r/=band.length*255;g/=band.length*255;b/=band.length*255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
  let h=0;if(d>0)h=max===r?60*(((g-b)/d)%6):max===g?60*((b-r)/d+2):60*((r-g)/d+4);if(h<0)h+=360;
  return {h:Math.round(h),s:max?Math.round(d/max*100)/100:0,v:Math.round(max*100)/100};
}
/** Add each line's text colour (line.color) from a canvas holding the whole photo. */
export function addLineColors(lines,ctx,width,height){
  for(const l of lines){
    const x=Math.max(0,Math.floor(l.x*width)),w=Math.min(width-x,Math.ceil(l.w*width)),y=Math.max(0,Math.floor((1-l.y-l.h)*height)),h=Math.min(height-y,Math.ceil(l.h*height));
    if(w<2||h<2)continue;
    try{const c=measureColor(ctx.getImageData(x,y,w,h).data);if(c)l.color=c}catch{}
  }
  return lines;
}

let workerPromise=null;
function loadScript(src){
  return new Promise((resolve,reject)=>{if(globalThis.Tesseract)return resolve();const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error('Could not load the text recognizer'));document.head.appendChild(s)});
}
async function worker(base,onProgress){
  if(!workerPromise)workerPromise=(async()=>{
    await loadScript(base+'tesseract.min.js');
    const abs=new URL(base,location.href).href;
    return globalThis.Tesseract.createWorker('eng',1,{workerPath:abs+'worker.min.js',corePath:abs,langPath:abs,gzip:true,workerBlobURL:false,logger:m=>onProgress?.(m)});
  })();
  workerPromise.catch(()=>{workerPromise=null});
  return workerPromise;
}

const affixLike=t=>/[+x×]?\d[\d.,]*%?\s*(\[x\])?\s+[A-Za-z]/.test(t);
const score=tip=>tip.text.split('\n').filter(affixLike).length+(/\b(unique|legendary|mythic|rare|magic|set|ancestral)\b/i.test(tip.text)?3:0);

/**
 * Recognize an image File/Blob. Pass 1 reads the whole photo and finds the tooltip; pass 2 reads just the
 * tooltip, enlarged, which removes most of the noise from the screen around it. Lines come back in
 * whole-image coordinates either way. Returns {lines, width, height, text, passes}.
 */
export async function recognizeImage(file,{base='vendor/tesseract/',maxSide=2000,enhance=false,onProgress,extractTooltip=null}={}){
  const bmp=await createImageBitmap(file);   // applies the photo's EXIF rotation
  const scale=Math.min(1,maxSide/Math.max(bmp.width,bmp.height));
  const width=Math.round(bmp.width*scale),height=Math.round(bmp.height*scale);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bmp,0,0,width,height);
  // No contrast/invert step by default: on real photos it made Tesseract's reading worse (tested on a phone photo).
  if(enhance){const img=ctx.getImageData(0,0,width,height);enhancePixels(img.data);ctx.putImageData(img,0,0)}
  const w=await worker(base,onProgress);
  const first=await w.recognize(canvas);
  let lines=tesseractToLines(first.data,width,height),text=first.data.text,passes=1;
  const tip=extractTooltip?.(lines),b=tip?.bbox;
  if(b&&(b.right-b.left)*(b.bottom-b.top)<0.8){
    const box={left:Math.max(0,b.left-0.03),top:Math.max(0,b.top-0.02),right:Math.min(1,b.right+0.03),bottom:Math.min(1,b.bottom+0.02)};
    const sw=(box.right-box.left)*bmp.width,sh=(box.bottom-box.top)*bmp.height,up=Math.min(3,Math.max(1,1300/sw));
    const crop=document.createElement('canvas');crop.width=Math.round(sw*up);crop.height=Math.round(sh*up);
    crop.getContext('2d').drawImage(bmp,box.left*bmp.width,box.top*bmp.height,sw,sh,0,0,crop.width,crop.height);
    onProgress?.({status:'reading the item closely',progress:0});
    const second=await w.recognize(crop);
    const local=tesseractToLines(second.data,crop.width,crop.height);
    const W=box.right-box.left,H=box.bottom-box.top;
    // back to whole-image coordinates (y measured from the bottom)
    const mapped=local.map(l=>({...l,x:box.left+l.x*W,w:l.w*W,h:l.h*H,y:(1-box.bottom)+l.y*H}));
    const tip2=extractTooltip(mapped);
    if(score(tip2)>=score(tip)){lines=mapped;text=second.data.text;passes=2}
  }
  // Text colour tells aspects (gold, purple, cream) from white affixes; a contrast-stretched image has none
  if(!enhance)addLineColors(lines,ctx,width,height);
  return {engine:'Tesseract.js (on this device)',width,height,lines,text,passes};
}

/** Light text (labels white, numbers yellow) -> black on white; the dark rows and frames -> white. */
function inkMask(img,thr){
  const d=img.data,out=new ImageData(img.width,img.height),o=out.data;
  for(let i=0;i<d.length;i+=4){const ink=Math.max(d[i],d[i+1],d[i+2])>thr;const v=ink?0:255;o[i]=o[i+1]=o[i+2]=v;o[i+3]=255}
  return out;
}
/** Text rows of a black-on-white image between x0 and x1: [{top,bottom}] in pixels. Columns that are ink
 * most of the way down (scroll bar, frame) are left out; a band that runs two rows together is split where the
 * ink is thinnest; a band much taller than a row is a picture or glare and is dropped. */
function inkBands(mask,x0,x1){
  const {width:W,height:H,data:o}=mask;
  const colInk=new Float32Array(W);
  for(let y=0;y<H;y+=2)for(let x=x0;x<x1;x++)if(o[(y*W+x)*4]===0)colInk[x]++;
  const cols=[];for(let x=x0;x<x1;x++)if(colInk[x]/(H/2)<0.25)cols.push(x);
  const p=new Float32Array(H),span=Math.max(1,cols.length);
  for(let y=0;y<H;y++){let n=0;const row=y*W;for(const x of cols)if(o[(row+x)*4]===0)n++;p[y]=n/span}
  const raw=[];let start=-1;
  for(let y=0;y<=H;y++){
    const on=y<H&&p[y]>0.01;
    if(on&&start<0)start=y;
    else if(!on&&start>=0){if(y-start>=8)raw.push({top:start,bottom:y});start=-1}
  }
  const hs=raw.map(b=>b.bottom-b.top).sort((a,b)=>a-b),med=hs[Math.floor(hs.length/2)]||40;
  const out=[];
  const split=(s,e)=>{
    const h=e-s;
    if(h>med*1.45&&h<med*4){
      const lo=s+Math.floor(h*0.25),hi=e-Math.floor(h*0.25);let y=lo;
      for(let k=lo;k<hi;k++)if(p[k]<p[y])y=k;
      split(s,y);split(y,e);
    }else out.push({top:s,bottom:e});
  };
  for(const b of raw)split(b.top,b.bottom);
  return out.filter(b=>{const h=b.bottom-b.top;return h<=med*1.9&&h>=med*0.3});
}

/**
 * Read the Character screen's Stats & Materials column from a photo (src/character-sheet.mjs does the matching).
 * A first rough pass over the whole photo finds the column (findColumn: lines -> normalized box or null; a photo
 * zoomed in on the column is read whole). The column is cut out and enlarged, its light text is kept and the
 * dark rows dropped, and then every text row is read on its own (label and number), plus the number alone with
 * digits only. Row by row reads a TV photo far better than the column as one block. labelOf(text) -> stat key
 * tells which first-pass lines are stat names, which fixes where the column's labels start.
 * Returns {rows:[{text,value}], lines:[block reading lines], box}.
 */
export async function recognizeStatColumn(file,{base='vendor/tesseract/',findColumn,labelOf,onProgress,thresholds=[150,120,180]}={}){
  const bmp=await createImageBitmap(file);
  const scale=Math.min(1,2000/Math.max(bmp.width,bmp.height));
  const width=Math.round(bmp.width*scale),height=Math.round(bmp.height*scale);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  canvas.getContext('2d').drawImage(bmp,0,0,width,height);
  const w=await worker(base,onProgress);
  onProgress?.({status:'finding the stats column',progress:0});
  const first=await w.recognize(canvas);
  const firstLines=tesseractToLines(first.data,width,height);
  const box=findColumn?.(firstLines)||{left:0,top:0,right:1,bottom:1};
  const cw=(box.right-box.left)*bmp.width,ch=(box.bottom-box.top)*bmp.height;
  const up=Math.min(3,Math.max(1,1000/cw));
  const crop=document.createElement('canvas');crop.width=Math.round(cw*up);crop.height=Math.round(ch*up);
  const ctx=crop.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';
  ctx.drawImage(bmp,box.left*bmp.width,box.top*bmp.height,cw,ch,0,0,crop.width,crop.height);
  const plain=ctx.getImageData(0,0,crop.width,crop.height),CW=crop.width,CH=crop.height;
  // where the labels start: the left edge of first-pass stat names inside the box
  const inBox=firstLines.filter(l=>labelOf?.(l.text)).map(l=>(l.x-box.left)/(box.right-box.left)).filter(x=>x>=-0.02&&x<0.6).sort((a,b)=>a-b);
  const left=inBox.length?inBox[Math.floor(inBox.length*0.5)]:0;
  const xl=Math.max(0,Math.round((left-0.04)*CW)),xr=Math.round(CW*0.97);
  const rows=[],row=document.createElement('canvas'),rctx=row.getContext('2d',{willReadFrequently:true});
  try{
    for(const [t,thr] of thresholds.entries()){
      const mask=inkMask(plain,thr);
      ctx.putImageData(mask,0,0);
      const bands=inkBands(mask,xl+Math.round(CW*0.01),xr);
      const read=async(b,x0,x1,params)=>{
        const h=b.bottom-b.top,pad=Math.round(Math.min(h,60)*0.3),y0=Math.max(0,b.top-pad),y1=Math.min(CH,b.bottom+pad),k=Math.min(3,Math.max(0.6,40/Math.min(h,60)));
        row.width=Math.round((x1-x0)*k)+20;row.height=Math.round((y1-y0)*k)+20;
        rctx.fillStyle='#fff';rctx.fillRect(0,0,row.width,row.height);rctx.imageSmoothingQuality='high';
        rctx.drawImage(crop,x0,y0,x1-x0,y1-y0,10,10,row.width-20,row.height-20);
        await w.setParameters(params);
        const r=await w.recognize(row);return String(r.data.text||'').replace(/\s+/g,' ').trim();
      };
      const line={tessedit_pageseg_mode:'7',tessedit_char_whitelist:''},block={tessedit_pageseg_mode:'6',tessedit_char_whitelist:''};
      const digits={tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789,.%/'};
      const texts=[];
      for(const [i,b] of bands.entries()){
        onProgress?.({status:'reading the stats',progress:(t+i/bands.length)/thresholds.length});
        texts.push(await read(b,xl,xr,line));
      }
      const med=bands.map(b=>b.bottom-b.top).sort((a,b)=>a-b)[Math.floor(bands.length/2)]||40;
      for(let i=0;i<bands.length;i++){
        let b=bands[i],text=texts[i];
        // a name on two lines ("Lucky Hit Chance" / "Bonus", "Damage with" / "Lightning") is one row: read both lines together
        const n=bands[i+1];
        if(labelOf&&n&&n.top-b.bottom<med*0.8&&!labelOf(text)&&(!labelOf(texts[i+1])||!/\d/.test(texts[i+1]))&&/[A-Za-z]{3}/.test(text+texts[i+1])){
          const both={top:b.top,bottom:n.bottom},joined=await read(both,xl,xr,block);
          if(labelOf(joined)){b=both;text=joined;i++}
        }
        if(!/[A-Za-z]{3}/.test(text)&&!/\d/.test(text))continue;
        const value=await read(b,Math.round(CW*0.55),xr,digits);
        rows.push({text,value,y:(b.top+b.bottom)/2/CH,pass:t});
      }
    }
  }finally{await w.setParameters({tessedit_pageseg_mode:'3',tessedit_char_whitelist:''})}
  return {rows,box,xl:xl/CW,engine:'Tesseract.js (on this device)'};
}
