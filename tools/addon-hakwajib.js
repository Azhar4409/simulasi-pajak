/* ===== Hak & kewajiban perpajakan menurut pembukuan: saldo dan mutasi akun pajak di buku besar (hitungannya di web/pajak-inti.js).
   Tidak ada perkiraan di sini. Transaksi yang pajaknya belum dicatat hanya diingatkan di bagian C dan tidak dijumlahkan.
   Layar perkiraan dan pemeriksaan yang lama pindah ke tab perkiraan-pajak. ===== */
(()=>{
const nm=a=>COA[a]?COA[a][0]:a,n0=v=>Math.abs(v)<.5?'–':rp(v);
/* yang selalu tampil walaupun nol, supaya jelas memang belum ada catatannya */
const UTAMA=['2191-01','2191-04','2191-05','2191-06','2191-03','1423-01','1423-03','1423-05'],PPN=['2191-01','1423-01'];
const masa=()=>{const v=+ST.km,m=v>=1&&v<=ST.per?v:window.__masaAwal();return ST.hkT?{dari:1,sampai:ST.per,teks:'Januari s.d. '+BLNL[ST.per-1]+' '+Y}:{dari:m,sampai:m,teks:BLNL[m-1]+' '+Y}};
function buku(p){const e=EM[p.sampai],W=window.__awalJurnal(e),npkp=SS().setup.pkp===false;
 const L=PajakInti.mutasiPajak({J:e.J.filter(j=>j.vch!=='SA'&&!W.has(j.vch)),awal:window.__saldoAwal(e),dari:p.dari,sampai:p.sampai,masa:j=>mon(j.tgl),tampil:UTAMA.filter(a=>COA[a]&&!(npkp&&PPN.includes(a)))});
 return {wajib:L.filter(r=>r.g==='wajib'),hak:L.filter(r=>r.g==='hak')}}

/* C. transaksi di buku yang biasanya kena pajak tetapi pajaknya belum dicatat */
function cek(p){const G=new Map(),put=(pj,a,v,x,ket)=>{const k=pj+'|'+a;let r=G.get(k);if(!r)G.set(k,r={pj,a,v:0,D:new Map()});r.v+=v;const d=r.D.get(x.vch);if(d)d.n+=v;else r.D.set(x.vch,{t:x.tgl,v:x.vch,ket:ket||[x.mitra&&x.mitra!=='–'?x.mitra:'',x.ket].filter(Boolean).join(' · '),n:v})};
 const ada=x=>x.tgl&&+x.tgl.slice(0,4)===Y&&mon(x.tgl)>=p.dari&&mon(x.tgl)<=p.sampai,potong=new Set();
 for(let m=p.dari;m<=p.sampai;m++){
  window.__g21(m).forEach(r=>{if(r.cara!=='buku')put('PPh 21',r.a,r.v,r.x)});
  window.__rinciPajak(m).filter(r=>r.tp&&/^PPh (23|4\(2\))$/.test(r.pj)).forEach(r=>r.D.forEach(d=>{const x=docs.find(z=>z.id===d.id);if(x&&!x.pph){potong.add(x.id);put(r.pj,r.a,d.dpp,x)}}));
 }
 window.__deskDocs(p.dari,p.sampai).filter(h=>h.arah===0&&!potong.has(h.x.id)&&!h.x.pph).forEach(h=>{potong.add(h.x.id);put('PPh 23 atau 4(2), kalau ini jasa atau sewa',h.a,h.v,h.x)});
 if(SS().setup.pkp!==false)docs.filter(ada).forEach(x=>{const J=x.J||[];if(J.some(j=>j.a==='2191-01'))return;
  J.filter(j=>/^400[1-4]-/.test(j.a)).forEach(j=>put(/^4003-|^4004-04/.test(j.a)?'PPN 0% ekspor, tetap dilaporkan kalau PKP':j.a==='4002-05'?'PPN tidak dipungut, tetap dilaporkan kalau PKP':'PPN keluaran, kalau PKP',j.a,j.k-j.d,x))});
 const L=[...G.values()].filter(r=>Math.abs(r.v)>=.5).map(r=>({...r,D:[...r.D.values()]}));
 const p25=SS().setup.skema==='final'?0:+SS().setup.pph25||0;if(p25){const b=[];for(let m=p.dari;m<=p.sampai;m++)if(!SETOR.some(s=>s.pajak==='PPh 25'&&s.masa===m))b.push(m);if(b.length)L.push({pj:'PPh 25: setoran '+b.length+' masa belum dicatat',a:'1423-03',v:p25*b.length,D:[]})}
 const U=['PPh 21','PPh 23','PPh 4','PPh 25','PPN'],u=r=>U.findIndex(z=>r.pj.startsWith(z));return L.sort((a,b)=>u(a)-u(b)||(a.a<b.a?-1:1))}

window.__hkCek=(dari,sampai)=>cek({dari,sampai});
/* ---------- akun lama 2191-02 (semua PPh jadi satu) dipisah per jenis ----------
   Akunnya tidak bisa dipilih lagi. Isi yang terlanjur ada dipindah per transaksi, karena satu akun klien bisa memuat beberapa jenis pajak. */
const GB='2191-02',TUJ=[['2191-03','PPh Badan (25/29)'],['2191-04','PPh 21'],['2191-05','PPh 23'],['2191-06','PPh 4 ayat (2)'],['2191-07','PPh 22'],['2191-08','PPh 26'],['2191-01','PPN']];
const memuat=x=>JSON.stringify(x).includes('"'+GB+'"');
const bukuK=()=>{const S=SS(),e=EM[12];return BukuKlien.susun({J:e.J,ds:e.ds,coa:S.coaKlien,map:S.glMap,saKlien:S.saKlien})};
function isiGabung(){const S=SS(),ada=(S.sa&&S.sa[GB])||S.docs.some(memuat)||S.drafts.some(memuat);if(!ada)return [];
 const v=x=>{const y=docs.find(z=>z.id===x.id),J=(y&&y.J)||(x.jl||[]).map(j=>({a:j[0],d:+j[1]||0,k:+j[2]||0}));return J.filter(j=>j.a===GB).reduce((s,j)=>s+j.k-j.d,0)};
 return [...(S.sa&&S.sa[GB]?bukuK().baris.filter(b=>b.vch==='SA'&&b.app===GB).map(b=>({id:'sa|'+(b.klien?b.kode:''),kode:b.klien?b.kode:'',t:'',ket:'Saldo awal'+(b.klien?' '+b.kode+' '+(((S.coaKlien||{})[b.kode]||{}).n||''):''),n:b.k-b.d})):[]),
  ...S.docs.filter(memuat).map(x=>({id:'d|'+x.id,t:x.tgl,ket:x.ket||x.no||'',n:v(x)})),...S.drafts.filter(memuat).map(x=>({id:'u|'+x.id,t:x.tgl,ket:(x.ket||x.no||'')+' (di Kotak verifikasi)',n:v(x)}))]}
const bolehPisah=()=>['transaction:update','transaction:approve','transaction:post','opening-balance:update','master:manage'].every(p=>CoreLS.boleh(p));
/* saran dari keterangan transaksinya; yang tidak menyebut pasal dibiarkan kosong */
const PSL=[[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*21\b/i,'2191-04'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*22\b/i,'2191-07'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*23\b/i,'2191-05'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*26\b/i,'2191-08'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*4\b|pph\W*final/i,'2191-06'],[/\b(pph|pasal|ps)\W*(pasal|ps)?\W*(25|29)\b|pph\W*badan|pajak tahunan/i,'2191-03']];
const sebut=t=>{const h=PSL.filter(([re])=>re.test(t));return h.length===1?h[0][1]:''};
const bacaPisah=f=>{const P={};f.querySelectorAll('[name=p]').forEach(s=>{const id=s.dataset.id;P[id]=s.value==='bagi'?Object.fromEntries([...f.querySelectorAll(`[data-bg="${CSS.escape(id)}"]`)].map(i=>[i.dataset.a,+i.value||0]).filter(x=>x[1])):s.value});return P};
function ringkasPisah(f){const P=bacaPisah(f),T={};let kosong=0;isiGabung().forEach(r=>{const p=P[r.id];if(!p)kosong++;else if(typeof p==='string')T[p]=(T[p]||0)+r.n;else Object.entries(p).forEach(([a,v])=>{T[a]=(T[a]||0)+(r.n<0?-v:v)})});
 const L=TUJ.filter(t=>t[0] in T),min=L.filter(t=>T[t[0]]<-.5);
 return `<b>Sisa utang sesudah dipisah:</b> ${L.map(t=>`${esc(t[1])} ${n0(T[t[0]])}`).join(' · ')||'–'}${kosong?`. ${kosong} baris belum dipilih.`:'.'}${min.length?`<br><b style="color:var(--red)">${min.map(t=>esc(t[1])).join(' dan ')} jadi minus: yang dibayar lebih besar dari saldo awalnya. Pilih "Dibagi beberapa jenis" di baris saldo awal, lalu isi bagiannya.</b>`:''}`}
function kartuPisah(){const L=isiGabung();if(!L.length)return '';const pil=(n,a,v='',bagi)=>`<select ${a} aria-label="Jenis pajak ${esc(n)}"><option value="">Pilih jenis</option>${opt(TUJ,v)}${bagi?'<option value="bagi">Dibagi beberapa jenis</option>':''}</select>`;
 return `<div class="card" id="hkPisah" style="margin-bottom:16px"><h3>Pisahkan utang PPh gabungan per jenis</h3><p class="hint" style="margin-top:0">Akun 2191-02 tidak dipakai lagi karena tiap PPh punya batas setor dan SPT sendiri. Pilih jenis pajak untuk tiap baris, lalu tekan Pisahkan. Yang sudah terisi adalah saran dari keterangannya, jadi periksa dulu. Jumlah utangnya tidak berubah.</p>
 ${bolehPisah()?`<form id="hkPisahF" novalidate><p><label style="display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap">Isi semua baris yang masih kosong dengan ${pil('baris yang masih kosong','id="hkSemua"')}</label></p>${tbl(['Tanggal','Keterangan','>Bertambah (berkurang)','Jenis pajak'],L.map(r=>`<tr><td>${r.t?fds(r.t):'–'}</td><td>${esc(r.ket)}</td><td class="r">${n0(r.n)}</td><td>${pil(r.ket,`name="p" data-id="${esc(r.id)}"`,r.n<0?sebut(r.ket):'',r.n>0)}<div class="hkBagi" hidden>${TUJ.map(t=>`<label>${esc(t[1])}<input type="number" min="0" step="any" data-bg="${esc(r.id)}" data-a="${t[0]}"></label>`).join('')}<small class="hint">Jumlahnya harus ${n0(r.n)}</small></div></td></tr>`),'stack')}<p class="note i" id="hkSisa" style="margin-top:12px">Pilih jenis pajaknya dulu.</p><div class="acts" style="justify-content:flex-start;margin-top:12px"><button class="btn">Pisahkan</button></div></form>`:'<p class="hint">Pemisahan dilakukan oleh yang berhak mengubah jurnal dan saldo awal.</p>'}</div>`}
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

let DC=[],DM=[];
const jml=(L,k)=>L.reduce((s,r)=>s+r[k],0);
const KOL={wajib:{tambah:'Bertambah',bayar:'Dibayar',lain:'Pengurang lain',akhir:'Masih harus dibayar'},hak:{tambah:'Bertambah',bayar:'',lain:'Dipakai',akhir:'Sisa hak'}};
const kolom=(g,L)=>[['awal','Saldo awal'],['tambah',KOL[g].tambah],...(g==='wajib'?[['bayar','Dibayar']]:[]),...(g==='hak'||Math.abs(jml(L,'lain'))>=.5||L.some(r=>Math.abs(r.lain)>=.5)?[['lain',KOL[g].lain]]:[]),['akhir',KOL[g].akhir]];
/* uang masuk untuk akun hak (mis. restitusi) ikut kolom Dipakai */
const nilai=(g,r,k)=>g==='hak'&&k==='lain'?r.lain+r.bayar:r[k];
const tabel=(g,L)=>{const K=kolom(g,L);return tbl(['Kode','Nama akun',...K.map(k=>'>'+k[1])],L.map(r=>{const kl=r.J.length>0,i=kl?DM.push(r)-1:-1;return `<tr${kl?` data-hk="${i}" tabindex="0" style="cursor:pointer"`:''}><td style="white-space:nowrap"><b>${esc(r.a)}</b></td><td>${esc(nm(r.a))}${kl?' <span class="tlk">lihat ›</span>':''}</td>${K.map(k=>`<td class="r">${k[0]==='akhir'?'<b>'+n0(nilai(g,r,k[0]))+'</b>':n0(nilai(g,r,k[0]))}</td>`).join('')}</tr>`}).concat(`<tr class="tot"><td></td><td>Jumlah</td>${K.map(k=>`<td class="r">${n0(L.reduce((s,r)=>s+nilai(g,r,k[0]),0))}</td>`).join('')}</tr>`))};

const lama=PG.kewajiban;
PG['perkiraan-pajak']=()=>lama().replace(/(<div class="ph"><div><small>)[^<]*(<\/small><h[12][^>]*>)[^<]*(<\/h[12]>)(<p[^>]*>)?[^<]*/,(_,a,b,c,d)=>a+'Pajak'+b+'Perkiraan & pemeriksaan pajak '+BLNL[masaLama()-1]+' '+Y+c+(d||'')+'Perkiraan aplikasi dari biaya dan penjualan, dipakai untuk memeriksa. Bukan angka pembukuan dan belum tentu harus dibayar.').replace('Total pajak yang harus disetor dari buku masa','Perkiraan pajak masa');
const masaLama=()=>{const v=+ST.km;return v>=1&&v<=ST.per?v:window.__masaAwal()};
PG['cek-lapor']=()=>PG['perkiraan-pajak']();
ALL.push({k:'perkiraan-pajak',l:'Perkiraan & pemeriksaan pajak',ic:'check',g:'Pajak › Hak & kewajiban perpajakan menurut pembukuan'});

PG.kewajiban=()=>{const p=masa(),B=buku(p),C=cek(p);DC=C;DM=[];const W=jml(B.wajib,'akhir'),H=jml(B.hak,'akhir');
 const pilih=`<label style="display:flex;gap:8px;align-items:center;white-space:nowrap">Masa <select id="hkMasa">${Array.from({length:ST.per},(_,i)=>`<option value="${i+1}"${!ST.hkT&&p.dari===i+1?' selected':''}>${BLNL[i]} ${Y}</option>`).join('')}<option value="th"${ST.hkT?' selected':''}>Setahun (s.d. ${BLNL[ST.per-1]})</option></select></label>`;
 return ph('Pajak','Hak & kewajiban perpajakan menurut pembukuan','Masa '+p.teks+'. Diambil dari akun pajak di buku besar, bukan perkiraan. Klik baris untuk melihat jurnalnya.',pilih)+
 `<div class="grid g3" style="margin-bottom:16px">${kpi('coin','c4','Kewajiban',rp(W),'masih harus dibayar')}${kpi('check','c3','Hak',rp(H),'belum dipakai')}${kpi('warn','c2','Perlu dicek',C.length,'pajaknya belum dicatat, tidak ikut dijumlahkan')}</div>
 <div class="card" id="hkW" style="margin-bottom:16px"><h3>A. Kewajiban: pajak yang harus dibayar</h3>${tabel('wajib',B.wajib)}${B.wajib.some(r=>r.akhir<-.5)?'<p class="hint">Angka dalam kurung berarti lebih dibayar atau salah akun. Periksa jurnalnya.</p>':''}</div>${kartuPisah()}
 <div class="card" id="hkH" style="margin-bottom:16px"><h3>B. Hak: pajak yang bisa dikreditkan</h3>${tabel('hak',B.hak)}<p class="hint">PPN masukan mengurangi PPN bulanan. PPh yang dipotong pihak lain dan PPh 25 diperhitungkan di SPT Tahunan, jadi tidak mengurangi setoran bulanan.</p></div>
 <div class="card" id="hkC"><h3>C. Perlu dicek: pajaknya belum dicatat di pembukuan</h3><p class="hint" style="margin-top:0">Hanya pengingat. Nilai di bawah adalah nilai transaksinya, bukan pajaknya, dan tidak ikut dijumlahkan ke A atau B.</p>
 ${C.length?tbl(['Kode','Nama akun','Yang dicek','>Nilai di buku'],C.map((r,i)=>`<tr${r.D.length?` data-hc="${i}" tabindex="0" style="cursor:pointer"`:''}><td style="white-space:nowrap"><b>${esc(r.a)}</b></td><td>${esc(nm(r.a))}${r.D.length?`<br><small class="hint">${r.D.length} transaksi</small> <span class="tlk">lihat ›</span>`:''}</td><td>${esc(r.pj)}</td><td class="r">${n0(r.v)}</td></tr>`))+`<p class="hint">Kalau memang ada pajaknya, buat jurnalnya dulu. Setelah disetujui, angkanya otomatis masuk ke A atau B.</p><div class="acts" style="justify-content:flex-start"><a class="btn s" href="#jurnal-universal">Buat jurnal</a><a class="btn s o" href="#perkiraan-pajak">Lihat perkiraan pajaknya</a></div>`:'<p class="note g" style="margin:0">Tidak ada yang perlu dicek di masa ini.</p>'}</div>`};
V.addEventListener('change',e=>{if(e.target.id!=='hkMasa')return;if(e.target.value==='th')ST.hkT=1;else{ST.hkT=0;ST.km=+e.target.value}rerender()});
const buka=t=>{const a=t.closest('[data-hk]'),c=t.closest('[data-hc]');
 if(a){const r=DM[+a.dataset.hk];window.__tlOpen({k:'vchs',t:r.a+' '+nm(r.a)+' · '+masa().teks,rows:r.J.map(j=>({t:j.tgl,v:j.vch,ket:j.ket||'',n:r.g==='wajib'?j.k-j.d:j.d-j.k})),kol:'>Bertambah (berkurang)'})}
 else if(c){const r=DC[+c.dataset.hc];window.__tlOpen({k:'vchs',t:r.a+' '+nm(r.a)+' · '+r.pj,rows:r.D,kol:'>Nilai di buku'})}else return false;return true};
V.addEventListener('click',e=>{buka(e.target)});
V.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-hk],[data-hc]')){e.preventDefault();buka(e.target)}});

/* untuk Unduh Excel dan PDF: satu lembar, susunan sama dengan layar */
window.__hakWajib=()=>{const p=masa(),B=buku(p),C=cek(p),bagian=(g,t,L)=>[{g:'hd',s:[t]},...L.map(r=>({s:[r.a,nm(r.a),R(r.awal),R(r.tambah),R(r.bayar+r.lain),R(r.akhir)]})),{g:'sub',s:['','Jumlah',R(jml(L,'awal')),R(jml(L,'tambah')),R(jml(L,'bayar')+jml(L,'lain')),R(jml(L,'akhir'))]}];
 return {nama:'Hak & kewajiban pajak',judul:'Hak & Kewajiban Perpajakan Menurut Pembukuan',periode:'Masa '+p.teks,berkas:'Hak dan kewajiban perpajakan menurut pembukuan '+p.teks,kolom:[{t:'Kode',p:1},{t:'Nama akun'},{t:'Saldo awal',r:1},{t:'Bertambah',r:1},{t:'Berkurang',r:1},{t:'Saldo akhir',r:1}],
  baris:[...bagian('wajib','A. Kewajiban: pajak yang harus dibayar',B.wajib),...bagian('hak','B. Hak: pajak yang bisa dikreditkan',B.hak),...(C.length?[{g:'hd',s:['C. Perlu dicek: nilai transaksi yang pajaknya belum dicatat (tidak dijumlahkan)']},...C.map(r=>({s:[r.a,nm(r.a)+' ('+r.pj+')','','','',R(r.v)]}))]:[])]}};
})();
