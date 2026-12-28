/* ===== Hak & kewajiban perpajakan menurut pembukuan.
   Akun dan jenis transaksi menentukan pajak yang seharusnya (web/hak-wajib.js), lalu dibandingkan dengan pajak yang sudah dijurnal.
   Saldo akun pajak (termasuk utang tahun lalu) dari web/pajak-inti.js. Layar perkiraan yang lama ada di tab perkiraan-pajak. ===== */
(()=>{
const nm=a=>COA[a]?COA[a][0]:a,n0=v=>Math.abs(v)<.5?'–':rp(v);
/* yang selalu tampil walaupun nol, supaya jelas memang belum ada catatannya */
const UTAMA=['2191-01','2191-04','2191-05','2191-06','2191-03','1423-01','1423-03','1423-05'],PPN=['2191-01','1423-01'];
const masa=()=>{const v=+ST.km,m=v>=1&&v<=ST.per?v:window.__masaAwal();return ST.hkT?{dari:1,sampai:ST.per,teks:'Januari s.d. '+BLNL[ST.per-1]+' '+Y}:{dari:m,sampai:m,teks:BLNL[m-1]+' '+Y}};
function buku(p){const e=EM[p.sampai],W=window.__awalJurnal(e),npkp=SS().setup.pkp===false;
 const L=PajakInti.mutasiPajak({J:e.J.filter(j=>j.vch!=='SA'&&!W.has(j.vch)),awal:window.__saldoAwal(e),dari:p.dari,sampai:p.sampai,masa:j=>mon(j.tgl),tampil:UTAMA.filter(a=>COA[a]&&!(npkp&&PPN.includes(a)))});
 return {wajib:L.filter(r=>r.g==='wajib'),hak:L.filter(r=>r.g==='hak')}}

/* ---------- akun lama 2191-02 (semua PPh jadi satu) dipisah per jenis ----------
   Akunnya tidak bisa dipilih lagi. Isi yang terlanjur ada dipindah per transaksi, karena satu akun klien bisa memuat beberapa jenis pajak. */
const GB='2191-02',TUJ=[['2191-03','PPh Badan (25/29)'],['2191-04','PPh 21'],['2191-05','PPh 23'],['2191-06','PPh 4 ayat (2)'],['2191-07','PPh 22'],['2191-08','PPh 26'],['2191-01','PPN'],['2191-10','Denda/sanksi pajak']];
const memuat=x=>JSON.stringify(x).includes('"'+GB+'"');
const bukuK=()=>{const S=SS(),e=EM[12];return BukuKlien.susun({J:e.J,ds:e.ds,coa:S.coaKlien,map:S.glMap,saKlien:S.saKlien})};
function isiGabung(){const S=SS(),ada=(S.sa&&S.sa[GB])||S.docs.some(memuat)||S.drafts.some(memuat);if(!ada)return [];
 const v=x=>{const y=docs.find(z=>z.id===x.id),J=(y&&y.J)||(x.jl||[]).map(j=>({a:j[0],d:+j[1]||0,k:+j[2]||0}));return J.filter(j=>j.a===GB).reduce((s,j)=>s+j.k-j.d,0)};
 return [...(S.sa&&S.sa[GB]?bukuK().baris.filter(b=>b.vch==='SA'&&b.app===GB).map(b=>({id:'sa|'+(b.klien?b.kode:''),kode:b.klien?b.kode:'',t:'',ket:'Saldo awal'+(b.klien?' '+b.kode+' '+(((S.coaKlien||{})[b.kode]||{}).n||''):''),n:b.k-b.d})):[]),
  ...S.docs.filter(memuat).map(x=>({id:'d|'+x.id,t:x.tgl,ket:x.ket||x.no||'',n:v(x)})),...S.drafts.filter(memuat).map(x=>({id:'u|'+x.id,t:x.tgl,ket:(x.ket||x.no||'')+' (di Kotak verifikasi)',n:v(x)}))]}
const bolehPisah=()=>['transaction:update','transaction:approve','transaction:post','opening-balance:update','master:manage'].every(p=>CoreLS.boleh(p));
/* saran dari keterangan transaksinya; yang tidak menyebut pasal dibiarkan kosong */
const PSL=[[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*21\b/i,'2191-04'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*22\b/i,'2191-07'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*23\b/i,'2191-05'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*26\b/i,'2191-08'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*4\b|pph\W*final/i,'2191-06'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*(25|29)\b|pph\W*badan|pajak tahunan/i,'2191-03']];
const sebut=t=>{if(/\b(denda|sanksi|stp)\b/i.test(t))return '2191-10';const h=PSL.filter(([re])=>re.test(t));return h.length===1?h[0][1]:''};
const bacaPisah=f=>{const P={};f.querySelectorAll('[name=p]').forEach(s=>{const id=s.dataset.id;P[id]=s.value==='bagi'?Object.fromEntries([...f.querySelectorAll(`[data-bg="${CSS.escape(id)}"]`)].map(i=>[i.dataset.a,+i.value||0]).filter(x=>x[1])):s.value});return P};
function ringkasPisah(f){const P=bacaPisah(f),T={};let kosong=0;isiGabung().forEach(r=>{const p=P[r.id];if(!p)kosong++;else if(typeof p==='string')T[p]=(T[p]||0)+r.n;else Object.entries(p).forEach(([a,v])=>{T[a]=(T[a]||0)+(r.n<0?-v:v)})});
 const L=TUJ.filter(t=>t[0] in T),min=L.filter(t=>T[t[0]]<-.5);
 return `<b>Sisa utang sesudah dipisah:</b> ${L.map(t=>`${esc(t[1])} ${n0(T[t[0]])}`).join(' · ')||'–'}${kosong?`. ${kosong} baris belum dipilih.`:'.'}${min.length?`<br><b style="color:var(--red)">${min.map(t=>esc(t[1])).join(' dan ')} jadi minus: yang dibayar lebih besar dari saldo awalnya. Pilih "Dibagi beberapa jenis" di baris saldo awal, lalu isi bagiannya.</b>`:''}`}
function kartuPisah(){const L=isiGabung();if(!L.length)return '';const pil=(n,a,v='',bagi)=>`<select ${a} aria-label="Jenis pajak ${esc(n)}"><option value="">Belum tahu, tanya klien</option>${opt(TUJ,v)}${bagi?'<option value="bagi">Dibagi beberapa jenis</option>':''}</select>`;
 return `<div class="card" id="hkPisah" style="margin-bottom:16px"><h3>E. Utang pajak tahun lalu dan cicilannya</h3><p class="hint" style="margin-top:0">Ini utang pajak yang di pembukuan masih digabung dalam satu akun, umumnya dari tahun sebelumnya. Pilih tiap baris itu pajak apa. Kalau belum tahu, tanyakan ke klien dulu. Yang sudah terisi hanya saran dari keterangannya, jadi periksa lagi. Jumlah utangnya tidak berubah.</p>
 ${bolehPisah()?`<form id="hkPisahF" novalidate><p><label style="display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap">Isi semua baris yang masih kosong dengan ${pil('baris yang masih kosong','id="hkSemua"')}</label></p>${tbl(['Tanggal','Keterangan','>Utang / (dibayar)','Ini pajak apa?'],L.map(r=>`<tr><td>${r.t?fds(r.t):'–'}</td><td>${esc(r.ket)}</td><td class="r">${n0(r.n)}</td><td>${pil(r.ket,`name="p" data-id="${esc(r.id)}"`,r.n<0?sebut(r.ket):'',r.n>0)}<div class="hkBagi" hidden>${TUJ.map(t=>`<label>${esc(t[1])}<input type="number" min="0" step="any" data-bg="${esc(r.id)}" data-a="${t[0]}"></label>`).join('')}<small class="hint">Jumlahnya harus ${n0(r.n)}</small></div></td></tr>`),'stack')}<p class="note i" id="hkSisa" style="margin-top:12px">Pilih jenis pajaknya dulu.</p><div class="acts" style="justify-content:flex-start;margin-top:12px"><button class="btn">Simpan per jenis pajak</button></div></form>`:'<p class="hint">Pemisahan dilakukan oleh yang berhak mengubah jurnal dan saldo awal.</p>'}</div>`}
/* mengganti kode akun di mana pun ia tersimpan dalam satu transaksi: baris jurnal, akun biaya, pasangan akun klien */
const gantiKode=(x,a)=>{if(Array.isArray(x))x.forEach((v,i)=>{if(v===GB)x[i]=a;else gantiKode(v,a)});else if(x&&typeof x==='object')Object.keys(x).forEach(k=>{if(x[k]===GB)x[k]=a;else gantiKode(x[k],a)})};
/* satu baris jurnal dibagi ke beberapa akun; baris pendampingnya (jlm, akun klien) ikut dibagi */
function bagiKode(x,p){const J=x.jl||[],i=J.findIndex(j=>j[0]===GB),E=Object.entries(p),D=E.map(([a,v])=>{const j=[...J[i]];j[0]=a;j[+j[1]?1:2]=v;return j});J.splice(i,1,...D);if(Array.isArray(x.jlm)&&x.jlm.length>i)x.jlm.splice(i,1,...D.map(()=>x.jlm[i]));
 if(Array.isArray(x.kl))x.kl=x.kl.flatMap(e=>e[1]===GB?E.map(([a,v])=>[e[0],a,(+e[2]<0?-1:1)*v]):[e])}
function pisahkan(P){const S=SS(),L=isiGabung(),kunci=S.setup.kunci||'';
 if(!bolehPisah())throw Error('Anda tidak berhak mengubah jurnal dan saldo awal.');
 const boleh=a=>TUJ.some(t=>t[0]===a);
 L.forEach(r=>{const p=P[r.id];if(typeof p==='string'?!boleh(p):!p)throw Error('Pilih jenis pajak untuk semua baris dulu.');if(typeof p==='string')return;
  const E=Object.entries(p);if(!E.length||E.some(([a,v])=>!boleh(a)||!(v>0))||Math.abs(E.reduce((s,e)=>s+e[1],0)-Math.abs(r.n))>=1)throw Error('Pembagian "'+r.ket+'" harus berjumlah Rp'+rp(Math.abs(r.n))+'.');
  if(!r.id.startsWith('sa|')){const x=[...S.docs,...S.drafts].find(z=>r.id.slice(2)===String(z.id));if((x.jl||[]).filter(j=>j[0]===GB).length!==1||(x.kl||[]).filter(e=>e[1]===GB).length>1)throw Error('"'+r.ket+'" tidak bisa dibagi di sini. Pilih satu jenis, atau ubah jurnalnya.')}});
 const besar=p=>typeof p==='string'?p:Object.entries(p).sort((a,b)=>b[1]-a[1])[0][0];
 if(S.sa&&S.sa[GB]&&S.setup.saKunci)throw Error(S.setup.saKunci.jab==='otomatis'?'Saldo awalnya berasal dari tahun '+TAHUN.lalu+'. Buka tahun itu dulu, lalu pisahkan di sana.':'Saldo awal sudah dikunci. Buka dulu di Saldo awal, Cek & kunci.');
 if(kunci&&S.docs.some(x=>memuat(x)&&x.tgl<=kunci))throw Error('Periode s.d. '+fd(kunci)+' sudah dikunci. Buka kuncinya dulu.');
 const nilaiSA={};bukuK().baris.forEach(b=>{if(b.vch==='SA'&&b.klien){if(b.app===GB&&typeof P['sa|'+b.kode]!=='string')return;const a=b.app===GB?P['sa|'+b.kode]:b.app;nilaiSA[b.kode+'|'+a]=(nilaiSA[b.kode+'|'+a]||0)+b.d-b.k}});
 const hit={};L.forEach(r=>{if(r.id.startsWith('sa|')){const p=P[r.id];Object.entries(typeof p==='string'?{[p]:Math.abs(r.n)}:p).forEach(([a,v])=>{S.sa[a]=(S.sa[a]||0)-(r.n<0?-v:v)});if(r.kode)hit[r.kode]={[besar(p)]:1e9}}});delete S.sa[GB];
 [['d|',S.docs],['u|',S.drafts]].forEach(([w,D])=>D.filter(memuat).forEach(x=>{const p=P[w+x.id],a=besar(p);(x.kl||[]).forEach(e=>{if(e[1]===GB){const h=hit[e[0]]=hit[e[0]]||{};h[a]=(h[a]||0)+1}});if(typeof p==='string')gantiKode(x,a);else bagiKode(x,p)}));
 /* akun klien mengikuti saldo awalnya, atau jenis yang paling sering dipakai; tanpa keduanya dikosongkan supaya dipilih orang */
 const G=S.glMap||{},K=S.coaKlien||{},kena=new Set(L.flatMap(r=>typeof P[r.id]==='string'?[P[r.id]]:Object.keys(P[r.id])));Object.keys(G).filter(k=>G[k]===GB).forEach(k=>{const h=Object.entries(hit[k]||{}).sort((a,b)=>b[1]-a[1])[0];if(h)G[k]=h[0];else delete G[k]});
 const W={...(S.saKlien||{})};Object.entries(BukuKlien.kelompok(K,G)).forEach(([a,Q])=>{if(kena.has(a))Q.forEach((k,i)=>{const v=nilaiSA[k+'|'+a]||0;if(i&&v)W[k]=v;else delete W[k]})});S.saKlien=W;
 ST.ck=null;logAct('Memisahkan utang PPh gabungan per jenis',L.length+' baris dari 2191-02 ke '+[...kena].sort().join(', '));SIM.commit();if(window.__segarAkun)window.__segarAkun();return L.length}
window.__pisahPph={isi:isiGabung,jalan:pisahkan};
const segarPisah=e=>{const f=e.target.closest&&e.target.closest('#hkPisahF');if(!f)return;if(e.target.id==='hkSemua'&&e.target.value){f.querySelectorAll('[name=p]').forEach(s=>{if(!s.value)s.value=e.target.value});e.target.value=''}
 if(e.target.name==='p')e.target.nextElementSibling.hidden=e.target.value!=='bagi';document.getElementById('hkSisa').innerHTML=ringkasPisah(f)};
V.addEventListener('change',segarPisah);V.addEventListener('input',segarPisah);
const cssP=document.createElement('style');cssP.textContent='.hkBagi{display:grid;gap:6px;margin-top:8px}.hkBagi[hidden]{display:none}.hkBagi label{display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:13px}.hkBagi input{width:150px;text-align:right;min-height:36px;border:1px solid var(--line);border-radius:8px;padding:0 8px;background:var(--card);color:var(--ink);font:inherit}';document.head.appendChild(cssP);
V.addEventListener('submit',e=>{if(e.target.id!=='hkPisahF')return;e.preventDefault();e.stopPropagation();const P=bacaPisah(e.target);let n;try{n=pisahkan(P)}catch(x){toast(x.message);return}rerender();toast(n+' baris sudah dipisah per jenis pajak')},true);

/* ---------- kewajiban dan hak per transaksi (hitungannya di web/hak-wajib.js) ----------
   S.petaPajak = {akun: jenis pajak}  : pilihan orang untuk satu akun, mengalahkan bawaan
   S.pajakTrx  = {id transaksi: {nama, ke, p:{akun:{k,al}}}} : nama, pasangan jurnal pajak, dan pilihan untuk satu transaksi */
const HW=HakWajib,peta=()=>SS().petaPajak||{},trx=()=>SS().pajakTrx||{};
const bolehPajak=()=>CoreLS.boleh('tax:update'),bolehUsul=()=>CoreLS.boleh('transaction:create')&&CoreLS.boleh('transaction:submit');
const JH={'1423-02':'h00','1423-04':'h22','1423-05':'h23'};
function bacaBuku(){const e=EM[12],W=window.__awalJurnal(e),S=SS(),B=BukuKlien.susun({J:e.J,ds:e.ds,coa:S.coaKlien,map:S.glMap,saKlien:S.saKlien}).baris,G=new Map(),npkp=S.setup.pkp===false;
 B.forEach(b=>{const x=b.src;if(!x||typeof x!=='object'||W.has(b.vch))return;if(!G.has(x))G.set(x,new Map());const M=G.get(x),k=(b.klien?'':'app:')+b.kode,l=M.get(k);if(l)l.v+=b.d-b.k;else M.set(k,{key:k,kode:b.kode,app:b.app,nm:b.klien?((S.coaKlien||{})[b.kode]||{}).n||nm(b.app):nm(b.app),v:b.d-b.k})});
 const CIm=a=>{const c=(window.__mapSt(a)||{}).c;return c?{a:c[0],pph:c[8],kop:c[9]}:{}},g21={};for(let m=1;m<=12;m++)window.__g21(m).forEach(r=>{const o=g21[r.id]=g21[r.id]||{};o[r.a]=r.cara==='buku'?r.pot+(r.L.some(l=>l.th)?r.kurang||0:Math.max(0,r.kurang||0)):/^(isi|master|deskripsi|gabung)$/.test(r.cara)?r.p:null});
 const nota=new Map();docs.forEach(x=>{if(x.jenis==='Penjualan'&&x.no)nota.set(x.no+'|'+x.mitra,x)});const potong={};
 docs.forEach(x=>{if(x.jenis==='Terima'&&+x.pphPel){const s=nota.get(x.ref+'|'+x.mitra);if(s)(potong[s.id]=potong[s.id]||[]).push({k:x.pphPelJ==='PPh 22'?'h22':'h23',v:+x.pphPel,dasar:s.dpp})}});
 return docs.filter(x=>x.tgl&&+x.tgl.slice(0,4)===Y&&!W.has(x.vch)).map(x=>{const m=mon(x.tgl),T=taxOf([x]),L=[...(G.get(x)||new Map()).values()].map(l=>({...l,ci:CIm(l.app)}));
  const kena=x.jenis==='Penjualan'?(x.lines||[]).filter(l=>l.ppnOn).reduce((s,l)=>s+(l.dppP??l.dpp),0):0,terkait=x.jenis==='Terima'&&nota.has(x.ref+'|'+x.mitra);
  return {id:x.id,tgl:x.tgl,vch:x.vch,nama:x.mitra&&x.mitra!=='–'?x.mitra:'',ket:x.ket||(x.lines||[]).map(l=>l.brg).filter(Boolean).join(', ')||x.no||'',auto:!!x.auto,balik:x.sub==='Jurnal balik',kor:x.sub==='Jurnal koreksi'||!!x.retur,hkw:!!x.hkw,ke:x.hkw?x.hkw.trx:x.sub==='Jurnal koreksi'?x.ref:null,jurnal:x.jenis==='Lain',
   L,T:{21:T.pph21[m],23:T.pph23[m],42:T.pph42[m],22:T.pph22[m],26:T.pph26[m]},ppnK:{dasar:kena||T.dppK[m],ppn:T.ppnK[m]},ppnM:npkp?{}:{dasar:T.dppM[m],ppn:T.ppnM[m]},bebasPpn:x.jenis==='Penjualan'&&!(x.lines||[]).some(l=>l.ppnOn),
   form:x.jenis==='Biaya'?{pphJ:x.pphJ||'',persen:(+x.pphT||0)*100,dasar:x.dpp}:null,g21:g21[x.id]||{},
   dipotong:potong[x.id]||(terkait?[]:L.filter(l=>JH[l.app]).map(l=>({k:JH[l.app],v:l.v,dasar:0,app:l.app,nm:l.nm})))}})}
/* PPh 25 dan PPh final dihitung per masa, bukan per transaksi */
function perMasa(){const s=SS().setup,L=[],fin=s.skema==='final',set=(re,m)=>SETOR.filter(z=>re.test(z.pajak)&&z.masa===m),akhir=m=>D(m,lastDay(m)),p25=fin?0:+s.pph25||0,F=fin?SIM.finalBln():[];
 const put=(m,pj,a,seh,dij,dasar,t,ket)=>L.push({id:'m|'+pj+'|'+m,tgl:akhir(m),kode:a,nm:nm(a),app:a,nama:'Kas negara',ket:ket+' '+BLNL[m-1]+' '+Y,g:'wajib',pj,k:'',st:'pasti',dasar,t,seh,dij,belum:Math.max(0,seh-dij),lebih:Math.max(0,dij-seh),masa:1});
 for(let m=1;m<=12;m++){if(p25)put(m,'PPh 25','1423-03',p25,set(/^PPh 25$/,m).reduce((a,z)=>a+z.nilai,0),null,null,'Angsuran masa');
  if(F[m])put(m,'PPh final 0,5%','5399-02',F[m],set(/final/i,m).reduce((a,z)=>a+z.nilai,0),docs.reduce((a,x)=>a+(mon(x.tgl)===m?(x.J||[]).reduce((t,j)=>t+(/^40/.test(j.a)&&j.a!=='4004-03'?j.k-j.d:0),0):0),0),.5,'Omzet')}
 SETOR.filter(z=>z.pajak==='PPh 25'&&z.masa>=1&&!fin).forEach((z,i)=>L.push({id:'s25|'+i,tgl:z.tgl,bln:z.masa,kode:'1423-03',nm:nm('1423-03'),app:'1423-03',nama:'Kas negara',ket:'Angsuran masa '+BLNL[z.masa-1]+' '+Y,g:'hak',pj:'PPh 25 sudah disetor',k:'',st:'pasti',dasar:null,t:null,seh:z.nilai,dij:z.nilai,belum:0,lebih:0,masa:1}));return L}
/* satu susunan dipakai layar, unduhan, dan tombol; dihitung ulang tiap layar digambar */
let HK=null;
const semua=()=>{const s=SS().setup,H=HW.susun({docs:bacaBuku(),peta:peta(),trx:trx(),pkp:s.pkp===true?true:s.pkp===false?false:null,pkpTgl:s.pkpTgl||''});return {...H,rows:[...H.rows,...perMasa()]}};
function hitung(p){const H=semua(),di=r=>{const m=r.bln||mon(r.tgl);return m>=p.dari&&m<=p.sampai},R=H.rows.filter(di);
 return HK={p,H,rows:R,wajib:HW.ringkas(R.filter(r=>r.g!=='hak')),hak:HW.ringkas(R.filter(r=>r.g==='hak')),tanya:HW.tanya(R),lepas:H.lepas.filter(di),
  tunggu:new Set(DRAFT.concat(SS().drafts||[]).filter(d=>d.hkw).map(d=>d.hkw.trx+'|'+d.hkw.pj))}}
const tot=(L,k)=>L.reduce((s,r)=>s+(r[k]||0),0),persen=t=>t==null?'–':String(Math.round(t*1000)/1000).replace('.',',')+'%';
const ci=r=>{const c=(window.__mapSt(r.app)||{}).c;return c?c[0]+' '+c[1]:''};
const coaSel=r=>{const c=ci(r);return `<b>${esc(r.kode)}</b> ${esc(r.nm)}${c&&c.split(' ')[0]!==r.kode?`<br><small class="hint">Coretax ${esc(c)}</small>`:''}`};
const jenisSel=(g,nama,attr,v,kosong)=>`<select ${attr} aria-label="Jenis pajak ${esc(nama)}"><option value="">${esc(kosong)}</option>${opt(HW.pilihan(g),v||'')}</select>`;
const sisi=r=>r.key&&r.key.startsWith('h|')?'hak':r.g==='jual'?'jual':'wajib';

/* semua transaksi tampil satu per satu; tombol jenis pajak hanya untuk menyaring */
const satukan=L=>({pj:'',rows:L.flatMap(o=>o.rows).sort((a,b)=>a.tgl<b.tgl?-1:a.tgl>b.tgl?1:0),...Object.fromEntries(['dasar','seh','dij','belum','kosong'].map(k=>[k,tot(L,k)]))});
const daftar=(L,g)=>{if(!L.length)return `<p class="note" style="margin:0">${g==='hak'?'Belum ada hak pajak di masa ini.':'Tidak ada transaksi yang menimbulkan kewajiban pajak di masa ini.'}</p>`;
 if(L.length===1)return rincian(L[0],L,g);const pilih=(ST.hkF||{})[g]||'',o=L.find(z=>z.pj===pilih),n=L.reduce((a,z)=>a+z.rows.length,0),c=(pj,t,j)=>`<button type="button" class="chip${(o?o.pj:'')===pj?' on':''}" data-hf="${g}" data-v="${esc(pj)}">${esc(t)} <small class="hint">${j}</small></button>`;
 return `<div class="chips" style="margin-bottom:12px">${c('','Semua',n)}${L.map(z=>c(z.pj,z.pj,z.rows.length)).join('')}</div>${rincian(o||satukan(L),o?[o]:L,g)}`};

const namaSel=r=>r.nama?esc(r.nama):r.masa||!bolehPajak()?'<small class="hint">Nama belum ada</small>':ST.hkN===r.id?`<input class="hkNm" list="hkMitra" data-doc="${esc(String(r.doc))}" placeholder="Nama lawan transaksi" aria-label="Nama lawan transaksi">`:`<button type="button" class="hkL" data-hn="${esc(r.id)}" title="Klik untuk mengisi">Nama belum ada, isi</button>`;
function rincian(o,G,g){const L=o.rows,maks=(ST.hkS||{})[g]?1e9:100,B=L.slice(0,maks),ada=bolehPajak()&&L.some(r=>!r.masa&&r.pj!=='PPN masukan');
 const sel=r=>{const tg=HK.tunggu.has(r.doc+'|'+r.pj);return `<tr${r.vch?` data-hv="${esc(r.vch)}" tabindex="0"`:''}><td data-l="Tanggal" style="white-space:nowrap">${fds(r.tgl)}</td><td data-l="COA">${coaSel(r)}</td><td data-l="Nama">${namaSel(r)}</td><td data-l="Keterangan"><small>${esc(r.ket||'–')}</small></td><td class="r" data-l="Dasar">${r.dasar==null?'–':n0(r.dasar)}</td><td data-l="Pajak"><b>${esc(r.pj)}</b>${r.k==='21'?'<br><small class="hint">TER</small>':r.t==null?'':`<br><small class="hint">${persen(r.t)}</small>`}</td><td class="r" data-l="Pajak seharusnya">${r.seh==null?'<small class="hint">belum bisa dihitung</small>':n0(r.seh)}</td><td class="r" data-l="Sudah dijurnal">${n0(r.dij)}</td><td class="r" data-l="Belum dijurnal">${r.belum==null?'–':r.belum?`<b style="color:var(--red)">${n0(r.belum)}</b>`:'–'}${r.lebih?`<br><small class="hint">lebih ${n0(r.lebih)}</small>`:''}${tg?'<br>'+pill('menunggu disetujui','p-info'):''}${!ada||r.masa||r.pj==='PPN masukan'?'':`<br><button type="button" class="hkL" data-hu="${esc(r.id)}">Ubah</button>`}</td></tr>${ST.hkU===r.id?`<tr class="hkForm"><td colspan="9">${formUbah(r)}</td></tr>`:''}`};
 return `<div class="hkD">
 ${o.kosong?`<p class="note" style="margin:0 0 12px">${o.kosong} transaksi PPh 21 belum bisa dihitung karena belum ada rincian pegawainya (nama, status PTKP, gaji). Kewajibannya tetap ada. <a href="#perkiraan-pajak">Isi rincian pegawai</a></p>`:''}
 <div class="scroll"><table class="stack hkT"><thead><tr>${['Tanggal','COA','Nama','Keterangan','>Dasar','Pajak','>Pajak seharusnya','>Sudah dijurnal','>Belum dijurnal'].map(h=>`<th${h[0]==='>'?' class="r"':''}>${h.replace('>','')}</th>`).join('')}</tr></thead><tbody>${B.map(sel).join('')}<tr class="tot"><td colspan="4">Jumlah ${L.length} transaksi</td><td class="r">${o.pj?n0(o.dasar):''}</td><td></td><td class="r">${n0(o.seh)}</td><td class="r">${n0(o.dij)}</td><td class="r">${n0(o.belum)}</td></tr></tbody></table></div>
 ${L.length>maks?`<p><button type="button" class="btn s o" data-hs="${g}">Tampilkan semua ${L.length} transaksi</button></p>`:''}${G.map(bawah).join('')}</div>`}
/* di bawah daftar: jurnal pajak yang belum dipasangkan dan tombol usulan, per jenis pajak */
function bawah(o){const L=o.rows,usul=L.filter(r=>r.belum>0&&HW.AKUN[r.pj]&&!r.masa&&!HK.tunggu.has(r.doc+'|'+r.pj)),LP=HK.lepas.filter(z=>z.pj===o.pj);
 return (LP.length?`<div class="note" style="margin-top:12px"><b>${esc(o.pj)} Rp${rp(tot(LP,'v'))} dijurnal terpisah dan belum tahu untuk transaksi yang mana.</b> Pasangkan dulu supaya tidak dijurnal dua kali.${tabelLepas(LP,L)}</div>`:'')+
 (o.pj==='PPh 25'||/final/.test(o.pj)?(o.belum?`<div class="acts" style="justify-content:flex-start;margin-top:12px"><a class="btn s o" href="#lapor">Catat setoran ${esc(o.pj)}</a></div>`:''):usul.length&&bolehUsul()?panelUsul(o,usul):'')}
const tabelLepas=(LP,L)=>tbl(['Tanggal','Keterangan','>Pajak','Untuk transaksi'],LP.map(z=>`<tr data-hv="${esc(z.vch)}"><td style="white-space:nowrap">${fds(z.tgl)}</td><td>${esc(z.ket||z.vch)}</td><td class="r">${n0(z.v)}</td><td>${bolehPajak()&&L.length?`<select class="hkKe" data-doc="${esc(String(z.doc))}" aria-label="Transaksi asal"><option value="">Belum dipasangkan</option>${opt(L.filter(r=>r.belum>0||r.seh==null).slice(0,300).map(r=>[String(r.doc),fds(r.tgl)+' · '+(r.nama||r.ket||r.vch).slice(0,50)+' · '+(r.seh==null?rp(r.dasar):rp(r.belum))]),'')}</select>`:'–'}</td></tr>`),'stack');
const formUbah=r=>`<form class="hkUbah" data-id="${esc(r.id)}" novalidate><label>Jenis pajak transaksi ini${jenisSel(sisi(r),r.ket,'name="k"',r.sendiri?r.k:'tidak','Ikut peta akun')}</label><label>Alasan<input name="al" list="hkAlasan" value="${esc(r.al||'')}" placeholder="Wajib diisi kalau tidak kena, mis. punya SKB"></label><button class="btn s">Simpan</button><button type="button" class="btn s o" data-hu="">Batal</button></form>`;
function panelUsul(o,U){const doc=r=>docs.find(x=>x.id===r.doc),n=U.filter(r=>{const u=HW.usulan(r,(doc(r)||{}).J.map(j=>[j.a,j.d,j.k]),'');return u&&!u.utang}).length,jual=o.pj==='PPN keluaran';
 if(ST.hkP!==o.pj)return `<div class="acts" style="justify-content:flex-start;margin-top:12px"><button type="button" class="btn" data-hp="${esc(o.pj)}">Buat usulan jurnal ${esc(o.pj)} (${U.length} transaksi)</button></div>`;
 return `<form id="hkUsul" class="note i" data-pj="${esc(o.pj)}" style="margin-top:12px" novalidate><b>${U.length} usulan jurnal ${esc(o.pj)}, jumlah Rp${rp(tot(U,'belum'))}</b><p style="margin:6px 0">Usulan masuk ke Kotak Verifikasi dan baru jadi jurnal setelah disetujui.${U.length-n?` ${U.length-n} transaksi masih ${jual?'berupa piutang, jadi piutangnya ditambah':'berupa utang, jadi utangnya dikurangi'}.`:''}</p>
 ${n?`<fieldset><legend>${n} transaksi sudah ${jual?'diterima':'dibayar'} penuh. Pajaknya:</legend><label class="chk"><input type="radio" name="lunas" value="tagih"> Ditagih ke ${jual?'pelanggan':'penerima pembayaran'} (masuk Piutang Lain-lain)</label><label class="chk"><input type="radio" name="lunas" value="beban"> Ditanggung perusahaan (masuk Beban Usaha Lainnya, periksa juga koreksi fiskalnya)</label></fieldset>`:''}
 <div class="acts" style="justify-content:flex-start;margin-top:10px"><button class="btn">Kirim ke Kotak Verifikasi</button><button type="button" class="btn o" data-hp="">Batal</button></div></form>`}

/* C. isi akunnya bercampur: orang yang menentukan */
const SEBAB={campur:'Isi akunnya bisa kena pajak yang berbeda',kata:'Keterangannya menyebut jasa, sewa, atau upah',tanpaPpn:'Penjualan yang barangnya ditandai tanpa PPN',potong:'Pendapatan jasa: apakah pelanggan memotong PPh?',pkp:'Status PKP belum diisi di Profil usaha'};
function kartuTanya(T){if(!T.length)return '<p class="note g" style="margin:0">Tidak ada transaksi yang belum jelas pajaknya di masa ini.</p>';const b=bolehPajak(),g=o=>o.sebab==='potong'?'hak':o.g==='jual'?'jual':'wajib';
 const L=T.flatMap((o,i)=>o.rows.map(r=>({r,o,i}))).sort((a,b)=>a.r.tgl<b.r.tgl?-1:a.r.tgl>b.r.tgl?1:0),B=(ST.hkS||{}).tanya?L:L.slice(0,100);
 return `<form id="hkTanya" novalidate><div class="scroll"><table class="stack hkT"><thead><tr><th>Tanggal</th><th>COA</th><th>Nama</th><th>Keterangan</th><th class="r">Nilai</th><th>Jenis pajak</th></tr></thead><tbody>${B.map(({r,o,i})=>`<tr data-hv="${esc(r.vch)}" tabindex="0"><td data-l="Tanggal" style="white-space:nowrap">${fds(r.tgl)}</td><td data-l="COA">${coaSel(r)}</td><td data-l="Nama">${namaSel(r)}</td><td data-l="Keterangan"><small>${esc(r.ket||'–')}</small><br><small class="hint">${esc(SEBAB[o.sebab])}</small></td><td class="r" data-l="Nilai">${n0(r.dasar)}</td><td data-l="Jenis pajak">${o.sebab==='pkp'?'<a class="btn s o" href="#profil">Isi status PKP</a>':b?jenisSel(g(o),r.ket,`data-qt="${esc(r.id)}" data-qg="${i}"`,'','Pilih jenis pajak')+(o.rows.length>1?`<br><button type="button" class="hkL" data-hc="${i}" hidden>Samakan ${o.rows.length} transaksi akun ini</button>`:''):'–'}</td></tr>`).join('')}</tbody></table></div>
 ${L.length>B.length?`<p><button type="button" class="btn s o" data-hs="tanya">Tampilkan semua ${L.length} transaksi</button></p>`:''}
 ${b&&T.some(o=>o.sebab!=='pkp')?'<div class="acts" style="justify-content:flex-start;margin-top:12px"><button class="btn">Simpan pilihan</button></div>':''}</form>`}

/* D. saldo akun pajak di buku besar sejak 1 Januari */
const kolom=[['awal','Saldo tahun lalu'],['tambah','Bertambah tahun ini'],['kurang','Berkurang tahun ini'],['akhir','Sisa']];
const saldoPajak=p=>{const B=buku({dari:1,sampai:p.sampai}),f=L=>L.map(r=>({...r,kurang:r.bayar+r.lain})).filter(r=>[r.awal,r.tambah,r.kurang,r.akhir].some(v=>Math.abs(v)>=.5));return {wajib:f(B.wajib),hak:f(B.hak)}};
let DM=[];
const tabelSaldo=L=>tbl(['Kode','Nama akun',...kolom.map(k=>'>'+k[1])],L.map(r=>{const i=r.J.length?DM.push(r)-1:-1;return `<tr${i>=0?` data-hk="${i}" tabindex="0" style="cursor:pointer"`:''}><td style="white-space:nowrap"><b>${esc(r.a)}</b></td><td>${esc(nm(r.a))}${i>=0?' <span class="tlk">lihat ›</span>':''}</td>${kolom.map(k=>`<td class="r">${k[0]==='akhir'?'<b>'+n0(r.akhir)+'</b>':n0(r[k[0]])}</td>`).join('')}</tr>`}).concat(`<tr class="tot"><td></td><td>Jumlah</td>${kolom.map(k=>`<td class="r">${n0(tot(L,k[0]))}</td>`).join('')}</tr>`));

/* peta akun: bawaan aplikasi, bisa diganti per perusahaan */
const namaJenis=k=>k==='?'?'Masuk Belum teridentifikasi':k==='tidak'||!k?'Tidak kena pajak':(HW.J[k]||{}).n||k;
function kartuPeta(H){const P=peta(),b=bolehPajak(),L=ST.hkPS?H.akun:H.akun.filter(a=>a.bawaan||P[a.key]),K=Object.entries(trx()).flatMap(([id,t])=>Object.entries(t.p||{}).map(([key,p])=>({id,key,p,x:docs.find(z=>String(z.id)===id)}))).filter(z=>z.x);
 return `<details class="card" id="hkPeta" style="margin-top:16px"${ST.hkM?' open':''}><summary><b>Peta akun ke jenis pajak</b> <span class="m">${H.akun.length} akun dipakai${Object.keys(P).length?', '+Object.keys(P).length+' diubah':''}${K.length?', '+K.length+' transaksi diputuskan sendiri':''}</span></summary>
 <p class="hint">Peta ini yang menentukan jenis pajak tiap akun. Yang dipilih di sini diingat untuk perusahaan ini dan berlaku ke semua transaksinya.</p>
 <form id="hkPetaF" novalidate>${tbl(['COA','Bawaan aplikasi','>Transaksi setahun','Jenis pajak yang dipakai'],L.map(a=>`<tr><td>${coaSel(a)}${a.g==='hak'?'<br><small class="hint">sisi hak</small>':a.g==='jual'?'<br><small class="hint">PPN</small>':''}</td><td><small>${esc(namaJenis(a.bawaan))}</small></td><td class="r">${a.n}</td><td>${b?jenisSel(a.g,a.nm,`data-pk="${esc(a.key)}"`,P[a.key],'Ikut bawaan'):esc(namaJenis(P[a.key]||a.bawaan))}</td></tr>`),'stack')}
 <div class="acts" style="justify-content:flex-start;margin-top:12px">${b?'<button class="btn">Simpan peta akun</button>':''}<button type="button" class="btn o" data-hps="${ST.hkPS?'':1}">${ST.hkPS?'Sembunyikan yang tidak kena pajak':'Tampilkan juga akun yang tidak kena pajak'}</button></div></form>
 ${K.length?`<h4 style="margin:18px 0 6px">Transaksi yang diputuskan sendiri</h4>${tbl(['Tanggal','Transaksi','Keputusan','Alasan',''],K.map(z=>`<tr data-hv="${esc(z.x.vch)}"><td style="white-space:nowrap">${fds(z.x.tgl)}</td><td>${esc([z.x.mitra!=='–'&&z.x.mitra,z.x.ket||z.x.no].filter(Boolean).join(' · '))}</td><td>${esc(namaJenis(z.p.k))}</td><td>${esc(z.p.al||'–')}</td><td>${b?`<button type="button" class="btn s o" data-hx="${esc(z.id+'~'+z.key)}">Batalkan</button>`:''}</td></tr>`),'stack')}`:''}</details>`}

const lama=PG.kewajiban;
PG['perkiraan-pajak']=()=>lama().replace(/(<div class="ph"><div><small>)[^<]*(<\/small><h[12][^>]*>)[^<]*(<\/h[12]>)(<p[^>]*>)?[^<]*/,(_,a,b,c,d)=>a+'Pajak'+b+'Perkiraan & pemeriksaan pajak '+BLNL[masaLama()-1]+' '+Y+c+(d||'')+'Perkiraan aplikasi dari biaya dan penjualan, dipakai untuk memeriksa. Bukan angka pembukuan dan belum tentu harus dibayar.').replace('Total pajak yang harus disetor dari buku masa','Perkiraan pajak masa');
const masaLama=()=>{const v=+ST.km;return v>=1&&v<=ST.per?v:window.__masaAwal()};
PG['cek-lapor']=()=>PG['perkiraan-pajak']();
ALL.push({k:'perkiraan-pajak',l:'Perkiraan & pemeriksaan pajak',ic:'check',g:'Pajak › Hak & kewajiban perpajakan menurut pembukuan'});

/* ---------- submenu: satu halaman per jenis pajak ----------
   [halaman, nama, akun buku besarnya, penjelasan]. Kewajiban dan hak dari jenis yang sama tampil di satu halaman. */
const JP=[['hk-ppn','PPN',['2191-01','1423-01'],'PPN yang dipungut dari pelanggan (keluaran) dan PPN yang dibayar ke pemasok (masukan).'],
 ['hk-21','PPh 21',['2191-04'],'Pajak atas gaji, upah, dan honor orang pribadi yang dipotong perusahaan.'],
 ['hk-22','PPh 22',['2191-07','1423-04'],'PPh 22 yang dipungut perusahaan, dan yang dipungut pihak lain dari perusahaan.'],
 ['hk-23','PPh 23',['2191-05','1423-05'],'Pajak atas jasa, sewa alat, bunga, dan royalti yang dipotong perusahaan, dan yang dipotong pelanggan dari perusahaan.'],
 ['hk-26','PPh 26',['2191-08'],'Pajak atas pembayaran ke luar negeri.'],
 ['hk-42','PPh 4(2) & final',['2191-06'],'Pajak final, misalnya atas sewa tanah atau bangunan, jasa konstruksi, dan omzet 0,5%.'],
 ['hk-25','PPh 25 & Badan',['2191-03','1423-03','1423-02'],'Angsuran PPh Badan tiap bulan, dan PPh yang sudah dibayar atau dipotong untuk tahun ini.']];
const SEMUA='hk-semua',BELUM='hk-belum',jenisHal=pj=>{const m=String(pj).match(/^PPh (21|22|23|26)/);return m?'hk-'+m[1]:/^PPN/.test(pj)?'hk-ppn':/4\(2\)|final/.test(pj)?'hk-42':'hk-25'};
/* jumlah yang belum teridentifikasi di masa yang dibuka, tampil di submenunya */
let nBelum=0;const lencana=()=>{const a=SB.querySelector('a.i[href="#'+BELUM+'"]');if(!a)return;const b=a.querySelector('b.n');if(b)b.remove();if(nBelum)a.insertAdjacentHTML('beforeend','<b class="n">'+nBelum+'</b>')};
const nTanya=T=>T.reduce((a,o)=>a+o.rows.length,0);
function rekapJenis(R,nT){const D=JP.map(j=>({j,w:R.wajib.filter(o=>jenisHal(o.pj)===j[0]),h:R.hak.filter(o=>jenisHal(o.pj)===j[0])})),n=L=>L.reduce((a,o)=>a+o.rows.length,0),kos=L=>tot(L,'kosong');
 return tbl(['Jenis pajak','>Transaksi','>Kewajiban seharusnya','>Sudah dijurnal','>Belum dijurnal','>Hak (bisa dikreditkan)'],D.map(({j,w,h})=>`<tr><td><a href="#${j[0]}"><b>${esc(j[1])}</b></a></td><td class="r">${n(w)+n(h)||'–'}</td><td class="r">${n0(tot(w,'seh'))}${kos(w)?`<br><small class="hint">${kos(w)} belum bisa dihitung</small>`:''}</td><td class="r">${n0(tot(w,'dij'))}</td><td class="r">${tot(w,'belum')?`<b style="color:var(--red)">${n0(tot(w,'belum'))}</b>`:'–'}</td><td class="r">${n0(tot(h,'seh'))}</td></tr>`).concat(`<tr class="tot"><td>Jumlah</td><td class="r">${n(R.wajib)+n(R.hak)}</td><td class="r">${n0(tot(R.wajib,'seh'))}</td><td class="r">${n0(tot(R.wajib,'dij'))}</td><td class="r">${n0(tot(R.wajib,'belum'))}</td><td class="r">${n0(tot(R.hak,'seh'))}</td></tr>`,`<tr><td><a href="#${BELUM}"><b>Belum teridentifikasi</b></a></td><td class="r">${nT||'–'}</td><td colspan="4">${nT?'<small class="hint">Belum ikut dihitung sampai jenis pajaknya dipilih</small>':''}</td></tr>`),'stack')}
const ingatBelum=n=>n?`<p class="note" style="margin:0 0 16px">${n} transaksi belum teridentifikasi pajaknya, jadi belum ikut dihitung di sini. <a href="#${BELUM}">Pilih jenis pajaknya</a></p>`:'';
/* jalan pintas ke kartu PPh 21 dari biaya gaji di tab Perkiraan & pemeriksaan */
const tombol21=W=>W.some(o=>o.pj==='PPh 21')?`<div class="acts" style="justify-content:flex-start;align-items:center;margin:0 0 14px"><button type="button" class="btn s" data-ke21>Hitung PPh 21 pegawai ${BLNL[masaLama()-1]}</button><small class="hint">PTKP, iuran dan premi BPJS, pegawai berhenti, BPA1</small></div>`:'';
document.addEventListener('click',e=>{if(!e.target.closest||!e.target.closest('[data-ke21]'))return;location.hash='perkiraan-pajak';let n=0;const cari=()=>{const k=location.hash==='#perkiraan-pajak'&&document.getElementById('g21');if(k){const at=document.querySelector('.top'),h=at?at.getBoundingClientRect().height:0;window.scrollTo(0,k.getBoundingClientRect().top+window.scrollY-h-16)}else if(n++<40)setTimeout(cari,50)};setTimeout(cari,50)});
/* Pajak yang masih harus dibayar. Angkanya baris setoran Monitoring, jadi setoran bulan berikutnya untuk masa ini ikut mengurangi */
function kartuBayar(key,j,p,B){const milik=r=>r.jalur==='setor'&&(!j||jenisHal(r.n)===key),L=B.filter(r=>milik(r)&&r.m>=p.dari&&r.m<=p.sampai),lalu=tot(B.filter(r=>milik(r)&&r.m<p.dari),'kurang'),v=tot(L,'kurang'),byr=tot(L,'bayar'),kosong=tot(L,'kosong'),buka=L.filter(r=>r.kurang>=.5).sort((a,b)=>a.due<b.due?-1:1);
 let hit='';if(key==='hk-ppn'&&p.dari===p.sampai){const m=p.dari,k=TX.ppnK[m]||0,d=TX.ppnM[m]||0,kb=k-d,komp=kb>0?kb-Math.max(0,PPNKB[m]||0):0,q=L.find(r=>r.n==='PPN'),luput=q?R(q.luput||0):0;if(k||d)hit=`PPN keluaran ${rp(k)} − PPN masukan ${rp(d)}${komp>=.5?' − lebih bayar masa sebelumnya '+rp(komp):''}${luput>=.5?' + belum dijurnal '+rp(luput):''}${q&&q.bayar?' − sudah disetor '+rp(q.bayar):''}`+(kb<-.5&&!v?`. Lebih bayar ${rp(-kb)}, dibawa ke masa berikutnya.`:'')}
 const ket=v>=.5?'Paling lambat disetor '+fd(buka[0].due)+(buka.length>1&&buka.some(r=>r.due!==buka[0].due)?' untuk yang paling dekat':'')+(buka[0].due<SIM.HARI?', sudah lewat':''):byr?'Sudah disetor semua.':kosong?'':'Tidak ada yang harus disetor.';
 return `<div class="hkByr${v>=.5?' ada':''}"><small>${p.dari===p.sampai?'Masa ':''}${p.teks}</small><b>Rp${rp(v)}</b><span>${ket}</span>${hit?`<span>${hit}</span>`:''}${kosong?`<span>${kosong} transaksi belum bisa dihitung, jadi belum termasuk.</span>`:''}${lalu>=.5?`<span>Dari masa sebelumnya masih ada Rp${rp(lalu)} yang belum disetor. <a href="#pemenuhan">Lihat di Monitoring</a></span>`:''}</div>${L.length>1?tbl([...(p.dari===p.sampai?[]:['Masa']),'Pajak','>Harus disetor','>Sudah disetor','>Masih harus dibayar','Batas setor'],L.map(r=>`<tr>${p.dari===p.sampai?'':`<td>${BLNL[r.m-1]}</td>`}<td><b>${esc(r.n)}</b></td><td class="r">${n0(r.nilai||0)}</td><td class="r">${n0(r.bayar||0)}</td><td class="r"><b>${n0(r.kurang||0)}</b></td><td style="white-space:nowrap">${fd(r.due)}</td></tr>`),'stack'):''}`}
function halaman(key){const p=masa(),MB=key===BELUM?[]:window.__monitorRows(),R=hitung(p),D0=saldoPajak(p),j=JP.find(z=>z[0]===key);DM=[];const nT=nTanya(R.tanya),milik=o=>!j||jenisHal(o.pj)===key,W=R.wajib.filter(milik),H=R.hak.filter(milik),kosong=tot(W,'kosong'),akun=r=>!j||j[2].includes(r.a),DW=D0.wajib.filter(akun),DH=D0.hak.filter(akun);
 const lain=R.lepas.filter(z=>milik(z)&&!R.wajib.some(o=>o.pj===z.pj)),adaHak=!j||!/^hk-(21|26|42)$/.test(key);
 nBelum=nT;lencana();
 const pilih=`<label style="display:flex;gap:8px;align-items:center;white-space:nowrap">Masa <select id="hkMasa">${Array.from({length:ST.per},(_,i)=>`<option value="${i+1}"${!ST.hkT&&p.dari===i+1?' selected':''}>${BLNL[i]} ${Y}</option>`).join('')}<option value="th"${ST.hkT?' selected':''}>Setahun (s.d. ${BLNL[ST.per-1]})</option></select></label>`;
 const data=`<datalist id="hkMitra">${MITRA.map(m=>`<option value="${esc(m.n)}">`).join('')}</datalist><datalist id="hkAlasan"><option value="Punya SKB"><option value="Penggantian biaya (reimbursement)"><option value="Bukan objek pajak"></datalist>`;
 if(key===BELUM)return ph('Pajak','Hak & kewajiban belum teridentifikasi','Masa '+p.teks+'. Pajaknya belum bisa ditentukan dari akunnya saja, jadi belum ikut dihitung.',pilih)+
 `<div class="card" id="hkC" style="margin-bottom:16px"><h3>Pilih jenis pajaknya</h3><p class="hint" style="margin-top:0">Setelah dipilih dan disimpan, transaksinya pindah ke halaman jenis pajaknya, atau keluar dari daftar kalau tidak kena pajak.</p>${kartuTanya(R.tanya)}</div>${kartuPeta(R.H)}${data}`;
 const kartuLain=lain.length?`<div class="note" style="margin-top:12px"><b>Ada pajak yang dijurnal tanpa transaksi asalnya.</b>${tbl(['Tanggal','Pajak','Keterangan','>Nilai'],lain.map(z=>`<tr data-hv="${esc(z.vch)}"><td>${fds(z.tgl)}</td><td>${esc(z.pj)}</td><td>${esc(z.ket||z.vch)}</td><td class="r">${n0(z.v)}</td></tr>`),'stack')}</div>`:'';
 const sisa=tot(DW,'akhir'),hk=tot(H,'seh');
 return ph('Pajak',j?'Hak & kewajiban '+j[1]:'Seluruh hak & kewajiban perpajakan menurut pembukuan','Masa '+p.teks+'. '+(j?j[3]:'Dari akun dan jenis transaksi di pembukuan ditentukan pajaknya, lalu dibandingkan dengan yang sudah dijurnal.'),pilih)+
 `<div class="grid g4 hkK" style="margin-bottom:16px">${kpi('coin','c4','Kewajiban seharusnya',rp(tot(W,'seh')),kosong?kosong+' transaksi belum bisa dihitung':'dari transaksi masa ini')}${kpi('check','c3','Sudah dijurnal',rp(tot(W,'dij')),'masuk akun utang pajak')}${kpi('warn','c1','Belum dijurnal',rp(tot(W,'belum')),tot(W,'belum')?'perlu dijurnal atau disetor':'tidak ada')}${j?adaHak?kpi('coin','c2','Hak',rp(hk),'bisa dikreditkan'):kpi('coin','c2','Sisa utang pajak',rp(sisa),'saldo di pembukuan'):kpi('warn','c2','Belum teridentifikasi',nT,nT?'transaksi, belum ikut dihitung':'tidak ada')}</div>
 ${ingatBelum(nT)}${j?'':`<div class="card" id="hkR" style="margin-bottom:16px"><h3>Ringkasan per jenis pajak <span class="m">klik namanya untuk rinciannya</span></h3>${rekapJenis(R,nT)}</div>`}
 <div class="card" id="hkW" style="margin-bottom:16px"><h3>A. Kewajiban (pajaknya sudah jelas)</h3>${tombol21(W)}${daftar(W,'wajib')}${SS().setup.pkp===false&&(!j||key==='hk-ppn')?'<p class="hint">PPN tidak dihitung karena perusahaan ini bukan PKP.</p>':''}${kartuLain}</div>
 ${adaHak?`<div class="card" id="hkH" style="margin-bottom:16px"><h3>B. Hak: pajak yang bisa dikreditkan</h3>${daftar(H,'hak')}<p class="hint">${key==='hk-ppn'?'PPN masukan mengurangi PPN bulanan.':j?'Diperhitungkan di SPT Tahunan, jadi tidak mengurangi setoran bulanan.':'PPN masukan mengurangi PPN bulanan. PPh yang dipotong pihak lain dan PPh 25 diperhitungkan di SPT Tahunan, jadi tidak mengurangi setoran bulanan.'}</p></div>`:''}
 <div class="card" id="hkS"><h3>${adaHak?'C':'B'}. ${j?esc(j[1]):'Pajak'} yang masih harus dibayar</h3>${kartuBayar(key,j,p,MB)}<h4 style="margin:18px 0 4px">Rincian saldo di buku besar</h4><p class="hint" style="margin-top:0">Posisi akhir ${BLNL[p.sampai-1]} ${Y}, jadi setoran sesudah bulan itu belum mengurangi saldo di sini. Utang tahun lalu dan cicilannya ada di sini, tidak dicampur dengan kewajiban di bagian A.</p>${DW.length?'<h4>Utang pajak</h4>'+tabelSaldo(DW)+(DW.some(r=>r.akhir<-.5)?'<p class="hint">Angka dalam kurung berarti lebih dibayar atau salah akun. Periksa jurnalnya.</p>':''):'<p class="note" style="margin:0">Tidak ada saldo utang pajak.</p>'}${DH.length?'<h4 style="margin-top:16px">Pajak dibayar di muka</h4>'+tabelSaldo(DH):''}</div>
 ${j?'':(kartuPisah()?'<div style="height:16px"></div>'+kartuPisah():'')+kartuPeta(R.H)}${data}`}
const SUBH=[[SEMUA,'Seluruh hak & kewajiban'],...JP.map(j=>[j[0],j[1]]),[BELUM,'Belum teridentifikasi']];
PG.kewajiban=()=>halaman(SEMUA);SUBH.forEach(([k,l])=>{PG[k]=()=>halaman(k);SUBP[k]='kewajiban';ALL.push({k,l:k===SEMUA?l:k===BELUM?'Hak & kewajiban belum teridentifikasi':'Hak & kewajiban '+l,ic:'pct',g:'Pajak › Hak & kewajiban perpajakan menurut pembukuan'})});
/* submenu hanya terbuka selama berada di keluarga Hak & kewajiban, supaya menu lain tidak terdorong jauh */
const _sbH=sidebar;sidebar=function(c){const G=MENU.find(g=>g[1].some(i=>i[0]==='kewajiban')),buka=c==='kewajiban'||SUBP[c]==='kewajiban'||HL[c]==='kewajiban';
 if(G){for(let i=G[1].length-1;i>=0;i--)if(SUBP[G[1][i][0]]==='kewajiban')G[1].splice(i,1);if(buka)G[1].splice(G[1].findIndex(i=>i[0]==='kewajiban')+1,0,...SUBH.map(([k,l])=>[k,l,'','']))}
 _sbH(c==='kewajiban'?SEMUA:c);lencana()};
/* Judul dan tab mengikuti induknya. Tab isinya untuk semua pajak, jadi hanya tampil di halaman Seluruh */
const _cbH=window.__caraBar;window.__caraBar=(k,html)=>{if(SUBP[k]!=='kewajiban')return _cbH(k,html);const h=_cbH('kewajiban',html);return k===SEMUA?h:h.replace(/<nav class="mtabs"[\s\S]*?<\/nav>/,'')};

/* ---------- menyimpan pilihan ---------- */
const jaga=()=>{if(bolehPajak())return true;toast('Anda tidak berhak mengubah data pajak');return false};
const trxOf=id=>{const S=SS();S.pajakTrx=S.pajakTrx||{};return S.pajakTrx[id]=S.pajakTrx[id]||{}};
const rapi=id=>{const T=SS().pajakTrx,t=T&&T[id];if(!t)return;if(t.p&&!Object.keys(t.p).length)delete t.p;if(!Object.keys(t).length)delete T[id]};
const barisId=id=>HK&&HK.H.rows.find(r=>r.id===id);
const sahJenis=(k,g)=>HW.pilihan(g).some(p=>p[0]===k);
const simpan=(a,d,t)=>{logAct(a,d);SIM.commit();rerender();toast(t)};
const putuskan=(r,k,al)=>{const t=trxOf(r.doc);t.p=t.p||{};t.p[r.key]={k,...(al?{al}:{})}};
V.addEventListener('submit',e=>{const f=e.target;if(!/^(hkTanya|hkPetaF|hkUsul)$/.test(f.id)&&!f.classList.contains('hkUbah'))return;e.preventDefault();e.stopPropagation();
 if(f.id==='hkUsul'){kirimUsul(f);return}
 if(!jaga())return;const S=SS();
 if(f.id==='hkTanya'){let n=0;f.querySelectorAll('[data-qt]').forEach(s=>{const r=s.value&&barisId(s.dataset.qt);if(r&&sahJenis(s.value,sisi(r))){putuskan(r,s.value);n++}});
  /* yang disamakan tetapi belum tampil di layar ikut disimpan */
  if(!(ST.hkS||{}).tanya)HK.tanya.forEach((o,i)=>{const k=(ST.hkSama||{})[i];if(k&&sahJenis(k,sisi(o)))o.rows.forEach(r=>{if(![...f.querySelectorAll('[data-qt]')].some(s=>s.dataset.qt===r.id)){putuskan(r,k);n++}})});
  ST.hkSama={};if(!n){toast('Pilih jenis pajaknya dulu');return}simpan('Menentukan jenis pajak transaksi',n+' transaksi',n+' transaksi disimpan');return}
 if(f.id==='hkPetaF'){const P={...peta()};let n=0;f.querySelectorAll('[data-pk]').forEach(s=>{const k=s.dataset.pk;if((P[k]||'')===s.value)return;n++;if(s.value)P[k]=s.value;else delete P[k]});if(!n){toast('Tidak ada yang diubah');return}ST.hkM=1;S.petaPajak=P;simpan('Mengubah peta akun ke jenis pajak',n+' akun','Peta akun disimpan');return}
 const r=barisId(f.dataset.id),k=f.elements.k.value,al=f.elements.al.value.trim();if(!r)return;
 if(k==='tidak'&&!al){toast('Isi alasannya dulu, mis. punya SKB');f.elements.al.focus();return}
 if(k)putuskan(r,k,al);else{const t=trxOf(r.doc);if(t.p)delete t.p[r.key];rapi(r.doc)}
 ST.hkU='';simpan('Mengubah jenis pajak transaksi',(r.nama||r.ket||r.vch)+' · '+(k?namaJenis(k):'ikut peta akun')+(al?' · '+al:''),k==='tidak'?'Transaksi dikeluarkan dari hitungan':'Jenis pajak disimpan')},true);

function kirimUsul(f){const pj=f.dataset.pj,o=HK.wajib.find(z=>z.pj===pj),S=SS();if(!o||!bolehUsul()){toast('Anda tidak berhak membuat jurnal');return}
 const lunas=(f.querySelector('[name=lunas]:checked')||{}).value||'';if(f.querySelector('[name=lunas]')&&!lunas){toast('Pilih dulu pajaknya ditagih atau ditanggung perusahaan');return}
 let n=0,kunci=0;o.rows.filter(r=>r.belum>0&&!r.masa&&!HK.tunggu.has(r.doc+'|'+r.pj)).forEach(r=>{const x=docs.find(z=>z.id===r.doc);if(!x)return;if(locked(x.tgl)){kunci++;return}const u=HW.usulan(r,x.J.map(j=>[j.a,j.d,j.k]),lunas);if(!u)return;
  const dpp=pj==='PPN keluaran'&&x.src==='Upload GL'?0:R(r.dasar*r.belum/r.seh);
  S.drafts.push({jenis:'Lain',sub:'Jurnal koreksi',pre:'JK',tgl:x.tgl,ket:(pj+' atas '+(r.ket||x.vch)+(u.utang?'':lunas==='beban'?' (ditanggung perusahaan)':' (ditagih kembali)')).slice(0,240),no:'',mitra:r.nama||'–',ref:x.id,refVch:x.vch,refNo:x.no||'',pj:JKP[pj==='PPN keluaran'?1:2],jl:u.jl,hkw:{pj,dpp,trx:x.id},src:'Hak & kewajiban',by:SIM.PRS.sebagai(),id:++S.nid});n++});
 if(!n){toast(kunci?'Periodenya sudah dikunci. '+lockMsg():'Tidak ada yang perlu dijurnal');return}
 ST.hkP='';simpan('Membuat usulan jurnal pajak',pj+' · '+n+' transaksi',n+' usulan masuk Kotak Verifikasi'+(kunci?', '+kunci+' dilewati karena periodenya dikunci':''))}

V.addEventListener('change',e=>{const t=e.target;if(t.id==='hkMasa'){if(t.value==='th')ST.hkT=1;else{ST.hkT=0;ST.km=+t.value}ST.hkU=ST.hkN=ST.hkP='';ST.hkS={};ST.hkSama={};rerender();return}
 if(t.dataset.qt){const b=t.parentElement.querySelector('[data-hc]');if(b)b.hidden=!t.value;return}
 if(t.classList.contains('hkNm')){const v=t.value.trim();ST.hkN='';if(!v||!jaga()){rerender();return}const id=t.dataset.doc,x=docs.find(z=>String(z.id)===id);trxOf(id).nama=v;simpan('Mengisi nama lawan transaksi',v+(x?' · '+x.vch:''),'Nama disimpan')}
 if(t.classList.contains('hkKe')&&t.value&&jaga()){const z=docs.find(q=>String(q.id)===t.value);if(!z)return;trxOf(t.dataset.doc).ke=z.id;simpan('Memasangkan jurnal pajak',z.vch,'Jurnal pajak sudah dipasangkan')}});
V.addEventListener('toggle',e=>{if(e.target.id==='hkPeta')ST.hkM=e.target.open?1:0},true);
function klik(t){const q=s=>t.closest(s),b=q('[data-hn],[data-hu],[data-hp],[data-hs],[data-hps],[data-hx],[data-hf],[data-hc]');
 if(b){const d=b.dataset;if('hn' in d){ST.hkN=d.hn;rerender();const i=V.querySelector('.hkNm');if(i)i.focus()}else if('hu' in d){ST.hkU=d.hu;rerender();const i=V.querySelector('.hkUbah select');if(i)i.focus()}else if('hp' in d){ST.hkP=d.hp;rerender()}else if('hs' in d){ST.hkS={...(ST.hkS||{}),[d.hs]:1};ST.hkSama={};rerender()}else if('hf' in d){ST.hkF={...(ST.hkF||{}),[d.hf]:d.v};ST.hkP=ST.hkU='';rerender()}else if('hc' in d){const k=b.parentElement.querySelector('select').value;if(!k)return true;ST.hkSama={...(ST.hkSama||{}),[d.hc]:k};V.querySelectorAll('#hkTanya [data-qg="'+d.hc+'"]').forEach(s=>{s.value=k});toast('Sudah disamakan. Periksa, lalu tekan Simpan pilihan')}else if('hps' in d){ST.hkPS=d.hps;ST.hkM=1;rerender()}
  else if(jaga()){const i=d.hx.indexOf('~'),id=d.hx.slice(0,i),t2=trxOf(id);if(t2.p)delete t2.p[d.hx.slice(i+1)];rapi(id);simpan('Membatalkan keputusan pajak transaksi','#'+id,'Dikembalikan ke peta akun')}return true}
 if(q('a,button,input,select,label,summary,form.hkUbah,#hkUsul'))return false;
 const v=q('[data-hv]');if(v){window.__tlOpen({k:'vch',v:v.dataset.hv});return true}
 const a=q('[data-hk]');if(a){const r=DM[+a.dataset.hk];window.__tlOpen({k:'vchs',t:r.a+' '+nm(r.a)+' · '+Y,rows:r.J.map(j=>({t:j.tgl,v:j.vch,ket:j.ket||'',n:r.g==='wajib'?j.k-j.d:j.d-j.k})),kol:'>Bertambah (berkurang)'});return true}return false}
V.addEventListener('click',e=>{klik(e.target)});
V.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('tr[data-hv],tr[data-hk]')){e.preventDefault();klik(e.target)}});
const cssH=document.createElement('style');cssH.textContent='.hkByr{display:grid;gap:4px;padding:14px 16px;border-radius:12px;background:var(--bluef);margin-bottom:14px}.hkByr b{font-size:26px;line-height:1.2}.hkByr.ada b{color:var(--red)}.hkByr small,.hkByr span{font-size:14px}tr[data-hv]{cursor:pointer}tr[data-hv]:hover td{background:var(--bluef)}#hkS h4{margin:0 0 10px}.hkT{font-size:12.5px}@media(min-width:601px){.hkT th,.hkT td{vertical-align:top;padding-left:6px;padding-right:6px}}.hkT th{white-space:normal}.hkT td.r{white-space:nowrap}.hkT td[data-l=Keterangan]{overflow-wrap:anywhere}.hkL{border:0;background:none;color:var(--blue);font:inherit;font-size:12px;padding:4px 0;cursor:pointer;text-align:left;text-decoration:underline}.hkK .kpi{padding-left:14px;padding-right:10px;gap:10px}.hkK .kpi b{font-size:clamp(15px,1.55vw,22px)}.hkForm>td{background:var(--soft);cursor:default}.hkUbah{display:flex;flex-wrap:wrap;gap:12px;align-items:end}.hkUbah label{display:grid;gap:4px;font-size:13px;flex:1 1 220px}.hkUbah input,.hkUbah select,.hkNm{min-height:40px;border:1px solid var(--line);border-radius:8px;padding:0 10px;background:var(--card);color:var(--ink);font:inherit;width:100%}.hkNm{min-width:150px}#hkUsul fieldset{border:0;padding:0;margin:8px 0;display:grid;gap:8px}#hkPeta summary{cursor:pointer;min-height:32px}#hkC select,#hkPeta select,.hkKe{max-width:260px}@media(max-width:700px){.mtabs a{flex:none}}';document.head.appendChild(cssH);

/* untuk Unduh Excel dan PDF: lembar pertama per transaksi, lembar kedua saldo akun pajak */
window.__hakWajib=key=>{const p=masa(),R=hitung(p),D1=saldoPajak(p),j=JP.find(z=>z[0]===key),beda=key===BELUM,milik=o=>!j||jenisHal(o.pj)===key,ak=L=>L.filter(r=>!j||j[2].includes(r.a)),D0={wajib:ak(D1.wajib),hak:ak(D1.hak)},jdl='Hak & Kewajiban '+(beda?'Belum Teridentifikasi':j?j[1]:'Perpajakan')+' Menurut Pembukuan',v=x=>x==null?'':Math.round(x),brs=r=>({s:[fds(r.tgl),r.kode+' '+r.nm,r.nama||'(belum ada)',r.ket||'',v(r.dasar),r.pj||'?',r.k==='21'?'TER':persen(r.t),r.seh==null&&r.st==='pasti'?'belum dihitung':v(r.seh),r.st==='pasti'?v(r.dij):'',v(r.belum)]});
 const bagian=(t,L,j)=>{const o=satukan(L);return [{g:'hd',s:[t]},...(L.length?[...o.rows.map(brs),{g:'sub',s:['',j,'','','','','',v(o.seh),v(o.dij),v(o.belum)]}]:[{g:'ket',s:['Tidak ada']}])]};
 const KC=j||beda?[]:R.rows.filter(r=>r.st==='kecuali'),LJ=[{nama:'Hak & kewajiban pajak',judul:jdl,periode:'Masa '+p.teks,berkas:jdl.replace('&','dan')+' '+p.teks,lebar:1,kolom:[{t:'Tanggal',p:1},{t:'COA'},{t:'Nama'},{t:'Keterangan'},{t:'Dasar',r:1},{t:'Jenis pajak'},{t:'Tarif',r:1},{t:'Pajak seharusnya',r:1},{t:'Sudah dijurnal',r:1},{t:'Belum dijurnal',r:1}],
  baris:[...(beda?[]:[...bagian('A. Kewajiban',R.wajib.filter(milik),'Jumlah kewajiban'),...bagian('B. Hak',R.hak.filter(milik),'Jumlah hak')]),...(!j&&R.tanya.length?[{g:'hd',s:['Belum teridentifikasi (belum dihitung)']},...R.tanya.flatMap(o=>o.rows.map(brs))]:beda?[{g:'ket',s:['Tidak ada']}]:[]),...(KC.length?[{g:'hd',s:['Dikecualikan']},...KC.map(r=>({s:[fds(r.tgl),r.kode+' '+r.nm,r.nama||'(belum ada)',(r.ket||'')+(r.al?' (alasan: '+r.al+')':''),v(r.dasar),'','','','','']}))]:[])]},
  {nama:'Sisa utang pajak',judul:'Sisa Utang Pajak di Pembukuan',periode:(p.sampai>1?'Januari s.d. ':'')+BLNL[p.sampai-1]+' '+Y,kolom:[{t:'Kode',p:1},{t:'Nama akun'},...kolom.map(k=>({t:k[1],r:1}))],baris:[['Utang pajak',D0.wajib],['Pajak dibayar di muka',D0.hak]].filter(b=>b[1].length).flatMap(([t,L])=>[{g:'hd',s:[t]},...L.map(r=>({s:[r.a,nm(r.a),...kolom.map(k=>v(r[k[0]]))]})),{g:'sub',s:['','Jumlah',...kolom.map(k=>v(tot(L,k[0])))]}]),kosong:!D0.wajib.length&&!D0.hak.length}];return beda?LJ.slice(0,1):LJ};
window.__hkHal=SUBH.map(h=>h[0]);
window.__hkSusun=()=>{hitung(masa());return HK};
/* dipakai Monitoring dan Uji kewajiban: pajak yang seharusnya ada tetapi belum dijurnal, per jenis dan masa.
   PPh 25 dan PPh final tidak ikut karena kedua layar itu sudah menghitungnya sendiri per masa */
window.__hkMasa=(dari,sampai)=>{const H=semua(),bl=r=>r.bln||mon(r.tgl),di=r=>bl(r)>=dari&&bl(r)<=sampai,P=HW.perMasa(H.rows.filter(r=>!r.masa),H.lepas,bl);
 const K=[0],a=(SS().setup.saPajak||{}).ppnLb;for(let m=1;m<=12;m++)K[m]=TX.ppnK[m]+((P['PPN keluaran']||[])[m]||{belum:0}).belum;const B=HW.kurangBayar(K,TX.ppnM,a),B0=HW.kurangBayar(TX.ppnK,TX.ppnM,a);
 return {ambil:(pj,m)=>(P[pj]||[])[m]||{n:0,seh:0,dij:0,belum:0,kosong:0},jenis:Object.keys(P),ppnSetor:m=>B[m]-B0[m],rows:H.rows.filter(r=>r.st==='pasti'&&!r.masa&&di(r)),tanya:H.rows.filter(r=>r.st==='tanya'&&di(r)).length}};
window.__hkCatatan=n=>n?`<p class="note" style="margin:12px 0 0">${n} transaksi belum teridentifikasi pajaknya, jadi belum ikut dihitung di sini. <a href="#hk-belum" data-hkb="|">Buka Belum teridentifikasi</a></p>`:'';
/* tautan dari layar lain: membuka masa dan jenis pajak yang dimaksud */
V.addEventListener('click',e=>{const b=e.target.closest('[data-hkb]');if(!b)return;const [pj,m]=b.dataset.hkb.split('|');if(+m){ST.hkT=0;ST.km=+m}else ST.hkT=1;ST.hkF={};if(b.tagName!=='A')location.hash=jenisHal(pj)},true);
})();
