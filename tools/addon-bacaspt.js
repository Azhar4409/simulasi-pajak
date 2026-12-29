/* ===== Unggah PDF SPT dan BPE dari Coretax: angkanya dibaca di browser (web/baca-spt.js), diperiksa pengguna, baru dicatat =====
   Pencatatannya lewat jalur yang sama dengan isi manual, jadi tahap, pembetulan, dan nomor BPE dijaga aturan yang sama. ===== */
(()=>{
const BS=window.BacaSpt,BADAN='SPT Tahunan PPh Badan',KUNCI=()=>SS().pid+'|'+Y;
const JD={'SPT Masa PPN':'spt-ppn','SPT Masa PPh Unifikasi':'spt-uni','SPT Masa PPh 21/26':'spt-21',[BADAN]:'badan'};
/* boleh kosong: tidak tertulis di induk SPT-nya */
const OPSI=k=>/^dpp(23|42|22|26)$|^bruto$/.test(k);
let H={k:'',L:[],F:[],gagal:[],sibuk:0};
const st=()=>{if(H.k!==KUNCI())H={k:KUNCI(),L:[],F:[],gagal:[],sibuk:0};return H};
const nmJ=p=>p.jenis===BADAN?BADAN+' '+TAHUN.lalu:p.jenis;
let PJS;
const pustaka=()=>PJS||(PJS=import(new URL('web/pdfjs/pdf.min.mjs',document.baseURI).href).then(m=>{m.GlobalWorkerOptions.workerSrc=new URL('web/pdfjs/pdf.worker.min.mjs',document.baseURI).href;return m}).catch(e=>{PJS=null;throw new Error('pembaca PDF tidak termuat, muat ulang halaman')}));
async function teksPdf(file){const m=await pustaka(),tugas=m.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}),d=await tugas.promise,out=[];
 try{for(let p=1;p<=Math.min(d.numPages,80);p++){const h=await d.getPage(p),v=h.getViewport({scale:1}),t=await h.getTextContent();t.items.forEach(i=>{if(!i.str)return;const q=v.convertToViewportPoint(i.transform[4],i.transform[5]);out.push({p,x:q[0],y:q[1],w:i.width,s:i.str})})}}finally{tugas.destroy()}
 return out}

window.__teksPdf=teksPdf;
/* yang menahan penyimpanan (stop) dan yang cukup diperhatikan (cek) */
function periksa(p){const stop=[],cek=[],S=SS(),npwp=S.setup.npwp,thn=p.jenis===BADAN,mau=thn?+TAHUN.lalu:Y,J=nmJ(p);
 if(p.npwp&&npwp&&!BS.samaNpwp(p.npwp,npwp))stop.push('NPWP di dokumen ('+p.npwp+') bukan NPWP '+(S.setup.nama||'perusahaan ini')+'.');
 else if(!p.npwp)cek.push('NPWP di dokumen tidak terbaca. Pastikan ini milik '+(S.setup.nama||'perusahaan ini')+'.');else if(!npwp)cek.push('NPWP perusahaan belum diisi di Profil, jadi belum bisa dicocokkan.');
 if(p.tahun&&p.tahun!==mau)stop.push(thn?'Ini SPT Tahunan '+p.tahun+'. Di tahun buku '+Y+' yang dicatat SPT Tahunan '+TAHUN.lalu+'.':'Ini SPT tahun '+p.tahun+'. Pindah dulu ke tahun buku '+p.tahun+'.');
 else if(!p.tahun)cek.push('Tahun pajak tidak terbaca. Pastikan ini tahun '+mau+'.');
 const asing=stop.length>0;
 if(!thn&&!p.masa)stop.push('Masa pajak belum terbaca. Pilih masanya.');
 const kosong=SPTJ[J].filter(([k])=>p.nilai[k]==null);
 if(kosong.some(([k])=>!OPSI(k)))stop.push('Belum terisi: '+kosong.filter(([k])=>!OPSI(k)).map(x=>x[1]).join(', ')+'.');
 if(String(p.bpe||'').trim().length<6)stop.push('Nomor BPE belum ada. Unggah BPE-nya juga, atau ketik nomornya.');
 if(!p.lapor)stop.push('Tanggal lapor belum ada.');
 (p.cek||[]).filter(c=>!c.ok).forEach(c=>cek.push('Tidak cocok dengan rumus formulir: '+c.nama+' ('+rp(c.kiri)+' dan '+rp(c.kanan)+'). Bandingkan dengan PDF-nya.'));
 const no=String(p.bpe||'').trim().toUpperCase();
 if(p.masa||thn){const ada=SPT.find(s=>s.jenis===J&&s.masa===(thn?0:p.masa));
  if(!asing&&ada&&no&&String(ada.bpe||'').toUpperCase()===no)return {stop:[],cek:[],sudah:true};
  const sama=!asing&&ada&&!no&&(ada.pb||0)===(p.pb||0)&&SPTJ[J].every(([k])=>p.nilai[k]==null||Math.abs(p.nilai[k]-(+(ada.nilai||{})[k]||0))<=1);if(sama&&SPTJ[J].some(([k])=>p.nilai[k]!=null))return {stop:[],cek:[],sudah:true};
  const pb=ada?+ada.pb||0:-1,sah=ada&&String(ada.bpe||'').trim();
  if(!thn&&p.pbKira){p.pb=sah?pb+1:1;cek.push('Di PDF hanya tertulis "Pembetulan" tanpa nomor. Dicatat sebagai pembetulan '+p.pb+'.')}
  if(!thn){if(sah&&p.pb<=pb)stop.push('Masa ini sudah punya catatan '+(pb?'pembetulan '+pb:'SPT normal')+' dengan BPE '+ada.bpe+'. Kalau catatan itu salah, hapus dulu di daftar SPT tercatat.');
   else if(p.pb>0&&!(sah&&p.pb===pb+1))stop.push('Ini pembetulan '+p.pb+'. Catat dulu '+(p.pb===1?'SPT normalnya':'pembetulan '+(p.pb-1))+'.')}
  else if(ada)cek.push('SPT Tahunan ini sudah tercatat dengan BPE '+(ada.bpe||'–')+'. Kalau disimpan, catatan lamanya diganti.')}
 return {stop,cek,sudah:false}}

const rinciSah=p=>p.rinci&&window.__rinciCocok(p.jenis,p.rinci,p.nilai)?p.rinci:null,lampN=p=>Object.entries(p.lamp||{}).map(([f,L])=>{const l=(FormSpt.uni.LAMPIRAN[f]||FormSpt.p21.LAMPIRAN[f]||{}).label||f;return l+' '+L.length+' baris'}).concat(window.__namaL1(p.l1),window.__namaLb(p.lb));
const masaJ=p=>p.jenis===BADAN?0:p.masa,taruhLamp=p=>{if(p.jenis===BADAN){window.__taruhL1(p.l1,'PDF SPT dari Coretax');window.__taruhLb(p.lb,'PDF SPT dari Coretax')}else window.__lampSpt(p.jenis,p.masa,p.lamp,'PDF SPT dari Coretax')};
const susul=(p,q)=>{if(!q.sudah)return false;const s=SPT.find(x=>x.jenis===nmJ(p)&&x.masa===masaJ(p));return !!s&&(lampN(p).length>0||!window.__rinciSpt(s)&&!!p.rinci&&window.__rinciCocok(p.jenis,p.rinci,s.nilai))};
function kartu(p,i){const q=periksa(p),ls=lampN(p),sl=susul(p,q),J=nmJ(p),thn=p.jenis===BADAN,b=thn||!p.masa?{}:fromBuku(J,p.masa),n=q.stop.length;
 const isi=SPTJ[J].map(([k,l])=>{const v=p.nilai[k],bk=thn||!p.masa?null:Math.round(+b[k]||0),d=v==null||bk==null?null:bk-v;
  return `<tr><td>${esc(l)}</td><td class="r"><input type="number" step="any" data-bs="${i}|${k}" value="${v==null?'':v}" placeholder="${OPSI(k)?'tidak ada di induk':'isi'}" aria-label="${esc(l)}" style="max-width:170px;text-align:right"></td>${thn?'':`<td class="r">${bk==null?'–':rp(bk)}</td><td>${d==null?pill('Belum bisa dibandingkan','p-mute'):Math.abs(d)<=window.__ambang()?pill('Cocok','p-ok'):pill('Beda '+rp(d),'p-warn')}</td>`}</tr>`});
 return `<div class="card bsK" style="margin-bottom:16px"><h3>${esc(J)}${thn?'':' '+(p.masa?BLNL[p.masa-1]:'(masa?)')+' '+(p.tahun||Y)}${p.pb?' '+pill('Pembetulan '+p.pb,'p-info'):''} <span class="m">${q.sudah?pill('Sudah tercatat','p-ok'):n?pill('Belum bisa disimpan','p-warn'):q.cek.length?pill('Periksa dulu','p-warn'):pill('Siap disimpan','p-ok')}</span></h3>
 <p class="hint" style="margin-top:0">${p.files.map(f=>esc(H.F[f]?H.F[f].name:'')).join(' + ')}</p>
 ${rinciSah(p)||ls.length?`<p class="note g" style="margin:0 0 8px">Terbaca juga: ${[rinciSah(p)?'semua baris Induk':'',...ls].filter(Boolean).join(', ')}.</p>`:''}${q.stop.map(t=>`<p class="note w" style="margin:0 0 8px">${esc(t)}</p>`).join('')}${q.cek.map(t=>`<p class="note" style="margin:0 0 8px">${esc(t)}</p>`).join('')}${q.sudah?'':(p.catatan||[]).map(t=>`<p class="note i" style="margin:0 0 8px">${esc(t)}</p>`).join('')}
 ${q.sudah?'':`<div class="form" style="margin-bottom:10px">${!thn&&(!p.masa||p.pilih)?`<label>Masa<select data-bs="${i}|masa"><option value="0">pilih masa</option>${BLNL.map((x,m)=>`<option value="${m+1}"${p.masa===m+1?' selected':''}>${x}</option>`).join('')}</select></label>`:''}<label>Nomor BPE<input data-bs="${i}|bpe" value="${esc(p.bpe||'')}" autocomplete="off"></label><label>Tanggal lapor<input type="date" max="${SIM.HARI}" data-bs="${i}|lapor" value="${esc(p.lapor||'')}"></label></div>
 ${tbl(thn?['Isian','>Menurut SPT']:['Isian','>Menurut SPT','>Menurut pembukuan','Hasil'],isi,'stack')}`}
 <div class="acts" style="margin-top:12px">${sl?`<button type="button" class="btn" data-bsa="susul" data-i="${i}">Simpan rincian formulirnya</button>`:''}${q.sudah?'':`<button type="button" class="btn" data-bsa="simpan" data-i="${i}"${n?' disabled':''}>Simpan SPT ini</button>`}<button type="button" class="btn o" data-bsa="buang" data-i="${i}">${q.sudah?'Tutup':'Batal'}</button></div></div>`}
function layar(ringkas){const h=st(),siap=h.L.filter(p=>{const q=periksa(p);return !q.sudah&&!q.stop.length&&!q.cek.length}).length;
 if(ringkas)return (h.sibuk?'<p class="note i" style="margin:0 0 16px">Membaca PDF…</p>':'')+h.gagal.map(t=>`<p class="note w" style="margin:0 0 16px">${esc(t)}</p>`).join('')+(siap>1?`<div class="acts" style="margin:0 0 16px"><button type="button" class="btn" data-bsa="semua">Simpan ${siap} yang siap</button></div>`:'')+h.L.map(kartu).join('');
 return `<div class="card" style="margin-bottom:16px"><h3>Unggah PDF SPT dari Coretax</h3><p class="hint" style="margin-top:0">Pilih PDF SPT dan BPE-nya sekaligus, boleh beberapa masa. Angkanya terbaca sendiri, lalu periksa sebelum disimpan. Untuk PPN, PPh Unifikasi, PPh 21/26, dan PPh Badan.</p>
 <div class="acts" style="justify-content:flex-start"><label class="btn" style="cursor:pointer">${h.sibuk?'Membaca…':'Pilih PDF'}<input type="file" id="bsIn" multiple accept=".pdf,application/pdf" style="display:none"${h.sibuk?' disabled':''}></label>${siap>1?`<button type="button" class="btn o" data-bsa="semua">Simpan ${siap} yang siap</button>`:''}</div>
 ${h.gagal.map(t=>`<p class="note w" style="margin:10px 0 0">${esc(t)}</p>`).join('')}
 <p class="hint">Pakai PDF asli hasil unduh dari Coretax. Hasil scan atau foto tidak bisa dibaca, jadi isi manual di bawah.</p></div>${h.L.map(kartu).join('')}`}
/* ringkas: hanya hasil bacaannya, karena tombol pilih berkasnya ada di kartu Dokumen masa ini */
window.__bsLayar=ringkas=>'<div id="bsHasil">'+layar(ringkas)+'</div>';window.__bsSibuk=()=>!!st().sibuk;
const lama=PG['upload-spt'];PG['upload-spt']=()=>{const h=lama(),i=h.indexOf('<div class="grid g21">');return i<0?h:h.slice(0,i)+window.__bsLayar()+h.slice(i)};

async function terima(files,simpanan){const h=st();h.sibuk=1;h.gagal=[];rerender();const daftar=[];
 for(const f of files){const n=h.F.push(f)-1;f.__simpan=!!simpanan;
  try{if(!/\.pdf$/i.test(f.name)&&f.type!=='application/pdf')throw new Error('bukan PDF');if(f.size>25e6)throw new Error('lebih dari 25 MB');const r=BS.baca(await teksPdf(f));if(r.alasan)h.gagal.push(f.name+': '+r.alasan);r.hasil.forEach(x=>{if(!x.jenis)h.gagal.push(f.name+': jenis SPT di BPE tidak dikenali.');else daftar.push({...x,file:n})})}
  catch(e){h.gagal.push(f.name+': '+(/password/i.test(e.name+e.message)?'PDF dikunci kata sandi. Buka kuncinya dulu.':/Invalid PDF/i.test(e.message)?'berkas PDF rusak.':e.message))}}
 if(H!==h||h.k!==KUNCI())return;
 /* BPE yang menyusul dipasangkan dengan SPT yang sudah terbaca lebih dulu */
 const kembali=h.L.flatMap(p=>p.asal||[]);h.L=BS.pasangkan([...kembali,...daftar]).map(p=>({...p,nilai:{...p.nilai},pilih:p.jenis!==BADAN&&!p.masa,asal:[...kembali,...daftar].filter(d=>p.files.includes(d.file)&&d.jenis===p.jenis)}));
 /* PDF yang sama terunggah dua kali: cukup satu kartu */
 h.L=BS.tanpaDobel(h.L);
 h.sibuk=0;rerender();const b=document.getElementById('bsHasil');if(b&&h.L.length)b.scrollIntoView({block:'start'})}
window.__bacaSpt=terima;

function catat(p){const J=nmJ(p),thn=p.jenis===BADAN,nilai={...p.nilai};SPTJ[J].forEach(([k])=>{if(nilai[k]==null)delete nilai[k]});
 if(thn)window.__catatBadan({lapor:p.lapor,bpe:p.bpe,nilai,file:'Dibaca dari PDF Coretax'});else window.__catatSpt(J,p.masa,{tgl:p.lapor,bpe:p.bpe,nilai});
 if(rinciSah(p))window.__taruhRinci({bpe:p.bpe},p.rinci);taruhLamp(p)}
/* yang gagal dilewati dan disebut di akhir, supaya yang lain tetap tersimpan */
async function simpan(L){const h=st(),beres=[],gagal=[];for(const p of L){const q=periksa(p);const nama=nmJ(p)+(p.masa?' '+BLNL[p.masa-1]:'');if(q.sudah)continue;
  if(q.stop.length){if(beres.some(z=>z.jenis===p.jenis&&z.masa===p.masa))gagal.push(nama+' ada dua, periksa yang benar');continue}try{catat(p);beres.push(p)}catch(e){gagal.push(nama+': '+e.message)}}
 const pesanG=gagal.length?'. Belum tersimpan: '+gagal.slice(0,2).join('; ')+(gagal.length>2?' dan '+(gagal.length-2)+' lagi':''):'';
 if(!beres.length){if(gagal.length)toast(pesanG.slice(2));return}SIM.commit();h.L=h.L.filter(p=>!beres.includes(p));rerender();
 let kurang='';for(const p of beres)for(const n of p.files){const f=h.F[n];if(!f||f.__simpan)continue;f.__simpan=true;const g=await window.__taruhDok([f],JD[p.jenis],p.jenis===BADAN?0:p.masa);if(g)kurang=g}
 rerender();toast(beres.length+' SPT disimpan dari PDF'+(kurang?'. Berkasnya tidak ikut tersimpan: '+kurang:'')+pesanG)}

V.addEventListener('change',e=>{const t=e.target;if(t.id==='bsIn'){if(t.files.length)terima([...t.files]);return}
 if(!t.dataset||!t.dataset.bs)return;const [i,k]=t.dataset.bs.split('|'),p=st().L[+i];if(!p)return;if(k==='masa')p.masa=+t.value;else if(k==='bpe'||k==='lapor')p[k]=t.value.trim();else if(t.value==='')delete p.nilai[k];else p.nilai[k]=nv(t.value);rerender()});
V.addEventListener('click',e=>{const b=e.target.closest('[data-bsa]');if(!b)return;const h=st(),p=h.L[+b.dataset.i],a=b.dataset.bsa;
 if(a==='semua'){simpan(h.L.filter(x=>{const q=periksa(x);return !q.sudah&&!q.stop.length&&!q.cek.length}));return}
 if(!p)return;if(a==='buang'){h.L.splice(+b.dataset.i,1);rerender();return}if(a==='susul'){CoreLS.harus('tax:update');const s=SPT.find(x=>x.jenis===nmJ(p)&&x.masa===masaJ(p));if(!window.__rinciSpt(s)&&p.rinci&&window.__rinciCocok(p.jenis,p.rinci,s.nilai))window.__taruhRinci(s,p.rinci);taruhLamp(p);h.L.splice(+b.dataset.i,1);logAct('Melengkapi rincian SPT',nmJ(p)+(p.masa?' '+BLNL[p.masa-1]:''));SIM.commit();rerender();toast('Rincian formulir disimpan');return}if(a==='simpan')simpan([p])});
const css=document.createElement('style');css.textContent='#bsHasil{scroll-margin-top:90px}.bsK .note{font-size:14px}';document.head.appendChild(css);
})();
