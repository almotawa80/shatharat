// The site's link-preview image icons/og-image.png (1200x630) with the current logo. Usage: node tools/og-main.js  (run from the folder that has fonts/ and icons/)
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const sadu=fs.readFileSync('tools/sadu.css','utf8').replace('.sadu{','.sadu{position:absolute;inset-inline:0;margin:0;');
const n=process.argv[2]||'٤٥ ألف';
fs.writeFileSync('icons/_og.html',`<!doctype html><html dir="rtl"><head><style>
@font-face{font-family:A;font-weight:700;src:url(../fonts/amiri-arabic-700-normal.woff2)}@font-face{font-family:A;font-weight:400;src:url(../fonts/amiri-arabic-400-normal.woff2)}@font-face{font-family:R;font-weight:700;src:url(../fonts/aref-ruqaa-arabic-700-normal.woff2)}
html{overflow:hidden}body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden;background:url(../tools/og-sadu.jpg) 0 0/1200px 630px;font-family:A}
.lg{position:absolute;inset-inline-start:110px;top:130px;width:270px;height:270px;object-fit:contain;filter:drop-shadow(0 10px 18px rgba(80,20,10,.25))}
.tx{position:absolute;inset-inline-end:110px;top:118px;height:300px;width:620px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
h1{margin:0;font-family:R;font-size:120px;line-height:1.05;color:#8e1f1f;font-weight:700}
.who{font-size:40px;font-weight:700;color:#231a16;margin:8px 0 0}
.sub{font-size:28px;color:#6a5446;margin:8px 0 0}
.u{position:absolute;inset-inline-start:150px;top:418px;font:600 22px system-ui,sans-serif;color:#6a5446;direction:ltr}
</style></head><body>
<div class="tx"><h1>شذرات</h1><p class="who">من أقوال د. عبدالعزيز فيصل المطوع</p><p class="sub">أكثر من ${n} حكمة ومثل وطرفة · بطاقات جاهزة للمشاركة</p></div>
<img class="lg" src="logo-v2.png"><div class="u">shatharaat.com</div></body></html>`);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:630}});
await p.goto('file://'+path.resolve('icons/_og.html'));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:'icons/og-image.png'});fs.unlinkSync('icons/_og.html');await b.close();console.log('og-image done')})();
