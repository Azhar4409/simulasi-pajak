/* ===== Unggah rekap: klien yang punya rekap atau laporan, tanpa jurnal =====
   Pembacaan dan penyusunan jurnal di web/rekap.js. Yang tidak cocok ditampung di akun selisih; selama belum nol, laporan ditandai belum final. */
(()=>{
const RK=window.Rekap,IZ='transaction:create',CK=()=>window.__ckAkun;
const rpS=v=>v<0?'('+rp(-v)+')':rp(v);
const kerja=()=>ST.rk&&ST.rk.pid===SS().pid&&ST.rk.y===Y?ST.rk:null;
const milik=x=>x.src===RK.SUMBER&&String(x.tgl).slice(0,4)===String(Y);
const terkirim=()=>({D:SS().drafts.filter(milik),J:SS().docs.filter(milik)});
const selisih=()=>R(engine(POS).bal[RK.SELISIH]||0);
/* saldo awal yang sudah ada di aplikasi didahulukan dari saldo awal di rekap */
const awal=()=>Object.keys(SA).some(a=>Math.abs(SA[a])>=1)?a=>SA[a]||0:null;
const susun=W=>{const L=RK.beriKode(W.L.filter(b=>!b.x&&b.a),SS().coaKlien);return {L,...RK.susun(L,{tahun:Y,tgl:m=>cutOf(m),akhir:POS,saldo:awal()})}};

function olah(W){const S=W.sheets.filter(s=>W.pakai.has(s.nama)),lama=new Map((W.L||[]).map(b=>[b.key,b])),L=RK.gabung(S),G=SS().glMap||{},pk=new Set(),K=SS().coaKlien||{},nm={};
 Object.keys(K).forEach(k=>{if(G[k])nm[k[0]+'|'+K[k].n.toLowerCase()]=G[k]});
 W.L=L.map(b=>{const o=lama.get(b.key);if(o&&(o.m1||o.x)){if(o.a)pk.add(o.a);return {...b,a:o.a,x:o.x,m1:o.m1,cek:false,why:o.why}}
  const t=b.kode&&G[b.kode]||nm[b.kel+'|'+b.nama.toLowerCase()];if(t&&COA[t]){pk.add(t);return {...b,a:t,cek:false,why:'Dari COA Klien'}}
  if(!b.kel)return {...b,a:'',cek:false,why:'Jenis akunnya tidak jelas. Pilih akunnya'};const s=CK().sarankan({kode:b.kel+'999',nama:b.nama},pk);return {...b,...s,...(b.banyak?{cek:!!s.a,why:'Baris ini punya lebih dari satu angka. Pastikan nilainya benar'}:{})}})}
async function baca(f){const X=await loadXLSX(),csv=/\.(csv|txt)$/i.test(f.name),wb=csv?X.read((await f.text()).replace(/^\uFEFF/,''),{type:'string',raw:true}):X.read(await f.arrayBuffer(),{type:'array',cellDates:true});
 return wb.SheetNames.map(n=>RK.bacaSheet(n,X.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''}))).filter(Boolean)}

const NJ={bulanan:'per bulan',saldo:'saldo awal dan akhir',nilai:'satu angka per akun'};
const tot=b=>b.m?b.m.reduce((s,x)=>s+x,0):b.akhir!=null?b.akhir:b.awal||0;
const PIL=b=>b.x?['Tidak dipakai','p-mute']:!b.a?['Belum dipetakan','p-bad']:b.cek?['Perlu dicek','p-warn']:['Siap','p-ok'];
const baris=(b,i)=>`<tr data-rkr="${i}"><td>${b.kode?`<b>${esc(b.kode)}</b> `:''}${esc(b.nama)}</td><td class="r">${rpS(R(tot(b)))}</td><td>${b.x?'':`<input list="rkAkun" data-rkp="${i}" value="${b.a?esc(CK().teksA(b.a)):''}" placeholder="Ketik kode atau nama akun Coretax" aria-label="COA Coretax untuk ${esc(b.nama)}" autocomplete="off">${b.why?`<br><small class="hint">${esc(b.why)}</small>`:''}`}</td><td>${pill(...PIL(b))}</td><td><div class="acts" style="justify-content:flex-start">${!b.x&&b.a&&b.cek?`<button type="button" class="btn s" data-rkb="benar" data-i="${i}">Benar</button>`:''}<button type="button" class="btn s o" data-rkb="lewat" data-i="${i}">${b.x?'Pakai':'Lewati'}</button></div></td></tr>`;
function kirimKartu(W){const bl=W.L.filter(b=>!b.x&&!b.a).length,ck=W.L.filter(b=>!b.x&&b.a&&b.cek).length,H=susun(W),T=terkirim(),lk=H.jurnal.find(j=>locked(j.tgl)),lewat=W.L.some(b=>b.m&&b.m.some((x,m)=>x&&Y+'-'+String(m+1).padStart(2,'0')+'-01'>POS));
 const S=W.sheets.filter(s=>W.pakai.has(s.nama)&&s.laba!=null),lf=(S.find(s=>s.isi!=='neraca')||S[0]||{}).laba,bl2=lf!=null&&Math.abs(lf-H.laba)>=1000;
 const sebab=!H.jurnal.length?'Belum ada angka yang bisa dikirim.':bl?bl+' akun belum dipetakan. Pilih akunnya atau klik Lewati.':T.J.length?'Rekap tahun ini sudah disetujui. Hapus dulu '+T.J.length+' jurnal REKAP di Daftar transaksi, lalu kirim lagi.':lk?lockMsg():lewat?'Ada angka di bulan sesudah '+fd(POS)+'. Kosongkan dulu bulan itu di file.':'';
 return `<div class="card" id="rkKirim" style="margin-top:16px"><h3>3. Periksa lalu kirim</h3><div class="rows">${[['Pendapatan',H.pendapatan],['Biaya',H.biaya],['Laba hasil pembacaan',H.laba,1],...(lf!=null?[['Laba yang tertulis di file',R(lf)]]:[]),['Selisih yang harus dibenahi',H.selisih,1]].map(([t,v,b])=>`<div><span>${b?'<b>'+t+'</b>':t}</span><b>${rpS(v)}</b></div>`).join('')}</div>
 ${bl2?`<p class="note" style="margin-top:12px">Laba hasil pembacaan beda Rp${rpS(R(H.laba-lf))} dengan yang tertulis di file. Cek apakah ada baris jumlah yang ikut terbaca, akun yang salah kelompok, atau hitungan di file yang keliru.</p>`:''}
 ${!H.selisih?'<p class="note g" style="margin-top:12px">Laba rugi dan neraca di rekap cocok.</p>':`<p class="note" style="margin-top:12px">${H.adaNeraca?'Laba rugi dan neraca di rekap tidak cocok':'Rekap ini tidak punya saldo akhir kas, bank, piutang, utang, dan akun neraca lain'}. Rekap tetap bisa dikirim. Selisihnya ditampung di akun ${RK.SELISIH} dan laporan ditandai belum final.${H.selisihAwal?' Selisih saldo awal saja Rp'+rpS(H.selisihAwal)+'.':''}</p>`}
 ${ck?`<p class="hint">${ck} akun masih "Perlu dicek". Boleh dikirim, tetapi periksa dulu supaya tidak salah kelompok.</p>`:''}${T.D.length?`<p class="hint">${T.D.length} jurnal rekap yang masih di kotak verifikasi akan diganti.</p>`:''}${awal()?'<p class="hint">Saldo awal memakai yang sudah ada di aplikasi, bukan dari rekap.</p>':''}
 <div class="acts" style="justify-content:flex-start;margin-top:12px"><button type="button" class="btn" data-rkb="kirim"${sebab?' disabled':''}>Kirim ${H.jurnal.length} jurnal ke kotak verifikasi</button><button type="button" class="btn o" data-rkb="buang">Hapus file</button></div>${sebab?`<p class="hint">${esc(sebab)}</p>`:''}</div>`}
/* sesudah rekap disetujui: selisih dan akun yang perlu dirinci */
function benahi(){const T=terkirim();if(T.D.length&&!T.J.length)return `<div class="card" style="margin-bottom:16px"><h3>Rekap menunggu disetujui</h3><p style="margin:0 0 12px">${T.D.length} jurnal ada di kotak verifikasi.</p><a class="btn" href="#verifikasi">Buka kotak verifikasi</a></div>`;
 const s=selisih();if(!T.J.length&&!s)return '';const K=SS().coaKlien||{},P={};T.J.forEach(d=>(d.kl||[]).forEach(([k,a,n])=>{const q=P[k]||(P[k]={kode:k,nama:K[k]?K[k].n:an(a),a,n:0});q.n+=n}));const L=RK.periksa(Object.values(P));
 return `<div class="card" style="margin-bottom:16px"><h3>Yang harus dibenahi</h3>${s?`<p class="note" style="margin-top:0"><b>Selisih Rp${rpS(s)} di akun ${RK.SELISIH}.</b> ${T.J.some(d=>d.no==='REKAP-NERACA')?'Cari penyebabnya bersama klien, lalu buat jurnal penyesuaian yang memindahkannya ke akun yang benar.':'Minta saldo awal dan saldo akhir ke klien, lalu unggah ulang rekapnya.'} Laporan belum final sampai selisihnya nol.</p>`:'<p class="note g" style="margin-top:0">Selisih rekap sudah nol.</p>'}
 ${L.length?tbl(['Akun klien','>Nilai','Yang perlu dilakukan'],L.map(x=>`<tr><td><b>${esc(x.kode)}</b> ${esc(x.nama)}</td><td class="r">${rpS(Math.abs(x.n))}</td><td>${esc(x.sebab)}</td></tr>`),'stack'):''}
 <div class="acts" style="justify-content:flex-start;margin-top:12px"><a class="btn o" href="#jurnal">Buat jurnal penyesuaian</a><a class="btn o" href="#rekon-fiskal">Rekonsiliasi fiskal</a></div></div>`}
PG['upload-rekap']=()=>{const W=kerja(),b=window.__barMinta?window.__barMinta('upload-rekap'):'';
 return ph('Pembukuan › Tambah transaksi','Unggah rekap','Untuk klien yang punya rekap bulanan atau laporan keuangan, tetapi tidak punya jurnal.')+b+benahi()+
 (!CoreLS.boleh(IZ)?'<p class="note i">Peran Anda tidak bisa mengunggah rekap.</p>':`<div class="card"><h3>1. Unggah file rekap</h3><div class="grid g2" style="gap:16px"><div><p class="hint" style="margin-top:0">Excel atau CSV. Bisa rekap per bulan, laba rugi setahun, neraca, atau semuanya dalam satu file. Kode akun boleh tidak ada.</p><input type="file" id="rekapFile" accept=".xlsx,.xls,.csv" aria-label="Pilih file rekap"></div>
 <div><p class="hint" style="margin-top:0">Supaya selisihnya nol, minta juga saldo awal dan saldo akhir tiap akun.</p><button type="button" class="btn s o" data-in="minta" data-k="B">Unduh template rekap</button></div></div>
 ${W?`<h4 style="margin:16px 0 6px">${esc(W.file)}: sheet yang dipakai</h4>${W.sheets.map((s,i)=>`<label class="rkSheet"><input type="checkbox" data-rks="${i}"${W.pakai.has(s.nama)?' checked':''}> <span><b>${esc(s.nama)}</b> <small class="hint">${s.baris.length} akun, ${NJ[s.jenis]}${s.kas?'. Sepertinya mutasi kas atau bank, bukan rekap laba rugi':''}${s.beda?`. ${s.beda} baris jumlahnya beda dengan kolom Total`:''}</small></span></label>`).join('')}<p class="hint">Jangan pilih dua sheet yang isinya sama, supaya angkanya tidak dobel.</p>`:''}</div>
 ${W&&W.L.length?`<div class="card" style="margin-top:16px"><h3>2. Cocokkan akun <span class="m">${W.L.length} akun</span></h3><datalist id="rkAkun">${CK().pilihan().map(([,l])=>`<option value="${esc(l)}">`).join('')}</datalist><div id="rkTabel">${tbl(['Akun di rekap','>Nilai','COA Coretax','Status',''],W.L.map(baris),'stack')}</div></div>${kirimKartu(W)}`:''}`)};
ALL.push({k:'upload-rekap',l:'Unggah rekap',ic:'up',g:'Pembukuan › Tambah transaksi'});HL['upload-rekap']='tambah';

const segar=i=>{const W=kerja(),t=V.querySelector(`[data-rkr="${i}"]`),k=document.getElementById('rkKirim');if(t)t.outerHTML=baris(W.L[i],i);if(k)k.outerHTML=kirimKartu(W)};
function kirim(){const W=kerja();try{CoreLS.harus(IZ)}catch(x){toast(x.message);return}const S=SS(),H=susun(W),T=terkirim();if(T.J.length||!H.jurnal.length||W.L.some(b=>!b.x&&!b.a)||H.jurnal.some(j=>locked(j.tgl)))return;
 if(T.D.length){const id=new Set(T.D.map(d=>d.id));S.drafts=S.drafts.filter(d=>!id.has(d.id))}
 if(CoreLS.boleh('master:manage')){S.coaKlien=S.coaKlien||{};S.glMap=S.glMap||{};H.L.forEach(b=>{S.glMap[b.kode]=b.a;if(!S.coaKlien[b.kode])S.coaKlien[b.kode]={n:b.nama,j:S.setup.jenisUsaha||'D',...(b.cek?{cek:1}:{})}})}
 H.jurnal.forEach(j=>{const d={jenis:'Lain',sub:'Jurnal penyesuaian',pre:'JP',tgl:j.tgl,mitra:'–',no:j.no,ket:j.ket,jl:j.jl,...(j.kl.length?{kl:j.kl}:{}),src:RK.SUMBER,by:'File '+W.file,id:++S.nid};(S.setup.auto?S.docs:S.drafts).push(d)});
 logAct('Mengunggah rekap',W.file+' · '+H.jurnal.length+' jurnal'+(H.selisih?', selisih '+rpS(H.selisih):''));ST.rk=null;SIM.commit();toast(H.jurnal.length+' jurnal dikirim ke '+(S.setup.auto?'buku':'kotak verifikasi'));rerender();scrollTo(0,0)}
V.addEventListener('change',async e=>{const t=e.target,W=kerja();
 if(t.id==='rekapFile'){const f=t.files&&t.files[0];if(!f)return;let L;try{L=await baca(f)}catch(x){toast('File tidak terbaca: '+x.message);return}
  if(!L.length){toast('Tidak ada tabel rekap yang terbaca. Perlu kolom nama akun dan angkanya. Coba template rekap.');t.value='';return}
  ST.rk={pid:SS().pid,y:Y,file:f.name,sheets:L,pakai:RK.pilihAwal(L),L:[]};olah(ST.rk);rerender();return}
 if(!W||!t.dataset)return;
 if(t.dataset.rks!=null){const n=W.sheets[+t.dataset.rks].nama;if(t.checked)W.pakai.add(n);else W.pakai.delete(n);olah(W);rerender();return}
 if(t.dataset.rkp!=null){const i=+t.dataset.rkp,b=W.L[i],a=CK().cariAkun(t.value);if(a==null){toast('Akun "'+t.value+'" tidak ada. Pilih dari daftar yang muncul.');t.value=b.a?CK().teksA(b.a):'';return}
  Object.assign(b,{a,cek:false,m1:!!a,why:a?'Dipilih Anda':''});segar(i)}});
V.addEventListener('click',e=>{const b=e.target.closest('[data-rkb]');if(!b||b.disabled)return;const k=b.dataset.rkb,W=kerja(),i=+b.dataset.i;if(!W)return;
 if(k==='benar'){Object.assign(W.L[i],{cek:false,m1:true});segar(i)}
 if(k==='lewat'){W.L[i].x=!W.L[i].x;segar(i)}
 if(k==='buang'){ST.rk=null;rerender()}
 if(k==='kirim')kirim()});

/* laporan ditandai belum final, dan rekonsiliasi fiskal tidak bisa disetujui, selama selisih rekap belum nol */
const PH=/(<div class="ph">[\s\S]*?<\/div>(?:<div class="acts">[\s\S]*?<\/div>)?<\/div>)/;
['lk','lr-fiskal','neraca-coretax','rekon-fiskal','rekap-pph'].forEach(k=>{const f=PG[k];PG[k]=()=>{const h=f(),s=selisih();return s?h.replace(PH,m=>m+`<p class="note" style="margin-bottom:16px"><b>Belum final.</b> Masih ada selisih rekap Rp${rpS(s)}, jadi angka ini jangan dipakai untuk SPT. <a href="#upload-rekap">Lihat yang harus dibenahi</a></p>`):h}});
V.addEventListener('submit',e=>{if(e.target.matches('.rfForm[data-aksi="setuju"]')&&selisih()){e.preventDefault();e.stopImmediatePropagation();toast('Selisih rekap belum nol. Benahi dulu sebelum menyetujui.')}},true);
const css=document.createElement('style');css.textContent='#rkTabel input{min-width:min(360px,34vw);width:100%}.rkSheet{display:flex;gap:8px;align-items:flex-start;padding:6px 0}@media(max-width:700px){#rkTabel input{min-width:0}}';document.head.appendChild(css);
})();
