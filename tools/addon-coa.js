/* ===== Upload COA klien: daftar akun klien dipasangkan ke akun aplikasi, yang membawa COA Coretax-nya =====
   Pemetaan disimpan di glMap (dipakai juga oleh Upload GL / TB); nama akun klien di coaKlien. Pembacaan file di web/coa-klien.js. */
(()=>{
const boleh=()=>CoreLS.boleh('master:manage');
const KL=()=>SS().coaKlien||{},GM=()=>SS().glMap||{};
/* a: akun aplikasi, y: tingkat keyakinan saran, cek: belum diperiksa orang, x: akun induk yang tidak dipakai */
const simpanan=()=>Object.entries(KL()).map(([kode,k])=>{const a=GM()[kode];return {kode,nama:k.n,a:a&&COA[a]?a:'',cek:!!k.cek,x:!!k.x,why:''}}).sort((p,q)=>p.kode<q.kode?-1:1);
const kerja=()=>ST.ck&&ST.ck.pid===SS().pid?ST.ck:(ST.ck={pid:SS().pid,L:simpanan(),ubah:false,file:'',info:''});
const stat=r=>r.x?'lewat':!r.a?'belum':r.cek?'cek':'ok';
const PIL={lewat:['Tidak dipakai','p-mute'],belum:['Belum dipetakan','p-bad'],cek:['Perlu dicek','p-warn'],ok:['Siap','p-ok']};
const SAR=['Semua','Perlu dicek','Belum dipetakan','Tidak dipakai'],SARK={'Perlu dicek':'cek','Belum dipetakan':'belum','Tidak dipakai':'lewat'};
const coretax=a=>{if(!a)return '–';const {t,c}=window.__mapSt(a);return c?`<small>${esc(t)} ${esc(c[1])}</small>`:`<a href="#coa-peta">${pill('belum dipetakan','p-warn')}</a>`};
const baris=(r,i)=>{const s=stat(r),b=boleh();return `<tr data-ckr="${i}"><td><b>${esc(r.kode)}</b> ${esc(r.nama)}</td>
 <td>${r.x?'<small class="hint">Akun induk atau tidak dipakai</small>':`<input list="ckAkun" data-ck="${i}" value="${r.a?esc(an(r.a)):''}" placeholder="Ketik kode atau nama akun" aria-label="Akun aplikasi untuk ${esc(r.kode+' '+r.nama)}" autocomplete="off"${b?'':' disabled'}>${r.why?`<br><small class="hint">${esc(r.why)}</small>`:''}`}</td>
 <td>${r.x?'–':coretax(r.a)}</td><td>${pill(...PIL[s])}</td>
 <td><div class="acts" style="justify-content:flex-start">${!b?'':(s==='cek'?`<button type="button" class="btn s" data-ckb="benar" data-i="${i}">Benar</button>`:'')+`<button type="button" class="btn s o" data-ckb="lewat" data-i="${i}">${r.x?'Pakai':'Lewati'}</button>`}</div></td></tr>`};
const ringkas=()=>{const W=kerja(),n=s=>W.L.filter(r=>stat(r)===s).length;
 return `<div class="grid g4">${kpi('check','c2','Siap',n('ok'),'sudah punya pasangan')}${kpi('warn','c3','Perlu dicek',n('cek'),'saran kurang yakin')}${kpi('warn','c4','Belum dipetakan',n('belum'),'pilih akunnya')}${kpi('list','c1','Tidak dipakai',n('lewat'),'akun induk')}</div>`};
const tombol=()=>{const W=kerja();return boleh()?`<button type="button" class="btn" data-ckb="simpan"${W.ubah?'':' disabled'}>${W.ubah?'Simpan pemetaan':'Sudah tersimpan'}</button>${W.ubah?'<button type="button" class="btn o" data-ckb="batal">Batalkan perubahan</button>':''}`:''};

PG['coa-klien']=()=>{const W=kerja(),f=tabv('ckf',SAR),k=SARK[f];
 const L=W.L.map((r,i)=>[r,i]).filter(([r])=>!k||stat(r)===k);
 return ph('Pengaturan','Upload COA klien','Unggah daftar akun klien, periksa pasangannya, lalu simpan. Setiap akun klien ikut ke COA Coretax milik akun pasangannya.')+
 (boleh()?`<div class="card"><h3>1. Unggah daftar akun klien</h3><div class="grid g2" style="gap:16px"><div><p class="hint" style="margin-top:0">Excel atau CSV, sheet pertama. Cukup kolom <b>kode akun</b> dan <b>nama akun</b>; format kode bebas. Kolom lain boleh ada.</p><input type="file" id="ckFile" accept=".xlsx,.xls,.csv,.txt" aria-label="File COA klien" style="max-width:100%"></div>
  <div><p class="hint" style="margin-top:0">Belum punya filenya? Isi format ini, lalu unggah kembali.</p><button type="button" class="btn s o" data-ckb="format">Unduh format CSV</button></div></div>${W.info?`<p class="note${W.warn?' w':' i'}" style="margin:12px 0 0">${esc(W.info)}</p>`:''}</div>`:'<p class="note i">Peran Anda hanya bisa melihat pemetaan ini.</p>')+
 (W.L.length?`<div id="ckRingkas" style="margin-top:16px">${ringkas()}</div>
 <div class="card" style="margin-top:16px"><h3>2. Periksa pasangan akun <span class="m">${W.L.length} akun klien${W.file?' · '+esc(W.file):''}</span></h3>${tabs('ckf',SAR)}
  <datalist id="ckAkun">${Object.keys(COA).sort().map(a=>`<option value="${esc(an(a))}">`).join('')}</datalist>
  <div id="ckTabel">${L.length?tbl(['Akun klien','Akun aplikasi','COA Coretax','Status',''],L.map(([r,i])=>baris(r,i)),'stack'):'<p class="hint">Tidak ada akun di kelompok ini.</p>'}</div>
  <div class="acts" id="ckAksi" style="margin-top:12px;justify-content:flex-start">${tombol()}</div>
  <p class="hint">Beberapa akun klien boleh masuk ke satu akun aplikasi. Kalau butuh akun yang berdiri sendiri, tambahkan dulu di <a href="#coa">COA sendiri</a>. Pemetaan yang disimpan langsung dipakai saat <a href="#upload-gl">buku besar atau neraca saldo klien</a> diunggah.</p>
  ${boleh()&&Object.keys(KL()).length?'<button type="button" class="btn s o" data-ckb="hapus">Hapus daftar COA klien</button>':''}</div>`:'<div class="card" style="margin-top:16px"><p class="hint" style="margin:0">Belum ada COA klien. Sesudah file diunggah, daftar akunnya muncul di sini beserta saran pasangannya.</p></div>')};
if(!ALL.some(a=>a.k==='coa-klien'))ALL.push({k:'coa-klien',l:'Upload COA klien',ic:'up',g:'Pengaturan › Akun (COA)'});

/* hanya baris yang diubah digambar ulang, supaya kursor tidak hilang di daftar panjang */
const segar=i=>{const W=kerja(),t=V.querySelector(`[data-ckr="${i}"]`);if(t)t.outerHTML=baris(W.L[i],i);
 const r=document.getElementById('ckRingkas'),a=document.getElementById('ckAksi');if(r)r.innerHTML=ringkas();if(a)a.innerHTML=tombol()};
const cariAkun=v=>{const s=v.trim().toLowerCase();if(!s)return '';const K=Object.keys(COA);
 return K.find(a=>an(a).toLowerCase()===s||a.toLowerCase()===s)||(L=>L.length===1?L[0]:null)(K.filter(a=>COA[a][0].trim().toLowerCase()===s))};

function muat(name,rows){const H=CoaKlien.baca(rows);if(!H.akun.length){toast('Kolom kode akun dan nama akun tidak ditemukan. Coba format CSV yang disediakan.');return}
 const lama=new Map(simpanan().map(r=>[r.kode,r]));window.__glPetak.mulai();
 const L=H.akun.map(a=>{const o=lama.get(a.kode);if(o&&o.nama.toLowerCase()===a.nama.toLowerCase()&&(o.a||o.x))return {...o,why:'Pemetaan yang sudah tersimpan'};
  const s=window.__glPetak.saran(a.kode,a.nama),pakai=s.c>=60&&COA[s.a];return {kode:a.kode,nama:a.nama,a:pakai?s.a:'',cek:!!pakai&&s.c<80,x:a.induk,why:pakai||!s.a||!COA[s.a]?s.why:'Saran lemah: '+an(s.a)}});
 const baru=new Set(L.map(r=>r.kode));lama.forEach((r,k)=>{if(!baru.has(k))L.push(r)});
 ST.tab.ckf=SAR[0];ST.ck={pid:SS().pid,L,ubah:true,file:name,warn:H.dobel.length>0,info:H.akun.length+' akun terbaca. Belum disimpan.'+(H.lewat?' '+H.lewat+' baris tanpa kode atau nama dilewati.':'')+(H.dobel.length?' Kode dengan nama berbeda, yang dipakai baris pertama: '+H.dobel.slice(0,10).join(', ')+(H.dobel.length>10?' dan lainnya':'')+'.':'')};
 rerender()}

function simpan(){try{CoreLS.harus('master:manage')}catch(x){toast(x.message);return}
 const S=SS(),W=kerja(),G=S.glMap||(S.glMap={}),K={};let n=0;
 W.L.forEach(r=>{K[r.kode]={n:r.nama,...(r.x?{x:1}:{}),...(!r.x&&r.a&&r.cek?{cek:1}:{})};if(!r.x&&r.a){G[r.kode]=r.a;n++}else delete G[r.kode]});
 S.coaKlien=K;const sisa=W.L.filter(r=>!r.x&&!r.a).length;ST.ck=null;logAct('Memetakan COA klien',n+' akun terpetakan'+(sisa?', '+sisa+' belum':''));SIM.commit();toast(n+' akun tersimpan'+(sisa?'. '+sisa+' akun belum punya pasangan':''));rerender()}

V.addEventListener('change',async e=>{const t=e.target;
 if(t.id==='ckFile'){const f=t.files&&t.files[0];if(!f)return;if(kerja().ubah&&!window.__dua('Perubahan pemetaan yang belum disimpan akan diganti isi file ini. Lanjutkan?')){t.value='';return}
  let rows;try{rows=await window.__glPetak.readFile(f)}catch(x){toast('File tidak terbaca: '+x.message);return}muat(f.name,rows);return}
 if(t.dataset&&t.dataset.ck!=null){const i=+t.dataset.ck,W=kerja(),r=W.L[i],a=cariAkun(t.value);
  if(a==null){toast('Akun "'+t.value+'" tidak ada. Pilih dari daftar yang muncul.');t.value=r.a?an(r.a):'';return}
  r.a=a;r.cek=false;r.why=a?'Dipilih Anda':'';W.ubah=true;segar(i)}});
V.addEventListener('click',e=>{const b=e.target.closest('[data-ckb]');if(!b)return;const a=b.dataset.ckb,W=kerja(),i=+b.dataset.i;
 if(a==='benar'){W.L[i].cek=false;W.ubah=true;segar(i)}
 if(a==='lewat'){W.L[i].x=!W.L[i].x;W.ubah=true;segar(i)}
 if(a==='simpan')simpan();
 if(a==='batal'){ST.ck=null;rerender()}
 if(a==='format')window.__glPetak.saveFile('Format_COA_klien.csv','\uFEFF'+['Kode Akun;Nama Akun','110-01;Kas Besar','111-02;Bank BCA','112-00;Piutang Dagang','210-01;Hutang Dagang','410-00;Penjualan','610-01;Gaji Karyawan'].join('\r\n'),'text/csv');
 if(a==='hapus'){try{CoreLS.harus('master:manage')}catch(x){toast(x.message);return}if(!window.__dua('Hapus daftar COA klien dan semua pemetaannya? Jurnal yang sudah ada tidak berubah.'))return;
  const S=SS();Object.keys(KL()).forEach(k=>{if(S.glMap)delete S.glMap[k]});S.coaKlien={};ST.ck=null;logAct('Menghapus COA klien','Daftar akun dan pemetaannya');SIM.commit();toast('Daftar COA klien dihapus');rerender()}});
const css=document.createElement('style');css.textContent='#ckTabel input{min-width:240px;width:100%}@media(max-width:700px){#ckTabel input{min-width:0}}';document.head.appendChild(css);
})();
