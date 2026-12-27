/* ===== Modul pajak: rekonsiliasi fiskal =====
   Hitungan dan aturan keputusan di web/rekon-fiskal.js, kode koreksi di tax.js, izin dan riwayat dijaga core. */
(()=>{
const RF=window.RekonFiskal;
const waktu=()=>new Date().toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
const ub=()=>CoreLS.boleh('tax:update'),st0=()=>CoreLS.boleh('transaction:approve');
const rpS=v=>v<0?'('+rp(-v)+')':rp(v);
const F=()=>SS().fiskal||{};
const o=()=>({oleh:(CoreLS.akun&&CoreLS.akun.nama)||'',waktu:waktu()});
const TAB=[['perlu','Perlu diputuskan'],['ikut','Dikoreksi'],['tolak','Tidak dikoreksi'],['semua','Semua']];
const LAB=u=>u.dobel?['Sudah termasuk','p-mute']:u.basi?['Nilai berubah','p-warn']:u.info&&u.st==='Usulan'?['Isi bila ada','p-mute']:({Usulan:['Belum diputuskan','p-warn'],Diterima:[u.otomatis?'Otomatis':'Dikoreksi','p-ok'],Diubah:[u.manual?'Ditambah sendiri':'Dikoreksi sebagian','p-ok'],Ditolak:['Tidak dikoreksi','p-mute']})[u.st];
let BK='',FM='',FL='',Q='',ALL=false,TAMPIL=[];const SEL=new Set();
const namaAkun=a=>COA[a]?COA[a][0]:a;
/* koreksi dihitung sampai tanggal terakhir pembukuan, tidak mengikuti pilihan bulan di atas layar */
function data(){const B=badan(POS),L=window.__usulanFiskal(B.E),r=RF.ringkas(L),A=RF.andai(L),BA=badan(POS,RF.koreksi(A)),sf=window.__susutFiskal(POS);
 const bukuSusut=Object.keys(B.E.bal).filter(a=>/^5/.test(a)&&window.__akunSusut(a)).reduce((s,a)=>s+B.E.bal[a],0);
 return {B,L,r,BA,sf,bukuSusut,kunci:RF.terkunci(F()),beda:RF.berubah(F(),L,B.L.laba,window.__ambang())}}

/* ---------- daftar ---------- */
const saring=L=>{const f=FL||(RF.perlu(L).length?'perlu':'semua'),q=Q.trim().toLowerCase(),P=new Set(RF.perlu(L));return [f,L.filter(u=>(f==='semua'||(f==='perlu'?P.has(u):f==='ikut'?u.ikut:u.st==='Ditolak'))&&(!q||[u.a,u.n,u.kode,u.src].join(' ').toLowerCase().includes(q)))]};
const X0={kunci:false};
const bisaPilih=u=>!X0.kunci&&ub()&&RF.bisaSekaligus(u);
const baris=u=>{const [t,c]=LAB(u);return `<tr${u.id===BK?' style="background:var(--soft)"':''}><td><div class="rfPil">${bisaPilih(u)?`<input type="checkbox" data-rfs="${esc(u.id)}"${SEL.has(u.id)?' checked':''} aria-label="Pilih ${esc(u.n)}">`:''}<div>${u.a?`<b>${esc(u.a)}</b> `:''}${esc(u.n)}<br><small class="hint">${esc(u.dobel||u.src||'')}${u.rawan&&!u.dobel?'. Akun ini sudah dikoreksi sebagian, cek supaya tidak dobel':''}</small></div></div></td><td class="r">${u.manual?'–':rp(u.v)}</td><td class="r">${u.ikut?(u.arah>0?'+':'−')+rp(u.nilai):'–'}</td><td style="white-space:nowrap">${esc(u.kode||'–')}</td><td>${pill(t,c)}</td><td><button type="button" class="btn s o" data-rf="pilih" data-id="${esc(u.id)}">${u.id===BK?'Tutup':u.st==='Usulan'&&!u.info&&!u.dobel&&!X0.kunci&&ub()?'Putuskan':'Lihat'}</button></td></tr>`};
/* satu keputusan untuk semua baris yang dicentang */
function barPilih(){const B=TAMPIL.filter(bisaPilih),P=B.filter(u=>SEL.has(u.id));if(B.length<2&&!P.length)return '<div id="rfBar"></div>';
 const tot=P.reduce((s,u)=>s+u.v,0),rw=P.filter(u=>u.rawan&&u.st==='Usulan').length,ada=P.some(u=>u.st!=='Usulan');
 return `<div id="rfBar" class="rfBar"><label class="rfCek"><input type="checkbox" data-rfs="*"${P.length&&P.length===B.length?' checked':''}> Pilih semua (${B.length})</label>${P.length?`<form class="rfForm" data-aksi="sekaligus" novalidate style="margin-top:12px"><p style="margin:0 0 10px"><b>${P.length} usulan dipilih, nilainya Rp${rp(tot)}</b></p>${rw?`<p class="note" style="margin:0 0 10px">${rw} usulan berasal dari akun yang sudah dikoreksi sebagian. Kalau nilainya sudah termasuk di situ, pilih Tidak dikoreksi supaya tidak dobel.</p>`:''}<div class="form"><label>Keputusan<select name="st"><option value="Diterima">Koreksi seluruhnya</option><option value="Ditolak">Tidak dikoreksi</option>${ada?'<option value="Usulan">Batalkan keputusan</option>':''}</select></label><label data-buat="Diterima Ditolak"><span data-buat="Ditolak">Alasan</span><span data-buat="Diterima">Catatan (boleh kosong)</span><input name="alasan" maxlength="300"></label></div><div class="acts" style="margin-top:12px;justify-content:flex-start"><button class="btn">Putuskan sekaligus</button><button type="button" class="btn o" data-rf="kosongkan">Kosongkan pilihan</button></div></form>`:'<span class="hint">Centang beberapa usulan untuk memutuskannya sekaligus.</span>'}</div>`}
function segarPilih(){const b=document.getElementById('rfBar');if(!b)return;const f=b.querySelector('form'),v=f&&[f.elements.st.value,f.elements.alasan.value];b.outerHTML=barPilih();const g=document.querySelector('#rfBar form');
 if(g&&v){if([...g.elements.st.options].some(x=>x.value===v[0]))g.elements.st.value=v[0];g.elements.alasan.value=v[1]}V.querySelectorAll('[data-rfs]').forEach(c=>{if(c.dataset.rfs!=='*')c.checked=SEL.has(c.dataset.rfs)});segar()}
function daftar(X){X0.kunci=X.kunci;const [f,L]=saring(X.L);TAMPIL=L;const ada=new Set(L.filter(bisaPilih).map(u=>u.id));[...SEL].forEach(id=>{if(!ada.has(id))SEL.delete(id)});const n=k=>k==='perlu'?X.r.perlu:k==='ikut'?X.L.filter(u=>u.ikut).length:k==='tolak'?X.L.filter(u=>u.st==='Ditolak').length:X.L.length,lihat=ALL?L:L.slice(0,25);
 return `<div class="card" style="margin-top:16px"><div class="rfAtas"><h3 style="margin:0">Daftar koreksi</h3>${ub()&&!X.kunci?'<button type="button" class="btn s o" data-rf="tambah">Tambah koreksi</button>':''}</div>
 <div class="chips" style="margin:12px 0">${TAB.map(([k,t])=>`<button type="button" class="chip${k===f?' on':''}" data-rf="tab" data-v="${k}">${t} (${n(k)})</button>`).join('')}</div>
 <form class="rfCari form" style="margin-bottom:12px"><input name="q" value="${esc(Q)}" placeholder="Cari akun, nama, atau kode, lalu tekan Enter" aria-label="Cari koreksi"></form>
 ${barPilih()}
 ${L.length?tbl(['Koreksi','>Nilai di buku','>Dikoreksi','Kode','Status',''],lihat.map(baris),'stack'):`<p class="note g" style="margin:0">${Q?'Tidak ada yang cocok dengan pencarian.':f==='perlu'&&X.L.length?'Semua usulan sudah diputuskan.':'Belum ada koreksi di bagian ini.'}</p>`}
 ${L.length>lihat.length?`<div class="acts" style="margin-top:10px;justify-content:center"><button type="button" class="btn s o" data-rf="semua">Tampilkan ${L.length-lihat.length} lagi</button></div>`:''}</div>`}

/* ---------- rincian dan keputusan ---------- */
const pilKode=(arah,v)=>RF.kodeArah(arah).map(k=>`<option value="${k.kode}" data-s="${k.sifat}"${k.kode===v?' selected':''}>${k.kode} ${esc(k.nama)}</option>`).join('');
const pilSifat=v=>RF.SIFAT.map(s=>`<option${s===v?' selected':''}>${s}</option>`).join('');
const riwayat=H=>H&&H.length?`<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Riwayat (${H.length})</summary>${tbl(['Waktu','Oleh','Tindakan','>Nilai','Alasan'],H.slice().reverse().map(h=>`<tr><td>${esc(h.waktu||'–')}</td><td>${esc(h.oleh||'–')}</td><td>${esc(({terima:'Dikoreksi seluruhnya',ubah:'Nilai diisi',tolak:'Tidak dikoreksi',batal:'Keputusan dibatalkan',tambah:'Ditambahkan',setuju:'Disetujui',buka:'Dibuka kembali'})[h.a]||h.a)}</td><td class="r">${h.nilai!=null?rp(h.nilai):'–'}</td><td>${esc(h.alasan||'–')}</td></tr>`),'stack')}</details>`:'';
function asal(u,X){
 if(u.id==='susut'||u.id==='jual')return tabelAset(X,u.id==='jual');
 const L=u.trx!=null?docs.filter(x=>x.id===u.trx):u.a?docs.filter(x=>x.tgl<=POS&&(x.J||[]).some(j=>j.a===u.a)):u.id==='afil'?docs.filter(x=>/Biaya|Pembelian/.test(x.jenis)&&(MITRA.find(z=>z.n===x.mitra)||{}).af):[];
 if(!L.length)return '';
 const v=x=>u.a?(x.J||[]).filter(j=>j.a===u.a).reduce((s,j)=>s+j.d-j.k,0):x.dpp;
 return `<h4 style="margin:16px 0 6px">Transaksi di baliknya</h4>${tbl(['Tanggal','Transaksi','>Nilai'],L.slice(-8).reverse().map(x=>`<tr><td>${fds(x.tgl)}</td><td><b>${esc(x.ket||(x.mitra!=='–'&&x.mitra)||x.jenis)}</b><br><small class="hint">${esc(x.vch||x.no||'')}</small></td><td class="r">${rpS(v(x)*(u.arah<0?-1:1))}</td></tr>`),'stack')}${L.length>8?`<p class="hint">Menampilkan 8 terbaru dari ${L.length} transaksi.</p>`:''}${u.a?`<a class="btn s o" style="margin-top:10px" href="#buku-besar" data-acc="${esc(u.a)}">Buka buku besar</a>`:''}`}
function formPutus(u){const f=u.putusan||{},pilih=u.st==='Ditolak'?'Ditolak':u.st==='Diubah'||!u.v?'Diubah':'Diterima';
 return `<form class="rfForm" data-aksi="putus" data-id="${esc(u.id)}" novalidate><div class="form"><label>Keputusan<select name="st">${[...(u.v?[['Diterima','Koreksi seluruhnya']]:[]),['Diubah',u.v?'Koreksi sebagian':'Koreksi dengan nilai ini'],['Ditolak','Tidak dikoreksi']].map(([v,t])=>`<option value="${v}"${v===pilih?' selected':''}>${t}</option>`).join('')}</select></label>
 <label data-buat="Diubah">Nilai koreksi (Rp)<input name="nilai" type="number" min="1" step="1" value="${u.st==='Diubah'?u.nilai:''}"></label>
 <label data-buat="Diterima Diubah">Kode koreksi<select name="kode">${pilKode(u.arah,u.kode)}</select></label><label data-buat="Diterima Diubah">Sifat<select name="sifat">${pilSifat(u.sifat)}</select></label></div>
 <div class="form" style="margin-top:12px;grid-template-columns:1fr"><label><span data-buat="Diubah Ditolak">Alasan</span><span data-buat="Diterima">Catatan (boleh kosong)</span><textarea name="alasan" rows="2">${esc(f.alasan||'')}</textarea></label></div>
 <div class="acts" style="margin-top:12px;justify-content:flex-start"><button class="btn">Simpan keputusan</button>${u.putusan&&u.st!=='Usulan'?'<button type="button" class="btn o" data-rf="batal">Batalkan keputusan</button>':''}</div></form>`}
function rincian(X){const u=X.L.find(z=>z.id===BK);if(!u)return '';const k=RF.kodeDari(u.kode),ol=u.putusan||{},[t,c]=LAB(u);
 return `<div class="card" id="rfRinci" style="margin-top:16px"><div class="rfAtas"><h3 style="margin:0">${u.a?esc(u.a)+' ':''}${esc(u.n)}</h3>${pill(t,c)}</div>
 <p style="margin:10px 0">${esc(u.manual?ol.alasan||'':u.dasar||'')}</p>
 ${u.nom?'<p class="note" style="margin:0 0 10px">Biaya ini boleh mengurangi laba bila daftar penerimanya (daftar nominatif) lengkap. Koreksi bagian yang tidak ada daftarnya saja.</p>':''}
 ${u.basi?`<p class="note" style="margin:0 0 10px">Saat diputuskan nilainya Rp${rp(ol.dasar)}, sekarang Rp${rp(u.v)}. Periksa lagi keputusannya.</p>`:''}
 <div class="rows">${u.manual?'':`<div><span>Nilai di buku</span><b>${rp(u.v)}</b></div>`}<div><span>Pengaruh ke laba fiskal</span><b>${u.ikut?(u.arah>0?'+':'−')+rp(u.nilai):'Tidak ada'}</b></div>${u.st==='Ditolak'?'':`<div><span>Kode koreksi</span><b>${esc(k?k.kode+' '+k.nama:'–')}</b></div><div><span>Sifat</span><b>${esc(u.sifat)}</b></div>`}${ol.oleh?`<div><span>Diputuskan oleh</span><b>${esc(ol.oleh)}, ${esc(ol.waktu)}</b></div>`:''}${ol.alasan&&!u.manual?`<div><span>Alasan</span><b>${esc(ol.alasan)}</b></div>`:''}</div>
 ${asal(u,X)}
 ${u.dobel?`<p class="note i" style="margin-top:14px">${esc(u.dobel)}, jadi tidak dihitung lagi di sini.</p>`:X.kunci?'<p class="hint" style="margin-top:14px">Rekonsiliasi sudah disetujui. Buka kembali untuk mengubah keputusan.</p>':!ub()?'<p class="hint" style="margin-top:14px">Keputusan diisi oleh konsultan atau bagian keuangan.</p>':u.manual?(u.st==='Ditolak'?'':'<div class="acts" style="margin-top:14px;justify-content:flex-start"><button type="button" class="btn o" data-rf="ubah-manual">Ubah</button><button type="button" class="btn o" data-rf="f-hapus">Batalkan koreksi</button></div>'):`<h4 style="margin:18px 0 8px">Keputusan</h4>${formPutus(u)}`}
 ${riwayat(ol.riwayat)}</div>`}
function formLain(X){
 if(FM==='manual'||FM==='manual-ubah'){const f=FM==='manual-ubah'&&F()[BK]||{arah:1},ak=Object.keys(X.B.E.bal).filter(a=>/^[45]/.test(a)&&Math.abs(X.B.E.bal[a])>.5).sort();
  return `<form class="card rfForm" id="rfForm" data-aksi="${FM}" style="margin-top:16px" novalidate><h3>${FM==='manual'?'Tambah koreksi':'Ubah koreksi'}</h3><p class="hint" style="margin-top:0">Untuk koreksi yang tidak diusulkan aplikasi, misalnya amortisasi atau biaya yang buktinya tidak lengkap.</p><div class="form"><label>Nama koreksi<input name="nama" value="${esc(f.nama||'')}"></label><label>Pengaruh ke laba<select name="arah"><option value="1"${f.arah>0?' selected':''}>Menambah laba fiskal</option><option value="-1"${f.arah<0?' selected':''}>Mengurangi laba fiskal</option></select></label><label>Nilai (Rp)<input name="nilai" type="number" min="1" step="1" value="${f.nilai||''}"></label><label>Akun terkait (boleh kosong)<select name="akun"><option value="">Tidak terkait satu akun</option>${ak.map(a=>`<option value="${a}"${a===f.akun?' selected':''}>${a} ${esc(namaAkun(a))}</option>`).join('')}</select></label><label>Kode koreksi<select name="kode">${pilKode(f.arah,f.kode||'FPO-12')}</select></label><label>Sifat<select name="sifat">${pilSifat(f.sifat)}</select></label></div><div class="form" style="margin-top:12px;grid-template-columns:1fr"><label>Alasan<textarea name="alasan" rows="2">${esc(f.alasan||'')}</textarea></label></div><div class="acts" style="margin-top:12px;justify-content:flex-start"><button class="btn">Simpan koreksi</button><button type="button" class="btn o" data-rf="tutup">Batal</button></div></form>`}
 const J={setuju:['Setujui rekonsiliasi fiskal',`Laba fiskal sampai ${fd(POS)} Rp${rpS(X.B.L.laba+X.r.pos-X.r.neg)}. Setelah disetujui, koreksi tidak bisa diubah sampai dibuka kembali.`,'<label class="rfCek"><input type="checkbox" name="ok"> Saya sudah memeriksa semua koreksi</label>','Setujui'],
  buka:['Buka kembali rekonsiliasi','Koreksi bisa diubah lagi, lalu perlu disetujui ulang.','<div class="form" style="grid-template-columns:1fr"><label>Alasan<textarea name="alasan" rows="2"></textarea></label></div>','Buka kembali'],
  hapus:['Batalkan koreksi','Koreksi ini tidak dihitung lagi, tetapi catatannya tetap ada.','<div class="form" style="grid-template-columns:1fr"><label>Alasan<textarea name="alasan" rows="2"></textarea></label></div>','Batalkan koreksi']}[FM];
 return J?`<form class="card rfForm" id="rfForm" data-aksi="${FM}" style="margin-top:16px" novalidate><h3>${J[0]}</h3><p>${J[1]}</p>${J[2]}<div class="acts" style="margin-top:12px;justify-content:flex-start"><button class="btn">${J[3]}</button><button type="button" class="btn o" data-rf="tutup">Tidak jadi</button></div></form>`:''}

/* ---------- penyusutan ---------- */
function tabelAset(X,jual){const L=X.sf.rinci.filter(a=>!jual||a.dijual);return L.length?`${tbl(['Aset','Umur di buku','Umur pajak',jual?'>Nilai buku':'>Penyusutan buku',jual?'>Nilai buku fiskal':'>Penyusutan pajak','>Selisih'],L.map(a=>{const k=jual?a.h-a.akumKom:a.kom,f=jual?a.h-a.akumFis:a.fis;return `<tr><td><b>${esc(a.n)}</b><br><small class="hint">${fds(a.tgl)} · Rp${rp(a.h)}${a.dijual?' · dijual':''}</small></td><td>${a.umurBuku||'–'} tahun</td><td>${a.umur?a.umur+' tahun, '+(a.metode==='SM'?'saldo menurun':'garis lurus'):'Tidak disusutkan'}</td><td class="r">${rp(k)}</td><td class="r">${rp(f)}</td><td class="r">${rpS(k-f)}</td></tr>`}),'stack')}`:''}
function kartuSusut(X){const d=X.bukuSusut-X.sf.kom,beda=Math.abs(d)>window.__ambang();if(!X.sf.rinci.length&&!beda)return '';
 return `<div class="card" style="margin-top:16px"><h3>Penyusutan menurut buku dan pajak</h3>${beda?`<p class="note" style="margin-top:0">Biaya penyusutan di buku Rp${rp(X.bukuSusut)}, sedangkan dari daftar aset Rp${rp(X.sf.kom)}. ${d>0?'Lengkapi daftar aset supaya selisih fiskalnya bisa dihitung.':'Periksa jurnal penyusutan dan daftar asetnya.'} <a href="#aset">Buka daftar aset</a></p>`:''}${tabelAset(X)}<p class="hint">Umur pajak mengikuti kelompok aset, dan metodenya bisa diubah di <a href="#data-pajak-master">Data pajak barang dan aset</a>.</p></div>`}

/* ---------- layar ---------- */
const hitungan=(X,B,r)=>[['Laba di pembukuan',B.L.laba],['Ditambah koreksi positif',r.pos],['Dikurangi koreksi negatif',-r.neg],...(B.pre?[['Laba sampai tanggal saldo awal',B.pre]]:[]),['Laba fiskal',B.fiskal,1],...(B.komp?[['Dikurangi rugi tahun lalu',-B.komp]]:[]),['Penghasilan kena pajak (dibulatkan ke ribuan)',B.pkp],[B.skema==='final'?'PPh final 0,5% dari omzet':'Perkiraan PPh',B.pph,1]];
PG['rekon-fiskal']=()=>{const X=data(),{B,r}=X,s=F()[RF.SAH]||{};
 if(!Object.keys(B.E.bal).some(a=>/^[45]/.test(a)&&Math.abs(B.E.bal[a])>.5)&&!X.L.length)return ph('Pajak','Rekonsiliasi fiskal','Dari laba di pembukuan ke laba menurut pajak.')+'<div class="card"><p class="note i" style="margin:0">Belum ada pendapatan atau biaya di tahun buku ini. Catat transaksi dulu, lalu buka lagi halaman ini.</p></div>';
 const an=RF.ringkas(RF.andai(X.L));
 return ph('Pajak','Rekonsiliasi fiskal','Tidak semua biaya dan pendapatan di buku diakui pajak. Aplikasi mengusulkan koreksinya, Anda yang memutuskan.',`<button type="button" class="btn o" data-rf="excel">Unduh Excel</button><a class="btn o" href="#lr-fiskal">Laba rugi fiskal</a><a class="btn" href="#rekap-pph">Lihat PPh Badan</a>`)+
 `<div class="grid g4 rfKpi">${kpi('chart','c1','Laba di pembukuan',rpS(B.L.laba),'sampai '+fds(POS))}${kpi('plus','c4','Koreksi positif',rp(r.pos),'menambah laba')}${kpi('swap','c2','Koreksi negatif',rp(r.neg),'mengurangi laba')}${kpi('scale','c3','Laba fiskal',rpS(B.fiskal),r.perlu?r.perlu+' usulan belum diputuskan':X.L.length?'semua usulan sudah diputuskan':'tidak ada usulan koreksi')}</div>
 ${X.kunci?`<div class="card" style="margin-top:16px"><div class="rfAtas"><div><b>Disetujui oleh ${esc(s.oleh)}</b><br><span class="hint">${esc(s.waktu)}, memakai pembukuan sampai ${fd(s.sampai)}</span></div>${st0()&&ub()?'<button type="button" class="btn o" data-rf="f-buka">Buka kembali</button>':''}</div>${X.beda?`<p class="note" style="margin:12px 0 0">Angkanya berubah sejak disetujui. Laba fiskal dari koreksi yang disetujui Rp${rpS(X.beda.dulu.fiskal)}, sekarang Rp${rpS(X.beda.kini.fiskal)}. Buka kembali dan periksa koreksinya.</p>`:''}</div>`
  :r.perlu?`<p class="note" style="margin-top:16px">${r.perlu} usulan belum diputuskan. Bila semuanya dikoreksi, laba fiskal menjadi Rp${rpS(X.BA.fiskal)} dan perkiraan PPh Badan ${X.BA.pph===B.pph?'tetap':(X.BA.pph>B.pph?'bertambah':'berkurang')+' Rp'+rp(Math.abs(X.BA.pph-B.pph))}.</p>`
  :`<div class="card" style="margin-top:16px"><div class="rfAtas"><div><b>${X.L.length?'Semua usulan sudah diputuskan':'Tidak ada usulan koreksi dari pembukuan'}</b><br><span class="hint">${st0()&&ub()?'Setujui supaya angkanya terkunci untuk SPT Tahunan.':'Persetujuan dilakukan oleh orang yang punya izin menyetujui.'}</span></div>${st0()&&ub()?'<button type="button" class="btn" data-rf="f-setuju">Setujui</button>':''}</div></div>`}
 ${FM&&!/^(hapus|manual-ubah)$/.test(FM)?formLain(X):''}
 ${daftar(X)}${rincian(X)}${/^(hapus|manual-ubah)$/.test(FM)?formLain(X):''}
 <div class="grid g2" style="margin-top:16px"><div class="card"><h3>Perhitungan</h3><div class="rows">${hitungan(X,B,r).map(([t,v,b])=>`<div><span>${b?'<b>'+t+'</b>':t}</span><b>${rpS(v)}</b></div>`).join('')}</div>${B.pre?'<p class="hint">Koreksi untuk laba sebelum tanggal saldo awal belum dihitung. Tambahkan sendiri bila ada.</p>':''}</div>
 <div class="card"><h3>Sifat koreksi</h3><div class="rows"><div><span>Beda tetap</span><b>${rpS(r.tetap)}</b></div><div><span>Beda waktu</span><b>${rpS(r.waktu)}</b></div></div><p class="hint">Beda waktu berbalik di tahun lain, misalnya penyusutan. Beda tetap tidak pernah berbalik.</p>${s.riwayat?riwayat(s.riwayat):''}</div></div>
 ${kartuSusut(X)}
 <details style="margin-top:16px"${ST.rfKata?' open':''} id="rfKata"><summary style="cursor:pointer;font-weight:600">Kata yang dicari di keterangan transaksi</summary>${window.__kwCard()}</details>`};
/* ---------- laba rugi komersial, koreksi, dan fiskal. Mengikuti periode di atas layar, sama dengan PPh Badan ---------- */
/* baris Lampiran 1 SPT Badan untuk satu akun, sesuai jenis usaha. Tanda * di daftar berarti nama barisnya belum dipastikan. */
const LAMP={U:'L1-A',M:'L1-B',X:'L1-B',D:'L1-C',J:'L1-D'},jenis=()=>LAMP[SS().setup.jenisUsaha]?SS().setup.jenisUsaha:'D';
const barisL1=a=>{const {c}=window.__mapSt(a),m=/^(\d{4}) (.+?)( \*)?$/.exec(c?c[6][{U:0,M:1,X:1,D:2,J:3}[jenis()]]||'':'');return m?{a:m[1],n:m[2],ragu:!!m[3]}:null};
window.__barisL1=barisL1;window.__lampiranL1=()=>LAMP[jenis()];
const coretax=()=>ST.lrfMode!=='buku';
function lrFiskal(){const e=E(),B=badan(e.cut),L=window.__usulanFiskal(B.E),K=RF.kertasKerja(B.E.bal,L,namaAkun),P=window.__langkahPph(B),i=P.findIndex(x=>x[0]==='Laba fiskal'),akun=K.baris.filter(b=>b.a).map(b=>b.a);
 return {cut:e.cut,B,K,baris:RF.labaRugi(coretax()?RF.perLampiran(K,barisL1):K),lepas:coretax()?akun.filter(a=>!barisL1(a)):[],ragu:coretax()&&akun.some(a=>(barisL1(a)||{}).ragu),
  pph:[...(B.pre?[['Laba sampai tanggal saldo awal',B.pre]]:[]),...P.slice(i)],perlu:RF.perlu(L).length,sah:RF.terkunci(F()),cocok:Math.abs(K.fiskal+(B.pre||0)-B.fiskal)<1}}
const statusLR=X=>X.sah?'Rekonsiliasi fiskal sudah disetujui':'Rekonsiliasi fiskal belum disetujui'+(X.perlu?', '+X.perlu+' usulan belum diputuskan':'');
PG['lr-fiskal']=()=>{const X=lrFiskal(),n0=v=>v?rp(v):'',C=coretax(),kepala=ph('Laporan & review','Laba rugi fiskal','Laba rugi komersial, koreksi fiskal, dan laba menurut pajak, sampai '+fd(X.cut)+'.','<a class="btn" href="#rekon-fiskal">Atur koreksi</a>');
 if(!X.K.baris.length)return kepala+'<div class="card"><p class="note i" style="margin:0">Belum ada pendapatan atau biaya di periode ini.</p></div>';
 return kepala+(X.B.skema==='final'?'<p class="note i" style="margin:0 0 16px">Perusahaan ini memakai PPh final 0,5% dari omzet, jadi koreksi fiskal tidak mengubah pajaknya.</p>':'')+
 (X.sah?'<p class="note i" style="margin:0 0 16px">Rekonsiliasi fiskal sudah disetujui.</p>':`<p class="note" style="margin:0 0 16px"><b>Belum final untuk SPT.</b> ${X.perlu?X.perlu+' usulan koreksi belum diputuskan dan belum masuk ke tabel ini.':'Semua usulan sudah diputuskan, tinggal disetujui.'} <a href="#rekon-fiskal">Buka Rekonsiliasi fiskal</a></p>`)+
 (X.cocok?'':'<p class="note" style="margin:0 0 16px"><b>Laba fiskal di tabel tidak sama dengan hitungan PPh.</b> Jangan dipakai untuk SPT dulu, laporkan ke pengembang.</p>')+
 (X.lepas.length?`<p class="note" style="margin:0 0 16px"><b>${X.lepas.length} akun belum punya baris di ${LAMP[jenis()]}:</b> ${esc(X.lepas.map(an).join(', '))}. Cek jenis usaha di <a href="#profil">Profil usaha</a> atau pilih barisnya di <a href="#coa-peta">Pemetaan akun</a>.</p>`:'')+
 `<div class="chips" style="margin-bottom:12px" role="group" aria-label="Tampilan akun">${[['coretax','Akun Coretax ('+LAMP[jenis()]+')'],['buku','Akun pembukuan']].map(([k,l])=>`<button type="button" class="chip${(C?'coretax':'buku')===k?' on':''}" data-lrf="${k}">${l}</button>`).join('')}</div>
 <div class="card">${tbl(['No. akun','Nama akun','>Komersial','>Koreksi positif','>Koreksi negatif','>Fiskal','Kode koreksi'],X.baris.map(b=>`<tr class="${b.g||''}"${b.a&&!C?` data-tla="${b.a}"`:''}><td>${b.g?'':'<b>'+esc(b.a||'–')+'</b>'}${b.x?' '+pill('belum dipetakan','p-warn'):''}</td><td>${esc(b.t)}${C&&b.dari&&b.dari.length>1?`<br><small class="hint">${esc(b.dari.map(namaAkun).join(', '))}</small>`:''}</td><td class="r">${rp(b.k)}</td><td class="r">${n0(b.p)}</td><td class="r">${n0(b.m)}</td><td class="r">${rp(b.f)}</td><td><small>${esc(b.kode||'')}</small></td></tr>`))}<p class="hint">${C?'Nomor dan nama akun mengikuti Lampiran 1 SPT Badan di Coretax. Beberapa akun pembukuan bisa dijumlahkan ke satu baris.'+(X.ragu?' Nama baris untuk jenis usaha ini belum dipastikan, jadi cocokkan dengan Coretax.':''):'Klik akun untuk melihat jurnalnya.'} Koreksi positif menambah laba, koreksi negatif mengurangi laba.</p></div>
 <div class="card" style="margin-top:16px"><h3>Dari laba fiskal ke PPh</h3><div class="rows">${X.pph.map(([t,v,b])=>`<div><span>${b?'<b>'+esc(t)+'</b>':esc(t)}</span><b>${rpS(v)}</b></div>`).join('')}</div></div>`};
V.addEventListener('click',e=>{const b=e.target.closest('[data-lrf]');if(b){ST.lrfMode=b.dataset.lrf;rerender()}});
window.__lrFiskal=()=>{const X=lrFiskal(),n0=v=>v||'';return {nama:'Laba rugi fiskal',judul:'Laporan Laba Rugi Komersial dan Fiskal',status:(coretax()?'Akun Coretax '+LAMP[jenis()]+'. ':'')+statusLR(X),kosong:!X.K.baris.length,kolom:[{t:'No. akun',p:1},{t:'Nama akun'},{t:'Komersial',r:1},{t:'Koreksi positif',r:1},{t:'Koreksi negatif',r:1},{t:'Fiskal',r:1},{t:'Kode koreksi',p:1}],
 baris:[...X.baris.map(b=>({g:b.g||'',s:[b.g?'':b.a||'-',b.t+(b.x?' (belum dipetakan)':''),b.k,n0(b.p),n0(b.m),b.f,b.kode||'']})),{g:'hd',s:['Dari laba fiskal ke PPh']},...X.pph.map(([t,v,b])=>({g:b?'sub':'',s:['',t,'','','',R(v),'']}))]}};

/* ---------- unduhan ---------- */
async function unduh(){let W;try{W=await loadXLSX()}catch(e){toast('Excel gagal: '+e.message);return}
 const X=data(),K=RF.kertasKerja(X.B.E.bal,X.L,namaAkun),wb=W.utils.book_new(),add=(n,rows,w)=>{const ws=W.utils.aoa_to_sheet(rows);ws['!cols']=w.map(wch=>({wch}));W.utils.book_append_sheet(wb,ws,n)},s=F()[RF.SAH]||{},nm=SS().setup.nama||'';
 add('Kertas kerja',[['Rekonsiliasi fiskal '+nm],['Tahun '+Y+', sampai '+fd(POS)],[X.kunci?`Disetujui oleh ${s.oleh}, ${s.waktu}${X.beda?' (angka berubah sejak disetujui)':''}`:'Belum disetujui'],[],['Akun','Nama akun','Nilai di buku','Koreksi positif','Koreksi negatif','Nilai fiskal','Kode koreksi'],...K.baris.map(b=>[b.a,b.n,b.buku,b.pos,b.neg,b.fiskal,b.kode]),[],['','Laba',K.laba,K.pos,K.neg,K.fiskal,'']],[12,44,18,18,18,18,20]);
 add('Daftar koreksi',[['Akun','Koreksi','Nilai di buku','Keputusan','Pengaruh ke laba','Kode','Sifat','Alasan','Oleh','Waktu'],...X.L.map(u=>{const p=u.putusan||{};return [u.a,u.n,u.manual?'':R(u.v),u.dobel||LAB(u)[0],u.ikut?R(u.arah*u.nilai):0,u.st==='Ditolak'?'':u.kode,u.st==='Ditolak'?'':u.sifat,p.alasan||(u.otomatis?'Otomatis menurut aturan':''),p.oleh||'',p.waktu||'']})],[12,50,16,22,18,10,14,44,20,20]);
 if(X.sf.rinci.length)add('Penyusutan',[['Aset','Tanggal perolehan','Harga perolehan','Umur di buku','Umur pajak','Metode pajak','Penyusutan buku','Penyusutan pajak','Selisih'],...X.sf.rinci.map(a=>[a.n,a.tgl,a.h,a.umurBuku||'',a.umur||'',a.umur?(a.metode==='SM'?'Saldo menurun':'Garis lurus'):'',a.kom,a.fis,a.kom-a.fis])],[30,18,18,14,12,16,18,18,16]);
 add('Perhitungan',[['Uraian','Nilai'],...hitungan(X,X.B,X.r).map(([t,v])=>[t,R(v)])],[46,20]);
 W.writeFile(wb,'Rekonsiliasi fiskal '+nm.replace(/[^\w.-]+/g,' ').trim()+' '+Y+'.xlsx')}

/* ---------- tindakan ---------- */
const lihat=id=>setTimeout(()=>{const e=document.getElementById(id);if(e)e.scrollIntoView({behavior:'smooth',block:'start'})},60);
function simpan(id,f,pesan,ket){let baru;try{CoreLS.harus('tax:update');if(id===RF.SAH)CoreLS.harus('transaction:approve');baru=f()}catch(e){toast(e.message);return}
 const S=SS();S.fiskal={...F(),[id]:baru};FM='';logAct(pesan+' (rekonsiliasi fiskal)',ket);SIM.commit();rerender();toast(pesan)}
V.addEventListener('click',e=>{const b=e.target.closest('[data-rf]');if(!b)return;const a=b.dataset.rf;
 if(a==='kosongkan'){SEL.clear();segarPilih();return}
 if(a==='tab'){SEL.clear();FL=b.dataset.v;ALL=false;rerender();return}
 if(a==='semua'){ALL=true;rerender();return}
 if(a==='pilih'){BK=BK===b.dataset.id?'':b.dataset.id;FM='';rerender();segar();if(BK)lihat('rfRinci');return}
 if(a==='tambah'){BK='';FM='manual';rerender();segar();lihat('rfForm');return}
 if(a==='ubah-manual'){FM='manual-ubah';rerender();segar();lihat('rfForm');return}
 if(a==='tutup'){FM='';rerender();return}
 if(a.startsWith('f-')){FM=a.slice(2);rerender();lihat('rfForm');return}
 if(a==='excel'){unduh();return}
 if(a==='batal'){const u=data().L.find(z=>z.id===BK);if(u&&window.__dua('Keputusan untuk "'+u.n+'" dibatalkan dan perlu diputuskan lagi. Lanjutkan?'))simpan(u.id,()=>RF.putuskan(F(),u,{st:'Usulan'},o()),'Keputusan dibatalkan',u.n)}});
/* isian yang tidak dipakai keputusan terpilih disembunyikan */
function segar(){document.querySelectorAll('.rfForm').forEach(f=>{const s=f.elements.st;if(s)f.querySelectorAll('[data-buat]').forEach(x=>{x.hidden=!x.dataset.buat.split(' ').includes(s.value)})})}
new MutationObserver(segar).observe(V,{childList:true});
V.addEventListener('change',e=>{const id=e.target.dataset&&e.target.dataset.rfs;if(!id)return;if(id==='*')TAMPIL.filter(bisaPilih).forEach(u=>e.target.checked?SEL.add(u.id):SEL.delete(u.id));else if(e.target.checked)SEL.add(id);else SEL.delete(id);segarPilih()});
V.addEventListener('change',e=>{const f=e.target.closest('.rfForm');if(!f)return;const n=e.target.name;
 if(n==='arah')f.elements.kode.innerHTML=pilKode(+e.target.value,+e.target.value>0?'FPO-12':'FNE-04');
 if(n==='kode'||n==='arah'){const k=RF.kodeDari(f.elements.kode.value);if(k)f.elements.sifat.value=k.sifat}
 segar()});
V.addEventListener('submit',e=>{const f=e.target;if(!f.classList||!(f.classList.contains('rfForm')||f.classList.contains('rfCari')))return;e.preventDefault();e.stopPropagation();
 if(f.classList.contains('rfCari')){SEL.clear();Q=f.elements.q.value;ALL=false;rerender();return}
 const d=Object.fromEntries([...f.elements].filter(x=>x.name).map(x=>[x.name,x.type==='checkbox'?x.checked:x.value])),a=f.dataset.aksi,X=data();
 if(a==='putus'){const u=X.L.find(z=>z.id===f.dataset.id);if(u)simpan(u.id,()=>RF.putuskan(F(),u,d,o()),'Keputusan disimpan',[u.a,u.n,d.st].filter(Boolean).join(' · '));return}
 if(a==='sekaligus'){let N;const P=X.L.filter(u=>SEL.has(u.id));try{CoreLS.harus('tax:update');N=RF.putuskanBanyak(F(),P,d,o())}catch(e){toast(e.message);return}
  const n=Object.keys(N).length,S=SS(),t=({Diterima:'dikoreksi',Ditolak:'tidak dikoreksi',Usulan:'dibatalkan keputusannya'})[d.st];S.fiskal={...F(),...N};SEL.clear();BK='';FM='';logAct('Memutuskan '+n+' usulan sekaligus (rekonsiliasi fiskal)',t+' · Rp'+rp(P.filter(u=>N[u.id]).reduce((s,u)=>s+u.v,0)));SIM.commit();rerender();toast(n+' usulan '+t);return}
 if(a==='manual'){const id=RF.idManual(F());simpan(id,()=>RF.manual(F(),null,d,o()),'Koreksi ditambahkan',d.nama);return}
 if(a==='manual-ubah'){simpan(BK,()=>RF.manual(F(),F()[BK],d,o()),'Koreksi diubah',d.nama);return}
 if(a==='hapus'){simpan(BK,()=>RF.manual(F(),F()[BK],{batal:true,alasan:d.alasan},o()),'Koreksi dibatalkan',(F()[BK]||{}).nama);return}
 if(a==='setuju'){if(!d.ok){toast('Centang dulu bahwa koreksinya sudah diperiksa');return}simpan(RF.SAH,()=>RF.setujui(F(),X.L,X.B.L.laba,{...o(),sampai:POS}),'Rekonsiliasi disetujui','Laba fiskal Rp'+rpS(X.B.fiskal));return}
 if(a==='buka')simpan(RF.SAH,()=>RF.buka(F(),d.alasan,o()),'Rekonsiliasi dibuka kembali',d.alasan)},true);
V.addEventListener('toggle',e=>{if(e.target.id==='rfKata')ST.rfKata=e.target.open},true);
const css=document.createElement('style');css.textContent='.rfPil{display:flex;gap:10px;align-items:flex-start;text-align:left}.rfPil input,.rfBar .rfCek input{width:18px;height:18px;flex:none;margin:2px 0 0}.rfBar{border:1px solid var(--line,#e2e8f0);border-radius:12px;padding:12px 14px;margin-bottom:12px}.rfKpi b{font-size:clamp(16px,1.55vw,22px)!important;overflow-wrap:anywhere}.rfAtas{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}.rfForm [hidden]{display:none!important}.rfCek{display:flex;gap:10px;align-items:center;font-weight:600}.rfCek input{width:20px;height:20px}.rfCari{grid-template-columns:minmax(0,420px)}#rfRinci .rows>div{flex-wrap:wrap}#rfRinci .rows b{overflow-wrap:anywhere;text-align:right}#rfKata>.card{margin-top:10px!important}';document.head.appendChild(css);
})();
