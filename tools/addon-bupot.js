/* ===== Modul pajak: pemotongan & bukti potong =====
   Isinya dari transaksi yang sudah disetujui; aturan dan urutan status di web/bukti-potong.js, izin dijaga core. */
(()=>{
const BP=window.BuktiPotong,PI=window.PajakInti;
const CLS={draft:'p-mute',siap:'p-info',nomor:'p-warn',terbit:'p-ok',batal:'p-bad'};
const catatan=()=>SS().bupot||{};
const bolehUbah=()=>CoreLS.boleh('tax:update');
const persen=v=>(v*100).toLocaleString('id-ID',{maximumFractionDigits:2})+'%';
const kc=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');

/* ---------- data ---------- */
let KOPN=null;
const namaKop=()=>{if(KOPN)return KOPN;KOPN=new Map();(window.__CI||[]).forEach(r=>(String(r[9]||'').match(/\d{2}-\d{3}-\d{2}/g)||[]).forEach(k=>{if(!KOPN.has(k))KOPN.set(k,r[1])}));return KOPN};
const teksKop=a=>{const k=(window.MAPAPP_COA||{})[a]||a,r=(window.__CI||[]).find(z=>z[0]===k);return r?r[9]:''};
/* akun induk yang belum dipetakan: tunjukkan kode milik akun Coretax di bawahnya */
const saranKop=(a,j)=>{const k=(window.MAPAPP_COA||{})[a]||a;return k?[...new Set((window.__CI||[]).filter(r=>r[0].startsWith(k+'-')).flatMap(r=>BP.kopDariTeks(r[9],j).pilihan))]:[]};
function semua(){const G=new Map(),gajiM=m=>{if(!G.has(m))G.set(m,window.__g21?window.__g21(m).filter(r=>r.cara==='buku'):[]);return G.get(m)};
 const ext=(SS().ext&&SS().ext.mitra)||{},contoh=SS().pid==='contoh'?new Map(BUPOT.filter(b=>b.arah==='Dibuat'&&b.docId&&/^\w{6,}$/.test(b.no)).map(b=>[b.docId,b.no])):null;
 return BP.daftar({dokumen:docs.filter(x=>!x.auto),catatan:catatan(),mitra:n=>{const m=MITRA.find(z=>kc(z.n)===kc(n));return m?{...m,...(ext[m.n]||{}),id:m.id}:null},
  pegawai:n=>(SS().pegawai||[]).find(p=>kc(p.n)===kc(n)),gaji:x=>gajiM(mon(x.tgl)).filter(r=>r.id===x.id).flatMap(r=>r.L),teksKop,saranKop,nomorContoh:contoh?x=>contoh.get(x.id)||'':null})}
const aturanCek=()=>({npwp:SS().setup.npwp,hariIni:SIM.HARI});
window.__kopBupot=x=>{const r=catatan()[x.id+'|'+x.pphJ];return r&&r.kop||''};
window.__bupotRows=semua;
let DOC=null;
window.__bupotDoc=(x,j)=>{const k=SIM.TX;if(!DOC||DOC.k!==k||DOC.s!==catatan()||DOC.m!==k.pph23){DOC={k,s:catatan(),m:k.pph23,G:new Map()};semua().forEach(r=>{const q=r.id+'|'+r.jenis,g=DOC.G.get(q)||[0,0];g[1]++;if(r.no)g[0]++;DOC.G.set(q,g)})}return DOC.G.get(x.id+'|'+j)||[0,0]};

/* ---------- layar ---------- */
const T=['Dibuat perusahaan','Diterima dari pihak lain'];
const JNS=['Semua jenis','PPh 21','PPh 22','PPh 23','PPh 4(2)','PPh 26'];
const saring=()=>{const awal=+ST.km>=1&&+ST.km<=ST.per?+ST.km:window.__masaAwal(),f=ST.bpF=ST.bpF||{m:awal,j:JNS[0],s:'',q:''};if(f.m>ST.per)f.m=ST.per;return f};
let R0=[],ROWS=[],BUKA=null,FORM='';
const diMasa=(m,f)=>f.m?m===f.m:m<=ST.per;
const pilih=(id,L,v)=>`<select data-bpf="${id}">${L.map(([k,l])=>`<option value="${esc(k)}"${String(k)===String(v)?' selected':''}>${esc(l)}</option>`).join('')}</select>`;
const labelStatus=r=>pill(BP.STATUS[r.status],CLS[r.status])+(r.berubah.length?' '+pill('Transaksi berubah','p-bad'):'');

function baris(r,i){const P=r.status==='terbit'||r.status==='nomor'?[]:r.cek,w=P.filter(p=>p.berat==='wajib').length,c=P.length-w;
 return `<tr><td>${fds(r.tgl)}</td><td><b>${esc(r.nama||'Belum ada nama')}</b><br><small class="hint">${esc(r.dasarNo)}</small></td><td>${esc(r.jenis)}<br><small class="hint">${esc(r.bukti)}${r.kop?' · '+esc(r.kop):''}</small></td><td class="r">${rp(r.dpp)}</td><td class="r">${persen(r.tarif)}</td><td class="r"><b>${rp(r.pph)}</b></td><td>${r.no?esc(r.no)+(r.rec.tgl&&r.status==='terbit'?`<br><small class="hint">${fds(r.rec.tgl)}</small>`:''):'–'}</td><td>${labelStatus(r)}${w?`<br><small class="hint">${w} harus dilengkapi</small>`:c&&r.status==='draft'?`<br><small class="hint">${c} perlu dilihat</small>`:''}</td><td><button type="button" class="btn s o" data-bp="buka" data-i="${i}">Rincian</button></td></tr>`}
function tabel(){const f=saring(),q=f.q.trim().toLowerCase();R0=semua();const c=aturanCek();R0.forEach(r=>{r.cek=BP.periksa(r,c)});
 ROWS=R0.filter(r=>diMasa(r.masa,f)&&(f.j===JNS[0]||r.jenis===f.j)&&(!f.s||(f.s==='berubah'?r.berubah.length:r.status===f.s))&&(!q||[r.nama,r.dasarNo,r.no,r.kop,r.x.vch,r.x.ket].some(v=>String(v||'').toLowerCase().includes(q)))).sort((a,b)=>b.tgl.localeCompare(a.tgl)||a.id-b.id);
 if(!R0.length)return `<p class="note" style="margin:0">Belum ada PPh yang dipotong di transaksi yang disetujui.${SS().drafts.length?` ${SS().drafts.length} transaksi masih menunggu di <a href="#verifikasi">Kotak verifikasi</a>.`:''}</p>`;
 if(!ROWS.length)return '<p class="note" style="margin:0">Tidak ada bukti potong yang cocok dengan pilihan ini.</p>';
 const s=k=>ROWS.reduce((a,r)=>a+r[k],0),batas=200;
 return tbl(['Tanggal','Dipotong dari','Jenis','>Dasar pajak','>Tarif','>PPh','Nomor Coretax','Status',''],ROWS.slice(0,batas).map(baris).concat(`<tr class="tot"><td colspan="3">Jumlah ${ROWS.length} bukti potong</td><td class="r">${rp(s('dpp'))}</td><td></td><td class="r">${rp(s('pph'))}</td><td colspan="3"></td></tr>`),'stack')+(ROWS.length>batas?`<p class="hint">Menampilkan ${batas} dari ${ROWS.length} baris. Persempit dengan masa atau pencarian.</p>`:'')}

function tindakan(r){if(r.contoh)return '<p class="hint">Nomor ini bagian dari data contoh, bukan nomor dari Coretax.</p>';
 if(!bolehUbah())return '<p class="hint">Statusnya diubah oleh konsultan atau bagian keuangan.</p>';
 const b=(a,t,o)=>`<button type="button" class="btn s${o?' o':''}" data-bp="${a}">${t}</button>`,w=r.cek.some(p=>p.berat==='wajib');
 if(FORM==='terbit')return `<form id="bpForm" class="note i" data-aksi="terbit" novalidate><b>Catat nomor dari Coretax</b><div class="form" style="margin-top:8px"><label>Nomor bukti potong<input name="no" autocomplete="off" value="${esc(r.no)}"></label><label>Tanggal bukti potong<input type="date" name="tgl" min="${r.tgl}" max="${SIM.HARI}" value="${esc(r.rec.tgl||r.tgl)}"></label></div><label class="bpCk"><input type="checkbox" name="ok"> Nomor ini sudah saya lihat di Coretax dengan status terbit</label><div class="acts" style="justify-content:flex-start;margin-top:8px"><button class="btn s">Simpan nomor</button>${b('tutup-form','Batal',1)}</div></form>`;
 if(FORM==='batal')return `<form id="bpForm" class="note w" data-aksi="batal" novalidate><b>Batalkan bukti potong ${esc(r.no)}</b><p style="margin:6px 0">PPh-nya tetap tercatat di buku. Bila pemotongannya memang salah, betulkan juga transaksinya.</p><div class="form"><label>Alasan pembatalan<input name="alasan" autocomplete="off" placeholder="mis. salah NPWP penerima"></label></div><label class="bpCk"><input type="checkbox" name="ok"> Pembatalannya sudah saya lakukan di Coretax</label><div class="acts" style="justify-content:flex-start;margin-top:8px"><button class="btn s">Batalkan bukti potong</button>${b('tutup-form','Kembali',1)}</div></form>`;
 const L={draft:w?'':b('siap','Tandai siap'),siap:b('f-terbit','Catat nomor dari Coretax')+b('draft','Kembalikan ke draft',1),nomor:b('f-terbit','Konfirmasi nomornya')+b('f-batal','Batalkan',1),terbit:b('f-batal','Batalkan',1),batal:b('draft','Buat penggantinya')}[r.status];
 return L?`<div class="acts" style="justify-content:flex-start;margin-top:12px">${L}</div>`:'<p class="hint">Lengkapi yang wajib di atas, lalu bukti potong ini bisa ditandai siap.</p>'}
function rincian(r){const br=(a,v)=>`<div><span>${a}</span><b style="text-align:right">${v}</b></div>`,al=r.jenis==='PPh 21'?PI.aturan('PPh 21',r.tgl,r.bukti==='BPMP'?'21-100-01':'21-100-07'):PI.cocokkanTarif(r.jenis,r.tgl,Math.round(r.tarif*1e4)/1e4).aturan;
 const editKop=bolehUbah()&&!r.contoh&&(r.status==='draft'||r.status==='batal'),N=namaKop(),selesai=r.status==='terbit'||r.status==='nomor';
 const P=selesai?[]:r.cek,H=(r.rec.riwayat||[]).slice().reverse();
 return `<div class="card" id="bpDetail" style="margin-bottom:16px"><h3>${esc(r.bukti)} · ${esc(r.nama||'Belum ada nama')} ${labelStatus(r)} <button type="button" class="btn s o" data-bp="tutup" style="margin-left:auto">Tutup rincian</button></h3>
 <div class="grid g2"><div class="rows">${br('Penerima penghasilan',esc(r.nama||'Belum diisi'))}${br(r.jenis==='PPh 26'?'Nomor pajak luar negeri':'NPWP/NIK',esc(PI.samarkan(r.identitas)||'Belum diisi'))}${r.jenis==='PPh 21'&&r.ptkp?br('PTKP',esc(r.ptkp)):''}${r.jenis==='PPh 26'?br('Negara',esc(r.negara||'Belum diisi')):''}
 ${br('Kode objek pajak',editKop?`<input id="bpKop" list="bpKopL" value="${esc(r.kop)}" placeholder="${BP.AWALAN[r.jenis]||''}xxx-xx" aria-label="Kode objek pajak" autocomplete="off"><datalist id="bpKopL">${[...N].filter(([k])=>k.startsWith(BP.AWALAN[r.jenis]||'?')).sort().map(([k,n])=>`<option value="${esc(k)}">${esc(n)}</option>`).join('')}</datalist>`:esc(r.kop||'Belum dipilih'))}${r.kop&&N.get(r.kop)?br('Nama objek',esc(N.get(r.kop))):''}${!r.kop&&r.kopPilihan.length?br('Kemungkinan kode',r.kopPilihan.map(k=>editKop?`<button type="button" class="btn s o" data-bp="kop" data-k="${esc(k)}">${esc(k)} ${esc(N.get(k)||'')}</button>`:esc(k)+' '+esc(N.get(k)||'')).join(' ')):''}</div>
 <div class="rows">${br('Masa pajak',BLNL[r.masa-1]+' '+Y)}${br('Tanggal pemotongan',fd(r.tgl))}${br('Dokumen dasar',esc(r.dasarNo))}${br(r.jenis==='PPh 21'?'Penghasilan bruto':'Dasar pajak','Rp'+rp(r.dpp))}${br(r.jenis==='PPh 21'?'Tarif efektif':'Tarif',persen(r.tarif))}${br('PPh dipotong','Rp'+rp(r.pph))}${br('Dasar hukum',al?esc(al.legalRef+', '+al.article):'Belum ada aturan yang cocok')}${br('Nomor Coretax',r.no?esc(r.no)+(r.contoh?' (contoh)':''):'Belum ada')}${r.rec.tgl&&r.status==='terbit'?br('Tanggal bukti potong',fd(r.rec.tgl)):''}</div></div>
 ${r.berubah.length?`<p class="note w">Sejak bukti potong ini ${r.status==='siap'?'ditandai siap':'dicatat'}, transaksinya berubah: ${r.berubah.map(esc).join(', ')}. ${r.status==='siap'?'Kembalikan ke draft lalu periksa lagi.':'Cocokkan dengan Coretax. Bila berbeda, batalkan lalu buat penggantinya.'}</p>`:''}
 ${P.length?tbl(['Yang perlu dilihat','Sifat',''],P.map(p=>`<tr><td>${esc(p.teks)}</td><td>${pill(p.berat==='wajib'?'Wajib dilengkapi':'Perlu dilihat',p.berat==='wajib'?'p-bad':'p-warn')}</td><td>${p.ke?`<a class="btn s o" href="#${p.ke}">Buka</a>`:''}</td></tr>`),'stack'):selesai?'':'<p class="note g">Datanya sudah lengkap.</p>'}
 ${tindakan(r)}
 <details${H.length?' open':''} style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Riwayat (${H.length})</summary>${H.length?tbl(['Waktu','Oleh','Perubahan'],H.map(h=>`<tr><td>${esc(h.t)}</td><td>${esc(h.oleh)}</td><td>${h.kop!==undefined?'Kode objek '+(h.kop?'dipilih: '+esc(h.kop):'dikosongkan'):esc(BP.STATUS[h.ke]||h.ke)}${h.no?' · '+esc(h.no):''}${h.alasan?'<br><small class="hint">'+esc(h.alasan)+'</small>':''}</td></tr>`),'stack'):'<p class="hint">Belum ada perubahan.</p>'}</details>
 <div class="acts" style="margin-top:12px;justify-content:flex-start"><button type="button" class="btn s o" data-bp="jurnal">Buka jurnalnya</button></div></div>`}

function belumDipotong(f){const id=new Set();for(let m=f.m||1;m<=(f.m||ST.per);m++)window.__rinciPajak(m).forEach(r=>{if(/^PPh (21|22|23|4\(2\)|26)$/.test(r.pj))r.D.forEach(d=>{const x=docs.find(z=>z.id===d.id);if(x&&x.jenis==='Biaya'&&!(+x.pph)&&(+d.p||0)>0)id.add(d.id)})});return id.size}
function dibuat(){const f=saring(),isi=tabel(),A=R0.filter(r=>diMasa(r.masa,f)),n=s=>A.filter(r=>r.status===s).length,siap=A.filter(r=>r.status==='draft'&&!r.cek.some(p=>p.berat==='wajib')),kur=A.filter(r=>r.status==='draft').length-siap.length,bd=belumDipotong(f),Yt=BP.yatim(R0,catatan()).filter(z=>!SS().docs.some(x=>String(x.id)===z.kunci.split('|')[0]&&x.tgl.slice(0,4)!==String(Y)));
 const r=BUKA&&R0.find(z=>z.kunci===BUKA);
 return `<div class="grid g4">${kpi('coin','c2','PPh dipotong',rp(A.reduce((s,q)=>s+q.pph,0)),A.length+' bukti potong')}${kpi('dok','c3','Belum siap',kur+siap.length,kur?kur+' datanya belum lengkap':siap.length?'datanya sudah lengkap':'tidak ada')}${kpi('send','c1','Siap diterbitkan',n('siap'),'menunggu nomor dari Coretax')}${kpi('check','c2','Diterbitkan',n('terbit'),n('nomor')?n('nomor')+' nomor belum dikonfirmasi':'sudah dikonfirmasi')}</div>
 ${bd?`<p class="note w" style="margin-top:16px">${bd} biaya kena PPh tetapi belum dipotong, jadi belum ada bukti potongnya. <a href="#rincian-pajak">Lihat transaksinya</a></p>`:''}
 ${Yt.length?`<p class="note w" style="margin-top:16px">Bukti potong ${Yt.map(z=>esc(z.no)).join(', ')} sudah terbit, tetapi transaksinya sudah berubah atau tidak ada lagi. Cocokkan dengan Coretax.</p>`:''}
 <div class="card" style="margin:16px 0"><div class="form"><label>Masa pajak${pilih('m',[[0,'Januari sampai '+BLNL[ST.per-1]],...BLNL.slice(0,ST.per).map((b,i)=>[i+1,b+' '+Y])],f.m)}</label><label>Jenis PPh${pilih('j',JNS.map(j=>[j,j]),f.j)}</label><label>Status${pilih('s',[['','Semua status'],...Object.entries(BP.STATUS),['berubah','Transaksi berubah']],f.s)}</label><label>Cari<input type="search" data-bpf="q" value="${esc(f.q)}" placeholder="Nama, nomor, kode objek" autocomplete="off"></label></div>${bolehUbah()&&siap.length>1?`<div class="acts" style="justify-content:flex-start;margin-top:12px"><button type="button" class="btn s" data-bp="siap-semua">Tandai siap ${siap.length} yang sudah lengkap</button></div>`:''}</div>
 <div id="bpSatu">${r?rincian(r):''}</div><div class="card" id="bpTabel">${isi}</div>
 <p class="hint" style="margin-top:12px">Nomor resmi terbit di Coretax. Aplikasi ini tidak mengirim apa pun ke Coretax dan tidak membuat nomor sendiri.</p>`}
function diterima(){const L=BUPOT.filter(b=>b.arah==='Diterima'&&b.masa<=ST.per).sort((a,b)=>b.tgl.localeCompare(a.tgl)),ada=b=>/^\w{6,}$/.test(b.no);
 return `<div class="card" style="margin-top:16px"><h3>PPh yang dipotong pihak lain <span class="m">${L.length} catatan</span></h3><p class="hint" style="margin-top:0">Pajak penghasilan perusahaan yang dipotong pelanggan atau bank. Yang tidak final mengurangi PPh Badan, asalkan bukti potongnya ada.</p>${L.length?tbl(['Tanggal','Pemotong','Jenis','>Dasar pajak','>PPh','Bukti potong'],L.slice(0,200).map(b=>`<tr><td>${fds(b.tgl)}</td><td><b>${esc(b.mitra)}</b></td><td>${esc(b.jenis)}</td><td class="r">${b.dpp?rp(b.dpp):'–'}</td><td class="r">${rp(b.pph)}</td><td>${ada(b)?esc(b.no):pill('Menunggu','p-warn')}</td></tr>`).concat(`<tr class="tot"><td colspan="4">Jumlah</td><td class="r">${rp(L.reduce((s,b)=>s+b.pph,0))}</td><td></td></tr>`),'stack'):'<p class="hint">Belum ada PPh yang dipotong pihak lain.</p>'}<div class="acts" style="margin-top:12px;justify-content:flex-start"><a class="btn s o" href="#bupot-pelanggan">Cocokkan dengan daftar Coretax</a></div></div>`}
PG['bukti-potong']=()=>{const t=tabv('bpt',T);return ph('Pajak','Pemotongan & bukti potong','PPh yang dipotong perusahaan dari pembayaran ke pihak lain, dan bukti potong yang harus diberikan kepada mereka.')+tabs('bpt',T)+(t===T[1]?diterima():dibuat())};

/* ---------- tindakan ---------- */
const waktu=()=>new Date().toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
function jalankan(r,aksi,d){const c=catatan(),h=BP.ubah(r,aksi,d||{},{...aturanCek(),oleh:(CoreLS.akun&&CoreLS.akun.nama)||'',waktu:waktu(),pemakai:(no,q)=>BP.pemakai(R0,c,no,q)});
 const S=SS(),x=S.docs.find(z=>z.id===r.id);if(!x)throw new TypeError('Transaksinya sudah tidak ada.');
 S.bupot={...c,[r.kunci]:h.rec};if(h.nbp!==undefined){if(h.nbp)x.nbp=h.nbp;else delete x.nbp}
 const no=h.rec.no||((h.rec.riwayat[h.rec.riwayat.length-1]||{}).no)||'';
 logAct(aksi==='kop'?'Memilih kode objek bukti potong':'Bukti potong: '+BP.STATUS[h.rec.st],[r.x.no||r.x.vch,r.nama,aksi==='kop'?h.rec.kop:no].filter(Boolean).join(' · '))}
const coba=(f,pesan)=>{try{CoreLS.harus('tax:update');f()}catch(e){toast(e.message);return false}FORM='';SIM.commit();rerender();toast(pesan);return true};
const terpilih=()=>R0.find(r=>r.kunci===BUKA);
const segarkan=()=>{const d=document.getElementById('bpSatu'),r=terpilih();if(d)d.innerHTML=r?rincian(r):''};
V.addEventListener('click',e=>{const b=e.target.closest('[data-bp]');if(!b)return;const a=b.dataset.bp;
 if(a==='buka'){const r=ROWS[+b.dataset.i];if(!r)return;BUKA=r.kunci;FORM='';segarkan();document.getElementById('bpSatu').scrollIntoView({block:'start',behavior:'smooth'});return}
 if(a==='tutup'){BUKA=null;segarkan();return}
 if(a==='siap-semua'){const f=saring(),L=R0.filter(r=>diMasa(r.masa,f)&&r.status==='draft'&&!r.cek.some(p=>p.berat==='wajib'));coba(()=>L.forEach(r=>jalankan(r,'siap')),L.length+' bukti potong ditandai siap');return}
 const r=terpilih();if(!r)return;
 if(a==='f-terbit'||a==='f-batal'||a==='tutup-form'){FORM=a==='tutup-form'?'':a.slice(2);segarkan();const i=document.querySelector('#bpForm input');if(i)i.focus();return}
 if(a==='kop')coba(()=>jalankan(r,'kop',{kop:b.dataset.k}),'Kode objek disimpan');
 if(a==='siap')coba(()=>jalankan(r,'siap'),'Ditandai siap. Terbitkan di Coretax, lalu catat nomornya di sini');
 if(a==='draft')coba(()=>jalankan(r,'draft'),'Kembali ke draft');
 if(a==='jurnal')window.__tlOpen({k:'vchs',t:'Jurnal transaksi',rows:[{id:r.id,t:r.tgl,v:r.x.vch||r.x.no||'',ket:[r.nama,r.x.ket].filter(Boolean).join(' · '),n:r.x.total||0}],kol:'>Nilai'})});
V.addEventListener('submit',e=>{if(e.target.id!=='bpForm')return;e.preventDefault();e.stopPropagation();const r=terpilih(),f=e.target,g=n=>f.elements[n];if(!r)return;
 if(f.dataset.aksi==='terbit')coba(()=>jalankan(r,'terbit',{no:g('no').value,tgl:g('tgl').value,konfirmasi:g('ok').checked}),'Nomor bukti potong tersimpan');
 else coba(()=>jalankan(r,'batal',{alasan:g('alasan').value,konfirmasi:g('ok').checked}),'Bukti potong dibatalkan')},true);
const ubahF=t=>{const f=saring(),k=t.dataset.bpf;f[k]=k==='m'?+t.value:t.value;if(k==='q'){document.getElementById('bpTabel').innerHTML=tabel();return}BUKA=null;rerender()};
V.addEventListener('change',e=>{const t=e.target;if(t.id==='bpKop'){const r=terpilih();if(r&&!coba(()=>jalankan(r,'kop',{kop:t.value}),t.value.trim()?'Kode objek disimpan':'Kode objek dikosongkan'))t.value=r.kop;return}if(t.dataset&&t.dataset.bpf&&t.dataset.bpf!=='q')ubahF(t)});
V.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.bpf==='q')ubahF(e.target)});
const css=document.createElement('style');css.textContent='#bpSatu{scroll-margin-top:90px}#bpDetail h3{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#bpDetail .rows>div{align-items:center;gap:16px}#bpDetail .rows b{max-width:65%;overflow-wrap:anywhere}#bpDetail .grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))}#bpDetail .grid>*{min-width:0}#bpDetail .rows b .btn{margin:2px 0;white-space:normal}#bpKop{min-height:38px;width:150px;max-width:100%;text-align:right;border:1px solid var(--line);border-radius:10px;padding:0 10px;background:var(--card);color:var(--ink);font:inherit}.bpCk{display:flex;gap:8px;align-items:center;margin-top:10px}.bpCk input{width:18px;height:18px;flex:none}@media(min-width:601px){#bpTabel th,#bpTabel td{padding-inline:6px}#bpTabel td:first-child{white-space:nowrap}}';document.head.appendChild(css);
})();
