/* ===== Cara input mengikuti data yang dikirim klien =====
   Isi form dan Scan tidak tampil di menu kecuali dinyalakan Direktur (buku.caraInput.form). Layarnya tetap ada: dipakai untuk
   mengubah transaksi, bayar pajak, dan beli aset. Isi Excel permintaan data di web/minta-data.js. */
(()=>{
const IZIN='input-method:manage',LAMA=['jual','terima-bayar','bayar-banyak','transaksi-lain','scan'];
const tutup=()=>!((SS().caraInput||{}).form),user=()=>SIM.PRS.peran()==='user';
window.__menuTutup=k=>LAMA.includes(k)&&tutup();
/* baris pindah cara di atas halaman input; dipanggil __caraBar */
window.__barMinta=k=>!tutup()?'':`<div class="card carabar"><div class="cbr"><span class="cbl">Data klien</span>${[['upload-gl','Jurnal atau buku besar'],['upload-rekap','Rekap atau laporan'],['upload-transaksi','Rekening koran dan transaksi'],['jurnal-universal','Jurnal penyesuaian']].map(([h,t])=>`<a href="#${h}" class="cb${h===k||h==='jurnal-universal'&&k==='jurnal'?' on':''}">${t}</a>`).join('')}<a href="#tambah" class="cbx">Pilih jenis data</a></div></div>`;

const JALAN={A:['Unggah daftar akun di COA Klien, lalu unggah jurnalnya.',[['upload-gl','Unggah jurnal'],['coa-klien','COA Klien',1]]],
 B:['Unggah rekapnya. Selisih yang ada ditampung dulu, lalu dibenahi di sistem.',[['upload-rekap','Unggah rekap']]],
 C:['Pindahkan datanya ke template Upload Excel, lalu unggah.',[['upload-transaksi','Unggah Excel']]]};
const kartu=j=>{const [cara,T]=JALAN[j.k];return `<div class="card inKartu"><h3>${j.k}. ${esc(j.n)}</h3><p style="margin:0">${esc(j.untuk)}</p><p class="hint" style="margin:0">${esc(cara)}</p>
 <div class="acts" style="justify-content:flex-start;margin-top:auto">${T.map(([h,t,o])=>`<a class="btn${o?' o':''}" href="#${h}">${esc(t)}</a>`).join('')}<button type="button" class="btn o" data-in="minta" data-k="${j.k}">Unduh daftar permintaan</button></div></div>`};
const atur=()=>!CoreLS.boleh(IZIN)||user()?'':`<details class="card" style="margin-top:16px"${ST.inAtur?' open':''} id="inAtur"><summary><b>Pengaturan cara input</b></summary><p>Menu Isi form dan Scan nota sedang <b>${tutup()?'disembunyikan':'ditampilkan'}</b> untuk perusahaan ini. Data yang sudah masuk tidak berubah.</p><div class="acts" style="justify-content:flex-start"><button type="button" class="btn o" data-in="saklar">${tutup()?'Tampilkan Isi form dan Scan':'Sembunyikan Isi form dan Scan'}</button></div></details>`;
const _tb=PG.tambah;PG.tambah=()=>{if(!tutup())return _tb()+atur();
 const L=MintaData.JENIS.filter(j=>!user()||j.k==='C');
 return ph('Pembukuan','Tambah transaksi',user()?'Unggah data usaha Anda, konsultan yang memeriksa.':'Pilih sesuai data yang dikirim klien. Semuanya masuk kotak verifikasi dulu sebelum jadi jurnal.')+
 `<h3 style="margin:4px 0 10px">${user()?'Kirim data':'Data apa yang dikirim klien?'}</h3><div class="grid g3" style="align-items:stretch">${L.map(kartu).join('')}</div>`+
 (user()?'':`<div class="card" style="margin-top:16px"><div class="inBaris"><div><b>Jurnal penyesuaian</b><br><span class="hint">Untuk penyusutan, koreksi, dan transaksi yang tidak ada di data klien.</span></div><a class="btn o" href="#jurnal-universal">Buat jurnal</a></div></div>`)+atur()};

async function unduh(k){let X;try{X=await loadXLSX()}catch(e){toast('Excel gagal: '+e.message);return}
 const nm=SS().setup.nama||'',wb=X.utils.book_new();
 MintaData.susun(k,Y,nm).forEach(s=>{const ws=X.utils.aoa_to_sheet(s.baris);ws['!cols']=s.lebar.map(wch=>({wch}));Object.keys(ws).forEach(c=>{if(ws[c].t==='n'&&ws[c].v>999)ws[c].z='#,##0'});X.utils.book_append_sheet(wb,ws,s.nama)});
 X.writeFile(wb,MintaData.namaFile(k,Y,nm))}
V.addEventListener('click',e=>{const b=e.target.closest('[data-in]');if(!b)return;
 if(b.dataset.in==='minta'){unduh(b.dataset.k);return}
 if(b.dataset.in==='saklar'&&CoreLS.boleh(IZIN)){const on=tutup();if(on)SS().caraInput={form:true};else delete SS().caraInput;ST.inAtur=true;logAct(on?'Menampilkan Isi form dan Scan':'Menyembunyikan Isi form dan Scan','');SIM.commit();rerender();toast(on?'Isi form dan Scan ditampilkan lagi':'Isi form dan Scan disembunyikan')}});

/* versi user: menu Catat, tombol di beranda, dan menu bawah */
const buang=(el,s)=>el.querySelectorAll(s).forEach(a=>a.remove());
const _sb=sidebar;sidebar=function(c){_sb(user()&&tutup()&&c==='tambah'?'upload-transaksi':c);if(user()&&tutup())buang(SB,LAMA.map(k=>`a.i[href="#${k}"]`).join())};
const _rt=route;route=function(){_rt();if(!user()||!tutup())return;
 buang(V,['Jual','Beli','Biaya','terima-bayar','scan'].map(k=>`.pu-aksi [data-pu="${k}"]`).join());
 const b=document.querySelector('#bn a[href="#jual"]');if(b){b.setAttribute('href','#upload-transaksi');b.classList.toggle('on',['tambah','upload-transaksi'].includes(cur()))}};
const css=document.createElement('style');css.textContent='.inKartu{display:flex;flex-direction:column;gap:10px}.inKartu h3{margin:0}.inBaris{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}';document.head.appendChild(css);
})();
