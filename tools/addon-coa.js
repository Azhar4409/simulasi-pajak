/* ===== COA Klien: setiap akun klien dipasangkan langsung ke COA Coretax =====
   Di belakang layar yang disimpan tetap akun pembukuan (glMap, dipakai juga oleh Upload GL / TB): akun yang kodenya sama dengan COA Coretax,
   atau akun sendiri. Nama akun klien ada di coaKlien. Pembacaan file di web/coa-klien.js. */
(()=>{
const boleh=()=>CoreLS.boleh('master:manage');
const KL=()=>SS().coaKlien||{},GM=()=>SS().glMap||{};
/* a: akun pembukuan yang membawa COA Coretax-nya, cek: belum diperiksa orang, m: dipilih atau dibenarkan orang, j: jenis usaha saat disarankan, x: judul kelompok yang tidak dipakai */
const simpanan=()=>Object.entries(KL()).map(([kode,k])=>{const a=GM()[kode];return {kode,nama:k.n,a:a&&COA[a]?a:'',cek:!!k.cek,x:!!k.x,m:!!k.m,u:!!k.u,j:k.j||'D',why:''}}).sort((p,q)=>p.kode<q.kode?-1:1);
const kerja=()=>ST.ck&&ST.ck.pid===SS().pid?ST.ck:(ST.ck={pid:SS().pid,L:simpanan(),ubah:false,file:'',info:''});
const stat=r=>r.x?'lewat':!r.a?'belum':r.cek?'cek':'ok';
const PIL={lewat:['Tidak dipakai','p-mute'],belum:['Belum dipetakan','p-bad'],cek:['Perlu dicek','p-warn'],ok:['Siap','p-ok']};
const SAR=['Semua','Perlu dicek','Belum dipetakan','Tidak dipakai'],SARK={'Perlu dicek':'cek','Belum dipetakan':'belum','Tidak dipakai':'lewat'};
const sendiri=a=>!!window.__cx().coa[a];
/* teks pilihan: akun Coretax, atau akun sendiri yang sudah punya padanan */
const TAMBAHAN=['1423-07','1423-08','2191-10','1523-03','1530-02','1530-03','1530-04','5314-02','5314-03','5314-04','5314-05','5399-05'];/* akun aplikasi di luar daftar Coretax yang boleh dipilih; padanannya sudah diatur */
const teksA=a=>{if(TAMBAHAN.includes(a)&&!sendiri(a))return a+' '+COA[a][0];if(sendiri(a))return an(a)+' (akun sendiri)';const {t,c}=window.__mapSt(a);return c?t+' '+c[1]:an(a)};
/* akun induk (Bangunan, Mesin, Peralatan) ikut ditawarkan: buku klien sering tidak merinci barang dan jasanya, dan daftar aset tetap memakai akun induk */
const pilihan=()=>[...window.__CI.filter(r=>r[5].includes(SS().setup.jenisUsaha||'D')).map(r=>{const k=Object.keys(COA),a=COA[r[0]]&&window.__mapSt(r[0]).t===r[0]?r[0]:k.find(z=>!sendiri(z)&&window.__mapSt(z).t===r[0]);return a?[a,r[0]+' '+r[1]]:null}).filter(Boolean),...Object.keys(COA).filter(a=>sendiri(a)||TAMBAHAN.includes(a)).map(a=>[a,teksA(a)])].sort((p,q)=>p[1]<q[1]?-1:1);
const ketSendiri=a=>{if(!a||!(sendiri(a)||TAMBAHAN.includes(a)))return '';const {t,c}=window.__mapSt(a);return c?`<br><small class="hint">COA Coretax: ${esc(t+' '+c[1])}</small>`:`<br><a href="#coa-peta">${pill('akun sendiri ini belum punya padanan Coretax','p-warn')}</a>`};
const baris=(r,i)=>{const s=stat(r),b=boleh();return `<tr data-ckr="${i}"><td><b>${esc(r.kode)}</b> ${esc(r.nama)}</td>
 <td>${r.x?'<small class="hint">Judul kelompok atau tidak dipakai</small>':`<input list="ckAkun" data-ck="${i}" value="${r.a?esc(teksA(r.a)):''}" placeholder="Ketik kode atau nama akun Coretax" aria-label="COA Coretax untuk ${esc(r.kode+' '+r.nama)}" autocomplete="off"${b?'':' disabled'}>${ketSendiri(r.a)}${r.why?`<br><small class="hint">${esc(r.why)}</small>`:''}`}</td>
 <td>${pill(...PIL[s])}</td>
 <td><div class="acts" style="justify-content:flex-start">${!b?'':(s==='cek'?`<button type="button" class="btn s" data-ckb="benar" data-i="${i}">Benar</button>`:'')+`<button type="button" class="btn s o" data-ckb="lewat" data-i="${i}">${r.x?'Pakai':'Lewati'}</button>`}</div></td></tr>`};
const ringkas=()=>{const W=kerja(),n=s=>W.L.filter(r=>stat(r)===s).length;
 return `<div class="grid g4">${kpi('check','c2','Siap',n('ok'),'sudah punya pasangan')}${kpi('warn','c3','Perlu dicek',n('cek'),'saran kurang yakin')}${kpi('warn','c4','Belum dipetakan',n('belum'),'pilih akunnya')}${kpi('list','c1','Tidak dipakai',n('lewat'),'judul kelompok')}</div>`};
const tombol=()=>{const W=kerja();return boleh()?`<button type="button" class="btn" data-ckb="simpan"${W.ubah?'':' disabled'}>${W.ubah?'Simpan pemetaan':'Sudah tersimpan'}</button>${W.ubah?'<button type="button" class="btn o" data-ckb="batal">Batalkan perubahan</button>':''}<button type="button" class="btn o" data-ckb="saran">Perbarui saran</button>`:''};

/* jenis usaha menentukan daftar COA Coretax: dagang tidak punya bahan baku, barang dalam proses, dan barang jadi */
const JENIS=[['D','Dagang'],['M','Manufaktur'],['X','Dagang & Manufaktur'],['J','Jasa'],['U','Umum']];
const kartuJenis=()=>`<div class="form" style="max-width:420px;margin-bottom:12px"><label>Jenis usaha klien<select id="ckJenis"${CoreLS.boleh('company:update')?'':' disabled'}>${opt(JENIS,SS().setup.jenisUsaha||'D')}</select></label></div><p class="hint" style="margin-top:0">Pilihan COA Coretax dan sarannya mengikuti jenis usaha ini, sama dengan di Profil usaha.</p>`;

/* akun bawaan tetap ada karena jurnal otomatis memakainya, tetapi jarang perlu dibuka */
const lanjutan=()=>{const n=Object.keys(COA).filter(a=>!window.__mapSt(a).c).length;return `<details class="card" style="margin-top:16px"${n?' open':''}><summary><b>Pengaturan lanjutan</b></summary><p class="hint">Jurnal otomatis (PPN, PPh, penyusutan, penjualan) memakai akun bawaan aplikasi, yang sudah dipasangkan ke COA Coretax. Buka bagian ini hanya untuk menambah akun, mengganti nama akun, atau mengubah pasangan akun bawaan.${n?' <b>'+n+' akun bawaan belum punya pasangan Coretax.</b>':''}</p><div class="acts" style="justify-content:flex-start"><a class="btn s o" href="#coa">Akun bawaan aplikasi</a><a class="btn s o" href="#coa-peta">Pemetaan akun bawaan</a></div></details>`};

PG['coa-klien']=()=>{const W=kerja();ikutJenis(W);const f=tabv('ckf',SAR),k=SARK[f],ada=W.L.length>0;
 const L=W.L.map((r,i)=>[r,i]).filter(([r])=>!k||stat(r)===k);
 return ph('Pengaturan','COA Klien','Daftar akun klien dan pasangannya di COA Coretax.')+
 (boleh()?`<div class="card"><h3>${ada?'Jenis usaha':'Unggah daftar akun klien'}</h3>${kartuJenis()}${ada?'<details><summary><b>Unggah ulang atau tambah akun dari file</b></summary>':''}<div class="grid g2" style="gap:16px${ada?';margin-top:12px':''}"><div><p class="hint" style="margin-top:0">Excel atau CSV, sheet pertama. Cukup kolom <b>kode akun</b> dan <b>nama akun</b>; format kode bebas. Kolom lain boleh ada.</p><input type="file" id="ckFile" accept=".xlsx,.xls,.csv,.txt" aria-label="File COA klien" style="max-width:100%"></div>
  <div><p class="hint" style="margin-top:0">Belum punya filenya? Isi format ini, lalu unggah kembali.</p><button type="button" class="btn s o" data-ckb="format">Unduh format CSV</button></div></div>${ada?'</details>':''}${W.info?`<p class="note${W.warn?' w':' i'}" style="margin:12px 0 0">${esc(W.info)}</p>`:''}</div>`:'<p class="note i">Peran Anda hanya bisa melihat pemetaan ini.</p>')+
 (W.L.length?`<div id="ckRingkas" style="margin-top:16px">${ringkas()}</div>
 <div class="card" style="margin-top:16px"><h3>Daftar akun klien <span class="m">${W.L.length} akun klien${W.file?' · '+esc(W.file):''}</span></h3>${tabs('ckf',SAR)}
  <datalist id="ckAkun">${pilihan().map(([,l])=>`<option value="${esc(l)}">`).join('')}</datalist>
  <div id="ckTabel">${L.length?tbl(['Akun klien','COA Coretax','Status',''],L.map(([r,i])=>baris(r,i)),'stack'):'<p class="hint">Tidak ada akun di kelompok ini.</p>'}</div>
  <div class="acts" id="ckAksi" style="margin-top:12px;justify-content:flex-start">${tombol()}</div>
  <p class="hint">Beberapa akun klien boleh masuk ke satu akun Coretax; saldonya bergabung di buku besar. Kalau rinciannya perlu terpisah, tambahkan akunnya lewat Pengaturan lanjutan di bawah, lalu pilih di sini. Saat disimpan, nama rekening kas dan bank mengikuti nama dari klien. Pemetaan yang disimpan langsung dipakai saat <a href="#upload-gl">buku besar atau neraca saldo klien</a> diunggah.</p>
  ${boleh()&&Object.keys(KL()).length?'<button type="button" class="btn s o" data-ckb="hapus">Hapus daftar COA klien</button>':''}</div>`:'<div class="card" style="margin-top:16px"><p class="hint" style="margin:0">Belum ada COA klien. Sesudah file diunggah, daftar akunnya muncul di sini beserta saran pasangannya. Kalau perusahaan ini tidak punya daftar akun sendiri, langsung saja mencatat: aplikasi memakai akun bawaannya.</p></div>')+lanjutan()};
if(!ALL.some(a=>a.k==='coa-klien'))ALL.push({k:'coa-klien',l:'COA Klien',ic:'up',g:'Pengaturan › Akun (COA)'});

/* hanya baris yang diubah digambar ulang, supaya kursor tidak hilang di daftar panjang */
const segar=i=>{const W=kerja(),t=V.querySelector(`[data-ckr="${i}"]`);if(t)t.outerHTML=baris(W.L[i],i);
 const r=document.getElementById('ckRingkas'),a=document.getElementById('ckAksi');if(r)r.innerHTML=ringkas();if(a)a.innerHTML=tombol()};
const cariAkun=v=>{const s=v.trim().toLowerCase();if(!s)return '';const L=pilihan(),nm=l=>l.slice(l.indexOf(' ')+1).toLowerCase();
 const h=L.find(([,l])=>l.toLowerCase()===s||l.split(' ')[0].toLowerCase()===s);if(h)return h[0];const q=L.filter(([,l])=>nm(l)===s);return q.length===1?q[0][0]:null};

/* saran untuk daftar akun; pakai: akun bank yang sudah punya pasangan, supaya tiap rekening mendapat akun sendiri */
const digit=s=>(String(s).match(/\d[\d\-.\s]{4,}\d/)||[''])[0].replace(/\D/g,'');
function saranBank(nama,pakai){const K=window.__rek,B=K.BANKS().filter(a=>!pakai.has(a)),n=nama.trim().toLowerCase(),d=digit(nama);
 const sama=B.find(a=>COA[a][0].trim().toLowerCase()===n||(d.length>=6&&digit(COA[a][0])===d));if(sama)return [sama,false,'Rekening yang sama sudah ada'];
 const bca=B.find(a=>/\bbca\b/.test(n)&&COA[a][0]==='Bank BCA');if(bca)return [bca,false,'Rekening bank tersendiri'];
 const b=B.find(a=>K.baku(a)&&!K.dipakai(a));return b?[b,false,'Rekening bank tersendiri']:['',false,'Akun bank yang tersedia sudah habis. Tambahkan lewat Pengaturan lanjutan']}
function sarankan(r,pakai){if(CoaKlien.rekeningBank(r.kode,r.nama)){const [a,cek,why]=saranBank(r.nama,pakai);if(a)pakai.add(a);return {a,cek,why}}
 const id=CoaKlien.indonesia(r.nama),s=window.__glPetak.saran(r.kode,id,true),ok=s.c>=60&&!!COA[s.a]&&!/^1101-(0[2-9]|[1-9]\d)$/.test(s.a);
 if(!ok)return {a:'',cek:false,why:s.a&&COA[s.a]?'Saran lemah: '+teksA(s.a):'Tidak ada saran'};
 const t=window.__mapSt(s.a).t,rinci=!sendiri(s.a)&&t===s.a&&window.__ciPost().some(z=>z[0].startsWith(t+'-'));
 return {a:s.a,cek:s.c<80||id!==r.nama||rinci||!!r.ragu,why:rinci?'Akun ini punya rincian. Pilih yang paling sesuai':r.ragu?'Mungkin judul kelompok. Klik Lewati kalau tidak dipakai mencatat':id!==r.nama?'Dari terjemahan: '+id:s.why}}
window.__ckAkun={pilihan,teksA,cariAkun,sarankan};
const terpakai=L=>new Set(L.filter(r=>!r.x&&r.a).map(r=>r.a));

function muat(name,rows){const H=CoaKlien.baca(rows);if(!H.akun.length){toast('Kolom kode akun dan nama akun tidak ditemukan. Coba format CSV yang disediakan.');return}
 const lama=new Map(simpanan().map(r=>[r.kode,r])),tetap=a=>{const o=lama.get(a.kode);return o&&o.nama.toLowerCase()===a.nama.toLowerCase()&&(o.a||o.x)?o:null};
 const kode=new Set(H.akun.map(a=>a.kode)),pakai=terpakai([...H.akun.map(tetap).filter(Boolean),...[...lama.values()].filter(r=>!kode.has(r.kode))]);
 const L=H.akun.map(a=>{const o=tetap(a);if(o)return {...o,why:'Pemetaan yang sudah tersimpan'};if(a.induk)return {kode:a.kode,nama:a.nama,a:'',cek:false,x:true,why:''};return {kode:a.kode,nama:a.nama,x:false,j:jenis(),...sarankan(a,pakai)}});
 lama.forEach((r,k)=>{if(!kode.has(k))L.push(r)});
 ST.tab.ckf=SAR[0];ST.ck={pid:SS().pid,L,ubah:true,file:name,warn:H.dobel.length>0,info:H.akun.length+' akun terbaca. Belum disimpan.'+(H.lewat?' '+H.lewat+' baris tanpa kode atau nama dilewati.':'')+(H.dobel.length?' Kode dengan nama berbeda, yang dipakai baris pertama: '+H.dobel.slice(0,10).join(', ')+(H.dobel.length>10?' dan lainnya':'')+'.':'')};
 rerender()}
/* menghitung ulang saran. Pilihan orang dan rekening bank tidak diganti; yang berubah ditandai "Perlu dicek" dan belum tersimpan */
const jenis=()=>SS().setup.jenisUsaha||'D';
function hitung(W){const bisa=window.__glPetak.bisa,bank=r=>/^1101-/.test(r.a)&&CoaKlien.rekeningBank(r.kode,r.nama),tetap=r=>r.x||(r.a&&bisa(r.a)&&(r.m||bank(r)));
 const pakai=terpakai(W.L.filter(tetap)),I=new Map(CoaKlien.baca([['Kode','Nama'],...W.L.map(r=>[r.kode,r.nama])]).akun.map(a=>[a.kode,a]));let n=0;
 W.jn=jenis();W.L.forEach(r=>{if(tetap(r))return;r.j=W.jn;const a=I.get(r.kode)||r,lama=r.a;if(a.induk&&!lama&&!r.m){r.x=true;r.why='';n++;return}
  const s=sarankan(a,pakai);if(s.a===lama){if(lama&&!r.cek)r.why='';else r.why=s.why;return}
  if(!s.a&&lama&&bisa(lama))return;
  Object.assign(r,s,{m:false});if(lama){r.cek=!!s.a;r.why=(s.a?s.why+'. ':'')+'Sebelumnya '+(COA[lama]?teksA(lama):lama)}n++});
 if(n)W.ubah=true;return n}
function saranLagi(awal){const n=hitung(kerja());toast((awal||'')+(n?n+' akun berubah sarannya. Periksa, lalu simpan.':'Tidak ada saran yang berubah.'));rerender()}
/* jenis usaha bisa diganti dari Profil usaha: saran lama dihitung ulang sekali saat halaman ini dibuka */
function ikutJenis(W){const j=jenis();if(W.jn===j||!boleh())return;const basi=W.L.some(r=>!r.x&&r.a&&(!window.__glPetak.bisa(r.a)||(!r.m&&(W.jn||r.j||'D')!==j)));if(!basi){W.jn=j;return}
 const n=hitung(W);if(n)W.info=(W.file?W.info+' ':'')+'Saran disesuaikan dengan jenis usaha '+JENIS.find(z=>z[0]===j)[1]+': '+n+' akun berubah dan belum disimpan. Periksa yang "Perlu dicek", lalu simpan.'}
/* nama rekening kas & bank mengikuti klien bila satu akun hanya dipakai satu rekening. Nama yang diganti sendiri oleh pengguna tidak diubah. */
function namaiRekening(L,dulu){if(!CoreLS.boleh('company:update'))return 0;const K=window.__rek,s=SS().setup,P={};let n=0;L.forEach(r=>{if(!r.x&&/^1101-\d\d$/.test(r.a))(P[r.a]=P[r.a]||[]).push(r.nama)});
 new Set([...Object.keys(P),...dulu]).forEach(a=>{const nm=P[a]&&P[a].length===1?P[a][0].slice(0,80):'';if(!COA[a]||sendiri(a)||COA[a][0]===nm)return;
  if((s.rekAuto||{})[a])K.batalNama(a);if(nm&&(K.baku(a)||(a==='1101-01'&&!(s.rekNama||{})[a]))){K.namai(a,nm);n++}});return n}

function simpan(){try{CoreLS.harus('master:manage')}catch(x){toast(x.message);return}
 const S=SS(),W=kerja(),G=S.glMap||(S.glMap={}),K={},dulu=Object.keys(KL()).map(k=>G[k]).filter(a=>/^1101-\d\d$/.test(a||''));let n=0;
 W.L.forEach(r=>{K[r.kode]={n:r.nama,...(r.x?{x:1}:{}),...(!r.x&&r.a&&r.cek?{cek:1}:{}),...(r.m?{m:1}:{}),...(r.u&&!r.x?{u:1}:{}),j:jenis()};if(!r.x&&r.a){G[r.kode]=r.a;n++}else delete G[r.kode]});
 S.coaKlien=K;const nr=namaiRekening(W.L,dulu),sisa=W.L.filter(r=>!r.x&&!r.a).length;ST.ck=null;logAct('Memetakan COA klien',n+' akun terpetakan'+(sisa?', '+sisa+' belum':'')+(nr?', '+nr+' nama rekening mengikuti klien':''));SIM.commit();toast(n+' akun tersimpan'+(sisa?'. '+sisa+' akun belum punya pasangan':''));rerender()}

V.addEventListener('change',async e=>{const t=e.target;
 if(t.id==='ckJenis'){const S=SS(),j=t.value,nm=JENIS.find(z=>z[0]===j)[1];try{CoreLS.harus('company:update')}catch(x){toast(x.message);rerender();return}
  kerja();S.setup.jenisUsaha=j;ST.tab.cij=j;logAct('Mengganti jenis usaha',nm);SIM.commit();if(window.__segarAkun)window.__segarAkun();if(kerja().L.length)saranLagi('Jenis usaha: '+nm+'. ');else{rerender();toast('Jenis usaha: '+nm)}return}
 if(t.id==='ckFile'){const f=t.files&&t.files[0];if(!f)return;if(kerja().ubah&&!window.__dua('Perubahan pemetaan yang belum disimpan akan diganti isi file ini. Lanjutkan?')){t.value='';return}
  let rows;try{rows=await window.__glPetak.readFile(f)}catch(x){toast('File tidak terbaca: '+x.message);return}muat(f.name,rows);return}
 if(t.dataset&&t.dataset.ck!=null){const i=+t.dataset.ck,W=kerja(),r=W.L[i],a=cariAkun(t.value);
  if(a==null){toast('Akun "'+t.value+'" tidak ada. Pilih dari daftar yang muncul.');t.value=r.a?teksA(r.a):'';return}
  r.a=a;r.cek=false;r.m=!!a;r.why=a?'Dipilih Anda':'';W.ubah=true;segar(i)}});
V.addEventListener('click',e=>{const b=e.target.closest('[data-ckb]');if(!b)return;const a=b.dataset.ckb,W=kerja(),i=+b.dataset.i;
 if(a==='benar'){W.L[i].cek=false;W.L[i].m=true;W.ubah=true;segar(i)}
 if(a==='lewat'){W.L[i].x=!W.L[i].x;W.L[i].m=true;W.ubah=true;segar(i)}
 if(a==='simpan')simpan();
 if(a==='saran')saranLagi();
 if(a==='batal'){ST.ck=null;kerja().jn=jenis();rerender()}
 if(a==='format')window.__glPetak.saveFile('Format_COA_klien.csv','\uFEFF'+['Kode Akun;Nama Akun','110-01;Kas Besar','111-02;Bank BCA','112-00;Piutang Dagang','210-01;Hutang Dagang','410-00;Penjualan','610-01;Gaji Karyawan'].join('\r\n'),'text/csv');
 if(a==='hapus'){try{CoreLS.harus('master:manage')}catch(x){toast(x.message);return}if(!window.__dua('Hapus daftar COA klien dan semua pemetaannya? Jurnal yang sudah ada tidak berubah.'))return;
  const S=SS();Object.keys(KL()).forEach(k=>{if(S.glMap)delete S.glMap[k]});S.coaKlien={};ST.ck=null;logAct('Menghapus COA klien','Daftar akun dan pemetaannya');SIM.commit();toast('Daftar COA klien dihapus');rerender()}});
const css=document.createElement('style');css.textContent='#ckTabel input{min-width:min(400px,38vw);width:100%}@media(max-width:700px){#ckTabel input{min-width:0}}';document.head.appendChild(css);
})();
