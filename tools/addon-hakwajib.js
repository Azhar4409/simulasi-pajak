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
 <div class="card" id="hkW" style="margin-bottom:16px"><h3>A. Kewajiban: pajak yang harus dibayar</h3>${tabel('wajib',B.wajib)}${B.wajib.some(r=>r.akhir<-.5)?'<p class="hint">Angka dalam kurung berarti lebih dibayar atau salah akun. Periksa jurnalnya.</p>':''}</div>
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
