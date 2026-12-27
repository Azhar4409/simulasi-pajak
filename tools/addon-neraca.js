/* ===== Neraca menurut baris Lampiran 1 SPT Badan di Coretax. Penjumlahannya di web/rekon-fiskal.js, pasangan akunnya sama dengan Laba rugi fiskal ===== */
(()=>{
const RF=window.RekonFiskal,namaAkun=a=>COA[a]?COA[a][0]:a;
function susun(){const e=E(),baris=RF.neracaLampiran({kini:e.bal,lalu:window.__saldoAwal(e),laba:e.L.laba,nama:namaAkun,baris:window.__barisL1}),T=t=>baris.find(b=>b.t===t),A=T('Jumlah aset'),P=T('Jumlah liabilitas dan ekuitas');
 /* isi 3200 Laba Ditahan: lampirannya satu baris, rinciannya untuk kertas kerja */
 const SA=window.__saldoAwal(e),ld=[...new Set([...Object.keys(e.bal),...Object.keys(SA)])].filter(a=>/^3200/.test(a)&&a!=='3200-02'),v=(o,k)=>R(-k.reduce((s,a)=>s+(o[a]||0),0)),rinci=[['Laba ditahan tahun-tahun sebelumnya',v(e.bal,ld),v(SA,ld)],['Laba (rugi) tahun berjalan',R(e.L.laba),0],['Dividen',v(e.bal,['3200-02']),v(SA,['3200-02'])]];
 baris.forEach(b=>{if(b.a==='3298'&&b.dari.length===1&&b.dari[0]==='3298-01')b.t+=' (prive)'});
 if(baris.some(b=>b.a==='3200'))baris.push({g:'hd',t:'Rincian 3200 Laba Ditahan'},...rinci.map(([t,kini,lalu])=>({a:'',t,kini,lalu,r:1})),{g:'sub',t:'Jumlah 3200 Laba Ditahan',kini:rinci.reduce((s,x)=>s+x[1],0),lalu:rinci.reduce((s,x)=>s+x[2],0)});
 return {cut:e.cut,laba:e.L.laba,baris,lampiran:window.__lampiranL1(),banding:Math.abs(A.lalu)>=1||Math.abs(P.lalu)>=1,lepas:baris.filter(b=>b.x),kosong:!baris.some(b=>!b.g),imbang:Math.abs(A.kini-P.kini)<1,cocok:Math.abs(A.kini-e.aset)<1}}
PG['neraca-coretax']=()=>{const X=susun(),kepala=ph('Laporan & review','Neraca Coretax','Neraca per '+fd(X.cut)+' dengan nomor dan nama akun '+X.lampiran+'.');
 if(X.kosong)return kepala+'<div class="card"><p class="note i" style="margin:0">Belum ada saldo di periode ini.</p></div>';
 return kepala+(X.imbang&&X.cocok?'':'<p class="note" style="margin:0 0 16px"><b>Neraca belum seimbang.</b> Jangan dipakai untuk SPT dulu, periksa jurnal dan saldo awalnya.</p>')+
 (X.lepas.length?`<p class="note" style="margin:0 0 16px"><b>${X.lepas.length} akun belum punya baris di ${X.lampiran}:</b> ${esc(X.lepas.map(b=>b.a+' '+b.t).join(', '))}. Cek jenis usaha di <a href="#profil">Profil usaha</a> atau pilih barisnya di <a href="#coa-peta">Pemetaan akun</a>.</p>`:'')+
 `<div class="card">${tbl(['No. akun','Nama akun','>'+fd(X.cut),...(X.banding?['>31 Des '+TAHUN.lalu]:[])],X.baris.map(b=>b.g==='hd'?`<tr class="hd"><td colspan="${X.banding?4:3}">${esc(b.t)}</td></tr>`:`<tr class="${b.g||''}"><td>${b.g?'':'<b>'+esc(b.a)+'</b>'}${b.x?' '+pill('belum dipetakan','p-warn'):''}</td><td>${esc(b.t)}${b.laba?'<br><small class="hint">Rinciannya di bawah</small>':b.dari&&b.dari.length>1?`<br><small class="hint">${esc(b.dari.map(namaAkun).join(', '))}</small>`:''}</td><td class="r">${rp(b.kini)}</td>${X.banding?`<td class="r">${rp(b.lalu)}</td>`:''}</tr>`))}
 <p class="hint">Nomor dan nama akun mengikuti Lampiran 1 SPT Badan di Coretax. Beberapa akun pembukuan bisa dijumlahkan ke satu baris. Laba tahun berjalan digabung ke Laba Ditahan karena lampirannya tidak punya baris sendiri.</p></div>`};
window.__neracaCoretax=()=>{const X=susun();return {nama:'Neraca Coretax',judul:'Neraca Menurut Akun Coretax',status:'Akun Coretax '+X.lampiran,kosong:X.kosong,kolom:[{t:'No. akun',p:1},{t:'Nama akun'},{t:fd(X.cut),r:1},...(X.banding?[{t:'31 Des '+TAHUN.lalu,r:1}]:[])],
 baris:X.baris.map(b=>b.g==='hd'?{g:'hd',s:[b.t]}:{g:b.g||'',s:[b.g?'':b.a,b.t+(b.x?' (belum dipetakan)':''),b.kini,...(X.banding?[b.lalu]:[])]})}};
})();
