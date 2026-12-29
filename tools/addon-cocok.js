/* ===== Modul pajak: Buku vs Coretax =====
   Aturan pasangan, penyebab, dan penjelasan di web/cocok-coretax.js. Jurnal tidak pernah diubah dari sini:
   koreksi dibuat sebagai usulan dan harus disetujui di Kotak verifikasi. */
(()=>{
const CC=window.CocokCoretax,B=window.__bvc,PI=window.PajakInti;
const jml=(L,f)=>L.reduce((s,x)=>s+(+f(x)||0),0);
const batas=()=>window.__ambang();
const waktu=()=>new Date().toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
const blnTgl=x=>mon(x.tgl);

/* ---------- transaksi buku yang menimbulkan pajak, dari form maupun jurnal bebas/Upload GL ---------- */
const KOL={ppnK:['dppK','ppnK'],ppnM:['dppM','ppnM'],pph23:['dpp23','pph23'],pph42:['dpp42','pph42'],pph22:['dpp22','pph22'],pph26:['dpp26','pph26']};
const PSL={pph23:'PPh 23',pph42:'PPh 4(2)',pph22:'PPh 22',pph26:'PPh 26'};
let SIMPAN={};
function semuaDok(){if(SIMPAN.a===docs[0]&&SIMPAN.n===docs.length)return SIMPAN;const o={a:docs[0],n:docs.length,hak:[],bagian:{}};Object.keys(KOL).forEach(k=>o[k]=[]);
 const kor=[],peta=new Map();
 docs.forEach(x=>{if(x.auto||!x.tgl||+x.tgl.slice(0,4)!==Y)return;const m=blnTgl(x),T=taxOf([x]);
  Object.entries(KOL).forEach(([k,[d,p]])=>{const v=T[p][m];if(Math.abs(v)<.5)return;if(x.src===CC.SUMBER&&x.ref){kor.push({k,x,m,dpp:T[d][m],v});return}
   const q={...x,dpp:T[d][m],[k[2]==='n'?'ppn':'pph']:v,...(PSL[k]?{pphJ:PSL[k]}:{})};o[k].push(q);peta.set(k+'|'+x.id,q)});
  if(x.jenis==='Terima'){if(+x.pphPel>0)o.hak.push({...x,pphPel:+x.pphPel})}
  else if(x.jenis==='Lain'){const L=(x.J||[]).filter(j=>/^1423-0[45]$/.test(j.a)),v=jml(L,j=>j.d-j.k);if(v>.5)o.hak.push({...x,pphPel:v,pphPelJ:L[0].a==='1423-04'?'PPh 22':'PPh 23',ref:x.no||x.vch||''})}});
 /* koreksi yang sudah disetujui digabung ke transaksi asalnya bila semasa */
 kor.forEach(({k,x,m,dpp,v})=>{const p=k[2]==='n'?'ppn':'pph',q=peta.get(k+'|'+x.ref);
  if(q&&blnTgl(q)===m){q[p]+=v;q.dpp+=dpp;(o.bagian[k+'|'+x.ref]=o.bagian[k+'|'+x.ref]||[]).push({id:x.id,v})}
  else o[k].push({...x,dpp,[p]:v,...(PSL[k]?{pphJ:PSL[k]}:{})})});
 return SIMPAN=o}
window.__dokPajak=k=>{const L=semuaDok()[k]||[];if(!PSL[k]||!window.__bupotRows||SS().pid==='contoh'||L.every(x=>x.nbp))return L;
 const no=new Map(window.__bupotRows().filter(b=>b.no&&b.jenis===PSL[k]).map(b=>[b.id,b.no]));return L.map(x=>x.nbp||!no.has(x.id)?x:{...x,nbp:no.get(x.id)})};
window.__bagianKoreksi=(k,id)=>semuaDok().bagian[k.replace('unif','pph')+'|'+id]||[];
window.__berfaktur=x=>(x.ppn>0||!!x.retur)&&(B.mitraNo(x.mitra).length===16||(x.jenis==='Lain'&&!!CC.kode(x.nfp)));

window.__dokFaktur=k=>{const L=CC.dokFaktur(window.__dokPajak(k),blnTgl);return k==='ppnK'?L.filter(window.__berfaktur):L};

/* ---------- satu cara memasangkan untuk semua layar ---------- */
const opsi=o=>({...o,sama:(d,r)=>B.samePartner(d.mitra,r.npwp,r.nama),tanpaNama:d=>!d.mitra||d.mitra==='–',md:blnTgl,mr:r=>r.m||blnTgl(r)});
window.__pasangRows=(D,rows,o)=>{const h=CC.pasangkan(D,rows,opsi(o));h.pairs.forEach(p=>p.st=Math.abs(o.rv(p.r)-o.v(p.d))<=1?'Sama':'Beda nilai');return h};
const OFM={no:d=>d.nfp,rno:r=>r.nfp,v:d=>d.ppn,rv:r=>r.ppn};
window.__pasangFM=(D,rows,C)=>{const h=CC.pasangkan(D,rows,opsi(OFM)),pakai=new Set(h.pairs.map(p=>p.r));
 h.pairs.forEach(p=>{const sama=Math.abs(p.r.ppn-p.d.ppn)<=1&&(Math.abs(p.r.dpp-p.d.dpp)<=1||Math.abs(p.r.dpp*12/11-p.d.dpp)<=2);const dm=blnTgl(p.d);p.mk=Math.max(dm,p.r.m||blnTgl(p.r));
  p.st=!sama?'Beda nilai':p.mk-dm>3?'Lewat batas kredit':p.mk>dm?'Faktur terlambat':'Cocok'});
 return {pairs:h.pairs,dU:h.dU,rU:C.fm.filter(r=>!pakai.has(r)),C}};

/* ---------- analisa satu pos ---------- */
const pasalDari=k=>/^unif/.test(k)?k.slice(4):'';
const posDok=k=>/^unif/.test(k)?'pph':k;
function bahan(k){const C=B.CK(),p=pasalDari(k);
 if(k==='ppnK')return {D:window.__dokFaktur('ppnK'),R:C.fk,o:OFM,up:'fk'};
 if(k==='ppnM')return {D:window.__dokFaktur('ppnM'),R:C.fm.filter(r=>!r.ign),o:OFM,up:'fm'};
 if(p)return {D:window.__dokPajak('pph'+p).filter(x=>x.pph>0),R:C.bpd.filter(r=>window.__uniC(r.jenis)===p),o:{no:d=>d.nbp,rno:r=>r.no,v:d=>d.pph,rv:r=>r.pph},up:'bpd'};
 if(k==='bp')return {D:window.__dokPajak('hak'),R:C.bp.filter(r=>!r.ign),o:{no:d=>d.nbp,rno:r=>r.no,v:d=>d.pphPel,rv:r=>r.pph},up:'bp'};
 return null}
function analisa(r,m){const q=bahan(r.k);if(!q||r.c==null)return null;const h=CC.pasangkan(q.D,q.R,opsi(q.o));
 const nd=new Map(q.D.map(x=>[x,{id:x.id,x,tgl:x.tgl,m:blnTgl(x),mitra:x.mitra,no:q.o.no(x)||'',v:q.o.v(x),dpp:x.dpp||0}])),nr=new Map(q.R.map(x=>[x,{x,tgl:x.tgl,m:x.m||blnTgl(x),nama:x.nama,no:q.o.rno(x)||'',v:q.o.rv(x),dpp:x.dpp||0}]));
 const R=[...nr.values()];
 return {...q,...CC.sebab({masa:m,buku:r.b,coretax:r.c,ambang:batas(),D:[...nd.values()],R,pairs:h.pairs.map(p=>({...p,d:nd.get(p.d),r:nr.get(p.r)})),dU:h.dU.map(d=>nd.get(d)),rU:h.rU.map(x=>nr.get(x)),adaDaftar:r.k==='bp'?R.length>0:R.some(x=>x.m===m)})}}
window.__sebabBC=(k,m)=>{const r=B.posBC(m).find(z=>z.k===k);return r&&analisa(r,m)};

/* ---------- layar ---------- */
const boleh=p=>CoreLS.boleh(p);
let KASUS=[];
const CLS=B.BCC;
const kunciAk=()=>SS().setup.kunci||'';
const rpS=v=>v<0?'('+rp(-v)+')':rp(v);
const sptPos=k=>/^ppn|net/.test(k)?'SPT Masa PPN':/^unif/.test(k)?'SPT Masa PPh Unifikasi':k==='pph21'?'SPT Masa PPh 21/26':'';
const KET={buku:'Belum ada di daftar Coretax',coretax:'Tidak ditemukan di buku'};
const usulan=id=>SS().drafts.find(d=>d.src===CC.SUMBER&&d.ref===id);
const sudahKoreksi=(id,m)=>SS().docs.find(d=>d.src===CC.SUMBER&&d.ref===id&&mon(d.tgl)!==m);
function aksi(s,k,i){const d=s.d,L=[];
 if(s.jenis==='nilai'&&k!=='bp'){const u=usulan(d.id),z=sudahKoreksi(d.id,d.m);
  if(u)L.push('<a class="btn s o" href="#verifikasi">Menunggu persetujuan</a>');
  else if(z)L.push(`<small class="hint">Sudah dikoreksi di ${BLNL[mon(z.tgl)-1]}</small>`);
  else if(s.yakin&&boleh('transaction:create'))L.push(`<button type="button" class="btn s" data-cc="koreksi" data-i="${i}">Buat usulan koreksi</button>`)}
 if(s.jenis==='coretax'&&k==='ppnM'&&boleh('transaction:create'))L.push(s.r.v<0?'<a class="btn s o" href="#transaksi-lain">Catat retur pembelian</a>':'<a class="btn s o" href="#jual">Catat pembelian</a>');
 if(k==='bp')L.push('<a class="btn s o" href="#bupot-pelanggan">Bukti potong pelanggan</a>');
 if(d)L.push(`<button type="button" class="btn s o" data-sim="ck-buka" data-no="${esc(d.x.no||d.x.vch||'')}">Buka transaksi</button>`);
 return L.join(' ')||'–'}
function isiSebab(s){const d=s.d,r=s.r,B_=n=>`<b>${esc(n&&n!=='–'?n:'Tanpa nama')}</b>`,baris=[];
 if(s.jenis==='induk')return `<small class="hint">${s.tanpaDokumen||s.diSpt?`Di luar daftar: buku ${rpS(s.tanpaDokumen)}, SPT ${rpS(s.diSpt)}`:''}</small>`;
 baris.push(B_(d&&d.mitra&&d.mitra!=='–'?d.mitra:r?r.nama:d.mitra));
 baris.push(`<small class="hint">${[d&&esc(d.x.no||d.x.vch||''),fds((d||r).tgl),r&&r.no&&'nomor '+esc(r.no),d&&!r&&d.no&&'nomor '+esc(d.no)].filter(Boolean).join(' · ')}</small>`);
 if(s.jenis==='masa')baris.push(`<small class="hint">${s.efek>0?'Dibukukan masa ini, di Coretax masuk '+BLNL[s.lain-1]:'Di Coretax masuk masa ini, dibukukan '+BLNL[s.lain-1]}</small>`);
 if(s.jenis==='nomor')baris.push(`<small class="hint">Di buku ${esc(d.no)}</small>`);
 if(s.kembar&&s.jenis==='dobel-buku')baris.push(`<small class="hint">Mirip ${esc(s.kembar.x.no||s.kembar.x.vch||'')} tanggal ${fds(s.kembar.tgl)}</small>`);
 if(s.jenis==='nilai'&&!s.yakin)baris.push('<small class="hint">Pasangannya belum pasti karena ada beberapa yang mirip</small>');
 return baris.join('<br>')}
const unggah=(up,t)=>boleh('tax:update')?`<label class="btn s o" style="cursor:pointer">${t}<input type="file" data-ck-up="${up}" accept=".xlsx,.xls,.csv" style="display:none"></label><button class="btn s o" type="button" data-sim="ck-tpl" data-k="${up==='fk'||up==='fm'?'fm':'bp'}">Unduh format</button>`:'';
const NDAF={fk:'daftar faktur keluaran',fm:'daftar faktur masukan',bpd:'daftar bukti potong',bp:'daftar bukti potong yang diterima'};
function kalimat(r){const d=r.d,hak=r.g==='Hak',a='Rp'+rp(Math.abs(d));if(r.k==='pph25'||r.k==='final')return `${r.k==='final'?'PPh final':'Angsuran'} yang disetor ${d>0?'kurang':'lebih'} ${a}.`;
 if(r.k==='net')return `PPN kurang bayar menurut buku ${d>0?'lebih besar':'lebih kecil'} ${a} dari SPT.`;
 return hak?(d>0?`Buku mengakui ${a} lebih banyak dari Coretax. Kelebihannya belum tentu bisa dikreditkan.`:`Ada ${a} di Coretax yang belum diakui di buku.`):(d>0?`Pajak di buku lebih besar ${a} dari yang dilaporkan. Ada kemungkinan kurang lapor.`:`Pajak yang dilaporkan lebih besar ${a} dari buku.`)}
function bagianSebab(r,m){KASUS=[];const A=analisa(r,m);
 if(!A){const t={net:'Selisih ini gabungan PPN keluaran dan PPN masukan. Telusuri dua pos itu.',pph21:'Baru bisa dibandingkan per total. Periksa penghasilan pegawai di <a href="#bukti-potong">Pemotongan & bukti potong</a>.',pph25:'Buku memakai angsuran di profil, Coretax memakai setoran masa ini. Catat setoran di <a href="#bayar">Bayar pajak</a>.'}[r.k]||(r.k==='final'?'Buku menghitung 0,5% dari omzet, Coretax memakai setoran masa ini. Catat setoran di <a href="#bayar">Bayar pajak</a>.':'');return `<p class="hint">${t}</p>`}
 KASUS=A.sebab;
 if(!A.adaDaftar)return `${A.mungkin.length?`<p class="note i">Selisihnya tepat sama dengan ${A.mungkin.map(d=>`<b>${esc(d.mitra&&d.mitra!=='–'?d.mitra:d.x.no||d.x.vch||'')}</b> ${fds(d.tgl)} Rp${rp(d.v)}`).join(' + ')}. Kemungkinan itu yang belum dilaporkan. Unggah daftarnya untuk memastikan.</p>`:`<p class="note" style="margin-top:0">${NDAF[A.up][0].toUpperCase()+NDAF[A.up].slice(1)} masa ini belum diunggah, jadi transaksi penyebabnya belum bisa ditunjukkan.</p>`}<div class="acts" style="justify-content:flex-start">${unggah(A.up,'Unggah '+NDAF[A.up])}</div>`;
 const pos=posDok(r.k),besar=A.sebab.filter(s=>s.jenis!=='nomor'),nol=A.sebab.filter(s=>s.jenis==='nomor');
 const tr=s=>{const i=A.sebab.indexOf(s);return `<tr><td><b>${s.judul}</b><br><small class="hint">${CC.saran(s,pos)}</small></td><td>${isiSebab(s)}</td><td class="r">${s.d&&!(s.jenis==='masa'&&s.efek<0)?rp(s.d.v):s.jenis==='induk'?rpS(s.tanpaDokumen):'–'}</td><td class="r">${s.r&&!(s.jenis==='masa'&&s.efek>0)?rp(s.r.v):s.jenis==='induk'?rpS(s.diSpt):'–'}</td><td class="r"><b>${rpS(s.efek)}</b></td><td>${aksi(s,r.k,i)}</td></tr>`};
 return `<p class="hint" style="margin-top:0">${A.sama} dokumen sama persis.${A.sebab.length?'':' Tidak ada dokumen yang berbeda.'}</p>${A.sebab.length?tbl(['Penyebab dan saran','Dokumen','>Buku','>Coretax','>Pengaruh','Tindakan'],[...besar.map(tr),...nol.map(tr),...(A.sisa?[`<tr><td>Pembulatan</td><td></td><td></td><td></td><td class="r">${rpS(A.sisa)}</td><td></td></tr>`]:[]),`<tr class="tot"><td>Jumlah selisih</td><td></td><td class="r">${rpS(r.b)}</td><td class="r">${rpS(r.c)}</td><td class="r">${rpS(r.d)}</td><td></td></tr>`],'stack'):''}
 <div class="acts" style="justify-content:flex-start;margin-top:10px">${unggah(A.up,'Unggah ulang '+NDAF[A.up])}${r.k==='ppnM'?'<a class="btn s o" href="#faktur-masukan">Semua faktur masukan</a>':''}</div>`}
const recJelas=(m,k)=>{const C=B.CK();return (C.jelas||{})[m+'|'+k]||(C.note||{})[m+'|'+k]};
/* ---------- tindak lanjut: satu catatan per koreksi, di S.cocok.tl['masa|pos']. Keputusan "dijelaskan" juga dicatat di cocok.jelas, yang dipakai Ekualisasi dan SP2DK ---------- */
const recTL=(m,k)=>{const t=(B.CK().tl||{})[m+'|'+k],q=k==='badan'?null:recJelas(m,k),o=typeof q==='string'?{teks:q}:q;if(t&&t.putusan&&t.putusan!=='jelas')return t;
 return o&&o.teks?{...(t||{}),putusan:'jelas',kat:o.kat||'',sebab:o.teks,siapa:'',batas:'',selisih:o.selisih,oleh:o.oleh,waktu:o.waktu}:t&&t.putusan?t:null};
const HT={belum:['Belum diputuskan','p-warn'],tinjau:['Nilainya berubah, tinjau lagi','p-warn'],proses:['Dikerjakan','p-info'],lewat:['Lewat batas waktu','p-bad'],jelas:['Dijelaskan','p-info'],selesai:['Selesai','p-ok']};
/* koreksi = seharusnya - SPT, sama dengan kolom Koreksi di KKP. Yang hanya beda DPP ditandai dpp */
/* DS = koreksi dasar (DPP atau bruto) di tabel KKP, dipasang addon-kkp.js. Yang sudah dijelaskan di Ekualisasi tidak ditagih lagi */
let DS=()=>()=>null;const DSK={ppnK:'pered',ppnM:'dppm',pph21:'gaji'};
const dasarTL=(z,ds)=>{if(z.dj)return null;const d=ds(z.k,z.m);return d!=null&&Math.abs(d)>batas()?{k:DSK[z.k]||'',d}:z.dasar};
const semuaTL=L=>{const ds=DS();return L.map(z=>barisTL(z,ds)).filter(b=>b.st)};
const barisTL=(z0,ds=DS())=>{const z={...z0,dasar:dasarTL(z0,ds)},pajak=['beda','jelas','luput'].includes(z.h),ada=pajak||!!z.dasar,v=!ada?0:pajak?R(z.c==null?z.luput:z.b+z.luput-z.c):R(z.dasar.d),r=recTL(z.m,z.k),st=CC.statusTL(ada,z.h==='jelas'&&!z.luput&&r&&r.selisih!=null&&!z.basi?r.selisih:v,r,SIM.HARI,batas());
 return {m:z.m,k:z.k,n:NPD[z.k]||z.n,ada,v,dpp:ada&&!pajak,r,st,jelas:z.h==='beda'||z.h==='jelas'||!pajak,usul:z.luput?'Pajaknya belum dijurnal':'',auto:z.luput?ketLuput(z):pajak?kalimat(z):z.dasar?'Pajaknya sama, tetapi '+(NDS[z.dasar.k]||'DPP').replace(/^Peng/,'peng')+' di buku dan SPT berbeda.':''}};
const daftarTL=(dari,sampai,hal)=>{const EQ=SIM.ekual(),HK=window.__hkMasa(mulaiU(),ST.per),L=[];for(let m=dari;m<=sampai;m++)L.push(...ujiMasa(m,EQ,HK));return semuaTL(L.filter(z=>z.k!=='net'&&(!hal||halPos(z.k)===hal)))};
/* BD = baris PPh Badan setahun, disusun di addon-kkp.js karena angkanya dari sana */
let BD=()=>null;const barisBadan=()=>{const b=BD();if(!b)return null;const r=recTL(0,'badan');return {m:0,k:'badan',n:'PPh Badan',usul:'',auto:'PPh terutang di SPT Tahunan berbeda dengan pembukuan.',jelas:true,...b,r,st:CC.statusTL(b.ada,b.v,r,SIM.HARI,batas())}};
const cariTL=(m,k)=>k==='badan'?barisBadan():barisTL(ujiMasa(m).find(z=>z.k===k));
function bagianTL(b){const r=b.r,ub=boleh('tax:update'),t=(B.CK().tl||{})[b.m+'|'+b.k],q=b.k==='badan'?null:recJelas(b.m,b.k),HTl=((t||{}).riwayat||[]),HJ=(typeof q==='object'&&q&&q.riwayat||[]).filter(h=>!HTl.some(x=>x.waktu===h.waktu)),H=[...HJ,...HTl];
 if(b.k==='net'||!b.ada&&!r&&!H.length)return '';const p=r?r.putusan:'',s=SS().setup,orang=[...new Set([s.staf,s.manajer,s.direktur,'Klien','Konsultan'].filter(Boolean))],kat=r&&r.kat||'';
 return `<div id="tlBagian"><h4 style="margin:18px 0 6px">Tindak lanjut ${b.st?pill(...HT[b.st]):''}</h4>${r?`<p class="note i" style="margin-top:0"><b>${CC.PUTUSAN[p]}.</b> ${kat?esc(kat)+'. ':''}${esc(r.sebab)}${r.siapa?'<br>Dikerjakan oleh '+esc(r.siapa)+(r.batas?', paling lambat '+fd(r.batas):'')+'.':''}${r.oleh?`<br><small>Dicatat ${esc(r.oleh)}, ${esc(r.waktu)}</small>`:''}${b.st==='tinjau'?`<br><b>Saat diputuskan selisihnya ${Number.isFinite(r.selisih)?'Rp'+rpS(r.selisih):'belum dicatat'}. Sekarang Rp${rpS(b.v)}, jadi perlu diputuskan lagi.</b>`:b.st==='selesai'?'<br><b>Selisihnya sudah tidak ada.</b>':''}</p>`:''}
 ${ub&&b.ada?`<form id="ccTL" data-m="${b.m}" data-k="${b.k}" novalidate><div class="form"><label>Keputusan<select name="putusan"><option value="">Pilih keputusan</option>${Object.entries(CC.PUTUSAN).filter(([k])=>k!=='jelas'||b.jelas).map(([k,n])=>`<option value="${k}"${k===p?' selected':''}>${n}</option>`).join('')}</select></label>
 ${b.jelas&&b.k!=='badan'&&!b.dpp?`<label data-tlj${p==='jelas'?'':' hidden'}>Alasan<select name="kat"><option value="">Pilih alasan</option>${CC.KATEGORI.map(z=>`<option${kat===z?' selected':''}>${z}</option>`).join('')}</select></label>`:''}
 <label style="grid-column:1/-1">Penyebab<input name="sebab" maxlength="300" autocomplete="off" value="${esc(r?r.sebab:b.usul)}" placeholder="mis. faktur PT ABC tanggal 12 belum masuk SPT"></label>
 <label data-tlk${p==='jelas'?' hidden':''}>Dikerjakan oleh<input name="siapa" maxlength="60" list="tlOrang" autocomplete="off" value="${esc(r&&r.siapa||'')}" placeholder="nama atau bagian"></label><label data-tlk${p==='jelas'?' hidden':''}>Batas waktu (boleh kosong)<input type="date" name="batas" value="${esc(r&&r.batas||'')}"></label></div><datalist id="tlOrang">${orang.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>
 <div class="acts" style="justify-content:flex-start;margin-top:10px"><button class="btn s">Simpan tindak lanjut</button>${r?`<button type="button" class="btn s o" data-tlx="${b.m}|${b.k}">Batalkan keputusan</button>`:''}</div></form>`:''}
 ${H.length>1||H.length&&!r?`<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Riwayat (${H.length})</summary>${tbl(['Waktu','Oleh','Catatan','>Selisih'],H.slice().reverse().map(h=>`<tr><td>${esc(h.waktu||'–')}</td><td>${esc(h.oleh||'–')}</td><td>${h.batal||h.cabut?'Keputusan dibatalkan':esc([h.putusan?CC.PUTUSAN[h.putusan]:'',h.kat,h.sebab||h.teks].filter(Boolean).join('. '))}</td><td class="r">${Number.isFinite(h.selisih)?rpS(h.selisih):'–'}</td></tr>`),'stack')}</details>`:''}</div>`}
/* tabel kesimpulan di KKP. x = teks bila tidak ada koreksi */
function tabelTL(L){const tb=!ST.kkX;return tbl(['Masa','Pajak','>Koreksi','Penyebab','Keputusan','Dikerjakan oleh','Batas waktu','Status',...(tb?['']:[])],L.map(b=>`<tr><td>${b.m?BLNL[b.m-1]:'Setahun'}</td><td><b>${esc(b.n)}</b>${b.dpp?` <small class="hint">${b.k==='pph21'?'bruto saja':'DPP saja'}</small>`:''}</td><td class="r">${b.ada?rpS(b.v):'–'}</td><td>${b.r?esc([b.r.kat,b.r.sebab].filter(Boolean).join('. ')):`<span class="hint">${esc(b.auto)}</span>`}</td><td>${b.r?CC.PUTUSAN[b.r.putusan]:'–'}</td><td>${esc(b.r&&b.r.siapa||'–')}</td><td>${b.r&&b.r.batas?fds(b.r.batas):'–'}</td><td>${pill(...HT[b.st])}</td>${tb?`<td><button type="button" class="btn s${b.st==='belum'||b.st==='tinjau'?'':' o'}" data-tlb="${b.m}|${b.k}">${b.st==='selesai'?'Lihat':b.r?'Ubah':'Putuskan'}</button></td>`:''}</tr>`),'stack tlT')}
const nTL=L=>{const n=s=>L.filter(b=>s.includes(b.st)).length;return {buka:n(['belum','tinjau','proses','lewat']),belum:n(['belum','tinjau']),proses:n(['proses','lewat']),jelas:n(['jelas']),selesai:n(['selesai'])}};
function kartuTL(L,judul,kosong,isi=''){const n=nTL(L),t=[n.belum&&n.belum+' belum diputuskan',n.proses&&n.proses+' sedang dikerjakan',n.jelas&&n.jelas+' sudah dijelaskan',n.selesai&&n.selesai+' selesai'].filter(Boolean).join(', ');
 return `<div class="card" id="kkSimpul" style="margin-top:16px"><h3>${judul}</h3>${kosong?`<p style="margin-top:0">${kosong}</p>`:''}${L.length?`<p style="margin-top:0">${L.length} koreksi: ${t}.</p>${tabelTL(L)}`:''}${isi}</div>`}
const PILIH=()=>{const m=B.mSelC(),P=B.posBC(m),r=P.find(z=>z.k===ST.bvc)||P.find(z=>z.st==='Beda'&&z.k!=='net')||null;return {m,P,r}};
const palsu=s=>SS().pid!=='contoh'&&s&&(!window.SptMasa.teksBpe(s.bpe)||window.SptMasa.contohBpe(s.bpe));
/* transaksi di buku yang membentuk angka satu pajak di satu masa */
const trBuku=(k,m)=>k==='bp'?window.__dokPajak('hak').filter(x=>blnTgl(x)===m).map(x=>({t:x.tgl,v:x.vch||x.no||'',ket:[x.mitra&&x.mitra!=='–'?x.mitra:'',x.ket].filter(Boolean).join(' · '),n:x.pphPel})):/^(ppn[KM]|pph21|unif\d\d)$/.test(k)?window.__trPos(k.replace('unif','pot').toLowerCase(),m).filter(q=>!q.belum&&Math.abs(q.v)>=.5).map(q=>({t:q.x.tgl,v:q.x.vch||q.x.no||'',ket:[q.x.mitra&&q.x.mitra!=='–'?q.x.mitra:'',q.x.ket].filter(Boolean).join(' · '),n:q.v})):[];
function kartuTelusur(r,m,angka=''){const nT=trBuku(r.k,m).length;const j=sptPos(r.k),s=j&&SPT.find(z=>z.jenis===j&&z.masa===m);
 const beda=r.c!=null&&Math.abs(r.d)>batas();
 return `<div class="card" id="ccTelusur" style="margin-top:16px"><h3>Telusur ${esc(r.n)} · ${BLNL[m-1]} ${Y} ${pillU(r)}</h3>${angka}${r.luput?`<p class="note" style="margin:0 0 12px">${esc(ketLuput(r))}${r.c!=null&&Math.abs(r.d+r.luput)<=batas()?' Angka di SPT sama dengan yang seharusnya, jadi tinggal dibuatkan jurnalnya.':''} ${tombolLuput(r)}</p>`:''}
 ${r.c==null?r.sebab?`<p style="margin-top:0">${esc(r.sebab)}. Di buku ada Rp${rpS(r.b)}.</p>${tombolDok(r)}${bagianTL(barisTL(r))}`:`<p class="hint">${r.b?'Belum ada angka dari Coretax untuk masa ini.':'Tidak ada di masa ini.'}</p>${bagianTL(barisTL(r))}`:r.luput&&!beda?bagianTL(barisTL(r)):`<p style="margin-top:0">${beda?kalimat(r):`Buku dan Coretax sama${Math.abs(r.d)>=1?`, selisih Rp${rp(Math.abs(r.d))} masih dalam batas`:''}.`}${ketDasar(r)}</p>${bagianSebab(r,m)}${bagianTL(barisTL(r))}`}
 ${j||nT?`<div class="acts" style="justify-content:flex-start;margin-top:14px">${nT?`<button type="button" class="btn s o" data-cc="isi">Lihat ${nT} transaksi di buku</button>`:''}${j?`<button type="button" class="btn s o" data-cc="spt" data-j="${j}">${s?'Buka SPT atau buat pembetulan':'Buka SPT Masa'}</button>`:''}</div>`:''}</div>`}
/* luput: menurut Hak & kewajiban pajaknya seharusnya ada, tetapi belum dijurnal. Tetap ketahuan walaupun buku dan SPT sama-sama kosong.
   hasil uji lainnya: cocok, beda, belum bisa diuji (dokumennya belum ada), dijelaskan. Dihitung dari posBC, jadi sama dengan kartu telusur */
const HU={luput:['Belum dijurnal','p-bad'],cocok:['Cocok','p-ok'],beda:['Beda','p-bad'],belum:['Belum bisa diuji','p-warn'],jelas:['Sudah dijelaskan','p-info'],nanti:['Belum waktunya','p-mute'],tidak:['–','']};
const PENDEK={luput:'Luput',cocok:'Cocok',beda:'Beda',belum:'Belum',jelas:'Dijelaskan',nanti:'Nanti'};
const pillU=z=>z.h==='tidak'?'<span class="hint">–</span>':pill(...HU[z.h]);
const DASAR=k=>({ppnK:'pered',ppnM:'dppm',pph21:'gaji'})[k]||(/^unif/.test(k)?'jasa'+pasalDari(k):'');
const NDS={pered:'DPP penyerahan',dppm:'DPP masukan',gaji:'Penghasilan bruto'};
const HKJ=k=>({ppnK:['PPN keluaran'],pph21:['PPh 21'],unif23:['PPh 23'],unif42:['PPh 4(2)'],unif22:['PPh 22'],unif26:['PPh 26'],bp:['PPh 23 dipotong pelanggan','PPh 22 dipungut pihak lain','PPh dipotong pihak lain']})[k]||[];
function ujiMasa(m,EQ=SIM.ekual(),HK=window.__hkMasa(mulaiU(),ST.per)){const P0=B.posBC(m);['22','26'].forEach(c=>{if(!P0.some(z=>z.k==='unif'+c)&&HK.ambil('PPh '+c,m).belum>batas())P0.splice(P0.findIndex(z=>z.k==='pph25'),0,{k:'unif'+c,g:'Kewajiban',n:'PPh '+c+' dipotong',b:0,c:null,d:null,st:'Tidak ada',src:'SPT Masa PPh Unifikasi · PPh '+c})});
 return P0.map(z=>{const j=sptPos(z.k),s=j&&SPT.find(q=>q.jenis===j&&q.masa===m),h=CC.hasilUji({b:z.b,c:z.c,st:z.st,perlu:!!s||(!!j&&!/^unif/.test(z.k)&&window.__adaObjek(j,m)),berakhir:SIM.HARI>SIM.D(m,SIM.lastDay(m))}),due=j==='SPT Masa PPN'?dueEnd(m):due20(m);
 const sebab=h!=='belum'?'':z.k==='bp'?'Daftar bukti potong yang diterima belum diunggah':!j?'Setoran '+(z.k==='final'?'PPh final':'PPh 25')+' belum dicatat':s?'Angkanya belum diisi di '+j:j+' belum diunggah'+(SIM.HARI<=due?', batas lapor '+fd(due):'');
 const q=z.c==null?null:EQ.find(p=>p.k===DASAR(z.k)),c=q&&q.cells[m-1];const o=HKJ(z.k).map(p=>HK.ambil(p,m)),lp=R(jml(o,x=>x.belum)),kosong=jml(o,x=>x.kosong);return {...z,m,j,h:lp>batas()&&h!=='beda'?'luput':h,h0:h,luput:lp>batas()?lp:0,kosong,hpj:(HKJ(z.k).find(p=>HK.ambil(p,m).belum)||HKJ(z.k)[0]||''),sebab,dj:!!c&&c.st==='DIJELASKAN',dasar:c&&c.st==='TELUSURI'?{k:q.k,d:c.d}:null}})}
const mulaiU=()=>Math.min(SIM.masaPertama(),ST.per);
const ujiTahun=()=>{const EQ=SIM.ekual(),HK=window.__hkMasa(mulaiU(),ST.per),L=[];for(let m=mulaiU();m<=ST.per;m++)L.push(...ujiMasa(m,EQ,HK));return L};
const tombolLuput=z=>`<button type="button" class="btn s" data-hkb="${esc(z.hpj)}|${z.m}">Lihat transaksinya</button>`;
const ketLuput=z=>`${z.g==='Hak'?'Pajak yang dipotong pihak lain seharusnya ada':'Pajak seharusnya ada'} Rp${rpS(z.b+z.luput)}, di buku baru Rp${rpS(z.b)}.${z.c===0?' Di SPT juga nol.':''}`;
const tombolDok=z=>z.k==='bp'?'<a class="btn s o" href="#bupot-pelanggan">Unggah daftar</a>':z.j?`<button type="button" class="btn s o" data-mna="lapor" data-n="${z.j}" data-m="${z.m}">Unggah SPT</button>`:`<button type="button" class="btn s o" data-mna="setor" data-n="${z.k==='final'?'PPh final 0,5%':'PPh 25'}" data-m="${z.m}" data-v="${R(z.b)}">Catat setoran</button>`;
const ketDasar=z=>z.dasar?`<br><small class="hint">${NDS[z.dasar.k]||'DPP'} beda Rp${rpS(z.dasar.d)}. <button type="button" class="tlk" data-cc="dasar" data-id="${z.dasar.k}|${z.m}" style="border:0;background:none;padding:0;font:inherit;cursor:pointer">Lihat</button></small>`:'';
function tabelUji(L,m0){const grup=(g,t)=>{const K=[...new Map(L.filter(z=>z.g===g).map(z=>[z.k,z.n]))];return `<tr class="mnG"><th colspan="15" scope="colgroup">${t}</th></tr>`+K.map(([k,n])=>{const Z=L.filter(z=>z.k===k),d=Z.filter(z=>z.h==='beda'),lp=Z.filter(z=>z.luput);return `<tr><th scope="row">${esc(NPD[k]||n)}</th>${BLNL.map((b,i)=>{const z=Z.find(q=>q.m===i+1);return `<td${i+1===m0?' class="kini"':''}>${z&&z.h!=='tidak'?`<button type="button" class="pill ${HU[z.h][1]}" data-bv="${i+1}|${k}" aria-label="${esc(z.n+' '+b+': '+HU[z.h][0]+(z.h==='beda'?', selisih '+rpS(z.d):z.h==='luput'?', Rp'+rpS(z.luput):''))}">${PENDEK[z.h]}</button>`:'<span class="hint">–</span>'}</td>`}).join('')}<td class="r"><b>${d.length?rpS(jml(d,z=>z.d)):'–'}</b></td><td class="r"><b>${lp.length?rpS(jml(lp,z=>z.luput)):'–'}</b></td></tr>`}).join('')};
 return `<div class="scroll"><table class="mnT"><thead><tr><th>Pajak</th>${BLN.map((b,i)=>`<th${i+1===m0?' class="kini"':''}>${b}</th>`).join('')}<th class="r">Selisih</th><th class="r">Belum dijurnal</th></tr></thead><tbody>${grup('Kewajiban','Kewajiban: pajak yang harus dibayar')}${grup('Hak','Hak: pajak yang bisa dikreditkan')}</tbody></table></div>`}
const NPD={ppnM:'PPN masukan',pph25:'PPh 25',bp:'Dipotong pihak lain'};
/* dokumen yang belum ada; satu dokumen cukup satu baris, walaupun menahan beberapa pajak */
function beres(L){const T=[],G=new Map();
 L.filter(z=>z.h0==='belum').forEach(z=>{const k=z.m+'|'+z.sebab,g=G.get(k);if(g)g.N.push(z);else G.set(k,{N:[z]})});
 G.forEach(({N})=>T.push({m:N[0].m,t:N.map(z=>NPD[z.k]||z.n).join(', '),ket:N[0].sebab+'.',btn:tombolDok(N[0])}));return T.sort((a,b)=>a.m-b.m)}
/* Uji kewajiban tidak punya halaman sendiri: hasilnya tampil di Ringkasan KKP, telusurnya di halaman KKP pajak yang bersangkutan (addon-kkp.js) */
const POSHAL={'kkp-ppn':['ppnK','ppnM','net'],'kkp-21':['pph21'],'kkp-23':['unif23'],'kkp-42':['unif42']},halPos=k=>Object.keys(POSHAL).find(h=>POSHAL[h].includes(k))||'';
/* atas = hasil uji setahun, bawah = yang harus dibereskan. m0 = masa yang ditandai (0 = tidak ada), mA = masa untuk rincian per akun */
function ujiKkp(m0,mA){const L=ujiTahun().filter(z=>z.k!=='net'),n=h=>L.filter(z=>z.h===h).length,U=SS().drafts.filter(d=>d.src===CC.SUMBER),T=beres(L),BB=barisBadan(),TL=[...semuaTL(L),...(BB&&BB.st?[BB]:[])],HKp=window.__hkMasa(mulaiU(),ST.per),kosong=jml(L,z=>z.kosong),nobpe=SPT.filter(s=>s.masa>=mulaiU()&&s.masa<=ST.per&&palsu(s)).sort((a,b)=>a.masa-b.masa).map(s=>s.jenis+' '+BLNL[s.masa-1]);
 return {atas:`<div class="grid ujiK">${kpi('warn','c4','Belum dijurnal',n('luput'),n('luput')?'Rp'+rpS(jml(L,z=>z.luput)):'tidak ada')}${kpi('check','c2','Cocok',n('cocok'),'buku sama dengan Coretax')}${kpi('warn','c4','Beda',n('beda'),n('beda')?'perlu ditelusuri':'tidak ada')}${kpi('clock','c3','Belum bisa diuji',n('belum'),n('belum')?'dokumennya belum ada':'dokumen lengkap')}${kpi('chat','c1','Sudah dijelaskan',n('jelas'),'selisihnya wajar')}</div>
 ${U.length?`<p class="note i" style="margin-top:16px">${U.length} usulan koreksi menunggu persetujuan. <a href="#verifikasi">Buka Kotak verifikasi</a></p>`:''}
 ${kosong?`<p class="note" style="margin:16px 0 0">${kosong} transaksi PPh 21 belum bisa dihitung karena data pegawainya belum ada, jadi hasil uji PPh 21 belum lengkap. <a href="#perkiraan-pajak">Isi data pegawai</a></p>`:''}${window.__hkCatatan(HKp.tanya)}
 ${nobpe.length?`<p class="note w" style="margin:16px 0 0">${esc(nobpe.slice(0,6).join(', '))}${nobpe.length>6?` dan ${nobpe.length-6} lainnya`:''} belum punya nomor BPE yang benar, jadi angka Coretax-nya belum terbukti. Lengkapi di <a href="#spt-masa">SPT Masa</a>.</p>`:''}
 <div class="card" id="kkUji" style="margin-top:16px"><h3>Hasil uji per bulan, ${Y}</h3><p class="hint" style="margin-top:0">Klik satu kotak untuk membuka rincian dan penyebabnya. "Luput" berarti pajaknya seharusnya ada tetapi belum dijurnal. Tanda – berarti memang tidak ada.</p>${tabelUji(L,m0)}<div class="acts" style="justify-content:flex-start;margin-top:12px"><button type="button" class="btn s o" data-un="xlsx" data-hal="buku-vs-coretax">Unduh hasil uji (Excel)</button><button type="button" class="btn s o" data-un="pdf" data-hal="buku-vs-coretax">Unduh hasil uji (PDF)</button></div></div>`,
 bawah:`${kartuTL(TL,'Kesimpulan dan tindak lanjut '+Y,TL.length?'':n('belum')?'Belum ada koreksi dari bulan yang sudah bisa diuji.':'Tidak ada koreksi. Angka SPT sesuai dengan pembukuan.')}
 <div class="card ujiB" id="kkBeres" style="margin-top:16px"><h3>Dokumen yang belum ada <span class="m">${T.length}</span></h3>${T.length?tbl(['Masa','Pajak','Keterangan',''],T.map(t=>`<tr><td>${BLNL[t.m-1]}</td><td><b>${esc(t.t)}</b></td><td>${esc(t.ket)}</td><td>${t.btn}</td></tr>`),'stack'):'<p class="hint">Tidak ada.</p>'}
 <form id="ccBatas" class="ccBatas" novalidate><label for="ccBatasIn">Dianggap sama bila selisihnya paling banyak Rp</label><input id="ccBatasIn" name="v" inputmode="numeric" value="${batas()}"${boleh('company:update')?'':' disabled'}>${boleh('company:update')?'<button class="btn s o">Simpan batas</button>':''}</form></div>
 <details class="card" style="margin-top:16px" id="ccAkun"${ST.ccAkun?' open':''}><summary style="cursor:pointer;font-weight:700">Rincian per akun, masa ${BLNL[mA-1]}</summary>${ST.ccAkun?window.__kartuBC(mA):''}</details>
 <p class="hint" style="margin-top:12px">Aplikasi ini tidak terhubung ke Coretax. Angka Coretax berasal dari SPT yang diunggah atau dicatat, setoran, dan daftar yang diunggah.</p>`}}
/* kartu telusur satu pos. Di halaman pajak: pos yang diklik, kalau tidak ada maka yang beda. Di Ringkasan (hal kosong): hanya pos yang tidak punya halaman KKP */
function kartuUji(hal,m){if(!m)m=Math.max(mulaiU(),B.mSelC());const ds=DS(),Z=ujiMasa(m).filter(z=>halPos(z.k)===hal&&(z.h!=='tidak'||barisTL(z,ds).st)),z=Z.find(z=>z.k===ST.bvc)||(hal?Z.find(z=>z.h==='beda'&&z.k!=='net')||Z.find(z=>z.k!=='net'&&barisTL(z,ds).st):null);if(!z)return '';
 ST.kmc=m;ST.bvc=z.k;return kartuTelusur(z,m,hal?'':`<div class="rows" style="margin-bottom:12px"><div><span>Menurut buku</span><b>${rpS(z.b)}</b></div><div><span>Menurut Coretax</span><b>${z.c==null?'–':rpS(z.c)}</b></div>${z.d==null?'':`<div><span>Selisih</span><b>${rpS(z.d)}</b></div>`}</div>`)}
window.__uji={tl:{daftar:daftarTL,kartu:kartuTL,bagian:bagianTL,badan:barisBadan,bukti:(a,b)=>{const EQ=SIM.ekual(),HK=window.__hkMasa(mulaiU(),ST.per),L=[];for(let m=a;m<=b;m++)if(ujiMasa(m,EQ,HK).some(z=>z.k==='bp'&&z.h0==='belum'))L.push(m);return L},sumber:g=>{BD=g},dasar:g=>{DS=g}},hal:halPos,kkp:ujiKkp,kartu:kartuUji};
window.__ujiUnduh=()=>{const L=ujiTahun().filter(z=>z.k!=='net'&&!['tidak','nanti'].includes(z.h)),bag=(h,t)=>{const Z=L.filter(z=>z.h===h);return Z.length?[{g:'hd',s:[t+' ('+Z.length+')']},...Z.map(z=>{const lp=z.luput?'Belum dijurnal Rp'+rpS(z.luput)+'. ':'';const o=recJelas(z.m,z.k),q=typeof o==='string'?o:o?[o.kat,o.teks].filter(Boolean).join('. '):'';return {s:[BLN[z.m-1],z.n,z.k==='net'?'':z.kosong&&!z.b&&!z.luput?'belum dihitung':R(z.b+z.luput),R(z.b),z.c==null?'':R(z.c),z.d==null?'':R(z.d),lp+(z.h0==='belum'?z.sebab:h==='jelas'?q:h==='beda'?kalimat(z):z.dasar?(NDS[z.dasar.k]||'DPP')+' beda Rp'+rpS(z.dasar.d):'')+(t=>t&&t.putusan!=='jelas'?' Keputusan: '+CC.PUTUSAN[t.putusan]+(t.siapa?', '+t.siapa:'')+'.':'')(recTL(z.m,z.k))]}})]:[]};
 return {nama:'Uji kewajiban pajak',judul:'Uji Kewajiban Perpajakan: Pembukuan dan Coretax',periode:'Masa '+BLNL[mulaiU()-1]+' s.d. '+BLNL[ST.per-1]+' '+Y,berkas:'Uji kewajiban perpajakan '+Y,lebar:1,kosong:!L.length,kolom:[{t:'Masa',p:1},{t:'Pajak'},{t:'Seharusnya',r:1},{t:'Menurut buku',r:1},{t:'Menurut Coretax',r:1},{t:'Selisih',r:1},{t:'Keterangan'}],baris:[...bag('luput','A. Belum dijurnal'),...bag('beda','B. Beda'),...bag('belum','C. Belum bisa diuji'),...bag('jelas','D. Sudah dijelaskan'),...bag('cocok','E. Cocok')]}};

/* ---------- tindakan ---------- */
function bukaKoreksi(s,k){const asal=docs.find(x=>x.id===s.d.id);if(!asal){toast('Transaksinya tidak ditemukan');return}
 if(usulan(s.d.id)){toast('Usulan koreksi untuk transaksi ini sudah ada di Kotak verifikasi');return}
 let jl;try{CoreLS.harus('transaction:create');jl=CC.koreksi(posDok(k),{dpp:s.d.dpp,pajak:s.d.v,J:asal.J},{dpp:s.r.dpp,pajak:s.r.v},pasalDari(k))}catch(e){toast(e.message);return}
 let t=asal.tgl;if(kunciAk()&&t<=kunciAk())t=addD(kunciAk(),1);if(t>POS){toast('Bulan ini sudah dikunci sampai akhir periode. Buka kuncinya atau jelaskan selisihnya');return}
 const pindah=mon(t)!==s.d.m||t.slice(0,4)!==asal.tgl.slice(0,4);
 if(pindah&&!window.__dua(BLNL[s.d.m-1]+' sudah dikunci, jadi koreksinya masuk '+BLNL[mon(t)-1]+'. Selisih '+BLNL[s.d.m-1]+' tetap ada dan perlu dijelaskan. Lanjutkan?'))return;
 ST.edit=null;ST.editRoute=null;ST.mode='akuntan';ST.jkRef=asal.id;
 ST.jkIsi={ref:asal.id,tgl:t,no:asal.no&&asal.no!==asal.vch?asal.no:'',ket:`Menyesuaikan ${asal.no||asal.vch||'transaksi'} dengan ${posDok(k)==='pph'?'bukti potong':'faktur'} ${s.r.no||'di Coretax'}`,pj:posDok(k)==='pph'?JKP[2]:JKP[1],bvc:s.d.m+'|'+k,jl};location.hash='koreksi'}
V.addEventListener('click',e=>{const b=e.target.closest('[data-cc]');if(!b)return;const {m,r}=PILIH(),a=b.dataset.cc;
 if(a==='koreksi'&&r){const s=KASUS[+b.dataset.i];if(s&&s.d&&s.r)bukaKoreksi(s,r.k)}
 if(a==='spt')window.__bukaSpt(b.dataset.j,m);
 if(a==='dasar'){ST.eq=b.dataset.id;location.hash='ekualisasi'}
 if(a==='isi'&&r)window.__tlOpen({k:'vchs',t:r.n+' menurut buku · '+BLNL[m-1]+' '+Y,rows:trBuku(r.k,m),kol:'>Pajak'})});
/* simpan keputusan. jl = catatan baru untuk cocok.jelas, tidak diisi bila tidak berubah */
function tulisTL(m,k,tl,jl,pesan){const C=B.CK(),id=m+'|'+k;C.tl={...(C.tl||{}),[id]:tl};if(jl){C.jelas={...(C.jelas||{}),[id]:jl};if(C.note&&C.note[id]!=null){C.note={...C.note};delete C.note[id]}}
 logAct(pesan+' di KKP',[(k==='badan'?'PPh Badan':NPD[k]||(ujiMasa(m).find(z=>z.k===k)||{}).n||k)+(m?' '+BLNL[m-1]:' '+Y),tl.putusan&&CC.PUTUSAN[tl.putusan],tl.sebab].filter(Boolean).join(' · '));SIM.commit();rerender();toast(pesan)}
const jelasAktif=(m,k)=>{const q=k==='badan'?null:recJelas(m,k);return q&&(typeof q==='string'||q.teks)?q:null};
V.addEventListener('submit',e=>{const f=e.target;if(f.id!=='ccTL'&&f.id!=='ccBatas')return;e.preventDefault();e.stopPropagation();
 if(f.id==='ccBatas'){let v;try{CoreLS.harus('company:update');v=CC.periksaAmbang(f.elements.v.value.replace(/[.\s]/g,''))}catch(x){toast(x.message);return}const dulu=batas();if(v===dulu){toast('Batasnya tidak berubah');return}SS().setup.ambangPajak=v;logAct('Mengubah batas selisih pajak','Rp'+rp(dulu)+' menjadi Rp'+rp(v));SIM.commit();rerender();toast('Batas selisih disimpan');return}
 const m=+f.dataset.m,k=f.dataset.k,g=n=>f.elements[n]?f.elements[n].value:'',b=cariTL(m,k),siapa={oleh:CoreLS.akun.nama,waktu:waktu()};let tl,jl=null;
 try{CoreLS.harus('tax:update');if(!b||!b.ada)throw new Error('Selisihnya sudah tidak ada.');tl=CC.putuskan((B.CK().tl||{})[m+'|'+k],{putusan:g('putusan'),sebab:g('sebab'),siapa:g('siapa'),batas:g('batas'),selisih:b.v,...siapa});
  if(tl.putusan==='jelas'&&k!=='badan'&&!b.dpp)jl=CC.jelaskan(recJelas(m,k),{kat:g('kat'),teks:g('sebab'),selisih:ujiMasa(m).find(z=>z.k===k).d,...siapa});else if(jelasAktif(m,k))jl=CC.cabut(jelasAktif(m,k),siapa)}catch(x){toast(x.message);return}
 tulisTL(m,k,tl,jl,'Tindak lanjut disimpan')},true);
V.addEventListener('change',e=>{const f=e.target.name==='putusan'&&e.target.closest('#ccTL');if(!f)return;const j=e.target.value==='jelas';f.querySelectorAll('[data-tlj]').forEach(x=>{x.hidden=!j});f.querySelectorAll('[data-tlk]').forEach(x=>{x.hidden=j})});
V.addEventListener('click',e=>{const b=e.target.closest('[data-tlb],[data-tlx]');if(!b)return;const [m,k]=(b.dataset.tlb||b.dataset.tlx).split('|');
 if(b.dataset.tlb){if(k!=='badan'){window.__telusur(+m,k,'tlBagian');return}if(location.hash!=='#kkp-badan')location.hash='kkp-badan';setTimeout(()=>{const t=document.getElementById('tlBagian');if(t)t.scrollIntoView({block:'center',behavior:'smooth'})},150);return}
 try{CoreLS.harus('tax:update')}catch(x){toast(x.message);return}if(!window.__dua('Batalkan keputusan ini?'))return;const s={oleh:CoreLS.akun.nama,waktu:waktu()},j=jelasAktif(+m,k);tulisTL(+m,k,CC.batalkan((B.CK().tl||{})[m+'|'+k],s),j?CC.cabut(j,s):null,'Keputusan dibatalkan')});
/* daftar yang diunggah dari layar ini masuk ke masa yang sedang dibuka */
V.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.ckUp&&e.target.closest('#ccTelusur'))ST.km=B.mSelC()},true);
V.addEventListener('toggle',e=>{if(e.target.id!=='ccAkun'||e.target.open===!!ST.ccAkun)return;ST.ccAkun=e.target.open;if(ST.ccAkun)rerender()},true);
const css=document.createElement('style');css.textContent='#tlBagian [hidden]{display:none}#tlBagian h4 .pill{margin-left:6px}.tlT .pill,.tlT .btn{white-space:nowrap}@media(min-width:601px){.tlT{font-size:13px}.tlT td:nth-child(4){min-width:170px}}.ujiK{grid-template-columns:repeat(auto-fit,minmax(168px,1fr))}.ujiK .kpi{gap:10px;padding:14px}.ujiK .kpi .ic{width:40px;height:40px}.ujiK .btn{white-space:nowrap}#ccTelusur{scroll-margin-top:125px}.ujiB .pill,.ujiB .btn{white-space:nowrap}#ccTelusur h3{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ccPilih{background:var(--bg2,#f1f5f9)}.ccBatas{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;font-size:14px}.ccBatas input{width:110px;min-height:38px;border:1px solid var(--line);border-radius:10px;padding:0 10px;background:var(--card);color:var(--ink);font:inherit;text-align:right}#ccAkun>.card{box-shadow:none;border:0;padding:0}';document.head.appendChild(css);
})();
