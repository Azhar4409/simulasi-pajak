/* ===== Modul pajak: SPT Masa (tahap, pembayaran, pelaporan, nomor resmi) =====
   Aturan tahap di web/spt-masa.js, izin dan urutan data dijaga core. Tidak ada hubungan langsung ke Coretax. */
(()=>{
const SM=window.SptMasa,PI=window.PajakInti;
const CLS={draft:'p-mute',siap:'p-info',unggah:'p-warn',bayar:'p-warn',lapor:'p-ok',nobpe:'p-bad',tolak:'p-bad'};
const BYR={nihil:['Tidak ada setoran','p-mute'],lunas:['Sudah dibayar','p-ok'],sebagian:['Dibayar sebagian','p-warn'],belum:['Belum dibayar','p-bad']};
const PJ={'SPT Masa PPN':['PPN'],'SPT Masa PPh Unifikasi':['PPh 23','PPh 4(2)','PPh 22','PPh 26'],'SPT Masa PPh 21/26':['PPh 21']};
const bolehUbah=()=>CoreLS.boleh('tax:update');
const contoh=()=>SS().pid==='contoh';
const NIL=j=>SPTJ[j];
const jml=(L,f)=>L.reduce((s,x)=>s+(+f(x)||0),0);
const akhir=m=>D(m,lastDay(m));

/* ---------- data ---------- */
/* transaksi setoran untuk satu masa: form Bayar pajak dan jurnal bebas yang menyebut masanya */
function setoran(m,j){const P=PJ[j],ini=x=>x.tgl&&+x.tgl.slice(0,4)===Y,dep=x=>m===12&&x.tgl&&+x.tgl.slice(0,4)===Y+1;
 return SS().docs.flatMap(x=>{const q=ini(x)?m:dep(x)?0:null;if(q==null||x.tgl>SIM.HARI)return [];
  if(x.sub==='Bayar pajak')return +x.masa===q&&P.includes(x.pajak)?[{id:x.id,pajak:x.pajak,tgl:x.tgl,nilai:jml(x.jl||[],l=>/^1101/.test(l[0])?0:l[1]),ntpn:x.ntpn||''}]:[];
  return PI.bebas(x)?PI.bacaDokumen(x).setor.filter(s=>s.masa===q&&P.includes(s.pajak)).map(s=>({id:x.id,pajak:s.pajak,tgl:x.tgl,nilai:s.nilai,ntpn:x.ntpn||''})):[]})}
const nilaiBuku=(j,m)=>{const v=fromBuku(j,m),o={};Object.entries(v).forEach(([k,x])=>o[k]=R(+x||0));if(j==='SPT Masa PPh Unifikasi')window.__uniTot(o);return o};
function satu(j,m){const nilai=nilaiBuku(j,m),bersih=nilai.ppnK-nilai.ppnM,kb=j==='SPT Masa PPN'?Math.max(0,PPNKB[m]||0):/21/.test(j)?PajakInti.kompensasi21(TX.pph21).bayar[m]:nilai.pph||0,set=setoran(m,j);
 return SM.baca({jenis:j,masa:m,alur:SS().sptAlur,spt:SS().spt.find(s=>s.jenis===j&&s.masa===m)||null,nilai,kb,kompensasi:j==='SPT Masa PPN'?Math.max(0,bersih-Math.max(0,PPNKB[m]||0)):0,lebih:j==='SPT Masa PPN'?Math.max(0,-bersih):0,disetor:jml(set,s=>s.nilai),set,contoh:contoh(),ambang:window.__ambang(),due:j==='SPT Masa PPN'?dueEnd(m):due20(m),ada:window.__adaObjek(j,m)})}
const tanpaDraf=m=>SS().drafts.filter(x=>x.tgl&&x.tgl.slice(0,7)===akhir(m).slice(0,7)).length;
function syarat(r){const m=r.masa,o={npwp:SS().setup.npwp,akhirMasa:akhir(m),hariIni:SIM.HARI,draf:tanpaDraf(m),dikunci:!!SS().setup.kunci&&SS().setup.kunci>=akhir(m)};
 if(r.jenis==='SPT Masa PPN'){const L=docs.filter(x=>!x.auto&&mon(x.tgl)===m);const T=x=>taxOf([x]);
  o.fakturKeluar=L.filter(x=>!x.nfp&&x.jenis!=='Bayar'&&T(x).ppnK[m]>0&&/^\d{16}$/.test(((MITRA.find(z=>z.n===x.mitra)||{}).id||'').replace(/\D/g,''))).length;o.fakturMasuk=L.filter(x=>!x.nfp&&T(x).ppnM[m]>0).length}
 else{const u21=r.jenis==='SPT Masa PPh 21/26';if(!contoh())o.bupotDraft=window.__bupotRows().filter(b=>b.masa===m&&(b.jenis==='PPh 21')===u21&&b.status==='draft').length;
  const id=new Set();window.__rinciPajak(m).forEach(q=>{if(u21?q.pj==='PPh 21':/^PPh (22|23|4\(2\)|26)$/.test(q.pj))q.D.forEach(d=>{const x=docs.find(z=>z.id===d.id);if(x&&x.jenis==='Biaya'&&!(+x.pph)&&(+d.p||0)>0)id.add(d.id)})});o.belumDipotong=id.size}
 return o}
const daftarMasa=()=>{const awal=SIM.masaPertama(),L=[];for(let m=1;m<=ST.per;m++)SM.JENIS.forEach(j=>{if(j==='SPT Masa PPN'&&SS().setup.pkp===false)return;const r=satu(j,m);if(m>=awal||r.spt||r.rec.st)L.push(r)});return L};

/* ---------- layar ---------- */
let ROWS=[],BUKA=null,FORM='';
const F=()=>{const v=+ST.km>=1&&+ST.km<=ST.per?+ST.km:window.__masaAwal();const f=ST.spF=ST.spF||{m:v,s:''};if(f.m>ST.per)f.m=ST.per;return f};
const nm=r=>r.jenis+(r.pb?' pembetulan '+r.pb:'');
const labelS=r=>!r.ada&&r.status==='draft'?pill('Tidak ada objek','p-mute'):pill(SM.STATUS[r.status],CLS[r.status])+(r.pb?' '+pill('Pembetulan '+r.pb,'p-info'):'');
const telat=r=>(r.ada||r.rec.st)&&!['lapor'].includes(r.status)&&!(r.pb&&r.spt)&&r.due<SIM.HARI;
const bukaKunci=r=>r.jenis+'|'+r.masa;
function tabel(){const f=F();ROWS=daftarMasa().filter(r=>(!f.m||r.masa===f.m)&&(!f.s||(f.s==='tindak'?(r.ada||r.rec.st)&&r.status!=='lapor':r.status===f.s))).sort((a,b)=>b.masa-a.masa||SM.JENIS.indexOf(a.jenis)-SM.JENIS.indexOf(b.jenis));
 if(!ROWS.length)return '<p class="note" style="margin:0">Tidak ada SPT yang cocok dengan pilihan ini.</p>';
 return tbl(['Masa','SPT','>Kurang (lebih) bayar','Batas lapor','Tahap','Pembayaran','Nomor BPE',''],ROWS.map((r,i)=>`<tr><td>${BLNL[r.masa-1]}</td><td><b>${esc(r.jenis)}</b></td><td class="r">${r.lebih&&!r.kb?'('+rp(r.lebih)+')':rp(r.kb)}</td><td>${fds(r.due)}${telat(r)?'<br>'+pill('Lewat batas','p-bad'):''}</td><td>${labelS(r)}${r.beda.length?'<br><small class="hint">Berbeda dengan buku</small>':''}</td><td>${r.ada||r.kb?pill(...BYR[r.lunas]):'–'}</td><td>${r.spt&&r.spt.bpe&&!r.palsu?esc(r.spt.bpe):'–'}</td><td><button type="button" class="btn s o" data-spm="buka" data-i="${i}">Rincian</button></td></tr>`),'stack')}
function tahap(r){const u=['draft','siap','unggah','bayar','lapor'],T={draft:'Draft',siap:'Siap ekspor',unggah:'Diunggah',bayar:'Dibayar',lapor:'Dilaporkan'},p=r.status==='tolak'?2:r.status==='nobpe'?3:u.indexOf(r.status);
 const sudah=k=>k==='bayar'?r.lunas==='lunas'||(r.lunas==='nihil'&&p>=3):u.indexOf(k)<=p&&!(k==='lapor'&&r.status!=='lapor');
 return `<ol class="spTahap">${u.map(k=>`<li class="${sudah(k)?'ok':''}${r.status===k?' kini':''}">${sudah(k)?I('check',14):''}<span>${k==='bayar'&&r.lunas==='nihil'?'Tidak ada setoran':T[k]}</span></li>`).join('')}</ol>`}
const inp=(l,n,a)=>`<label>${l}<input name="${n}" autocomplete="off" ${a||''}></label>`;
const btnS=(a,t,o)=>`<button type="button" class="btn s${o?' o':''}" data-spm="${a}">${t}</button>`;
const kotak=(aksi,judul,isi,tombol,cls='i')=>`<form id="spForm" class="note ${cls}" data-aksi="${aksi}" novalidate><b>${judul}</b>${isi}<div class="acts" style="justify-content:flex-start;margin-top:10px"><button class="btn s">${tombol}</button>${btnS('tutup-form','Batal',1)}</div></form>`;
const ck=t=>`<label class="spCk"><input type="checkbox" name="ok"> ${t}</label>`;
const tglI=(n,l,v)=>inp(l,n,`type="date" max="${SIM.HARI}" value="${v||SIM.HARI}"`);
function formulir(r){const al=(l,p)=>`<div class="form" style="margin-top:8px">${inp(l,'alasan',`placeholder="${p}"`)}</div>`;
 if(FORM==='unggah')return kotak('unggah','Catat unggahan ke Coretax',`<div class="form" style="margin-top:8px">${tglI('tgl','Tanggal unggah')}</div>${ck('Faktur dan bukti potong masa ini sudah saya unggah dan diterima Coretax')}`,'Simpan');
 if(FORM==='lapor')return kotak('lapor','Catat pelaporan dari Coretax',`<p style="margin:6px 0">Isi sesuai SPT dan bukti penerimaan elektronik. Angka awalnya dari buku; ubah bila di Coretax berbeda.</p><div class="form">${tglI('tgl','Tanggal lapor',r.spt&&(r.spt.tglPb||r.spt.lapor))}${inp('Nomor BPE','bpe',`value="${esc(r.spt&&!r.palsu&&!r.pb?r.spt.bpe||'':'')}"`)}${NIL(r.jenis).map(([k,l])=>inp(l+' (Rp)','v_'+k,`type="number" step="any" value="${R((r.rec.nilai||r.nilai)[k]||0)}"`)).join('')}</div>${ck('Status SPT ini di Coretax sudah dilaporkan')}`,'Simpan pelaporan');
 if(FORM==='tolak')return kotak('tolak','Catat penolakan Coretax',al('Alasan penolakan','mis. NPWP pembeli tidak valid'),'Simpan','w');
 if(FORM==='betul')return kotak('betul','Buat pembetulan',`<p style="margin:6px 0">SPT yang sudah dilaporkan tetap tersimpan. Pembetulan mulai lagi dari draft dengan angka buku terbaru.</p>`+al('Alasan pembetulan','mis. faktur masukan tertinggal'),'Buat pembetulan');
 if(FORM==='hapus-lapor')return kotak('hapus-lapor','Hapus catatan lapor',`<p style="margin:6px 0">Hanya untuk catatan yang salah ketik. SPT di Coretax tidak ikut berubah.</p>`+al('Alasan','mis. salah masa'),'Hapus catatan','w');
 if(FORM==='billing')return kotak('billing','Catat kode billing dari Coretax',`<div class="form" style="margin-top:8px">${inp('Kode billing','kode','inputmode="numeric" placeholder="15 angka"')}<label>Pajak<select name="pajak">${PJ[r.jenis].filter(p=>p==='PPN'||p==='PPh 21'||perPajak(r,p)>0).map(p=>`<option>${p}</option>`).join('')||PJ[r.jenis].map(p=>`<option>${p}</option>`).join('')}</select></label>${inp('Nilai (Rp)','nilai',`type="number" step="any" value="${R(r.kurang)||''}"`)}${inp('Berlaku sampai (opsional)','aktif','type="date"')}</div>`,'Simpan kode billing');
 return ''}
const perPajak=(r,p)=>({'PPh 23':r.nilai.pph23,'PPh 4(2)':r.nilai.pph42,'PPh 22':r.nilai.pph22,'PPh 26':r.nilai.pph26})[p]||0;
function nomorResmi(r){const B=window.__bvc,m=r.masa,J=r.jenis;if(J==='SPT Masa PPh 21/26')return null;
 if(J==='SPT Masa PPN'){const d=docs.filter(x=>!x.auto&&mon(x.tgl)===m&&/^\d{16}$/.test(((MITRA.find(z=>z.n===x.mitra)||{}).id||'').replace(/\D/g,''))).map(x=>({id:x.id,mitra:x.mitra,tgl:x.tgl,nfp:x.nfp,ppn:taxOf([x]).ppnK[m]})).filter(x=>x.ppn>0),w=B.rowsM('fk',m),o={no:x=>x.nfp,rno:x=>x.nfp,v:x=>x.ppn,rv:x=>x.ppn,pola:/^\d{17}$/};return {k:'fk',f:'nfp',nama:'faktur keluaran',d,w,...SM.nomorPasti(B.cocokRows(d,w,o).pairs,d,w,o)}}
 const d=window.__bupotRows().filter(b=>b.masa===m&&b.jenis!=='PPh 21'&&b.satu).map(b=>({id:b.id,mitra:b.nama,tgl:b.tgl,nbp:b.contoh?'':b.no,pph:b.pph})),w=B.rowsM('bpd',m),o={no:x=>x.nbp,rno:x=>x.no,v:x=>x.pph,rv:x=>x.pph,pola:/^[0-9A-Z]{6,}$/};
 return {k:'bpd',f:'nbp',nama:'bukti potong',d,w,...SM.nomorPasti(B.cocokRows(d,w,o).pairs,d,w,o)}}
function lampiran(r){const N=nomorResmi(r);if(!N)return '';const f=x=>x[N.f],ada=N.d.filter(f).length;if(!N.d.length&&!N.w.length)return '';
 return `<div class="card" style="margin-top:16px"><h3>Nomor ${N.nama} dari Coretax <span class="m">${ada} dari ${N.d.length} sudah terisi</span></h3><p class="hint" style="margin-top:0">Unggah daftar ${N.nama} yang diunduh dari Coretax (Excel atau CSV). Nomornya diisi ke transaksi bila nama dan nilainya cocok dan tidak ada yang mirip.${N.k==='bpd'?' Bukti potongnya tetap perlu dikonfirmasi di layar Pemotongan & bukti potong.':''}</p>
 ${N.w.length?`<p class="note ${N.isi.length?'i':''}">${N.w.length} baris terbaca. ${N.isi.length?N.isi.length+' nomor siap diisi.':'Tidak ada nomor baru yang bisa diisi otomatis.'}${N.ragu.length?` ${N.ragu.length} transaksi meragukan, isi sendiri di <a href="#simpan-balik">Simpan balik nomor</a>.`:''}</p>`:''}
 ${bolehUbah()?`<div class="acts" style="justify-content:flex-start"><label class="btn s o" style="cursor:pointer">Unggah daftar<input type="file" data-ck-up="${N.k}" accept=".xlsx,.xls,.csv" style="display:none"></label><button class="btn s o" type="button" data-sim="ck-tpl" data-k="${N.k==='fk'?'fm':'bp'}">Unduh format</button>${N.isi.length?btnS('isi-nomor','Isi '+N.isi.length+' nomor ke transaksi'):''}</div>`:''}</div>`}
function rincian(r){const P=['lapor','nobpe'].includes(r.status)?[]:SM.periksa(r,syarat(r)),w=P.some(p=>p.berat==='wajib'),lap=r.spt&&!r.palsu?r.spt.nilai:null,nl=NIL(r.jenis).filter(([k])=>Math.abs(r.nilai[k]||0)>=1||(lap&&Math.abs(lap[k]||0)>=1)||r.jenis!=='SPT Masa PPh Unifikasi');
 const L={draft:w?'':btnS('siap','Tandai siap ekspor'),siap:btnS('f-unggah','Catat sudah diunggah')+btnS('draft','Kembalikan ke draft',1),unggah:btnS('f-lapor','Catat pelaporan')+btnS('f-tolak','Catat ditolak',1),bayar:btnS('f-lapor','Catat pelaporan')+btnS('f-tolak','Catat ditolak',1),nobpe:btnS('f-lapor','Lengkapi nomor BPE')+btnS('f-hapus-lapor','Hapus catatan lapor',1),lapor:btnS('f-betul','Buat pembetulan',1)+btnS('f-hapus-lapor','Hapus catatan lapor',1),tolak:(w?'':btnS('siap','Tandai siap ekspor lagi'))+btnS('draft','Kembalikan ke draft',1)}[r.status];
 const H=Object.entries(SS().sptAlur||{}).filter(([k])=>k.startsWith(bukaKunci(r)+'|')).flatMap(([k,a])=>(a.riwayat||[]).map((h,i)=>({...h,pb:+k.split('|')[2],i}))).sort((a,b)=>b.pb-a.pb||b.i-a.i),ub=bolehUbah();
 const versi=r.spt&&r.spt.lama||[];
 return `<div id="spDetail"><div class="card"><h3>${esc(nm(r))} · ${BLNL[r.masa-1]} ${Y} ${labelS(r)} <button type="button" class="btn s o" data-spm="tutup" style="margin-left:auto">Tutup rincian</button></h3>${tahap(r)}
 ${r.palsu?'<p class="note w">Nomor BPE di catatan ini berasal dari tombol contoh, bukan dari Coretax. Lengkapi dengan nomor yang benar atau hapus catatannya.</p>':''}
 ${r.status==='tolak'?`<p class="note w">Ditolak Coretax: ${esc((r.riwayat.filter(h=>h.ke==='tolak').pop()||{}).alasan||'')}. Betulkan, lalu tandai siap lagi.</p>`:''}
 ${r.beda.length?`<p class="note w">Angka buku sudah berbeda dari ${r.status==='lapor'?'SPT yang dilaporkan':'angka saat ditandai siap'}. ${r.status==='lapor'?'Periksa di <a href="#buku-vs-coretax">Buku vs Coretax</a>, lalu buat pembetulan bila perlu.':r.status==='siap'?'Kembalikan ke draft lalu periksa lagi.':'Pastikan data di Coretax sudah yang terbaru.'}</p>`:''}
 ${tbl(['Isi SPT','>Menurut buku','>Dilaporkan'],nl.map(([k,l])=>`<tr><td>${esc(l)}</td><td class="r">${rp(r.nilai[k]||0)}</td><td class="r">${lap?rp(lap[k]||0):'–'}</td></tr>`).concat(r.kompensasi?`<tr><td>Kompensasi lebih bayar bulan lalu</td><td class="r">(${rp(r.kompensasi)})</td><td class="r"></td></tr>`:'',`<tr class="tot"><td>${r.lebih&&!r.kb?'Lebih bayar':'Kurang bayar'}</td><td class="r">${rp(r.lebih&&!r.kb?r.lebih:r.kb)}</td><td class="r"></td></tr>`).filter(Boolean),'stack')}
 ${P.length?`<div style="margin-top:12px">${tbl(['Yang perlu dilihat','Sifat',''],P.map(p=>`<tr><td>${esc(p.teks)}</td><td>${pill(p.berat==='wajib'?'Wajib dibereskan':'Perlu dilihat',p.berat==='wajib'?'p-bad':'p-warn')}</td><td>${p.ke?`<a class="btn s o" href="#${p.ke}">Buka</a>`:''}</td></tr>`),'stack')}</div>`:''}
 ${FORM&&FORM!=='billing'&&ub?formulir(r):!ub?'<p class="hint">Statusnya diubah oleh konsultan atau bagian keuangan.</p>':L?`<div class="acts" style="justify-content:flex-start;margin-top:12px">${L}</div>`:'<p class="hint">Bereskan yang wajib di atas, lalu SPT ini bisa ditandai siap.</p>'}</div>
 <div class="card" style="margin-top:16px"><h3>Pembayaran ${pill(...BYR[r.lunas])}</h3><div class="rows"><div><span>Kurang bayar</span><b>${rp(r.kb)}</b></div><div><span>Sudah disetor</span><b>${rp(r.disetor)}</b></div>${r.kurang?`<div><span>Masih harus disetor</span><b>${rp(r.kurang)}</b></div>`:''}</div>
 ${r.billing.length?`<h4 style="margin:14px 0 6px">Kode billing</h4>`+tbl(['Kode','Pajak','>Nilai','Berlaku sampai',''],r.billing.map((b,i)=>`<tr><td><b>${esc(b.kode)}</b></td><td>${esc(b.pajak)}</td><td class="r">${rp(b.nilai)}</td><td>${b.aktif?fds(b.aktif)+(b.aktif<SIM.HARI&&r.kurang>1000?' '+pill('Kedaluwarsa','p-bad'):''):'–'}</td><td>${ub&&r.status!=='lapor'?`<button type="button" class="btn s o" data-spm="hapus-billing" data-i="${i}">Hapus</button>`:''}</td></tr>`),'stack'):''}
 ${r.set.length?`<h4 style="margin:14px 0 6px">Setoran di buku</h4>`+tbl(['Tanggal','Pajak','>Nilai','NTPN'],r.set.map(s=>`<tr><td>${fds(s.tgl)}</td><td>${esc(s.pajak)}</td><td class="r">${rp(s.nilai)}</td><td>${ub?`<input data-sb="ntpn" data-id="${s.id}" data-re="^[0-9A-Z]{16}$" data-fmt="16 huruf atau angka" value="${esc(s.ntpn)}" placeholder="16 huruf atau angka" aria-label="NTPN">`:esc(s.ntpn||'belum dicatat')}</td></tr>`),'stack'):''}
 ${FORM==='billing'&&ub?formulir(r):ub&&(r.kurang>0||!r.billing.length&&r.kb>0)?`<div class="acts" style="justify-content:flex-start;margin-top:12px">${r.status!=='lapor'?btnS('f-billing','Catat kode billing',1):''}${r.kurang>0?btnS('setor','Catat setoran',1):''}</div>`:''}</div>
 ${lampiran(r)}
 <div class="card" style="margin-top:16px">${versi.length?`<h3>Versi yang pernah dilaporkan</h3>`+tbl(['Versi','Tanggal lapor','Nomor BPE','>Pajak'],versi.map(v=>`<tr><td>${v.pb?'Pembetulan '+v.pb:'SPT normal'}</td><td>${fds(v.lapor)}</td><td>${esc(v.bpe)}</td><td class="r">${rp(r.jenis==='SPT Masa PPN'?(+v.nilai.ppnK||0)-(+v.nilai.ppnM||0):v.nilai.pph||0)}</td></tr>`),'stack'):''}
 <details${H.length?' open':''}><summary style="cursor:pointer;font-weight:600">Riwayat (${H.length})</summary>${H.length?tbl(['Waktu','Oleh','Perubahan'],H.map(h=>`<tr><td>${esc(h.t)}</td><td>${esc(h.oleh)}</td><td>${h.billing?(h.hapus?'Kode billing dihapus: ':'Kode billing dicatat: ')+esc(h.billing):h.hapus?'Catatan lapor dihapus · '+esc(h.no):esc(SM.STATUS[h.ke]||h.ke)+(h.pb?' · pembetulan '+h.pb:'')+(h.no?' · '+esc(h.no):'')+(h.langsung?' (dicatat langsung)':'')}${h.alasan?'<br><small class="hint">'+esc(h.alasan)+'</small>':''}</td></tr>`),'stack'):'<p class="hint">Belum ada perubahan.</p>'}</details></div></div>`}
PG['spt-masa']=()=>{const f=F(),isi=tabel(),A=daftarMasa(),per=A.filter(r=>(r.ada||r.rec.st)&&r.status!=='lapor'&&!(r.pb&&r.spt)&&akhir(r.masa)<SIM.HARI),r=BUKA&&A.find(z=>bukaKunci(z)===BUKA);
 return ph('Pajak','SPT Masa','Tahap setiap SPT Masa, dari angka di buku sampai bukti lapor dari Coretax.',`<a class="btn o" href="#buat-xml">Buat XML</a>`)+
 `<div class="grid g4">${kpi('dok','c4','Belum dilaporkan',per.length,per.filter(telat).length?per.filter(telat).length+' lewat batas':'dari masa yang sudah berakhir')}${kpi('send','c3','Menunggu bukti lapor',A.filter(z=>['unggah','bayar','nobpe'].includes(z.status)).length,'sudah diunggah, belum lengkap')}${kpi('pay','c1','Belum dibayar',rp(jml(A.filter(z=>akhir(z.masa)<SIM.HARI),z=>z.kurang)),'dari masa yang sudah berakhir')}${kpi('check','c2','Dilaporkan',A.filter(z=>z.status==='lapor').length,'punya nomor BPE')}</div>
 <div class="card" style="margin:16px 0"><div class="form"><label>Masa pajak<select data-spf="m"><option value="0">Semua masa</option>${BLNL.slice(0,ST.per).map((b,i)=>`<option value="${i+1}"${i+1===f.m?' selected':''}>${b} ${Y}</option>`).join('')}</select></label><label>Tahap<select data-spf="s">${[['','Semua tahap'],['tindak','Perlu tindakan'],...Object.entries(SM.STATUS)].map(([k,l])=>`<option value="${k}"${k===f.s?' selected':''}>${esc(l)}</option>`).join('')}</select></label></div></div>
 <div class="card" id="spTabel">${isi}</div><div id="spSatu" style="margin-top:16px">${r?rincian(r):''}</div>
 <p class="hint" style="margin-top:12px">Aplikasi ini tidak terhubung ke Coretax. Membuat XML atau membayar belum berarti SPT sudah dilaporkan; pelaporan baru dicatat setelah nomor BPE diisi.</p>`};

/* ---------- tindakan ---------- */
const waktu=()=>new Date().toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
const semuaTahun=()=>{const S=SS();return [{spt:S.spt,sptAlur:S.sptAlur},...Object.entries(S.tahunBuku||{}).filter(([y])=>+y!==Y).map(([,t])=>t)]};
const bantu=r=>({...syarat(r),oleh:(CoreLS.akun&&CoreLS.akun.nama)||'',waktu:waktu(),
 bpeDipakai:(no,q)=>semuaTahun().some((t,i)=>(t.spt||[]).some(s=>[s,...(s.lama||[])].some(v=>SM.teksBpe(v.bpe)===no)&&!(i===0&&s.jenis===q.jenis&&s.masa===q.masa&&SM.teksBpe(s.bpe)===no&&q.status==='nobpe'))),
 billingDipakai:(kd,pj,q)=>semuaTahun().some((t,i)=>Object.entries(t.sptAlur||{}).some(([k,a])=>(a.billing||[]).some(b=>b.kode===kd&&(b.pajak===pj||i>0||+k.split('|')[1]!==q.masa))))});
function terapkan(r,h,aksi){const S=SS();S.sptAlur={...(S.sptAlur||{}),[h.kunci]:h.rec};
 if(h.spt!==undefined){const lama=S.spt.find(s=>s.jenis===r.jenis&&s.masa===r.masa);S.spt=S.spt.filter(s=>s!==lama);if(h.spt)S.spt.push({...h.spt,id:lama?lama.id:Math.max(0,...S.spt.map(s=>s.id||0))+1})}
 const j=h.rec.riwayat[h.rec.riwayat.length-1];logAct(j.billing?(j.hapus?'Menghapus kode billing':'Mencatat kode billing'):j.hapus?'Menghapus catatan lapor SPT':'SPT: '+SM.STATUS[h.rec.st],[r.jenis+' '+BLNL[r.masa-1],j.billing||j.no||j.alasan].filter(Boolean).join(' · '))}
function coba(r,aksi,d,pesan){try{CoreLS.harus('tax:update');terapkan(r,SM.ubah(r,aksi,d||{},bantu(r)),aksi)}catch(e){toast(e.message);return false}FORM='';SIM.commit();rerender();toast(pesan);return true}
const pilihR=()=>{if(!BUKA)return null;const [j,m]=BUKA.split('|');return satu(j,+m)};
window.__bukaSpt=(j,m)=>{ST.spF={m,s:''};BUKA=j+'|'+m;FORM='';location.hash='spt-masa'};
const gambar=()=>{const d=document.getElementById('spSatu'),r=pilihR();if(d)d.innerHTML=r?rincian(r):''};
const PESAN={siap:'Ditandai siap ekspor. Unggah datanya ke Coretax, lalu catat di sini',draft:'Kembali ke draft',unggah:'Unggahan dicatat. SPT belum dilaporkan sampai nomor BPE diisi',tolak:'Penolakan dicatat',lapor:'Pelaporan dicatat',betul:'Pembetulan dibuat sebagai draft',billing:'Kode billing disimpan','hapus-lapor':'Catatan lapor dihapus','hapus-billing':'Kode billing dihapus'};
V.addEventListener('click',e=>{const b=e.target.closest('[data-spm]');if(!b)return;const a=b.dataset.spm;
 if(a==='buka'){const r=ROWS[+b.dataset.i];if(!r)return;BUKA=bukaKunci(r);ST.km=r.masa;FORM='';gambar();document.getElementById('spSatu').scrollIntoView({block:'start',behavior:'smooth'});return}
 if(a==='tutup'){BUKA=null;gambar();return}
 const r=pilihR();if(!r)return;
 if(a==='tutup-form'||a.startsWith('f-')){FORM=a==='tutup-form'?'':a.slice(2);gambar();const f=document.getElementById('spForm');if(f){f.scrollIntoView({block:'center',behavior:'smooth'});const i=f.querySelector('input:not([type=date])');if(i)i.focus({preventScroll:true})}return}
 if(a==='siap'||a==='draft')coba(r,a,{},PESAN[a]);
 if(a==='hapus-billing')coba(r,a,{i:+b.dataset.i},PESAN[a]);
 if(a==='setor'){const s=PJ[r.jenis].map(p=>[p,(p==='PPN'||p==='PPh 21'?r.kb:perPajak(r,p))-jml(r.set.filter(z=>z.pajak===p),z=>z.nilai)]).filter(z=>z[1]>0)[0];ST.tl='Bayar pajak';location.hash='transaksi-lain';if(s)setTimeout(()=>{const f=document.getElementById('fLain');if(!f||!f.elements.pajak)return;f.elements.pajak.value=s[0];f.elements.masa.value=r.masa;f.elements.nilai.value=R(s[1]);f.elements.nilai.dispatchEvent(new Event('input',{bubbles:true}))},150)}
 if(a==='isi-nomor'){const N=nomorResmi(r);try{CoreLS.harus('tax:update')}catch(x){toast(x.message);return}N.isi.forEach(z=>{const x=SS().docs.find(q=>q.id===z.id);if(!x)return;x[N.f]=z.no;if(N.f==='nfp'&&x.jenis==='Penjualan')x.fp='Sudah'});logAct('Mengisi nomor '+N.nama+' dari Coretax',BLNL[r.masa-1]+' · '+N.isi.length+' nomor');SIM.commit();rerender();toast(N.isi.length+' nomor diisi ke transaksi')}});
V.addEventListener('submit',e=>{if(e.target.id!=='spForm')return;e.preventDefault();e.stopPropagation();const r=pilihR(),f=e.target,a=f.dataset.aksi;if(!r)return;const g=n=>f.elements[n]?f.elements[n].value:'';
 const d={tgl:g('tgl'),alasan:g('alasan'),bpe:g('bpe'),kode:g('kode'),pajak:g('pajak'),nilai:g('nilai'),aktif:g('aktif'),konfirmasi:!!(f.elements.ok&&f.elements.ok.checked)};
 if(a==='lapor'){d.nilai={};NIL(r.jenis).forEach(([k])=>d.nilai[k]=nv(g('v_'+k)));if(r.jenis==='SPT Masa PPh Unifikasi')window.__uniTot(d.nilai)}
 coba(r,a,d,PESAN[a])},true);
V.addEventListener('change',e=>{const t=e.target;if(!t.dataset||!t.dataset.spf)return;const f=F();f[t.dataset.spf]=t.dataset.spf==='m'?+t.value:t.value;if(f.m)ST.km=f.m;BUKA=null;FORM='';rerender()});

/* ---------- layar lama memakai aturan yang sama ---------- */
/* dipakai juga oleh pembaca PDF: angka yang tidak ada di SPT dibiarkan kosong, bukan nol */
window.__catatSpt=(j,m,d)=>{CoreLS.harus('tax:update');const nilai={...d.nilai};if(j==='SPT Masa PPh Unifikasi'){window.__uniTot(nilai);if(window.UNI.some(c=>nilai['dpp'+c]==null))delete nilai.dpp}const r=satu(j,m);terapkan(r,SM.ubah(r,'langsung',{...d,nilai,konfirmasi:true},bantu(r)),'langsung')};
const tahunan=FORMS.spt;
FORMS.spt=f=>{const g=n=>f.elements[n].value,j=g('jenis'),m=+g('masa');
 if(!m){if(SM.teksBpe(g('bpe')).length<6){toast('Isi nomor BPE dari bukti penerimaan elektronik');return}tahunan(f);return}
 const nilai={};SPTJ[j].forEach(([k])=>nilai[k]=nv(g('v_'+k)));if(j==='SPT Masa PPh Unifikasi')window.__uniTot(nilai);const r=satu(j,m);
 if(!window.__dua((r.status==='lapor'?'SPT masa ini sudah dilaporkan. Simpan sebagai pembetulan? ':'')+'Status SPT ini di Coretax sudah dilaporkan?'))return;
 coba(r,'langsung',{tgl:g('lapor'),bpe:g('bpe'),nilai,konfirmasi:true},'SPT disimpan; uji pajak dan ekualisasi dihitung ulang')};
const hapusLama=ACT['del-spt'];ACT['del-spt']=b=>{const s=SS().spt.find(x=>x.id===+b.dataset.id);if(!s)return;if(!s.masa){hapusLama(b);return}ST.spF={m:s.masa,s:''};BUKA=s.jenis+'|'+s.masa;FORM='hapus-lapor';location.hash='spt-masa'};
/* isian contoh membuat nomor faktur, bukti potong, dan BPE karangan: hanya untuk data contoh */
['b-contoh','ck-contoh'].forEach(k=>{const lama=ACT[k];ACT[k]=b=>{if(!contoh()){toast('Isian contoh hanya ada di Toko Sinar Jaya, supaya nomor karangan tidak masuk data perusahaan');return}lama(b)}});
['spt-coretax','faktur-masukan','bupot-pelanggan','buku-vs-coretax','simpan-balik'].forEach(k=>{const lama=PG[k];if(lama)PG[k]=()=>contoh()?lama():lama().replace(/<button[^>]*data-sim="(b-contoh|ck-contoh)"[^>]*>[^<]*<\/button>/g,'')});
const css=document.createElement('style');css.textContent='#spSatu{scroll-margin-top:90px}#spDetail h3{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#spDetail input[data-sb]{min-height:36px;width:190px;max-width:100%}.spTahap{list-style:none;display:flex;flex-wrap:wrap;gap:8px;padding:0;margin:4px 0 14px}.spTahap li{display:flex;align-items:center;gap:6px;padding:6px 12px;border:1px solid var(--line);border-radius:999px;color:var(--mute,#64748b);font-size:14px}.spTahap li.ok{color:var(--ink)}.spTahap li.ok svg{color:var(--green,#16a34a)}.spTahap li.kini{border-color:var(--blue,#2563eb);font-weight:700;color:var(--ink)}.spCk{display:flex;gap:8px;align-items:center;margin-top:10px}.spCk input{width:18px;height:18px;flex:none}@media(min-width:601px){#spTabel th,#spTabel td{padding-inline:6px}}';document.head.appendChild(css);
})();
