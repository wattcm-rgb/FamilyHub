import re,json,glob,subprocess,os
u=json.load(open('../data/universe.json'))
days=u['days'] if 'days' in u else u['lessons']
eps=[]
for f in sorted(glob.glob('scripts/batch*.txt')):
    for m in re.finditer(r'^=== DAY (\d+) \| (.+)$',open(f).read(),re.M):
        d=int(m.group(1));t=m.group(2).strip()
        p=f'audio/day{d:02d}.mp3'
        if not os.path.exists(p): continue
        sec=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p]))
        l=days[d-1]
        eps.append(dict(day=d,title=t,summary=f"Bigger than you: {l['bigger']['name']} ({l['bigger']['size']}). Smaller than you: {l['smaller']['name']} ({l['smaller']['size']}).",bytes=os.path.getsize(p),seconds=round(sec)))
eps.sort(key=lambda e:e['day'])
json.dump(dict(start='2026-12-13',episodes=eps),open('episodes.json','w'),indent=1)
print(len(eps),[e['seconds'] for e in eps])
