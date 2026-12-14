// Link-preview images for chosen sayings: og/<id>.jpg (1200x630). Skips images whose text has not changed.
// Usage: node tools/og.js <ids.json>   run from the folder that has seed.js, fonts/ and icons/
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),crypto=require('crypto');
const ids=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).ids;
const seed=JSON.parse(fs.readFileSync('seed.js','utf8').split('=').slice(1).join('=').trim().replace(/;$/,''));
const by=Object.fromEntries(seed.map(x=>[x.id,x]));fs.mkdirSync('og',{recursive:true});
const idxF='og/index.json',idx=fs.existsSync(idxF)?JSON.parse(fs.readFileSync(idxF)):{};
const sadu=fs.readFileSync('tools/sadu.css','utf8').replace('.sadu{','.sadu{position:absolute;inset-inline:0;margin:0;');
const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
const base='file://'+path.resolve('.')+'/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:630}});let n=0;
for(const id of ids){const x=by[id];if(!x)continue;const hsh=crypto.createHash('sha1').update(x.text).digest('hex').slice(0,10);
 if(!process.env.FORCE&&idx[id]===hsh&&fs.existsSync('og/'+id+'.jpg'))continue;
 const L=x.text.length,fs1=L<50?60:L<80?52:L<110?46:L<160?40:34;
 fs.writeFileSync('og/_t.html',`<!doctype html><html dir="rtl"><head><style>
 @font-face{font-family:A;font-weight:700;src:url(../fonts/amiri-arabic-700-normal.woff2)}@font-face{font-family:R;font-weight:700;src:url(../fonts/aref-ruqaa-arabic-700-normal.woff2)}@font-face{font-family:K;font-weight:600;src:url(../fonts/reem-kufi-arabic-600-normal.woff2)}
 html{overflow:hidden}body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden;background:url(../tools/og-sadu.jpg) 0 0/1200px 630px;font-family:A;text-align:center}
 .q{position:absolute;inset-inline:110px;top:56px;bottom:120px;display:flex;flex-direction:column;justify-content:center;align-items:center}
 .lab{display:flex;align-items:center;gap:14px;font-family:K;font-weight:600;font-size:26px;color:#8e1f1f;margin-bottom:6px}.lab:before,.lab:after{content:"";width:60px;height:2px;background:#8e1f1f;opacity:.8}
 .q p{margin:0;font-size:${fs1}px;line-height:1.6;color:#231a16;font-weight:700;text-wrap:balance;max-width:940px}
 .by{margin-top:10px;font-family:R;font-size:34px;color:#8e1f1f;font-weight:700}
 .u{font:500 20px system-ui,sans-serif;color:#6a5446;margin-top:4px}
 </style></head><body><div class="q"><div class="lab">${({hikma:'حِكمة',mathal:'مَثَل',tarfa:'طُرفة',ghazal:'غَزَل'})[x.kind]||'حِكمة'}</div><p>${esc(x.text)}</p><div class="by">• د. عبدالعزيز فيصل المطوع •</div><div class="u">شذرات · shatharaat.com</div></div></body></html>`);await p.goto(base+'og/_t.html');
 await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:'og/'+id+'.jpg',type:'jpeg',quality:82});idx[id]=hsh;n++}
fs.writeFileSync(idxF,JSON.stringify(idx));try{fs.unlinkSync('og/_t.html')}catch(e){}await b.close();console.log('og images made',n)})();
