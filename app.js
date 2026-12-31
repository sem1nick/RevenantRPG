const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MODE_RETURN_VIEW=(()=>{try{const v=sessionStorage.getItem('ygo-mode-return');sessionStorage.removeItem('ygo-mode-return');return v}catch{return''}})();
const normalizePackProgress=v=>v&&typeof v=='object'?Object.fromEntries(Object.entries(v).map(([k,n])=>[k,Math.max(0,Math.min(1000000,Math.floor(Number(n)||0)))])):Math.max(0,Math.min(1000000,Math.floor(Number(v)||0)));
let P={chars:[],decks:{},sel:null,packProgress:0,packHistory:[]};
let minimizedWindows=[],minDockQueue=[];
let S={chars:[],cards:[],decks:{},cache:{},sel:null,rev:{items:{}},patches:[],boxes:[],inv:{},packProgress:0,packHistory:[],homeFeatured:[],homeDuelists:[],homeBanner:'',homeBannerX:50,homeBannerY:50,homeTitle:'Seu espaço de duelo',homeSubtitle:'Atalhos para seus decks, personagens, cartas e novidades.'},view='home',deckMode='list',ed=null,dr=false,dmin=false,hov=null,blf=null,blq='',blv='list',pendAct=null,impDeckTarget=null;
let homeFeatureHits=[];
if(['home','decks','lib','ban','patch','sheet','ficha','make','box','inv'].includes(MODE_RETURN_VIEW))view=MODE_RETURN_VIEW;
const HOVER=matchMedia('(hover:hover)').matches,DM=localStorage.getItem('ygo-dm')=='1';
let SHOWDM=DM;
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2800)}
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const passwordIcon=visible=>visible?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3 21 21M10.6 6.1A10.9 10.9 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-3 3.6M6.2 6.8C3.5 8.5 2 12 2 12s3.5 6 10 6c1.2 0 2.3-.2 3.3-.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

/* ---------- armazenamento (IndexedDB) ---------- */
const kvdb=()=>kvdb.p||(kvdb.p=new Promise((ok,no)=>{const r=indexedDB.open('yugioh-revenant',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
const kv={async get(k){const d=await kvdb();return new Promise(ok=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(undefined)})},
 async set(k,v){const d=await kvdb();return new Promise((ok,no)=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=ok;t.onerror=()=>no(t.error)})},
 async del(k){const d=await kvdb();return new Promise(ok=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').delete(k);t.oncomplete=ok;t.onerror=ok})}};
const persist=()=>({...S});
const persistPlayer=()=>{const decks={...P.decks};for(const id of Object.keys(S.mod||{}))if(S.decks[id])decks[id]=JSON.parse(JSON.stringify(S.decks[id]));const cache={};for(const d of Object.values(decks))for(const id of[...d.main,...d.extra])if(S.cache[id])cache[id]=S.cache[id];P={chars:P.chars,decks,edits:P.edits||{},sel:S.sel,inv:S.inv||{},cache,packProgress:P.packProgress,packHistory:P.packHistory||[]};return P};
let svT;const doSave=()=>{clearTimeout(svT);return kv.set(DM?'S':'P',DM?persist():persistPlayer())};
const save=()=>{clearTimeout(svT);svT=setTimeout(()=>doSave().catch(()=>toast('Não foi possível salvar neste navegador.')),300)};
addEventListener('pagehide',()=>{doSave().catch(()=>{})});document.addEventListener('visibilitychange',()=>{if(document.hidden)doSave().catch(()=>{})});

/* ---------- senhas por personagem e "Meu personagem" ---------- */
const UNL=new Set(JSON.parse(sessionStorage.getItem('ygo-unl')||'[]'));
const saveUnl=()=>{try{sessionStorage.setItem('ygo-unl',JSON.stringify([...UNL]))}catch(e){}};
const getMyChar=()=>{try{return JSON.parse(localStorage.getItem('ygo-mychar')||'null')}catch(e){return null}};
const setMyChar=(c,on)=>{if(!on){localStorage.removeItem('ygo-mychar');return}if(!c)return;try{localStorage.setItem('ygo-mychar',JSON.stringify({id:c.id,h:c.pwHash||''}))}catch(e){}};
const isMyChar=c=>{if(c&&c.local)return true;const m=getMyChar();return!!(c&&c.pwHash&&m&&m.id===c.id&&m.h===c.pwHash)};
const hasPw=c=>!!(c&&c.pwHash);
const accessKey=c=>c&&c.id+'|'+c.pwHash;
const isUnlocked=c=>!!c&&(DM||c.local||(hasPw(c)&&(UNL.has(accessKey(c))||isMyChar(c))));
const canEditGameSheet=c=>!!c&&(DM||c.local||isMyChar(c));
async function hashPw(id,pw){const txt=`revenant:${id}:${pw}`;
 if(globalThis.crypto&&crypto.subtle){const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt));return[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('')}
 /* fallback simples para contextos HTTP sem crypto.subtle */
 let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<txt.length;i++){const ch=txt.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}
 h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
 return'f:'+((h2>>>0).toString(16).padStart(8,'0'))+((h1>>>0).toString(16).padStart(8,'0'))}
const checkPw=async(c,pw)=>!!(c&&c.pwHash&&String(pw||'').length&&((await hashPw(c.id,String(pw)))===c.pwHash));

/* ---------- histórico das últimas 15 cartas pesquisadas ---------- */
let HIST=(()=>{try{const a=JSON.parse(localStorage.getItem('ygo-hist')||'[]');return Array.isArray(a)?a.slice(0,15):[]}catch(e){return[]}})();
let FAVS=(()=>{try{const a=JSON.parse(localStorage.getItem('ygo-favs')||'[]');return new Set(Array.isArray(a)?a.map(String):[])}catch(e){return new Set()}})();
const saveFavs=()=>{try{localStorage.setItem('ygo-favs',JSON.stringify([...FAVS]))}catch(e){}};
const setFav=(id,on=true)=>{if(id==null||id==='')return;if(on)FAVS.add(String(id));else FAVS.delete(String(id));saveFavs()};
const favStar=on=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.55 4.45 1.08 6.28L12 17.17l-5.63 2.96 1.08-6.28L2.9 9.4l6.3-.9L12 2.8Z" ${on?'fill="currentColor"':'fill="none"'} stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
const isFav=id=>FAVS.has(String(id));
const saveHist=()=>{try{localStorage.setItem('ygo-hist',JSON.stringify(HIST.slice(0,15)))}catch(e){}};
const histCard=h=>h.custom?getCard(h.id):(getCard(h.id)||h);
function pushHist(c){if(!c||!c.id)return;
 const entry=c.custom?{id:String(c.id),custom:true,name:c.name,rarity:c.rarity||''}:{id:String(c.id),name:c.name,type:c.type,frame:c.frame,desc:c.desc,atk:c.atk,def:c.def,level:c.level,attr:c.attr,race:c.race,tline:c.tline,arch:c.arch,rarity:c.rarity||'',ban:c.ban,img:c.img||'https://images.ygoprodeck.com/images/cards_small/'+c.id+'.jpg',big:c.big||'https://images.ygoprodeck.com/images/cards/'+c.id+'.jpg'};
 HIST=[entry,...HIST.filter(x=>String(x.id)!==String(entry.id))].slice(0,15);saveHist()}
const getHistCards=()=>HIST.map(histCard).filter(Boolean).slice(0,15);

/* ---------- imagens: guardadas como blobs (referências curtas) ---------- */
const IM=new Map(),PUB_IM=new Set(),isUrl=r=>/^(data:|blob:|https?:|assets\/)/.test(r),imgUrl=r=>!r?'':isUrl(r)?r:(IM.get(r)||'');
const revokePubImgs=()=>{for(const ref of PUB_IM){const u=IM.get(ref);if(u&&u.startsWith('blob:'))URL.revokeObjectURL(u);IM.delete(ref)}PUB_IM.clear()};
const dataBlob=du=>{const[h,b]=du.split(','),m=(h.match(/:(.*?)[;,]/)||[])[1]||'image/jpeg',bin=atob(b),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:m})};
const blobData=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
const shrink=(f,m,q)=>new Promise(r=>{const fr=new FileReader();fr.onload=()=>{const i=new Image();i.onload=()=>{const s=Math.min(1,m/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*s;c.height=i.height*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);r(c.toDataURL('image/jpeg',q))};i.src=fr.result};fr.readAsDataURL(f)});
async function intern(v,store){if(!v||typeof v!='string'||!v.startsWith('data:'))return v;const b=dataBlob(v),ref=uid('i');IM.set(ref,URL.createObjectURL(b));if(store)await kv.set('img:'+ref,b);else PUB_IM.add(ref);return ref}
const putImg=async(file,max,q)=>intern(await shrink(file,max,q),true);
async function loadRefs(){const refs=new Set([S.homeBanner]);S.chars.forEach(c=>{(c.imgs||[]).forEach(r=>refs.add(r));refs.add(c.favImg)});S.cards.forEach(c=>refs.add(c.art));(S.boxes||[]).forEach(b=>refs.add(b.img));
 await Promise.all([...refs].filter(r=>r&&!isUrl(r)&&!IM.has(r)).map(async r=>{try{const b=await kv.get('img:'+r);if(b)IM.set(r,URL.createObjectURL(b))}catch(e){}}))}
async function internLocal(){let ch=false;
 for(const c of S.chars){if(c.pub)continue;c.imgs=c.imgs||[];for(let i=0;i<c.imgs.length;i++)if(c.imgs[i].startsWith('data:')){c.imgs[i]=await intern(c.imgs[i],true);ch=true}if((c.favImg||'').startsWith('data:')){c.favImg=await intern(c.favImg,true);ch=true}}
 for(const c of S.cards)if(!c.pub&&(c.art||'').startsWith('data:')){c.art=await intern(c.art,true);ch=true}
 for(const b of S.boxes||[])if((b.img||'').startsWith('data:')){b.img=await intern(b.img,true);ch=true}
 if((S.homeBanner||'').startsWith('data:')){S.homeBanner=await intern(S.homeBanner,true);ch=true}
 if(ch)save()}
async function adopt(j,store){if(!store)revokePubImgs();j.homeBanner=await intern(j.homeBanner,store);for(const c of j.chars||[]){c.imgs=await Promise.all((c.imgs||[]).map(x=>intern(x,store)));c.favImg=await intern(c.favImg,store)}
 for(const c of j.cards||[]){if(c.thumb){THUMBS[c.id]=c.thumb;delete c.thumb}c.art=await intern(c.art,store)}
 for(const b of j.boxes||[])b.img=await intern(b.img,store)}
const inl=async r=>{if(!r)return r;const u=imgUrl(r);if(!u)return'';if(u.startsWith('data:')||/^https?:/.test(u))return u;return blobData(await(await fetch(u)).blob())};

/* ---------- constantes (cartas custom em inglês) ---------- */
const FL={normal:'Normal',efeito:'Effect',ritual:'Ritual',fusao:'Fusion',sincro:'Synchro',xyz:'Xyz',link:'Link',magia:'Spell',armadilha:'Trap'},FR=Object.keys(FL);
const EXTRA=['fusao','sincro','xyz','link'],ST=['magia','armadilha'];
const RACES=['Aqua','Beast','Beast-Warrior','Creator-God','Cyberse','Dinosaur','Divine-Beast','Dragon','Fairy','Fiend','Fish','Illusion','Insect','Machine','Plant','Psychic','Pyro','Reptile','Rock','Sea Serpent','Spellcaster','Thunder','Warrior','Winged Beast','Wyrm','Zombie'];
const SPRACE=['Continuous','Counter','Equip','Field','Normal','Quick-Play','Ritual'];
const ARCH0=['Luarde','Verdadeira Ordem','G-Bermuda','Dracronos'];
const archs=()=>[...new Set([...ARCH0,...S.cards.map(c=>c.arch).filter(Boolean)])].sort((a,b)=>a.localeCompare(b));
const ATTRS=['DARK','LIGHT','EARTH','WATER','FIRE','WIND','DIVINE'];
const ABILS=['Flip','Spirit','Toon','Union','Gemini','Tuner'];
const CATM=[['normal','Normal'],['efeito','Effect'],['ritual','Ritual'],['fusao','Fusion'],['sincro','Synchro'],['xyz','Xyz'],['link','Link']];
const CATS={Monster:CATM,Spell:['Normal','Continuous','Equip','Quick-Play','Field','Ritual'],Trap:['Normal','Continuous','Counter']};
const LFR={normal:'normal',efeito:'effect',ritual:'ritual',fusao:'fusion',sincro:'synchro',xyz:'xyz',link:'link'};
const LICON={Normal:'',Continuous:'continuous',Equip:'equip','Quick-Play':'quick-play',Field:'field',Ritual:'ritual',Counter:'counter'};
const LM=[8,1,2,7,3,6,5,4]; /* setas: 0 sup-esq,1 sup,2 sup-dir,3 esq,4 dir,5 inf-esq,6 inf,7 inf-dir -> ordem da biblioteca */
const num=v=>v===''||v==null?-3:v=='?'?-1:v=='∞'?-2:(isNaN(+v)?-3:+v);
const OLDATTR={Trevas:'DARK',Luz:'LIGHT',Terra:'EARTH','Água':'WATER',Fogo:'FIRE',Vento:'WIND',Divino:'DIVINE'};
const OLDRACE={Guerreiro:'Warrior',Mago:'Spellcaster','Dragão':'Dragon',Zumbi:'Zombie','Demônio':'Fiend',Fada:'Fairy',Besta:'Beast','Besta-Guerreira':'Beast-Warrior','Máquina':'Machine',Piro:'Pyro',Rocha:'Rock','Besta Alada':'Winged Beast',Planta:'Plant',Inseto:'Insect','Trovão':'Thunder',Peixe:'Fish','Serpente Marinha':'Sea Serpent','Réptil':'Reptile',Dinossauro:'Dinosaur','Psíquico':'Psychic','Besta Divina':'Divine-Beast',Ciberso:'Cyberse','Deus Criador':'Creator-God'};
const OLDSUB={'Contínua':'Continuous',Equipamento:'Equip','Rápida':'Quick-Play',Campo:'Field',Contra:'Counter'},OLDAB={'Espírito':'Spirit','União':'Union','Gêmeo':'Gemini'};
function migCard(c){if(OLDATTR[c.attr])c.attr=OLDATTR[c.attr];
 if(ST.includes(c.frame)){if(OLDSUB[c.race])c.race=OLDSUB[c.race]}else if(OLDRACE[c.race])c.race=OLDRACE[c.race];
 if(c.ext!==undefined){const x=String(c.ext).split(',').map(s=>s.trim()).filter(Boolean);c.fx=!!c.fx||x.some(s=>/^(Efeito|Effect)$/.test(s));c.abil=x.filter(s=>!/^(Efeito|Effect)$/.test(s)).map(s=>OLDAB[s]||s).join(' / ');delete c.ext}
 return c}
const getCard=id=>S.cards.find(c=>c.id==id)||S.cache[id]||lib.list.find(c=>c.id==id)||Object.values(BL).flat().find(c=>c.id==id)||(S.rev&&S.rev.items&&S.rev.items[id]&&S.rev.items[id].c)||HIST.find(c=>!c.custom&&c.id==id)||snapCard(id);
const cur=()=>S.chars.find(c=>c.id==S.sel)||S.chars[0];
const deckOf=id=>S.decks[id]||(S.decks[id]={main:[],extra:[]});
const v_=x=>x===''||x==null?'?':x;
const tl=c=>{if(c.tline)return c.tline;const f=c.frame;
 if(ST.includes(f))return FL[f]+' Card'+(c.race&&c.race!='Normal'?' / '+c.race:'');
 const p=[c.race||''];if(f&&f!='efeito'&&f!='normal')p.push(FL[f]);if(c.pend&&f!='link')p.push('Pendulum');if(f=='normal')p.push('Normal');if(c.abil)p.push(...c.abil.split(' / '));if(f=='efeito'||f=='ritual'||c.fx)p.push('Effect');
 return p.filter(Boolean).join(' / ')};
const bst=s=>{s=String(s||'').toLowerCase();return/^(forbidden|banned)/.test(s)?'Banned':/^limited/.test(s)?'Limited':/^semi/.test(s)?'Semi-Limited':''};
function norm(o){const t=o.type||'';
 const fr=/Fusion/.test(t)?'fusao':/Synchro/.test(t)?'sincro':/XYZ/i.test(t)?'xyz':/Link/.test(t)?'link':/Ritual/.test(t)?'ritual':/Spell/.test(t)?'magia':/Trap/.test(t)?'armadilha':/Normal/.test(t)?'normal':'efeito';
 const mon=!/Spell|Trap/.test(t);
 return{id:String(o.id),name:o.name,type:t,frame:fr,desc:o.desc,atk:o.atk,def:o.def,level:o.level??o.linkval,attr:o.attribute||'',race:o.race||'',
  tline:mon?(o.typeline||[o.race]).join(' / '):t+(o.race&&o.race!='Normal'?' / '+o.race:''),arch:o.archetype||'',
  ban:{TCG:bst(o.banlist_info?.ban_tcg),OCG:bst(o.banlist_info?.ban_ocg)},img:o.card_images?.[0]?.image_url_small,big:o.card_images?.[0]?.image_url}}

/* ---------- renderizador: biblioteca yugioh-card (molduras oficiais) ---------- */
const RES='assets/yugioh-card',TS=.22,BS=.5;let rq=Promise.resolve();
function toLib(c,sc,art){
 const f=c.frame||'efeito',st=ST.includes(f),pe=!st&&!!c.pend&&f!='link',lk=f=='link';
 const d={language:'en',name:c.name||'',artwork:art||'',cardText:c.desc||'',renderScale:sc,roundCorners:false,password:c.num||'',cardNumber:c.code||'',
  cardLayout:st?(f=='magia'?'spell':'trap'):pe?'pendulum':'monster',attribute:st?'':(c.attr||'').toLowerCase(),spellTrapIcon:st?(LICON[c.race]||''):'',
  monsterFrame:'normal',pendulumFrame:'normal-pendulum',level:0,rank:0,atk:-3,def:-3,monsterTypeLine:'',linkArrows:[],pendulumScale:0,pendulumEffect:''};
 if(!st){d[pe?'pendulumFrame':'monsterFrame']=pe?LFR[f]+'-pendulum':LFR[f];
  if(f=='xyz')d.rank=+c.level||0;else d.level=+c.level||0;
  d.atk=num(c.atk);d.def=lk?-3:num(c.def);d.monsterTypeLine=tl({...c,frame:c.frame});
  if(lk)d.linkArrows=(c.arrows||[]).map(i=>LM[i]);
  if(pe){d.pendulumScale=+c.scale||0;d.pendulumEffect=c.ptext||''}}
 return d}
const done=new Map(),pend=new Map(),THUMBS={},ADU=new Map();let rc=null;
const tkey=(c,sc,fmt='jpg')=>fmt+sc+JSON.stringify(c);
const csrc=(c,sc)=>done.get(tkey(c,sc))||THUMBS[c.id]||'';
const mkBox=()=>{const b=document.createElement('div');b.style.cssText='position:fixed;left:-99999px;top:0';document.body.appendChild(b);return b};
const IMGC=new Map(),ARTD={};
const loadImg=u=>{if(!IMGC.has(u)){IMGC.set(u,new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=u}));if(IMGC.size>6)IMGC.delete(IMGC.keys().next().value)}return IMGC.get(u)};
async function artDims(r){if(!ARTD[r]){const im=await loadImg(imgUrl(r));ARTD[r]=[im.width,im.height]}return ARTD[r]}
async function artSrc(c){const r=c.art;if(!r)return'';const u=imgUrl(r);if(!u)return'';const ax=c.ax||0,ay=c.ay||0,az=c.az||1,k=r+'|'+ax+'|'+ay+'|'+az;if(ADU.has(k))return ADU.get(k);
 const im=await loadImg(u),W=1000,sc=Math.max(W/im.width,W/im.height)*az,dw=im.width*sc,dh=im.height*sc,cv=document.createElement('canvas');cv.width=cv.height=W;const g=cv.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,W,W);
 g.drawImage(im,(W-dw)/2-ax*(dw-W)/2,(W-dh)/2-ay*(dh-W)/2,dw,dh);const d=cv.toDataURL('image/jpeg',.9);ADU.set(k,d);if(ADU.size>40)ADU.delete(ADU.keys().next().value);return d}
function renderCard(c,sc=TS,fmt='jpg',keep=true){
 const k=tkey(c,sc,fmt);if(keep){if(done.has(k))return Promise.resolve(done.get(k));if(pend.has(k))return pend.get(k)}
 const run=async()=>{if(!window.YGO)throw Error('ygo-card.js não carregou');const d=toLib(c,sc,await artSrc(c));
  if(!rc)rc=new YGO.YugiohCard({view:mkBox(),resourcePath:RES,data:d});else rc.setData(d);
  await rc.ready;return(await rc.leafer.export(fmt,{screenshot:true,quality:sc<=TS?.8:.92,pixelRatio:sc<=TS?1:devicePixelRatio})).data};
 const p=rq.then(run);rq=p.catch(()=>{});
 if(keep){pend.set(k,p);p.then(u=>{done.set(k,u);if(done.size>300)done.delete(done.keys().next().value)},()=>{}).then(()=>pend.delete(k))}
 return p}
const cimg=(c,big,eager)=>{if(!c.custom)return`<img src="${big?c.big||c.img:c.img}" ${eager?'':'loading="lazy" '}decoding="async" alt="${esc(c.name)}" data-a="card" data-v="${c.id}">`;const sc=big?BS:TS,u=csrc(c,sc);return`<img ${u?`src="${u}" `:''}data-cc="${c.id}" data-sc="${sc}" decoding="async" alt="${esc(c.name)}" data-a="card" data-v="${c.id}">`};
const hydrate=()=>$$('img[data-cc]').forEach(i=>{if(i.dataset.done)return;i.dataset.done=1;const c=getCard(i.dataset.cc),sc=+i.dataset.sc||TS;if(!c)return;
 const u=done.get(tkey(c,sc));if(u){i.src=u;return}
 if(sc<=TS&&THUMBS[c.id]){i.src=THUMBS[c.id];return}
 renderCard(c,sc).then(x=>{i.src=x},()=>{i.alt='Não foi possível desenhar a carta'})});

/* ---------- banlist: regras por formato ---------- */
const FMTS={TCG:'TCG',VIN:'Vintage',REV:'Revenant',OCG:'OCG'};
const LIMST=['Banned','Limited','Semi-Limited'],BANPT={Banned:'Proibida',Limited:'Limitada','Semi-Limited':'Semi-Limitada'};
let BL={};
const DF=()=>{const c=cur();return(c&&S.decks[c.id]&&S.decks[c.id].fmt)||''};
const FMT=()=>DF()||'TCG';
const bltab=()=>blf||(DF()&&DF()!='VIN'?DF():'TCG');
const VF=()=>view=='ban'?bltab():view=='decks'?FMT():'TCG';
const revEdit=()=>DM&&view=='ban'&&bltab()=='REV'&&blv=='list';
const SELC=new Set();let PE=null;
const REVI=id=>S.rev&&S.rev.items&&S.rev.items[id];
const cusLim=c=>c.limit===''||c.limit==null?3:+c.limit;
const banLimF=(c,f)=>{if(f==='REV'){const r=REVI(c.id);return r?r.lim:(c.custom?cusLim(c):3)}if(c.custom)return cusLim(c);const x=(c.ban&&c.ban[f])||'';return x=='Banned'?0:x=='Limited'?1:x=='Semi-Limited'?2:3};
const deckFormatProblem=(c,f)=>{if(!c)return'Carta não encontrada.';if(c.custom&&f!='REV')return'Cartas custom só podem ser usadas no formato Revenant.';const pend=!!c.pend||/pendulum/i.test(c.type||'');if(f=='VIN'&&(['ritual','sincro','xyz','link'].includes(c.frame)||pend))return'Vintage permite monstros normais, de efeito e Fusão; outras mecânicas não são permitidas.';if(f=='REV'&&(['xyz','link'].includes(c.frame)||pend))return'Revenant não permite Xyz, Link ou Pêndulo.';return''};
function deckErrors(c,d=deckOf(c.id)){const out=[];if(!d.fmt)out.push('Escolha um formato para o deck.');if(d.main.length>60)out.push('O deck principal aceita no máximo 60 cartas.');if(d.extra.length>15)out.push('O deck adicional aceita no máximo 15 cartas.');const all=[...d.main,...d.extra],counts={};for(const id of all)counts[id]=(counts[id]||0)+1;for(const id of d.main){const card=getCard(id);if(card&&EXTRA.includes(card.frame))out.push(`${card.name} deve ficar no deck adicional.`)}for(const id of d.extra){const card=getCard(id);if(card&&!EXTRA.includes(card.frame))out.push(`${card.name} não pertence ao deck adicional.`)}for(const[id,n]of Object.entries(counts)){const card=getCard(id),problem=deckFormatProblem(card,d.fmt);if(problem){out.push(`${card?card.name:'Carta '+id}: ${problem}`);continue}const lim=banLimF(card,d.fmt);if(n>lim)out.push(`${card.name}: limite de ${lim} cópia(s) no formato ${FMTS[d.fmt]}.`)}return[...new Set(out)]}
function deckRulesHTML(c){const d=deckOf(c.id),progress=Math.max(0,Math.min(100,d.main.length/40*100)),problem=[...new Set([...d.main,...d.extra].map(id=>deckFormatProblem(getCard(id),d.fmt)).filter(Boolean))];const rule=d.fmt=='TCG'?'40–60 no principal, até 15 adicionais, cartas oficiais e banlist TCG.':d.fmt=='VIN'?'40–60 no principal, até 15 adicionais; apenas mecânicas normais e Fusão.':d.fmt=='REV'?'40–60 no principal, até 15 adicionais; cartas custom permitidas, sem Xyz, Link ou Pêndulo.':'Escolha TCG, Vintage ou Revenant para ver as regras.';return`<section class="deck-rules"><div class="deck-rules-head"><b>Regras do formato</b><span>${d.fmt?FMTS[d.fmt]:'Formato não escolhido'}</span></div><p>${rule}</p><div class="deck-count"><span>Deck principal</span><b>${d.main.length} / 40–60</b></div><div class="deck-progress"><i style="width:${progress}%"></i></div><small class="${d.main.length>=40&&d.main.length<=60?'valid':d.main.length<40?'needs-more':''}">${d.main.length<40?`Aviso: faltam ${40-d.main.length} cartas para chegar ao mínimo.`:d.main.length<=60?'Quantidade dentro do limite.':'Remova cartas para chegar ao máximo de 60.'}</small>${problem.length?`<ul class="deck-rule-errors">${problem.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}</section>`}
const banStF=(c,f)=>{if(f==='REV'){const r=REVI(c.id);if(r)return r.lim<3?LIMST[r.lim]:'';if(c.custom){const cl=cusLim(c);return cl<3?LIMST[cl]:''}return''}if(c.custom){const cl=cusLim(c);return cl<3?LIMST[cl]:''}if(f==='VIN')return'';return(c.ban&&c.ban[f])||''};
const banLim=c=>banLimF(c,FMT());
const banNote=c=>{const f=VF(),x=banStF(c,f);return x?`<p class="ban">${c.custom?'Limite da carta custom':'Banlist '+FMTS[f]}: ${BANPT[x]}</p>`:''};

/* ---------- decks ---------- */
const nickOf=c=>c.nick||c.title||'';
const galHTML=(c,flip)=>{const n=(c.imgs||[]).length,i=Math.min(c.i||0,Math.max(n-1,0)),u=imgUrl((c.imgs||[])[i]),fa=flip?` data-a="${flip}" data-v="${c.id}"`:'';
 return`<div class="gal" data-c="${c.id}">${u?`<img class="port" src="${u}" alt="${esc(c.name)}" decoding="async"${fa}>`:`<div class="port"${fa}>${esc((c.name||'?')[0])}</div>`}${n>1?`<button class="gp" data-a="gal" data-v="${c.id}|-1" aria-label="Imagem anterior">‹</button><button class="gn" data-a="gal" data-v="${c.id}|1" aria-label="Próxima imagem">›</button><div class="dots">${c.imgs.map((_,j)=>`<i class="${j==i?'on':''}"></i>`).join('')}</div>`:''}</div>`};
function vHome(){const selected=(S.homeFeatured||[]).map(id=>getCard(id)).filter(Boolean),cards=(selected.length?selected:S.cards.slice(-8).reverse()),patches=(S.patches||[]).slice(0,3),links=[['decks','Decks','Monte e revise seus decks.'],['sheet','Personagens','Veja os personagens e suas fichas.'],['ficha','Ficha','Acesse os atributos do personagem.'],['lib','Biblioteca','Pesquise cartas e favoritos.'],['ban','Banlist','Consulte os limites por formato.'],['box','Box','Abra pacotes e acompanhe garantias.'],['inv','Inventário','Organize as cartas que você possui.'],['patch','Patch Notes','Veja as últimas mudanças.']];if(DM)links.splice(5,0,['make','Criar carta','Crie cartas customizadas.']);return`<section class="home-hero"><div><p class="home-kicker">YUGIOH REVENANT</p><h2>${esc(S.homeTitle||'Seu espaço de duelo')}</h2><p class="home-banner-copy">${esc(S.homeSubtitle||'Atalhos para seus decks, personagens, cartas e novidades.')}</p></div></section><section class="home-section"><div class="home-section-head"><h2>Acesso rápido</h2><span>${links.length} páginas</span></div><div class="home-links">${links.map(([v,t,d])=>`<button class="home-link" data-a="nav" data-v="${v}"><b>${esc(t)}</b><span>${esc(d)}</span><i>→</i></button>`).join('')}</div></section><div class="home-columns"><section class="home-panel"><div class="home-section-head"><h2>Últimas notícias</h2><button data-a="nav" data-v="patch">Ver todas</button></div>${patches.length?patches.map(p=>`<article class="home-news"><span>PATCH ${esc(p.v||'')}</span><h3>${esc(p.title||'Atualização')}</h3><p>${esc(p.sum||'Confira os detalhes desta atualização.')}</p><small>${esc(p.date||'')}</small></article>`).join(''):'<p class="mu">Nenhuma atualização publicada ainda.</p>'}</section><section class="home-panel"><div class="home-section-head"><h2>${selected.length?'Cartas em destaque':'Cartas recentes'}</h2>${DM?'<button data-a="nav" data-v="make">Adicionar carta</button>':''}</div>${cards.length?`<div class="home-cards">${cards.map(c=>`<article class="home-card">${cimg(c)}<b>${esc(c.name)}</b>${c.custom&&c.rarity?`<span class="rarity-text rarity-${String(c.rarity).toLowerCase()}">${esc(rarityLabel(c.rarity))}</span>`:''}${DM?`<button data-a="homefeature" data-v="${esc(c.id)}">${(S.homeFeatured||[]).includes(c.id)?'Remover destaque':'Destacar'}</button>`:''}</article>`).join('')}</div>`:'<p class="mu">Nenhuma carta criada ainda.</p>'}</section></div>`}
function bannerEditorModal(){if(!DM)return;modal(`<div class="fm home-banner-edit-modal"><div class="bh"><h2>Editar banner inicial</h2><button class="x" data-a="close" aria-label="Fechar">×</button></div><p class="mu small">Arraste a imagem diretamente no banner ou use os controles de posição.</p><label>Imagem de fundo<input id="homeBannerFile" type="file" accept="image/*"></label><label>Título<input id="homeTitleEdit" maxlength="80" value="${esc(S.homeTitle||'Seu espaço de duelo')}"></label><label>Frase<input id="homeSubtitleEdit" maxlength="180" value="${esc(S.homeSubtitle||'Atalhos para seus decks, personagens, cartas e novidades.')}"></label><div class="home-banner-positions"><label>Posição horizontal<input id="homeBannerX" type="range" min="0" max="100" value="${Number(S.homeBannerX??50)}"></label><label>Posição vertical<input id="homeBannerY" type="range" min="0" max="100" value="${Number(S.homeBannerY??50)}"></label></div>${S.homeBanner?'<button type="button" data-a="homebannerremove">Remover imagem</button>':''}</div>`,'home-banner-editor')}
async function homeFeatureSearch(){if(!DM)return;const source=$('#homeFeatureSource')?.value||'custom',q=($('#homeFeatureQuery')?.value||'').trim().toLowerCase();let list=[];if(source=='official'){try{list=await loadDB()}catch{return toast('Não foi possível carregar as cartas oficiais.')}}else list=S.cards;const terms=q.split(/\s+/).filter(Boolean);homeFeatureHits=list.filter(c=>terms.every(w=>(c.name||'').toLowerCase().includes(w))).slice(0,100).map(c=>source=='official'?inf(c):c);const pick=$('#homeCardPick');if(pick)pick.innerHTML=homeFeatureHits.map((c,i)=>`<option value="${i}">${esc(c.name)}${source=='official'?' · Oficial':' · Revenant'}</option>`).join('')||'<option value="">Nenhuma carta encontrada</option>';if(!homeFeatureHits.length)toast('Nenhuma carta encontrada.')}
function homeDuelistsHTML(){const entries=(S.homeDuelists||[]).map(d=>{const c=S.chars.find(x=>x.id==d.charId),owner=S.chars.find(x=>x.id==d.deckId),deck=S.decks[d.deckId];if(!c||!owner||!deck)return'';const ids=[...(deck.main||[]),...(deck.extra||[])].slice(0,6),portrait=c.imgs?.length?imgUrl(c.imgs[Math.min(c.i||0,c.imgs.length-1)]):'';return`<article class="home-duelist"><div class="home-duelist-person">${portrait?`<img src="${esc(portrait)}" alt="">`:`<span>${esc((c.name||'?')[0])}</span>`}<div><b>${esc(d.name)}</b><small>Personagem: ${esc(c.name)}</small><small>Deck: ${esc(d.deckName||owner.name)} · ${(deck.main||[]).length+(deck.extra||[]).length} cartas</small></div>${DM?`<button type="button" data-a="homeduelistremove" data-v="${esc(d.id)}" aria-label="Remover duelista">×</button>`:''}</div><div class="home-duelist-cards">${ids.map(id=>{const card=getCard(id);return card?cimg(card,false,true):''}).join('')}</div></article>`}).join('');const chars=S.chars.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join(''),decks=Object.keys(S.decks||{}).filter(id=>S.chars.some(c=>c.id==id)).map(id=>{const d=S.decks[id],c=S.chars.find(x=>x.id==id);return`<option value="${esc(id)}">${esc(c.name)} · ${(d.main||[]).length+(d.extra||[]).length} cartas</option>`}).join('');return`<section class="home-section home-duelists-section"><div class="home-section-head"><h2>Duelistas em Destaque</h2><span>${(S.homeDuelists||[]).length} em destaque</span></div><div class="home-duelists">${entries||'<p class="mu">Nenhum duelista em destaque ainda.</p>'}</div>${DM?`<div class="home-duelist-editor"><label>Nome do duelista<input id="homeDuelistName" maxlength="60" placeholder="Nome para exibir"></label><label>Personagem<select id="homeDuelistChar">${chars||'<option value="">Nenhum personagem</option>'}</select></label><label>Deck<select id="homeDuelistDeck">${decks||'<option value="">Nenhum deck</option>'}</select></label><label>Nome do deck (opcional)<input id="homeDuelistDeckName" maxlength="60" placeholder="Nome exibido"></label><button class="pri" data-a="homeduelistadd" ${chars&&decks?'':'disabled'}>Adicionar duelista</button></div>`:''}</section>`}
/* alertas do deck: banlist mudou, carta ficou ilegal ou teve o texto alterado (errata/patch) */
function deckIssues(c,mut=true){const d=deckOf(c.id),r={ill:[],chg:[],n:0};if(!d.fmt)return r;
 d.snap=d.snap||{};
 if(mut&&d.snapFmt!==d.fmt){d.snapFmt=d.fmt;for(const id in d.snap){const k=getCard(id);if(k)d.snap[id].lim=banLimF(k,d.fmt)}}
 const all=[...d.main,...d.extra];let touched=false;
 for(const id of new Set(all)){const k=getCard(id);if(!k)continue;const n=all.filter(x=>x==id).length,lim=banLimF(k,d.fmt),sn=d.snap[id];
  if(n>lim)r.ill.push({k,n,lim,st:banStF(k,d.fmt)});
  if(!sn){if(mut){d.snap[id]={lim,desc:k.desc||''};touched=true}continue}
  if(sn.lim!=lim)r.chg.push({k,type:'lim',from:sn.lim,to:lim});
  if((sn.desc||'')!==(k.desc||''))r.chg.push({k,type:'text',old:sn.desc||'',now:k.desc||''})}
 if(touched)save();r.n=r.ill.length+r.chg.length;return r}
function alertHTML(c){const{ill,chg,n}=deckIssues(c);if(!n)return'';const d=deckOf(c.id),f=FMTS[d.fmt],cp=x=>x==1?'cópia':'cópias';
 return`<div class="alert" role="alert"><h4>Atenção: este deck precisa de revisão (formato ${f})</h4><ul>
 ${ill.map(({k,n,lim,st})=>`<li><span class="tg ${lim?'lim':'ban'}">${lim?'Limite':'Proibida'}</span><span><b>${esc(k.name)}</b> — ${lim?`no formato ${f} só ${lim==1?'é permitida':'são permitidas'} ${lim} ${cp(lim)}${st?` (${BANPT[st]})`:''}, mas o deck tem ${n}.`:`carta proibida no formato ${f}; o deck tem ${n} ${cp(n)}.`}</span></li>`).join('')}
 ${chg.map(x=>x.type=='lim'?`<li><span class="tg chg">Banlist</span><span><b>${esc(x.k.name)}</b> — a banlist mudou: o limite passou de ${x.from} para ${x.to} ${cp(x.to)}.</span></li>`:`<li><span class="tg txt">Patch</span><span><b>${esc(x.k.name)}</b> — o texto/efeito da carta foi alterado (errata ou patch).<details><summary>Ver o que mudou</summary><p class="old"><b>Antes:</b> ${esc(x.old)}</p><p><b>Agora:</b> ${esc(x.now)}</p></details></span></li>`).join('')}</ul>
 <div class="row">${ill.length?'<button class="dng" data-a="fixdeck">Remover cópias em excesso</button>':''}<button data-a="ack">Marcar como revisado</button></div></div>`}
const REF=new Set();
async function refreshDeck(c){if(!c||REF.has(c.id))return;REF.add(c.id);const d=S.decks[c.id];if(!d)return;
 const ids=[...new Set([...d.main,...d.extra])].filter(id=>S.cache[id]&&!S.cards.some(x=>x.id==id));if(!ids.length)return;
 try{let ch=false;for(let i=0;i<ids.length;i+=60){const r=await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?id='+ids.slice(i,i+60).join(',')),j=await r.json();
   for(const o of(j.data||[])){const n=norm(o),old=S.cache[n.id];if(old&&(old.desc!==n.desc||JSON.stringify(old.ban)!==JSON.stringify(n.ban))){S.cache[n.id]=n;ch=true}}}
  if(ch){save();if(view=='decks'&&cur()&&cur().id==c.id)drawDeck()}}catch(e){}}
function deckHTML(c){
 const d=deckOf(c.id),can=isUnlocked(c),my=isMyChar(c);
 const ord=ids=>[...ids].filter(getCard).sort((a,b)=>{const x=getCard(a),y=getCard(b);return FR.indexOf(x.frame)-FR.indexOf(y.frame)||x.name.localeCompare(y.name)});
 const seen={},grid=ids=>ids.length?`<div class="dg">${ord(ids).map(id=>{const miss=(seen[id]=(seen[id]||0)+1)>owned(id);return`<div class="dc${miss?' miss':''}">${cimg(getCard(id))}${miss?'<span class="noown" title="Você não possui esta cópia no inventário">Não possui</span>':''}</div>`}).join('')}</div>`:'<p class="mu">Vazio.</p>';
 return`<div class="top"><div><h2>Deck de ${esc(c.name)}</h2>${my?'<span class="tag" style="border-color:#2a9d5c;color:#6fd69a">Meu personagem</span>':''}</div><div class="row deck-actions"><button data-a="decklist">← Personagem</button>${can?`<button class="pri" data-a="drawer">${dr?'Fechar biblioteca':'Adicionar cartas'}</button><button data-a="expdeck" data-v="${c.id}">Exportar deck</button><button data-a="impdeck" data-v="${c.id}">Importar deck</button><button data-a="savedeck">Salvar deck</button><button data-a="clear">Limpar deck</button>`:''}</div></div>
 ${!can?`<div class="lkbox"><b>Deck protegido por senha</b><p>Digite a senha de <b>${esc(c.name)}</b> para ver e editar este deck.</p><button class="pri" data-a="unlock" data-v="${c.id}|deck">Digitar senha</button></div>`:`
 <div class="row deck-format"><label class="mu">Formato <select id="dfmt">${d.fmt?'':'<option value=""></option>'}${['TCG','VIN','REV'].map(k=>`<option value="${k}" ${k==d.fmt?'selected':''}>${FMTS[k]}</option>`).join('')}</select></label>${d.fmt=='VIN'?'<span class="mu">Sem banlist: até 3 cópias; mecânicas permitidas até Fusão.</span>':''}${!DM&&hasPw(c)?(my?`<button data-a="clrMy">Esquecer meu personagem</button>`:`<button data-a="setMy" data-v="${c.id}">Marcar como meu personagem</button>`):''}</div>
 ${deckRulesHTML(c)}
 ${alertHTML(c)}
 <section><h3>Deck principal <small>${d.main.length} cartas</small></h3>${grid(d.main)}</section>
 <section><h3>Deck adicional <small>${d.extra.length} de 15</small></h3>${grid(d.extra)}</section>`}`}
const drawDeck=()=>{const c=cur(),p=$('#deckp');if(c&&p){p.innerHTML=deckHTML(c);hydrate()}};
const charBadge=c=>{if(DM)return hasPw(c)?'<span class="lkbadge open">Com senha</span>':'<span class="lkbadge nopw">Defina uma senha</span>';if(isMyChar(c))return'<span class="lkbadge me">Meu personagem</span>';return isUnlocked(c)?'<span class="lkbadge open">Desbloqueado</span>':'<span class="lkbadge">🔒 Bloqueado</span>'};
const deckCardHTML=c=>{const d=S.decks[c.id]||{main:[],extra:[]},can=isUnlocked(c),u=c.imgs&&c.imgs[0]?imgUrl(c.imgs[0]):'';
 return`<button class="deck-roster-card" data-a="opendeck" data-v="${c.id}"><span class="deck-face">${u?`<img src="${esc(u)}" alt="" loading="lazy">`:`<i>${esc((c.name||'?')[0])}</i>`}</span><span class="deck-roster-info"><b>${esc(c.name)}</b><small>${can?`${d.main.length} cartas principais · ${d.extra.length} adicionais`:'Toque para digitar a senha'}</small><span class="deck-roster-status">${can?'Deck liberado':'🔒 Protegido por senha'}</span></span></button>`};
function vDecks(){
 const my=getMyChar(),myC=my&&S.chars.find(x=>x.id==my.id);
 if(!S.chars.length)return`<div class="empty"><p>Nenhum personagem ainda.</p><button class="pri" data-a="newch">Criar personagem</button></div>`;
 if(deckMode=='list'){
  return`<div class="top"><h2>Deck</h2><div class="row">${myC?`<button class="pri" data-a="gomy">Meu personagem (${esc(myC.name)})</button>`:''}<button class="${myC?'':'pri'}" data-a="mkdeck">Criar deck</button><button data-a="newch">Novo personagem</button></div></div>
  <div class="deck-roster" id="fcg">${S.chars.map(deckCardHTML).join('')}</div>`}
 const c=cur();
 if(!c)return`<div class="empty"><p>Nenhum personagem selecionado.</p><button class="pri" data-a="decklist">Ver personagem</button></div>`;
 const can=isUnlocked(c);
 return`<div class="chips">${S.chars.map(x=>`<button class="chip ${x.id==c.id?'on':''}" data-a="sel" data-v="${x.id}">${x.imgs&&x.imgs[0]?`<img src="${imgUrl(x.imgs[0])}" alt="" decoding="async">`:`<i>${esc((x.name||'?')[0])}</i>`}${esc(x.name)}${!isUnlocked(x)?' 🔒':''}${can&&deckIssues(x,false).n?'<span class="dot" title="Deck com alertas"></span>':''}</button>`).join('')}</div>
 <div class="split"><aside class="stage">${galHTML(c,false)}
  ${(c.imgs||[]).length>1?`<div class="ths" data-c="${c.id}">${c.imgs.map((u,i)=>`<img src="${imgUrl(u)}" alt="" decoding="async" class="${i==(c.i||0)?'on':''}" data-a="gal" data-v="${c.id}|=${i}">`).join('')}</div>`:''}
  <h2>${esc(c.name)}</h2>${can&&nickOf(c)?`<p class="ti duelist-nick">“${esc(nickOf(c))}”</p>`:''}${can&&c.arch?`<span class="tag">${esc(c.arch)}</span>`:''}${can&&c.phrase?`<p class="qt">“${esc(c.phrase)}”</p>`:''}${can&&favOf(c)?`<div class="fav sm"><div class="fi">${cimg(favOf(c),false,true)}</div><span>${esc(c.fav)}</span></div>`:''}</aside>
 <div class="deckp" id="deckp">${deckHTML(c)}</div></div>${dr&&can?drawerHTML(c):''}`}
function deckPickModal(){
 if(!S.chars.length)return toast('Nenhum personagem disponível ainda.');
 modal(`<h2>Criar deck</h2><p class="mu small">Escolha o personagem; o construtor abrirá direto na biblioteca de cartas.</p>
 <div class="dpgrid">${[...S.chars].sort((a,b)=>Number(isMyChar(b))-Number(isMyChar(a))).map(c=>{const d=S.decks[c.id]||{main:[],extra:[]},can=isUnlocked(c),my=isMyChar(c);
  return`<button class="dpcard${my?' mine':''}" data-a="createdeck" data-v="${c.id}">${c.imgs&&c.imgs[0]?`<img src="${imgUrl(c.imgs[0])}" alt="">`:`<i>${esc((c.name||'?')[0])}</i>`}<span class="info"><b>${esc(c.name)}</b><small>${my?'Meu personagem · ':''}${can?`${d.main.length}/40–60 cartas${d.fmt?' · '+FMTS[d.fmt]:''}`:'🔒 Protegido por senha'}</small>${my?'<em>Seu deck</em>':''}</span></button>`}).join('')}</div>
 <div class="fsub"><p class="mu small" style="margin:0">Atalhos de importar / exportar deck:</p><div class="row"><button data-a="impdeck" data-v="">Importar deck…</button><button data-a="expdeckpick">Exportar deck…</button><button data-a="close">Fechar</button></div></div>`)}
function startDeckFor(c){if(!c)return;if(!isUnlocked(c))return unlockModal(c.id,'createdeck');S.sel=c.id;view='decks';deckMode='edit';dmin=false;const d=deckOf(c.id);if(!d.fmt){d.fmt='TCG';(S.mod=S.mod||{})[c.id]=1}dr=true;closeProfile();ACT.close();save();render()}
function createDeck(){const me=getMyChar(),my=me&&S.chars.find(c=>c.id==me.id),local=S.chars.find(c=>c.local),current=cur(),c=deckMode=='edit'&&current?current:my||local||(current&&isUnlocked(current)?current:S.chars.length==1?S.chars[0]:null);if(c)return startDeckFor(c);deckPickModal()}
function unlockModal(id,after){const c=S.chars.find(x=>x.id==id);if(!c)return;
 modal(`<h2>🔒 ${esc(c.name)}</h2><p class="mu">Digite a senha deste personagem para acessar as informações extras e o deck.</p>
 <div class="fm" style="margin-top:10px"><label><span>Senha</span><div class="password-field"><input id="upw" type="password" autocomplete="current-password" placeholder="Digite a senha"><button type="button" class="password-toggle" data-a="togglepw" data-v="upw" aria-label="Mostrar senha" aria-pressed="false">${passwordIcon(false)}</button></div></label>
 <label class="chk"><input type="checkbox" id="umy" checked> Salvar como <b>Meu personagem</b> neste navegador</label>
 <div class="row"><button class="pri" data-a="dounlock" data-v="${esc(c.id)}|${esc(after||'')}">Desbloquear</button><button data-a="close">Cancelar</button></div></div>`);
 setTimeout(()=>$('#upw')?.focus(),60)}
function exportDeckModal(){const opts=S.chars.filter(isUnlocked);if(!opts.length)return toast('Desbloqueie um personagem primeiro.');
 modal(`<h2>Exportar deck</h2><div class="dpgrid">${opts.map(c=>{const d=S.decks[c.id]||{main:[],extra:[]};return`<button class="dpcard" data-a="expdeck" data-v="${c.id}">${c.imgs&&c.imgs[0]?`<img src="${imgUrl(c.imgs[0])}" alt="">`:`<i>${esc((c.name||'?')[0])}</i>`}<span class="info"><b>${esc(c.name)}</b><small>${d.main.length}+${d.extra.length} cartas</small></span></button>`}).join('')}</div><div class="row" style="margin-top:12px"><button data-a="close">Fechar</button></div>`)}
function importDeckModal(){const opts=S.chars.filter(isUnlocked);if(!opts.length)return toast('Desbloqueie um personagem primeiro.');
 modal(`<h2>Importar deck</h2><p class="mu small">Escolha em qual personagem deseja importar o arquivo .json do deck.</p><div class="dpgrid">${opts.map(c=>`<button class="dpcard" data-a="impdeck" data-v="${c.id}">${c.imgs&&c.imgs[0]?`<img src="${imgUrl(c.imgs[0])}" alt="">`:`<i>${esc((c.name||'?')[0])}</i>`}<span class="info"><b>${esc(c.name)}</b><small>${esc(c.arch||'')}</small></span></button>`).join('')}</div><div class="row" style="margin-top:12px"><button data-a="close">Fechar</button></div>`)}
async function exportDeck(id){const c=S.chars.find(x=>x.id==id);if(!c)return;if(!isUnlocked(c))return unlockModal(id,'expdeck');
 const d=deckOf(c.id),errors=deckErrors(c,d);if(errors.length){S.sel=c.id;view='decks';deckMode='edit';dr=false;render();return toast(errors[0])}const ids=[...new Set([...d.main,...d.extra])],cards={};
 for(const k of ids){const card=getCard(k);if(!card)continue;if(card.custom&&d.fmt=='REV')cards[k]={...card,art:await inl(card.art)};else if(!card.custom)cards[k]=slim(card)}
 const payload={app:'yugioh-revenant',type:'deck',v:1,charId:c.id,charName:c.name,fmt:d.fmt||'',main:[...d.main],extra:[...d.extra],cards};
 const saved=await saveFile(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),`deck-${safeName(c.name)}.json`,'Deck JSON','.json','application/json');
 if(saved)toast('Deck de '+c.name+' exportado.'+(d.main.length<40?` Aviso: faltam ${40-d.main.length} cartas para o mínimo.`:''))}
async function importDeckText(targetId,text){let j;try{j=JSON.parse(text)}catch(e){return toast('Arquivo de deck inválido.')}
 if(!j||!Array.isArray(j.main)||!Array.isArray(j.extra))return toast('Formato de deck inválido.');
 const c=S.chars.find(x=>x.id==targetId);if(!c)return toast('Personagem não encontrado.');if(!isUnlocked(c))return unlockModal(targetId,'deck');
 if(j.cards&&typeof j.cards=='object'){for(const[id,card]of Object.entries(j.cards))if(card){if(card.custom){const next={...card,art:await intern(card.art,true)};migCard(next);const i=S.cards.findIndex(x=>x.id==id);if(i<0)S.cards.push(next);else S.cards[i]=next}else S.cache[id]=card}}
 const main=j.main.map(String),extra=j.extra.map(String),miss=[...new Set([...main,...extra])].filter(id=>!getCard(id)),fmt=j.fmt||deckOf(c.id).fmt||'TCG',candidate={main,extra,fmt,snap:{},snapFmt:fmt};
 if(miss.length)return toast('O arquivo tem cartas ausentes: '+miss.slice(0,3).join(', ')+(miss.length>3?'…':''));const errors=deckErrors(c,candidate);if(errors.length)return toast('Deck importado não passou nas regras: '+errors[0]);
 S.decks[c.id]=candidate;
 (S.mod=S.mod||{})[c.id]=1;S.sel=c.id;save();view='decks';deckMode='edit';ACT.close();render();
 toast('Deck importado para '+c.name+(main.length<40?`; aviso: faltam ${40-main.length} cartas para o mínimo.`:'.'))}
function fmtModal(then){pendAct=then;
 modal(`<h2>Qual será o formato deste deck?</h2><p class="mu">Escolha um formato para ver as regras e começar a montar o baralho.</p>
 <div class="fmts">${[['TCG','TCG','Cartas oficiais, todas as mecânicas e banlist oficial TCG.'],['VIN','Vintage','Cartas oficiais, mecânicas até Fusão, sem banlist e até 3 cópias.'],['REV','Revenant','Cartas custom permitidas; sem Xyz, Link ou Pêndulo; banlist Revenant.']].map(([k,t,d])=>`<button class="fmtb" data-a="setfmt" data-v="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>`)}
function addCard(id,quantity=1){const c=getCard(id),ch=cur();if(!c)return;if(!ch)return toast('Nenhum personagem selecionado.');
 if(!isUnlocked(ch))return unlockModal(ch.id,'deck');
 const d=deckOf(ch.id);if(!d.fmt)return fmtModal(id);
 const formatProblem=deckFormatProblem(c,d.fmt);if(formatProblem)return toast(formatProblem);
 const z=EXTRA.includes(c.frame)?'extra':'main',n=[...d.main,...d.extra].filter(x=>x==id).length;
 const lim=banLim(c);if(n>=lim){const why=(c.custom&&d.fmt!='REV')?' para esta carta.':' (formato '+FMTS[d.fmt]+').';return toast(lim?'Limite de '+lim+(lim==1?' cópia':' cópias')+why:'Carta proibida no formato '+FMTS[d.fmt]+'.')}
 const requested=Math.max(1,Math.floor(Number(quantity)||1)),room=z=='extra'?15-d.extra.length:60-d.main.length,added=Math.max(0,Math.min(requested,lim-n,room));if(!added)return toast(z=='extra'?'Deck adicional cheio (15).':'Deck principal cheio (60).');
 if(!c.custom)S.cache[c.id]=c;for(let i=0;i<added;i++)d[z].push(id);d.snap=d.snap||{};d.snapFmt=d.fmt;if(!d.snap[id])d.snap[id]={lim:banLimF(c,d.fmt),desc:c.desc||''};(S.mod=S.mod||{})[ch.id]=1;pushHist(c);save();toast(`${added} ${added==1?'cópia adicionada':'cópias adicionadas'} de ${c.name}.${n+added>owned(id)?' Atenção: você não possui '+(owned(id)?'cópias suficientes':'esta carta')+'.':''}`);if(view=='decks')drawDeck()}
function rmCard(id,quiet,quantity=1){const ch=cur();if(!ch||!isUnlocked(ch))return;const d=deckOf(ch.id);let removed=0;while(removed<Math.max(1,Math.min(3,Number(quantity)||1))){let found=false;for(const z of['main','extra']){const i=d[z].lastIndexOf(id);if(i>=0){d[z].splice(i,1);removed++;found=true;break}}if(!found)break}if(!removed)return;(S.mod=S.mod||{})[ch.id]=1;save();if(quiet)return drawDeck();drawDeck();toast(`${removed} ${removed==1?'cópia removida':'cópias removidas'}.`);const left=[...d.main,...d.extra].filter(x=>x==id).length;if(!left)$('#mbody .remove-count')?.remove()}

/* ---------- fichas (antiga página Personagens + ficha livre protegida por senha) ---------- */
const favOf=c=>c.favId?(S.cards.find(x=>x.id==c.favId)||S.cache[c.favId]||null):(c.fav?S.cards.find(x=>x.name.toLowerCase()==c.fav.toLowerCase())||null:null);
const plain=h=>h.replace(/ data-a="card" data-v="[^"]*"/,'');
const favImg=(c,link)=>{const k=favOf(c),h=k?cimg(k,false,true):(c.favImg?`<img src="${esc(imgUrl(c.favImg))}" alt="" decoding="async">`:'');return link?h:plain(h)};
const sheetFieldsHTML=(c,canEdit)=>{const sh=c.sheet||[];if(!sh.length)return'';
 return sh.map((r,i)=>canEdit?`<div class="srow"><input class="sk" data-i="${i}" data-c="${c.id}" maxlength="40" value="${esc(r.k)}"><input class="sv" data-i="${i}" data-c="${c.id}" maxlength="300" value="${esc(r.v)}"><button data-a="shdel" data-v="${c.id}|${i}" aria-label="Remover campo">×</button></div>`:`<div class="srow ro"><b>${esc(r.k)}</b><span>${esc(r.v)}</span></div>`).join('')};
const fcHTML=c=>{const can=isUnlocked(c),my=isMyChar(c),d=S.decks[c.id]||{main:[],extra:[]},all=[...d.main,...d.extra].filter(getCard),ids=all.slice(0,8),na=can?deckIssues(c,false).n:0;
 let i=0;const it=h=>`<div class="it" style="--i:${i++}">${h}</div>`;
 return`<article class="fc big"><div class="fci">
  <div class="front">${charBadge(c)}${galHTML(c,'pflip')}<div class="cap"><b>${esc(c.name)}</b>${can&&nickOf(c)?`<span>“${esc(nickOf(c))}”</span>`:''}</div></div>
  <div class="back"><div class="bh"><h3>${esc(c.name)}</h3><button class="x" data-a="pclose" aria-label="Fechar">×</button></div>
  <div class="bd">${can&&nickOf(c)?it(`<span class="k">Alcunha</span><b class="duelist-nick">“${esc(nickOf(c))}”</b>`):''}
   ${can&&c.arch?it(`<span class="k">Arquétipo favorito</span><b>${esc(c.arch)}</b>`):''}
   ${!can?it(`<div class="lkbox"><b>🔒 Informações extras protegidas</b><p>Digite a senha de ${esc(c.name)} para ver lore, ficha, carta favorita e deck.</p><button class="pri" data-a="unlock" data-v="${c.id}|sheet">Digitar senha</button></div>`):`
    ${c.age?it(`<span class="k">Idade</span><b>${esc(c.age)}</b>`):''}
    ${c.phrase?it(`<span class="k">Frase marcante</span><i>“${esc(c.phrase)}”</i>`):''}
    ${c.fav?it(`<span class="k">Carta favorita</span><div class="fav"><div class="fi">${favImg(c,true)}</div><b>${esc(c.fav)}</b></div>`):''}
    ${c.lore?it(`<span class="k">Lore</span><p class="lore">${esc(c.lore)}</p>`):''}
    ${it(`<span class="k">Deck${d.fmt?' · '+FMTS[d.fmt]:''}</span><div class="mini"><span class="pl">${d.main.length} + ${d.extra.length}</span>${ids.map(id=>`<div class="mc">${cimg(getCard(id),false,true)}</div>`).join('')}${all.length>8?`<span class="pl">+${all.length-8}</span>`:''}${na?`<span class="tg ban">${na} ${na==1?'alerta':'alertas'}</span>`:''}</div>`)}`}</div>
  <div class="bnav">${can?`<button class="pri" data-a="opendeck" data-v="${c.id}">Abrir deck</button>`:`<button class="pri" data-a="unlock" data-v="${c.id}|deck">Criar / Ver deck</button>`}${can&&!DM&&hasPw(c)?(my?`<button data-a="clrMy">Esquecer</button>`:`<button data-a="setMy" data-v="${c.id}">Meu personagem</button>`):''}${DM||c.local?`<button data-a="edch" data-v="${c.id}">Editar</button>`:''}</div></div></div></article>`};
const thHTML=c=>{const can=isUnlocked(c);return`<article class="fc th sheet-card" data-a="flip" data-v="${c.id}"><div class="front">${charBadge(c)}${galHTML(c,false)}<div class="cap"><b>${esc(c.name)}</b>${can&&nickOf(c)?`<span class="duelist-nick">“${esc(nickOf(c))}”</span>`:''}${can&&c.phrase?`<span class="ph">“${esc(c.phrase)}”</span>`:''}</div>${can&&c.fav?`<div class="hfav">${favImg(c,false)}</div>`:''}</div>${DM||c.local?`<button type="button" class="thdel dng" data-a="delch" data-v="${c.id}" aria-label="Excluir ${esc(c.name)}">×</button>`:''}</article>`};
function vSheet(){const my=getMyChar(),myC=my&&S.chars.find(x=>x.id==my.id);
 return`<div class="top"><h2>Personagem</h2><div class="row">${myC?`<button data-a="flip" data-v="${myC.id}">Meu personagem (${esc(myC.name)})</button>`:''}<button class="pri" data-a="newch">Novo personagem</button></div></div>
 ${S.chars.length?`<div class="fcg sheet-grid" id="fcg">${S.chars.map(thHTML).join('')}</div>`:'<div class="empty">Nenhum personagem criado ou publicado ainda.</div>'}`}
const FICHA_CONTEXTS=[{id:'mente',label:'Mente'},{id:'vigor',label:'Vigor'},{id:'emocao',label:'Emoção'}];
const FICHA_SKILLS=[['acrobacia','Acrobacia'],['adestramento','Adestramento'],['armas','Armas'],['arrombamento','Arrombamento'],['atletismo','Atletismo'],['atuacao','Atuação'],['botanica','Botânica'],['briga','Briga'],['ciencias','Ciências'],['conducao','Condução'],['crime','Crime'],['criptografia','Criptografia'],['empatia','Empatia'],['enganacao','Enganação'],['escalada','Escalada'],['estrategia','Estratégia'],['furtividade','Furtividade'],['historia','História'],['intimidacao','Intimidação'],['intuicao','Intuição'],['investigacao','Investigação'],['lideranca','Liderança'],['linguistica','Linguística'],['mecanica','Mecânica'],['medicina','Medicina'],['natacao','Natação'],['ocultismo','Ocultismo'],['percepcao','Percepção'],['performance','Performance'],['persuasao','Persuasão'],['pilotagem','Pilotagem'],['pontaria','Pontaria'],['rastreamento','Rastreamento'],['reflexos','Reflexos'],['religiao','Religião'],['resistencia','Resistência'],['ritualismo','Ritualismo'],['seducao','Sedução'],['sobrevivencia','Sobrevivência'],['tecnologia','Tecnologia'],['territorialidade','Territorialidade'],['vontade','Vontade']].map(([id,name])=>({id,name}));
const CONTEXT_DICE=[4,6,8,10,12,12,14,16,18,20],SKILL_DICE=[6,12,18,24,30];
let copyQty=1,removeQty=1;
const newGameSheet=()=>({stats:{mente:1,vigor:1,emocao:1},skills:Object.fromEntries(FICHA_SKILLS.map(s=>[s.id,0])),hp:0,hpMax:0,dc:0,dcMax:0,notes:'',abilities:[]});
function gameSheetOf(c){const d=c&&c.gameSheet||{},base=newGameSheet(),skills=Object.fromEntries(FICHA_SKILLS.map(s=>[s.id,Math.max(0,Math.min(5,Number(d.skills&&d.skills[s.id])||0))])),resource=k=>{const current=Math.max(0,Math.floor(Number(d[k])||0)),max=Math.max(0,Math.floor(Number(d[k+'Max']??d[k])||0));return{current:Math.min(current,max),max}};const hp=resource('hp'),dc=resource('dc');return{stats:{...base.stats,...(d.stats||{})},skills,hp:hp.current,hpMax:hp.max,dc:dc.current,dcMax:dc.max,notes:d.notes||'',abilities:Array.isArray(d.abilities)?d.abilities:[]}}
function saveGameSheet(c,d){if(!canEditGameSheet(c))return false;c.gameSheet=d;if(!DM&&!c.local){P.edits=P.edits||{};P.edits[c.id]=JSON.parse(JSON.stringify(d))}save();updateSheetDiffUI(c);return true}
const sheetBaseKey=c=>'ygo-sheetbase:'+c.id;
function sheetBaseline(c){try{const raw=localStorage.getItem(sheetBaseKey(c)),saved=raw&&JSON.parse(raw);if(saved&&typeof saved=='object')return saved}catch{}const d=gameSheetOf(c);try{localStorage.setItem(sheetBaseKey(c),JSON.stringify(d))}catch{}return d}
function setSheetBaseline(c,d){try{localStorage.setItem(sheetBaseKey(c),JSON.stringify(d))}catch{}}
function sheetDiffs(c){const old=sheetBaseline(c),now=gameSheetOf(c),out=[],add=(k,a,b)=>{if(String(a)!==String(b))out.push({k,a:String(a??''),b:String(b??'')})};
 add('HP atual',old.hp,now.hp);add('HP máximo',old.hpMax??old.hp??0,now.hpMax);add('DC atual',old.dc,now.dc);add('DC máximo',old.dcMax??old.dc??0,now.dcMax);FICHA_CONTEXTS.forEach(x=>add(x.label,old.stats?.[x.id]??1,now.stats[x.id]));FICHA_SKILLS.forEach(x=>add('Perícia · '+x.name,old.skills?.[x.id]??0,now.skills[x.id]));add('Anotações',old.notes||'',now.notes||'');add('Habilidades únicas',(old.abilities||[]).join(' · '),(now.abilities||[]).join(' · '));return out}
const sheetDiffHTML=(c,diffs=sheetDiffs(c))=>`<summary>${diffs.length?`Alterações desde o último salvamento · ${diffs.length}`:'Sem alterações desde o último salvamento'}</summary>${diffs.length?`<ul>${diffs.map(x=>`<li><b>${esc(x.k)}:</b> <span>${esc(x.a!==''?x.a:'—')}</span> <i>→</i> <span>${esc(x.b!==''?x.b:'—')}</span></li>`).join('')}</ul>`:'<p class="mu small">Os valores atuais correspondem à última ficha salva.</p>'}`;
function updateSheetDiffUI(c){const el=$('#sheetDiff');if(!el)return;const opened=el.open;el.innerHTML=sheetDiffHTML(c);el.classList.toggle('changed',sheetDiffs(c).length>0);el.open=opened}
function diceForContext(n){return'd'+CONTEXT_DICE[Math.min(10,Math.max(1,+n||1))-1]}
function diceForSkill(n){return'd'+SKILL_DICE[Math.min(5,Math.max(1,+n||1))-1]}
function fichaInfo(){const c=cur()||S.chars[0];if(!c)return;const d=gameSheetOf(c),trained=FICHA_SKILLS.filter(s=>(+d.skills[s.id]||0)>0);modal(`<div class="ficha-roll-modal"><div class="bh"><h2>Simulador de rolagem — ${esc(c.name)}</h2><button class="x" data-a="close" aria-label="Fechar">×</button></div><div class="ficha-roll-controls"><label><span>Contexto</span><select id="frollctx">${FICHA_CONTEXTS.map(x=>`<option value="${x.id}">${x.label} · ${diceForContext(d.stats[x.id])}</option>`).join('')}</select></label><label><span>Perícia</span><select id="frollskill"><option value="">Selecionar perícia</option>${trained.map(s=>`<option value="${s.id}">${s.name} · nível ${d.skills[s.id]} · ${diceForSkill(s)}</option>`).join('')}</select></label><label><span>Bônus</span><input id="frollbonus" type="number" value="0" step="1"></label><button class="pri" data-a="ficharoll">Rolar teste</button></div><div id="frollresult" class="ficha-roll-result" aria-live="polite"><span class="mu">Escolha os dados e clique em “Rolar teste”.</span></div><h3>Dados disponíveis</h3><div class="ficha-dice-list">${FICHA_CONTEXTS.map(x=>`<div><b>${x.label}</b><span>Valor ${+d.stats[x.id]||1} · ${diceForContext(d.stats[x.id])}</span></div>`).join('')}</div>${trained.length?`<div class="ficha-dice-list">${trained.map(s=>`<div><b>${s.name} · nível ${d.skills[s.id]}</b><span>${diceForSkill(s)}</span></div>`).join('')}</div>`:'<p class="mu">Nenhuma perícia treinada (nível 0).</p>'}</div>`)}
function fichaHelp(){modal(`<div class="ficha-help-modal"><div class="bh"><h2>Ajuda da ficha</h2><button class="x" data-a="close" aria-label="Fechar">×</button></div><p>A ficha reúne os valores do personagem e ajuda a resolver testes. Use <b>Salvar ficha</b> para registrar as alterações; <b>Reset ficha</b> restaura os valores iniciais e <b>Clonar personagem</b> cria uma cópia.</p><div class="ficha-help-guide"><section><h3>Status e dados</h3><p>Mente, Vigor e Emoção variam de 1 a 10. O valor define o dado de contexto, de d4 a d20.</p></section><section><h3>Perícias</h3><p>O nível 0 indica que a perícia não foi treinada. Níveis 1 a 5 usam dados de d6, d12, d18, d24 e d30.</p></section><section><h3>Testes</h3><p>No ícone de ajuda ao lado do nome do personagem, escolha um contexto, uma perícia treinada e um bônus opcional. O resultado soma as rolagens.</p></section><section><h3>HP e DC</h3><p>Em cada atributo, informe o valor atual e o máximo. O valor atual não pode ultrapassar o máximo.</p></section></div><h3>As ${FICHA_SKILLS.length} perícias</h3><ol class="ficha-help-skills">${FICHA_SKILLS.map(s=>`<li>${esc(s.name)}</li>`).join('')}</ol></div>`)}
function fichaRoll(){const c=cur()||S.chars[0],d=gameSheetOf(c),ctx=FICHA_CONTEXTS.find(x=>x.id==$('#frollctx')?.value)||FICHA_CONTEXTS[0],sid=$('#frollskill')?.value||'',skill=FICHA_SKILLS.find(x=>x.id==sid),ctxSides=CONTEXT_DICE[Math.min(10,Math.max(1,+d.stats[ctx.id]||1))-1],level=skill?(+d.skills[skill.id]||0):0,skillSides=level?SKILL_DICE[Math.min(5,Math.max(1,level))-1]:0,ctxRoll=1+Math.floor(Math.random()*ctxSides),skillRoll=skillSides?1+Math.floor(Math.random()*skillSides):0,bonus=Number($('#frollbonus')?.value)||0,total=ctxRoll+skillRoll+bonus,result=$('#frollresult');if(!result)return;result.innerHTML=`<div class="ficha-roll-die"><small>${ctx.label} · d${ctxSides}</small><b>${ctxRoll}</b></div>${skillSides?`<span class="ficha-roll-plus">+</span><div class="ficha-roll-die skill"><small>${skill.name} · d${skillSides}</small><b>${skillRoll}</b></div>`:`<span class="mu">Sem perícia</span>`}<span class="ficha-roll-bonus">${bonus>=0?'+':''}${bonus}</span><span class="ficha-roll-eq">=</span><strong class="ficha-roll-total">${total}</strong>`}
function vFicha(){
 if(!S.chars.length)return`<div class="empty"><h2>Ficha de personagem</h2><p>Crie um personagem para começar a ficha.</p><button class="pri" data-a="newch">Criar personagem</button><button class="ficha-help" data-a="fichahelp" aria-label="Ajuda da ficha" title="Ajuda da ficha">? Help</button></div>`;
 const c=cur()||S.chars[0],open=isUnlocked(c),editable=canEditGameSheet(c),d=gameSheetOf(c),img=c.imgs&&c.imgs.length?imgUrl(c.imgs[Math.min(c.i||0,c.imgs.length-1)]):'',trained=FICHA_SKILLS.filter(s=>(+d.skills[s.id]||0)>0),available=FICHA_SKILLS.filter(s=>(+d.skills[s.id]||0)<=0),diffs=editable?sheetDiffs(c):[];
 return`<div class="top ficha-head"><div><div class="ficha-title-row"><h2>Ficha de personagem</h2><button class="ficha-help" data-a="fichahelp" aria-label="Ajuda da ficha" title="Ajuda da ficha"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.4 9a2.7 2.7 0 1 1 4.5 2c-1.3 1.1-1.9 1.5-1.9 3.2M12 17.4v.2"/></svg><span>Help</span></button></div>${!DM?`<p class="mu">${c.local?'Ficha editável neste navegador':'Ficha definida pelo mestre'}</p>`:''}</div><div class="row ficha-actions"><label class="ficha-select"><span>Personagem</span><select id="fichachar">${S.chars.map(x=>`<option value="${esc(x.id)}" ${x.id==c.id?'selected':''}>${esc(x.name)}${!isUnlocked(x)?' 🔒':''}</option>`).join('')}</select></label>${editable?`<button class="pri" data-a="saveficha">Salvar ficha</button><button data-a="freset">Reset ficha</button><button data-a="clonechar">Clonar personagem</button>`:''}</div></div>
 ${editable?`<details id="sheetDiff" class="sheet-diff ${diffs.length?'changed':'clean'}">${sheetDiffHTML(c,diffs)}</details>`:''}
 ${!open?`<div class="lkbox"><b>Ficha protegida por senha</b><p>Digite a senha de ${esc(c.name)} para ver os atributos e as perícias.</p><button class="pri" data-a="unlock" data-v="${esc(c.id)}|ficha">Digitar senha</button></div>`:`<div class="ficha-layout"><aside class="ficha-person"><div class="ficha-portrait gal" data-c="${esc(c.id)}">${img?`<img class="port" src="${esc(img)}" alt="Retrato de ${esc(c.name)}">`:`<span class="port">${esc((c.name||'?')[0])}</span>`}${(c.imgs||[]).length>1?`<button class="gp" data-a="gal" data-v="${c.id}|-1" aria-label="Imagem anterior">‹</button><button class="gn" data-a="gal" data-v="${c.id}|1" aria-label="Próxima imagem">›</button><div class="dots">${c.imgs.map((_,i)=>`<i class="${i==(c.i||0)?'on':''}"></i>`).join('')}</div>`:''}</div><div class="ficha-name"><h2>${esc(c.name)}</h2><button class="ficha-info" data-a="fichainfo" aria-label="Abrir simulador de rolagem" title="Simulador de rolagem"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.4 9a2.7 2.7 0 1 1 4.5 2c-1.3 1.1-1.9 1.5-1.9 3.2M12 17.4v.2"/></svg></button></div>${c.nick?`<p class="mu duelist-nick">${esc(c.nick)}</p>`:''}<div class="ficha-values"><h3>Valores e dados</h3>${[['hp','HP','Pontos de vida'],['dc','DC','Determinação']].map(([id,label,aria])=>`<div class="ficha-resource"><span>${label}</span>${editable?`<div class="ficha-resource-fields"><label><span>Atual</span><input type="number" min="0" step="1" inputmode="numeric" data-fresource="${id}" value="${d[id]}" max="${d[id+'Max']}" aria-label="${aria} atual"></label><label><span>Máximo</span><input type="number" min="0" step="1" inputmode="numeric" data-fresource="${id}Max" value="${d[id+'Max']}" aria-label="${aria} máximo"></label></div>`:`<b>${d[id]} / ${d[id+'Max']}</b>`}</div>`).join('')}${FICHA_CONTEXTS.map(g=>`<div><span>${g.label}</span><b>${+d.stats[g.id]||1} <small>(${diceForContext(d.stats[g.id])})</small></b></div>`).join('')}</div></aside>
 <section class="ficha-main"><section class="ficha-stats"><h3>Status</h3><div class="stat-triangle"><svg viewBox="0 0 600 340" preserveAspectRatio="none" aria-hidden="true"><path d="M300 34 L92 286 L508 286 Z"/></svg>${FICHA_CONTEXTS.map(g=>`<label class="stat-node stat-${g.id}"><span>${g.label}</span>${editable?`<input type="number" min="1" max="10" value="${+d.stats[g.id]||1}" data-fstat="${g.id}" aria-label="Status ${g.label}">`:`<b>${+d.stats[g.id]||1}</b>`}<small>Contexto ${diceForContext(d.stats[g.id])}</small></label>`).join('')}</div><p class="mu small">Cada status pode variar de 1 a 10.</p></section>
 <section class="ficha-skills"><div class="ficha-skill-title"><h3>Perícias treinadas <small>${trained.length}</small></h3>${editable&&available.length?`<div class="ficha-skill-add"><select id="fichaskilladd" aria-label="Escolher perícia"><option value="">Adicionar perícia…</option>${available.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select><button data-a="faddskill">Adicionar</button></div>`:''}</div>${trained.length?`<div class="ficha-skill-list">${trained.map(s=>{const lvl=+d.skills[s.id]||0;return`<div class="skill-chip"><b>${s.name}</b>${editable?`<select data-fskill="${s.id}" aria-label="Nível de ${s.name}">${[0,1,2,3,4,5].map(n=>`<option value="${n}" ${n==lvl?'selected':''}>Nível ${n}</option>`).join('')}</select>`:`<span>Nível ${lvl}</span>`}<small>${diceForSkill(lvl)}</small></div>`}).join('')}</div>`:'<p class="mu">Nenhuma perícia treinada. Todas começam no nível 0.</p>'}</section>
 <section class="ficha-notes"><h3>Anotações</h3><textarea id="fichanotes" rows="4" ${editable?'':'readonly'} placeholder="Anotações gerais do personagem...">${esc(d.notes)}</textarea><div class="ficha-abilities"><div class="ficha-ability-head"><h4>Habilidades únicas</h4>${editable?`<button data-a="faddability">Adicionar habilidade</button>`:''}</div>${d.abilities.length?d.abilities.map((a,i)=>editable?`<div class="ability-row"><input data-fability="${i}" value="${esc(a)}" placeholder="Nome ou descrição da habilidade"><button class="dng" data-a="fdelability" data-v="${i}" aria-label="Remover habilidade">×</button></div>`:`<p class="ability-view">${esc(a)||'—'}</p>`).join(''):'<p class="mu">Nenhuma habilidade adicionada.</p>'}</div></section></section></div>`}`}
function fitChars(){const g=$('#fcg');if(!g)return;const n=g.children.length,W=g.clientWidth||360,H=Math.max(260,innerHeight-(g.getBoundingClientRect().top||150)-14),gap=12;
 for(let w=240;w>=92;w-=4){const cols=Math.max(1,Math.floor((W+gap)/(w+gap)));if(Math.ceil(n/cols)*(w*1.467+gap)-gap<=H){g.style.setProperty('--cw',w+'px');return}}
 g.style.setProperty('--cw','92px')}
function openProfile(id){const c=S.chars.find(x=>x.id==id),p=$('#pov');if(!c||!p)return;p.innerHTML=`<div class="pbk" data-a="pclose"></div>${fcHTML(c)}`;p.classList.add('on');hydrate();
 requestAnimationFrame(()=>requestAnimationFrame(()=>{const f=p.querySelector('.fc');f&&f.classList.add('open')}))}
function closeProfile(){const p=$('#pov');if(p){p.classList.remove('on');p.innerHTML=''}}
let cloneSeed=null;
function editChar(id){if(!DM&&id&&!P.chars.some(c=>c.id==id))return toast('Você só pode editar os personagens que criou neste navegador.');
 ed=id?JSON.parse(JSON.stringify(S.chars.find(c=>c.id==id))):cloneSeed?JSON.parse(JSON.stringify(cloneSeed)):{id:null,name:'',age:'',nick:'',arch:'',phrase:'',fav:'',favId:'',lore:'',imgs:[],i:0,sheet:[],gameSheet:newGameSheet(),pwHash:''};cloneSeed=null;
 ed.imgs=ed.imgs||[];if(!ed.nick&&ed.title)ed.nick=ed.title;
 modal(`<div class="bh"><h2>${id?'Editar':'Novo'} personagem</h2><div class="cm-window-actions"><button type="button" class="x min-btn" data-a="minmodal" aria-label="Minimizar formulário">−</button><button type="button" class="x" data-a="close" aria-label="Fechar criação de personagem">×</button></div></div><div class="fm" style="margin-top:12px">
  <div class="g2"><label><span>Nome</span><input id="cn" maxlength="60" value="${esc(ed.name)}"></label><label><span>Idade</span><input id="cg" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" value="${esc(ed.age)}"></label></div>
  <div class="g2"><label><span>Alcunha de Duelista</span><input id="ct" maxlength="60" value="${esc(ed.nick)}"></label><label><span>Arquétipo favorito</span><input id="ca" list="archl" maxlength="40" value="${esc(ed.arch)}"></label></div>
  <label><span>Frase marcante</span><input id="cp" maxlength="160" value="${esc(ed.phrase)}"></label>
  <label><span>Carta favorita (digite para buscar na biblioteca)</span><input id="cfav" autocomplete="off" maxlength="80" value="${esc(ed.fav)}"></label><div id="favs" class="sugg"></div><div id="favp"></div>
  <label><span>Informações adicionais</span><textarea id="cl" rows="5">${esc(ed.lore)}</textarea></label>
  ${DM?`<div class="fsub"><label><span>Senha do personagem ${ed.pwHash?'(já definida — deixe vazio para manter)':'(obrigatória para proteger o personagem)'}</span><div class="password-field"><input id="cpw" type="password" autocomplete="new-password" placeholder="Nova senha"><button type="button" class="password-toggle" data-a="togglepw" data-v="cpw" aria-label="Mostrar senha" aria-pressed="false">${passwordIcon(false)}</button></div></label><p class="hint">Visitantes precisam dela para abrir detalhes e editar o deck. Deixe vazio para manter a senha atual.</p></div>`:`<p class="hint">Este personagem e seu deck ficam salvos apenas neste navegador.</p>`}
  <label><span>Foto do personagem (a primeira é o retrato)</span><input type="file" id="cfile" accept="image/*" multiple></label><div id="thumbs"></div>
  <div class="row"><button class="pri" data-a="savech">Salvar</button><button data-a="close">Cancelar</button>${id?`<button class="dng" data-a="delch" data-v="${id}">Excluir</button>`:''}</div></div>`);thumbs();favPrev()}
function cloneFichaChar(c){if(!canEditGameSheet(c))return toast('Você não pode clonar este personagem.');const seed=JSON.parse(JSON.stringify(c));seed.id=null;seed.name=(c.name+' (cópia)').slice(0,60);seed.gameSheet=gameSheetOf(c);seed.cloneDeck=JSON.parse(JSON.stringify(S.decks[c.id]||{main:[],extra:[]}));delete seed.pwHash;delete seed.pub;if(DM)delete seed.local;else seed.local=true;cloneSeed=seed;editChar();toast('Revise os dados e salve o novo personagem.')}
function favPrev(){const k=favOf(ed),p=$('#favp');if(p)p.innerHTML=ed.fav?`<div class="favsel">${k?`<div class="fi">${plain(cimg(k,false,true))}</div>`:''}<b>${esc(ed.fav)}</b><button type="button" data-a="favclr" aria-label="Remover">×</button></div>`:'';hydrate()}
let fsT,SUG=[];
function favSuggest(q){clearTimeout(fsT);fsT=setTimeout(async()=>{q=q.trim().toLowerCase();if(!$('#favs'))return;if(q.length<2){$('#favs').innerHTML='';return}
 const mine=S.cards.filter(c=>c.name.toLowerCase().includes(q)).slice(0,5);let off=[];
 try{if(DBM)off=DBM.filter(c=>c.name.toLowerCase().includes(q)).slice(0,6).map(inf);else{const j=await(await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?num=6&offset=0&sort=name&fname='+encodeURIComponent(q))).json();off=(j.data||[]).map(norm)}}catch(e){}
 const b=$('#favs');if(!b)return;SUG=[...mine,...off];b.innerHTML=SUG.map((c,i)=>`<button type="button" class="sg1" data-a="favpick" data-v="${i}"><span class="fi">${plain(cimg(c,false,true))}</span><span>${esc(c.name)}${c.custom?' <small>(custom)</small>':''}</span></button>`).join('');hydrate()},220)}
const LK=new Set();
async function lookupFav(id){const c=S.chars.find(x=>x.id==id);if(!c||!c.fav||c.favId||favOf(c))return;
 try{const api='https://db.ygoprodeck.com/api/v7/cardinfo.php?';let d=(await(await fetch(api+'name='+encodeURIComponent(c.fav))).json()).data;
  if(!d)d=(await(await fetch(api+'num=1&offset=0&fname='+encodeURIComponent(c.fav))).json()).data;
  if(d&&d[0]){const k=norm(d[0]);S.cache[k.id]=k;c.favId=k.id;c.fav=k.name;setFav(k.id);save();if(view=='sheet'||view=='decks')render()}}catch(e){}}
const thumbs=()=>{const t=$('#thumbs');if(t)t.innerHTML=ed.imgs.map((u,i)=>`<span class="th"><img src="${imgUrl(u)}" alt=""><button data-a="rmimg" data-v="${i}" aria-label="Remover imagem">×</button></span>`).join('')};

/* ---------- biblioteca ---------- */
const dflt=()=>({attr:'',race:'',arch:'',rarity:'',lmin:'',lmax:'',amin:'',amax:'',dmin:'',dmax:'',sort:'name',dir:'asc',pend:false});
let lib={e:'',mode:'api',all:[],src:'off',list:[],more:false,msg:'',q:'',t:'',busy:false,loaded:false,fo:false,selMode:false,onlyFav:false,f:dflt()};
const TYPES=[['','Todos'],['normal','Monstro Normal'],['efeito','Monstro de Efeito'],['ritual','Ritual'],['fusao','Fusão'],['sincro','Sincro'],['xyz','Xyz'],['link','Link'],['magia','Magia'],['armadilha','Armadilha']];
const MONSTER_FILTER_TYPES=[['','Todos os tipos'],['normal','Normal'],['efeito','Efeito'],['ritual','Ritual'],['fusao','Fusão'],['sincro','Sincro'],['xyz','Xyz'],['link','Link']];
const SPELL_TYPES=['Normal','Quick-Play','Continuous','Equip','Field','Ritual'],TRAP_TYPES=['Normal','Continuous','Counter'];
const SPELL_FILTER_OPTIONS=[['Normal','Normal'],['Quick-Play','Rápida'],['Continuous','Contínua'],['Equip','Equipamento'],['Field','Campo'],['Ritual','Ritual']],TRAP_FILTER_OPTIONS=[['Normal','Normal'],['Continuous','Contínua'],['Counter','Contra-ataque']];
const isMonsterFilter=()=>!!lib.t&&!['magia','armadilha'].includes(lib.t);
const topFilterType=()=>lib.t=='magia'?'spell':lib.t=='armadilha'?'trap':lib.t?'monster':'';
const dependentTypeFilter=()=>lib.t=='magia'?`<label class="fl"><span>Tipo de magia</span><select id="fr">${fopt([['','Todos os tipos'],...SPELL_FILTER_OPTIONS],lib.f.race)}</select></label>`:lib.t=='armadilha'?`<label class="fl"><span>Tipo de armadilha</span><select id="fr">${fopt([['','Todos os tipos'],...TRAP_FILTER_OPTIONS],lib.f.race)}</select></label>`:isMonsterFilter()?`<label class="fl"><span>Raça do monstro</span><select id="fr">${fopt([['','Todas'],...RACES.map(x=>[x,x])],lib.f.race)}</select></label>`:'';
const advF=()=>{const f=lib.f;return!!(lib.e||lib.t||lib.onlyFav||f.attr||f.race||f.arch||f.pend||(lib.src=='cus'&&f.rarity)||f.lmin||f.lmax||f.amin||f.amax||f.dmin||f.dmax||f.sort!='name'||f.dir!='asc')};
const FI={q:'q',e:'qe'},FF={attr:'fa',race:'fr',arch:'fh',rarity:'frarity',lmin:'flmin',lmax:'flmax',amin:'fatmin',amax:'fatmax',dmin:'fdmin',dmax:'fdmax',sort:'fs',dir:'fd',pend:'fpend'};
function readFilters(){if(!$('#q'))return;
 for(const[k,id]of Object.entries(FI)){const el=$('#'+id);if(el)lib[k]=el.value.trim()}
 for(const[k,id]of Object.entries(FF)){const el=$('#'+id);if(!el)continue;let v=k=='pend'?el.checked:el.value.trim();if(/^[lad](min|max)$/.test(k)){v=v.replace(/\D/g,'').slice(0,k[0]=='l'?2:5);if(el.value!==v)el.value=v}lib.f[k]=v}}
function matchF(c){const f=lib.f,mon=!ST.includes(c.frame);
 if(/\bskill(?:\s+card)?\b/i.test(c.type||'')||c.frame=='skill')return false;
 if(lib.onlyFav&&!isFav(c.id))return false;
 if(lib.q&&!lib.q.toLowerCase().split(/\s+/).filter(Boolean).every(w=>(c.name||'').toLowerCase().includes(w)))return false;
 if(lib.e){const d=((c.desc||'')+' '+(c.ptext||'')).toLowerCase();if(!lib.e.toLowerCase().split(/\s+/).filter(Boolean).every(w=>d.includes(w)))return false}
 if(lib.t=='monster'&&ST.includes(c.frame))return false;if(lib.t&&lib.t!='monster'&&c.frame!==lib.t)return false;
 if(f.pend&&!c.pend)return false;
 if(f.attr&&(!mon||(c.attr||'').toUpperCase()!==f.attr))return false;
 if(f.race&&(c.race||'')!==f.race)return false;
 if(f.arch&&!(c.arch||'').toLowerCase().includes(f.arch.toLowerCase()))return false;
 if(lib.src=='cus'&&f.rarity&&(c.rarity||'')!==f.rarity)return false;
 const rg=(v,a,b)=>{if(a===''&&b==='')return true;if(!mon)return false;const n=parseInt(v,10);if(isNaN(n)||n<0)return false;return(a===''||n>=+a)&&(b===''||n<=+b)};
 return rg(c.level,f.lmin,f.lmax)&&rg(c.atk,f.amin,f.amax)&&rg(c.def,f.dmin,f.dmax)}
const cmpF=()=>{const k=lib.f.sort,d=lib.f.dir=='desc'?-1:1,val=c=>{const n=parseInt(k=='level'?c.level:k=='atk'?c.atk:c.def,10);return isNaN(n)?-1:n};
 return k=='name'?(a,b)=>d*a.name.localeCompare(b.name):(a,b)=>d*(val(a)-val(b))||a.name.localeCompare(b.name)};
const selOn=()=>DM&&lib.selMode&&lib.src=='cus'&&view=='lib';
const selBar=()=>DM&&lib.src=='cus'&&view=='lib'?`<div class="bar"><button data-a="selmode">${lib.selMode?'Cancelar seleção':'Selecionar para excluir'}</button>${lib.selMode?`<button data-a="selall">Marcar todas</button><button class="dng" data-a="delsel">Excluir (<b id="seln">${SELC.size}</b>)</button>`:''}</div>`:'';
const limBtns=c=>{const r=REVI(c.id),cu=r?r.lim:3;return`<div class="lim">${[0,1,2,3].map(n=>`<button class="${n==cu?'on':''}" data-a="setlim" data-v="${c.id}|${n}" aria-label="Limite ${n}">${n}</button>`).join('')}</div>`};
const tile=(c,f)=>{f=f||VF();const x=banStF(c,f),n=banLimF(c,f),problem=view=='decks'&&DF()?deckFormatProblem(c,DF()):'',favPage=view=='lib'||view=='decks';
 return`<div class="tile${selOn()&&SELC.has(c.id)?' on':''}">${c.custom&&c.rarity?`<span class="rare-tag rarity-${String(c.rarity).toLowerCase()}" title="Raridade ${esc(rarityLabel(c.rarity))}">${esc(c.rarity)}</span>`:''}${view=='inv'?`<div class="bxart">${cimg(c)}${revTag(c)}</div>`:cimg(c)}${favPage?`<button type="button" class="favorite-star ${c.custom&&c.rarity?'has-rarity ':''}${isFav(c.id)?'on':''}" data-a="togglefav" data-v="${esc(c.id)}" aria-label="${isFav(c.id)?'Remover dos':'Adicionar aos'} favoritos" aria-pressed="${isFav(c.id)}" title="${isFav(c.id)?'Remover dos favoritos':'Favoritar carta'}">${favStar(isFav(c.id))}</button>`:''}${x&&view!='inv'?`<span class="bl bl${n}" title="${BANPT[x]}" aria-label="${BANPT[x]}">${n===0?'⛔':n}</span>`:''}${view=='decks'&&problem?`<span class="card-format-block" title="${esc(problem)}">Indisponível</span>`:''}<div class="nm">${esc(c.name)}</div>${view=='decks'?(owned(c.id)?`<span class="has">Possui ×${owned(c.id)}</span>`:'<span class="noown">Não possui</span>'):''}${view=='inv'&&invAdd?`<div class="inv-add-controls">${rarBtns(c.id,invAddChoice(c.id,c),'invaddrar')}<div class="invctl"><button type="button" data-a="invqty" data-v="${esc(c.id)}|-1" aria-label="Diminuir quantidade de ${esc(c.name)}">−</button><input type="number" min="0" max="999" step="1" inputmode="numeric" data-inv-qty="${esc(c.id)}" value="${owned(c.id)}" aria-label="Quantidade de ${esc(c.name)} no inventário"><button type="button" data-a="invqty" data-v="${esc(c.id)}|1" aria-label="Aumentar quantidade de ${esc(c.name)}">+</button></div></div>`:''}${revEdit()?limBtns(c):''}${selOn()?`<span class="ck ${SELC.has(c.id)?'on':''}">✓</span>`:''}</div>`};
const hasQuery=()=>!!(lib.q.length>=2||advF());
function histHTML(srcFilter){
 const h=getHistCards().filter(c=>srcFilter=='cus'?c.custom:srcFilter=='off'?!c.custom:true).slice(0,15);
 if(!h.length)return'';
 return`<div class="hhead"><h4>Últimas cartas pesquisadas (${h.length}/15)</h4><button data-a="clrhist">Limpar histórico</button></div><div class="lg">${h.map(c=>tile(c)).join('')}</div>`}
function resHTML(){
 if(lib.src=='inv'){const l=invList().filter(x=>matchF(x.card)).sort((a,b)=>cmpF()(a.card,b.card));return l.length?`<div class="lg">${l.map(x=>`<div class="invt">${tile(x.card)}<span class="qty">×${x.n} · ${x.r}</span>${invRarityText(x)}</div>`).join('')}</div>`:`<div class="empty">${invList().length?'Nenhuma carta com esses filtros.':'Seu inventário está vazio. Abra um pacote em Box.'}</div>`}
 if(lib.src=='off'){
  if(!hasQuery())return histHTML('off');
  return(lib.msg?`<p class="mu">${esc(lib.msg)}</p>`:'')+`<div class="lg">${lib.list.map(c=>tile(c)).join('')}</div>`+(lib.more?`<div class="row" style="justify-content:center;margin-top:12px"><button data-a="more">${lib.busy?'Carregando…':'Carregar mais'}</button></div>`:'')}
 if(!lib.q&&!advF()&&!lib.showAllCus){
  const h=histHTML('cus');
  return h+(S.cards.length?`<div class="row" style="margin-top:12px"><button data-a="allcus">Mostrar todas as cartas custom (${S.cards.length})</button></div>`:'')}
 const l=S.cards.filter(matchF).sort(cmpF());
 return(lib.showAllCus&&!lib.q&&!advF()?`<div class="hhead"><h4>Todas as cartas custom (${l.length})</h4><button data-a="allcus">Voltar ao histórico</button></div>`:'')+(l.length?`<div class="lg">${l.map(c=>tile(c)).join('')}</div>`:`<div class="empty">${S.cards.length?'Nenhuma carta com esses filtros.':(DM?'Você ainda não criou cartas. Use "Criar carta" no menu.':'Nenhuma carta custom publicada ainda.')}</div>`)}
let io=null;
function watch(){if(io){io.disconnect();io=null}}
const drawRes=()=>{const r=$('#res');if(r){r.innerHTML=resHTML();hydrate()}};
const fopt=(l,cur)=>l.map(([v,t])=>`<option value="${esc(v)}" ${v==cur?'selected':''}>${t}</option>`).join('');
const numF=(id,v,l)=>`<label class="fl"><span>${l}</span><input id="${id}" inputmode="numeric" autocomplete="off" value="${esc(v)}"></label>`;
const syncFavFilterUI=()=>$$('.fav-filter').forEach(b=>{b.classList.toggle('on',lib.onlyFav);b.setAttribute('aria-pressed',String(lib.onlyFav));b.setAttribute('aria-label',lib.onlyFav?'Desativar filtro de favoritas':'Filtrar apenas favoritas');b.innerHTML=`${favStar(lib.onlyFav)} ${lib.onlyFav?'Favoritas: ativado':'Filtrar favoritas'}`});
const libBar=()=>{const f=lib.f,adv=advF(),monster=isMonsterFilter();return`<div class="bar"><div class="seg"><button class="${lib.src=='off'?'on':''}" data-a="src" data-v="off">Cartas oficiais</button><button class="${lib.src=='cus'?'on':''}" data-a="src" data-v="cus">Cartas Revenant (${S.cards.length})</button>${view=='ban'||view=='inv'?'':`<button class="${lib.src=='inv'?'on':''}" data-a="src" data-v="inv">Inventário (${invList().length})</button>`}</div><button type="button" class="fav-filter ${lib.onlyFav?'on':''}" data-a="favfilter" aria-pressed="${lib.onlyFav}" aria-label="${lib.onlyFav?'Desativar filtro de favoritas':'Filtrar apenas favoritas'}">${favStar(lib.onlyFav)} ${lib.onlyFav?'Favoritas: ativado':'Filtrar favoritas'}</button></div>
 ${selBar()}<div class="bar"><label class="fl lb"><span>Nome da carta</span><input id="q" type="search" autocomplete="off" value="${esc(lib.q)}"></label><label class="fl lb"><span>Efeito</span><input id="qe" type="search" autocomplete="off" value="${esc(lib.e)}"></label><button class="pri" data-a="dosearch">Buscar</button></div>
 <details class="flt" ${adv||lib.fo?'open':''}><summary>Filtros${adv?' (ativos)':''}</summary><div class="fg">
  <label class="fl"><span>Categoria da carta</span><select id="t">${fopt([['','Todas'],['monster','Monstro'],['spell','Magia'],['trap','Armadilha']],topFilterType())}</select></label>
  ${topFilterType()=='monster'?`<label class="fl"><span>Tipo de monstro</span><select id="tSub">${fopt(MONSTER_FILTER_TYPES,lib.t=='monster'?'':lib.t)}</select></label>`:''}
  ${monster?`<label class="fl"><span>Atributo</span><select id="fa">${fopt([['','Todos'],...ATTRS.map(a=>[a,a])],f.attr)}</select></label>`:''}
  ${dependentTypeFilter()}
  <label class="chk full"><input id="fpend" type="checkbox" ${f.pend?'checked':''}> Apenas monstros Pêndulo</label>
  <label class="fl full"><span>Arquétipo</span><input id="fh" list="archl" autocomplete="off" value="${esc(f.arch)}"></label>
  ${lib.src=='cus'?`<label class="fl"><span>Raridade</span><select id="frarity">${opts([['','Todas'],...RARITIES],f.rarity)}</select></label>`:''}
  ${monster?`<div class="rg">${numF('flmin',f.lmin,'Nível / Rank / Link a partir de')}${numF('flmax',f.lmax,'até')}</div><div class="rg">${numF('fatmin',f.amin,'ATK a partir de')}${numF('fatmax',f.amax,'até')}</div><div class="rg">${numF('fdmin',f.dmin,'DEF a partir de')}${numF('fdmax',f.dmax,'até')}</div>`:''}
  <div class="rg"><label class="fl"><span>Ordenar por</span><select id="fs">${fopt([['name','Nome'],['atk','ATK'],['def','DEF'],['level','Nível']],f.sort)}</select></label><label class="fl"><span>Ordem</span><select id="fd">${fopt([['asc','Crescente'],['desc','Decrescente']],f.dir)}</select></label></div>
  <button type="button" class="full" data-a="clrf">Limpar filtros</button></div></details>`};
const pimg=c=>c.custom?`<img ${csrc(c,BS)?`src="${csrc(c,BS)}" `:''}data-cc="${c.id}" data-sc="${BS}" alt="">`:`<img src="${c.big||c.img}" alt="">`;
const hpHTML=c=>{const mon=!ST.includes(c.frame);return`${pimg(c)}<h3>${esc(c.name)}</h3><p class="mu">[${esc(tl(c))}]${c.custom&&c.rarity?'<br>Raridade: '+esc(rarityLabel(c.rarity)):''}${mon&&c.attr?'<br>Atributo: '+esc(c.attr):''}${mon?`<br>${c.frame=='link'?'Link':c.frame=='xyz'?'Rank':'Nível'} ${esc(c.level)}<br>ATK ${esc(v_(c.atk))}${c.frame=='link'?'':' / DEF '+esc(v_(c.def))}`:''}</p>${banNote(c)}<p class="dsc">${esc(c.desc)}</p>`};
const vLib=()=>`<div class="libw"><div>${libBar()}<div id="res">${resHTML()}</div></div><aside id="hp" class="hp"></aside></div>`;
const drawerHTML=c=>`<aside class="drawer${dmin?' minimized':''}"><div class="top"><h3>${dmin?'Biblioteca minimizada':`Adicionar ao deck de ${esc(c.name)} · ${FMTS[FMT()]}`}</h3><div class="row"><button class="min-btn" data-a="minDrawer" aria-label="${dmin?'Expandir':'Minimizar'} biblioteca" title="${dmin?'Expandir':'Minimizar'}">${dmin?'Expandir':'−'}</button><button data-a="drawer">Fechar</button></div></div>
 <div class="dbody"><div>${libBar()}<div id="res">${resHTML()}</div></div><aside id="hp" class="hp"></aside></div></aside>`;
const libraryDockHTML=()=>`<aside class="drawer minimized library-dock"><div class="top"><h3>Biblioteca minimizada</h3><div class="row"><button data-a="minDrawer">Abrir biblioteca</button><button data-a="drawer">Fechar</button></div></div></aside>`;

/* base local de cartas: permite pesquisar pelo texto do efeito (a API não tem esse filtro) */
const inf=c=>({...c,img:'https://images.ygoprodeck.com/images/cards_small/'+c.id+'.jpg',big:'https://images.ygoprodeck.com/images/cards/'+c.id+'.jpg'});
let DBM=null,DBP=null;
const fetchTimed=(url,ms=8000,options={})=>{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),ms);return fetch(url,{...options,signal:ctl.signal}).finally(()=>clearTimeout(timer))};
function loadDB(){if(DBM)return Promise.resolve(DBM);if(DBP)return DBP;
 DBP=(async()=>{
  let cards=null,ver='';
  // The bundled snapshot is authoritative: it avoids stale browser caches and API rate limits.
  try{const r=await fetchTimed('cartas.json',12000,{cache:'no-store'});if(r.ok){const j=await r.json();if(Array.isArray(j.cards)&&j.cards.length){cards=j.cards;ver=j.ver||''}}}catch(e){}
  if(cards){DBM=cards;kv.set('DB',{t:Date.now(),ver,cards}).catch(()=>{});return DBM}
  let rec=null;try{rec=await kv.get('DB')}catch(e){}
  if(rec&&Array.isArray(rec.cards)&&rec.cards.length)return DBM=rec.cards;
  const r=await fetchTimed('https://db.ygoprodeck.com/api/v7/cardinfo.php',15000);if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();
  cards=(j.data||[]).map(o=>{const c=norm(o);delete c.img;delete c.big;return c});
  try{ver=(await(await fetchTimed('https://db.ygoprodeck.com/api/v7/checkDBVer.php',8000)).json())[0].database_version}catch(e){}
  DBM=cards;kv.set('DB',{t:Date.now(),ver,cards}).catch(()=>{});return DBM})();
 DBP.catch(()=>{DBP=null});return DBP}
let sTm,sId=0,sAb=null;
async function search(more){
 readFilters();
 if(lib.src!='off'){drawRes();return}
 if(!hasQuery()){if(sAb)sAb.abort();lib.list=[];lib.more=false;lib.busy=false;lib.msg='';return drawRes()}
 if(more&&(lib.busy||!lib.more))return;
 lib.loaded=true;const my=++sId;
 lib.mode='db';lib.busy=true;lib.msg=DBM?'Buscando?':'Carregando a biblioteca local?';drawRes();
 let db;try{db=await loadDB()}catch(err){if(my==sId){lib.busy=false;lib.msg='N?o foi poss?vel carregar a base de cartas ('+err.message+').';drawRes()}return}
 if(my!=sId)return;
 if(more)lib.list=lib.all.slice(0,lib.list.length+24).map(inf);
 else{lib.all=db.filter(matchF).sort(cmpF());lib.list=lib.all.slice(0,24).map(inf)}
 lib.more=lib.all.length>lib.list.length;lib.busy=false;lib.msg=lib.all.length?lib.all.length+' cartas encontradas':'Nenhuma carta encontrada.';return drawRes()}
const searchSoon=()=>{clearTimeout(sTm);sTm=setTimeout(()=>search(false),300)};

/* banlists: TCG, OCG (YGOPRODeck) e Revenant (lista do mestre) — caixas colapsáveis sob demanda */
const BL_OPEN={0:false,1:false,2:false};
const BG_META=[[0,'Proibidas (0 cópias)'],[1,'Limitadas (1 cópia)'],[2,'Semi-Limitadas (2 cópias)']];
function banList(f){if(f==='REV')return Object.entries((S.rev&&S.rev.items)||{}).map(([id,it])=>({c:getCard(id)||it.c,lim:it.lim})).filter(x=>x.c);
 return(BL[f]||[]).map(c=>({c,lim:LIMST.indexOf(c.ban[f])})).filter(x=>x.lim>=0)}
function banGroupBody(f,n){const q=blq.toLowerCase(),x=banList(f).filter(y=>y.lim==n&&(!q||y.c.name.toLowerCase().includes(q))).sort((a,b)=>a.c.name.localeCompare(b.c.name));
 if(!x.length)return'<p class="mu">Nenhuma.</p>';
 if(view=='ban'&&blv=='sum')return`<div class="sc">${x.map(y=>`<div class="st">${cimg(y.c)}</div>`).join('')}</div>`;
 return`<div class="lg sm">${x.map(y=>tile(y.c,f)).join('')}</div>`}
function banHTML(f){f=f||bltab();if(f!=='REV'&&!BL[f])return'<p class="mu">Carregando banlist…</p>';
 const q=blq.toLowerCase(),l=banList(f).filter(x=>!q||x.c.name.toLowerCase().includes(q));
 return`<div id="sum">${BG_META.map(([n,t])=>{const cnt=l.filter(y=>y.lim==n).length,op=q?cnt>0:!!BL_OPEN[n]; // pesquisando, abre os grupos com resultado
  return`<details class="bgroup bg${n}" data-g="${n}" ${op?'open':''}><summary>${t}<small>${cnt} ${cnt==1?'carta':'cartas'} · ${op?'clique para fechar':'clique para carregar'}</small></summary><div class="bg-body">${op?banGroupBody(f,n):''}</div></details>`}).join('')}</div>`}
function fitSum(){const s=$('#sum');if(!s)return;const W=s.clientWidth||600,H=Math.max(300,innerHeight-(s.getBoundingClientRect().top||150)-16),ns=$$('.bgroup[open]').map(g=>g.querySelectorAll('.st').length).filter(n=>n>0);
 if(!ns.length)return;
 for(let w=100;w>=22;w-=2){const cols=Math.max(1,Math.floor((W+3)/(w+3)));let h=0;ns.forEach(n=>{h+=44+Math.ceil(n/cols)*(w*1.457+3)});if(h<=H){s.style.setProperty('--sw',w+'px');return}}
 s.style.setProperty('--sw','22px')}
const fitSoon=()=>requestAnimationFrame(()=>{fitSum();fitChars()});
const banUrl=f=>'https://db.ygoprodeck.com/api/v7/cardinfo.php?banlist='+f;
async function fetchBL(f){const key='BL_'+f;
 // Use the packaged banlist data first so the page works without external API access.
 let source=DBM;if(!source){try{source=await loadDB()}catch{}}
 if(source){const d=source.filter(c=>c.ban&&c.ban[f]).map(inf);if(d.length){BL[f]=d;kv.set(key,{t:Date.now(),d}).catch(()=>{});return d}}
 const rec=await kv.get(key).catch(()=>null);if(rec&&rec.d&&rec.d.length){BL[f]=rec.d;return rec.d}
 const r=await fetchTimed(banUrl(f),8000);if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json(),d=(j.data||[]).map(norm).filter(c=>c.ban[f]);if(!d.length)throw Error('A API n?o devolveu cartas na lista.');BL[f]=d;kv.set(key,{t:Date.now(),d}).catch(()=>{});if(DM){try{noteBL(f,d)}catch(e){console.error('Falha ao registrar mudan?a da banlist:',e)}}return d}
async function loadBan(){const f=bltab(),el=()=>view=='ban'&&$('#banres');
 if(el()){el().innerHTML=banHTML(f);hydrate();fitSoon()}if(f==='REV'||BL[f])return;
 try{await fetchBL(f)}catch(e){if(el())el().innerHTML='<p class="mu">Não foi possível carregar a banlist '+f+' ('+esc(e.message)+').</p><p><button data-a="retryban">Tentar de novo</button></p>';return}
 if(el()&&f==bltab()){el().innerHTML=banHTML(f);hydrate();fitSoon()}}
function vBan(){const f=bltab(),ed=revEdit(),n=Object.keys((S.rev&&S.rev.items)||{}).length;return`<div class="libw"><div><div class="top"><h2>Banlist</h2><div class="row"><div class="seg">${['TCG','OCG','REV'].map(k=>`<button class="${k==f?'on':''}" data-a="blf" data-v="${k}">${FMTS[k]}</button>`).join('')}</div><div class="seg"><button class="${blv=='list'?'on':''}" data-a="blv" data-v="list">Lista</button><button class="${blv=='sum'?'on':''}" data-a="blv" data-v="sum">Resumo</button></div></div></div>
 ${ed?`<h3>Adicionar ou ajustar cartas</h3>${libBar()}<div id="res">${resHTML()}</div><h3 style="margin-top:22px">Lista atual <small id="revn">${n} cartas</small></h3>`:''}
 <label class="fl bf"><span>Nome</span><input id="bq" type="search" autocomplete="off" value="${esc(blq)}"></label><div id="banres"></div></div><aside id="hp" class="hp"></aside></div>`}
const slim=c=>c.custom?undefined:{id:c.id,name:c.name,type:c.type,frame:c.frame,desc:c.desc,atk:c.atk,def:c.def,level:c.level,attr:c.attr,race:c.race,tline:c.tline,arch:c.arch,rarity:c.rarity||'',ban:c.ban,img:c.img||'https://images.ygoprodeck.com/images/cards_small/'+c.id+'.jpg',big:c.big||'https://images.ygoprodeck.com/images/cards/'+c.id+'.jpg'};
const revRefresh=()=>{drawRes();const b=$('#banres');if(b){b.innerHTML=banHTML('REV');hydrate()}const n=$('#revn');if(n)n.textContent=Object.keys(S.rev.items).length+' cartas'};

/* ---------- detalhe da carta ---------- */
function showCard(id){const c=getCard(id);if(!c)return;pushHist(c);const ch=cur(),mon=!ST.includes(c.frame),canDeck=ch&&isUnlocked(ch);
 const n=ch?[...deckOf(ch.id).main,...deckOf(ch.id).extra].filter(x=>x==id).length:0;
 modal(`<div class="cm"><div>${cimg(c,1)}</div><div class="cm-info"><div class="cm-head"><h2>${esc(c.name)}</h2><div class="cm-window-actions"><button type="button" class="x min-btn" data-a="minmodal" aria-label="Minimizar descrição">−</button><button type="button" class="x" data-a="close" aria-label="Fechar visualização">×</button></div></div><p class="mu">[${esc(tl(c))}]${mon&&c.attr?'<br>Atributo: '+esc(c.attr):''}${mon?`<br>${c.frame=='link'?'Link':c.frame=='xyz'?'Rank':'Nível'} ${esc(c.level)}<br>ATK ${esc(v_(c.atk))}${c.frame=='link'?'':' / DEF '+esc(v_(c.def))}`:''}${c.arch?'<br>Arquétipo: '+esc(c.arch):''}${c.custom&&c.rarity?`<br>Raridade: <span class="rarity-text rarity-${String(c.rarity).toLowerCase()}">${esc(rarityLabel(c.rarity))}</span>`:''}</p>
 ${banNote(c)}<p style="white-space:pre-wrap">${esc(c.desc)}</p>
 ${view=='decks'||dr?(owned(id)?`<p class="has">No seu inventário: ×${owned(id)}</p>`:'<p class="noown">Você não possui esta carta.</p>'):''}<div class="cm-actions">${canDeck&&(view=='decks'||dr)?`<div class="copy-count"><span>Cópias</span><div class="copy-options" role="group" aria-label="Quantidade para adicionar">${[1,2,3].map(q=>`<button type="button" class="copy-choice ${copyQty==q?'on':''}" data-a="copyqty" data-v="${q}" aria-pressed="${copyQty==q}">${q}</button>`).join('')}</div><button class="pri" data-a="add" data-v="${id}">Adicionar</button></div>`:''}<div class="row">${canDeck&&n&&(view=='decks'||dr)?`<div class="remove-count"><span>Remover</span><div class="remove-options" role="group" aria-label="Quantidade para remover">${[1,2,3].map(q=>`<button type="button" class="remove-choice ${removeQty==q?'on':''}" data-a="rmqty" data-v="${q}" aria-pressed="${removeQty==q}">${q}</button>`).join('')}</div><button data-a="rm" data-v="${id}">Remover</button></div>`:''}
 ${view=='inv'&&owned(id)>0?`<button class="dng" data-a="invdetailremove" data-v="${esc(id)}">Remover do inventário${owned(id)>1?` · ×${owned(id)}`:''}</button>`:''}${c.custom&&DM?`<button data-a="edcard" data-v="${id}">Editar carta</button>`:''}${view=='lib'&&c.custom&&DM?`<button class="dng" data-a="delcard" data-v="${id}">Excluir</button>`:''}</div></div></div></div>`, 'card:'+id);paintBoxModal(id)}
function modal(h,key=''){const same=minimizedWindows.find(w=>(key&&w.key==key)||w.html===h);if(same){ACT.restoremodal(same.id);return}const body=$('#mbody');body.innerHTML=h;if(key)body.dataset.modalKey=key;else delete body.dataset.modalKey;body.classList.toggle('pack-modal',!!body.querySelector('.pack'));body.classList.toggle('history-modal',!!body.querySelector('.pack-history-modal'));const m=$('#modal');m.classList.remove('minimized');m.classList.add('on');hydrate();renderMinimizedDock()}

/* ---------- criador de cartas (tudo em inglês, começa vazio) ---------- */
const blank=()=>({custom:true,kind:'',cat:'',frame:'',fx:false,attr:'',race:'',abil:'',level:'',atk:'',def:'',name:'',arch:'',desc:'',art:'',ax:0,ay:0,az:1,arrows:[],pend:false,scale:'',ptext:'',limit:'',rarity:''});
let draft=blank();
const opts=(l,cur)=>'<option value=""></option>'+l.map(x=>{const[v,t]=Array.isArray(x)?x:[x,x];return`<option value="${esc(v)}" ${v==cur&&cur!==''?'selected':''}>${esc(t)}</option>`}).join('');
const RARITIES=[['N','N - Comuns'],['R','R - Raras'],['SR','SR - Super Raras'],['UR','UR - Ultra Raras'],['SSR','SSR - Secretas'],['G','G - Inexistente']];
const rarityLabel=v=>RARITIES.find(x=>x[0]==v)?.[1]||'';
const kindOf=f=>f=='magia'?'Spell':f=='armadilha'?'Trap':f?'Monster':'';
const cardToDraft=c=>{const d={...blank(),...c};d.kind=kindOf(c.frame);d.cat=!c.frame?'':ST.includes(c.frame)?c.race:c.frame;return d};
const FXF=['fusao','sincro','xyz','link'];
function vMake(){const d=draft,ar=d.arrows||[],ab=(d.abil||'').split(' / ');return`<div class="mk"><div class="pvw"><img id="pv" alt="Card preview" draggable="false" title="Drag to move · scroll or pinch to zoom"></div>
 <form id="cf" class="fp" onsubmit="return false" autocomplete="off">
 <label class="fl"><span>Name</span><input id="f_name" maxlength="60" value="${esc(d.name)}"></label>
 <label class="fl top grow"><span>Efeito</span><textarea id="f_desc">${esc(d.desc)}</textarea></label>
 <p class="hint" id="fxh">Press Enter in Effect to make this card /Effect.</p>
 <div class="r2"><label class="fl"><span>Card Type</span><select id="f_kind">${opts(['Monster','Spell','Trap'],d.kind)}</select></label><label class="fl"><span>Category</span><select id="f_cat"></select></label></div>
 <div class="mo"><div class="r2"><label class="fl"><span>Type</span><select id="f_race">${opts(RACES,d.race)}</select></label><label class="fl"><span>Atributo</span><select id="f_attr">${opts(ATTRS,d.attr)}</select></label></div>
 <details class="ms" id="msab"><summary><span>Ability</span><b id="abs">${esc(ab.filter(Boolean).join(', '))||'—'}</b></summary><div class="msb">${ABILS.map(a=>`<label><input type="checkbox" class="ab" value="${a}" ${ab.includes(a)?'checked':''}> ${a}</label>`).join('')}</div></details>
 <div class="rw"><label class="fl s" id="llv"><span id="ll">Level</span><input id="f_level" class="sm" maxlength="2" inputmode="numeric" value="${esc(d.level)}"></label><label class="fl s"><span>ATK</span><input id="f_atk" class="sm" maxlength="4" value="${esc(d.atk)}"></label><label class="fl s" id="ldef"><span>DEF</span><input id="f_def" class="sm" maxlength="4" value="${esc(d.def)}"></label></div>
 <div class="rw" id="lpt"><label class="chk"><input type="checkbox" id="f_pend" ${d.pend?'checked':''}> Pendulum</label><label class="fl s" id="lsc"><span>Scale</span><input id="f_scale" class="sm" maxlength="2" inputmode="numeric" value="${esc(d.scale)}"></label></div>
 <label class="fl top" id="lpend"><span>Pend. Effect</span><textarea id="f_ptext" rows="3">${esc(d.ptext)}</textarea></label>
 <div id="larr" class="fl"><span>Link Markers</span><div class="arr">${[0,1,2,3,'c',4,5,6,7].map(i=>i=='c'?'<i></i>':`<label><input type="checkbox" class="ar" value="${i}" ${ar.includes(i)?'checked':''}></label>`).join('')}</div></div></div>
 <div class="rw"><label class="fl s"><span>Limit</span><select id="f_limit" class="sm">${opts([1,2,3],d.limit)}</select></label><label class="fl s"><span>Rarity</span><select id="f_rarity" class="sm">${opts(RARITIES,d.rarity)}</select></label><label class="fl grow1"><span>Arquétipo</span><input id="f_arch" list="archl" maxlength="40" value="${esc(d.arch)}"></label></div>
 <div class="rw art"><label class="btn">Browse Image<input type="file" id="f_art" accept="image/*" hidden></label><button type="button" data-a="artreset">Reset</button></div>
 <div class="row"><button class="pri" data-a="savecard">Save</button><button data-a="dlcard">Download PNG</button><button data-a="copytxt">Copy Text</button><button data-a="newcard">Clear Card</button></div>
 <div class="row"><button data-a="expcards">Export…</button><button data-a="impcards">Import…</button></div></form></div>`}
function visFix(){const d=draft,k=d.kind,mon=k!='Spell'&&k!='Trap',lk=d.frame=='link',pe=!!d.pend&&!lk;
 $$('.mo').forEach(e=>{e.style.display=mon?'':'none';e.classList.toggle('off',!k)});
 $('#ldef').style.display=lk?'none':'';$('#llv').style.display=lk?'none':'';$('#larr').style.display=lk?'':'none';
 $('#lpt').style.display=lk?'none':'';$('#lsc').style.visibility=pe?'visible':'hidden';$('#lpend').style.display=pe?'':'none';
 $('#fxh').style.display=FXF.includes(d.frame)?'':'none';
 $('#ll').textContent=d.frame=='xyz'?'Rank':'Level'}
function syncForm(){const d=draft;$('#f_cat').innerHTML=opts(CATS[d.kind]||[],d.cat);$('#f_cat').disabled=!d.kind;visFix();preview()}
const mech=n=>modal(`<h2>${n} is not available in Revenant</h2><p class="mu">${n} mechanics do not exist in the Revenant format. You can still create the card, but it will not be playable in that format.</p><div class="row"><button class="pri" data-a="close">Understood</button></div>`);
function cleanNum(id,max){const el=$('#'+id);let s=el.value.replace(/\D/g,'').slice(0,String(max).length);if(s!==''&&+s>max)s=String(max);if(el.value!==s)el.value=s;return s}
function cleanStat(id){const el=$('#'+id);let s=el.value.replace(/[^0-9?∞]/g,'');if(/[?∞]/.test(s))s=s.match(/[?∞]/)[0];else if(s!==''){if(+s>9999)s='9999';else s=s.slice(0,4)}if(el.value!==s)el.value=s;return s}
function readForm(){const v=i=>$('#'+i).value,d=draft,k=v('f_kind');
 if(k!=d.kind){d.kind=k;d.cat='';d.frame='';d.fx=false;d.race='';d.pend=false;return syncForm()}
 const prev=d.frame,pp=d.pend;d.cat=v('f_cat');
 if(k=='Monster'){d.frame=d.cat;d.race=v('f_race')}else if(k){d.frame=k=='Spell'?'magia':'armadilha';d.race=d.cat}else d.frame='';
 Object.assign(d,{name:v('f_name').slice(0,60),desc:v('f_desc'),abil:ABILS.filter(a=>$$('.ab:checked').some(x=>x.value==a)).join(' / '),attr:v('f_attr'),level:cleanNum('f_level',13),atk:cleanStat('f_atk'),def:cleanStat('f_def'),arch:v('f_arch').slice(0,40),limit:v('f_limit')?+v('f_limit'):'',rarity:v('f_rarity'),scale:cleanNum('f_scale',13),ptext:v('f_ptext'),pend:$('#f_pend').checked,arrows:$$('.ar:checked').map(x=>+x.value)});
 d.fx=d.frame=='ritual'||(FXF.includes(d.frame)&&/\n/.test(d.desc));
 if(d.frame=='link')d.level=String(d.arrows.length);
 $('#abs').textContent=d.abil.replace(/ \/ /g,', ')||'—';
 if(d.frame!=prev&&(d.frame=='xyz'||d.frame=='link'))mech(d.frame=='xyz'?'Xyz':'Link');
 else if(d.pend&&!pp&&d.frame!='link')mech('Pendulum');
 d.frame!=prev?syncForm():(visFix(),preview())}
let pvCard=null,pvBusy=false,pvDirty=false,pd=null;
async function preview(){pvDirty=true;if(pvBusy)return;pvBusy=true;
 try{while(pvDirty){pvDirty=false;const p=$('#pv'),sc=pd?0.3:Math.min(.7,Math.max(.3,((p&&p.clientHeight)||640)*devicePixelRatio/2031)),d=toLib(draft,sc,await artSrc(draft));
  if(!pvCard)pvCard=new YGO.YugiohCard({view:mkBox(),resourcePath:RES,data:d});else pvCard.setData(d);
  await pvCard.ready;const u=(await pvCard.leafer.export('jpg',{screenshot:true,quality:.9,pixelRatio:devicePixelRatio})).data,q=$('#pv');if(q)q.src=u}}
 catch(e){const q=$('#pv');if(q){q.removeAtributo('src');q.alt='Preview could not be generated'}toast('Preview error: '+e.message)}finally{pvBusy=false}}
/* reposicionar a arte: arrastar a carta; roda do mouse ou controle muda o zoom */
function moveArt(dx,dy){const d=draft,[iw,ih]=pd.d,sc=Math.max(1/iw,1/ih)*(d.az||1),dw=iw*sc,dh=ih*sc,cl=v=>Math.max(-1,Math.min(1,v));
 if(dw>1.0001)d.ax=cl(pd.ax-dx/((dw-1)/2));if(dh>1.0001)d.ay=cl(pd.ay-dy/((dh-1)/2));preview()}
/* importar e exportar cartas (arquivos .json; pasta escolhida pelo usuário quando o navegador permite) */
const FSA=!!window.showDirectoryPicker,safeName=s=>(s||'card').replace(/[\\/:*?"<>|]+/g,'_').trim().slice(0,80)||'card';
async function cardOut(c){const{pub,thumb,...x}=c;x.art=await inl(c.art);return{app:'yugioh-revenant',v:1,card:x}}
async function getDir(ask){let h=null;try{h=await kv.get('dir')}catch(e){}if(!h)return null;try{let p=await h.queryPermission({mode:'readwrite'});if(p!=='granted'&&ask)p=await h.requestPermission({mode:'readwrite'});return p==='granted'?h:null}catch(e){return null}}
async function pickDir(){const h=await showDirectoryPicker({mode:'readwrite'});await kv.set('dir',h);return h}
async function writeCard(dir,c,name){const fh=await dir.getFileHandle((name||safeName(c.name))+'.json',{create:true}),w=await fh.createWritable();await w.write(new Blob([JSON.stringify(await cardOut(c))],{type:'application/json'}));await w.close()}
const dl=(blob,name)=>{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
async function saveFile(blob,name,desc,ext,mime){
 if(window.showSaveFilePicker){
  try{const h=await window.showSaveFilePicker({suggestedName:name,types:[{description:desc||'Arquivo',accept:{[mime||'application/octet-stream']:[ext||'.json']}}]});
   const w=await h.createWritable();await w.write(blob);await w.close();return true}
  catch(e){if(e&&e.name=='AbortError')return false}}
 dl(blob,name);return true}
const selCards=()=>$$('.xc:checked').map(x=>S.cards.find(c=>c.id==x.value)).filter(Boolean);
async function exportTo(dir){const l=selCards();if(!l.length)return toast('Select at least one card.');const used=new Set();
 for(const c of l){let n=safeName(c.name);if(used.has(n.toLowerCase()))n+='-'+c.id;used.add(n.toLowerCase());await writeCard(dir,c,n)}
 ACT.close();toast(l.length+' card(s) exported to the folder.')}
function expModal(){modal(`<h2>Export cards</h2><p class="mu small">${S.cards.length} custom cards. Pick which ones to export.</p>
 <label class="chk"><input type="checkbox" id="xall" checked> Select all</label>
 <div class="xl">${S.cards.map(c=>`<label class="chk"><input type="checkbox" class="xc" value="${c.id}" checked> ${esc(c.name||'(no name)')} <small class="mu">${esc(c.arch||'')}</small></label>`).join('')||'<span class="mu">No custom cards yet.</span>'}</div>
 <div class="row">${FSA?'<button class="pri" data-a="xdir">Choose folder &amp; export</button><button data-a="xsame">Export to saved folder</button>':''}<button ${FSA?'':'class="pri" '}data-a="xfile">Download one file</button><button data-a="close">Cancel</button></div>${FSA?'':'<p class="mu small">This browser cannot pick a folder, so cards are downloaded as one .json file.</p>'}`)}
function impModal(){modal(`<h2>Import cards</h2><p class="mu small">Choose the .json files exported from this site (one or many)${FSA?', or a whole folder':''}. Cards with the same id or name are updated.</p>
 <div class="row"><label class="btn">Choose files…<input type="file" id="impc" accept=".json,application/json" multiple hidden></label>${FSA?'<button data-a="idir">Choose folder…</button><button data-a="isame">Saved folder</button>':''}<button data-a="close">Close</button></div><p id="impr" class="mu"></p>`)}
async function importTexts(texts){let nw=0,up=0;
 for(const t of texts){let j;try{j=JSON.parse(t)}catch(e){continue}const list=j.cards||(j.card?[j.card]:[]);
  for(const c0 of list){if(!c0||(!c0.name&&!c0.frame))continue;const c={...c0};c.art=await intern(c.art,true);delete c.pub;delete c.thumb;migCard(c);
   let i=S.cards.findIndex(x=>x.id==c.id);if(i<0)i=S.cards.findIndex(x=>x.name.toLowerCase()==(c.name||'').toLowerCase());
   if(i>=0){c.id=S.cards[i].id;S.cards[i]=c;up++}else{c.id=c.id||uid('c');S.cards.push(c);nw++}}}
 save();const m=nw+' new, '+up+' updated.';const r=$('#impr');if(r)r.textContent=m;toast('Import done: '+m)}
async function readDir(h){const out=[];for await(const[n,e]of h.entries())if(e.kind=='file'&&/\.json$/i.test(n))out.push(await(await e.getFile()).text());return out}

/* ---------- patch notes ---------- */
const PT={new:'Nova carta',ban:'Banlist',edit:'Carta editada',char:'Personagem',box:'Box',misc:'Outros'},PG={box:'Boxes',char:'Personagens',misc:'Outros',new:'Novas cartas',edit:'Cartas editadas',ban:'Banlist'};
const CF=['name','frame','race','attr','level','atk','def','abil','pend','scale','arch','limit','desc','ptext'];
const CL={frame:'categoria',race:'tipo',attr:'atributo',level:'nível',atk:'ATK',def:'DEF',abil:'habilidade',scale:'escala',arch:'arquétipo',limit:'limite'};
const ALT={name:'nome alterado',desc:'efeito alterado',ptext:'efeito de pêndulo alterado',pend:'pêndulo alterado',arrows:'setas alteradas',art:'arte alterada'};
const CHL={name:'nome',age:'idade',nick:'alcunha',arch:'arquétipo favorito',phrase:'frase marcante',fav:'carta favorita',lore:'lore',imgs:'imagens',deck:'deck',fmt:'formato do deck',sheet:'ficha',gameSheet:'atributos e perícias'};
const STN=['Proibida','Limitada','Semi-Limitada'];
const csig=c=>{const o={};CF.forEach(k=>o[k]=c[k]==null?'':c[k]);o.arrows=(c.arrows||[]).join(',');o.art=(c.art||'')+'|'+(c.ax||0)+','+(c.ay||0)+','+(c.az||1);return o};
const chsig=c=>{const d=S.decks[c.id]||{main:[],extra:[]};return{name:c.name||'',age:c.age||'',nick:c.nick||c.title||'',arch:c.arch||'',phrase:c.phrase||'',fav:c.fav||'',lore:c.lore||'',imgs:(c.imgs||[]).join(','),deck:[...d.main].sort().join(',')+'|'+[...d.extra].sort().join(','),fmt:d.fmt||'',sheet:(c.sheet||[]).map(r=>r.k+'='+r.v).join(';'),gameSheet:JSON.stringify(c.gameSheet||{})}};
function snapState(){const cards={},chars={},rev={};S.cards.forEach(c=>cards[c.id]=csig(c));S.chars.forEach(c=>chars[c.id]=chsig(c));
 Object.entries((S.rev&&S.rev.items)||{}).forEach(([id,it])=>{const k=getCard(id)||it.c;rev[id]={lim:it.lim,n:k?k.name:id}});const bxs={};(S.boxes||[]).forEach(b=>bxs[b.id]=b.name||'(sem nome)');return{cards,chars,rev,boxes:bxs}}
const lst=(a,max)=>{max=max||4;const x=a.length>max?[...a.slice(0,max),'mais '+(a.length-max)]:a;return x.length>1?x.slice(0,-1).join(', ')+' e '+x[x.length-1]:(x[0]||'')};
const pl=(n,s1,p)=>n+' '+(n==1?s1:p);
function diffState(){const B=S.base,N=[];if(!B)return N;const cur=snapState();
 for(const id in cur.cards){const n=cur.cards[id],o=B.cards[id];if(!o){N.push({t:'new',x:(n.name||'(sem nome)')+(n.arch?' ('+n.arch+')':''),m:{k:'new',n:n.name||'(sem nome)',a:n.arch}});continue}
  const ch=[],fk=[];for(const k of[...CF,'arrows','art']){if(String(o[k])===String(n[k]))continue;fk.push(k);ch.push(ALT[k]||`${CL[k]} ${o[k]===''?'—':o[k]} → ${n[k]===''?'—':n[k]}`)}
  if(ch.length)N.push({t:'edit',x:`${n.name}: ${ch.join('; ')}`,m:{k:'edit',n:n.name,f:fk}})}
 for(const id in B.cards)if(!cur.cards[id])N.push({t:'edit',x:`${B.cards[id].name}: carta removida`,m:{k:'delc',n:B.cards[id].name}});
 const R=cur.rev;for(const id in R){const o=B.rev[id];if(!o)N.push({t:'ban',x:`${R[id].n} entrou na banlist Revenant (${STN[R[id].lim]})`,m:{k:'rev',a:'in',n:R[id].n}});else if(o.lim!=R[id].lim)N.push({t:'ban',x:`${R[id].n}: ${STN[o.lim]} → ${STN[R[id].lim]} na banlist Revenant`,m:{k:'rev',a:'chg',n:R[id].n,from:STN[o.lim],to:STN[R[id].lim]}})}
 for(const id in B.rev)if(!R[id])N.push({t:'ban',x:`${B.rev[id].n} saiu da banlist Revenant (era ${STN[B.rev[id].lim]})`,m:{k:'rev',a:'out',n:B.rev[id].n}});
 for(const id in cur.chars){const n=cur.chars[id],o=B.chars[id];if(!o){N.push({t:'char',x:`${n.name} foi adicionado`,m:{k:'char',a:'add',n:n.name,f:[]}});continue}const ch=Object.keys(CHL).filter(k=>o[k]!==n[k]).map(k=>CHL[k]);if(ch.length)N.push({t:'char',x:`${n.name} foi modificado (${ch.join(', ')})`,m:{k:'char',a:'mod',n:n.name,f:ch}})}
 for(const id in B.chars)if(!cur.chars[id])N.push({t:'char',x:`${B.chars[id].name} foi removido`,m:{k:'char',a:'del',n:B.chars[id].name,f:[]}});
 if(B.boxes)for(const id in cur.boxes)if(!B.boxes[id])N.push({t:'box',x:`Lançou a box ${cur.boxes[id]}!`,m:{k:'box',n:cur.boxes[id]}});
 const ord=Object.keys(PG);return[...N,...(S.pendBL||[]).map(p=>typeof p=='string'?{t:'ban',x:p}:p)].sort((a,b)=>ord.indexOf(a.t)-ord.indexOf(b.t))}
const pendN=()=>DM&&S.base?diffState().length:0;
function noteBL(f,d){const sn=S.blSnap=S.blSnap||{},old=sn[f],cur={};d.forEach(c=>{cur[c.id]={n:c.name,s:c.ban[f]}});
 if(old){const out=[],P=(x,m)=>out.push({t:'ban',x,m:{k:'off',f,...m}});
  for(const id in cur){if(!old[id])P(`Banlist ${f}: ${cur[id].n} entrou (${BANPT[cur[id].s]})`,{a:'in',n:cur[id].n});else if(old[id].s!=cur[id].s)P(`Banlist ${f}: ${cur[id].n} passou de ${BANPT[old[id].s]} para ${BANPT[cur[id].s]}`,{a:'chg',n:cur[id].n,from:BANPT[old[id].s],to:BANPT[cur[id].s]})}
  for(const id in old)if(!cur[id])P(`Banlist ${f}: ${old[id].n} saiu da lista (era ${BANPT[old[id].s]})`,{a:'out',n:old[id].n});
  if(out.length){S.pendBL=[...(S.pendBL||[]),...out];toast('A banlist '+f+' mudou: veja em Patch Notes.')}}
 sn[f]=cur;save()}
/* entendimento automático do que foi feito: texto sugerido ao mestre (serve de lembrete e de resumo do patch) */
function autoSummary(N){const by=k=>N.filter(n=>n.m&&n.m.k==k).map(n=>n.m),out=[];
 const nw=by('new');if(nw.length){const g={};nw.forEach(m=>{const a=m.a||'sem arquétipo';(g[a]=g[a]||[]).push(m.n)});out.push(`${nw.length==1?'Chegou 1 carta nova':'Chegaram '+nw.length+' cartas novas'}: ${lst(Object.entries(g).map(([a,l])=>`${a} (${lst(l,3)})`),4)}.`)}
 const ed=by('edit');if(ed.length){const g={nums:[],text:[],art:[]};ed.forEach(m=>{if(m.f.some(k=>['atk','def','level','attr','race','frame','limit','scale','abil'].includes(k)))g.nums.push(m.n);if(m.f.some(k=>['desc','ptext','name','pend'].includes(k)))g.text.push(m.n);if(m.f.some(k=>['art','arrows','arch'].includes(k)))g.art.push(m.n)});
  const p=[];if(g.nums.length)p.push('status/atributos de '+lst(g.nums,3));if(g.text.length)p.push('efeito/texto de '+lst(g.text,3));if(g.art.length)p.push('arte/setas/arquétipo de '+lst(g.art,3));
  out.push(`${pl(ed.length,'carta ajustada','cartas ajustadas')}: ${p.join('; ')}.`)}
 const dc=by('delc');if(dc.length)out.push(`${pl(dc.length,'carta removida','cartas removidas')}: ${lst(dc.map(m=>m.n),4)}.`);
 const ban=(arr,label)=>{if(!arr.length)return;const a=arr.filter(m=>m.a=='in').map(m=>m.n),b=arr.filter(m=>m.a=='out').map(m=>m.n),c=arr.filter(m=>m.a=='chg').map(m=>`${m.n} (${m.from} → ${m.to})`),p=[];
  if(a.length)p.push('entraram '+lst(a,3));if(b.length)p.push('saíram '+lst(b,3));if(c.length)p.push('mudaram de limite '+lst(c,3));out.push(`${label}: ${p.join('; ')}.`)};
 ban(by('rev'),'Banlist Revenant');const off=by('off');['TCG','OCG'].forEach(f=>ban(off.filter(m=>m.f==f),'Banlist '+f));
 const ch=by('char');if(ch.length){const a=ch.filter(m=>m.a=='add').map(m=>m.n),mo=ch.filter(m=>m.a=='mod').map(m=>`${m.n} (${m.f.join(', ')})`),d=ch.filter(m=>m.a=='del').map(m=>m.n),p=[];
  if(a.length)p.push((a.length>1?'adicionados ':'adicionado ')+lst(a,3));if(mo.length)p.push((mo.length>1?'modificados ':'modificado ')+lst(mo,3));if(d.length)p.push((d.length>1?'removidos ':'removido ')+lst(d,3));out.push(`Personagens: ${p.join('; ')}.`)}
 const ci=out.findIndex(s=>s.startsWith('Personagens:'));if(ci>0)out.unshift(...out.splice(ci,1));
 return[...by('box').map(m=>`Lançou a box ${m.n}!`),...out].join(' ')}
function autoTitle(N){const k=new Set(N.filter(n=>n.m).map(n=>n.m.k)),t=[],nw=N.filter(n=>n.m&&n.m.k=='new');
 if(nw.length){const a=[...new Set(nw.map(n=>n.m.a).filter(Boolean))];t.push(a.length?'Novidades de '+lst(a,2):'Novas cartas')}
 if(k.has('rev')||k.has('off'))t.push('banlist');if(k.has('edit')||k.has('delc'))t.push('ajustes');if(k.has('char'))t.unshift('personagens');if(k.has('box'))t.unshift('nova box');
 const r=t.join(' + ');return r.charAt(0).toUpperCase()+r.slice(1)}
function reminderHTML(){if(!DM)return'';if(!S.base)return'<div class="rem"><b>Lembrete automático</b><p>Ainda não há ponto de partida para comparar. Ao gerar o primeiro patch você escolhe como começar.</p></div>';
 const N=diffState(),l=S.patches[0];if(!N.length)return`<div class="rem ok"><b>Lembrete automático</b><p>Nenhuma mudança desde o último patch${l?' (Patch '+esc(l.v)+')':''}.</p></div>`;
 const t=autoTitle(N);return`<div class="rem"><b>Lembrete automático: ${pl(N.length,'mudança sem patch','mudanças sem patch')}</b><p>${esc(autoSummary(N))}</p>${t?`<p class="mu small">Sugestão de título: <i>${esc(t)}</i></p>`:''}</div>`}
const fdate=d=>d?d.split('-').reverse().join('/'):'';
const latestP=()=>S.patches[0]&&S.patches[0].id,hasNewP=()=>latestP()&&latestP()!==localStorage.getItem('ygo-seen');
/* Banlist: o número é a quantidade de cópias permitidas (3 = fora da lista) */
const BLN={Proibida:0,Limitada:1,'Semi-Limitada':2},BLG=[['Proibidas','0 cópias'],['Limitadas','1 cópia'],['Semi-limitadas','2 cópias'],['Liberadas','3 cópias']];
const BLS='(Proibida|Limitada|Semi-Limitada)';
const BLR=[
 [new RegExp(`^(.+) entrou na banlist Revenant \\(${BLS}\\)$`),m=>({f:'Revenant',n:m[1],de:3,para:BLN[m[2]]})],
 [new RegExp(`^(.+): ${BLS} → ${BLS} na banlist Revenant$`),m=>({f:'Revenant',n:m[1],de:BLN[m[2]],para:BLN[m[3]]})],
 [new RegExp(`^(.+) saiu da banlist Revenant(?: \\(era ${BLS}\\))?$`),m=>({f:'Revenant',n:m[1],de:BLN[m[2]],para:3})],
 [new RegExp(`^Banlist (TCG|OCG): (.+) entrou \\(${BLS}\\)$`),m=>({f:m[1],n:m[2],de:3,para:BLN[m[3]]})],
 [new RegExp(`^Banlist (TCG|OCG): (.+) passou de ${BLS} para ${BLS}$`),m=>({f:m[1],n:m[2],de:BLN[m[3]],para:BLN[m[4]]})],
 [new RegExp(`^Banlist (TCG|OCG): (.+) saiu da lista(?: \\(era ${BLS}\\))?$`),m=>({f:m[1],n:m[2],de:BLN[m[3]],para:3})]];
/* lê o texto da linha (funciona também com patches já salvos); texto escrito à mão volta null */
function parseBL(x){for(const[r,f]of BLR){const m=r.exec(x.trim());if(m)return f(m)}return null}
const pnHead=(tag,title,sub,n)=>`<${tag}><span>${title}</span>${sub?`<em>${sub}</em>`:''}<b class="pn-n">${n}</b></${tag}>`;
/* categorias recolhíveis; lembra o que foi fechado enquanto a página está aberta */
const PNC=new Set();
const pnFold=(cls,key,head,body)=>`<details class="pn-fold ${cls}" data-k="${esc(key)}" ${PNC.has(key)?'':'open'}><summary>${head}</summary>${body}</details>`;
document.addEventListener('toggle',e=>{const d=e.target;if(d.classList&&d.classList.contains('pn-fold'))PNC[d.open?'delete':'add'](d.dataset.k)},true);
function blRow(c){const de=c.de===undefined?'—':c.de;
 return`<li>${pnEnt('card',c.n)}<span class="bl-chg to${c.para}" role="img" aria-label="de ${c.de===undefined?'limite não registrado':de} para ${c.para} cópias"><s>${de}</s><i>&gt;</i><strong>${c.para}</strong></span></li>`}
function patchBanHTML(list,pid){const fm={},free=[];list.forEach(x=>{const c=parseBL(x);if(c)(fm[c.f]=fm[c.f]||[]).push(c);else free.push(x)});
 const fs=['Revenant','TCG','OCG'].filter(f=>fm[f]);
 return`${fs.map(f=>pnFold('bl-fmt',pid+':'+f,`<h5>Banlist ${f}</h5>`,BLG.map(([t,sub],i)=>{const l=fm[f].filter(c=>c.para===i).sort((a,b)=>a.n.localeCompare(b.n));return l.length?pnFold('bl-group to'+i,pid+':'+f+':'+i,pnHead('h6',t,sub,l.length),`<ul class="bl-list">${l.map(blRow).join('')}</ul>`):''}).join(''))).join('')}
 ${free.length?`<ul class="pn-list">${free.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`}
/* cartas, personagens e boxes citados no patch: miniatura + nome clicável */
const pnKey=n=>String(n||'').trim().toLowerCase();
function pnCard(n){const k=pnKey(n),eq=c=>c&&pnKey(c.name)===k;
 let c=S.cards.find(eq)||Object.entries((S.rev&&S.rev.items)||{}).map(([id,it])=>getCard(id)||it.c).find(eq)||Object.values(S.cache||{}).find(eq)||Object.values(BL).flat().find(eq);
 if(!c&&DBM){const d=DBM.find(eq);if(d)c=inf(d)}return c||null}
const pnFind=(type,n)=>type=='card'?pnCard(n):(type=='char'?S.chars:boxes()).find(x=>pnKey(x.name)===pnKey(n))||null;
function pnThumb(type,o){if(!o)return'<i>?</i>';if(type=='card')return plain(cimg(o,false,true));if(type=='box')return boxCover(o);
 const u=o.imgs&&o.imgs.length?imgUrl(o.imgs[Math.min(o.i||0,o.imgs.length-1)]):'';return u?`<img src="${esc(u)}" alt="">`:`<i>${esc((o.name||'?')[0])}</i>`}
function pnEnt(type,n){const o=pnFind(type,n);if(!o&&type!='card')return`<b>${esc(n)}</b>`;
 return`<button type="button" class="pn-ent pn-${type}" data-a="pnopen" data-t="${type}" data-v="${esc(n)}"${o?'':' data-miss'}><span class="pn-thumb" aria-hidden="true">${pnThumb(type,o)}</span><b>${esc(n)}</b></button>`}
/* cartas oficiais ainda não carregadas: busca a base uma vez e completa as miniaturas */
function pnFill(){if(!$('.pn-ent[data-miss]'))return;loadDB().then(()=>{$$('.pn-ent[data-miss]').forEach(b=>{const c=pnCard(b.dataset.v);if(c){b.querySelector('.pn-thumb').innerHTML=pnThumb('card',c);b.removeAttribute('data-miss')}});hydrate()}).catch(()=>{})}
/* amostragem da box nos patch notes: Monstro > Ritual > Fusão > Synchro > XYZ > Link > Magia > Armadilha (normal e efeito contam como Monstro) */
const PNRANK={ritual:1,fusao:2,sincro:3,xyz:4,link:5,magia:6,armadilha:7},pnRank=c=>PNRANK[c.frame]||0;
async function pnOpen(v,el){const t=el.dataset.t;let o=pnFind(t,v);
 if(!o&&t=='card'){try{await loadDB()}catch{}o=pnCard(v)}
 if(!o)return toast('Não encontrei mais: '+v);
 if(t=='char')return openProfile(o.id);
 if(t=='card'){if(!getCard(o.id))S.cache[o.id]=o;return showCard(o.id)}
 const list=(o.cards||[]).map(e=>getCard(e.id)).filter(Boolean).sort((a,b)=>pnRank(a)-pnRank(b));
 modal(`<div class="pn-boxm"><div class="bh"><h2>${esc(o.name)}</h2><button class="x" data-a="close" aria-label="Fechar">×</button></div><div class="pn-boxcover">${boxCover(o)}</div><p class="mu">${list.length} cartas na box</p><div class="pn-boxgrid">${list.map(c=>cimg(c)).join('')}</div><button class="pri" data-a="pnbox" data-v="${esc(o.id)}">Abrir box</button></div>`);hydrate()}
/* linha escrita à mão: procura um nome conhecido dentro do texto */
function pnMention(t,x){const low=pnKey(x),all=[...boxes().map(o=>['box',o.name]),...S.chars.map(o=>['char',o.name]),...S.cards.map(o=>['card',o.name])].filter(([,n])=>n&&n.length>2&&low.includes(pnKey(n)));
 all.sort((a,b)=>(b[0]==t)-(a[0]==t)||b[1].length-a[1].length);if(!all[0])return esc(x);const n=all[0][1],i=x.toLowerCase().indexOf(n.trim().toLowerCase()),a=x.slice(0,i).trim(),z=x.slice(i+n.trim().length).trim();
 return(a?`<span>${esc(a)}</span>`:'')+pnEnt(...all[0])+(z?`<span>${esc(z)}</span>`:'')}
const pnTags=a=>`<span class="pn-tags">${a.map(v=>`<span>${esc(v)}</span>`).join('')}</span>`;
function noteHTML(t,x){let m;
 if(t=='new'){m=/^(.*\S) \(([^()]+)\)$/.exec(x);const n=m?m[1]:x.trim();if(m||pnCard(n))return pnEnt('card',n)+(m?pnTags([m[2]]):'')}
 if(t=='edit'){if((m=/^(.+?): carta removida$/.exec(x)))return`<b>${esc(m[1])}</b>`+pnTags(['carta removida']);
  if((m=/^(.+?): ((?:(?:categoria|tipo|atributo|nível|ATK|DEF|habilidade|escala|arquétipo|limite) |nome alterado|efeito |pêndulo |setas |arte ).*)$/.exec(x)))return pnEnt('card',m[1])+pnTags(m[2].split('; '))}
 if(t=='char'&&(m=/^(.+?) foi (?:modificado \((.+)\)|(adicionado|removido))$/.exec(x)))return pnEnt('char',m[1])+pnTags(m[2]?m[2].split(', '):[m[3]=='adicionado'?'novo personagem':'removido']);
 if(t=='box'&&(m=/^Lançou a box (.+?)!?$/i.exec(x)))return`<span>Lançou a box</span>`+pnEnt('box',m[1]);
 return pnMention(t,x)}
/* destaque de patch novo: fica até o visitante abrir aquele patch */
function pnRead(){let r;try{r=JSON.parse(localStorage.getItem('ygo-read'))}catch(e){}
 if(!Array.isArray(r)){r=S.patches.slice(1).map(p=>p.id);if(S.patches.length)pnSave(r)} // primeira vez: só o mais recente é novo
 return new Set(r)}
function pnSave(r){try{localStorage.setItem('ygo-read',JSON.stringify(r))}catch(e){}}
document.addEventListener('toggle',e=>{const d=e.target;if(d.open&&d.classList&&d.classList.contains('novo')){pnSave([...pnRead(),d.dataset.id]);d.classList.remove('novo')}},true);
function patchHTML(p){const novo=!pnRead().has(p.id);const g={};p.notes.forEach(n=>(g[n.t]=g[n.t]||[]).push(n.x));const ks=Object.keys(PG).filter(k=>g[k]);
 return`<details class="pn${novo?' novo':''}" data-id="${esc(p.id)}"><summary>${novo?'<em class="pn-new">Novo</em>':''}<b>Patch ${esc(p.v)}</b>${p.title?`<span class="pn-title">${esc(p.title)}</span>`:''}<small>${fdate(p.date)}</small><span class="pcs">${ks.map(k=>`<span class="pc ${k}">${g[k].length} ${PG[k].toLowerCase()}</span>`).join('')}</span></summary>
 <div class="pn-body">${p.sum?`<p class="ps">${esc(p.sum)}</p>`:''}${ks.map(k=>pnFold('pn-sec s-'+k,p.id+':'+k,pnHead('h4',PG[k],'',g[k].length),k=='ban'?patchBanHTML(g[k],p.id):`<ul class="pn-list">${g[k].map(x=>`<li>${noteHTML(k,x)}</li>`).join('')}</ul>`)).join('')}</div>
 ${DM?`<div class="row"><button data-a="pedit" data-v="${p.id}">Editar</button><button class="dng" data-a="pdelp" data-v="${p.id}">Excluir</button></div>`:''}</details>`}
function vPatch(){const n=DM?(S.base?diffState().length:-1):0;
 return`<div class="top"><h2>Patch Notes</h2>${DM?`<div class="row"><button class="pri" data-a="pgen">Gerar patch das mudanças${n>0?' ('+n+')':''}</button><button data-a="pnew">Patch em branco</button></div>`:''}</div>
 ${reminderHTML()}${S.patches.length?S.patches.map((p,i)=>patchHTML(p)).join(''):'<div class="empty">Nenhum patch publicado ainda.</div>'}`}
function newPatch(gen){const l=S.patches[0],m=l&&/(\d+)\.(\d+)/.exec(l.v||''),notes=gen?diffState():[];
 PE={id:null,gen,v:m?m[1]+'.'+(+m[2]+1):'1.0',date:new Date().toISOString().slice(0,10),title:gen?autoTitle(notes):'',sum:gen?autoSummary(notes):'',notes};patchModal()}
const prowsHTML=()=>PE.notes.map((n,i)=>`<div class="prow"><select class="pt" data-i="${i}">${Object.entries(PT).map(([k,v])=>`<option value="${k}" ${k==n.t?'selected':''}>${v}</option>`).join('')}</select><input class="px" data-i="${i}" maxlength="200" value="${esc(n.x)}"><button data-a="pdel" data-v="${i}" aria-label="Remover linha">×</button></div>`).join('')||'<span class="mu">Sem linhas.</span>';
function patchModal(){modal(`<div class="fm"><h2>${PE.id?'Editar patch':'Novo patch'}</h2>
 <div class="g2"><label><span>Versão</span><input id="pe_v" maxlength="12" value="${esc(PE.v)}"></label><label><span>Data</span><input type="date" id="pe_d" value="${esc(PE.date)}"></label></div>
 <label><span>Título (opcional)</span><input id="pe_t" maxlength="80" value="${esc(PE.title)}"></label>
 <label><span>Resumo automático (sugestão do site; edite à vontade)</span><textarea id="pe_s" rows="3">${esc(PE.sum||'')}</textarea></label>
 <div id="prows" class="xl">${prowsHTML()}</div>
 <div class="row"><button data-a="padd">+ Adicionar linha</button><button data-a="psug">Sugerir resumo de novo</button><button class="pri" data-a="psave">Salvar patch</button><button data-a="pcancel">Cancelar</button></div></div>`)}
const readPE=()=>{PE.v=$('#pe_v').value.trim();PE.date=$('#pe_d').value;PE.title=$('#pe_t').value.trim();PE.sum=$('#pe_s').value.trim()};
function removeCards(ids){ids=new Set(ids);S.cards=S.cards.filter(c=>!ids.has(c.id));
 Object.entries(S.decks).forEach(([k,d])=>{const m=d.main.length+d.extra.length;d.main=d.main.filter(x=>!ids.has(x));d.extra=d.extra.filter(x=>!ids.has(x));if(d.main.length+d.extra.length!=m)(S.mod=S.mod||{})[k]=1});
 if(S.rev&&S.rev.items)ids.forEach(id=>delete S.rev.items[id]);(S.boxes||[]).forEach(b=>b.cards=b.cards.filter(e=>!ids.has(e.id)));if(S.inv)ids.forEach(id=>delete S.inv[id]);S.chars.forEach(c=>{if(ids.has(c.favId)){c.favId='';c.fav=''}})}
function clearPageSearch(){clearTimeout(sTm);if(sAb)sAb.abort();sAb=null;sId++;lib.q='';lib.e='';lib.t='';lib.onlyFav=false;lib.f=dflt();lib.list=[];lib.more=false;lib.msg='';lib.busy=false;lib.showAllCus=false;lib.fo=false;lib.selMode=false;SELC.clear();blq=''}

/* ---------- ações ---------- */
const ACT={
 boxopen:v=>{boxId=v;render();scrollTo(0,0)},boxback:()=>{boxId=null;render()},
 boxnew:()=>{if(!DM)return;bxTab='sel';bx=newBoxDraft();bxMin=false;forgetMinimized('box');bxQ='';bxEffect='';bxArch='';bxType='';bxAttr='';bxRace='';render()},
 boxedit:v=>{if(!DM)return;bxTab='sel';bx=JSON.parse(JSON.stringify(boxes().find(b=>b.id==v)));bx.cardsPerPack=Math.max(1,Math.min(100,Math.floor(Number(bx.cardsPerPack)||5)));bx.guaranteeEvery=Math.max(1,Math.min(1000,Math.floor(Number(bx.guaranteeEvery)||50)));bxMin=false;forgetMinimized('box');bxQ='';bxEffect='';bxArch='';bxType='';bxAttr='';bxRace='';render()},
 boxcancel:()=>{if(!bx)return;if(!confirm('Cancelar agora vai descartar as alterações desta box. Deseja continuar?'))return;if(!confirm('Confirma novamente que deseja descartar todas as alterações da box?'))return;bx=null;bxMin=false;forgetMinimized('box');render()},
 boxmin:()=>{if(!bx)return;bxMin=true;rememberMinimized('box');render()},
 boxrestore:()=>{if(!bx)return;bxMin=false;forgetMinimized('box');view='box';render()},
 boxsave:()=>{if(!DM||!bx)return;bx.name=bx.name.trim();if(!bx.name)return toast('Dê um nome à box.');if(!bx.id){bx.id=uid('bx');boxes().push(bx)}else boxes()[boxes().findIndex(b=>b.id==bx.id)]=bx;boxId=bx.id;bx=null;bxMin=false;forgetMinimized('box');save();render();toast('Box salva. Use Dados > Baixar dados para publicar.')},
 boxdel:v=>{if(!DM||!confirm('Excluir esta box? Cartas já obtidas continuam nos inventários.'))return;S.boxes=boxes().filter(b=>b.id!=v);boxId=null;save();render()},
 bxsrc:v=>{bxSrc=v;render()},
 bxtab:v=>{bxTab=v;$('.bxed').className='bxed tab-'+v;$$('.bxtabs button').forEach(b=>b.classList.toggle('on',b.dataset.v==v))},
 bxfilt:()=>{bxFilt=!bxFilt;render()},
 bxclear:()=>{bxEffect=bxArch=bxType=bxAttr=bxRace='';render()},
 bxinfo:v=>{const c=bxHits[+v];if(!c)return;if(!c.custom&&!getCard(c.id))S.cache[c.id]=c;showCard(String(c.id))},
 bxmr:v=>{const[id,r]=v.split('|'),c=getCard(id);if(!bx||!c)return;const e=bx.cards.find(x=>x.id==id),other=boxRarityNotice(id,bx.id);if(e)e.r=r;else bx.cards.push({id:String(id),r,c:slim(c)});bxDraw();bxHitsDraw();paintBoxModal(id);toast(c.name+' na box como '+r+'.'+(other?' Em outra box: '+other+'.':''))},
 bxmrm:id=>{if(!bx)return;bx.cards=bx.cards.filter(e=>e.id!=id);bxDraw();bxHitsDraw();paintBoxModal(id)},
 bxadd:v=>{const c=bxHits[+v];if(!bx||!c)return;if(bx.cards.some(e=>e.id==c.id))return toast('Essa carta já está na box.');const r=RATE[c.rarity]||c.rarity=='G'?c.rarity:'N',other=boxRarityNotice(c.id,bx.id);bx.cards.push({id:String(c.id),r,c:slim(c)});bxDraw();bxHitsDraw();toast(c.name+' adicionada como '+r+'.'+(other?' Em outra box: '+other+'.':''))},
 bxpickr:v=>{const[i,r]=v.split('|'),c=bxHits[+i];if(!bx||!c)return;const e=bx.cards.find(x=>x.id==c.id),other=boxRarityNotice(c.id,bx.id);if(e)e.r=r;else bx.cards.push({id:String(c.id),r,c:slim(c)});bxDraw();bxHitsDraw();if(other)toast('Esta carta está em outra box com raridade '+other+'.')},
 bxr:v=>{const[id,r]=v.split('|'),e=bx&&bx.cards.find(x=>x.id==id);if(e){e.r=r;bxDraw();bxHitsDraw()}},
 boxr:v=>{if(!DM)return;const[id,r]=v.split('|'),e=boxes().find(b=>b.id==boxId)?.cards.find(x=>x.id==id);if(e){e.r=r;save();const y=scrollY;render();scrollTo(0,y)}},
 bxrm:v=>{bx.cards=bx.cards.filter(e=>e.id!=v);bxDraw();bxHitsDraw()},
 pack:async v=>{const[id,q]=String(v||'').split('|');await openPack(id,q?Number(q):Number($('#pack-count')?.value)||1);if(view=='box'&&!bx){const y=scrollY,n=$('#pack-count')?.value;render();if(n&&$('#pack-count'))$('#pack-count').value=n;scrollTo(0,y)}},
 pack10:v=>openPack(v,10),packagain:v=>openPack(v,Number($('#pack-again-count')?.value)||1),packreset:v=>resetPackProgress(v),packsummary:()=>{const batch=$('.pack-batches'),summary=$('.pack-summary'),button=$('[data-a=packsummary]');if(!batch||!summary)return;const show=summary.hidden;summary.hidden=!show;batch.hidden=show;if(button)button.textContent=show?'Ver pacotes':'Resumo'},packhistory:()=>showPackHistory(),packhistoryclear:async()=>{const target=DM?S:P;if(!(target.packHistory||[]).length)return;if(!confirm('Apagar todo o histórico de pacotes?'))return;target.packHistory=[];try{await doSave()}catch{return toast('Não foi possível salvar a alteração.')}showPackHistory();toast('Histórico de pacotes apagado.')},goinv:()=>{ACT.close();ACT.nav('inv')},
 packcard:v=>{const c=getCard(v),panel=$('#mbody .pack-summary-info');if(c&&panel){panel.innerHTML=hpHTML(c);hydrate()}},
 invr:v=>{invR=v;render()},invfiltersclear:()=>{invQ='';invR='';invF={e:'',t:'',attr:'',race:'',arch:'',lmin:'',lmax:'',amin:'',amax:'',dmin:'',dmax:'',sort:'name',dir:'asc',fav:false};render()},
 invrm:v=>{const o=S.inv?.[v];if(!o)return;if(o.n>10){const c=getCard(v);modal(`<div class="inv-remove-modal"><h2>Remover cópias</h2><p>Quantas cópias de <b>${esc(c?.name||'esta carta')}</b> deseja remover?</p><label><span>Quantidade (1–${o.n})</span><input id="invRemoveCount" type="number" min="1" max="${o.n}" step="1" value="1" inputmode="numeric"></label><div class="row"><button class="pri" data-a="invremoveconfirm" data-v="${esc(v)}">Remover cópias</button><button data-a="close">Cancelar</button></div></div>`);return}removeInventoryCopies(v,1)},
 invremoveconfirm:v=>{const o=S.inv?.[v],n=Number($('#invRemoveCount')?.value);if(!o)return;if(!Number.isInteger(n)||n<1||n>o.n)return toast(`Escolha um número entre 1 e ${o.n}.`);ACT.close();removeInventoryCopies(v,n)},
 invdetailremove:v=>{const o=S.inv?.[v];if(!o)return toast('Esta carta não está no inventário.');const c=getCard(v);modal(`<div class="inv-remove-modal"><h2>Remover do inventário</h2><p>Quantas cópias de <b>${esc(c?.name||'esta carta')}</b> deseja remover?</p><label><span>Quantidade (1–${o.n})</span><input id="invRemoveCount" type="number" min="1" max="${o.n}" step="1" value="1" inputmode="numeric"></label><div class="row"><button class="pri" data-a="invremoveconfirm" data-v="${esc(v)}">Remover cópias</button><button data-a="close">Cancelar</button></div></div>`)},
  invundo:()=>{invUndoOpen=!invUndoOpen;if(invUndoOpen){invUndoMin=false;invAdd=false;invMin=false;forgetMinimized('inv')}else forgetMinimized('undo');render()},
  invundomin:()=>{if(invUndoOpen){invUndoMin=true;rememberMinimized('undo');render()}},
  invundoexpand:()=>{view='inv';invUndoOpen=true;invUndoMin=false;forgetMinimized('undo');render()},
  invundoclose:()=>{invUndoOpen=false;invUndoMin=false;forgetMinimized('undo');render()},
  invrestore:v=>{const g=invHistoryGroups()[+v];if(!g)return;modal(`<div class="fm"><h2>Desfazer remoção</h2><p>Quantas cópias de <b>${esc((getCard(g.id)||g.e.c)?.name||'carta')}</b> deseja restaurar? Há ${g.count} no histórico.</p><label><span>Número de cópias</span><input id="invrqty" type="number" min="1" max="${g.count}" step="1" value="${g.count}"></label><div class="row"><button class="pri" data-a="invrestoreconfirm" data-v="${v}">Restaurar cópias</button><button data-a="close">Cancelar</button></div></div>`)},
  invrestoreconfirm:v=>{const g=invHistoryGroups()[+v];if(!g)return;const n=Number($('#invrqty')?.value);if(!Number.isInteger(n)||n<1||n>g.count)return toast(`Escolha entre 1 e ${g.count} cópias.`);const inv=invMap(),r=g.e.r||'N';if(inv[g.id]){inv[g.id].n+=n;inv[g.id].rarityCounts=inv[g.id].rarityCounts||{};inv[g.id].rarityCounts[r]=(inv[g.id].rarityCounts[r]||0)+n}else inv[g.id]={...g.e,n,rarityCounts:{[r]:n}};const remove=new Set(g.indices.slice(-n));invUndo=invUndo.filter((_,i)=>!remove.has(i));save();ACT.close();render()},
  invclear:()=>{if(!invUndo.length)return;invUndo=[];invUndoOpen=false;invUndoMin=false;render()},
  invadd:()=>{invUndoOpen=false;invUndoMin=false;forgetMinimized('undo');if(invAdd){invAdd=false;invMin=false;forgetMinimized('inv')}else{invAdd=true;invMin=false;clearPageSearch()}render();if(invAdd)scrollTo(0,0)},
 invmin:()=>{if(invAdd){invMin=true;rememberMinimized('inv');render()}},
 invexpand:()=>{view='inv';invAdd=true;invMin=false;forgetMinimized('inv');render()},
 invclose:()=>{invAdd=false;invMin=false;forgetMinimized('inv');render()},
 invqty:v=>{const i=String(v).lastIndexOf('|'),id=String(v).slice(0,i),step=Number(String(v).slice(i+1)),c=getCard(id),input=$$('[data-inv-qty]').find(x=>x.dataset.invQty==id);if(i<0||!c||!input)return;const target=Math.max(0,Math.min(999,(Number(input.value)||0)+(step>0?1:-1)));input.value=String(target);setInvCopies(id,target,invAddChoice(id,c))},
 invaddrar:v=>{const i=String(v).lastIndexOf('|'),id=String(v).slice(0,i),r=String(v).slice(i+1),c=getCard(id);if(i<0||!c||!RATE[r])return;invAddChoices[id]={...(invAddChoices[id]||{}),r};const tileEl=$$('.tile').find(x=>x.querySelector('[data-inv-qty]')?.dataset.invQty==id);tileEl?.querySelectorAll('.rarsel button[data-a="invaddrar"]').forEach(b=>{const on=b.dataset.v.endsWith('|'+r);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))})},
 invbackup:()=>downloadInventoryBackup(),
 invimport:()=>pickInventoryBackup(),
 invdel:v=>{const o=S.inv?.[v];if(!o)return;const c=getCard(v);removeInvRarity(o);if(--o.n<=0){if(o.c)S.cache[v]=o.c;delete S.inv[v]}save();invBtns(v);if(c)toast(c.name+' retirada do inventário.')},
 menu:()=>{const h=$('header'),open=h.classList.toggle('menuopen'),b=$('#menutoggle');b?.setAttribute('aria-expanded',String(open));b?.setAttribute('aria-label',open?'Fechar menu':'Abrir menu')},
 pnopen:(v,b)=>pnOpen(v,b),pnbox:v=>{ACT.close();boxId=v;view='box';render();scrollTo(0,0)},
 closemenu:()=>{const h=$('header');h.classList.remove('menuopen');$('#menutoggle')?.setAttribute('aria-expanded','false');$('#menutoggle')?.setAttribute('aria-label','Abrir menu')},
 home:()=>{if(invAdd&&!invMin){invAdd=false;forgetMinimized('inv')}if(invUndoOpen&&!invUndoMin){invUndoOpen=false;forgetMinimized('undo')}clearPageSearch();ACT.closemenu();closeProfile();if(dr)dmin=true;dr=!!dmin;if(dmin)rememberMinimized('deck');deckMode='list';view='home';render()},
 homefeature:v=>{if(!DM)return;S.homeFeatured=Array.isArray(S.homeFeatured)?S.homeFeatured:[];S.homeFeatured.includes(String(v))?S.homeFeatured=S.homeFeatured.filter(x=>x!=v):S.homeFeatured.unshift(String(v));S.homeFeatured=S.homeFeatured.slice(0,8);save();render()},
 homecardsearch:()=>homeFeatureSearch(),
 homeaddfeature:()=>{if(!DM)return;const c=homeFeatureHits[Number($('#homeCardPick')?.value)];if(!c)return toast('Busque e selecione uma carta.');if(!c.custom)S.cache[c.id]=inf(c);S.homeFeatured=Array.isArray(S.homeFeatured)?S.homeFeatured:[];S.homeFeatured=[String(c.id),...S.homeFeatured.filter(x=>x!=c.id)].slice(0,8);save();render();toast('Carta adicionada aos destaques.')},
 homeduelistadd:()=>{if(!DM)return;const name=$('#homeDuelistName')?.value.trim(),charId=$('#homeDuelistChar')?.value,deckId=$('#homeDuelistDeck')?.value,deckName=$('#homeDuelistDeckName')?.value.trim()||'';if(!name||!charId||!deckId)return toast('Preencha o nome, personagem e deck.');S.homeDuelists=Array.isArray(S.homeDuelists)?S.homeDuelists:[];S.homeDuelists.unshift({id:uid('duelist'),name,charId,deckId,deckName});save();render();toast('Duelista adicionado aos destaques.')},
 homeduelistremove:v=>{if(!DM)return;S.homeDuelists=(S.homeDuelists||[]).filter(d=>d.id!=v);save();render()},
 homebanneredit:()=>bannerEditorModal(),
 homebannerremove:()=>{if(!DM)return;S.homeBanner='';S.homeBannerX=50;S.homeBannerY=50;save();ACT.close();render();toast('Imagem do banner removida.')},
 nav:v=>{if(v=='make'&&!DM)return toast('Apenas o mestre pode criar cartas.');if(invAdd&&!invMin){invAdd=false;forgetMinimized('inv')}if(invUndoOpen&&!invUndoMin){invUndoOpen=false;forgetMinimized('undo')}clearPageSearch();ACT.closemenu();if(v=='decks'&&view!='decks')deckMode='list';view=v;if(dr)dmin=true;dr=!!dmin;if(dmin)rememberMinimized('deck');closeProfile();render()},
 decklist:()=>{deckMode='list';dr=!!dmin;view='decks';render()},
 mkdeck:createDeck,
 createdeck:v=>{const c=S.chars.find(x=>x.id==v);if(c)startDeckFor(c)},
 gomy:()=>{const m=getMyChar();if(!m)return;const c=S.chars.find(x=>x.id==m.id);if(!c)return toast('Seu personagem não foi encontrado.');S.sel=c.id;view='decks';deckMode='edit';dr=!!dmin;closeProfile();render()},
 unlock:v=>{const[id,after]=String(v||'').split('|');unlockModal(id,after)},
 dounlock:async v=>{const[id,after]=String(v||'').split('|'),c=S.chars.find(x=>x.id==id),pw=($('#upw')?.value||''),saveMy=!!$('#umy')?.checked;
  if(!c)return;if(!(await checkPw(c,pw)))return toast('Senha incorreta.');
  UNL.add(accessKey(c));saveUnl();if(saveMy)setMyChar(c,true);ACT.close();toast('Acesso liberado: '+c.name);
  if(after=='deck'){S.sel=c.id;view='decks';deckMode='edit';closeProfile();render()}
  else if(after=='createdeck'){startDeckFor(c)}
  else if(after=='expdeck'){exportDeck(c.id)}
  else if(after=='sheet'){render();openProfile(c.id)}
  else render()},
 setMy:v=>{const c=S.chars.find(x=>x.id==v);if(!c||!isUnlocked(c))return;setMyChar(c,true);toast(c.name+' salvo como Meu personagem.');const openId=$('#pov .fc.big')&&c.id;render();if(openId)openProfile(openId)},
 clrMy:()=>{setMyChar(null,false);toast('Meu personagem removido.');render()},
 expdeck:v=>exportDeck(v),
 expdeckpick:exportDeckModal,
 impdeck:v=>{if(!v)return importDeckModal();const c=S.chars.find(x=>x.id==v);if(!c)return;if(!isUnlocked(c))return unlockModal(v,'deck');impDeckTarget=v;$('#impdeckf').click()},
 dosearch:()=>{clearTimeout(sTm);search(false)},
 clrhist:()=>{HIST=[];saveHist();drawRes();toast('Histórico limpo.')},
 allcus:()=>{lib.showAllCus=!lib.showAllCus;drawRes()},
 drawer:()=>{const c=cur();if(!c||!isUnlocked(c))return unlockModal(c&&c.id,'deck');if(!dr&&!DF())return fmtModal('open');dr=!dr;dmin=false;forgetMinimized('deck');render()},
 minDrawer:()=>{if(!dr)return;if(dmin){view='decks';deckMode='edit';dr=true;dmin=false;forgetMinimized('deck')}else{dmin=true;dr=true;rememberMinimized('deck')}render()},
 togglepw:v=>{const input=$('#'+v);if(!input)return;input.type=input.type=='password'?'text':'password';const shown=input.type=='text',button=$$('.password-toggle').find(b=>b.dataset.v==v);if(button){button.innerHTML=passwordIcon(shown);button.setAttribute('aria-label',shown?'Ocultar senha':'Mostrar senha');button.setAttribute('aria-pressed',String(shown))}},
 copyqty:v=>{const q=Math.max(1,Math.min(3,Number(v)||1));copyQty=q;$$('.copy-choice').forEach(b=>{const on=Number(b.dataset.v)==q;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))})},
 rmqty:v=>{const q=Math.max(1,Math.min(3,Number(v)||1));removeQty=q;$$('.remove-choice').forEach(b=>{const on=Number(b.dataset.v)==q;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))})},
 favfilter:()=>{lib.onlyFav=!lib.onlyFav;lib.list=[];lib.more=false;lib.msg='';syncFavFilterUI();if(lib.src!='off')drawRes();else search(false)},
 togglefav:v=>{const id=String(v),card=getCard(id),linked=S.chars.some(c=>String(c.favId||'')==id||(!c.favId&&card&&String(c.fav||'').trim().toLowerCase()==String(card.name).toLowerCase()));if(isFav(id)&&linked)return toast('A carta favorita de um personagem permanece nos favoritos.');if(isFav(id))FAVS.delete(id);else FAVS.add(id);saveFavs();$$('.favorite-star').filter(b=>String(b.dataset.v)==id).forEach(b=>{const on=isFav(id);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'Remover dos favoritos':'Adicionar aos favoritos');b.title=on?'Remover dos favoritos':'Favoritar carta';b.innerHTML=favStar(on)});if(lib.onlyFav){lib.list=[];lib.more=false;lib.src!='off'?drawRes():search(false)}},
 setfmt:v=>{const ch=cur();if(!ch||!isUnlocked(ch))return;deckOf(ch.id).fmt=v;(S.mod=S.mod||{})[ch.id]=1;save();ACT.close();const p=pendAct;pendAct=null;if(p=='open'){dr=true;dmin=false}render();if(p&&p!='open')addCard(p)},
 save:()=>{const c=view=='decks'&&deckMode=='edit'?cur():null,d=c&&isUnlocked(c)?deckOf(c.id):null;if(d){const errors=deckErrors(c,d);if(errors.length)return toast(errors[0]);(S.mod=S.mod||{})[c.id]=1}return doSave().then(()=>toast(d&&d.main.length<40?`Rascunho salvo. Aviso: faltam ${40-d.main.length} cartas para o mínimo.`:'Salvo às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))).catch(()=>toast('Não foi possível salvar.'))},
 savedeck:()=>{const c=cur();if(!c||!isUnlocked(c))return;const d=deckOf(c.id),errors=deckErrors(c,d);if(errors.length)return toast(errors[0]);(S.mod=S.mod||{})[c.id]=1;doSave().then(()=>toast(d.main.length<40?`Rascunho salvo. Aviso: faltam ${40-d.main.length} cartas para o mínimo.`:'Deck salvo dentro das regras.')).catch(()=>toast('Não foi possível salvar o deck.'))},
 fichainfo:()=>fichaInfo(),
 fichahelp:()=>fichaHelp(),
 ficharoll:()=>fichaRoll(),
 saveficha:()=>{const c=cur();if(!canEditGameSheet(c))return;const baseline=gameSheetOf(c);doSave().then(()=>{setSheetBaseline(c,baseline);render();toast('Ficha salva.')}).catch(()=>toast('Não foi possível salvar a ficha.'))},
 freset:()=>{const c=cur();if(!canEditGameSheet(c))return;modal(`<div class="fm"><h2>Resetar ficha</h2><p>Voltar ${esc(c.name)} aos valores originais da ficha? Status voltam a 1, perícias a 0 e campos adicionais ficam vazios.</p><div class="row"><button class="dng" data-a="fresetconfirm">Resetar ficha</button><button data-a="close">Cancelar</button></div></div>`)},
 fresetconfirm:async()=>{const c=cur();if(!canEditGameSheet(c))return;saveGameSheet(c,newGameSheet());ACT.close();await doSave().catch(()=>{});render();toast('Ficha restaurada aos valores originais.')},
 clonechar:()=>cloneFichaChar(cur()),
 faddskill:()=>{const c=cur(),id=$('#fichaskilladd')?.value;if(!canEditGameSheet(c))return;if(!id)return toast('Escolha uma perícia.');const d=gameSheetOf(c);d.skills[id]=1;saveGameSheet(c,d);render()},
 faddability:()=>{const c=cur();if(!canEditGameSheet(c))return;const d=gameSheetOf(c);d.abilities.push('');saveGameSheet(c,d);render();document.querySelector('[data-fability="'+(d.abilities.length-1)+'"]')?.focus()},
 fdelability:v=>{const c=cur();if(!canEditGameSheet(c))return;const d=gameSheetOf(c);d.abilities.splice(+v,1);saveGameSheet(c,d);render()},
 blf:v=>{blf=v;BL_OPEN[0]=BL_OPEN[1]=BL_OPEN[2]=false;render()},
 blv:v=>{blv=v;render()},
 shadd:v=>{if(!DM)return;const c=S.chars.find(x=>x.id==v)||cur();if(!c)return;(c.sheet=c.sheet||[]).push({k:'',v:''});save();const el=$('#shr-'+c.id);if(el)el.innerHTML=sheetFieldsHTML(c,true)},
 shdel:v=>{if(!DM)return;const[id,i]=String(v).split('|'),c=S.chars.find(x=>x.id==id)||cur();if(!c||!c.sheet)return;c.sheet.splice(+i,1);save();const el=$('#shr-'+c.id);if(el)el.innerHTML=sheetFieldsHTML(c,true)},
 pgen:()=>{if(!DM)return;if(!S.base){if(confirm('Ainda não há um ponto de partida para comparar.\n\nOK: listar todo o conteúdo atual como novidade.\nCancelar: apenas marcar o estado atual como ponto de partida (o primeiro patch listará só o que mudar depois).')){S.base={cards:{},chars:{},rev:{}}}else{S.base=snapState();save();render();return toast('Ponto de partida salvo.')}}
  if(!diffState().length)return toast('Nenhuma mudança desde o último patch.');newPatch(true)},
 pnew:()=>{if(DM)newPatch(false)},
 psug:()=>{readPE();PE.sum=autoSummary(PE.notes);if(!PE.title)PE.title=autoTitle(PE.notes);$('#pe_s').value=PE.sum;$('#pe_t').value=PE.title},
 pedit:v=>{if(!DM)return;PE=JSON.parse(JSON.stringify(S.patches.find(p=>p.id==v)));patchModal()},
 pdelp:v=>{if(DM&&confirm('Excluir este patch?')){S.patches=S.patches.filter(p=>p.id!=v);save();render()}},
 padd:()=>{readPE();PE.notes.push({t:'misc',x:''});$('#prows').innerHTML=prowsHTML()},
 pdel:v=>{readPE();PE.notes.splice(+v,1);$('#prows').innerHTML=prowsHTML()},
 pcancel:()=>{PE=null;ACT.close()},
 psave:()=>{if(!DM||!PE)return;readPE();PE.notes=PE.notes.filter(n=>n.x.trim()).map(({t,x})=>({t,x}));if(!PE.notes.length)return toast('Adicione pelo menos uma linha.');if(!PE.v)return toast('Informe a versão.');
  const gen=PE.gen;delete PE.gen;if(PE.id){S.patches[S.patches.findIndex(p=>p.id==PE.id)]=PE}else{PE.id=uid('pt');S.patches.unshift(PE);localStorage.setItem('ygo-seen',PE.id)}
  if(gen){S.base=snapState();S.pendBL=[]}PE=null;save();ACT.close();render();toast('Patch salvo. Use Dados > Baixar dados para publicar.')},
 selmode:()=>{if(!DM)return;lib.selMode=!lib.selMode;SELC.clear();render()},
 selall:()=>{if(!DM)return;S.cards.filter(matchF).forEach(c=>SELC.add(c.id));drawRes();const n=$('#seln');if(n)n.textContent=SELC.size},
 delsel:()=>{if(!DM)return;if(!SELC.size)return toast('Nenhuma carta selecionada.');const n=SELC.size;if(!confirm('Excluir '+n+' carta(s) e removê-las dos decks?'))return;removeCards([...SELC]);SELC.clear();lib.selMode=false;save();render();toast(n+' carta(s) excluída(s).')},
 retryban:()=>{delete BL[bltab()];loadBan()},
 setlim:v=>{const[id,n]=v.split('|'),c=getCard(id);if(!c||!DM)return;S.rev=S.rev&&typeof S.rev=='object'?S.rev:{items:{}};S.rev.items=S.rev.items&&typeof S.rev.items=='object'?S.rev.items:{};if(+n>=3)delete S.rev.items[id];else S.rev.items[id]={lim:+n,c:slim(c)};save();revRefresh()},
 expdb:async()=>{toast('Preparando a base de cartas…');try{const db=await loadDB(),rec=await kv.get('DB').catch(()=>null);
  const ok=await saveFile(new Blob([JSON.stringify({ver:(rec&&rec.ver)||'',cards:db})],{type:'application/json'}),'cartas.json','Base de cartas JSON','.json','application/json');
  if(ok)toast('cartas.json salvo.')}catch(e){toast('Falha: '+e.message)}},
 dm:()=>{try{sessionStorage.setItem('ygo-mode-return',view)}catch{}localStorage.setItem('ygo-dm',DM?'0':'1');location.reload()},
 sel:v=>{const c=S.chars.find(x=>x.id==v);S.sel=v;dr=!!dmin;save();render();if(c&&!isUnlocked(c))unlockModal(v,'deck')},
 gal:v=>{const[id,op]=v.split('|'),c=S.chars.find(x=>x.id==id);if(!c||!(c.imgs||[]).length)return;const n=c.imgs.length,i=op[0]=='='?+op.slice(1):((c.i||0)+ +op+n)%n;c.i=i;save();
  $$('.gal[data-c="'+id+'"]').forEach(g=>{const im=g.querySelector('img.port');if(im)im.src=imgUrl(c.imgs[i]);g.querySelectorAll('.dots i').forEach((d,j)=>d.classList.toggle('on',j==i))});
  $$('.ths[data-c="'+id+'"] img').forEach((t,j)=>t.classList.toggle('on',j==i))},
 flip:v=>openProfile(v),pclose:closeProfile,
 pflip:()=>{const f=$('#pov .fc');if(f)f.classList.toggle('open')},
 ack:()=>{const c=cur();if(!c||!isUnlocked(c))return;const d=deckOf(c.id);d.snapFmt=d.fmt;d.snap={};[...new Set([...d.main,...d.extra])].forEach(id=>{const k=getCard(id);if(k)d.snap[id]={lim:banLimF(k,d.fmt),desc:k.desc||''}});(S.mod=S.mod||{})[c.id]=1;save();drawDeck();toast('Deck marcado como revisado.')},
 fixdeck:()=>{const c=cur();if(!c||!isUnlocked(c))return;const d=deckOf(c.id),{ill}=deckIssues(c);for(const{k,n,lim}of ill){let rm=n-lim;for(const z of['main','extra'])for(let i=d[z].length-1;i>=0&&rm>0;i--)if(d[z][i]==k.id){d[z].splice(i,1);rm--}}(S.mod=S.mod||{})[c.id]=1;save();drawDeck();toast('Cópias em excesso removidas.')},
 card:(v,b)=>{if(b&&selOn()){const t=b.closest('.tile');SELC.has(v)?SELC.delete(v):SELC.add(v);t.classList.toggle('on');t.querySelector('.ck').classList.toggle('on');$('#seln').textContent=SELC.size;return}showCard(v)},
 close:()=>{$('#modal').classList.remove('on','minimized');renderMinimizedDock()},
 minmodal:()=>{const body=$('#mbody'),html=body.innerHTML,label=body.querySelector('h2')?.textContent?.trim()||'Janela',key=body.dataset.modalKey||'',id=uid('mw');minimizedWindows.push({id,label,html,key});rememberMinimized('win:'+id);$('#modal').classList.remove('on','minimized');renderMinimizedDock()},
 restoremodal:v=>{const id=v||String(minDockActive).slice(4),w=minimizedWindows.find(x=>x.id==id);if(!w)return;minimizedWindows=minimizedWindows.filter(x=>x.id!=id);forgetMinimized('win:'+id);$('#mbody').innerHTML=w.html;if(w.key)$('#mbody').dataset.modalKey=w.key;else delete $('#mbody').dataset.modalKey;$('#mbody').classList.toggle('pack-modal',!!$('#mbody .pack'));$('#modal').classList.remove('minimized');$('#modal').classList.add('on');hydrate();renderMinimizedDock()},
 mindockstep:v=>{const a=minDockItems();if(a.length){let i=a.findIndex(x=>x.id==minDockActive);minDockActive=a[(i+(Number(v)<0?-1:1)+a.length)%a.length].id;renderMinimizedDock()}},
 mindockexpand:()=>{const id=minDockActive;if(id.startsWith('win:'))ACT.restoremodal(id.slice(4));else if(id=='deck')ACT.minDrawer();else if(id=='inv')ACT.invexpand();else if(id=='undo')ACT.invundoexpand();else if(id=='box')ACT.boxrestore()},
 mindockclose:()=>{const id=minDockActive;if(id.startsWith('win:')){minimizedWindows=minimizedWindows.filter(x=>'win:'+x.id!=id);forgetMinimized(id);renderMinimizedDock()}else if(id=='deck')ACT.drawer();else if(id=='inv')ACT.invclose();else if(id=='undo')ACT.invundoclose();else if(id=='box')ACT.boxcancel()},
 add:v=>addCard(v,copyQty),
 rm:v=>rmCard(v,false,removeQty),
 clear:()=>{const c=cur();if(!c||!isUnlocked(c))return;if(confirm('Limpar o deck inteiro?')){const f=deckOf(c.id).fmt;S.decks[c.id]={main:[],extra:[],fmt:f};(S.mod=S.mod||{})[c.id]=1;save();render()}},
 src:v=>{lib.src=v;lib.showAllCus=false;render();($('#q')||{focus(){}}).focus()},
 clrf:()=>{lib.q='';lib.e='';lib.t='';lib.onlyFav=false;lib.f=dflt();lib.list=[];lib.more=false;lib.msg='';lib.showAllCus=false;render()},
 more:()=>search(true),
 newch:()=>{editChar()},
 edch:v=>{if(!DM&&!P.chars.some(c=>c.id==v))return toast('Você só pode editar os personagens que criou neste navegador.');closeProfile();editChar(v)},
 opendeck:v=>{const c=S.chars.find(x=>x.id==v);if(!c)return;closeProfile();ACT.close();if(!isUnlocked(c))return unlockModal(v,'deck');S.sel=v;save();view='decks';deckMode='edit';dr=!!dmin;render()},
 rmimg:v=>{ed.imgs.splice(+v,1);thumbs()},
 favpick:v=>{const c=SUG[+v];if(!c)return;ed.fav=c.name;ed.favId=c.id;if(!c.custom)S.cache[c.id]=c;$('#cfav').value=c.name;$('#favs').innerHTML='';favPrev()},
 favclr:()=>{ed.fav='';ed.favId='';$('#cfav').value='';favPrev()},
 savech:async()=>{const v=i=>$('#'+i).value.trim(),clonedDeck=ed.cloneDeck?JSON.parse(JSON.stringify(ed.cloneDeck)):null;Object.assign(ed,{name:v('cn'),age:v('cg'),nick:v('ct'),arch:v('ca'),phrase:v('cp'),lore:$('#cl').value});delete ed.title;delete ed.favImg;
  const fav=v('cfav');if(fav!==ed.fav){ed.fav=fav;ed.favId=''}if(fav&&!ed.favId){const key=fav.toLowerCase(),known=S.cards.find(x=>x.name.toLowerCase()==key)||Object.values(S.cache).find(x=>x.name.toLowerCase()==key);if(known)ed.favId=known.id}if(ed.favId)setFav(ed.favId);if(!ed.name)return toast('Dê um nome ao personagem.');
  const isNew=!ed.id||!S.chars.some(c=>c.id==ed.id),npw=($('#cpw')?.value||'').trim();if(DM&&!ed.pwHash&&!npw)return toast('Defina uma senha para este personagem fixo.');
  if(isNew&&!ed.id)ed.id=DM?uid('p'):uid('player');if(DM){try{if(npw)ed.pwHash=await hashPw(ed.id,npw)}catch(e){return toast('Não foi possível validar a senha. Tente novamente.')}if(!ed.pwHash)return toast('Defina uma senha para este personagem fixo.');delete ed.local}else{ed.local=true;delete ed.pwHash}delete ed.cloneDeck;
  if(DM){if(isNew)S.chars.push(ed);else S.chars[S.chars.findIndex(c=>c.id==ed.id)]=ed;if(clonedDeck){S.decks[ed.id]=clonedDeck;(S.mod=S.mod||{})[ed.id]=1}}else{const i=P.chars.findIndex(c=>c.id==ed.id);if(isNew){P.chars.push(ed);S.chars.push(ed);S.decks[ed.id]=clonedDeck||{main:[],extra:[]};P.decks[ed.id]=JSON.parse(JSON.stringify(S.decks[ed.id]));S.sel=ed.id}else if(i>=0){P.chars[i]=ed;const j=S.chars.findIndex(c=>c.id==ed.id);if(j>=0)S.chars[j]=ed}}
  if(DM)S.sel=clonedDeck?ed.id:(S.sel||ed.id);try{await doSave()}catch(e){return toast('Não foi possível salvar neste navegador. A ficha continua aberta; tente novamente.')}ACT.close();render();lookupFav(ed.id)},
 delch:v=>{const c=S.chars.find(x=>x.id==v);if(!c||(!DM&&!c.local))return toast('Você só pode excluir os personagens que criou neste navegador.');if(confirm('Excluir personagem e deck?')){if(DM)S.chars=S.chars.filter(x=>x.id!=v);else{P.chars=P.chars.filter(x=>x.id!=v);S.chars=S.chars.filter(x=>x.id!=v);delete P.decks[v]}delete S.decks[v];delete S.mod?.[v];if(S.sel==v)S.sel=null;save();ACT.close();render()}},
 savecard:async()=>{if(!DM)return toast('Apenas o mestre pode criar ou editar cartas.');const d=draft;if(!d.name.trim())return toast('Name is required.');if(!d.frame)return toast('Choose a Card Type and a Category.');
  const copy={...d,arrows:[...(d.arrows||[])]};
  if(!d.id){d.id=uid('c');copy.id=d.id;S.cards.push(copy)}else{const i=S.cards.findIndex(c=>c.id==d.id);i<0?S.cards.push(copy):S.cards[i]=copy}
  save();toast('Card saved to the library.');
  if(FSA){const h=await getDir(false);if(h)writeCard(h,d).then(()=>toast('Saved and backed up to your folder.'),()=>{})}},
 edcard:v=>{if(!DM)return toast('Apenas o mestre pode editar cartas.');draft=cardToDraft(S.cards.find(c=>c.id==v));ACT.close();view='make';render()},
 delcard:v=>{if(!DM)return toast('Apenas o mestre pode excluir cartas.');if(confirm('Excluir esta carta e removê-la dos decks?')){removeCards([v]);save();ACT.close();render()}},
 newcard:()=>{if(!DM)return;draft=blank();render()},
 artreset:()=>{draft.ax=0;draft.ay=0;draft.az=1;preview()},
 copytxt:()=>{const d=draft,mon=!ST.includes(d.frame);const t=[d.name,'['+tl(d)+']',mon&&d.frame?`Atributo: ${d.attr} | ${d.frame=='link'?'Link':d.frame=='xyz'?'Rank':'Level'} ${d.level} | ATK/${v_(d.atk)}${d.frame=='link'?'':' DEF/'+v_(d.def)}`:'',d.desc].filter(Boolean).join('\n');navigator.clipboard.writeText(t).then(()=>toast('Text copied.'),()=>toast('Could not copy.'))},
 dlcard:()=>renderCard({...draft},1,'png',false).then(async u=>{await saveFile(dataBlob(u),safeName(draft.name||'card')+'.png','Imagem PNG','.png','image/png')}),
 expcards:expModal,impcards:()=>{if(!DM)return toast('Apenas o mestre pode importar cartas.');impModal()},
 xdir:async()=>{if(!selCards().length)return toast('Select at least one card.');try{await exportTo(await pickDir())}catch(e){if(e.name!='AbortError')toast('Export failed: '+e.message)}},
 xsame:async()=>{const h=await getDir(true);if(!h)return toast('No saved folder yet. Use "Choose folder & export" first.');try{await exportTo(h)}catch(e){toast('Export failed: '+e.message)}},
 xfile:async()=>{const l=selCards();if(!l.length)return toast('Select at least one card.');const cards=[];for(const c of l)cards.push((await cardOut(c)).card);
  const ok=await saveFile(new Blob([JSON.stringify({app:'yugioh-revenant',v:1,cards})],{type:'application/json'}),'revenant-cards.json','Cartas JSON','.json','application/json');
  if(ok){ACT.close();toast(l.length+' card(s) downloaded.')}},
 idir:async()=>{if(!DM)return;try{await importTexts(await readDir(await pickDir()))}catch(e){if(e.name!='AbortError')toast('Import failed: '+e.message)}},
 isame:async()=>{if(!DM)return;const h=await getDir(true);if(!h)return toast('No saved folder yet.');try{await importTexts(await readDir(h))}catch(e){toast('Import failed: '+e.message)}},
 exp:async()=>{toast('Gerando miniaturas e imagens…');const chars=[];for(const c of(DM?S.chars:P.chars)){const{pub,...x}=c;x.imgs=await Promise.all((c.imgs||[]).map(inl));chars.push(x)}
  const cards=[];for(const c of(DM?S.cards:[])){const{pub,thumb,...x}=c;x.art=await inl(c.art);x.thumb=await renderCard(c,TS).catch(()=>'');cards.push(x)}
  const bxs=[];for(const b of(DM?S.boxes||[]:[]))bxs.push({...b,img:await inl(b.img)});const playerState=DM?null:persistPlayer();const decks=DM?S.decks:playerState.decks;const payload={app:'yugioh-revenant',scope:DM?'master':'player',ver:Date.now(),chars,cards,decks,edits:DM?{}:playerState.edits,cache:DM?S.cache:playerState.cache,rev:DM?S.rev:{items:{}},patches:DM?S.patches:[],base:DM?S.base:undefined,blSnap:DM?S.blSnap:undefined,pendBL:DM?S.pendBL:undefined,revInit:DM?S.revInit:undefined,boxes:bxs,homeBanner:DM?await inl(S.homeBanner):undefined,homeBannerX:DM?S.homeBannerX:undefined,homeBannerY:DM?S.homeBannerY:undefined,homeTitle:DM?S.homeTitle:undefined,homeSubtitle:DM?S.homeSubtitle:undefined,homeFeatured:DM?S.homeFeatured:undefined,homeDuelists:DM?S.homeDuelists:undefined,inv:DM?undefined:S.inv,packProgress:DM?S.packProgress:playerState.packProgress,packHistory:DM?S.packHistory:playerState.packHistory,mod:{}};
  const ok=await saveFile(new Blob([JSON.stringify(payload)],{type:'application/json'}),'dados.json','Dados JSON','.json','application/json');
  if(ok){const pn=pendN();toast(pn?'dados.json salvo. Atenção: '+pl(pn,'mudança','mudanças')+' ainda sem patch (aba Patch Notes).':'dados.json salvo.')}},
 resetLocal:async()=>{if(DM)return;if(!confirm('Apagar os personagens e decks criados neste navegador e esquecer os acessos liberados?'))return;for(const c of P.chars)for(const ref of [...(c.imgs||[]),c.favImg].filter(r=>r&&!isUrl(r))){const u=IM.get(ref);if(u)URL.revokeObjectURL(u);IM.delete(ref);await kv.del('img:'+ref).catch(()=>{})}P={chars:[],decks:{},edits:{},sel:null,packProgress:0,packHistory:[]};S.inv={};UNL.clear();sessionStorage.removeItem('ygo-unl');localStorage.removeItem('ygo-mychar');localStorage.removeItem('ygo-favs');await kv.del('P').catch(()=>{});location.reload()},
 imp:()=>$('#impf').click()
};
document.addEventListener('click',e=>{const mm=$('.more');if(mm&&mm.open&&!e.target.closest('.more'))mm.open=false;
 $$('.ms[open]').forEach(m=>{if(!e.target.closest('.ms'))m.open=false});
 const summaryArea=e.target.closest('.pack-summary'),summaryCard=e.target.closest('.pack-summary-card');if(summaryCard){const c=getCard(summaryCard.dataset.v),panel=$('#mbody .pack-summary-info');if(c&&panel){panel.innerHTML=hpHTML(c);hydrate()}return}if(summaryArea&&e.target.closest('[data-a=card]'))return;
 if(e.target.id=='modal'){return $('#mbody').dataset.modalKey?.startsWith('card:')?ACT.minmodal():ACT.close()}
 const openDrawer=$('.drawer:not(.minimized)');if(dr&&!dmin&&!e.target.closest('#modal')&&openDrawer&&!openDrawer.contains(e.target)){dmin=true;dr=true;rememberMinimized('deck');render()}
 const b=e.target.closest('[data-a]');if(b){if(b.closest('.more')&&mm)mm.open=false;ACT[b.dataset.a]?.(b.dataset.v,b)}});
document.addEventListener('input',e=>{const t=e.target,id=t.id;
 if(id=='bxn'){bx.name=t.value}
 else if(id=='bx-cards-per-pack'&&bx){bx.cardsPerPack=Math.max(1,Math.min(100,Math.floor(Number(t.value)||1)))}
 else if(id=='bx-guarantee-every'&&bx){bx.guaranteeEvery=Math.max(1,Math.min(1000,Math.floor(Number(t.value)||1)))}
 else if(id=='bxq'){bxQ=t.value;clearTimeout(bxSearch.t);bxSearch.t=setTimeout(bxSearch,250)}
 else if(id=='bx-effect'){bxEffect=t.value;clearTimeout(bxSearch.t);bxSearch.t=setTimeout(bxSearch,250)}
 else if(id=='bx-arch'){bxArch=t.value;clearTimeout(bxSearch.t);bxSearch.t=setTimeout(bxSearch,250)}
 else if(id=='bx-type'){bxType=t.value=='monster'?'monster':t.value=='spell'?'magia':t.value=='trap'?'armadilha':'';bxRace='';bxAttr='';render()}
 else if(id=='bx-sub'){bxType=t.value||'monster';bxRace='';bxAttr='';render()}
 else if(id=='bx-attr'){bxAttr=t.value;clearTimeout(bxSearch.t);bxSearch.t=setTimeout(bxSearch,150)}
 else if(id=='bx-race'){bxRace=t.value;clearTimeout(bxSearch.t);bxSearch.t=setTimeout(bxSearch,150)}
 else if(id=='invq'){invQ=t.value;invR='';$$('.invstats button[data-a=invr]').forEach(b=>b.classList.toggle('on',!b.dataset.v));drawInvResults()}
 else if(id=='invfe'){invF.e=t.value;drawInvResults()}
 else if(id=='invfarch'){invF.arch=t.value;drawInvResults()}
 else if(id=='invffav'){invF.fav=t.checked;drawInvResults()}
 else if(id=='invft'){invF.t=t.value=='monster'?'monster':t.value=='spell'?'magia':t.value=='trap'?'armadilha':'';invF.attr='';invF.race='';render()}
 else if(id=='invfsub'){invF.t=t.value||'monster';invF.attr='';invF.race='';render()}
 else if(id=='invfa'){invF.attr=t.value;drawInvResults()}
 else if(id=='invfr'){invF.race=t.value;drawInvResults()}
 else if(id=='invfs'){invF.sort=t.value;drawInvResults()}
 else if(id=='invfdir'){invF.dir=t.value;drawInvResults()}
 else if(/^invf(lmin|lmax|amin|amax|dmin|dmax)$/.test(id)){const k=id.slice(4);invF[k]=t.value.replace(/\D/g,'').slice(0,k[0]=='l'?2:5);drawInvResults()}
 else if(t.closest('#cf'))readForm();
 else if(id=='fichanotes'){const c=cur();if(canEditGameSheet(c)){const d=gameSheetOf(c);d.notes=t.value;saveGameSheet(c,d)}}
 else if(t.dataset.fability!==undefined){const c=cur();if(canEditGameSheet(c)){const d=gameSheetOf(c);d.abilities[+t.dataset.fability]=t.value;saveGameSheet(c,d)}}
 else if(id=='cg'){t.value=t.value.replace(/\D/g,'')}
 else if(id=='cfav'){ed.fav=t.value;ed.favId='';favSuggest(t.value);favPrev()}
 else if(t.classList.contains('px')){PE.notes[+t.dataset.i].x=t.value}
 else if(t.classList.contains('sk')||t.classList.contains('sv')){if(!DM)return;const c=S.chars.find(x=>x.id==t.dataset.c)||cur(),r=c&&(c.sheet||[])[+t.dataset.i];if(r){r[t.classList.contains('sk')?'k':'v']=t.value;save()}}
 else if(id=='bq'){blq=t.value;const r=$('#banres');if(r){r.innerHTML=banHTML();hydrate();fitSoon()}}
 else if((id in FI&&id!='t')||Object.values(FF).includes(id)){readFilters();lib.src!='off'?drawRes():searchSoon()}});
document.addEventListener('toggle',e=>{const el=e.target;
 if(el.classList&&el.classList.contains('flt')){lib.fo=el.open;return}
 if(el.classList&&el.classList.contains('bgroup')){
  const n=+el.dataset.g,body=el.querySelector('.bg-body'),sm=el.querySelector('summary small'),f=bltab();
  if(!blq)BL_OPEN[n]=el.open; // a pesquisa não altera o que o usuário deixou aberto
  if(el.open){body.innerHTML=banGroupBody(f,n);hydrate();fitSoon()}
  else{body.innerHTML=''}
  if(sm){const q=blq.toLowerCase(),cnt=banList(f).filter(y=>y.lim==n&&(!q||y.c.name.toLowerCase().includes(q))).length;sm.textContent=`${cnt} ${cnt==1?'carta':'cartas'} · ${el.open?'clique para fechar':'clique para carregar'}`}}
},true);
document.addEventListener('mouseover',e=>{const summary=e.target.closest('.pack-summary-card'),t=summary||e.target.closest('[data-a=card]'),p=summary?$('#mbody .pack-summary-info'):$('#hp');if(!t||!p)return;const id=summary?summary.dataset.v:t.dataset.v;if(id==hov)return;const c=getCard(id);if(!c)return;hov=id;p.innerHTML=hpHTML(c);hydrate()});
document.addEventListener('contextmenu',e=>{const fc=e.target.closest('.fc.big');if(fc){e.preventDefault();fc.classList.toggle('open');return}const t=e.target.closest('[data-a=card]');if(!t||view!='decks')return;
 if(t.closest('.drawer')){e.preventDefault();addCard(t.dataset.v)}else if(t.closest('#deckp')){e.preventDefault();rmCard(t.dataset.v,1)}});
document.addEventListener('keydown',e=>{
 if(e.ctrlKey&&e.altKey&&e.shiftKey&&e.code=='KeyM'&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)){e.preventDefault();localStorage.setItem('ygo-dm',DM?'0':'1');location.reload();return}
 if(e.key=='Enter'&&e.target.id=='upw'){e.preventDefault();$('#mbody [data-a=dounlock]')?.click();return}
 if(e.key=='Enter'&&(e.target.id=='q'||e.target.id=='qe')){e.preventDefault();clearTimeout(sTm);search(false)}
 if(e.key=='Escape'){ACT.close();closeProfile();ACT.closemenu()}});
let tx=0;document.addEventListener('touchstart',e=>{if(e.target.closest('.gal'))tx=e.touches[0].clientX},{passive:true});
document.addEventListener('touchend',e=>{const g=e.target.closest('.gal');if(!g||!tx)return;const dx=e.changedTouches[0].clientX-tx;tx=0;if(Math.abs(dx)>45)ACT.gal(g.dataset.c+'|'+(dx<0?1:-1))},{passive:true});
const pts=new Map();let pz=null;
let bannerDrag=null;
document.addEventListener('pointerdown',e=>{const im=e.target.closest('.home-banner-image');if(im&&DM){bannerDrag={id:e.pointerId,x:e.clientX,y:e.clientY,bx:Number(S.homeBannerX??50),by:Number(S.homeBannerY??50),w:Math.max(1,$('.home-hero').clientWidth),h:Math.max(1,$('.home-hero').clientHeight)};try{im.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault();return}const p=e.target.closest('#pv');if(!p||!draft.art)return;pts.set(e.pointerId,[e.clientX,e.clientY]);try{p.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault();
 if(pts.size==2){pd=null;const[a,b]=[...pts.values()];pz={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,az:draft.az||1};return}
 pd={x:e.pointerId,px:e.clientX,py:e.clientY,ax:draft.ax||0,ay:draft.ay||0,d:null};artDims(draft.art).then(d=>{if(pd)pd.d=d})});
document.addEventListener('pointermove',e=>{if(bannerDrag&&bannerDrag.id==e.pointerId){S.homeBannerX=Math.max(0,Math.min(100,bannerDrag.bx+(e.clientX-bannerDrag.x)/bannerDrag.w*100));S.homeBannerY=Math.max(0,Math.min(100,bannerDrag.by+(e.clientY-bannerDrag.y)/bannerDrag.h*100));const im=$('.home-banner-image'),x=$('#homeBannerX'),y=$('#homeBannerY');if(im)im.style.objectPosition=`${S.homeBannerX}% ${S.homeBannerY}%`;if(x)x.value=String(Math.round(S.homeBannerX));if(y)y.value=String(Math.round(S.homeBannerY));return}if(pts.has(e.pointerId))pts.set(e.pointerId,[e.clientX,e.clientY]);
 if(pz&&pts.size==2){const[a,b]=[...pts.values()];draft.az=Math.max(1,Math.min(3,pz.az*(Math.hypot(a[0]-b[0],a[1]-b[1])/pz.d)));preview();return}
 if(!pd||!pd.d)return;const p=$('#pv'),w=p.getBoundingClientRect().width*(draft.pend?.8644:.7561);moveArt((e.clientX-pd.px)/w,(e.clientY-pd.py)/w)});
const endDrag=e=>{if(bannerDrag&&bannerDrag.id==e.pointerId){bannerDrag=null;save();return}pts.delete(e.pointerId);if(pts.size<2)pz=null;if(pd&&!pts.size){pd=null;preview()}};document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
document.addEventListener('wheel',e=>{if(!e.target.closest('#pv')||!draft.art)return;e.preventDefault();draft.az=Math.max(1,Math.min(3,(draft.az||1)+(e.deltaY<0?.1:-.1)));preview()},{passive:false});
document.addEventListener('change',async e=>{const t=e.target;
 if(t.dataset.invQty){const cardId=t.dataset.invQty;if(t.value===''){t.value=String(owned(cardId));return}const q=Math.max(0,Math.min(999,Math.floor(Number(t.value)||0)));t.value=String(q);setInvCopies(cardId,q,invAddChoice(cardId));return}
 if(t.id=='homeBannerFile'&&t.files[0]){if(!DM)return;S.homeBanner=await putImg(t.files[0],2000,.88);save();render();toast('Banner inicial atualizado.');return}
 if(t.id=='homeTitleEdit'){S.homeTitle=t.value;const h=$('.home-hero h2');if(h)h.textContent=t.value;save();return}
 if(t.id=='homeSubtitleEdit'){S.homeSubtitle=t.value;const p=$('.home-hero .home-banner-copy');if(p)p.textContent=t.value;save();return}
 if(t.id=='homeBannerX'||t.id=='homeBannerY'){S[t.id]=Number(t.value);const img=$('.home-banner-image');if(img)img.style.objectPosition=`${S.homeBannerX}% ${S.homeBannerY}%`;save();return}
 if(t.id=='t'){const prev=lib.t,base=t.value;lib.t=base=='monster'?'monster':base=='spell'?'magia':base=='trap'?'armadilha':'';if(prev!==lib.t){lib.f.race='';lib.f.attr='';lib.f.lmin=lib.f.lmax=lib.f.amin=lib.f.amax=lib.f.dmin=lib.f.dmax=''}lib.list=[];lib.more=false;lib.msg='';render();if(lib.src=='off')search(false);return}
 if(t.id=='tSub'){const prev=lib.t;lib.t=t.value||'monster';if(prev!==lib.t){lib.f.race='';lib.f.attr='';lib.f.lmin=lib.f.lmax=lib.f.amin=lib.f.amax=lib.f.dmin=lib.f.dmax=''}lib.list=[];lib.more=false;lib.msg='';render();if(lib.src=='off')search(false);return}
 if(['fr','fa','frarity','fs','fd','fpend'].includes(t.id)){readFilters();lib.list=[];lib.more=false;lib.msg='';lib.src=='off'?search(false):drawRes();return}
 if(t.dataset.bxr){const x=bx.cards.find(e=>e.id==t.dataset.bxr);if(x){x.r=t.value;bxDraw()}return}
 if(t.id=='bx-cards-per-pack'&&bx){bx.cardsPerPack=Math.max(1,Math.min(100,Math.floor(Number(t.value)||1)));t.value=String(bx.cardsPerPack);return}
 if(t.id=='bx-guarantee-every'&&bx){bx.guaranteeEvery=Math.max(1,Math.min(1000,Math.floor(Number(t.value)||1)));t.value=String(bx.guaranteeEvery);return}
 if(t.id=='bxfile'){if(t.files[0]){bx.img=await putImg(t.files[0],900,.85);render()}return}
 if(t.id=='fichachar'){const c=S.chars.find(x=>x.id==t.value);if(c){S.sel=c.id;save();render()}return}
 if(t.dataset.fstat){const c=cur();if(!canEditGameSheet(c))return;const d=gameSheetOf(c);d.stats[t.dataset.fstat]=Math.min(10,Math.max(1,+t.value||1));saveGameSheet(c,d);render();return}
 if(t.dataset.fresource){const c=cur();if(!canEditGameSheet(c))return;const d=gameSheetOf(c),field=t.dataset.fresource,isMax=field.endsWith('Max'),key=isMax?field.slice(0,-3):field,value=Math.max(0,Math.floor(Number(t.value)||0));if(isMax){d[key+'Max']=value;if(d[key]>value)d[key]=value}else d[key]=Math.min(value,d[key+'Max']);saveGameSheet(c,d);render();return}
 if(t.dataset.fskill){const c=cur();if(!canEditGameSheet(c))return;const d=gameSheetOf(c);d.skills[t.dataset.fskill]=Math.min(5,Math.max(0,+t.value||0));saveGameSheet(c,d);render();return}
 if(t.id=='f_art'&&t.files[0]){draft.art=await putImg(t.files[0],1600,.9);draft.ax=0;draft.ay=0;draft.az=1;visFix();preview()}
 else if(t.classList.contains('pt')){PE.notes[+t.dataset.i].t=t.value}
 else if(t.id=='cfile'){for(const f of t.files)ed.imgs.push(await putImg(f,900,.82));thumbs();t.value=''}
 else if(t.id=='xall'){$$('.xc').forEach(x=>x.checked=t.checked)}
 else if(t.id=='impc'){await importTexts(await Promise.all([...t.files].map(f=>f.text())));t.value=''}
 else if(t.id=='dfmt'){const ch=cur();if(ch&&isUnlocked(ch)&&t.value){deckOf(ch.id).fmt=t.value;(S.mod=S.mod||{})[ch.id]=1;save();render()}}
 else if(t.id=='impdeckf'&&t.files[0]){await importDeckText(impDeckTarget,await t.files[0].text());impDeckTarget=null;t.value=''}
 else if(t.id=='impf'&&t.files[0]){try{const j=JSON.parse(await t.files[0].text());
  if(DM){await adopt(j,true);S={chars:[],cards:[],decks:{},cache:{},sel:null,rev:{items:{}},patches:[],boxes:[],inv:{},packHistory:[],...j};S.cards.forEach(migCard);await loadRefs();save();render();toast('Dados do mestre importados.')}
  else{if(j.scope!='player')return toast('Esse arquivo não contém os seus dados pessoais.');await adopt(j,true);const remote=S.chars.filter(c=>c.pub),oldPids=new Set(Object.keys(P.decks||{})),baseDecks={...S.decks};for(const id of oldPids)delete baseDecks[id];P={chars:(Array.isArray(j.chars)?j.chars:[]).map(c=>({...c,local:true,pub:undefined})),decks:j.decks||{},edits:j.edits||{},sel:P.sel,inv:j.inv||S.inv||{},cache:j.cache||{},packProgress:normalizePackProgress(j.packProgress??P.packProgress),packHistory:Array.isArray(j.packHistory)?j.packHistory.slice(-50):P.packHistory||[]};S.inv=P.inv;const unique=new Map(remote.map(c=>[c.id,c]));for(const c of P.chars)if(!unique.has(c.id))unique.set(c.id,c);S.chars=[...unique.values()];for(const[id,d]of Object.entries(P.edits)){const c=S.chars.find(x=>x.id==id);if(c&&isMyChar(c))c.gameSheet=d}S.decks={...baseDecks,...P.decks};S.mod=Object.fromEntries(Object.keys(P.decks).map(id=>[id,1]));if(j.cache)Object.assign(S.cache,j.cache);save();render();toast('Seus personagens e decks locais foram importados.')}}catch(x){toast('Arquivo inválido.')}t.value=''}});

/* ---------- box, pacotes e inventário ---------- */
const BR=['SSR','UR','SR','R','N'],RATE={N:60,R:25,SR:10,UR:4,SSR:1},BRN={SSR:'SSR · Secretas',UR:'UR · Ultra Raras',SR:'SR · Super Raras',R:'R · Raras',N:'N · Comuns',G:'G · Não sai em pacotes'};
let boxId=null,bx=null,bxSrc='cus',bxQ='',bxHits=[],invQ='',invR='',invF={e:'',t:'',attr:'',race:'',arch:'',lmin:'',lmax:'',amin:'',amax:'',dmin:'',dmax:'',sort:'name',dir:'asc',fav:false},invAdd=false,invMin=false,invAddChoices={},invUndo=[],invUndoOpen=false,invUndoMin=false;
const boxes=()=>S.boxes||(S.boxes=[]);
const boxRarityNotice=(id,exclude='')=>[...new Set(boxes().filter(b=>b.id!=exclude).flatMap(b=>(b.cards||[]).filter(e=>String(e.id)==String(id)).map(e=>`${b.name}: ${e.r}`)))].join(', ');
const invMap=()=>S.inv||(S.inv={});
function removeInvRarity(o){o.rarityCounts=o.rarityCounts||{};let r=Object.entries(o.rarityCounts).find(([,n])=>Number(n)>0)?.[0]||o.r||'N';if(o.rarityCounts[r])o.rarityCounts[r]--;return r}
const invRarityText=o=>{const entries=Object.entries(o.rarityCounts||{}).filter(([,n])=>Number(n)>0).sort((a,b)=>BR.indexOf(a[0])-BR.indexOf(b[0]));return entries.length>1?`<span class="rarity-collection">Raridades ${entries.map(([r,n])=>`${esc(r)} ×${n}`).join(' · ')}</span>`:''};
const owned=id=>S.inv?.[id]?.n||0;
const snapCard=id=>(S.inv&&S.inv[id]&&S.inv[id].c)||[...(S.boxes||[]),...(bx?[bx]:[])].flatMap(b=>b.cards).find(e=>e.id==id&&e.c)?.c;
const badge=r=>`<span class="rare-tag rarity-${r.toLowerCase()}">${r}</span>`;
const boxCover=b=>b.img?`<img src="${esc(imgUrl(b.img))}" alt="">`:`<i>${esc((b.name||'?')[0])}</i>`;
const revTag=c=>{const n=banLimF(c,'REV');const t=`Banlist Revenant: ${n?n+(n==1?' cópia':' cópias'):'proibida'}`;return n<3?`<span class="revban bl${n}" role="img" title="${t}" aria-label="${t}">${n===0?'⛔':n}</span>`:''};
/* ordem das cartas na box: Monstro > Magia > Armadilha */
const typeRank=e=>{const f=getCard(e.id)?.frame;return f=='magia'?1:f=='armadilha'?2:0};
const byType=list=>[...list].sort((a,b)=>typeRank(a)-typeRank(b));
const boxCard=(e,extra='')=>{const c=getCard(e.id);return c?`<div class="bxc r-${e.r}">${badge(e.r)}<div class="bxart">${cimg(c,true)}${revTag(c)}</div>${extra}<div class="nm">${esc(c.name)}</div></div>`:''};
const rarBtns=(key,cur,act)=>`<div class="rarsel">${[...BR].reverse().map(r=>`<button type="button" class="r-${r} ${r==cur?'on':''}" data-a="${act}" data-v="${esc(key)}|${r}" aria-pressed="${r==cur}" aria-label="Raridade ${r}">${r}</button>`).join('')}</div>`;
const byRarity=(list,fn)=>{const h=rarSecs(list,fn);return h?`<div class="rsecs">${h}</div>`:''};
const rarSecs=(list,fn)=>[...BR,'G'].map(r=>{const l=list.filter(e=>e.r==r&&getCard(e.id));return l.length?`<section class="rsec r-${r}"><h3>${BRN[r]} <small>(${l.length})</small></h3><div class="cgrid">${l.map(fn).join('')}</div></section>`:''}).join('');
function boxPool(b){const pool={};for(const e of b.cards)if(RATE[e.r]&&getCard(e.id))(pool[e.r]=pool[e.r]||[]).push(e);const rs=BR.filter(r=>pool[r]);return{pool,rs,total:rs.reduce((s,r)=>s+RATE[r],0)}}
const packProgressNow=id=>{const raw=DM?S.packProgress:P.packProgress;if(raw&&typeof raw=='object')return Math.max(0,Math.floor(Number(raw[id]??raw._legacy)||0));return Math.max(0,Math.floor(Number(raw)||0))};
function setPackProgress(id,value){const target=DM?S:P,raw=target.packProgress;let map=raw&&typeof raw=='object'?{...raw}:{};if(typeof raw=='number'&&raw)map._legacy=Math.max(0,Math.floor(raw));map[id]=Math.max(0,Math.floor(Number(value)||0));delete map._legacy;target.packProgress=map}
function resetPackProgress(id){if(!confirm('Resetar a garantia atual desta box?'))return;setPackProgress(id,0);doSave().catch(()=>{});render();toast('Garantia desta box resetada.')}
function openPack(id,quantity=1){const b=boxes().find(x=>x.id==id);if(!b)return;const count=Math.max(1,Math.min(10,Math.floor(Number(quantity)||1))),cardsPerPack=Math.max(1,Math.min(100,Math.floor(Number(b.cardsPerPack)||5))),guaranteeEvery=Math.max(1,Math.min(1000,Math.floor(Number(b.guaranteeEvery)||50))),{pool,rs,total}=boxPool(b);if(!rs.length)return toast('Esta box ainda não tem cartas que possam sair.');
 const guaranteeRarities=['SR','UR','SSR'].filter(r=>pool[r]?.length),packs=[],guaranteedAt=[];let progress=packProgressNow(id);
 const draw=()=>{let n=Math.random()*total,r=rs[rs.length-1];for(const k of rs){if((n-=RATE[k])<0){r=k;break}}return pool[r][Math.floor(Math.random()*pool[r].length)]};
 for(let i=0;i<count;i++){const cards=Array.from({length:cardsPerPack},draw);if(guaranteeRarities.length&&progress>=guaranteeEvery-1){const r=guaranteeRarities[Math.floor(Math.random()*guaranteeRarities.length)],entry=pool[r][Math.floor(Math.random()*pool[r].length)];cards[Math.floor(Math.random()*cards.length)]={...entry,guaranteed:true};guaranteedAt.push(i+1);progress=0}else progress=Math.min(guaranteeEvery-1,progress+1);packs.push(cards)}
 const got=packs.flat(),inv=invMap();for(const e of got){const c=getCard(e.id),o=inv[e.id]||(inv[e.id]={n:0,r:e.r,rarityCounts:{}});o.n++;o.rarityCounts=o.rarityCounts||{[o.r||e.r]:Math.max(0,Number(o.n)-1)};o.rarityCounts[e.r]=(o.rarityCounts[e.r]||0)+1;if(BR.indexOf(e.r)<BR.indexOf(o.r))o.r=e.r;if(!c.custom)o.c=slim(c);o.t=Date.now()}
 const target=DM?S:P;target.packHistory=[...(target.packHistory||[]),...packs.map(cards=>({boxId:id,boxName:b.name,at:Date.now(),cards:cards.map(e=>({id:String(e.id),r:e.r,guaranteed:!!e.guaranteed}))}))].slice(-50);
 setPackProgress(id,progress);doSave().catch(()=>toast('Não foi possível salvar o inventário neste navegador.'));render();
 const guaranteeText=guaranteeRarities.length?`Garantia SR/UR/SSR: ${progress}/${guaranteeEvery} pacotes.`:'Esta box não tem cartas SR/UR/SSR. O progresso da garantia fica guardado para uma box compatível.';
const summaryMap=new Map();for(const e of got){const key=String(e.id)+'|'+e.r;const row=summaryMap.get(key)||{e,count:0,guaranteed:false};row.count++;row.guaranteed=row.guaranteed||!!e.guaranteed;summaryMap.set(key,row)}const summary=[...summaryMap.values()].map(({e,count,guaranteed})=>`<button type="button" class="pack-summary-card" data-a="packcard" data-v="${esc(e.id)}" aria-label="Ver detalhes de ${esc(getCard(e.id)?.name||'Carta')}" title="${esc(getCard(e.id)?.name||'Carta')} · ${count} cópia(s)"><span class="summary-tags">${badge(e.r)}<span class="summary-qty">×${count}</span></span>${cimg(getCard(e.id),true)}${guaranteed?'<span class="guarantee-tag">Garantida</span>':''}</button>`).join('');
 modal(`<div class="pack"><div class="pack-head"><h2>${esc(b.name)}</h2><button class="x pack-close" data-a="close" aria-label="Fechar janela de pacotes">×</button></div><p class="mu">${count} ${count==1?'pacote aberto':'pacotes abertos'} · ${got.length} cartas enviadas para o seu inventário</p>${guaranteedAt.length?`<p class="pack-guarantee">Garantia SR/UR/SSR acionada no ${guaranteedAt.map(n=>n+'º').join(' e ')} pacote!</p>`:''}<p class="pack-pity">${guaranteeText}</p><div class="pack-batches">${packs.map((cards,pi)=>`<section class="pack-batch"><h3>Pacote ${pi+1}</h3><div class="pkc">${cards.map((e,i)=>`<div class="pk${e.guaranteed?' guaranteed':''}" style="--d:${i*.12}s">${boxCard(e,e.guaranteed?'<span class="guarantee-tag">Garantida</span>':'')}</div>`).join('')}</div></section>`).join('')}</div><div class="pack-summary" hidden><h3>Resumo das ${got.length} cartas obtidas · ${summaryMap.size} diferentes</h3><div class="pack-summary-body"><div class="pack-summary-grid">${summary}</div><aside id="hp" class="hp pack-summary-info"><p class="mu">Toque em uma carta para ver os detalhes.</p></aside></div></div><div class="row pack-result-actions"><button class="pri" data-a="packsummary">Resumo</button><label class="pack-again-count"><span>Pacotes</span><select id="pack-again-count">${Array.from({length:10},(_,i)=>`<option value="${i+1}" ${i+1==count?'selected':''}>${i+1}</option>`).join('')}</select></label><button data-a="packagain" data-v="${esc(b.id)}">Abrir pacotes</button><button data-a="goinv">Ver inventário</button><button data-a="close">Fechar</button></div></div>`)}
function showPackHistory(){const history=(DM?S.packHistory:P.packHistory)||[];modal(`<div class="pack-history-modal"><div class="bh"><h2>Histórico de pacotes</h2><div class="pack-history-head-actions"><button class="x pack-history-trash" data-a="packhistoryclear" aria-label="Apagar histórico de pacotes" title="Apagar histórico de pacotes" ${history.length?'':'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg></button><button class="x" data-a="close" aria-label="Fechar histórico de pacotes">×</button></div></div><p class="mu">Últimos ${history.length} pacotes · o histórico mantém até 50 pacotes.</p>${history.length?`<div class="pack-history-list">${[...history].reverse().map((p,i)=>`<section><h3>${esc(p.boxName||'Box')} · pacote ${history.length-i}</h3><div class="pack-history-cards">${(p.cards||[]).map(e=>boxCard(e,e.guaranteed?'<span class="guarantee-tag">Garantida</span>':'')).join('')}</div><small>${new Date(p.at||Date.now()).toLocaleString('pt-BR')}</small></section>`).join('')}</div>`:'<div class="empty">Nenhum pacote foi aberto ainda.</div>'}<div class="row pack-history-foot"><button class="x pack-history-trash" data-a="packhistoryclear" aria-label="Apagar histórico de pacotes" title="Apagar histórico de pacotes" ${history.length?'':'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg></button><button data-a="close">Fechar</button></div></div>`)}
const bxTopType=()=>bxType=='magia'?'spell':bxType=='armadilha'?'trap':bxType?'monster':'';
function vBox(){
 if(bx&&DM&&!bxMin)return boxEditor();
 const b=boxes().find(x=>x.id==boxId);
 if(b){const{rs,total}=boxPool(b);return`<div class="top"><button data-a="boxback">← Todas as boxes</button>${DM?`<div class="row"><button data-a="boxedit" data-v="${b.id}">Editar</button><button class="dng" data-a="boxdel" data-v="${b.id}">Excluir</button></div>`:''}</div>
 <div class="bxhero"><div class="bxcover">${boxCover(b)}</div><div><h2>${esc(b.name)}</h2><p class="mu">Cada pacote tem ${Math.max(1,Math.min(100,Math.floor(Number(b.cardsPerPack)||5)))} cartas. Chance por carta:</p><div class="odds">${rs.map(r=>`<span>${badge(r)} ${(RATE[r]/total*100).toFixed(1).replace('.',',')}%</span>`).join('')}</div><p class="bxown">Você possui <b>${b.cards.filter(e=>getCard(e.id)&&owned(e.id)).length}</b> de ${b.cards.filter(e=>getCard(e.id)).length} cartas desta box.</p><div class="pack-open-controls"><label>Pacotes<select id="pack-count">${Array.from({length:10},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('')}</select></label><button class="pri big" data-a="pack" data-v="${b.id}" ${rs.length?'':'disabled'}>Abrir quantidade</button><button data-a="pack10" data-v="${b.id}" ${rs.length?'':'disabled'}>Abrir 10</button></div><div class="pack-pity-row"><p class="pack-pity">${['SR','UR','SSR'].some(r=>b.cards.some(e=>e.r==r&&getCard(e.id)))?`Garantia SR/UR/SSR: ${packProgressNow(b.id)}/${Math.max(1,Math.min(1000,Math.floor(Number(b.guaranteeEvery)||50)))} pacotes.`:'Esta box não tem cartas SR/UR/SSR disponíveis para a garantia.'}</p><button data-a="packreset" data-v="${b.id}">Resetar garantia</button></div></div></div>
 ${byRarity(byType(b.cards),e=>boxCard(e,ownTag(e.id)+(DM?rarBtns(e.id,e.r,'boxr'):'')+(boxRarityNotice(e.id,b.id)?`<span class="bx-rarity-warning">Também em: ${esc(boxRarityNotice(e.id,b.id))}</span>`:'')))||'<div class="empty">Esta box ainda não tem cartas.</div>'}`}
 return`<div class="top"><h2>Box</h2><div class="row">${(DM?'<button class="pri" data-a="boxnew">Nova box</button>':'')+`<button data-a="packhistory">Histórico de pacotes (${(DM?S.packHistory:P.packHistory||[]).length}/50)</button>`}</div></div>${boxes().length?`<div class="bxgrid">${boxes().map(b=>`<div class="box-listing"><button class="bxtile" data-a="boxopen" data-v="${b.id}"><span class="bxcover">${boxCover(b)}</span><b>${esc(b.name)}</b><small>${b.cards.length} cartas</small></button><div class="box-pity-card"><small>${['SR','UR','SSR'].some(r=>b.cards.some(e=>e.r==r&&getCard(e.id)))?`Garantia: ${packProgressNow(b.id)}/${Math.max(1,Math.min(1000,Math.floor(Number(b.guaranteeEvery)||50)))}`:'Sem cartas de garantia'}</small><button data-a="packreset" data-v="${b.id}">Resetar</button></div></div>`).join('')}</div>`:`<div class="empty">${DM?'Nenhuma box ainda. Crie a primeira em “Nova box”.':'Nenhuma box publicada ainda.'}</div>`}`}
function boxEditor(){return`<div class="top"><h2>${bx.id?'Editar box':'Nova box'}</h2><div class="row"><button class="min-btn" data-a="boxmin" aria-label="Minimizar edição da box" title="Minimizar">−</button><button class="pri" data-a="boxsave">Salvar box</button><button data-a="boxcancel">Cancelar</button></div></div>
 <div class="bxtabs seg" role="tablist"><button data-a="bxtab" data-v="sel" class="${bxTab=='sel'?'on':''}">Box (<span class="bxcount">${bx.cards.length}</span>)</button><button data-a="bxtab" data-v="lib" class="${bxTab=='lib'?'on':''}">Adicionar cartas</button></div>
 <div class="bxed tab-${bxTab}"><div><div class="bxhero"><div class="bxcover">${boxCover(bx)}</div><div class="bxform"><label><span>Nome da box</span><input id="bxn" maxlength="60" value="${esc(bx.name)}"></label><label>Cartas por pacote<input id="bx-cards-per-pack" type="number" min="1" max="100" step="1" inputmode="numeric" value="${Math.max(1,Math.min(100,Math.floor(Number(bx.cardsPerPack)||5)))}"></label><label>Garantia a cada quantos pacotes<input id="bx-guarantee-every" type="number" min="1" max="1000" step="1" inputmode="numeric" value="${Math.max(1,Math.min(1000,Math.floor(Number(bx.guaranteeEvery)||50)))}"></label><p class="mu bx-pack-settings-help">A cada intervalo, um pacote garante uma carta SR, UR ou SSR.</p><label class="btn">Escolher imagem<input type="file" id="bxfile" accept="image/*" hidden></label></div></div><div id="bxsel">${bxSelHTML()}</div></div>
 <div class="bxpick"><h3>Biblioteca</h3><div class="seg">${[['cus','Revenant'],['off','Oficiais']].map(([k,t])=>`<button class="${bxSrc==k?'on':''}" data-a="bxsrc" data-v="${k}">${t}</button>`).join('')}</div><div class="bxbar"><input id="bxq" type="search" aria-label="Buscar pelo nome" placeholder="Buscar pelo nome" value="${esc(bxQ)}" autocomplete="off"><button type="button" data-a="bxfilt" aria-expanded="${bxFilt}">Filtros${bxFiltCount()?' ('+bxFiltCount()+')':''} <span aria-hidden="true">${bxFilt?'▴':'▾'}</span></button></div><p class="mu bxtip">Toque na carta para ver os detalhes. Use N–SSR para adicionar.</p><div class="bx-search-filters${bxFilt?'':' closed'}"><label>Efeito<input id="bx-effect" type="search" placeholder="Texto da carta" value="${esc(bxEffect)}" autocomplete="off"></label><label>Arquétipo<input id="bx-arch" list="archl" placeholder="Arquétipo" value="${esc(bxArch)}" autocomplete="off"></label><label>Categoria da carta<select id="bx-type">${fopt([['','Todas'],['monster','Monstro'],['spell','Magia'],['trap','Armadilha']],bxTopType())}</select></label>${bxType=='monster'?`<label>Tipo de monstro<select id="bx-sub">${fopt(MONSTER_FILTER_TYPES,bxType=='monster'?'':bxType)}</select></label>`:''}<label>${bxType=='magia'?'Tipo de magia':bxType=='armadilha'?'Tipo de armadilha':'Raça do monstro'}<select id="bx-race">${fopt([['',bxType=='monster'?'Todas':'Todos os tipos'],...(bxType=='magia'?SPELL_FILTER_OPTIONS:bxType=='armadilha'?TRAP_FILTER_OPTIONS:RACES.map(x=>[x,x]))],bxRace)}</select></label>${!ST.includes(bxType)?`<label>Atributo<select id="bx-attr">${fopt([['','Todos'],...ATTRS.map(x=>[x,x])],bxAttr)}</select></label>`:''}<button type="button" class="bxclear" data-a="bxclear">Limpar filtros</button></div><div id="bxres" class="cgrid"></div></div></div>`}
const bxSelHTML=()=>byRarity(byType(bx.cards),e=>boxCard(e,ownTag(e.id)+rarBtns(e.id,e.r,'bxr')+`<button class="bxrm" data-a="bxrm" data-v="${esc(e.id)}">Remover</button>`))||'<div class="empty">Toque nas cartas da biblioteca para adicioná-las.</div>';
const bxDraw=()=>{$$('.bxcount').forEach(x=>x.textContent=bx.cards.length);const e=$('#bxsel');if(e){e.innerHTML=bxSelHTML();hydrate()}};
let bxTab='sel',bxFilt=false;
const ownTag=id=>owned(id)?`<span class="has">✓ Possui ×${owned(id)}</span>`:'<span class="noown">Não possui</span>';
const bxFiltCount=()=>[bxEffect,bxArch,bxType,bxAttr,bxRace].filter(Boolean).length;
function paintBoxModal(id){const host=$('#mbody .cm-info');if(!host||view!='box')return;$('#bxinfo')?.remove();const edit=bx&&DM&&!bxMin,e=edit&&bx.cards.find(x=>x.id==id),el=document.createElement('div');el.id='bxinfo';el.innerHTML=ownTag(id)+(edit?`<p>${e?'Na box como '+e.r+'. Toque para trocar:':'Adicionar à box como:'}</p>${rarBtns(id,e?.r,'bxmr')}${e?`<button class="dng" data-a="bxmrm" data-v="${esc(id)}">Remover da box</button>`:''}`:'');host.insertBefore(el,host.children[2]||null)}
let bxSeq=0,bxMin=false,bxEffect='',bxArch='',bxType='',bxAttr='',bxRace='';
function bxHitsDraw(){const el=$('#bxres');if(el){el.innerHTML=bxHits.map((c,i)=>{const other=boxRarityNotice(c.id,bx.id);return`<div class="bxhit"><button type="button" data-a="bxinfo" data-v="${i}" aria-label="Ver detalhes de ${esc(c.name)}">${plain(cimg(c))}<span>${esc(c.name)}</span></button>${revTag(c)}${ownTag(c.id)}${other?`<small class="bx-rarity-warning">Em outra box: ${esc(other)}</small>`:''}${rarBtns(i,bx.cards.find(e=>e.id==c.id)?.r,'bxpickr')}</div>`}).join('')||'<p class="mu">Nenhuma carta encontrada.</p>';hydrate()}}
async function bxSearch(){const my=++bxSeq,q=bxQ.trim().toLowerCase(),effect=bxEffect.trim().toLowerCase(),arch=bxArch.trim().toLowerCase(),el=()=>$('#bxres');if(!el())return;let l=S.cards;
 if(bxSrc=='off'){if(q.length<2&&effect.length<2&&!arch&&!(bxType||bxAttr||bxRace)){el().innerHTML='<p class="mu">Digite 2 letras ou escolha um filtro.</p>';return}el().innerHTML='<p class="mu">Buscando…</p>';try{l=await loadDB()}catch{if(el())el().innerHTML='<p class="mu">Não foi possível carregar a biblioteca.</p>';return}}
 if(my!=bxSeq||!el())return;const contains=(text,query)=>query.split(/\s+/).filter(Boolean).every(w=>String(text||'').toLowerCase().includes(w));bxHits=l.filter(c=>(!q||contains(c.name,q))&&(!effect||contains((c.desc||'')+' '+(c.ptext||''),effect))&&(!arch||contains(c.arch,arch))&&(!bxType||(bxType=='monster'?!ST.includes(c.frame):c.frame==bxType))&&(!bxAttr||(c.attr||'').toUpperCase()==bxAttr)&&(!bxRace||(c.race||'').toLowerCase()==bxRace.toLowerCase())).slice(0,30);if(bxSrc=='off')bxHits=bxHits.map(inf);
 bxHitsDraw()}
const invList=()=>Object.entries(S.inv||{}).map(([id,o])=>({id,...o,card:getCard(id)})).filter(x=>x.card);
function invAddChoice(id,c=getCard(id)){const boxRarities=[...new Set(boxes().flatMap(b=>(b.cards||[]).filter(e=>String(e.id)==String(id)&&RATE[e.r]).map(e=>e.r)))],picked=invAddChoices[id]?.r;if(boxRarities.length)return boxRarities.includes(picked)?picked:(RATE[c?.rarity]&&boxRarities.includes(c.rarity)?c.rarity:boxRarities[0]);return RATE[picked]?picked:RATE[c?.rarity]?c.rarity:'N'}
function addInventoryCopy(id,r,quantity=1){const c=getCard(id);if(!c||!RATE[r])return;const copies=Math.max(1,Math.min(999,Math.floor(Number(quantity)||1))),inv=invMap(),o=inv[id]||(inv[id]={n:0,r,rarityCounts:{}}),previous=Math.max(0,Number(o.n)||0);o.rarityCounts=o.rarityCounts||{};const tracked=Object.values(o.rarityCounts).reduce((n,x)=>n+Math.max(0,Number(x)||0),0);if(previous>tracked){const oldR=RATE[o.r]?o.r:r;o.rarityCounts[oldR]=(o.rarityCounts[oldR]||0)+previous-tracked}o.n=previous+copies;o.rarityCounts[r]=(o.rarityCounts[r]||0)+copies;if(BR.indexOf(r)<BR.indexOf(o.r))o.r=r;if(!c.custom)o.c=slim(c);save();invBtns(id);drawInvResults();toast(`${copies} ${copies==1?'cópia':'cópias'} de ${c.name} adicionadas como ${r}.`)}
function setInvCopies(id,target,r){const current=owned(id),next=Math.max(0,Math.min(999,Math.floor(Number(target)||0)));if(next>current)addInventoryCopy(id,r,next-current);else if(next<current)removeInventoryCopies(id,current-next)}
async function downloadInventoryBackup(){const items=[];for(const x of invList()){const card={...x.card};try{if(card.art)card.art=await inl(card.art)}catch{}const rarityCounts={...(x.rarityCounts||{})};if(!Object.values(rarityCounts).some(n=>Number(n)>0))rarityCounts[x.r||'N']=Number(x.n)||0;items.push({id:String(x.id),copies:Number(x.n)||0,rarity:x.r||'N',rarityCounts,card})}if(!items.length)return toast('Não há cartas no inventário para incluir no backup.');const payload={app:'yugioh-revenant',type:'inventory-backup',version:1,createdAt:new Date().toISOString(),cards:items},name='backup-inventario-'+new Date().toISOString().slice(0,10)+'.json',ok=await saveFile(new Blob([JSON.stringify(payload)],{type:'application/json'}),name,'Backup do inventário','.json','application/json');if(ok)toast(`Backup baixado com ${items.length} carta(s) diferentes.`)}
/* importar backup do inventário (substitui o inventário atual) */
function pickInventoryBackup(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{const f=i.files[0];if(!f)return;try{await importInventoryBackup(await f.text())}catch(e){console.error(e);toast('Não foi possível importar o backup.')}};i.click()}
async function importInventoryBackup(text){let j;try{j=JSON.parse(text,(k,v)=>typeof v=='string'?v.replace(/[<>"]/g,''):v)}catch{return toast('Arquivo de backup inválido.')}
 if(!j||j.app!='yugioh-revenant'||j.type!='inventory-backup'||!Array.isArray(j.cards))return toast('Este arquivo não é um backup de inventário.');
 const int=n=>Math.max(0,Math.floor(Number(n))||0),entries=[];
 for(const x of j.cards){const id=String(x?.id??'');if(!x?.card||!x.card.name||!/^[\w-]+$/.test(id)||id=='__proto__')continue;
  const rc={};for(const r of BR){const n=int(x.rarityCounts?.[r]);if(n)rc[r]=n}
  const fallback=BR.includes(x.rarity)?x.rarity:'N';if(!Object.keys(rc).length&&int(x.copies))rc[fallback]=int(x.copies);
  const n=Object.values(rc).reduce((s,v)=>s+v,0);if(n)entries.push({id,card:x.card,n,rc,r:BR.find(r=>rc[r])})}
 if(!entries.length)return toast('O backup não tem cartas válidas.');
 if(!confirm(`Importar o backup com ${entries.length} carta(s) diferentes? O inventário atual será substituído.`))return;
 const inv={};
 for(const e of entries){const known=getCard(e.id),card=known||e.card,o={n:e.n,r:e.r,rarityCounts:e.rc,t:Date.now()};
  if(!card.custom)o.c=slim(card);
  else if(!known){if(DM){const next={...card,id:e.id,art:await intern(card.art,true)};migCard(next);S.cards.push(next)}else o.c={...card,id:e.id}}
  else if(S.inv?.[e.id]?.c)o.c=S.inv[e.id].c;
  inv[e.id]=o}
 S.inv=inv;invUndo=[];invUndoOpen=false;invUndoMin=false;forgetMinimized('undo');await doSave();render();toast(`Backup importado: ${entries.length} carta(s) diferentes.`)}
function removeInventoryCopies(id,n){const o=S.inv?.[id];if(!o)return;const c=getCard(id),count=Math.max(1,Math.min(o.n,Math.floor(Number(n)||1)));for(let i=0;i<count;i++){const r=removeInvRarity(o);invUndo.push({id,e:{...o,n:1,r,rarityCounts:{...(o.rarityCounts||{})}}});o.n--}if(o.n<=0){if(o.c)S.cache[id]=o.c;delete S.inv[id]}save();const y=scrollY;render();scrollTo(0,y);if(c)toast(`${count} ${count==1?'cópia':'cópias'} de ${c.name} removidas.`)}
const invHistoryGroups=()=>{const groups=[],byKey=new Map();invUndo.forEach((u,i)=>{const key=String(u.id)+'|'+String(u.e.r||'N');let g=byKey.get(key);if(!g){g={id:u.id,e:u.e,count:0,indices:[]};byKey.set(key,g);groups.push(g)}g.count++;g.indices.push(i)});return groups};
const invFilterActive=()=>!!(invF.e||invF.t||invF.attr||invF.race||invF.arch||invF.lmin||invF.lmax||invF.amin||invF.amax||invF.dmin||invF.dmax||invF.fav||invF.sort!='name'||invF.dir!='asc');
const invFilterHTML=()=>{const f=invF,spell=f.t=='magia',trap=f.t=='armadilha',mon=!!f.t&&!spell&&!trap,top=spell?'spell':trap?'trap':f.t?'monster':'';return`<details class="flt inv-filters" ${invFilterActive()?'open':''}><summary>Filtros do inventário${invFilterActive()?' · ativos':''}</summary><div class="fg"><label class="fl full"><span>Efeito / texto</span><input id="invfe" type="search" value="${esc(f.e)}" placeholder="Palavras no texto da carta"></label><label class="fl"><span>Categoria da carta</span><select id="invft">${fopt([['','Todas'],['monster','Monstro'],['spell','Magia'],['trap','Armadilha']],top)}</select></label>${mon?`<label class="fl"><span>Tipo de monstro</span><select id="invfsub">${fopt(MONSTER_FILTER_TYPES,f.t=='monster'?'':f.t)}</select></label><label class="fl"><span>Atributo</span><select id="invfa">${fopt([['','Todos'],...ATTRS.map(x=>[x,x])],f.attr)}</select></label><label class="fl"><span>Raça do monstro</span><select id="invfr">${fopt([['','Todas'],...RACES.map(x=>[x,x])],f.race)}</select></label>`:''}${spell||trap?`<label class="fl"><span>${spell?'Tipo de magia':'Tipo de armadilha'}</span><select id="invfr">${fopt([['','Todos os tipos'],...(spell?SPELL_FILTER_OPTIONS:TRAP_FILTER_OPTIONS)],f.race)}</select></label>`:''}<label class="fl full"><span>Arquétipo</span><input id="invfarch" list="archl" value="${esc(f.arch)}" placeholder="Nome do arquétipo"></label>${mon?`<div class="rg">${numF('invflmin',f.lmin,'Nível / Rank / Link a partir de')}${numF('invflmax',f.lmax,'até')}</div><div class="rg">${numF('invfamin',f.amin,'ATK a partir de')}${numF('invfamax',f.amax,'até')}</div><div class="rg">${numF('invfdmin',f.dmin,'DEF a partir de')}${numF('invfdmax',f.dmax,'até')}</div>`:''}<label class="fl"><span>Ordenar por</span><select id="invfs">${fopt([['name','Nome'],['level','Nível'],['atk','ATK'],['def','DEF'],['rarity','Raridade']],f.sort)}</select></label><label class="fl"><span>Ordem</span><select id="invfdir">${fopt([['asc','Crescente'],['desc','Decrescente']],f.dir)}</select></label><label class="chk full"><input id="invffav" type="checkbox" ${f.fav?'checked':''}> Somente favoritas</label><button type="button" class="full" data-a="invfiltersclear">Limpar filtros</button></div></details>`};
function invMatches(x){const c=x.card,f=invF,mon=!ST.includes(c.frame),q=invQ.trim().toLowerCase(),words=s=>String(s||'').toLowerCase().split(/\s+/).filter(Boolean),matches=(text,terms)=>terms.every(w=>String(text||'').toLowerCase().includes(w));if(invR&&x.r!=invR)return false;if(!matches(c.name,words(q)))return false;if(f.e&&!matches((c.desc||'')+' '+(c.ptext||''),words(f.e)))return false;if(f.t=='monster'&&ST.includes(c.frame))return false;if(f.t&&f.t!='monster'&&c.frame!=f.t)return false;if(f.attr&&(!mon||(c.attr||'').toUpperCase()!=f.attr))return false;if(f.race&&(c.race||'').toLowerCase()!=f.race.toLowerCase())return false;if(f.arch&&!(c.arch||'').toLowerCase().includes(f.arch.toLowerCase()))return false;if(f.fav&&!isFav(c.id))return false;const range=(v,a,b)=>{if(!a&&!b)return true;if(!mon)return false;const n=parseInt(v,10);return Number.isFinite(n)&&(a===''||n>=Number(a))&&(b===''||n<=Number(b))};return range(c.level,f.lmin,f.lmax)&&range(c.atk,f.amin,f.amax)&&range(c.def,f.dmin,f.dmax)}
function invGrid(){const l=invList().filter(invMatches).sort((a,b)=>{const key=invF.sort,d=invF.dir=='desc'?-1:1;if(key=='rarity')return d*(BR.indexOf(a.r)-BR.indexOf(b.r))||a.card.name.localeCompare(b.card.name);if(key=='name')return d*a.card.name.localeCompare(b.card.name);const v=x=>parseInt(key=='level'?x.card.level:key=='atk'?x.card.atk:x.card.def,10),av=v(a),bv=v(b);return d*((Number.isFinite(av)?av:-1)-(Number.isFinite(bv)?bv:-1))||a.card.name.localeCompare(b.card.name)});
 return byRarity(l,x=>boxCard(x,`<span class="qty">×${x.n}</span>${invRarityText(x)}<button type="button" class="invrm" data-a="invrm" data-v="${esc(x.id)}" aria-label="Remover cópia(s) de ${esc(x.card.name)}" title="Remover cópias"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg></button>`))||`<div class="empty">${invList().length?'Nenhuma carta com esse filtro.':'Seu inventário está vazio. Abra um pacote em Box.'}</div>`}
function drawInvResults(){const el=$('#invres');if(el){el.innerHTML=invGrid();hydrate()}const count=$('.inv-result-count');if(count)count.textContent=invList().filter(invMatches).length+' carta(s) no resultado';const sum=$('.inv-filters summary');if(sum)sum.textContent='Filtros do inventário'+(invFilterActive()?' · ativos':'')}
function vInv(){
 const l=invList(),sum=f=>l.filter(f).reduce((s,x)=>s+x.n,0);
 return`<div class="top"><h2>Inventário</h2><div class="row">${invUndo.length?`<button data-a="invundo">${invUndoOpen?'Fechar histórico':'Desfazer'} (${invUndo.length})</button>`:''}<button class="pri" data-a="invadd">${invAdd?'Fechar biblioteca':'Adicionar carta'}</button><button data-a="invbackup">Baixar backup</button><button data-a="invimport">Importar backup</button><button data-a="nav" data-v="box">Abrir pacotes</button></div></div>
 <div class="invbar"><div class="invstats"><button class="${invR?'':'on'}" data-a="invr" data-v=""><b>${sum(()=>1)}</b><span>Todas</span></button>${BR.map(r=>`<button class="r-${r} ${invR==r?'on':''}" data-a="invr" data-v="${r}"><b>${sum(x=>x.r==r)}</b><span>${r}</span></button>`).join('')}</div>
 <input id="invq" class="invq" type="search" placeholder="Buscar no inventário" value="${esc(invQ)}" autocomplete="off"></div>${invFilterHTML()}<p class="inv-result-count">${invList().filter(invMatches).length} carta(s) no resultado</p><div id="invres">${invGrid()}</div>${invAdd?`<aside class="drawer inv-drawer${invMin?' minimized':''}"><div class="top"><h3>${invMin?'Biblioteca minimizada':'Adicionar cartas ao inventário'}</h3><div class="row">${invMin?`<button data-a="invexpand">Expandir</button>`:`<button class="min-btn" data-a="invmin" aria-label="Minimizar biblioteca" title="Minimizar">−</button>`}<button data-a="invclose">Fechar</button></div></div>${invMin?'':`<div class="dbody"><div>${libBar()}<div id="res">${resHTML()}</div></div><aside id="hp" class="hp"></aside></div>`}</aside>`:''}${invUndoOpen&&invUndo.length?`<aside class="drawer undo-drawer${invUndoMin?' minimized':''}"><div class="top"><h3>${invUndoMin?'Histórico minimizado':'Histórico de cartas removidas'}</h3><button type="button" class="undo-close" data-a="invundoclose" aria-label="Fechar histórico de cartas removidas" title="Fechar">×</button><div class="row">${invUndoMin?`<button data-a="invundoexpand">Expandir</button>`:`<button class="min-btn" data-a="invundomin" aria-label="Minimizar histórico de cartas removidas" title="Minimizar">−</button>`}</div></div>${invUndoMin?'':`<div class="dbody"><div class="inv-history-list">${invHistoryGroups().map((g,i)=>{const c=getCard(g.id)||g.e.c;return`<div class="inv-history-item">${c?cimg(c,true):''}<span>${esc(c?.name||'Carta')}</span><small>Raridade ${esc(g.e.r||'N')} · ×${g.count}</small><button class="pri" data-a="invrestore" data-v="${i}">Desfazer remoção</button></div>`}).join('')}</div><div class="row inv-history-actions"><button class="dng" data-a="invclear">Apagar histórico</button></div></div>`}</aside>`:''}`}
const invBtns=id=>$$('[data-inv-qty]').filter(el=>el.dataset.invQty==id).forEach(el=>el.value=String(owned(id)));
const newBoxDraft=()=>({id:'',name:'',img:'',cards:[],cardsPerPack:5,guaranteeEvery:50});

addEventListener('hashchange',()=>{SHOWDM=DM;render()});
let minDockActive='';
function forgetMinimized(id){minDockQueue=minDockQueue.filter(x=>x!=id);if(id.startsWith('win:'))minimizedWindows=minimizedWindows.filter(x=>'win:'+x.id!=id);if(minDockActive==id)minDockActive=''}
function rememberMinimized(id){minDockQueue=minDockQueue.filter(x=>x!=id);minDockQueue.push(id);while(minDockQueue.length>10){const old=minDockQueue.shift();if(old.startsWith('win:'))minimizedWindows=minimizedWindows.filter(x=>'win:'+x.id!=old);else if(old=='deck'){dr=false;dmin=false}else if(old=='inv'){invAdd=false;invMin=false}else if(old=='undo'){invUndoOpen=false;invUndoMin=false}else if(old=='box'){bxMin=false}}minDockActive=id}
const minDockItems=()=>minDockQueue.map(id=>id.startsWith('win:')?(()=>{const w=minimizedWindows.find(x=>'win:'+x.id==id);return w?{id,label:w.label}:null})():id=='deck'&&dr&&dmin&&cur()&&isUnlocked(cur())?{id,label:'Biblioteca · '+cur().name}:id=='inv'&&invAdd&&invMin?{id,label:'Adicionar cartas'}:id=='undo'&&invUndoOpen&&invUndoMin&&invUndo.length?{id,label:'Histórico de remoções'}:id=='box'&&bx&&bxMin?{id,label:bx.id?'Editar box':'Nova box'}:null).filter(Boolean);
function renderMinimizedDock(){const el=$('#minimized-dock');if(!el)return;const a=minDockItems();if(!a.length){el.classList.remove('on');el.innerHTML='';try{localStorage.removeItem('ygo-minidock-position')}catch{}el.style.left='';el.style.top='';el.style.right='';el.style.bottom='';return}if(!a.some(x=>x.id==minDockActive))minDockActive=a[0].id;const i=a.findIndex(x=>x.id==minDockActive),item=a[i];el.innerHTML=`<div class="minimized-dock-inner"><button type="button" data-a="mindockstep" data-v="-1" aria-label="Painel minimizado anterior">‹</button><span data-dock-drag title="Arraste para mover">${esc(item.label)}</span><small class="minimized-dock-count">${i+1}/${a.length}</small><button type="button" data-a="mindockstep" data-v="1" aria-label="Próximo painel minimizado">›</button><button type="button" class="pri" data-a="mindockexpand">Expandir</button><button type="button" class="x" data-a="mindockclose" aria-label="Fechar painel">×</button></div>`;let p=null;try{p=JSON.parse(localStorage.getItem('ygo-minidock-position')||'null')}catch{}el.classList.add('on');requestAnimationFrame(()=>{if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return;const x=Math.max(6,Math.min(innerWidth-el.offsetWidth-6,p.x)),y=Math.max(6,Math.min(innerHeight-el.offsetHeight-6,p.y));el.style.left=x+'px';el.style.top=y+'px';el.style.right='auto';el.style.bottom='auto';if(x!==p.x||y!==p.y)try{localStorage.setItem('ygo-minidock-position',JSON.stringify({x,y}))}catch{}})}
let dockDrag=null;
document.addEventListener('pointerdown',e=>{if(!e.target.closest('[data-dock-drag]'))return;const el=$('#minimized-dock'),r=el.getBoundingClientRect();dockDrag={dx:e.clientX-r.left,dy:e.clientY-r.top};el.setPointerCapture?.(e.pointerId);e.preventDefault()});
document.addEventListener('pointermove',e=>{if(!dockDrag)return;const el=$('#minimized-dock'),x=Math.max(4,Math.min(innerWidth-el.offsetWidth-4,e.clientX-dockDrag.dx)),y=Math.max(4,Math.min(innerHeight-el.offsetHeight-4,e.clientY-dockDrag.dy));el.style.left=x+'px';el.style.top=y+'px';el.style.right='auto';el.style.bottom='auto'});
document.addEventListener('pointerup',()=>{if(!dockDrag)return;const el=$('#minimized-dock'),r=el.getBoundingClientRect();try{localStorage.setItem('ygo-minidock-position',JSON.stringify({x:r.left,y:r.top}))}catch{}dockDrag=null});
function render(){
 if(view=='make'&&!DM)view='decks';
 $$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v==view));
 $$('.dmonly').forEach(b=>b.style.display=DM?'':'none');
 document.body.classList.toggle('dro',dr&&view=='decks'&&deckMode=='edit');
 $('#app').classList.toggle('wide',view=='make');
 if((view=='ban'||view=='inv')&&lib.src=='inv')lib.src='off';
 $('#app').innerHTML=({home:vHome,decks:vDecks,lib:vLib,ban:vBan,patch:vPatch,sheet:vSheet,ficha:vFicha,make:vMake,box:vBox,inv:vInv})[view]();
 if(view=='home'){const hero=$('.home-hero');if(hero&&S.homeBanner){hero.insertAdjacentHTML('afterbegin',`<img class="home-banner-image" src="${esc(imgUrl(S.homeBanner))}" alt="Imagem de fundo do banner" draggable="false" style="object-position:${Number(S.homeBannerX??50)}% ${Number(S.homeBannerY??50)}%">`)}if(hero&&DM)hero.insertAdjacentHTML('beforeend',`<button type="button" class="home-banner-edit-btn" data-a="homebanneredit">Editar banner</button>`)}
 if(view=='home'){const cols=$('.home-columns');if(cols)cols.insertAdjacentHTML('beforebegin',homeDuelistsHTML())}
 if(view=='home'&&DM){homeFeatureHits=[];const section=$$('.home-panel').at(-1);if(section)section.insertAdjacentHTML('afterbegin',`<div class="home-feature-picker"><select id="homeFeatureSource" aria-label="Origem da carta"><option value="custom">Cartas Revenant</option><option value="official">Cartas oficiais</option></select><input id="homeFeatureQuery" type="search" placeholder="Buscar carta"><button type="button" data-a="homecardsearch">Buscar</button><select id="homeCardPick" aria-label="Carta para destacar"><option value="">Busque uma carta</option></select><button data-a="homeaddfeature">Destacar</button></div>`)}
 if(dmin&&cur()&&isUnlocked(cur())&&!(view=='decks'&&deckMode=='edit'))$('#app').insertAdjacentHTML('beforeend',libraryDockHTML());
 $('#archl').innerHTML=archs().map(a=>`<option value="${esc(a)}">`).join('');
 Array.from(document.querySelectorAll('.dmo')).forEach(b=>b.style.display=((b.id=='dmb'||b.dataset.a=='expdb')?SHOWDM:DM)?'':'none');$$('.pvo').forEach(b=>b.style.display=DM?'none':'');
 hov=null;const hp=$('#hp');if(hp)hp.innerHTML='';
 if(view=='patch'){pnFill();if(latestP())localStorage.setItem('ygo-seen',latestP())}
 $('nav [data-v=patch]').classList.toggle('nw',(DM?pendN()>0:!!hasNewP())&&view!='patch');
 $('#app').dataset.view=view;if(view=='make')syncForm();if(view=='box'&&bx&&DM)bxSearch();if(view=='ban')loadBan();
 if(revEdit()&&!S.revInit&&!Object.keys((S.rev&&S.rev.items)||{}).length){S.revInit=true;save()}
 S.chars.forEach(c=>{const k=favOf(c);if(k&&!isFav(k.id))setFav(k.id);else if(c.fav&&!c.favId&&!k&&!LK.has(c.id)){LK.add(c.id);lookupFav(c.id)}});
 if(view=='decks'&&deckMode=='edit'&&cur()&&isUnlocked(cur()))refreshDeck(cur());
 $('#dmb').textContent=DM?'Modo mestre: ligado':'Modo mestre';hydrate();watch();fitSoon();renderMinimizedDock()}
const hh=()=>document.documentElement.style.setProperty('--hh',document.querySelector('header').offsetHeight+'px');hh();addEventListener('resize',()=>{hh();fitSum();fitChars()});
function clearRuntimeCaches(){done.clear();pend.clear();ADU.clear();IMGC.clear();for(const k in THUMBS)delete THUMBS[k];for(const k in ARTD)delete ARTD[k];BL={};DBM=null;DBP=null;revokePubImgs()}
async function applyRemoteData(j,rawLen){
 const ver=String(j.ver||(rawLen+':'+(j.chars||[]).length+':'+(j.cards||[]).length+':'+((j.patches&&j.patches[0]&&j.patches[0].id)||'')));
 const prevVer=localStorage.getItem('ygo-dver');
 if(prevVer!==ver){
  clearRuntimeCaches();
  await kv.del('DB').catch(()=>{});
  localStorage.setItem('ygo-dver',ver)}
 await adopt(j,false);(j.cards||[]).forEach(migCard);
 const mk=a=>(a||[]).map(x=>({...x,pub:1}));
 const unique=new Map();for(const c of mk(j.chars)){delete c.local;if(!unique.has(c.id))unique.set(c.id,c)}for(const c of P.chars)if(!unique.has(c.id))unique.set(c.id,c);
 S.chars=[...unique.values()];for(const[id,d]of Object.entries(P.edits||{})){const c=S.chars.find(x=>x.id==id);if(c&&isMyChar(c))c.gameSheet=d;else delete P.edits[id]}
 S.cards=mk(j.cards);
 const nextDecks={...(j.decks||{}),...P.decks};
 for(const id in S.mod)if(S.decks[id])nextDecks[id]=S.decks[id];
 S.decks=nextDecks;
 /* preserva apenas cache oficial usado em decks modificados localmente pelo usuário */
 const keepCache={};
 for(const id in S.mod){const d=S.decks[id];if(d)[...(d.main||[]),...(d.extra||[])].forEach(cid=>{if(S.cache[cid])keepCache[cid]=S.cache[cid]})}
 S.cache={...(P.cache||{}),...keepCache,...(j.cache||{})};
 S.rev=j.rev||{items:{}};
 S.boxes=j.boxes||[];S.homeBanner=j.homeBanner||'';S.homeBannerX=Math.max(0,Math.min(100,Number(j.homeBannerX??50)));S.homeBannerY=Math.max(0,Math.min(100,Number(j.homeBannerY??50)));S.homeTitle=String(j.homeTitle||'Seu espaço de duelo');S.homeSubtitle=String(j.homeSubtitle||'Atalhos para seus decks, personagens, cartas e novidades.');S.homeFeatured=Array.isArray(j.homeFeatured)?j.homeFeatured:[];S.homeDuelists=Array.isArray(j.homeDuelists)?j.homeDuelists:[];
 S.patches=j.patches||[];
 if(!cur()&&S.chars[0])S.sel=S.chars[0].id;
 await doSave().catch(()=>{});render();if(hasNewP())toast('Novo patch: '+S.patches[0].v)}
/* recupera cartas oficiais de decks salvos antes da correção */
async function restoreLost(){const miss=new Set(Object.values(S.decks).flatMap(d=>[...d.main,...d.extra]).filter(id=>/^\d+$/.test(id)&&!getCard(id)));if(!miss.size)return;const db=await loadDB();for(const c of db)if(miss.has(String(c.id)))S.cache[c.id]=inf(c);save();render()}
(async()=>{
 if(DM){try{const v=await kv.get('S');if(v)Object.assign(S,v)}catch(e){}
  if(!Object.keys((S.rev&&S.rev.items)||{}).length){try{const r=await fetch('dados.json?v='+Date.now(),{cache:'no-store'});if(r.ok){const j=await r.json(),items=j.rev&&j.rev.items;if(items&&Object.keys(items).length){S.rev={...j.rev,items};await kv.set('S',S).catch(()=>{})}}}catch(e){}}
 }else{try{const v=await kv.get('P');if(v)P={chars:[],decks:{},sel:null,...v}}catch(e){};S.chars=[...P.chars];S.decks={...P.decks};S.cards=[];S.cache={...(P.cache||{})};S.inv=P.inv||{};S.boxes=[];S.rev={items:{}};S.patches=[];S.mod={}}
 S.rev=S.rev&&typeof S.rev=='object'?S.rev:{items:{}};S.rev.items=S.rev.items&&typeof S.rev.items=='object'?S.rev.items:{};S.patches=Array.isArray(S.patches)?S.patches:[];S.chars=Array.isArray(S.chars)?S.chars:[];S.cards=Array.isArray(S.cards)?S.cards:[];S.decks=S.decks&&typeof S.decks=='object'?S.decks:{};S.cache=S.cache&&typeof S.cache=='object'?S.cache:{};S.packProgress=normalizePackProgress(S.packProgress);P.packProgress=normalizePackProgress(P.packProgress);S.packHistory=Array.isArray(S.packHistory)?S.packHistory.slice(-50):[];P.packHistory=Array.isArray(P.packHistory)?P.packHistory.slice(-50):[];S.cards.forEach(migCard);
 try{if(DM)await internLocal();await loadRefs()}catch(e){}
 if(!DM&&P.sel&&S.chars.some(c=>c.id==P.sel))S.sel=P.sel;if(!S.sel&&S.chars[0])S.sel=S.chars[0].id;
 render();hh();
 if(DM)setTimeout(()=>['TCG','OCG'].forEach(f=>fetchBL(f).catch(()=>{})),1500);
 /* Conteúdo do mestre: sempre busca a versão mais recente (sem cache) e limpa dados antigos quando a versão muda. */
 if(!DM)fetch('dados.json?v='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():null).then(async txt=>{if(!txt)return;
  await applyRemoteData(JSON.parse(txt),txt.length);await restoreLost()}).catch(()=>{});
})();
