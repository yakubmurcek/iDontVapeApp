"""The light and the camera for each picture render.cjs draws. Usage: scenes.py <jobs.json> [names]"""
import json,math,sys
h=lambda s:[(int(s[i:i+2],16)/255) for i in(1,3,5)]
def n(v):
    l=math.sqrt(sum(x*x for x in v));return [x/l for x in v]
L={
'dawn':dict(sunDir=n([.5,.3,.7]),sunCol=h('#FFC7A4'),ambTop=h('#D6B4E0'),ambBot=h('#A58FCF'),skyTop=h('#8E86CC'),skyMid=h('#E2B2CE'),skyLow=h('#FFDCC4'),haze=h('#F9D6D2'),sunGlow=.8,hz=.05,expo=1.0,amb=.72),
'day':dict(sunDir=n([.7,.6,-.1]),sunCol=h('#FFF4E2'),ambTop=h('#A9D0FA'),ambBot=h('#6FA6E8'),skyTop=h('#3F87DA'),skyMid=h('#7DB6EE'),skyLow=h('#A9D2F7'),haze=h('#CFE6FB'),sunGlow=.5,hz=.05,expo=1.02,amb=.68),
'dusk':dict(sunDir=n([-.6,.26,.6]),sunCol=h('#FFB0B4'),ambTop=h('#B8A2E8'),ambBot=h('#8877CC'),skyTop=h('#5B58B4'),skyMid=h('#A884D0'),skyLow=h('#F0B4CC'),haze=h('#DDB2DC'),sunGlow=.8,hz=.05,expo=1.0,amb=.7),
'night':dict(sunDir=n([.5,.6,.3]),sunCol=h('#7F9BF0'),ambTop=h('#34479A'),ambBot=h('#1B2868'),skyTop=h('#080E2C'),skyMid=h('#13205A'),skyLow=h('#1D2C70'),haze=h('#24377C'),sunGlow=.2,hz=.05,expo=.8,amb=.6)}
A=dict(cover=.45,tall=2.6,seed=21,camY=7,pitch=-.36,fov=.95)
B=dict(cover=.75,tall=2.4,seed=5,camY=1.2,pitch=.12,fov=1.0)
J=[]
for k,v in L.items():
    J.append(dict(name=f'air-{k}',w=900,h=1948,alpha=1,u={**v,**A}))
    J.append(dict(name=f'skyonly-{k}',w=900,h=1948,u={**v,**A,'tall':-9.}))
    J.append(dict(name=f'bank-{k}',w=1200,h=560,alpha=1,u={**v,**B,'hz':.02}))
out,*want=sys.argv[1:]
json.dump([j for j in J if not want or j['name'] in want],open(out,'w'))
