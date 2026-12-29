from revise import *
for n in sorted(changed):
 s=S[n]
 if not BRepCheck_Analyzer(s).IsValid() or len(list(each(s)))!=1:print(n,'solids',len(list(each(s))),BRepCheck_Analyzer(s).IsValid(),[round(vol(i),2) for i in each(s)])
B={n:bounds(s) for n,s in S.items()}
for n,s in S.items():
 if n not in changed:continue
 for m,t in S.items():
  if m in changed and m<=n:continue
  if all(max(B[n][i],B[m][i])<min(B[n][i+3],B[m][i+3])-.001 for i in range(3)):
   v=vol(common(s,t))
   if v>.001:print(n,m,round(v,4))
