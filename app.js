{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const ic=n=>`<svg class="i"><use href="#i-${n}"/></svg>`,p2=n=>String(n).padStart(2,'0');
const UFS='AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');
const hoje=()=>{const d=new Date;return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const agora=()=>{const d=new Date;return p2(d.getHours())+':'+p2(d.getMinutes())};
const fkm=k=>k<10?k.toFixed(1).replace('.',','):Math.round(k).toLocaleString('pt-BR');

/* ---------- dados guardados: aparelho primeiro, nuvem em seguida ---------- */
const S={rotas:{},lugares:{},atual:null,sel:null};
const lget=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},MES=2592e6,disco=(k,v)=>{if(!v||typeof v!=='object'||!v.gid)return v;const{end,bairro,cep,cidade,uf,cepi,rua,gok,gn,txt,...o}=v;if(o.nome&&o.nome===gn)o.nome='';return o},
  arruma=p=>{if(!p)return p;if(p.gid){if('st'in p||'nome'in p||'ok'in p){for(const k of['nome','end','bairro','cep','cidade','uf','tel','obs'])p[k]??=''}else p.txt??=p.gq||'Ponto de saída';p.gok=false;if(Date.now()-(p.gt||0)>MES){p.lat=p.lng=null}}if(p.rua?.gt&&Date.now()-p.rua.gt>MES){delete p.rua;if(!p.ok)p.lat=p.lng=null}return p},
  lset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v,disco))}catch{avisa('O celular está sem espaço para salvar. Guarde uma cópia e apague rotas antigas.')}};
S.rotas=lget('rc.rotas')||{};S.lugares=lget('rc.lugares')||{};S.atual=lget('rc.atual');const arrumaTudo=()=>{for(const r of Object.values(S.rotas)){arruma(r.ini);if(r.ps){r.ps.forEach(arruma);let m=Math.max(0,...r.ps.map(p=>p.cod||0));for(const p of r.ps)p.cod||=++m}}Object.values(S.lugares).forEach(arruma)};arrumaTudo();
/* ID do pacote: cada parada nova recebe o próximo número livre */
function codigos(r){let m=Math.max(0,...r.ps.map(p=>p.cod||0));for(const p of r.ps)if(!p.cod)p.cod=++m}
function grava(t,o){if(o.ps)codigos(o);o.upd=Math.max(Date.now(),(o.upd||0)+1);S[t][o.id]=o;lset('rc.'+t,S[t])}
const vivas=t=>Object.values(S[t]).filter(o=>!o.del);
const R=()=>{const r=S.rotas[S.atual];return r&&!r.del?r:null};
function muda(fn,msg,reo){const r=R();if(!r)return;TO.hidden=true;const antes=JSON.stringify(r);fn(r);if(reo&&pronto&&r.auto!==false){reordena(r);querOrdem=r.id}grava('rotas',r);pinta();
  if(msg)avisa(msg,()=>{const v=JSON.parse(antes);v.upd=S.rotas[r.id].upd;querOrdem=null;grava('rotas',v);S.atual=r.id;pinta()})}
const TO=$('#toast'),poeAviso=()=>{const d=$('#dg'),h=d.open&&d.querySelector('.hd');h?h.after(TO):document.body.append(TO)};let tt;function avisa(m,des){const t=TO;t.innerHTML=`<span>${esc(m)}</span>`+(des?'<button>Desfazer</button>':'');t.hidden=false;
  poeAviso();if(des)t.lastChild.onclick=()=>{t.hidden=true;des()};clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,des?7000:4500)}
function nova(nome,extra){const a=vivas('rotas').sort((x,y)=>y.upd-x.upd)[0];
  const r={id:uid(),nome,data:hoje(),saida:agora(),vel:a?.vel||65,min:a?.min||8,volta:false,ini:a?.ini&&!a.ex&&!a.ini.gps?a.ini:null,ps:[],...extra};S.atual=r.id;lset('rc.atual',r.id);grava('rotas',r);return r}

/* ---------- mapa: cidades, estradas, distâncias ---------- */
let CID=[],NOS=[],EST=[],ADJ=null,pronto=false;const porNome=new Map();
const rad=Math.PI/180,hav=(a,b)=>{const x=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2;return 12742*Math.asin(Math.sqrt(x))};
async function carrega(){
  try{const[c,n,e]=await Promise.all(['cidades','nos','estradas'].map(f=>fetch(f+'.json').then(r=>{if(!r.ok)throw 0;return r.json()})));
    CID=c.map(([nome,uf,lat,lng,cap])=>({nome,uf,lat,lng,cap,k:norm(nome)}));for(const x of CID){const l=porNome.get(x.k);l?l.push(x):porNome.set(x.k,[x])}
    NOS=n;EST=e;ADJ=n.map(()=>[]);e.forEach((s,i)=>{ADJ[s[0]].push(s[1],s[2],i);ADJ[s[1]].push(s[0],s[2],i)});
    cidadesG();pronto=true;pinta(true)
  }catch(x){avisa('Não carregou tudo. Verifique a internet e recarregue.')}}
const cidadesG=()=>{for(const l of[...Object.values(S.rotas).flatMap(r=>r.ps||[]),...Object.values(S.lugares)])if(l.gid?!l.cidade&&tem(l):!l.ok&&!tem(l)&&l.cidade)situa(l)};
const snaps=new Map(),djs=new Map();
function snap(p){const k=p.lat+','+p.lng;let s=snaps.get(k);if(!s){let b=1e9,j=0;const c=Math.cos(p.lat*rad);for(let i=0;i<NOS.length;i++){const d=((NOS[i][0]-p.lng)*c)**2+(NOS[i][1]-p.lat)**2;if(d<b){b=d;j=i}}s=[j,hav(p,{lat:NOS[j][1],lng:NOS[j][0]})];snaps.set(k,s)}return s}
function dij(o){let r=djs.get(o);if(r)return r;const D=new Float64Array(NOS.length).fill(1e9),P=new Int32Array(NOS.length).fill(-1),H=[[0,o]];D[o]=0;
  while(H.length){const t=H[0],u=H.pop();if(H.length){let i=0;for(;;){let c=2*i+1;if(c>=H.length)break;if(c+1<H.length&&H[c+1][0]<H[c][0])c++;if(H[c][0]>=u[0])break;H[i]=H[c];i=c}H[i]=u}
    if(t[0]>D[t[1]])continue;const a=ADJ[t[1]];
    for(let k=0;k<a.length;k+=3){const d=t[0]+a[k+1];if(d<D[a[k]]){D[a[k]]=d;P[a[k]]=a[k+2];let i=H.length;const v=[d,a[k]];while(i){const q=(i-1)>>1;if(H[q][0]<=d)break;H[i]=H[q];i=q}H[i]=v}}}
  if(djs.size>250)djs.clear();r={D,P};djs.set(o,r);return r}
const RM=new Map,kp=p=>p.lat.toFixed(5)+','+p.lng.toFixed(5);let querOrdem=null,tracoReal=null,aqui=null;
function perna(a,b){const real=RM.get(kp(a)+'|'+kp(b));if(real)return{km:real[0],min:real[1],reta:true};const h=hav(a,b);if(h<12||!pronto)return{km:h*1.35,reta:true};const[x,dx]=snap(a),[y,dy]=snap(b),d=dij(x).D[y]+(dx+dy)*1.3;return d>h*1.9+10?{km:h*1.4,reta:true}:{km:Math.max(d,h*1.05),de:x,ate:y}}
function tracado(a,b){const p=perna(a,b);if(p.reta)return[[a.lng,a.lat],[b.lng,b.lat]];const{P}=dij(p.de),o=[[b.lng,b.lat]];let n=p.ate;o.push(NOS[n]);
  while(n!==p.de){const s=EST[P[n]],m=[];for(let i=3;i<s.length;i+=2)m.push([s[i],s[i+1]]);if(s[1]===n)m.reverse();o.push(...m);n=s[0]===n?s[1]:s[0];o.push(NOS[n])}
  o.push([a.lng,a.lat]);return o.reverse()}
const tem=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng);
const minP=(p,r)=>p.min??minutos(p.km,r),minutos=(km,r)=>km<15?km/28*60:Math.min(15,km)/40*60+(km-15)/r.vel*60;
function calcula(r){/* km e hora de chegada de cada parada */
  let pos=tem(r.ini)?r.ini:null,[Y,M,D]=r.data.split('-').map(Number),[h,m]=(r.saida||'08:00').split(':').map(Number),t=new Date(Y,M-1,D,h,m).getTime(),km=0,falta=0;
  let gps=daqui(r);const it=r.ps.map(p=>{let k=0,mi=0;if(tem(p)){if(p.st==='p'&&gps){pos=gps;gps=null;t=Math.max(t,Date.now())}if(pos){const q=perna(pos,p);k=q.km;mi=minP(q,r)}pos=p}km+=k;
    if(p.st!=='p'){if(p.hr)t=p.hr;return{km:k,t:p.hr||t}}
    falta+=k;t+=mi*6e4;const c=t;t+=r.min*6e4;return{km:k,t:c}});
  if(r.volta&&tem(r.ini)&&pos){const q=perna(pos,r.ini);km+=q.km;falta+=q.km;t+=minP(q,r)*6e4}
  return{it,km,falta,fim:t}}
/* usa a posição do celular quando a rota é de hoje e o GPS está ligado */
const daqui=r=>aqui&&r.data===hoje()&&Date.now()-aqui.t<6e5?aqui:null;
const hora=(t,r)=>{const d=new Date(t),b=new Date(r.data+'T00:00'),n=Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-b)/864e5);return p2(d.getHours())+':'+p2(d.getMinutes())+(n>0?' +'+n+'d':'')};

function otimiza(ini,ps,volta,fixas=new Map,fim=ini){/* fixas: posição -> parada escolhida pela pessoa; as outras se encaixam em volta */
  if(ps.length<2)return ps;const N=[...ps,...(ini?[ini]:[])],n=ps.length,volto=volta&&tem(fim)?ps.map(p=>perna(p,fim).km):null,M=N.map(a=>N.map(b=>a===b?0:perna(a,b).km)),I=ini?n:-1;
  const molde=Array(n).fill(-1),presa=new Set;for(const[k,p]of fixas){const i=ps.indexOf(p);molde[k]=i;presa.add(i)}
  const vagas=molde.flatMap((v,k)=>v<0?[k]:[]),livres=[...ps.keys()].filter(i=>!presa.has(i)),L=livres.length,cheia=f=>{const o=molde.slice();for(let i=0;i<L;i++)o[vagas[i]]=f[i];return o};
  const custo=f=>{const o=cheia(f);let c=I>=0?M[I][o[0]]:0;for(let i=1;i<n;i++)c+=M[o[i-1]][o[i]];return c+(volto?volto[o[n-1]]:0)};
  const m=n+1,F=new Float64Array(m*m);M.forEach((l,i)=>l.forEach((v,j)=>F[i*m+j]=v));const lim=performance.now()+900,o=Int32Array.from(molde),vg=Int32Array.from(vagas),q=new Int32Array(L);
  const cq=()=>{for(let i=0;i<L;i++)o[vg[i]]=q[i];let c=I>=0?F[I*m+o[0]]:0;for(let i=1;i<n;i++)c+=F[o[i-1]*m+o[i]];return volto?c+volto[o[n-1]]:c};
  const melhora=f0=>{const f=Int32Array.from(f0);q.set(f);let c=cq(),ok=true;const tenta=()=>{const d=cq();if(d<c-.01){c=d;f.set(q);ok=true}};
    while(ok&&performance.now()<lim){ok=false;
      for(let i=0;i<L-1;i++)for(let j=i+1;j<L;j++){q.set(f);for(let k=i;k<=j;k++)q[k]=f[i+j-k];tenta()}
      for(let i=0;i<L;i++)for(let j=0;j<L;j++){if(i===j)continue;q.set(f);const x=f[i];if(i<j)for(let k=i;k<j;k++)q[k]=f[k+1];else for(let k=i;k>j;k--)q[k]=f[k-1];q[j]=x;tenta()}}
    return[c,[...f]]};
  let best=null;for(const s of I>=0||!L?[-1]:livres.slice(0,12)){const f=[],r=new Set(livres);let pos=I;
    for(let k=0;k<n;k++){let b=molde[k];if(b<0){if(pos<0)b=s;else for(const x of r)if(b<0||M[pos][x]<M[pos][b])b=x;if(!r.has(b))b=[...r][0];r.delete(b);f.push(b)}pos=b}
    const t=n>70?[custo(f),f]:melhora(f);if(!best||t[0]<best[0])best=t}
  if(n>70)best=melhora(best[1]);return cheia(best[1]).map(i=>ps[i])}
function reordena(r){const f=r.ps.filter(p=>p.st!=='p'),a=r.ps.filter(p=>p.st==='p'),g=a.filter(tem),s=a.filter(p=>!tem(p)),n=g.length;
  const pos=daqui(r)||f.filter(tem).at(-1)||(tem(r.ini)?r.ini:null),fx=new Map,poeEm=(k,p)=>{k=Math.min(n-1,Math.max(0,k));for(let d=0;d<n;d++)for(const q of[k+d,k-d])if(q>=0&&q<n&&!fx.has(q)){fx.set(q,p);return}};
  const pr=g.find(p=>p.fix==='p'),ul=g.find(p=>p.fix==='u');if(pr)poeEm(0,pr);if(ul)poeEm(n-1,ul);
  for(const p of g)if(Number.isInteger(p.fix))poeEm(p.fix-1-f.length,p);
  let k=0;for(const p of otimiza(pr||pos,g.filter(p=>p.prio&&!p.fix),false)){while(k<n-1&&fx.has(k))k++;poeEm(k,p)}
  r.ps=[...f,...otimiza(pos,g,r.volta,fx,r.ini),...s]}

/* ---------- entender endereços ---------- */
function coord(t){t=String(t||'');let m,a,b;const g=/(\d{1,2})°\s*(\d{1,2})['′]\s*([\d.,]+)["″]?\s*([NS])[\s,]+(\d{1,2})°\s*(\d{1,2})['′]\s*([\d.,]+)["″]?\s*([WOEL])/i.exec(t);
  if(g){const f=(d,mi,s)=>+d+mi/60+parseFloat(s.replace(',','.'))/3600;a=f(g[1],g[2],g[3])*(/s/i.test(g[4])?-1:1);b=f(g[5],g[6],g[7])*(/[wo]/i.test(g[8])?-1:1)}
  else if(m=/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(t)||/(-?\d{1,2}\.\d{3,})\s*(?:,|%2C|;|\s)\s*\+?(-?\d{1,2}\.\d{3,})/i.exec(t)||/(-?\d{1,2},\d{3,})\s*[;, ]\s*(-\d{1,2},\d{3,})/.exec(t)){a=+m[1].replace(',','.');b=+m[2].replace(',','.')}
  else return null;return a>-34.5&&a<6&&b>-74.5&&b<-28?{lat:+a.toFixed(6),lng:+b.toFixed(6)}:null}
function cidade(n,uf){const l=porNome.get(norm(n));if(!l)return null;if(uf)return l.find(c=>c.uf===uf)||null;return l.length===1?l[0]:l.find(c=>c.uf===ufPadrao())||null}
const ufPadrao=()=>{const r=R();return r?.ps.at(-1)?.uf||r?.ini?.uf||vivas('lugares').at(-1)?.uf||'PE'};
const CEPS=[[199,'SP'],[289,'RJ'],[299,'ES'],[399,'MG'],[489,'BA'],[499,'SE'],[569,'PE'],[579,'AL'],[589,'PB'],[599,'RN'],[639,'CE'],[649,'PI'],[659,'MA'],[688,'PA'],[689,'AP'],[692,'AM'],[693,'RR'],[698,'AM'],[699,'AC'],[727,'DF'],[729,'GO'],[736,'DF'],[767,'GO'],[769,'RO'],[779,'TO'],[788,'MT'],[799,'MS'],[879,'PR'],[899,'SC'],[999,'RS']];
const ufCep=c=>{const d=String(c||'').replace(/\D/g,'');return d.length===8?CEPS.find(x=>+d.slice(0,3)<=x[0])?.[1]:null};
function entende(t){const p=vazia();t=String(t).replace(/\t|;|\|/g,', ').replace(/\s+/g,' ').trim();const g=coord(t);if(g)Object.assign(p,g,{ok:true});
  let m=/\b(\d{5})-?(\d{3})\b/.exec(t);if(m&&!g){p.cep=m[1]+'-'+m[2];t=t.replace(m[0],'')}
  if(!g&&(m=/\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/.exec(t))){p.tel=m[0];t=t.replace(m[0],'')}
  if(g){t=t.replace(/https?:\S+/g,'').replace(/-?\d{1,2}\.\d{3,}/g,'')}
  let uf=null;const pt=t.replace(/\bCEP\b:?/i,'').replace(/\bpernambuco\b/i,'PE').split(/,|\s[-–]\s|\/|\s-|-\s/).map(s=>s.trim()).filter(Boolean);
  for(let i=pt.length-1;i>=0;i--){const x=pt[i].toUpperCase();if(UFS.includes(x)){uf=x;pt.splice(i,1);break}const w=/^(.+)\s([A-Z]{2})$/.exec(pt[i]);if(w&&UFS.includes(w[2])){uf=w[2];pt[i]=w[1];break}}
  uf??=ufCep(p.cep);
  for(let i=pt.length-1;i>=0;i--){const c=cidade(pt[i],uf);if(c){p.cidade=c.nome;p.uf=c.uf;pt.splice(i,1);break}}
  if(!p.cidade){const w=pt.join(' ').split(' ');for(let k=Math.min(5,w.length);k&&!p.cidade;k--){const c=cidade(w.slice(-k).join(' '),uf);if(c){p.cidade=c.nome;p.uf=c.uf;const l=pt.length-1;if(norm(pt[l]).endsWith(c.k))pt[l]=pt[l].split(' ').slice(0,-k).join(' ')}}}
  p.uf||=uf||'';
  const RUA=/^(r\.?|rua|av\.?|avenida|tv\.?|travessa|rod\.?|rodovia|estrada|s[ií]tio|fazenda|pra[cç]a|p[cç]a\.?|alameda|loteamento|conjunto|br|pe|vila|beco|quadra)\b/i;
  const q=pt.filter(Boolean);if(q.length>1&&!RUA.test(q[0])&&q.slice(1).some(x=>RUA.test(x)))p.nome=q.shift();p.end=q.join(', ');return situa(p)}
const vazia=()=>({id:uid(),nome:'',end:'',bairro:'',cidade:'',uf:'',cep:'',tel:'',vol:1,obs:'',lat:null,lng:null,ok:false,prio:false,st:'p',hr:null,motivo:''});
function situa(p){/* preenche coordenada pela cidade, ou cidade pela coordenada */
  if(tem(p)&&p.ok){if(!p.cidade&&CID.length){const c=CID.reduce((b,x)=>{const d=hav(x,p);return d<b[0]?[d,x]:b},[1e9,null])[1];p.cidade=c.nome;p.uf=c.uf}return p}
  const g=guardado(p);if(g&&tem(g)&&g.ok&&mesmoEnd(g,p)){p.lat=g.lat;p.lng=g.lng;p.ok=true;return p}
  if(p.rua&&p.rua.k===ke(p)){p.lat=p.rua.lat;p.lng=p.rua.lng;p.ok=false;return p}
  const c=p.cidade&&cidade(p.cidade,p.uf);if(c){p.lat=c.lat;p.lng=c.lng;p.cidade=c.nome;p.uf=c.uf}else{p.lat=p.lng=null}p.ok=false;return p}
const ke=p=>norm(p.end)+'|'+norm(p.cidade),mesmoEnd=(a,b)=>a.gid&&a.gid===b.gid||norm(a.end)&&ke(a)===ke(b);
const guardado=p=>{const l=vivas('lugares');return l.find(x=>mesmoEnd(x,p)&&norm(x.nome)===norm(p.nome))||l.find(x=>mesmoEnd(x,p))||(norm(p.nome)&&l.find(x=>norm(x.nome)===norm(p.nome)&&norm(x.cidade)===norm(p.cidade)))||null};
function problemas(p,r){const o=[];
  if(!tem(p))o.push('Cidade não reconhecida');else if(!p.ok)o.push(p.rua?.k===ke(p)?'Achado pelo mapa, confirme se é aqui':'Só a cidade está no mapa, o local exato não foi confirmado');
  const u=ufCep(p.cep);if(u&&p.uf&&u!==p.uf)o.push(`CEP é de ${u}, mas a cidade está em ${p.uf}`);
  const z=p.cepi;if(z&&z.cep===String(p.cep).replace(/\D/g,'')&&p.cidade&&norm(z.cidade)!==norm(p.cidade))o.push(`CEP é de ${z.cidade} - ${z.uf}, não de ${p.cidade}`);
  const c=p.cidade&&cidade(p.cidade,p.uf);if(c&&tem(p)&&p.ok){const d=hav(c,p);if(d>60)o.push(`O ponto marcado fica a ${fkm(d)} km de ${c.nome}`)}
  if(r){const i=r.ps.findIndex(x=>x.id!==p.id&&mesmoEnd(x,p));if(i>=0)o.push('Mesmo endereço da parada '+(i+1))}
  const g=norm(p.nome)&&vivas('lugares').filter(x=>norm(x.nome)===norm(p.nome));if(g&&g.length&&p.end&&!g.some(x=>mesmoEnd(x,p)))o.push(`Diferente do endereço guardado para ${p.nome}: ${linha(g[0])}`);
  return o}
const linha=p=>[p.end,p.bairro,p.cidade&&p.cidade+(p.uf?' - '+p.uf:''),p.cep].filter(Boolean).join(', ');
const titulo=p=>p.nome||p.end||p.gq||p.cidade||'Parada sem endereço';
const sub=p=>{if(p.gid&&!p.nome&&!p.end)return p.cidade?p.cidade+' - '+p.uf:'';const l=p.nome?linha(p):p.end?[p.bairro,p.cidade&&p.cidade+(p.uf?' - '+p.uf:''),p.cep].filter(Boolean).join(', '):[p.uf,p.cep].filter(Boolean).join(', ');return l};
const texto=p=>encodeURIComponent(linha({...p})+', Brasil');
const exato=p=>tem(p)&&p.ok&&!p.centro;
const gmaps=p=>'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+(exato(p)?p.lat+','+p.lng:texto(p))+(p.gid?'&destination_place_id='+encodeURIComponent(p.gid):'');
const gbusca=p=>'https://www.google.com/maps/search/?api=1&query='+texto(p);
const waze=p=>'https://waze.com/ul?navigate=yes&'+(exato(p)?`ll=${p.lat},${p.lng}`:'q='+texto(p));
const zap=p=>{let d=String(p.tel||'').replace(/\D/g,'');if(d.length<10)return'';if(d.length<12)d='55'+d;return`https://wa.me/${d}?text=`+encodeURIComponent(`Olá${p.nome?', '+p.nome:''}! Sou o entregador e estou a caminho com sua encomenda.`)};
const lk=(h,t,c='')=>`<a class="b ${c}" target="_blank" rel="noopener" href="${esc(h)}">${t}</a>`;

/* ---------- painel ---------- */
let ult=null;
function pinta(enquadra){const r=R(),c=$('#conteudo');$('#nome span').textContent=r?r.nome:'Rota Certa';$('#add').hidden=$('#menu').hidden=!r;
  if(!r){$('#res').textContent='';const n=vivas('rotas').length;
    c.innerHTML=`<div class="vz"><h2>Monte a rota de hoje</h2><p>Adicione as paradas e o app coloca na melhor ordem, avisa endereço suspeito e abre a navegação.</p><div class="col"><button class="pri" data-a="criar">Criar rota</button>${n?'<button data-a="rotas">Abrir uma rota guardada</button>':''}<button data-a="exemplo">Ver um exemplo pronto</button></div></div>`;desenha();return}
  const k=calcula(r);ult={id:r.id,k};const pd=r.ps.filter(p=>p.st==='p'),at=pd[0],pr=pd.filter(p=>problemas(p,r).length);
  $('#res').textContent=r.ps.length?`Término ${hora(k.fim,r)} · ${r.ps.length} ${r.ps.length===1?'parada':'paradas'} · ${fkm(k.km)} km`:'Nenhuma parada ainda';
  let h='';
  if(!r.ini&&!daqui(r))h+=`<button class="av" data-a="rota"><span>Ligue o GPS ou informe de onde você sai</span>${ic('pin')}</button>`;
  if(at){const i=r.ps.indexOf(at),w=zap(at);h+=`<div class="placa"><div><div class="l"><h2>${esc(titulo(at))}</h2>${k.it[i].km>.05?`<span class="km">${fkm(k.it[i].km)} km</span>`:''}</div><p>${esc(sub(at))}</p><p>Próxima parada, chegada por volta de ${hora(k.it[i].t,r)}${at.vol>1?`, ${esc(at.vol)} volumes`:''}</p>${at.obs?`<p>${esc(at.obs)}</p>`:''}<div class="a">${lk(gmaps(at),'Google Maps','go')}${lk(waze(at),'Waze')}<button class="ok" data-a="entregue" data-i="${esc(at.id)}">Entregue</button><button data-a="falhou" data-i="${esc(at.id)}">Não entregue</button>${w?lk(w,'Avisar no WhatsApp'):''}</div></div></div>`}
  if(pr.length)h+=`<button class="av" data-a="probs"><span>${pr.length===1?'1 endereço para conferir':pr.length+' endereços para conferir'}</span>${ic('pin')}</button>`;
  if(!r.ps.length)h+=`<div class="vz"><h2>Coloque a primeira parada</h2><p>Digite uma cidade ou endereço completo, fotografe a etiqueta no Leitor ou cole várias de uma vez em Lista.</p></div>`;
  h+='<ol class="p">'+r.ps.map((p,i)=>{const e=p.st==='p'?problemas(p,r):[];return`<li id="p-${esc(p.id)}" class="${p.st==='e'?'f':p.st==='f'?'x':p===at?'at':''}"><div class="n" data-a="parada" data-i="${esc(p.id)}"><b>${i+1}</b><span>${hora(k.it[i].t,r)}</span></div><button class="c" data-a="parada" data-i="${esc(p.id)}"><span class="cod">ID ${esc(p.cod)}</span><b>${esc(titulo(p))}</b><small>${esc(sub(p))}</small>${p.st==='e'?'<small>Entregue</small>':p.st==='f'?`<small class="w">Não entregue: ${esc(p.motivo)}</small>`:e.map(x=>`<small class="w">${esc(x)}</small>`).join('')}${p.st!=='p'?'':p.fix?`<small>${p.fix==='p'?'Primeira':p.fix==='u'?'Última':'Número'}, escolhida por você</small>`.replace('Número, escolhida','Número escolhido'):p.prio?'<small>Urgente</small>':''}</button></li>`}).join('')+'</ol>';
  if(r.ps.length){const e=r.ps.filter(p=>p.st==='e').length,f=r.ps.filter(p=>p.st==='f').length;h+=at?(pd.length>2?'<button id="fim" class="pri" data-a="otimizar">Otimizar ordem das paradas</button>':''):`<div class="vz"><h2>Rota concluída</h2><p>${e} ${e===1?'entregue':'entregues'}, ${f} não ${f===1?'entregue':'entregues'}, cerca de ${fkm(k.km)} km.</p><div class="col">${f?'<button class="pri" data-a="refazer">Criar rota com as não entregues</button>':''}<button data-a="criar">Criar outra rota</button></div></div>`}
  c.innerHTML=h;linhas=null;if(enquadra)enq();desenha();agenda();if(GM)hidrata([r.ini,...r.ps.filter(p=>p.st==='p').slice(0,12)])}

/* ---------- janelas ---------- */
const dg=$('#dg');let acoes={};
function janela(t,h,ac={}){dg.classList.remove('alto');delete dg.dataset.par;mini?.acaba();mini=null;acoes=ac;dg.innerHTML=`<div class="hd"><h2>${esc(t)}</h2><button class="ic" data-a="fecha" aria-label="Fechar">${ic('x')}</button></div><div class="bd">${h}</div>`;if(!dg.open)dg.showModal();if(!TO.hidden)poeAviso();dg.scrollTop=0}
const fecha=()=>{if(dg.open)dg.close()};
dg.addEventListener('close',()=>{mini?.acaba();mini=null;if(dg.contains(TO))document.body.append(TO)});
dg.addEventListener('click',e=>{if(e.target===dg)fecha()});
const V=id=>dg.querySelector('#'+id);
const acha=id=>R()?.ps.find(p=>p.id===id);
const opUF=u=>'<option value="">UF</option>'+UFS.map(x=>`<option${x===u?' selected':''}>${x}</option>`).join('');

function adicionar(){TO.hidden=true;janela('Adicionar parada',`<input id="q" type="search" placeholder="Empresa, rua, CEP ou cidade" autocomplete="off" enterkeyhint="search" aria-label="Buscar"><div id="qr"></div><div id="qw" aria-live="polite"></div><div id="ql"></div>`,{
    web(b){escolhe(web[+b.dataset.i],V('q').value)},
    async mais(){const t=V('q').value.trim(),b=V('qw');b.innerHTML='<p class="mut">Procurando…</p>';try{web=await procuraMais(t)}catch{web=[]}if(V('q')?.value.trim()===t)mostraWeb(true)}});
  dg.classList.add('alto');let web=[],tp,vez=0;
  const mostraWeb=fim=>{V('qw').innerHTML=web.map((x,i)=>`<button class="it" data-a="web" data-i="${i}">${ic('pin')}<span><b>${esc(x.tit)}</b><small>${esc(x.sub())}</small></span></button>`).join('')||(fim?'<p class="mut" style="padding:8px 0">Não encontrei no mapa gratuito. Procure no Google Maps, copie as coordenadas e cole aqui.</p>':'');if(web.length&&fonte)V('qw').insertAdjacentHTML('beforeend',fonte==='g'?'<p translate="no" style="text-align:right;font-size:14px;padding-top:6px">Google Maps</p>':`<p class="mut" style="text-align:right;font-size:13px;padding-top:6px">${GM?'O Google não respondeu. ':''}© OpenStreetMap</p>`)};
  const f=()=>{const t=V('q').value.trim(),k=norm(t),n=++vez;clearTimeout(tp);web=[];
    const lg=vivas('lugares').filter(l=>!k||norm(titulo(l)+' '+linha(l)).includes(k)).sort((a,b)=>b.upd-a.upd).slice(0,k?3:8);let h=lg.map(l=>`<button class="it" data-a="dolugar" data-i="${esc(l.id)}">${ic('casa')}<span><b>${esc(titulo(l))}</b><small>${esc(sub(l))}</small></span></button>`).join('');
    if(k.length>1){const u=ufPadrao();h+=CID.filter(c=>c.k.startsWith(k)).sort((x,y)=>(y.uf===u)-(x.uf===u)||x.k.length-y.k.length).slice(0,3).map(c=>`<button class="it" data-a="dacidade" data-n="${esc(c.nome)}" data-u="${c.uf}">${ic('pin')}<span><b>${esc(c.nome)}</b><small>${c.uf}, centro da cidade</small></span></button>`).join('')}
    V('qr').innerHTML=h||(t?'':'<p class="mut">Digite o nome da empresa ou o endereço. Os que você guardar aparecem aqui.</p>');
    const g=coord(t),busca=k.length>2&&!g;V('qw').innerHTML=busca?`<p class="mut" style="padding:8px 0">${navigator.onLine?'Procurando…':'Sem internet para pesquisar.'}</p>`:'';
    V('ql').innerHTML=t?`<button class="it" data-a="livre">${ic('plus')}<span><b>Usar “${esc(t)}”</b><small>Preencher os dados eu mesmo</small></span></button>${busca?`<div class="g2" style="margin-top:12px"><button data-a="mais">Procurar melhor</button>${lk('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(t),'Ver no Google')}</div>`:''}`:'';
    if(busca&&navigator.onLine)tp=setTimeout(async()=>{let l=null;try{l=await procura(t)}catch{}if(n!==vez||!V('qw'))return;if(!l){V('qw').innerHTML='<p class="mut" style="padding:8px 0">A busca não respondeu. Toque em Procurar melhor.</p>';return}web=l;mostraWeb(true);
      for(const x of l.slice(0,4)){if(x.pred||x.cep&&!/000$/.test(x.cep))continue;await espera(250);if(n!==vez||!V('qw'))return;if(await achaCep(x)&&n===vez&&V('qw')){const e=V('qw').querySelector(`[data-i="${l.indexOf(x)}"] small`);if(e)e.textContent=x.sub()}}},400)};
  V('q').oninput=f;V('q').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(coord(V('q').value))form(entende(V('q').value),true);else V('q').blur()}};f();V('q').focus()}
async function escolhe(x,q){if(x.pred){if(x.indo)return;x.indo=true;TO.hidden=true;try{await detalhaG(x)}catch{avisa('O Google não mandou esse endereço agora. Tente de novo.');return}finally{x.indo=false}if(!V('q'))return;if(x.cid&&x.cidade){const c=cidade(x.cidade,x.uf);if(c){G.dacidade({dataset:{n:c.nome,u:c.uf}});return}}if(x.via)x.num=''}
  const p=vazia(),num=/(?:^|[\s,])(\d{1,5})(?=$|[\s,])/.exec(String(q).replace(/\b\d{5}-?\d{3}\b/g,'').replace(/^\s*\d+/,''));
  Object.assign(p,{nome:x.emp?x.tit:'',end:x.rua+(x.num?', '+x.num:x.rua&&num&&!norm(x.rua).split(' ').includes(num[1])&&!x.emp?', '+num[1]:''),bairro:x.bairro,cidade:x.cidade,uf:x.uf,cep:x.cep});
  if(!tem(x)){form(situa(p),true);return}
  if(x.emp||x.num){Object.assign(p,{lat:x.lat,lng:x.lng,ok:true});if(x.gid)Object.assign(p,{gid:x.gid,gq:String(q).trim(),gt:Date.now(),gok:true,gemp:!!x.emp,gn:x.tit});const g=vivas('lugares').find(y=>p.gid&&y.gid===p.gid||norm(y.nome)===norm(p.nome)&&mesmoEnd(y,p)),{st,hr,motivo,prio,vol,...l}=p;grava('lugares',{...l,tel:g?.tel||'',obs:g?.obs||'',id:g?.id||uid(),upd:g?.upd||0});p.tel=g?.tel||'';p.obs=g?.obs||'';fecha();poe([p],titulo(p)+' adicionada');return}
  p.rua={lat:x.lat,lng:x.lng,k:ke(p),gt:x.gid?Date.now():0};form(situa(p),true)}
function poe(ps,msg){muda(r=>{r.ps.push(...ps)},msg,true);enq();desenha()}

let mini=null;
function form(p0,novo,lugar){TO.hidden=true;const p={...vazia(),...p0};let pt=tem(p)&&p.ok?{lat:p.lat,lng:p.lng}:null,centro=!!p.centro;
  janela(lugar?'Endereço guardado':novo?'Conferir parada':'Editar parada',`<label>Cliente ou nome<input id="f-nome" value="${esc(p.nome)}" autocomplete="off"></label><label>Rua e número<input id="f-end" value="${esc(p.end)}" autocomplete="off"></label>
<div class="g2"><label>Bairro<input id="f-bairro" value="${esc(p.bairro)}"></label><label>CEP<input id="f-cep" value="${esc(p.cep)}" inputmode="numeric"></label></div>
<div class="g31"><label>Cidade<input id="f-cidade" list="cids" value="${esc(p.cidade)}" autocomplete="off"></label><label>Estado<select id="f-uf">${opUF(p.uf)}</select></label></div><datalist id="cids"></datalist>
<div class="cx" id="f-loc"></div>
<div class="g2"><label>Telefone<input id="f-tel" value="${esc(p.tel)}" inputmode="tel"></label>${lugar?'':`<label>Volumes<input id="f-vol" type="number" min="1" value="${esc(p.vol||1)}"></label>`}</div>
<label>Observação<input id="f-obs" value="${esc(p.obs)}" placeholder="Ponto de referência, portão, quem recebe"></label>
${lugar?'':`<label class="ck"><input type="checkbox" id="f-prio"${p.prio?' checked':''}>Urgente, entregar entre as primeiras</label><label class="ck"><input type="checkbox" id="f-guarda"${p.nome||p.end?' checked':''}>Guardar este endereço para as próximas rotas</label>`}
<button class="pri" data-a="salva">${novo?'Adicionar à rota':'Salvar'}</button>${lugar?'<button class="no" data-a="apagalugar">Apagar endereço</button>':''}`,{
   salva(){const q=le();if(!q.cidade&&!q.end&&!q.nome&&!pt){avisa('Preencha pelo menos a cidade ou o endereço.');return}
     if(lugar){grava('lugares',limpo(q,p.id));fecha();locais();return}
     if(V('f-guarda').checked&&(q.nome||q.end)){const g=vivas('lugares').find(x=>norm(x.nome)===norm(q.nome)&&mesmoEnd(x,q));grava('lugares',limpo(q,g?.id||uid()))}
     fecha();if(novo)poe([q],'Parada adicionada');else muda(r=>{r.ps=r.ps.map(x=>x.id===q.id?q:x)},'Parada atualizada',true)},
   apagalugar(){const l=S.lugares[p.id];l.del=true;grava('lugares',l);locais();avisa('Endereço apagado',()=>{delete l.del;grava('lugares',l);locais()})},
   aquimapa(){const c=mini.centro();usa(c)},
   async acha(){const q=le(true);if(!q.end&&!q.bairro&&!q.cidade){avisa('Preencha a rua e a cidade primeiro.');return}V('f-res').innerHTML='<p>Buscando…</p>';let l;try{l=await geo(q)}catch{l=null}const b=V('f-res');if(!b)return;
     if(!l){b.innerHTML='<p>Sem conexão com a busca. Arraste o mapa para marcar.</p>';return}if(!l.length){b.innerHTML='<p>O mapa não conhece esse endereço. Arraste até o ponto certo.</p>';return}
     b.innerHTML=l.map((x,i)=>`<button class="it" data-a="vai" data-y="${x.lat}" data-x="${x.lng}">${ic('pin')}<span>${esc(x.txt)}</span></button>`).join('');mini.ver(l[0].lat,l[0].lng,17)},
   vai(b){mini.ver(+b.dataset.y,+b.dataset.x,17)},
   estou(){navigator.geolocation?.getCurrentPosition(g=>{if(g.coords.accuracy>150)avisa('GPS impreciso agora. Confira o ponto no mapa.');mini?.ver(g.coords.latitude,g.coords.longitude,18)},()=>avisa('Libere a localização para este site no navegador.'),{enableHighAccuracy:true,timeout:15000})},
   tirapt(){pt=null;centro=false;loc()},
   centro(){const q=le(true),c=cidade(q.cidade,q.uf);if(!c){avisa('Escolha uma cidade da lista primeiro.');return}pt={lat:c.lat,lng:c.lng};centro=true;loc()}});
  const limpo=(q,id)=>{const{st,hr,motivo,prio,vol,...l}=q;return{...l,id,upd:S.lugares[id]?.upd||0}};
  const le=cru=>{const q={...p};for(const k of['nome','end','bairro','cep','cidade','uf','tel','obs'])q[k]=V('f-'+k).value.trim();if(!lugar){q.vol=Math.max(1,+V('f-vol').value||1);q.prio=V('f-prio').checked}
    q.centro=centro;if(pt)Object.assign(q,pt,{ok:true});else{q.ok=false;q.lat=q.lng=null}
    if(!cru&&p.gid){const mud=ke(q)!==ke(p),pto=q.lat!==p.lat||q.lng!==p.lng;if(mud||pto){for(const k of['gid','gq','gt','gok','gemp','gn'])delete q[k];if(mud&&!pto){q.ok=false;q.lat=q.lng=null}}}
    if(!cru)situa(q);return q};
  const loc=()=>{const q=le(true);const b=V('f-loc');b.className='cx'+(pt?'':' w');
    if(pt){const e=problemas({...q,...pt,ok:true},null);b.innerHTML=`<p><b>${centro?'Vai até o centro da cidade':'Local exato confirmado'}</b>${centro?'':'<br>'+pt.lat+', '+pt.lng}</p>${e.map(x=>`<p style="color:var(--warn)">${esc(x)}</p>`).join('')}<button data-a="tirapt">Trocar local</button>`}
    else{const l=le();b.innerHTML=`<p><b>Confirme o local exato</b><br>Arraste o mapa até a marca ficar no lugar certo e confirme.</p><div style="position:relative"><div id="mini"></div><svg class="i" style="position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-39px 0 0 -22px;z-index:1;pointer-events:none;color:#15201b;fill:#ffd21f"><use href="#i-pin"/></svg></div><button class="pri" data-a="aquimapa">Confirmar este ponto</button><div class="g2"><button data-a="acha">Buscar endereço</button><button data-a="estou">Estou no local</button></div><div id="f-res"></div><button data-a="centro">Basta o centro da cidade</button><details><summary class="mut">Colar coordenadas do Google Maps</summary><p style="margin:8px 0"><a class="b" id="f-ver" target="_blank" rel="noopener">Abrir no Google Maps</a></p><input id="f-xy" placeholder="-8.4189, -37.0539" aria-label="Coordenadas ou link do Maps" autocomplete="off"></details>`;ver();
      mini?.acaba();mini=novoMapa(V('mini'),true);const c0=tem(l)?l:aqui||{lat:-8.4,lng:-37.5};mini.ver(c0.lat,c0.lng,tem(l)?(l.rua?17:14):8);setTimeout(()=>mini&&V('mini')&&mini.mede(),60);
      V('f-xy').oninput=e=>{const g=coord(e.target.value);if(g)usa(g);else if(/goo\.gl|maps\.app/.test(e.target.value))avisa('Link curto não traz o ponto. Copie os números das coordenadas.')}}};
  const usa=g=>{pt={lat:+g.lat.toFixed(6),lng:+g.lng.toFixed(6)};centro=false;if(!V('f-cidade').value){const s=situa({...vazia(),...pt,ok:true});V('f-cidade').value=s.cidade;V('f-uf').value=s.uf}loc()};
  V('f-cep').addEventListener('input',async()=>{const c=V('f-cep').value.replace(/\D/g,'');if(c.length!==8)return;const z=await viaCep(c);if(!z||!V('f-cep')||V('f-cep').value.replace(/\D/g,'')!==c)return;p.cepi=z;
    if(!V('f-cidade').value){V('f-cidade').value=z.cidade;V('f-uf').value=z.uf}else if(norm(V('f-cidade').value)!==norm(z.cidade))avisa(`Atenção: esse CEP é de ${z.cidade} - ${z.uf}`);
    if(!V('f-bairro').value)V('f-bairro').value=z.bairro;if(!V('f-end').value&&z.rua)V('f-end').value=z.rua+', ';if(!pt)loc()});
  const ver=()=>{const a=V('f-ver');if(a)a.href=gbusca(le(true))};
  for(const k of['end','bairro','cep','uf'])V('f-'+k).addEventListener('input',()=>{if(centro&&k==='uf'){pt=null;centro=false;loc()}else ver()});
  V('f-cidade').addEventListener('input',e=>{const k=norm(e.target.value),u=V('f-uf').value;V('cids').innerHTML=k.length>1?CID.filter(c=>c.k.startsWith(k)&&(!u||c.uf===u)).slice(0,10).map(c=>`<option value="${esc(c.nome)}">${c.uf}</option>`).join(''):'';if(!u){const c=cidade(e.target.value);if(c)V('f-uf').value=c.uf}if(centro){pt=null;centro=false;loc()}else ver()});
  loc()}

function parada(id){const r=R(),p=acha(id);if(!p)return;S.sel=id;if(p.gid&&!p.gok&&GM&&!tentou.has(p.id))hidrata([p]).then(()=>{if(p.gok&&dg.open&&dg.dataset.par===id)parada(id)});
  const i=r.ps.indexOf(p),w=zap(p),e=problemas(p,r),ab=p.st==='p',k=calcula(r).it[i],li=(a,n,t,m='',c='')=>`<button class="it op ${c}" data-a="${a}">${ic(n)}<span>${t}${m?`<small>${m}</small>`:''}</span>${c?'':ic('dir')}</button>`,
    ll=(h,n,t)=>`<a class="b it op" target="_blank" rel="noopener" href="${esc(h)}">${ic(n)}<span>${t}</span>${ic('dir')}</a>`;desenha();
  janela(titulo(p),`<p class="sit ${ab?'':p.st}"><b>${i+1}/${r.ps.length}</b> ${ab?'Chegada por volta de '+hora(k.t,r):p.st==='e'?'Entregue às '+hora(k.t,r):'Não entregue às '+hora(k.t,r)+(p.motivo?': '+esc(p.motivo):'')}${p.vol>1?`, ${esc(p.vol)} volumes`:''}</p>
${ab&&e.length?`<div>${e.map(x=>`<p style="color:var(--warn)">${esc(x)}</p>`).join('')}</div>`:''}
<div class="g3"><a class="b pri" target="_blank" rel="noopener" href="${esc(gmaps(p))}">${ic('nav')}Navegar</a>${ab?`<button data-a="nao">${ic('cxx')}Não entregue</button><button data-a="ok">${ic('cxok')}Entregue</button>`:`<button data-a="volta" style="grid-column:span 2">${ic('volta')}Voltar para pendente</button>`}</div>
<div>${li('nota','nota',p.obs?esc(p.obs):'<span class="mut">Adicionar nota</span>')}${li('edita','pin',ab&&!p.ok?'Corrigir o local':'Endereço',esc(sub(p)))}${li('cod','id','ID '+esc(p.cod),'Número do pacote, não muda quando a rota muda')}${ab&&tem(p)?li('posi','fit','Posição na rota',p.fix==='p'?'Primeira, escolhida por você':p.fix==='u'?'Última, escolhida por você':p.fix?'Número escolhido por você':'Escolhida pelo app'):''}${ll(waze(p),'nav','Abrir no Waze')}${w?ll(w,'zap','Avisar no WhatsApp'):''}</div>
<div class="cinza">${li('edita','lapis','Editar parada')}${li('dupl','dupl','Duplicar parada')}${li('tira','lixo','Remover parada','','no')}</div>`,{
   edita(){form(p,false)},ok(){fecha();marca(id,'e')},nao(){motivo(id)},volta(){fecha();muda(r=>{const x=r.ps.find(x=>x.id===id);x.st='p';x.hr=null;x.motivo=''},'',true)},
   tira(){fecha();muda(r=>{r.ps=r.ps.filter(x=>x.id!==id)},'Parada removida',true)},
   dupl(){const c={...JSON.parse(JSON.stringify(p)),id:uid(),cod:undefined,fix:null,st:'p',hr:null,motivo:''};fecha();muda(r=>{r.ps.splice(r.ps.findIndex(x=>x.id===id)+1,0,c)},'Parada duplicada',true);parada(c.id)},
   nota(){janela('Nota da parada',`<textarea id="nt" rows="4" aria-label="Nota" placeholder="Ponto de referência, portão, quem recebe">${esc(p.obs)}</textarea><button class="pri" data-a="ok">Salvar nota</button>`,{ok(){const v=V('nt').value.trim();muda(r=>{r.ps.find(x=>x.id===id).obs=v});parada(id)}});V('nt').focus()},
   cod(){janela('ID do pacote',`<p class="mut">É o número que você escreve no pacote. Ele fica igual mesmo quando a ordem da rota muda.</p><label>ID<input id="cd" type="number" min="1" max="9999" value="${esc(p.cod)}"></label><button class="pri" data-a="ok">Salvar ID</button>`,{ok(){const v=Math.trunc(+V('cd').value);if(!(v>0&&v<1e4)){avisa('Digite um número de 1 a 9999.');return}const o=R().ps.find(x=>x.id!==id&&x.cod===v);if(o){avisa(`O ID ${v} já é de ${titulo(o)}.`);return}muda(r=>{r.ps.find(x=>x.id===id).cod=v});parada(id)}})},
   posi(){janela('Posição na rota',`<p class="mut">Você escolhe esta parada, o app reorganiza as outras.</p><div class="g2"><button data-a="pri">${p.fix==='p'?'É a primeira':'Fazer primeiro'}</button><button data-a="ult">${p.fix==='u'?'É a última':'Deixar por último'}</button></div><label>Ou escolha o número<select id="pos">${r.ps.map((x,j)=>x.st==='p'&&tem(x)?`<option value="${j+1}"${j===i?' selected':''}>${j+1}</option>`:'').join('')}</select></label>${p.fix?'<button data-a="solta">Deixar o app escolher</button>':''}`,{pri(){fixa('p')},ult(){fixa('u')},solta(){fixa(null)}});V('pos').onchange=e=>fixa(+e.target.value)}});
  dg.dataset.par=id;
  const fixa=v=>{fecha();let q=0;muda(r=>{const x=r.ps.find(x=>x.id===id);for(const y of r.ps)if(v&&y.fix===v)y.fix=null;x.fix=v;reordena(r);querOrdem=r.id;q=r.ps.indexOf(x)+1},v==='p'?'Agora é a primeira. Rota recalculada':v==='u'?'Agora é a última. Rota recalculada':v?'Parada fixada no número '+v+'. Rota recalculada':'Posição liberada. Rota recalculada');enq();desenha()}}
function marca(id,st,mot=''){const p=acha(id);if(!p)return;const fora=R().ps.find(x=>x.st==='p')!==p;muda(r=>{const x=r.ps.find(x=>x.id===id);x.st=st;x.hr=Date.now();x.motivo=mot;r.ps=r.ps.filter(y=>y!==x);const n=r.ps.findIndex(y=>y.st==='p');r.ps.splice(n<0?r.ps.length:n,0,x)},st==='e'?titulo(p)+' entregue':'Marcada como não entregue',fora);$('#painel').scrollTop=0}
function motivo(id){const M=['Ninguém em casa','Endereço errado','Endereço não encontrado','Recusou receber','Comércio fechado','Outro motivo'];janela('Por que não entregou?',M.map((m,i)=>`<button data-a="m" data-i="${i}">${m}</button>`).join(''),{m(b){fecha();marca(id,'f',M[b.dataset.i])}})}

function rotas(){const l=vivas('rotas').sort((a,b)=>b.data.localeCompare(a.data)||b.upd-a.upd);
  janela('Suas rotas',`<button class="pri" data-a="criar">Criar rota</button><div>${l.map(r=>`<div class="row"><button class="it" data-a="abre" data-i="${esc(r.id)}"><span><b>${esc(r.nome)}</b><small>${r.data.split('-').reverse().join('/')}, ${r.ps.filter(p=>p.st!=='p').length} de ${r.ps.length} feitas</small></span></button><button class="ic no" data-a="apaga" data-i="${esc(r.id)}" aria-label="Apagar ${esc(r.nome)}">${ic('lixo')}</button></div>`).join('')}</div><button data-a="locais">Endereços guardados</button><button data-a="chaveG">${GM?'Busca do Google: ligada':'Ligar busca do Google'}</button><div class="g2"><button data-a="salvacopia">Salvar cópia</button><button data-a="abrecopia">Abrir cópia</button></div><p class="mut">As rotas ficam só neste aparelho. Salve uma cópia de vez em quando. <a href="privacidade.html" style="color:var(--link)">Termos e privacidade</a></p>${l.some(r=>r.ex)?'':'<button data-a="exemplo">Ver um exemplo pronto</button>'}`,{
   abre(b){S.atual=b.dataset.i;S.sel=null;lset('rc.atual',S.atual);fecha();pinta(true)},
   apaga(b){const r=S.rotas[b.dataset.i];r.del=true;grava('rotas',r);pinta(true);rotas();avisa('Rota apagada',()=>{delete r.del;grava('rotas',r);pinta(true);if(dg.open)rotas()})}})}
function locais(){const l=vivas('lugares').sort((a,b)=>titulo(a).localeCompare(titulo(b),'pt'));
  janela('Endereços guardados',`<input id="lq" placeholder="Buscar" aria-label="Buscar endereço guardado"><div id="lr"></div><button data-a="novolugar">Guardar um endereço novo</button>`,{edl(b){form(S.lugares[b.dataset.i],false,true)},novolugar(){form(vazia(),false,true)}});
  const f=()=>{const k=norm(V('lq').value);V('lr').innerHTML=l.filter(x=>norm(titulo(x)+' '+linha(x)).includes(k)).map(x=>`<button class="it" data-a="edl" data-i="${esc(x.id)}">${ic('pin')}<span><b>${esc(titulo(x))}</b><small>${esc(sub(x))}${x.ok?'':', local não confirmado'}</small></span></button>`).join('')||'<p class="mut">Nenhum endereço aqui ainda. Ao adicionar uma parada com nome ou rua, ela fica guardada.</p>'};V('lq').oninput=f;f()}

function dadosRota(nv){TO.hidden=true;let ts,vs=0,sgs=[],sgq='';const r=nv?null:R(),b=r||{},a=vivas('rotas').sort((x,y)=>y.upd-x.upd)[0];let ini=r?r.ini:a&&!a.ex&&!a.ini?.gps?a.ini:null;
  const d=new Date,dia=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'][d.getDay()];
  janela(nv?'Criar rota':'Dados da rota',`<label>Nome da rota<input id="r-nome" value="${esc(r?b.nome:`${dia} ${p2(d.getDate())}/${p2(d.getMonth()+1)}`)}"></label>
<label>De onde você sai<input id="r-ini" value="${esc(ini?.txt||'')}" placeholder="Cidade ou endereço guardado" autocomplete="off"></label><div id="r-sug"></div><button data-a="daqui" id="r-gps">${ic('gps')}Usar minha localização atual</button>
<div class="g2"><label>Dia<input id="r-data" type="date" value="${esc(b.data||hoje())}"></label><label>Hora de saída<input id="r-saida" type="time" value="${esc(b.saida||agora())}"></label></div>
<label class="ck"><input type="checkbox" id="r-volta"${b.volta?' checked':''}>Voltar ao ponto de partida no fim</label><label class="ck"><input type="checkbox" id="r-auto"${b.auto===false?'':' checked'}>Reorganizar sozinho quando eu mudar as paradas</label><button class="pri" data-a="ok">${nv?'Criar rota':'Salvar'}</button>`,{
   daqui(b){if(!navigator.geolocation){avisa('Este navegador não tem GPS.');return}const volta=()=>{b.disabled=false;b.innerHTML=ic('gps')+'Usar minha localização atual'};b.disabled=true;b.textContent='Procurando sua localização…';
     navigator.geolocation.getCurrentPosition(g=>{if(!b.isConnected)return;volta();const c=g.coords,q={lat:+c.latitude.toFixed(6),lng:+c.longitude.toFixed(6)},l=CID.length?situa({...vazia(),...q,ok:true}):{cidade:'',uf:''},d=new Date;
       ini={...q,uf:l.uf,gps:true,txt:`${l.cidade?l.cidade+' - '+l.uf:'Minha localização'} (GPS ${p2(d.getDate())}/${p2(d.getMonth()+1)} às ${agora()})`};V('r-ini').value=ini.txt;V('r-sug').innerHTML='';if(c.accuracy>500)avisa(`Sinal fraco: a posição pode estar errada em até ${fkm(c.accuracy/1000)} km`)},
      e=>{if(!b.isConnected)return;volta();avisa(e.code===1?'Localização bloqueada. Permita a localização para este site no navegador.':'Não achei o GPS. Veja se a localização do celular está ligada e tente de novo.')},{enableHighAccuracy:true,maximumAge:10000,timeout:20000})},
   async sg(b){const x=sgs[+b.dataset.i];try{await detalhaG(x)}catch{avisa('O Google não mandou esse endereço agora. Tente de novo.');return}if(!tem(x)||!V('r-ini'))return;vs++;clearTimeout(ts);ini={txt:x.tit,lat:x.lat,lng:x.lng,uf:x.uf,gid:x.gid,gq:sgq,gt:Date.now(),gok:true};V('r-ini').value=ini.txt;V('r-sug').innerHTML=''},
   si(x){vs++;clearTimeout(ts);ini={txt:x.dataset.t.trim(),lat:+x.dataset.y,lng:+x.dataset.x,uf:x.dataset.u};V('r-ini').value=ini.txt;V('r-sug').innerHTML=''},
   ok(){const t=V('r-ini').value.trim();if(!t)ini=null;else if(!ini||ini.txt!==t){const e=entende(t);if(!tem(e)){avisa('Não reconheci o ponto de saída. Escolha uma cidade da lista.');return}ini={txt:t,lat:e.lat,lng:e.lng,uf:e.uf}}
     const v={nome:V('r-nome').value.trim()||'Rota',data:V('r-data').value||hoje(),saida:V('r-saida').value||agora(),vel:b.vel||a?.vel||65,min:b.min??a?.min??8,volta:V('r-volta').checked,auto:V('r-auto').checked,ini};
     fecha();if(nv){nova(v.nome,v);pinta(true)}else{muda(r=>Object.assign(r,v),'',true);enq();desenha()}}});
  V('r-ini').oninput=e=>{const bruto=e.target.value.trim(),k=norm(bruto),u=ufPadrao(),n=++vs;clearTimeout(ts);if(k.length>2&&!coord(bruto)&&navigator.onLine)ts=setTimeout(async()=>{let l=[];try{l=await procura(bruto)}catch{}if(n!==vs||!V('r-sug'))return;if(l[0]?.pred){sgs=l.slice(0,5);sgq=bruto;V('r-sug').insertAdjacentHTML('beforeend',sgs.map((x,i)=>`<button class="it" data-a="sg" data-i="${i}">${ic('pin')}<span><b>${esc(x.tit)}</b><small>${esc(x.sub())}</small></span></button>`).join('')+'<p translate="no" style="text-align:right;font-size:14px">Google Maps</p>');return}V('r-sug').insertAdjacentHTML('beforeend',l.filter(tem).slice(0,5).map(x=>{const t=[x.tit,x.sub()].filter(Boolean).join(', ');return`<button class="it" data-a="si" data-t="${esc(t)}" data-u="${esc(x.uf)}" data-y="${x.lat}" data-x="${x.lng}">${ic('pin')}<span><b>${esc(x.tit)}</b><small>${esc(x.sub())}</small></span></button>`}).join(''))},400);V('r-sug').innerHTML=k.length<2?'':[...vivas('lugares').filter(l=>tem(l)&&norm(titulo(l)).includes(k)).slice(0,3).map(l=>[titulo(l),l.uf,l]),...CID.filter(c=>c.k.startsWith(k)).sort((x,y)=>(y.uf===u)-(x.uf===u)||x.k.length-y.k.length).slice(0,3).map(c=>[c.nome+' - '+c.uf,c.uf,c])].map(([t,u,c])=>`<button class="it" data-a="si" data-t="${esc(t)}" data-u="${esc(u)}" data-y="${c.lat}" data-x="${c.lng}">${ic('pin')}<b>${esc(t)}</b></button>`).join('')}}

function colar(){janela('Adicionar várias',`<p class="mut">Cole uma entrega por linha. Pode copiar direto de uma planilha ou do WhatsApp.</p><textarea id="l-t" rows="7" aria-label="Lista de entregas" placeholder="Maria Souza, Rua do Comércio 120, Arcoverde - PE&#10;Ouricuri - PE, 56200-000"></textarea><button class="pri" data-a="le">Conferir lista</button>`,{le(){const l=V('l-t').value.split('\n').map(s=>s.trim()).filter(Boolean);if(!l.length){avisa('Cole pelo menos uma linha.');return}revisa(l.map(entende))}});V('l-t').focus()}
function revisa(ps){janela(ps.length===1?'1 parada encontrada':ps.length+' paradas encontradas',`<div>${ps.map((p,i)=>`<label class="ck row"><input type="checkbox" id="v-${i}" checked><span><b>${esc(titulo(p))}</b><br><span class="mut">${esc(sub(p))}</span>${problemas(p,null).map(x=>`<br><span style="color:var(--warn);font-size:15px">${esc(x)}</span>`).join('')}</span></label>`).join('')}</div><button class="pri" data-a="ok">Adicionar marcadas</button>`,{ok(){const s=ps.filter((_,i)=>V('v-'+i).checked);fecha();if(s.length)poe(s,s.length+' paradas adicionadas')}})}

/* falar o endereço */
function falar(){const R=window.SpeechRecognition||window.webkitSpeechRecognition,f=new R;f.lang='pt-BR';f.interimResults=true;let t='';
  janela('Fale o endereço','<p id="fl" style="font-size:22px;min-height:60px">Ouvindo…</p><button data-a="para">Cancelar</button>',{para(){t='';f.abort();fecha()}});
  f.onresult=e=>{t=[...e.results].map(x=>x[0].transcript).join(' ');if(V('fl'))V('fl').textContent=t};f.onerror=e=>{if(e.error!=='aborted'){fecha();avisa(e.error==='not-allowed'?'Libere o microfone para este site no navegador.':'Não entendi. Tente de novo.')}};
  f.onend=()=>{if(t&&V('fl'))form(entende(t),true);else if(V('fl'))fecha()};f.start()}
$('#copia').onchange=async e=>{const a=e.target.files[0];e.target.value='';if(!a)return;try{const j=JSON.parse(await a.text());if(j.app!=='rota-certa')throw 0;let n=0;for(const t of['rotas','lugares'])for(const o of Object.values(j[t]||{}))if(o&&/^[a-z0-9]+$/.test(o.id)&&(t==='lugares'||Array.isArray(o.ps)&&/^\d{4}-\d\d-\d\d$/.test(o.data))&&(o.upd||0)>(S[t][o.id]?.upd||0)){S[t][o.id]=o;n++}arrumaTudo();cidadesG();lset('rc.rotas',S.rotas);lset('rc.lugares',S.lugares);fecha();pinta(true);avisa(n+' itens recuperados da cópia')}catch{avisa('Esse arquivo não é uma cópia do Rota Certa.')}};

function menu(){const r=R(),pd=r.ps.filter(p=>p.st==='p').slice(0,10);let u='';if(pd.length>1){const x=p=>exato(p)?p.lat+','+p.lng:linha(p);u='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(x(pd.at(-1)))+'&waypoints='+encodeURIComponent(pd.slice(0,-1).map(x).join('|'))}
  janela(r.nome,`<button data-a="otimizar">Otimizar ordem</button><button data-a="inverte">Inverter ordem</button><button data-a="rota">Dados da rota e ponto de partida</button>${u?lk(u,`Próximas ${pd.length} paradas no Google Maps`):''}<button data-a="copia">Copiar rota em texto</button><button data-a="ids">Redefinir IDs pela ordem atual</button><button data-a="dupla">Duplicar rota para hoje</button><button data-a="locais">Endereços guardados</button><button class="no" data-a="limpa">Remover todas as paradas</button>`,{
   inverte(){fecha();muda(r=>{const f=r.ps.filter(p=>p.st!=='p');r.ps=[...f,...r.ps.filter(p=>p.st==='p').reverse()];for(const p of r.ps)p.fix=null;r.auto=false;querOrdem=null},'Ordem invertida. A reorganização automática foi desligada')},
   async copia(){const k=calcula(r),t=`${r.nome}\nTérmino ${hora(k.fim,r)}, ${r.ps.length} paradas, ${fkm(k.km)} km\n\n`+r.ps.map((p,i)=>`${i+1}. ${titulo(p)} (ID ${p.cod})${sub(p)?'\n   '+sub(p):''}\n   ${p.st==='e'?'Entregue':p.st==='f'?'Não entregue: '+p.motivo:'Previsão '+hora(k.it[i].t,r)}`).join('\n');try{await navigator.clipboard.writeText(t);fecha();avisa('Rota copiada. É só colar no WhatsApp.')}catch{janela('Copiar rota',`<textarea rows="12" readonly aria-label="Texto da rota">${esc(t)}</textarea>`)}},
   dupla(){fecha();const{id,upd,ex,...c}=JSON.parse(JSON.stringify(r));nova(r.nome+' (cópia)',{...c,nome:r.nome+' (cópia)',data:hoje(),saida:agora(),ps:c.ps.map(p=>({...p,id:uid(),st:'p',hr:null,motivo:'',fix:null}))});pinta(true);avisa('Rota duplicada')},
   ids(){fecha();muda(r=>r.ps.forEach((p,i)=>p.cod=i+1),'IDs redefinidos')},
   limpa(){fecha();muda(r=>{r.ps=[]},'Paradas removidas')}})}
function probs(){const r=R(),l=r.ps.filter(p=>p.st==='p'&&problemas(p,r).length);janela('Endereços para conferir',(l.some(p=>p.end&&!p.ok&&p.rua?.k!==ke(p))?'<button class="pri" data-a="todos">Buscar todos no mapa</button>':'')+'<div>'+l.map(p=>`<button class="it" data-a="ed" data-i="${esc(p.id)}">${ic('pin')}<span><b>${esc(titulo(p))}</b>${problemas(p,r).map(x=>`<small style="color:var(--warn)">${esc(x)}</small>`).join('')}</span></button>`).join('')+'</div>',{ed(b){form(acha(b.dataset.i),false)},todos:buscaTodos})}
function exemplo(){const r=nova('Exemplo: Sertão',{ex:true,ini:{txt:'Recife - PE',lat:-8.0476,lng:-34.877,uf:'PE'},saida:'06:00'});
  r.ps=['Arcoverde - PE','Salgueiro - PE','Ouricuri - PE','Serra Talhada - PE','Floresta - PE','Custódia - PE','Cabrobó - PE','Pesqueira - PE'].map(entende);r.ps.forEach((p,i)=>{if(i%3){p.ok=p.centro=true}});reordena(r);querOrdem=r.id;grava('rotas',r);fecha();pinta(true)}

const G={fecha,chaveG,
  salvacopia(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'rota-certa',rotas:S.rotas,lugares:S.lugares},disco)],{type:'application/json'}));a.download='rota-certa-'+hoje()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);avisa('Cópia salva nos downloads')},
  abrecopia(){$('#copia').click()},criar(){dadosRota(true)},rota(){dadosRota(false)},rotas,locais,exemplo,probs,
  livre(){form(entende(V('q').value),true)},async dolugar(b){const l=S.lugares[b.dataset.i];if(l.gid&&!l.gok)await hidrata([l]);form({...l,cod:undefined,fix:null,id:uid(),upd:undefined,vol:1,st:'p'},true)},
  dacidade(b){const p=vazia();p.cidade=b.dataset.n;p.uf=b.dataset.u;situa(p);p.ok=p.centro=true;fecha();poe([p],p.cidade+' adicionada')},
  parada(b){parada(b.dataset.i)},entregue(b){marca(b.dataset.i,'e')},falhou(b){motivo(b.dataset.i)},
  otimizar(){fecha();const r=R(),a=calcula(r).falta;const c=JSON.parse(JSON.stringify(r));reordena(c);const d=a-calcula(c).falta;querOrdem=r.id;muda(r=>{r.ps=c.ps},d>1?`Ordem otimizada: ${fkm(d)} km a menos`:'Ordem otimizada');enq();desenha()},
  refazer(){const r=R(),f=r.ps.filter(p=>p.st==='f').map(p=>({...p,id:uid(),st:'p',hr:null,motivo:'',fix:null}));nova('Reentrega: '+r.nome,{ini:r.ini,ps:f});pinta(true)}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const n=b.dataset.a,f=dg.contains(b)&&acoes[n]||G[n];if(f)f(b)});
$('#nome').onclick=()=>rotas();$('#menu').onclick=menu;$('#nova').onclick=adicionar;$('#lista').onclick=colar;
const temVoz=!!(window.SpeechRecognition||window.webkitSpeechRecognition);$('#leitor').onclick=falar;if(!temVoz){$('#leitor').hidden=true;$('#add').style.gridTemplateColumns='minmax(0,1fr) auto'}

/* ---------- serviços de mapa (OpenStreetMap, OSRM, Nominatim, ViaCEP) ---------- */
const espera=ms=>new Promise(r=>setTimeout(r,ms));
async function pega(u){const c=new AbortController,t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}}
let vezGeo=Promise.resolve();/* no máximo uma busca por segundo, regra do serviço */
function nomi(q){const v=vezGeo.then(()=>pega('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=br&limit=5&accept-language=pt-BR&'+q));vezGeo=v.catch(()=>{}).then(()=>espera(1100));return v}
async function geo(p){if(GM)try{return await geoG(p)}catch{}const E=encodeURIComponent,cid=p.cidade&&cidade(p.cidade,p.uf),perto=l=>l.map(x=>({lat:+x.lat,lng:+x.lon,txt:x.display_name,tipo:x.addresstype})).filter(x=>tem(x)&&(!cid||hav(x,cid)<60));
  const rua=p.end.replace(/\b(n[º°o]?\.?|casa|apto?\.?|bloco)\s*(?=\d)/gi,'').replace(/,/g,' ').trim();let l=[];
  if(rua&&p.cidade)l=perto(await nomi(`street=${E(rua)}&city=${E(p.cidade)}&state=${E(p.uf)}`));
  if(!l.length)l=perto(await nomi('q='+E([rua,p.bairro,p.cidade,p.uf].filter(Boolean).join(', '))));
  if(!l.length&&rua&&p.bairro&&p.cidade)l=perto(await nomi('q='+E([p.bairro,p.cidade,p.uf].join(', '))));return l}
const NUF={acre:'AC',alagoas:'AL',amazonas:'AM',amapa:'AP',bahia:'BA',ceara:'CE','distrito federal':'DF','espirito santo':'ES',goias:'GO',maranhao:'MA','minas gerais':'MG','mato grosso do sul':'MS','mato grosso':'MT',para:'PA',paraiba:'PB',pernambuco:'PE',piaui:'PI',parana:'PR','rio de janeiro':'RJ','rio grande do norte':'RN',rondonia:'RO',roraima:'RR','rio grande do sul':'RS','santa catarina':'SC',sergipe:'SE','sao paulo':'SP',tocantins:'TO'};
const TIPO={supermarket:'Supermercado',pharmacy:'Farmácia',fuel:'Posto de combustível',restaurant:'Restaurante',fast_food:'Lanchonete',bank:'Banco',school:'Escola',hospital:'Hospital',clinic:'Clínica',hotel:'Hotel',bakery:'Padaria',place_of_worship:'Igreja',car_repair:'Oficina',clothes:'Loja de roupas',mall:'Shopping',marketplace:'Mercado'};
function achado(d){/* junta o resultado num formato só */
  const x={tit:'',rua:'',num:'',bairro:'',cidade:'',uf:'',cep:'',tipo:'',emp:false,...d};
  if(tem(x)&&CID.length&&!(x.cidade&&cidade(x.cidade,x.uf))){const c=CID.reduce((b,y)=>{const q=hav(y,x);return q<b[0]?[q,y]:b},[1e9,null])[1];if(!x.bairro)x.bairro=x.cidade;x.cidade=c.nome;x.uf=c.uf}
  x.cep=/^\d{5}-?\d{3}$/.test(x.cep)?x.cep.replace(/^(\d{5})-?/,'$1-'):'';
  x.sub=()=>[x.tipo,x.emp?[x.rua,x.num].filter(Boolean).join(', '):'',x.tit===x.bairro?'':x.bairro,x.cidade&&x.cidade+' - '+x.uf,x.cep&&'CEP '+x.cep].filter(Boolean).join(', ');return x}
const memo=new Map;
async function procura(t){const k=norm(t);
  const c=/^\D*(\d{5})-?(\d{3})\D*$/.exec(t);if(c&&!/[a-z]{3}/i.test(t.replace(/cep/i,''))){const z=await viaCep(c[1]+c[2]);fonte='';return z?[achado({tit:z.rua||z.bairro||z.cidade,rua:z.rua,bairro:z.bairro,cidade:z.cidade,uf:z.uf,cep:z.cep})]:[]}
  if(GM)try{return await procuraG(t)}catch(e){console.warn('Google:',e?.message)}
  fonte='o';if(memo.has(k))return memo.get(k);
  const r=R(),m=mapa?.centro()||{lat:-8.5,lng:-37.5},o=aqui||r?.ps.filter(tem).at(-1)||(tem(r?.ini)?r.ini:null)||m;
  const j=await pega('https://photon.komoot.io/api/?limit=10&zoom=11&location_bias_scale=0.1&bbox=-74,-34,-34,6&lat='+o.lat.toFixed(2)+'&lon='+o.lng.toFixed(2)+'&q='+encodeURIComponent(t));
  const v=new Set,l=[];for(const f of j.features||[]){const p=f.properties||{},g=f.geometry?.coordinates;if(p.countrycode!=='BR'||!g||/^(state|country|county|city)$/.test(p.type||''))continue;
    const via=p.osm_key==='highway'||p.type==='street',lug=p.osm_key==='place'&&p.osm_value!=='house'||/^(district|locality)$/.test(p.type||''),emp=!via&&!lug&&!!p.name,rua=via?p.name||p.street||'':p.street||'';
    const x=achado({lat:+g[1],lng:+g[0],tit:p.name||[rua,p.housenumber].filter(Boolean).join(', '),rua,num:via?'':p.housenumber||'',bairro:lug?p.name:p.district||p.locality||'',cidade:p.city||p.county||'',uf:NUF[norm(p.state)]||'',cep:String(p.postcode||''),tipo:emp?TIPO[p.osm_value]||'':'',emp});
    const q=norm(x.tit+x.rua+x.num+x.bairro+x.cidade);if(!x.tit||!tem(x)||v.has(q))continue;v.add(q);l.push(x)}
  const s=l.slice(0,7);if(memo.size>80)memo.clear();memo.set(k,s);return s}
async function procuraMais(t){fonte='o';const r=R(),o=aqui||r?.ps.filter(tem).at(-1)||(tem(r?.ini)?r.ini:null),E=encodeURIComponent;let l=o?await nomi('addressdetails=1&bounded=1&viewbox='+[o.lng-.4,o.lat+.4,o.lng+.4,o.lat-.4].map(n=>n.toFixed(2)).join(',')+'&q='+E(t)):[];if(!l.length)l=await nomi('addressdetails=1&q='+E(t));
  return l.map(y=>{const a=y.address||{},via=y.category==='highway',lug=y.category==='place'&&y.type!=='house'||y.category==='boundary',emp=!via&&!lug&&!!y.name,rua=a.road||'';return achado({lat:+y.lat,lng:+y.lon,tit:y.name||[rua,a.house_number].filter(Boolean).join(', ')||String(y.display_name).split(',')[0],rua,num:via?'':a.house_number||'',bairro:a.suburb||a.neighbourhood||a.quarter||'',cidade:a.city||a.town||a.municipality||a.village||'',uf:NUF[norm(a.state)]||'',cep:a.postcode||'',tipo:emp?TIPO[y.type]||'':'',emp})}).filter(tem)}
const semCep=new Map;/* completa o CEP pela rua, quando só há um possível */
async function achaCep(x){if(!x.rua||norm(x.rua).length<4||!x.cidade||!x.uf)return false;const k=[x.uf,x.cidade,x.rua].join('/');let l=semCep.get(k);if(!l){try{const j=await pega('https://viacep.com.br/ws/'+[x.uf,x.cidade,x.rua.replace(/[./]/g,' ').trim()].map(encodeURIComponent).join('/')+'/json/');l=Array.isArray(j)?j:[]}catch{return false}semCep.set(k,l)}
  l=l.filter(z=>norm(z.logradouro)===norm(x.rua));const b=l.filter(z=>norm(z.bairro)===norm(x.bairro)),s=new Set((b.length?b:l).map(z=>z.cep));if(s.size!==1)return false;x.cep=[...s][0];return true}
const ceps=new Map;async function viaCep(c){if(ceps.has(c))return ceps.get(c);try{const j=await pega('https://viacep.com.br/ws/'+c+'/json/');const z=j.erro?null:{cep:c,rua:j.logradouro||'',bairro:j.bairro||'',cidade:j.localidade||'',uf:j.uf||''};ceps.set(c,z);return z}catch{return null}}
async function buscaTodos(){const r0=R(),l=r0.ps.filter(p=>p.st==='p'&&p.end&&!p.ok&&p.rua?.k!==ke(p)).map(p=>({...p}));let para=false,n=0;const ach=new Map;
  janela('Buscando no mapa','<p id="bt"></p><button data-a="para">Parar</button>',{para(){para=true;fecha()}});
  for(let i=0;i<l.length&&!para&&dg.open;i++){const p=l[i];if(V('bt'))V('bt').textContent=`Endereço ${i+1} de ${l.length}`;const o={};try{const c=String(p.cep).replace(/\D/g,'');if(c.length===8)o.cepi=await viaCep(c);const g=(await geo(p)).filter(x=>!/^(city|town|municipality|state|county)$/.test(x.tipo||''))[0];if(g){o.rua={lat:g.lat,lng:g.lng,k:ke(p),gt:g.gt};n++}}catch{}ach.set(p.id,[ke(p),o])}
  if(R()?.id!==r0.id)return;muda(r=>{for(const p of r.ps){const a=ach.get(p.id);if(!a||a[0]!==ke(p)||p.ok)continue;if(a[1].cepi)p.cepi=a[1].cepi;if(a[1].rua){p.rua=a[1].rua;situa(p)}}},`${n} de ${l.length} achados. Confirme cada ponto no mapa`,true);if(V('bt'))probs();enq()}

/* distâncias reais: tabela para decidir a ordem, depois o traçado */
const OS='https://router.project-osrm.org/';let tAg=0,ocup=false,denovo=false,falhou=0,chTr='';
function agenda(){clearTimeout(tAg);tAg=setTimeout(real,900)}
async function real(){if(ocup){denovo=true;return}const r=R();if(!r||!pronto||Date.now()<falhou||!navigator.onLine)return;ocup=true;
  try{const orig=()=>daqui(r)||r.ps.filter(p=>p.st!=='p'&&tem(p)).at(-1)||(tem(r.ini)?r.ini:null);
    if(querOrdem===r.id){const o=orig(),pts=[o,...r.ps.filter(p=>p.st==='p'&&tem(p)),r.volta&&tem(r.ini)?r.ini:null].filter(Boolean),u=[...new Map(pts.map(p=>[kp(p),p])).values()];
      if(u.length>2&&u.length<=100&&u.some(a=>u.some(b=>a!==b&&!RM.has(kp(a)+'|'+kp(b))))){const j=await pega(OS+'table/v1/driving/'+u.map(p=>p.lng.toFixed(5)+','+p.lat.toFixed(5)).join(';')+'?annotations=duration,distance');
        if(j.code==='Ok')u.forEach((a,x)=>u.forEach((b,y)=>{const d=j.distances[x][y],t=j.durations[x][y];if(x!==y&&d!=null&&t!=null)RM.set(kp(a)+'|'+kp(b),[d/1000,t/60])}));await espera(1000)}
      if(R()===r&&querOrdem===r.id){const a=r.ps.map(p=>p.id).join();if(r.auto!==false||querOrdem)reordena(r);querOrdem=null;if(a!==r.ps.map(p=>p.id).join())grava('rotas',r);pinta()}}
    const o=orig(),q=[o,...r.ps.filter(p=>p.st==='p'&&tem(p)),r.volta&&tem(r.ini)?r.ini:null].filter(Boolean).filter((p,i,a)=>!i||kp(p)!==kp(a[i-1])),ch=r.id+q.map(kp).join(';');
    if(q.length>1&&ch!==chTr){let d=0;for(let i=1;i<q.length;i++)d+=hav(q[i-1],q[i]);const tr=[];
      for(let i=0;i<q.length-1;i+=79){const f=q.slice(i,i+80),j=await pega(OS+'route/v1/driving/'+f.map(p=>p.lng.toFixed(5)+','+p.lat.toFixed(5)).join(';')+'?geometries=geojson&overview='+(d<150?'full':'simplified'));if(j.code!=='Ok')throw 0;tr.push(...j.routes[0].geometry.coordinates.map(c=>[c[1],c[0]]));j.routes[0].legs.forEach((l,k)=>RM.set(kp(f[k])+'|'+kp(f[k+1]),[l.distance/1000,l.duration/60]));if(i+79<q.length-1)await espera(1000)}
      chTr=ch;tracoReal={ch,tr};if(R()===r)pinta()}
  }catch{falhou=Date.now()+30000;setTimeout(agenda,31000)}finally{ocup=false;if(denovo){denovo=false;agenda()}}}
addEventListener('online',()=>{falhou=0;agenda()});

/* ---------- Google (só com a chave da pessoa, guardada neste aparelho) ---------- */
let GM=null,erroG='',tokG=null,fonte='';
function carregaG(k){return new Promise((ok,nao)=>{const t=setTimeout(()=>nao(Error('tempo')),15000);window.__gm=()=>{clearTimeout(t);ok()};window.gm_authFailure=()=>{erroG='O Google recusou a chave. Confira se copiou inteira.';GM=null;avisa(erroG)};
  const s=document.createElement('script');s.async=true;s.onerror=()=>{clearTimeout(t);nao(Error('rede'))};s.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(k)+'&v=weekly&loading=async&libraries=places&language=pt-BR&region=BR&callback=__gm';document.head.append(s)})}
const FG=['formattedAddress','addressComponents','location'];
function partesG(pl){const c=pl.addressComponents||[],a=(...t)=>{for(const x of t){const y=c.find(z=>z.types.includes(x));if(y)return y}return{}},l=pl.location,o={rua:a('route').longText||'',num:a('street_number').longText||'',bairro:a('sublocality_level_1','sublocality','neighborhood').longText||'',cidade:a('administrative_area_level_2','locality').longText||'',uf:a('administrative_area_level_1').shortText||'',cep:a('postal_code').longText||''};
  if(l){o.lat=+l.lat().toFixed(6);o.lng=+l.lng().toFixed(6)}return o}
async function procuraG(t){const{AutocompleteSuggestion:A,AutocompleteSessionToken:K}=await google.maps.importLibrary('places');tokG??=new K;const r=R(),c=mapa?.centro(),o=aqui||r?.ps.filter(tem).at(-1)||(tem(r?.ini)?r.ini:null)||c;
  const q={input:t,language:'pt-BR',region:'br',includedRegionCodes:['br'],sessionToken:tokG};if(o)q.locationBias={center:{lat:o.lat,lng:o.lng},radius:50000};
  const{suggestions:s}=await A.fetchAutocompleteSuggestions(q);fonte='g';
  return s.map(x=>x.placePrediction).filter(Boolean).map(p=>{const y=p.types||[],s=p.secondaryText?.text||p.secondaryText?.toString()||'';return{pred:p,gid:p.placeId,tit:p.mainText?.text||p.mainText?.toString()||p.text.toString(),sub:()=>s.replace(/, Brasil$/,''),cid:y.includes('locality')||y.includes('administrative_area_level_2'),via:y.includes('route')||y.some(z=>/sublocality|neighborhood|postal_code|political/.test(z)),emp:y.some(z=>/establishment|point_of_interest/.test(z)),rua:'',num:'',bairro:'',cidade:'',uf:'',cep:''}})}
async function detalhaG(x){const pl=x.pred.toPlace();await pl.fetchFields({fields:FG});tokG=null;const a=partesG(pl);Object.assign(x,a);const c=x.cidade&&cidade(x.cidade,x.uf);if(c)x.cidade=c.nome;if(x.via&&!x.rua&&!x.bairro)x.bairro=x.tit;return x}
async function geoG(p){const t=[p.end,p.bairro,p.cidade,p.uf].filter(Boolean).join(', '),l=await procuraG(t);if(!l.length)return[];const x=await detalhaG(l[0]),c=p.cidade&&cidade(p.cidade,p.uf);return tem(x)&&(!c||hav(x,c)<60)?[{lat:x.lat,lng:x.lng,gt:Date.now(),txt:[x.tit,x.sub()].filter(Boolean).join(', '),tipo:x.cid?'city':''}]:[]}
/* o aparelho guarda só o código do lugar; o texto é consultado de novo ao abrir */
const tentou=new Set;let hid=false;
async function hidrata(l){if(!GM||hid||!navigator.onLine)return;l=l.filter(p=>p?.gid&&!p.gok&&!tentou.has(p.id||p.gid));if(!l.length)return;hid=true;
  try{const{Place}=await google.maps.importLibrary('places');for(const p of l){tentou.add(p.id||p.gid);try{const pl=new Place({id:p.gid});await pl.fetchFields({fields:['displayName',...FG]});const a=partesG(pl);if(!tem(a))continue;Object.assign(p,{lat:a.lat,lng:a.lng,gt:Date.now(),uf:a.uf,gok:true});if('txt'in p)p.txt=pl.displayName;else{Object.assign(p,{end:[a.rua,a.num].filter(Boolean).join(', '),bairro:a.bairro,cidade:cidade(a.cidade,a.uf)?.nome||a.cidade,cep:a.cep,ok:true,gn:pl.displayName});if(!p.nome&&p.gemp)p.nome=p.gn}}catch{}}}
  finally{hid=false}lset('rc.rotas',S.rotas);lset('rc.lugares',S.lugares);if(!dg.open||!dg.querySelector('input'))pinta()}
function chaveG(){const k=lget('rc.gkey');janela('Busca do Google',`<p>${erroG?`<span style="color:var(--bad)">${esc(erroG)}</span>`:GM?'Ligada. As sugestões e o mapa são do Google.':'Cole a chave que você criou no Google. Ela fica guardada só neste aparelho.'}</p><label>Chave<input id="gk" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${k?'Chave já salva':'Cole aqui'}"></label><button class="pri" data-a="ok">${k?'Trocar chave':'Salvar e ligar'}</button>${k?'<button class="no" data-a="tira">Desligar e apagar a chave</button>':''}<p class="mut">Não mande a chave para ninguém. Com a chave de demonstração, ao passar do limite do dia a busca do Google para até o dia seguinte.</p>`,{
  ok(){const v=V('gk').value.trim();if(!/^[\w-]{30,60}$/.test(v)){avisa('Essa chave parece incompleta. Copie de novo.');return}lset('rc.gkey',v);location.reload()},
  tira(){try{localStorage.removeItem('rc.gkey')}catch{}location.reload()}})}

/* ---------- mapa com ruas: OpenStreetMap ou Google, com as mesmas funções ---------- */
const escuro=()=>matchMedia('(prefers-color-scheme:dark)').matches;
function mapaL(el,mini){const m=L.map(el,{zoomControl:!!mini}).setView([-8.5,-37.5],6);m.attributionControl.setPrefix('');L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(m);const g=L.layerGroup().addTo(m);
  return{google:false,ver(a,b,z){m.setView([a,b],z??m.getZoom())},centro:()=>m.getCenter(),zoom:()=>m.getZoom(),mede(){m.invalidateSize()},arrasta(f){m.on('dragstart',f)},limpa(){g.clearLayers()},acaba(){m.remove()},
    cabe(q){m.fitBounds(q,{paddingTopLeft:[36,52],paddingBottomRight:[70,26],maxZoom:16,animate:false})},
    linha(q,c,w,o,tr){L.polyline(q,{color:c,weight:w,opacity:o,dashArray:tr?'2 9':null,interactive:false}).addTo(g)},
    ponto(a,b,o){const k=L.marker([a,b],{icon:L.divIcon({className:o.c,html:o.html||'',iconSize:[o.w,o.h],iconAnchor:o.a||[o.w/2,o.h/2]}),interactive:!!o.clica,zIndexOffset:o.z||0,title:o.t||'',alt:o.t||''});if(o.clica)k.on('click',o.clica);k.addTo(o.fixo?m:g);return{move(x,y){k.setLatLng([x,y])},tira(){k.remove()}}},
    circulo(a,b,r){const k=L.circle([a,b],{radius:r,color:'#1a73e8',weight:1,fillOpacity:.12,interactive:false}).addTo(m);return{move(x,y,r){k.setLatLng([x,y]).setRadius(r)},tira(){k.remove()}}}}}
let caixaMini=null,Alfinete=null;
function mapaG(el,mini){const g=google.maps;let d,m;if(mini&&caixaMini){[d,m]=caixaMini;el.append(d)}else{d=document.createElement('div');d.style.cssText='width:100%;height:100%';el.append(d);m=new g.Map(d,{center:{lat:-8.5,lng:-37.5},zoom:6,disableDefaultUI:true,zoomControl:!!mini,clickableIcons:false,gestureHandling:'greedy',colorScheme:escuro()?'DARK':'LIGHT'});if(mini)caixaMini=[d,m]}
  Alfinete??=class extends g.OverlayView{constructor(a,b,o){super();this.p=new g.LatLng(a,b);this.o=o;const e=this.e=document.createElement(o.clica?'button':'div');e.className=o.c+' alf';e.innerHTML=o.html||'';e.style.cssText=`position:absolute;width:${o.w}px;height:${o.h}px;min-height:0;padding:0;z-index:${1000+(o.z||0)}`;if(o.t){e.title=o.t;e.setAttribute('aria-label',o.t)}if(o.clica){e.addEventListener('click',o.clica);g.OverlayView.preventMapHitsAndGesturesFrom(e)}}
    onAdd(){this.getPanes().overlayMouseTarget.append(this.e)}draw(){const q=this.getProjection()?.fromLatLngToDivPixel(this.p),a=this.o.a||[this.o.w/2,this.o.h/2];if(q){this.e.style.left=q.x-a[0]+'px';this.e.style.top=q.y-a[1]+'px'}}onRemove(){this.e.remove()}move(a,b){this.p=new g.LatLng(a,b);this.draw()}tira(){this.setMap(null)}};
  let l=[];const pt=q=>q.map(c=>({lat:c[0],lng:c[1]}));
  return{google:true,ver(a,b,z){m.setCenter({lat:a,lng:b});if(z!=null)m.setZoom(z)},centro(){const c=m.getCenter();return{lat:c.lat(),lng:c.lng()}},zoom:()=>m.getZoom(),mede(){},arrasta(f){m.addListener('dragstart',f)},limpa(){for(const x of l)x.setMap(null);l=[]},acaba(){d.remove()},
    cabe(q){if(q.every(c=>c[0]===q[0][0]&&c[1]===q[0][1])){m.setCenter(pt(q)[0]);m.setZoom(16);return}const b=new g.LatLngBounds;pt(q).forEach(c=>b.extend(c));m.setOptions({maxZoom:16});m.fitBounds(b,{left:36,top:52,right:70,bottom:26});g.event.addListenerOnce(m,'idle',()=>m.setOptions({maxZoom:null}))},
    linha(q,c,w,o,tr){l.push(new g.Polyline({map:m,path:pt(q),clickable:false,strokeColor:c,strokeWeight:w,strokeOpacity:tr?0:o,icons:tr?[{icon:{path:'M 0,-1 0,1',strokeColor:c,strokeOpacity:1,scale:w/2},offset:'0',repeat:'12px'}]:[]}))},
    ponto(a,b,o){const k=new Alfinete(a,b,o);k.setMap(m);if(!o.fixo)l.push(k);return k},
    circulo(a,b,r){const k=new g.Circle({map:m,center:{lat:a,lng:b},radius:r,strokeColor:'#1a73e8',strokeWeight:1,fillColor:'#1a73e8',fillOpacity:.12,clickable:false});return{move(x,y,r){k.setCenter({lat:x,lng:y});k.setRadius(r)},tira(){k.setMap(null)}}}}}
const novoMapa=(el,mini)=>GM?mapaG(el,mini):mapaL(el,mini);
let mapa=null,linhas=null,eu=null,raio=null;
function desenha(){const r=R();if(!mapa)return;mapa.limpa();if(!r)return;const pode=p=>tem(p)&&(mapa.google||!p.gid),feitas=r.ps.filter(p=>p.st!=='p'&&pode(p)),pd=r.ps.filter(p=>p.st==='p'&&pode(p)),ini=pode(r.ini||{})?r.ini:null;
  const liga=l=>{const o=[];for(let i=1;i<l.length;i++)o.push(...(pronto?tracado(l[i-1],l[i]):[[l[i-1].lng,l[i-1].lat],[l[i].lng,l[i].lat]]).map(c=>[c[1],c[0]]));return o};
  const f=liga([ini,...feitas].filter(Boolean));if(f.length&&feitas.length)mapa.linha(f,'#69736e',4,.8);
  const q=[daqui(r)||feitas.at(-1)||ini,...pd,r.volta?ini:null].filter(Boolean),ch=r.id+q.filter((p,i,a)=>!i||kp(p)!==kp(a[i-1])).map(kp).join(';'),ok=tracoReal?.ch===ch,tr=ok?tracoReal.tr:liga(q);
  if(tr.length&&pd.length){mapa.linha(tr,'#fff',8,.9);mapa.linha(tr,'#00774b',5,1,!ok)}
  if(ini)mapa.ponto(ini.lat,ini.lng,{c:'casa',w:18,h:18});const at=r.ps.find(p=>p.st==='p'),usa=new Map;
  r.ps.forEach((p,i)=>{if(!pode(p))return;const k=p.lat.toFixed(4)+p.lng.toFixed(4),n=usa.get(k)||0;usa.set(k,n+1);const c='pino '+(p.st==='e'?'e':p.st==='f'?'f':p===at?'at':'')+(p.id===S.sel?' s':'');
    mapa.ponto(p.lat,p.lng,{c,w:34,h:30,html:(i+1)+(p.st==='p'&&!p.ok?'<i></i>':''),a:[17-n*26,36],z:p===at?1000:p.st==='p'?500-i:0,t:`Parada ${i+1}, ${titulo(p)}`,clica:()=>parada(p.id)})})}
function enq(){if(!mapa)return;const r=R(),q=r?[r.ini,daqui(r),...r.ps].filter(p=>tem(p)&&(mapa.google||!p.gid)):[];mapa.mede();if(q.length)mapa.cabe(q.map(p=>[p.lat,p.lng]));else if(aqui)mapa.ver(aqui.lat,aqui.lng,14)}
const rz=new ResizeObserver(()=>mapa?.mede());rz.observe($('#cv'));
async function abreMapa(){const k=lget('rc.gkey');if(k){try{await carregaG(k);if(!erroG)GM=google.maps}catch{erroG=navigator.onLine?'O Google não respondeu. Verifique a internet e abra o app de novo.':''}if(erroG)avisa(erroG+' Usando o mapa gratuito.')}
  mapa=novoMapa($('#cv'));mapa.arrasta(()=>segue=false);pinta(true)}
$('#fit').onclick=()=>{segue=false;enq()};$('#ampl').onclick=()=>{$('#app').classList.toggle('big');setTimeout(enq,60)};

/* ---------- GPS ---------- */
let semGps=0,vigia=null,segue=false,trava=null,primeiro=true;
async function acorda(){try{if(vigia!==null&&document.visibilityState==='visible')trava=await navigator.wakeLock?.request('screen')}catch{}}
document.addEventListener('visibilitychange',acorda);
function ligaGps(centra){if(!navigator.geolocation){avisa('Este navegador não tem GPS.');return}segue=centra;primeiro=true;acorda();$('#gps').classList.add('on');
  vigia=navigator.geolocation.watchPosition(g=>{const c=g.coords,n={lat:c.latitude,lng:c.longitude,t:Date.now()};lset('rc.gps',true);
    if(mapa){if(!eu){raio=mapa.circulo(n.lat,n.lng,c.accuracy);eu=mapa.ponto(n.lat,n.lng,{c:'eu',w:20,h:20,z:2000,fixo:true})}eu.move(n.lat,n.lng);raio.move(n.lat,n.lng,c.accuracy);eu.u=n;
      if(segue)mapa.ver(n.lat,n.lng,Math.max(mapa.zoom(),primeiro?15:0))}
    if(c.accuracy>1500){primeiro=false;return}
    if(!aqui||n.t-aqui.t>6e5||(hav(aqui,n)>.15&&n.t-aqui.t>20000)){const nova=!aqui,r=R();aqui=n;if(nova&&r&&r.auto!==false&&daqui(r)&&!r.ini&&pronto){reordena(r);querOrdem=r.id;grava('rotas',r)}pinta()}else if(n.t-aqui.t>3e5)aqui.t=n.t;primeiro=false},
   e=>{if(e.code===1){desligaGps();lset('rc.gps',false);avisa('Localização bloqueada. Toque no cadeado ao lado do endereço do site e permita.')}else if(Date.now()-semGps>18e4){semGps=Date.now();avisa('Sem sinal de GPS agora. Continuo tentando.')}},{enableHighAccuracy:true,maximumAge:5000,timeout:30000})}
function desligaGps(){if(vigia!==null)navigator.geolocation.clearWatch(vigia);vigia=null;aqui=null;segue=false;eu?.tira();raio?.tira();eu=raio=null;trava?.release?.().catch(()=>{});trava=null;$('#gps').classList.remove('on');pinta()}
$('#gps').onclick=()=>{if(vigia===null)ligaGps(true);else if(!segue&&eu){segue=true;mapa.ver(eu.u.lat,eu.u.lng,Math.max(15,mapa.zoom()))}else{lset('rc.gps',false);desligaGps();avisa('GPS desligado')}};
const tema=()=>{const t=document.documentElement;t.toggleAttribute('data-esc',matchMedia('(prefers-color-scheme:dark)').matches)};matchMedia('(prefers-color-scheme:dark)').addEventListener('change',tema);tema();
pinta();carrega();abreMapa();if(lget('rc.gps'))ligaGps(false);navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
