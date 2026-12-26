/* ===== Akun per Jenis Transaksi =====
   Tiap jenis transaksi dipasangkan sekali ke COA Coretax (jenisTrx di buku); akun klien mengikuti pemetaan COA Klien.
   Di form jual/beli/biaya pengguna cukup memilih jenisnya. Akunnya disimpan di dokumen (jt, jtn, kat), jadi aturan yang diubah
   kemudian hanya berlaku untuk transaksi baru. jt '?' = "Tidak yakin": tertahan di kotak verifikasi sampai jenisnya dipilih. */
(()=>{
const IZIN='transaction-type:manage',boleh=()=>CoreLS.boleh(IZIN),ju=()=>SS().setup.jenisUsaha||'D';
const FORM=[['Pembelian','Pembelian'],['Penjualan','Penjualan'],['Biaya','Biaya']];
const MODE=[['','Belum dipakai'],['direktur','Direktur saja (uji coba)'],['semua','Semua pengguna']];
/* [form, nama, akun, jenis usaha]; urutannya menjadi urutan pilihan */
const BAKU=[['Pembelian','Bahan baku lokal','5022-01','MX'],['Pembelian','Bahan baku impor','5022-02','MX'],['Pembelian','Bahan penolong lokal','5022-03','MX'],['Pembelian','Bahan penolong impor','5022-08','MX'],['Pembelian','Bahan kemasan','5022-04','MX'],
 ['Pembelian','Barang dagangan','5001-01','UDXJ'],['Pembelian','Barang dagangan impor','5001-02','DX'],
 ['Penjualan','Pendapatan jasa','4004-01','J'],['Penjualan','Penjualan dalam negeri','4002-01','UDMX'],['Penjualan','Penjualan eceran','4002-02','UDMX'],['Penjualan','Penjualan online','4002-04','UDMX'],['Penjualan','Penjualan ekspor','4003-01','UDMX'],
 ['Biaya','Upah produksi','5050-01','MX'],['Biaya','Listrik pabrik','5059-01','MX'],['Biaya','Air, gas & BBM pabrik','5059-02','MX'],['Biaya','Perawatan mesin produksi','5052-01','MX'],['Biaya','Sewa pabrik atau mesin','5069-01','MX'],['Biaya','Biaya pabrik lainnya','5069-06','MX'],
 ['Biaya','Gaji karyawan','5311-01','UDMXJ'],['Biaya','Ongkos kirim penjualan','5313-02','UDMXJ'],['Biaya','BBM, tol & parkir','5313-01','UDMXJ'],['Biaya','Sewa kantor, gudang, atau toko','5315-02','UDMXJ'],['Biaya','Listrik, air, telepon & internet','5322-01','UDMXJ'],['Biaya','Alat tulis & perlengkapan kantor','5322-03','UDMXJ'],['Biaya','Perbaikan & pemeliharaan','5322-04','UDMXJ'],['Biaya','Jasa profesional (konsultan, notaris)','5317-01','UDMXJ'],['Biaya','Iklan & promosi','5320-01','UDMXJ'],['Biaya','Administrasi bank','5322-05','UDMXJ'],['Biaya','Biaya usaha lainnya','5399-03','UDMXJ']];
const baku=()=>BAKU.filter(r=>r[3].includes(ju())&&COA[r[2]]).map((r,i)=>({id:'b'+(i+1),f:r[0],n:r[1],a:r[2]}));
const aturan=()=>{const s=SS().jenisTrx;return s&&s.L?s:{m:'',L:baku()}};
/* akun yang masuk akal untuk tiap form; PPN, PPh, potongan, penyusutan, dan selisih stok tetap diisi mesin */
const COCOK={Pembelian:/^(5001-0[12]|5022-0[12348])/,Penjualan:/^400/,Biaya:/^5(05(?!8)|06|3(?!14|99-0[24])|4)/};
const tepat=(f,a)=>!!COA[a]&&COCOK[f].test(a);
const co=a=>{if(!a||!COA[a])return '';const {t,c}=window.__mapSt(a);return c?t+' '+c[1]:an(a)};
const label=a=>a+' '+COA[a][0];
const daftar=f=>{const fl={};window.__CI.forEach(r=>fl[r[0]]=r[5]);return Object.keys(COA).filter(a=>tepat(f,a)&&(!fl[a]||fl[a].includes(ju())||a==='5001-01')).sort()};
const klien=a=>{const K=SS().coaKlien||{},L=BukuKlien.kelompok(K,SS().glMap||{})[a]||[];return L.length?`${L[0]} ${K[L[0]]?K[L[0]].n:''}`+(L.length>1?` (+${L.length-1} lain)`:''):''};
const perpetual=()=>/^(FIFO|Average)$/.test(SS().setup.metode);
const TXT_PERP='Metode persediaan FIFO/Average: pembelian barang masuk ke Persediaan Barang Dagangan (1401-01). Pilihan akun pembelian baru berlaku pada metode periodik.';

/* ---------- halaman pengaturan ---------- */
const kerja=()=>ST.jt&&ST.jt.pid===SS().pid?ST.jt:(ST.jt={pid:SS().pid,m:aturan().m||'',L:SIM.clone(aturan().L),ubah:false});
const NT=FORM.map(f=>f[1]);
const baris=r=>`<tr data-jtr="${esc(r.id)}"><td><input data-jt="n" value="${esc(r.n)}" maxlength="60" placeholder="mis. Bahan baku lokal" aria-label="Nama jenis transaksi"></td>
 <td><input data-jt="a" list="jtAkun" value="${r.a?esc(label(r.a)):''}" placeholder="Ketik kode atau nama akun" aria-label="COA Coretax untuk ${esc(r.n||'jenis baru')}" autocomplete="off">${r.a&&co(r.a)&&!co(r.a).startsWith(r.a)?`<br><small class="hint">COA Coretax: ${esc(co(r.a))}</small>`:''}</td>
 <td>${r.a?klien(r.a)?esc(klien(r.a)):pill('Belum ada akun klien','p-warn'):'–'}</td><td><button type="button" class="btn s o" data-jtb="hapus">Hapus</button></td></tr>`;
PG['jenis-transaksi']=()=>{const J='Akun per Jenis Transaksi';
 if(!boleh())return ph('Pengaturan',J,'')+'<div class="card"><p class="note">Halaman ini baru dibuka untuk Direktur.</p></div>';
 const W=kerja(),t=tabv('jtf',NT),L=W.L.filter(r=>r.f===t);
 return ph('Pengaturan',J,'Pasangkan tiap jenis transaksi ke COA Coretax satu kali. Saat mencatat transaksi, pengguna cukup memilih jenisnya dan akunnya terisi sendiri.')+
 `<div class="card" id="jtKartu"><div class="form" style="max-width:420px"><label>Dipakai oleh<select id="jtMode">${opt(MODE,W.m)}</select></label></div>
 <p class="hint">Selama uji coba, pengguna lain tetap memakai form yang lama.</p>${tabs('jtf',NT)}
 ${t==='Pembelian'&&perpetual()?`<p class="note">${TXT_PERP}</p>`:''}
 ${L.length?tbl(['Jenis transaksi','COA Coretax','Akun klien',''],L.map(baris),'stack'):'<p class="hint">Belum ada jenis untuk form ini.</p>'}
 <datalist id="jtAkun">${daftar(t).map(a=>`<option value="${esc(label(a))}">`).join('')}</datalist>
 <div class="acts" style="margin-top:12px"><button type="button" class="btn" data-jtb="simpan"${W.ubah?'':' disabled'}>Simpan</button><button type="button" class="btn o" data-jtb="tambah">+ Tambah jenis</button><button type="button" class="btn o" data-jtb="baku">Isi ulang sesuai jenis usaha</button>${W.ubah?'<button type="button" class="btn o" data-jtb="batal">Batalkan perubahan</button>':''}</div>
 <p class="hint">Akun PPN, PPh, utang, piutang, dan kas tetap terisi otomatis. Perubahan di sini hanya berlaku untuk transaksi baru.</p></div>`};
const cari=(f,v)=>{const s=v.trim().toLowerCase();if(!s)return '';const L=daftar(f);return L.find(a=>label(a).toLowerCase()===s||a===s)||(m=>m.length===1?m[0]:null)(L.filter(a=>label(a).toLowerCase().includes(s)))};
function simpan(){try{CoreLS.harus(IZIN)}catch(x){toast(x.message);return}
 const W=kerja(),nol=W.L.find(r=>!r.n.trim()||!r.a);if(nol){ST.tab.jtf=nol.f;rerender();toast('Lengkapi nama dan akun di '+nol.f);return}
 const lihat=new Set(),dobel=W.L.find(r=>{const k=r.f+'|'+r.n.trim().toLowerCase();if(lihat.has(k))return true;lihat.add(k);return false});if(dobel){toast('Nama "'+dobel.n+'" dipakai dua kali di '+dobel.f);return}
 SS().jenisTrx={m:W.m,L:W.L.map(r=>({id:r.id,f:r.f,n:r.n.trim(),a:r.a}))};ST.jt=null;logAct('Mengatur akun per jenis transaksi',W.L.length+' jenis · '+MODE.find(m=>m[0]===W.m)[1]);SIM.commit();toast('Tersimpan. Dipakai oleh: '+MODE.find(m=>m[0]===W.m)[1]);rerender()}
V.addEventListener('change',e=>{const t=e.target;if(t.id==='jtMode'){const W=kerja();W.m=t.value;W.ubah=true;rerender();return}
 const tr=t.dataset&&t.dataset.jt&&t.closest('[data-jtr]');if(!tr)return;const W=kerja(),r=W.L.find(z=>z.id===tr.dataset.jtr);if(!r)return;
 if(t.dataset.jt==='n')r.n=t.value;else{const a=cari(r.f,t.value);if(a==null){toast('Akun "'+t.value+'" tidak ada untuk '+r.f+'. Pilih dari daftar yang muncul.');t.value=r.a?label(r.a):'';return}r.a=a}
 W.ubah=true;
 /* baris digambar di tempat, supaya klik tombol sesudah mengetik tidak hilang */
 if(t.dataset.jt==='a')tr.outerHTML=baris(r);const s=V.querySelector('[data-jtb=simpan]');if(s)s.disabled=false});
V.addEventListener('click',e=>{const b=e.target.closest('[data-jtb]');if(!b)return;const W=kerja(),a=b.dataset.jtb;
 if(a==='simpan'){simpan();return}
 if(a==='tambah'){W.L.push({id:'j'+Date.now().toString(36),f:tabv('jtf',NT),n:'',a:''});W.ubah=true}
 if(a==='hapus'){const id=b.closest('[data-jtr]').dataset.jtr;W.L=W.L.filter(r=>r.id!==id);W.ubah=true}
 if(a==='baku'){if(!window.__dua('Ganti semua jenis dengan daftar bawaan untuk jenis usaha ini?'))return;W.L=baku();W.ubah=true}
 if(a==='batal')ST.jt=null;rerender()});

/* ---------- form jual/beli/biaya ---------- */
const aktif=()=>{const m=aturan().m;return m==='semua'||m==='direktur'&&boleh()};
const pilihan=f=>aturan().L.filter(r=>r.f===f&&tepat(f,r.a));
const sementara=f=>f==='Biaya'&&COA['5399-03']?'5399-03':(pilihan(f)[0]||{}).a||(f==='Penjualan'?'4002-01':'5001-01');
const akunInfo=(f,jt,kat)=>{if(!boleh())return '';if(!jt)return 'Akun terisi setelah jenisnya dipilih.';
 if(jt==='?')return 'Akun sementara '+esc(label(kat))+'. Transaksi menunggu di kotak verifikasi sampai jenisnya dipilih.';
 if(f==='Pembelian'&&perpetual())return TXT_PERP;const k=klien(kat);
 return `COA Coretax: <b>${esc(co(kat)||label(kat))}</b> · Akun klien: ${k?`<b>${esc(k)}</b>`:'belum dipetakan'}`};
const lapangan=(f,x)=>{const L=pilihan(f),kat=x.kat||sementara(f),ada=x.jt==='?'||L.some(r=>r.id===x.jt),lama=!!ST.edit&&!ada;
 const jt=ada?x.jt:lama?'=':L.length===1?L[0].id:'',k=ada||lama?kat:L.length===1?L[0].a:kat;
 return `<label style="grid-column:1/-1">Jenis transaksi<select name="jt">${opt([...(lama?[['=','Tetap seperti sebelumnya: '+(x.jtn||(COA[kat]||[kat])[0])]]:[['','Pilih jenis transaksi']]),...L.map(r=>[r.id,r.n]),['?','Tidak yakin']],jt)}</select><small class="hint" id="jtInfo">${akunInfo(f,jt,k)}</small></label><input type="hidden" name="kat" value="${esc(k)}">`+
 (boleh()?`<label style="grid-column:1/-1">Akun khusus transaksi ini<select name="jtAk">${opt([['','Ikuti jenis transaksi'],...daftar(f).map(a=>[a,label(a)])],ada&&x.jt!=='?'&&L.find(r=>r.id===x.jt).a!==kat?kat:'')}</select></label>`:'')};
const _pj=PG.jual;PG.jual=()=>{const h=_pj(),ed=editRaw('jual')||{};if(!aktif()&&!ed.jt)return h;const f=JB[ST.tab.jbb||'Jual'];
 return h.replace(/<label>(?:Jenis penjualan|Akun biaya)<select name="kat">[\s\S]*?<\/select><\/label>/,'').replace('<label>Tanggal',m=>lapangan(f,ed)+m)};
/* capture: akun harus sudah berganti sebelum pratinjau jurnal dihitung */
V.addEventListener('change',e=>{const t=e.target;if(t.name!=='jt'&&t.name!=='jtAk')return;const f=t.closest('#fDoc');if(!f)return;const E=f.elements,J=f.dataset.jenis,jt=E.jt.value;
 if(t.name==='jt'&&E.jtAk)E.jtAk.value='';const r=pilihan(J).find(z=>z.id===jt),ak=E.jtAk&&E.jtAk.value;
 if(ak&&!r){E.jtAk.value='';toast('Pilih jenis transaksinya dulu')}
 const lama=(editRaw('jual')||{}).kat;E.kat.value=r?ak||r.a:jt==='='&&lama?lama:sementara(J);f.querySelector('#jtInfo').innerHTML=akunInfo(J,jt,E.kat.value)},true);
const _rd=readDocForm;readDocForm=function(f){const x=_rd(f),E=f.elements;if(!E.jt)return x;const jt=E.jt.value,lama=editRaw('jual')||{};
 if(jt==='='){if(lama.jt){x.jt=lama.jt;x.jtn=lama.jtn;x.kat=lama.kat}return x}
 if(jt){const r=pilihan(x.jenis).find(z=>z.id===jt);x.jt=jt;x.jtn=r?r.n:'Tidak yakin';x.kat=E.kat.value}return x};
PREV.doc=previewDoc;
const _sd=submitDoc;submitDoc=function(x,route){const f=route==='jual'&&document.getElementById('fDoc');
 if(f&&f.elements.jt&&!f.elements.jt.value){toast('Pilih jenis transaksi. Kalau ragu, pilih Tidak yakin.');f.elements.jt.focus();return}return _sd(x,route)};

/* ---------- Upload Excel: kolom Jenis transaksi ---------- */
window.__upDaftarJT=()=>aktif()?FORM.flatMap(([f])=>pilihan(f).map(r=>[r.n,f])).concat([['Tidak yakin','Semua']]):[];
/* hasil: jenis yang dipakai, atau null bila akun ditentukan kolom lain atau baris pertama notanya */
window.__upJT=(f,get,pertama,err)=>{if(!aktif()||!FORM.some(z=>z[0]===f))return null;const v=String(get('Jenis transaksi (lihat sheet Daftar)')??'').trim(),k=v.toLowerCase(),ragu={id:'?',n:'Tidak yakin',a:sementara(f)};
 if(k==='tidak yakin')return ragu;
 if(!v){if(!pertama||String(get('Akun (rekap / transaksi lain)')??'').trim()||f==='Penjualan'&&String(get('Jenis penjualan (kosong = domestik)')??'').trim()||f==='Biaya'&&/^\d{4}-\d{2}/.test(String(get('Barang / akun biaya')??'').trim()))return null;return ragu}
 const r=pilihan(f).find(z=>z.n.toLowerCase()===k);if(!r)err.push('Jenis transaksi "'+v+'" tidak ada untuk '+f+'. Lihat sheet Daftar di template');return r||ragu};

/* ---------- kotak verifikasi ---------- */
const _vw=verWarn;verWarn=function(x){if(!x.jt)return _vw(x);
 return (x.jt==='?'?'<div class="note" style="margin-top:10px"><b>Pengirim tidak yakin jenis transaksinya.</b> Klik Ubah, pilih jenisnya, lalu setujui.</div>':`<p class="hint">Jenis transaksi: <b>${esc(x.jtn||'')}</b></p>`)+_vw(x).replace(x.jt==='?'?/<p class="note g"[^>]*>Lolos pemeriksaan otomatis\.<\/p>/:/$^/,'')};
const _ap=approve;approve=function(ids){const ragu=ids.filter(id=>{const d=SS().drafts.find(z=>z.id===id);return d&&d.jt==='?'}),sisa=ids.filter(id=>!ragu.includes(id));
 if(!ragu.length)return _ap(ids);if(sisa.length)_ap(sisa);toast((sisa.length?sisa.length+' transaksi diproses; ':'')+ragu.length+' ditahan karena jenisnya masih "Tidak yakin". Klik Ubah untuk memilih jenisnya.')};
/* tanda di daftar: belum lolos review selama jenisnya belum dipilih */
if(window.__RULES)window.__RULES.push(['jt-ragu','Jenis transaksi belum pasti','Pengirim memilih Tidak yakin; transaksi tertahan sampai jenisnya dipilih','bad']);
const _rj=window.__revJenis;window.__revJenis=(x,add,live)=>{if(x.jt==='?')add('jt-ragu','Jenis transaksi belum dipilih');return _rj?_rj(x,add,live):undefined};
const css=document.createElement('style');css.textContent='#jtKartu td input{width:100%;min-width:min(260px,30vw)}#jtInfo:empty{display:none}#jtInfo{font-weight:400}@media(max-width:700px){#jtKartu td input{min-width:0}}';document.head.appendChild(css);
})();
