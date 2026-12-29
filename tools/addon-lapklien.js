/* ===== Laporan hasil untuk klien: ringkasan 1-2 halaman dari KKP, tindak lanjut, dan Monitoring. Layar dan PDF memakai susunan yang sama =====
   Yang disimpan hanya catatan tambahan (per rentang masa) dan nama penyusun, di S.cocok.lap. ===== */
(()=>{
const K=window.Kkp,HAL='kkp-klien',jml=(L,f)=>L.reduce((s,x)=>s+(+f(x)||0),0),MAKS=15;
const bln=L=>K.rentang(L).map(([a,b])=>a===b?BLNL[a-1]:BLNL[a-1]+' s.d. '+BLNL[b-1]).join(', '),lap=()=>window.__bvc.CK().lap||{};
/* satu baris per pajak. Yang dibandingkan hanya masa yang SPT-nya sudah ada, sama dengan kolom Koreksi di KKP */
function hasil(M){const O=window.__kkp.ringkas(window.__kkp.susun(),M.dari,M.sampai),B=M.penuh&&window.__kkp.badan(),L=[];
 const satu=(n,o,p,d)=>{if(p.spt==null&&Math.abs(p.penelaah)<.5&&!(d&&Math.abs(d.penelaah)>=.5))return;L.push({n,spt:p.spt,buku:p.penelaah,kor:p.koreksi,h:K.hasilKlien(p,d,window.__ambang(),bln(o.belum||[]))})};
 O.forEach(o=>{const c=n=>o.baris.find(b=>b.n===n);if(o.n==='PPN'){satu('PPN keluaran',o,c('Pajak Keluaran'),c('DPP penyerahan'));satu('PPN masukan',o,c('Pajak Masukan'))}else satu(o.n,o,c('PPh terutang'),o.baris[0])});
 if(B&&!B.cat){const p=B.baris.find(b=>b.k==='pph');if(p)satu('PPh Badan setahun',B,p)}
 return {L,belum:O.filter(o=>o.belum.length).map(o=>o.n+' '+bln(o.belum))}}
/* SPT sejenis yang tugasnya sama cukup satu baris, batas waktunya yang paling awal */
function gabung(W){const G=new Map();W.forEach(r=>{const t=K.tugasKlien(r),k=r.jalur==='setor'||!r.m?r:r.n+'|'+t,g=G.get(k);if(g){g.M.push(r.m);g.sanksi+=r.sanksi}else G.set(k,{...r,t,M:r.m?[r.m]:[]})});return [...G.values()]}
const sebut=r=>(r.jalur==='setor'?'Setoran ':'')+r.n+(r.M.length?' '+bln(r.M):'');
function susun(){const M=window.__kkp.masa(),TL=[...window.__uji.tl.daftar(M.dari,M.sampai),...(M.penuh?[window.__uji.tl.badan()].filter(b=>b&&b.st):[])],H=hasil(M),n=s=>TL.filter(b=>s.includes(b.st)).length;
 const W=window.__monitorRows().filter(r=>(r.m?r.m>=M.dari&&r.m<=M.sampai:M.penuh)&&K.tugasKlien(r)).sort((a,b)=>a.due<b.due?-1:a.due>b.due?1:0),bp=window.__uji.tl.bukti(M.dari,M.sampai),G=gabung(W),blmSpt=G.filter(r=>r.jalur!=='setor'&&/^(lewat|segera)$/.test(r.st)).map(sebut),lewat=W.filter(r=>r.st==='lewat').length,sanksi=jml(W,r=>r.sanksi);
 const isi=K.simpulKlien({masa:M.teks,ada:H.L.some(x=>x.spt!=null),belum:blmSpt,sebagian:H.belum.length>0,koreksi:TL.length,buka:n(['proses','lewat']),putus:n(['belum','tinjau']),jelas:n(['jelas']),selesai:n(['selesai']),lewat,sanksi:sanksi?rp(sanksi):''}),cat=(lap().cat||{})[M.dari+'-'+M.sampai]||'';
 const tampil=G.slice(0,MAKS),sisa=G.slice(MAKS);
 const bab=[{bab:'Kesimpulan',teks:[...isi,...cat.split('\n').map(s=>s.trim()).filter(Boolean)]},
  {bab:'Hasil per pajak',...(H.L.length?{kolom:[{t:'Pajak'},{t:'Menurut SPT',r:1},{t:'Menurut pembukuan',r:1},{t:'Koreksi',r:1},{t:'Hasil'}],baris:H.L.map(x=>({s:[x.n,x.spt==null?'–':R(x.spt),R(x.buku),x.kor==null?'–':R(x.kor),x.h]}))}:{teks:['Tidak ada pajak yang perlu dibandingkan di masa ini.']})}];
 if(TL.length)bab.push({bab:'Koreksi dan tindak lanjut',kolom:[{t:'Masa dan pajak'},{t:'Koreksi',r:1},{t:'Penyebab'},{t:'Tindak lanjut'},{t:'Dikerjakan oleh'},{t:'Batas waktu',p:1}],baris:TL.map(b=>({s:[(b.m?BLNL[b.m-1]:'Setahun')+', '+b.n+(b.dpp?b.k==='pph21'?' (bruto saja)':' (DPP saja)':''),b.ada?R(b.v):0,b.r?[b.r.kat,b.r.sebab].filter(Boolean).join('. '):b.auto,b.st==='selesai'?'Selesai':b.r&&b.st!=='tinjau'?window.CocokCoretax.PUTUSAN[b.r.putusan]:'Masih kami periksa',b.r&&b.r.siapa||'–',b.r&&b.r.batas?fds(b.r.batas):'–']}))});
 if(W.length||bp.length)bab.push({bab:'Yang perlu diselesaikan',kolom:[{t:'Kewajiban'},{t:'Batas waktu',p:1},{t:'Nilai',r:1},{t:'Perkiraan sanksi',r:1},{t:'Yang perlu dilakukan'}],baris:[...tampil.map(r=>({s:[sebut(r),(r.M.length>1?'mulai ':'')+fds(r.due),r.jalur==='setor'&&r.st!=='hitung'?R(r.kurang||r.bukti||r.nilai):'–',r.sanksi?R(r.sanksi):'–',r.t]})),...(sisa.length?[{s:[sisa.length+' kewajiban lainnya','–',R(jml(sisa,r=>r.jalur==='setor'&&r.st!=='hitung'?r.kurang||r.bukti||r.nilai:0))||'–',R(jml(sisa,r=>r.sanksi))||'–','Rinciannya bisa diminta ke kami']}]:[]),...(bp.length?[{s:['Bukti potong dari pelanggan, '+bln(bp),'–','–','–','Kirim daftar bukti potongnya dari Coretax']}]:[]),...(sanksi?[{g:'sub',s:['Jumlah perkiraan sanksi','','',R(sanksi),'']}]:[])]});
 bab.push({bab:'Catatan',teks:['Koreksi = angka pembukuan dikurangi angka SPT. Angka dalam kurung berarti angka di SPT lebih besar.'+(H.belum.length?' Masa yang SPT-nya belum ada belum ikut dibandingkan.':''),...(sanksi?['Sanksi adalah perkiraan. Jumlah pastinya mengikuti Surat Tagihan Pajak (STP) dari kantor pajak.']:[]),'Laporan ini disusun dari dokumen dan pembukuan yang kami terima sampai '+fd(SIM.HARI)+'.']});
 return {M,TL,cat,bab:bab.map((b,i)=>({...b,bab:i+1+'. '+b.bab}))}}

const JUDUL='Laporan Hasil Pemeriksaan Pembukuan dan SPT';
function pdf(D){const l=lap(),usaha=SS().setup.nama||'',periode='Masa '+D.M.teks;return D.bab.map((b,i,A)=>({usaha,judul:JUDUL,periode,sambung:i?1:0,...b,...(i===A.length-1?{ttd:{usaha:'Disusun oleh',nama:l.oleh||'',jabatan:l.jab||''}}:{})}))}
const angka=v=>typeof v==='number'?LaporanPdf.angka(v):esc(v);
const kartu=b=>`<div class="card lkB" style="margin-top:16px"><h3>${esc(b.bab)}</h3>${(b.teks||[]).map(t=>`<p style="margin:0 0 8px">${esc(t)}</p>`).join('')}${b.kolom?tbl(b.kolom.map(k=>(k.r?'>':'')+k.t),b.baris.map(r=>`<tr${r.g?` class="${r.g}"`:''}>${r.s.map((v,c)=>`<td${b.kolom[c].r?' class="r"':''}>${angka(v)}</td>`).join('')}</tr>`),'stack'):''}</div>`;
function hal(){const D=susun(),l=lap(),p=D.TL.filter(b=>b.st==='belum'||b.st==='tinjau').length,ub=(()=>{try{CoreLS.harus('tax:update');return true}catch(e){return false}})();
 return ph('Pajak','Laporan hasil untuk klien','Ringkasan hasil KKP dalam bahasa sederhana, siap dikirim ke klien. Isi di bawah ini sama dengan PDF-nya.',window.__kkp.pilihMasa()+'<button type="button" class="btn" data-lkpdf>Unduh PDF</button>')+
 (p?`<p class="note" style="margin:0 0 16px">${p} koreksi belum diputuskan. Di laporan tertulis "Masih kami periksa". Sebaiknya <a href="#kkp-semua">putuskan dulu di Ringkasan KKP</a> sebelum dikirim.</p>`:'')+
 (ub?`<div class="card"><h3>Isian laporan</h3><form id="lkF" data-r="${D.M.dari}-${D.M.sampai}"><div class="form"><label style="grid-column:1/-1">Catatan tambahan untuk klien (boleh kosong)<textarea name="cat" maxlength="1000" placeholder="mis. Mohon bukti setor PPN Maret dikirim sebelum tanggal 20">${esc(D.cat)}</textarea></label><label>Disusun oleh<input name="oleh" maxlength="60" autocomplete="off" value="${esc(l.oleh||'')}" placeholder="nama penyusun"></label><label>Jabatan atau nama kantor<input name="jab" maxlength="80" autocomplete="off" value="${esc(l.jab||'')}" placeholder="mis. Konsultan pajak"></label></div><div class="acts" style="justify-content:flex-start;margin-top:10px"><button class="btn s">Simpan isian</button></div></form></div>`:'')+D.bab.map(kartu).join('')}
window.__kkp.tambah([HAL,'Laporan klien',hal]);

/* isian yang belum disimpan tetap ikut: tombol PDF menyimpannya dulu */
function simpan(f){const v=n=>f.elements[n].value.trim(),l=lap(),r=f.dataset.r,cat=v('cat'),oleh=v('oleh'),jab=v('jab');if(cat===((l.cat||{})[r]||'')&&oleh===(l.oleh||'')&&jab===(l.jab||''))return false;
 CoreLS.harus('tax:update');window.__bvc.CK().lap={...l,oleh,jab,cat:{...(l.cat||{}),[r]:cat}};logAct('Mengubah isian laporan klien',window.__kkp.masa().teks);SIM.commit();return true}
V.addEventListener('submit',e=>{if(e.target.id!=='lkF')return;e.preventDefault();e.stopPropagation();try{const u=simpan(e.target);if(u)rerender();toast(u?'Isian laporan disimpan':'Isiannya tidak berubah')}catch(x){toast(x.message)}},true);
V.addEventListener('click',async e=>{const b=e.target.closest('[data-lkpdf]');if(!b)return;const f=document.getElementById('lkF');b.disabled=true;
 try{if(f)simpan(f);const D=susun(),nama=['Laporan klien',SS().setup.nama||'',D.M.teks].join(' ').replace(/[^\w.-]+/g,' ').trim();await window.__glPetak.saveFile(nama+'.pdf',LaporanPdf.buat(pdf(D)),'application/pdf')}
 catch(x){toast('PDF gagal: '+x.message)}finally{b.disabled=false;if(location.hash==='#'+HAL)rerender()}});
window.__lapKlien=()=>pdf(susun());
})();
