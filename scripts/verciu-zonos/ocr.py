import numpy as np, cv2, subprocess, json, sys, re, os
fn=sys.argv[1]
im=cv2.imread(fn); h,w=im.shape[:2]
blk=((im.max(axis=2)<90)).astype(np.uint8)*255
k=cv2.getStructuringElement(cv2.MORPH_RECT,(9,3))
grp=cv2.dilate(blk,k)
n,lab,st,cen=cv2.connectedComponentsWithStats(grp)
os.makedirs('crops',exist_ok=True)
out=[]
for i in range(1,n):
    x,y,ww,hh,a=st[i]
    if not(18<ww<90 and 8<hh<30): continue
    crop=255-blk[max(0,y-3):y+hh+3,max(0,x-3):x+ww+3]
    crop=cv2.resize(crop,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC)
    crop=cv2.copyMakeBorder(crop,20,20,20,20,cv2.BORDER_CONSTANT,value=255)
    p=f'crops/c{i}.png'; cv2.imwrite(p,crop)
    t=subprocess.run(['tesseract',p,'-','--psm','7','-c','tessedit_char_whitelist=0123456789.'],capture_output=True,text=True).stdout.strip()
    m=re.fullmatch(r'57\.(\d{1,2})',t)
    if m: out.append([t,x+ww/2,y+hh/2])
json.dump(out,open(fn+'.json','w'))
print(len(out),len(set(o[0] for o in out)))
