// The site's link-preview image icons/og-image.png (1200x630) with the current logo. Usage: node tools/og-main.js  (run from the folder that has fonts/ and icons/)
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const sadu=fs.readFileSync('tools/sadu.css','utf8').replace('.sadu{','.sadu{position:absolute;inset-inline:0;margin:0;');
const n=process.argv[2]||'4600';
fs.writeFileSync('icons/_og.html',`<!doctype html><html dir="rtl"><head><style>
@font-face{font-family:A;font-weight:700;src:url(../fonts/amiri-arabic-700-normal.woff2)}@font-face{font-family:A;font-weight:400;src:url(../fonts/amiri-arabic-400-normal.woff2)}@font-face{font-family:R;font-weight:700;src:url(../fonts/aref-ruqaa-arabic-700-normal.woff2)}
html{overflow:hidden}body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden;background:radial-gradient(circle at 60% 45%,#fffaf0,#efe2c8 78%);font-family:A}
${sadu}.t{top:0}.b{bottom:0}
.lg{position:absolute;inset-inline-start:70px;top:50%;width:380px;height:380px;transform:translateY(-50%);object-fit:contain;filter:drop-shadow(0 12px 24px rgba(80,20,10,.22))}
.tx{position:absolute;inset-inline-end:90px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;text-align:right}
h1{margin:0;font-family:R;font-size:150px;line-height:1.1;color:#9b2c1f;font-weight:700}
.rule{display:flex;align-items:center;gap:16px;margin:6px 0 18px}.rule i{display:block;width:150px;height:2px;background:#a07422}.rule b{width:16px;height:16px;background:#a07422;transform:rotate(45deg)}
.who{font-size:46px;font-weight:700;color:#2a2320;margin:0}
.sub{font-size:34px;color:#6b5f55;margin:10px 0 0;line-height:1.5}
.u{position:absolute;inset-inline-start:150px;bottom:52px;font:600 28px system-ui,sans-serif;color:#86611a;direction:ltr}
</style></head><body><div class="sadu t"></div>
<div class="tx"><h1>شذرات</h1><div class="rule"><i></i><b></b><i></i></div><p class="who">من أقوال د. عبدالعزيز فيصل المطوع</p><p class="sub">أكثر من ${n} حكمة ومثل وطرفة<br>بطاقات جميلة جاهزة للمشاركة</p></div>
<img class="lg" src="logo-v2.png"><div class="u">shatharaat.com</div><div class="sadu b"></div></body></html>`);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:630}});
await p.goto('file://'+path.resolve('icons/_og.html'));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:'icons/og-image.png'});fs.unlinkSync('icons/_og.html');await b.close();console.log('og-image done')})();
