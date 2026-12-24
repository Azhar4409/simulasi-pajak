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
window.__berfaktur=x=>x.ppn>0&&(B.mitraNo(x.mitra).length===16||(x.jenis==='Lain'&&!!CC.kode(x.nfp)));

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
 if(k==='ppnK')return {D:window.__dokPajak('ppnK').filter(window.__berfaktur),R:C.fk,o:OFM,up:'fk'};
 if(k==='ppnM')return {D:window.__dokPajak('ppnM').filter(x=>x.ppn>0),R:C.fm.filter(r=>!r.ign),o:OFM,up:'fm'};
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
 if(s.jenis==='coretax'&&k==='ppnM'&&boleh('transaction:create'))L.push('<a class="btn s o" href="#jual">Catat pembelian</a>');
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
function kalimat(r){const d=r.d,hak=r.g==='Hak',a='Rp'+rp(Math.abs(d));if(r.k==='pph25')return d>0?`Angsuran yang disetor kurang ${a}.`:`Angsuran yang disetor lebih ${a}.`;
 if(r.k==='net')return `PPN kurang bayar menurut buku ${d>0?'lebih besar':'lebih kecil'} ${a} dari SPT.`;
 return hak?(d>0?`Buku mengakui ${a} lebih banyak dari Coretax. Kelebihannya belum tentu bisa dikreditkan.`:`Ada ${a} di Coretax yang belum diakui di buku.`):(d>0?`Pajak di buku lebih besar ${a} dari yang dilaporkan. Ada kemungkinan kurang lapor.`:`Pajak yang dilaporkan lebih besar ${a} dari buku.`)}
function bagianSebab(r,m){KASUS=[];const A=analisa(r,m);
 if(!A){const t={net:'Selisih ini gabungan PPN keluaran dan PPN masukan. Telusuri dua pos itu.',pph21:'Baru bisa dibandingkan per total. Periksa penghasilan pegawai di <a href="#bukti-potong">Pemotongan & bukti potong</a>.',pph25:'Buku memakai angsuran di profil, Coretax memakai setoran masa ini. Catat setoran di <a href="#bayar">Bayar pajak</a>.'}[r.k];return `<p class="hint">${t||''}</p>`}
 KASUS=A.sebab;
 if(!A.adaDaftar)return `${A.mungkin.length?`<p class="note i">Selisihnya tepat sama dengan ${A.mungkin.map(d=>`<b>${esc(d.mitra&&d.mitra!=='–'?d.mitra:d.x.no||d.x.vch||'')}</b> ${fds(d.tgl)} Rp${rp(d.v)}`).join(' + ')}. Kemungkinan itu yang belum dilaporkan. Unggah daftarnya untuk memastikan.</p>`:`<p class="note" style="margin-top:0">${NDAF[A.up][0].toUpperCase()+NDAF[A.up].slice(1)} masa ini belum diunggah, jadi transaksi penyebabnya belum bisa ditunjukkan.</p>`}<div class="acts" style="justify-content:flex-start">${unggah(A.up,'Unggah '+NDAF[A.up])}</div>`;
 const pos=posDok(r.k),besar=A.sebab.filter(s=>s.jenis!=='nomor'),nol=A.sebab.filter(s=>s.jenis==='nomor');
 const tr=s=>{const i=A.sebab.indexOf(s);return `<tr><td><b>${s.judul}</b><br><small class="hint">${CC.saran(s,pos)}</small></td><td>${isiSebab(s)}</td><td class="r">${s.d&&!(s.jenis==='masa'&&s.efek<0)?rp(s.d.v):s.jenis==='induk'?rpS(s.tanpaDokumen):'–'}</td><td class="r">${s.r&&!(s.jenis==='masa'&&s.efek>0)?rp(s.r.v):s.jenis==='induk'?rpS(s.diSpt):'–'}</td><td class="r"><b>${rpS(s.efek)}</b></td><td>${aksi(s,r.k,i)}</td></tr>`};
 return `<p class="hint" style="margin-top:0">${A.sama} dokumen sama persis.${A.sebab.length?'':' Tidak ada dokumen yang berbeda.'}</p>${A.sebab.length?tbl(['Penyebab dan saran','Dokumen','>Buku','>Coretax','>Pengaruh','Tindakan'],[...besar.map(tr),...nol.map(tr),...(A.sisa?[`<tr><td>Pembulatan</td><td></td><td></td><td></td><td class="r">${rpS(A.sisa)}</td><td></td></tr>`]:[]),`<tr class="tot"><td>Jumlah selisih</td><td></td><td class="r">${rpS(r.b)}</td><td class="r">${rpS(r.c)}</td><td class="r">${rpS(r.d)}</td><td></td></tr>`],'stack'):''}
 <div class="acts" style="justify-content:flex-start;margin-top:10px">${unggah(A.up,'Unggah ulang '+NDAF[A.up])}${r.k==='ppnM'?'<a class="btn s o" href="#faktur-masukan">Semua faktur masukan</a>':''}</div>`}
const recJelas=(m,k)=>{const C=B.CK();return (C.jelas||{})[m+'|'+k]||(C.note||{})[m+'|'+k]};
function bagianJelas(r,m){if(r.k==='net'||r.c==null)return '';const q=recJelas(m,r.k),o=typeof q==='object'&&q?q:{teks:q||''},H=o.riwayat||[],ub=boleh('tax:update'),perlu=r.st==='Beda'||r.st==='Dijelaskan';if(!perlu&&!H.length&&!o.teks)return '';
 return `<h4 style="margin:18px 0 6px">Penjelasan selisih</h4>${o.teks?`<p class="note ${r.st==='Dijelaskan'?'i':''}" style="margin-top:0">${o.kat?'<b>'+esc(o.kat)+'.</b> ':''}${esc(o.teks)}${o.oleh?`<br><small>${esc(o.oleh)}, ${esc(o.waktu)}</small>`:''}${r.basi?`<br><b>${Number.isFinite(o.selisih)?`Penjelasan ini untuk selisih ${rpS(o.selisih)}. Sekarang selisihnya ${rpS(r.d)}, jadi perlu dijelaskan lagi.`:'Penjelasan lama ini belum mencatat nilai selisihnya. Simpan ulang bila masih berlaku.'}</b>`:''}</p>`:''}
 ${ub&&perlu?`<form id="ccJelas" novalidate><p class="hint" style="margin-top:0">Pakai ini bila selisihnya wajar dan tidak perlu dikoreksi. Angka di buku dan SPT tidak berubah.</p><div class="form"><label>Alasan<select name="kat"><option value="">Pilih alasan</option>${CC.KATEGORI.map(z=>`<option${r.basi&&o.kat===z?' selected':''}>${z}</option>`).join('')}</select></label><label>Penjelasan<input name="teks" maxlength="300" autocomplete="off" value="${r.basi?esc(o.teks):''}" placeholder="mis. faktur Agustus dikreditkan di masa September"></label></div><div class="acts" style="justify-content:flex-start;margin-top:10px"><button class="btn s">Simpan penjelasan</button>${o.teks?'<button type="button" class="btn s o" data-cc="cabut">Cabut penjelasan</button>':''}</div></form>`:''}
 ${H.length>1||(H.length&&!o.teks)?`<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Riwayat penjelasan (${H.length})</summary>${tbl(['Waktu','Oleh','Penjelasan','>Selisih'],H.slice().reverse().map(h=>`<tr><td>${esc(h.waktu||'–')}</td><td>${esc(h.oleh||'–')}</td><td>${h.cabut?'Penjelasan dicabut':esc([h.kat,h.teks].filter(Boolean).join('. '))}</td><td class="r">${Number.isFinite(h.selisih)?rpS(h.selisih):'–'}</td></tr>`),'stack')}</details>`:''}`}
const PILIH=()=>{const m=B.mSelC(),P=B.posBC(m),r=P.find(z=>z.k===ST.bvc)||P.find(z=>z.st==='Beda'&&z.k!=='net')||null;return {m,P,r}};
const palsu=s=>SS().pid!=='contoh'&&s&&(!window.SptMasa.teksBpe(s.bpe)||window.SptMasa.contohBpe(s.bpe));
function kartuTelusur(r,m){const j=sptPos(r.k),s=j&&SPT.find(z=>z.jenis===j&&z.masa===m);
 const beda=r.c!=null&&Math.abs(r.d)>batas();
 return `<div class="card" id="ccTelusur" style="margin-top:16px"><h3>${esc(r.n)} · ${BLNL[m-1]} ${Y} ${pill(r.st,CLS[r.st])}</h3>
 ${r.c==null?`<p class="hint">${r.b?'Belum ada angka dari Coretax untuk masa ini. Catat pelaporannya di SPT Masa dulu.':'Tidak ada di masa ini.'}</p>`:`<p style="margin-top:0">${beda?kalimat(r):`Buku dan Coretax sama${Math.abs(r.d)>=1?`, selisih Rp${rp(Math.abs(r.d))} masih dalam batas`:''}.`}</p>${bagianSebab(r,m)}${bagianJelas(r,m)}`}
 ${j?`<div class="acts" style="justify-content:flex-start;margin-top:14px"><button type="button" class="btn s o" data-cc="spt" data-j="${j}">${s?'Buka SPT atau buat pembetulan':'Buka SPT Masa'}</button></div>`:''}</div>`}
const WR={'Sama':'#16a34a','Beda':'#dc2626','Dijelaskan':'#2563eb','Belum lapor':'#f59e0b','Tidak ada':'#cbd5e1'};
PG['buku-vs-coretax']=()=>{const {m,P,r}=PILIH(),N=P.filter(z=>z.k!=='net'),n=s=>N.filter(z=>z.st===s).length,U=SS().drafts.filter(d=>d.src===CC.SUMBER);
 const TH=Array.from({length:ST.per},(_,i)=>B.posBC(i+1)),bed=TH.flatMap(L=>L.filter(z=>z.k!=='net'&&z.st==='Beda')).length;
 const nobpe=SPT.filter(s=>s.masa===m&&palsu(s)).map(s=>s.jenis);
 return ph('Pajak','Buku vs Coretax',`Pajak menurut buku dibandingkan dengan yang dilaporkan di Coretax, masa ${BLNL[m-1]} ${Y}. Yang berbeda ditelusuri sampai transaksinya.`,B.selMC())+
 `<div class="grid g4">${kpi('check','c2','Sama',n('Sama'),'jenis pajak')}${kpi('warn','c3','Beda',n('Beda'),bed?bed+' sepanjang tahun':'tidak ada sepanjang tahun')}${kpi('chat','c1','Dijelaskan',n('Dijelaskan'),'selisih yang sudah dijelaskan')}${kpi('clock','c4','Belum lapor',n('Belum lapor'),'belum ada angka Coretax')}</div>
 ${U.length?`<p class="note i" style="margin-top:16px">${U.length} usulan koreksi menunggu persetujuan. <a href="#verifikasi">Buka Kotak verifikasi</a></p>`:''}
 ${nobpe.length?`<p class="note w" style="margin-top:16px">${nobpe.map(esc).join(' dan ')} masa ini belum punya nomor BPE yang benar, jadi angka Coretax-nya belum terbukti. Lengkapi di <a href="#spt-masa">SPT Masa</a>.</p>`:''}
 <div class="card" style="margin-top:16px">${tbl(['Pajak','>Menurut buku','>Menurut Coretax','>Selisih','Status',''],P.map(z=>`<tr${r&&z.k===r.k?' class="ccPilih"':''}><td><b>${esc(z.n)}</b><br><small class="hint">${z.g==='Hasil'?'':z.g+' · '}${esc(z.src)}</small></td><td class="r">${rpS(z.b)}</td><td class="r">${z.c==null?'–':rpS(z.c)}</td><td class="r"${z.st==='Beda'?' style="color:var(--red);font-weight:700"':''}>${z.d==null?'–':rpS(z.d)}</td><td>${pill(z.st,CLS[z.st])}</td><td>${z.st==='Tidak ada'?'':`<button class="btn s o" type="button" data-bv="${m}|${z.k}">Telusuri</button>`}</td></tr>`),'stack')}
 <p class="hint">Selisih = buku dikurangi Coretax. Angka dalam kurung berarti Coretax lebih besar.</p>
 <form id="ccBatas" class="ccBatas" novalidate><label for="ccBatasIn">Dianggap sama bila selisihnya paling banyak Rp</label><input id="ccBatasIn" name="v" inputmode="numeric" value="${batas()}"${boleh('company:update')?'':' disabled'}>${boleh('company:update')?'<button class="btn s o">Simpan batas</button>':''}</form></div>
 ${r?kartuTelusur(r,m):''}
 <details class="card" style="margin-top:16px" id="ccAkun"${ST.ccAkun?' open':''}><summary style="cursor:pointer;font-weight:700">Rincian per akun</summary>${ST.ccAkun?window.__kartuBC(m):''}</details>
 <div class="card" style="margin-top:16px"><h3>Sepanjang tahun <span class="m">hijau sama · merah beda · biru dijelaskan · kuning belum lapor</span></h3><div class="scroll"><table class="bvg"><thead><tr><th>Pajak</th>${BLN.slice(0,ST.per).map(b=>`<th>${b}</th>`).join('')}</tr></thead><tbody>${P.map(z=>`<tr><td>${esc(z.n)}</td>${TH.map((L,i)=>{const q=L.find(w=>w.k===z.k)||{st:'Tidak ada'};const t=`${z.n} ${BLNL[i]}: ${q.st}${q.d?', selisih '+rpS(q.d):''}`;return `<td><button type="button" data-bv="${i+1}|${z.k}" title="${esc(t)}" aria-label="${esc(t)}" style="background:${WR[q.st]}"></button></td>`}).join('')}</tr>`).join('')}</tbody></table></div></div>
 <p class="hint" style="margin-top:12px">Aplikasi ini tidak terhubung ke Coretax. Angka Coretax berasal dari SPT yang dicatat di <a href="#spt-masa">SPT Masa</a> dan daftar yang diunggah.</p>`};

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
 if(a==='cabut'&&r)simpanJelas(m,r,lama=>CC.cabut(lama,{oleh:CoreLS.akun.nama,waktu:waktu()}),'Penjelasan dicabut')});
function simpanJelas(m,r,f,pesan){const C=B.CK(),k=m+'|'+r.k;let baru;try{CoreLS.harus('tax:update');baru=f(recJelas(m,r.k))}catch(e){toast(e.message);return}
 C.jelas={...(C.jelas||{}),[k]:baru};if(C.note&&C.note[k]!=null){C.note={...C.note};delete C.note[k]}
 logAct(pesan+' di Buku vs Coretax',[r.n+' '+BLNL[m-1],baru.teks].filter(Boolean).join(' · '));SIM.commit();rerender();toast(pesan)}
V.addEventListener('submit',e=>{const f=e.target;if(f.id!=='ccJelas'&&f.id!=='ccBatas')return;e.preventDefault();e.stopPropagation();
 if(f.id==='ccBatas'){let v;try{CoreLS.harus('company:update');v=CC.periksaAmbang(f.elements.v.value.replace(/[.\s]/g,''))}catch(x){toast(x.message);return}const dulu=batas();if(v===dulu){toast('Batasnya tidak berubah');return}SS().setup.ambangPajak=v;logAct('Mengubah batas selisih pajak','Rp'+rp(dulu)+' menjadi Rp'+rp(v));SIM.commit();rerender();toast('Batas selisih disimpan');return}
 const {m,r}=PILIH();if(r)simpanJelas(m,r,lama=>CC.jelaskan(lama,{kat:f.elements.kat.value,teks:f.elements.teks.value,selisih:r.d,oleh:CoreLS.akun.nama,waktu:waktu()}),'Penjelasan disimpan')},true);
/* daftar yang diunggah dari layar ini masuk ke masa yang sedang dibuka */
V.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.ckUp&&cur()==='buku-vs-coretax')ST.km=B.mSelC()},true);
V.addEventListener('toggle',e=>{if(e.target.id!=='ccAkun'||e.target.open===!!ST.ccAkun)return;ST.ccAkun=e.target.open;if(ST.ccAkun)rerender()},true);
V.addEventListener('click',e=>{if(e.target.closest('[data-bv]'))setTimeout(()=>{const t=document.getElementById('ccTelusur');if(t)t.scrollIntoView({block:'start',behavior:'smooth'})},60)});
const css=document.createElement('style');css.textContent='#ccTelusur{scroll-margin-top:90px}#ccTelusur h3{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ccPilih{background:var(--bg2,#f1f5f9)}.ccBatas{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;font-size:14px}.ccBatas input{width:110px;min-height:38px;border:1px solid var(--line);border-radius:10px;padding:0 10px;background:var(--card);color:var(--ink);font:inherit;text-align:right}#ccAkun>.card{box-shadow:none;border:0;padding:0}';document.head.appendChild(css);
})();
