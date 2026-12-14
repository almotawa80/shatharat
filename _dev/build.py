import json
FILES=['/mnt/project-files/sayings/sayings.json','/mnt/project-files/sayings/sayings_batch2.json','/mnt/project-files/sayings/sayings_batch3.json','/mnt/project-files/sayings/sayings_batch4.json']
# big later batches go to separate files (seed-more-N.js) that the site loads after the first paint
MORE_FILES=['/mnt/project-files/sayings/sayings_batch5.json']
CHUNK=11000
KIND_TOPICS={'طرفة':'tarfa','غزل':'tarfa'}  # the old ghazal kind was merged into طرائف
import re as _re
def tidy(t):
    # Arabic punctuation hugs the word before it and is followed by one space; brackets hug their contents
    t=_re.sub(r'\s+([،؛:.!؟»)])',r'\1',t)
    t=_re.sub(r'([(«])\s+',r'\1',t)
    t=_re.sub(r'([،؛:!؟])(?=[^\s،؛:.!؟»)”’"\'\d\n\u064b-\u0652])',r'\1 ',t)
    return _re.sub(r'[ \t]{2,}',' ',t).strip()
INTERNAL=_re.compile('المصدر|الصفحة|في الأصل|ترجيح|ولعلها|محتملة|المستخرج|الاستخراج|لعل|الأرجح|يبدو أن|قد يكون|قد تكون|قد يُفهم|قد لا تكون|نسخة أخرى|الاقتباس ينقصه|منقطع عند|قد يتصل|مدمج في أول|حُذف|حذفت|أكثر منها حكمة|أقرب للحكمة|له صيغ|صيغة أخرى|صيغ قريبة|مقتطف من$|^من$|^خلاصة$|يتقاطع|ترتيب الأقواس|ربما كانت|سقطت|ساقط')
items=[]
NCORE=None
for f in FILES+MORE_FILES:
    if f in MORE_FILES and NCORE is None: NCORE=len(items)
    for x in json.load(open(f))['items']:
        y={k:x[k] for k in ('text','kind','topic','note') if x.get(k)}
        y['text']=tidy(y['text'])  # the book/file source is not shown to readers
        if y.get('note') and INTERNAL.search(y['note']): y.pop('note')  # extraction/review remarks are not for readers
        k=KIND_TOPICS.get(x.get('topic')) or next((KIND_TOPICS[t] for t in x.get('tags',[]) if t in KIND_TOPICS),None)
        if k:
            y['kind']=k
            if y.get('topic') in KIND_TOPICS: y.pop('topic')
        if y.get('kind')=='ghazal': y['kind']='tarfa'
        items.append(y)
# keep each saying's id stable across rebuilds (shared links and favourites use it): reuse the id the same text had before, new texts get the next free number
import os,re
old={}
if os.path.exists('seed.js'):
    prev=json.loads(open('seed.js').read().split('=',1)[1].strip().rstrip(';'))
    for i,x in enumerate(prev): old.setdefault(tidy(x['text']),x.get('id') or f'm{i+1}')
import glob
for f in sorted(glob.glob('seed-more-*.js')):
    for a in re.findall(r'hikamMore\((.*)\);?\s*$',open(f).read(),re.S):
        for r in json.loads('['+a+']')[3]: old.setdefault(r[2],r[0])
nxt=max([int(v[1:]) for v in old.values() if re.fullmatch(r'm\d+',v)]+[0])+1
for y in items:
    if y['text'] in old: y['id']=old.pop(y['text'])
    else: y['id']=f'm{nxt}';nxt+=1
items=[{'id':y['id'],**{k:v for k,v in y.items() if k!='id'}} for y in items]
if NCORE is None: NCORE=len(items)
# a text that appears twice keeps its first place only
_seen=set();_core=[];_more=[]
for n,y in enumerate(items):
    if y['text'] in _seen: continue
    _seen.add(y['text']);(_core if n<NCORE else _more).append(y)
for f in glob.glob('seed-more-*.js'): os.remove(f)
KC={'hikma':0,'mathal':1,'tarfa':2}
for k in range(0,len(_more),CHUNK):
    part=_more[k:k+CHUNK];tp=sorted({y.get('topic','') for y in part})
    rows=[[y['id'],KC.get(y['kind'],0),y['text'],tp.index(y.get('topic',''))]+([y['note']] if y.get('note') else []) for y in part]
    J=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
    open(f'seed-more-{k//CHUNK+1}.js','w').write(f'hikamMore({k//CHUNK},{len(_core)+k},{J(tp)},{J(rows)});')
print('core',len(_core),'more',len(_more))
items=_core
seed='window.HIKAM_SEED='+json.dumps(items,ensure_ascii=False,separators=(',',':'))+';'
open('seed.js','w').write(seed)
s=open('index.html').read()
marker='<script>\n(function(){'
assert marker in s
open('preview.html','w').write(s.replace(marker,'<script>'+seed+'</script>\n'+marker,1))
from collections import Counter
print(len(items),Counter(x['kind'] for x in items))
