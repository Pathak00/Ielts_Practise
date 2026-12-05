import re, html, json, sys, urllib.request, os
UA={'User-Agent':'Mozilla/5.0'}
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30).read().decode('utf8','replace')
def article(path):
    s=get('https://learningenglish.voanews.com'+path)
    title=html.unescape(re.search(r'<h1[^>]*>(.*?)</h1>',s,re.S).group(1)).strip()
    mp3=sorted(set(re.findall(r'https://voa-audio[^"\s]+?\.mp3',s)))
    mp3=[m for m in mp3 if not m.endswith('_hq.mp3')] or mp3
    i=s.find('id="article-content"')
    ps=[html.unescape(re.sub(r'<[^>]+>','',p)).strip() for p in re.findall(r'<p[^>]*>(.*?)</p>',s[i:i+80000],re.S)]
    out=[]
    for p in ps:
        if not p or p.startswith('No media source'): continue
        if p.startswith('____'): break
        out.append(p)
    date=re.search(r'<time[^>]*datetime="([^"]+)"',s)
    return {'path':path,'title':title,'mp3':mp3[0] if mp3 else None,'paras':out,'words':sum(len(p.split()) for p in out),'date':date.group(1) if date else None}
if __name__=='__main__':
    secs=sys.argv[1:]
    res=[]
    for z in secs:
        s=get('https://learningenglish.voanews.com/z/'+z)
        for p in sorted(set(re.findall(r'href="(/a/[^"]+\.html)"',s))):
            try:
                a=article(p)
                if a['mp3'] and a['words']>350: res.append(a); print(z, a['words'], a['title'][:80], flush=True)
            except Exception as e: print('ERR',p,e)
    json.dump(res,open('cands_%s.json'%'_'.join(secs),'w',encoding='utf8'),ensure_ascii=False,indent=1)
