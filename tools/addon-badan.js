/* ===== Modul pajak: PPh Badan dan simulasi pajak =====
   Hitungan di web/pph-badan.js, tarif di tax.js, koreksi dari Rekonsiliasi fiskal, izin dan riwayat dijaga core. */
(()=>{
const PB=window.PphBadan,RF=window.RekonFiskal;
const jml=(L,f)=>L.reduce((s,x)=>s+(+f(x)||0),0),rpS=v=>v<0?'('+rp(-v)+')':rp(v);
const bolehAtur=()=>CoreLS.boleh('company:update');
const set=()=>SS().setup,op=()=>PB.orangPribadi(set().bentuk);
const M48='Rp4,8 miliar';
/* omzet tahun lalu: dari SPT Tahunan bila diisi, kalau tidak dari pembukuan tahun lalu */
const omzetLalu=()=>{const s=+((set().saSpt||{}).pered)||0;return s?[s,'SPT Tahunan '+(Y-1)]:LY.pj>0?[LY.pj,'pembukuan '+(Y-1)]:[null,'']};
const layak=()=>PB.layakFinal({tahun:Y,bentuk:set().bentuk,daftar:set().wpTgl,omzetLalu:omzetLalu()[0],umumSejak:+set().umumSejak||0});
window.__skemaDitolak=k=>{if(k!=='final'||set().skema==='final')return '';const l=layak();return l.boleh===false?'PPh final tidak bisa dipilih. '+l.sebab:''};
const pilL=l=>l.boleh===true?pill('Boleh','p-ok'):l.boleh===false?pill('Tidak boleh','p-bad'):pill('Data belum lengkap','p-warn');
const adaIsi=B=>Object.keys(B.E.bal).some(a=>/^[45]/.test(a)&&Math.abs(B.E.bal[a])>.5)||B.pre;
const persenT=v=>pct(v).replace(',0%','%');

/* ---------- PPh Badan ---------- */
const judul=()=>op()?'PPh tahunan':'PPh Badan';
const nama29=B=>B.p29>0?(B.skema==='final'?'Belum disetor':'Kurang bayar'):B.p29<0?'Lebih bayar':'Nihil';
function langkah(B){const pos=jml(B.kor.filter(k=>k[1]>0),k=>k[1]),neg=jml(B.kor.filter(k=>k[1]<0),k=>k[1]);
 const L=[['Laba di pembukuan',B.L.laba],...(pos?[['Ditambah koreksi positif',pos]]:[]),...(neg?[['Dikurangi koreksi negatif',neg]]:[]),...(B.pre?[['Laba sampai tanggal saldo awal',B.pre]]:[]),['Laba fiskal',B.fiskal,1]];
 if(B.skema==='final')return [...L,['Omzet yang dihitung',B.omzetFinal],['PPh final '+persenT(PB.tarifFinal(POS))+' dari omzet'+(B.op?', setelah bebas Rp500 juta pertama':''),B.final,1],['Sudah disetor',-B.kredit],[nama29(B),Math.abs(B.p29),1]];
 if(B.komp)L.push(['Dikurangi rugi tahun '+B.rugi.rinci.filter(x=>x.dipakai).map(x=>x.tahun).join(', '),-B.komp]);
 L.push(['Penghasilan kena pajak (dibulatkan ke ribuan)',B.pkp,1]);
 if(B.op)L.push(['PPh tarif progresif, sebelum PTKP',B.pph,1]);
 else{if(B.fas)L.push([persenT(B.tarif/2)+' × '+rp(B.fas),R(B.fas*B.tarif/2)]);if(B.pkp>B.fas)L.push([persenT(B.tarif)+' × '+rp(B.pkp-B.fas),R((B.pkp-B.fas)*B.tarif)]);L.push(['PPh terutang',B.pph,1])}
 L.push(['Pajak yang sudah dibayar dan dipotong',-B.kredit],[nama29(B),Math.abs(B.p29),1]);return L}
window.__langkahPph=langkah;
const barisL=L=>L.map(([t,v,b])=>`<div><span>${b?'<b>'+esc(t)+'</b>':esc(t)}</span><b>${rpS(v)}</b></div>`).join('');
function catatan(B,l){const N=[],F=SS().fiskal||{},BP=badan(POS),L=window.__usulanFiskal(BP.E),n=RF.perlu(L).length;
 if(B.op)N.push(['',B.skema==='final'?'Ini usaha orang pribadi, jadi PPh Badan tidak berlaku. Yang dihitung PPh final 0,5% dari omzet.':'Ini usaha orang pribadi, jadi PPh Badan tidak berlaku. Angka di bawah memakai tarif progresif dan belum dikurangi penghasilan tidak kena pajak (PTKP).']);
 if(B.skema==='final'&&l.boleh===false)N.push(['','Skema PPh final dipilih, tetapi tidak memenuhi syarat. '+esc(l.sebab)]);
 if(B.skema==='final'&&l.boleh===null)N.push(['','Skema PPh final dipilih, tetapi syaratnya belum bisa diperiksa. '+esc(l.sebab)]);
 if(B.skema!=='final'){if(RF.berubah(F,L,BP.L.laba,window.__ambang()))N.push(['','Angka berubah sejak rekonsiliasi fiskal disetujui. <a href="#rekon-fiskal">Periksa lagi</a>']);
  else if(n)N.push(['',`${n} usulan koreksi fiskal belum diputuskan, jadi angka ini masih bisa berubah. <a href="#rekon-fiskal">Putuskan koreksinya</a>`]);
  else if(!RF.terkunci(F))N.push(['i','Rekonsiliasi fiskal belum disetujui, jadi angka ini masih perkiraan. <a href="#rekon-fiskal">Buka rekonsiliasi fiskal</a>'])}
 return N.map(([c,t])=>`<p class="note ${c}" style="margin:0 0 12px">${t}</p>`).join('')}
/* pajak yang dipotong pelanggan baru bisa dikurangkan bila ada bukti potongnya */
function bukti(cut){const M=window.__matchBP?window.__matchBP():{pairs:[]};const o={'PPh 22':0,'PPh 23':0};M.pairs.forEach(p=>{const j=p.d.pphPelJ==='PPh 22'?'PPh 22':'PPh 23';if(p.st==='Cocok'&&p.d.tgl<=cut)o[j]+=+p.d.pphPel||0});return o}
const daftarKredit=(B,cut)=>{const k=B.kreditRinci,b=bukti(cut);return [['Angsuran PPh 25','Setoran yang dicatat di Bayar pajak',k.pph25,null,'bayar'],['PPh 22 yang dipungut','Dipungut pihak lain atau saat impor',k.pph22,b['PPh 22'],'bupot-pelanggan'],['PPh 23 yang dipotong pelanggan','Dari pelunasan dan jurnal',k.pph23,b['PPh 23'],'bupot-pelanggan'],['Potongan lain','Akun 1423-02',k.lain,0,'bupot-pelanggan']].filter((x,i)=>!i||x[2]>.5)};
function kartuKredit(B,cut){
 if(B.skema==='final')return `<div class="card"><h3>Setoran PPh final</h3><p style="margin-top:0">Disetor tiap bulan, paling lambat tanggal 15 bulan berikutnya.</p><a class="btn s o" href="#bayar">Lihat setoran per bulan</a>${B.lebihPotong>.5?`<p class="note" style="margin:14px 0 0">PPh Rp${rp(B.lebihPotong)} sudah dipotong pihak lain. Potongan ini tidak mengurangi PPh final, jadi perlu diklaim di SPT Tahunan.</p>`:''}</div>`;
 const D=daftarKredit(B,cut),kurang=jml(D,x=>x[3]==null?0:Math.max(0,x[2]-x[3]));
 return `<div class="card"><h3>Pajak yang sudah dibayar dan dipotong</h3>${tbl(['Jenis','>Di buku','>Ada bukti potong'],D.map(([n,,v,b,ke])=>`<tr><td><a href="#${ke}">${n}</a></td><td class="r">${rp(v)}</td><td class="r">${b==null?'–':rp(Math.min(b,v))}</td></tr>`).concat([`<tr class="tot"><td>Jumlah</td><td class="r">${rp(B.kredit)}</td><td></td></tr>`]),'stack')}
 ${kurang>.5?`<p class="note" style="margin:12px 0 0">Rp${rp(kurang)} belum ada bukti potongnya. Minta ke pelanggan, karena tanpa bukti potong pajak ini tidak bisa dikurangkan di SPT.</p>`:''}</div>`}
function kartuSkema(l){const [om,asal]=omzetLalu(),s=set(),b=bolehAtur(),fin=s.skema==='final';
 return `<div class="card"><h3>Skema pajak</h3><div class="rows"><div><span>Dipakai tahun ${Y}</span><b>${fin?'PPh final 0,5% dari omzet':op()?'Tarif umum progresif':'Tarif umum'}</b></div><div><span>Syarat PPh final 0,5%</span>${pilL(l)}</div><div><span>Omzet ${Y-1}</span><b>${om==null?'belum ada':rp(om)}</b></div></div>
 <p style="margin:10px 0">${esc(l.sebab)}</p>${asal?`<p class="hint">Omzet ${Y-1} dari ${asal}.</p>`:''}
 ${l.kurang.some(k=>/^omzet/.test(k))?`<a class="btn s o" href="#sa-cek">Isi omzet ${Y-1}</a>`:''}
 ${b?`<details id="pbAtur"${ST.pbAtur?' open':''} style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Ubah data dan skema</summary><form class="pbForm" style="margin-top:12px" novalidate><div class="form"><label>Tanggal terdaftar NPWP<input type="date" name="wpTgl" max="${SIM.HARI}" value="${esc(s.wpTgl||'')}"></label><label>Tarif umum dipilih sejak tahun (boleh kosong)<input name="umumSejak" inputmode="numeric" maxlength="4" value="${esc(s.umumSejak||'')}"></label><label>Skema tahun ${Y}<select name="skema"><option value="umum">Tarif umum</option><option value="final"${fin?' selected':''}>PPh final 0,5%</option></select></label></div><p class="hint">Isi tahun tarif umum hanya bila perusahaan pernah memberi tahu kantor pajak bahwa memilih tarif umum. Sesudah itu PPh final tidak bisa dipakai lagi.</p><div class="acts" style="justify-content:flex-start"><button class="btn">Simpan</button></div></form></details>`:''}</div>`}
function kartuAngsuran(){const B=badan(POS),a=PB.angsuran(B),penuh=POS>=Y+'-12-31';
 return `<div class="card"><h3>Angsuran PPh 25 tahun ${Y+1}</h3>${B.op?'<p style="margin:0">Dihitung setelah PTKP dan data SPT Tahunan orang pribadi lengkap.</p>':B.skema==='final'?`<p style="margin:0">Selama memakai PPh final, tidak ada angsuran PPh 25. Bila ${Y+1} beralih ke tarif umum, angsuran tahun pertamanya juga nihil.</p>`:`<div class="rows"><div><span>PPh terutang ${Y}</span><b>${rp(B.pph)}</b></div><div><span>Dipotong pihak lain</span><b>${rpS(-B.dipotong)}</b></div><div><span><b>Per bulan (dibagi 12)</b></span><b>${rp(a)}</b></div></div><p class="hint">${penuh?'':`Baru dihitung sampai ${fd(POS)}, jadi masih bisa berubah. `}Berlaku mulai bulan batas lapor SPT Tahunan. Sebelum itu, angsurannya sama dengan Desember ${Y}. Bila ada rugi yang belum terpakai atau penghasilan yang tidak rutin, angsurannya bisa berbeda.</p>`}</div>`}
const masaRows=()=>{const r=[],t=[0,0,0,0,0];for(let m=1;m<=ST.per;m++){const v=[TX.pph21[m],TX.pph22[m],TX.pph23[m],TX.pph42[m],jml(SETOR.filter(s=>s.pajak==='PPh 25'&&s.masa===m),s=>s.nilai)].map(x=>+x||0);v.forEach((x,i)=>t[i]+=x);r.push([BLNL[m-1],v])}return [r,t]};
const dasarHukum=(B,l)=>[...(B.skema==='final'?['UU PPh Pasal 4 ayat (2)']:[...(B.op?['UU PPh Pasal 17 ayat (1) huruf a: tarif progresif orang pribadi']:[B.dasar,'UU PPh Pasal 31E dan SE-02/PJ/2015: tarif separuh untuk bagian laba dari omzet sampai Rp4,8 miliar, bila seluruh penghasilan setahun tidak lebih dari Rp50 miliar']),'UU PPh Pasal 6 ayat (2): rugi dikompensasikan paling lama 5 tahun','UU PPh Pasal 28 dan 29: kredit pajak dan pajak kurang bayar','UU PPh Pasal 25 dan PMK 81/2024: angsuran tahun berikutnya']),l.dasar+': syarat PPh final 0,5%'];
PG['rekap-pph']=()=>{const cut=E().cut,B=badan(cut),l=layak(),kosong=!adaIsi(B);
 const kepala=ph('Pajak',judul(),`Pajak atas laba tahun ${Y}, dihitung sampai ${cutTxt()}.`,kosong?'':'<button type="button" class="btn o" data-pb="excel">Unduh Excel</button>');
 if(kosong)return kepala+`<div class="card"><p class="note i" style="margin:0">Belum ada pendapatan atau biaya sampai ${cutTxt()}. Catat transaksi dulu, lalu buka lagi halaman ini.</p></div><div style="margin-top:16px">${kartuSkema(l)}</div>`;
 const [mr,mt]=masaRows();
 return kepala+catatan(B,l)+`<div class="grid g4 pbKpi">${kpi('chart','c1','Laba fiskal',rps(B.fiskal),B.fiskal<0?'rugi, tidak ada PPh tarif umum':'laba menurut pajak')}${kpi('bank','c3',B.skema==='final'?'PPh final':'PPh terutang',rps(B.pph),B.skema==='final'?'0,5% dari omzet':B.fiskal>0?pct(B.pph/B.fiskal)+' dari laba fiskal':'nihil')}${kpi('check','c2','Sudah dibayar',rps(B.kredit),B.skema==='final'?'setoran PPh final':'angsuran dan potongan')}${kpi('coin',B.p29>0?'c4':'c2',nama29(B),rps(Math.abs(B.p29)),B.p29>0?(B.skema==='final'?'lihat Bayar pajak':'dilunasi sebelum lapor SPT Tahunan'):B.p29<0?'bisa dikembalikan lewat SPT Tahunan':'')}</div>
 <div class="grid g2" style="margin-top:16px"><div class="card"><h3>Cara menghitungnya</h3><div class="rows pbRows">${barisL(langkah(B))}</div>${B.skema!=='final'&&!B.op&&B.pkp?`<p class="hint">${B.fas>=B.pkp?`Seluruh laba kena tarif separuh karena omzet setahun masih di bawah ${M48}.`:B.fas?`Seluruh penghasilan Rp${rp(B.bruto)}. Bagian laba dari ${M48} pertama kena tarif separuh.`:'Seluruh penghasilan lebih dari Rp50 miliar, jadi tidak ada tarif separuh.'}</p>`:''}${B.skema==='final'?'':'<a class="btn s o" href="#rekon-fiskal">Lihat koreksi fiskal</a>'}</div>
 <div style="display:grid;gap:16px;align-content:start">${kartuKredit(B,cut)}${kartuSkema(l)}</div></div>
 <div class="grid g2" style="margin-top:16px">${kartuAngsuran()}<div class="card"><h3>Dasar hukum</h3><ul style="margin:0;padding-left:18px;line-height:1.6">${dasarHukum(B,l).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></div>
 <details class="card" style="margin-top:16px"><summary style="cursor:pointer;font-weight:600">PPh bulanan ${Y}</summary><div style="margin-top:12px">${tbl(['Bulan','>PPh 21','>PPh 22','>PPh 23','>PPh 4(2)','>PPh 25 disetor'],[...mr.map(([b,v])=>`<tr><td>${b}</td>${v.map(x=>`<td class="r">${rp(x)}</td>`).join('')}</tr>`),`<tr class="tot"><td>Jumlah</td>${mt.map(x=>`<td class="r">${rp(x)}</td>`).join('')}</tr>`],'stack')}</div></details>`};

async function unduh(){let W;try{W=await loadXLSX()}catch(e){toast('Excel gagal: '+e.message);return}
 const cut=E().cut,B=badan(cut),l=layak(),wb=W.utils.book_new(),nm=set().nama||'',sah=((SS().fiskal||{})[RF.SAH]||{}).st===RF.SAH;
 const add=(n,rows,w)=>{const ws=W.utils.aoa_to_sheet(rows);ws['!cols']=w.map(wch=>({wch}));W.utils.book_append_sheet(wb,ws,n)};
 add('Perhitungan',[[judul()+' '+nm],['Tahun '+Y+', sampai '+fd(cut)],[B.skema==='final'?'Skema PPh final 0,5%':sah?'Rekonsiliasi fiskal sudah disetujui':'Perkiraan, rekonsiliasi fiskal belum disetujui'],[],['Uraian','Nilai'],...langkah(B).map(([t,v])=>[t,R(v)])],[52,20]);
 add('Koreksi fiskal',[['Koreksi','Pengaruh ke laba'],...B.kor.map(k=>[k[0],R(k[1])])],[56,20]);
 if(B.skema!=='final')add('Kredit pajak',[['Jenis','Tercatat di buku','Sudah ada bukti potong'],...daftarKredit(B,cut).map(([n,,v,b])=>[n,R(v),b==null?'':R(Math.min(b,v))]),['Jumlah',R(B.kredit)]],[36,20,24]);
 if(B.rugi.rinci.length)add('Rugi tahun lalu',[['Tahun','Rugi','Dipakai tahun ini','Sisa','Masih berlaku'],...B.rugi.rinci.map(x=>[x.tahun,R(x.nilai),R(x.dipakai),R(x.sisa),x.berlaku?'Ya':'Tidak'])],[10,18,18,18,14]);
 add('Dasar hukum',[...dasarHukum(B,l).map(x=>[x]),['Syarat PPh final 0,5%: '+l.sebab]],[110]);
 W.writeFile(wb,judul()+' '+nm.replace(/[^\w.-]+/g,' ').trim()+' '+Y+'.xlsx')}

/* ---------- simulasi pajak: hanya hitungan di layar, tidak mengubah pembukuan ---------- */
let SI=null;
function perkiraan(){const B=badan(POS),f=365/Math.min(365,TAHUN.keHari);return {B,f,omzet:R(B.omzet*f),laba:R(B.fiskal*f),bruto:B.bruto*f}}
PG.simulasi=()=>{const P=perkiraan(),B=P.B;
 if(!adaIsi(B))return ph('Analisis','Simulasi pajak','Membandingkan tarif umum dan PPh final 0,5%.')+'<div class="card"><p class="note i" style="margin:0">Belum ada pendapatan atau biaya di tahun buku ini. Catat transaksi dulu, lalu buka lagi halaman ini.</p></div>';
 const key=SS().pid+'|'+Y;if(SI&&SI.key!==key)SI=null;const om=SI?SI.omzet:P.omzet,lb=SI?SI.laba:P.laba,l=layak();
 const A=PB.andai({tahun:Y,op:op(),fiskal:lb,omzet:om,bruto:SI?om:P.bruto,rugi:(set().saPajak||{}).rugi}),fin=set().skema==='final';
 const pilih=A.pilih==='final'?(l.boleh===false?`PPh final lebih kecil Rp${rp(A.hemat)}, tetapi tidak boleh dipakai. ${esc(l.sebab)}`:`PPh final lebih kecil Rp${rp(A.hemat)} setahun.${l.boleh===null?' Syaratnya belum bisa diperiksa. '+esc(l.sebab):''}`):A.pilih==='umum'?`Tarif umum lebih kecil Rp${rp(A.hemat)} setahun.`:'Hasil keduanya sama.';
 const p25=(+set().pph25||0)*12,sel=p25+B.dipotong*P.f-A.umum.pph;
 return ph('Analisis','Simulasi pajak',`Perkiraan pajak setahun penuh ${Y}. Tidak mengubah pembukuan.`)+
 `<form class="card pbSim" novalidate><h3>Perkiraan setahun</h3><div class="form"><label>Omzet setahun (Rp)<input name="omzet" type="number" min="0" step="1" value="${om}"></label><label>Laba fiskal setahun (Rp)<input name="laba" type="number" step="1" value="${lb}"></label></div><p class="hint">${SI?'Memakai angka yang Anda isi.':P.f>1.001?`Dihitung dari angka sampai ${fd(POS)} yang diteruskan sampai akhir tahun.`:`Dari pembukuan sampai ${fd(POS)}.`}</p><div class="acts" style="justify-content:flex-start"><button class="btn">Hitung</button>${SI?'<button type="button" class="btn o" data-pb="reset">Kembali ke angka pembukuan</button>':''}</div></form>
 <div class="grid g3" style="margin-top:16px"><div class="card"><h3>Tarif umum atau PPh final</h3><div class="rows"><div><span>${op()?'Tarif progresif, sebelum PTKP':'Tarif umum'}</span><b>${rp(A.umum.pph)}</b></div><div><span>PPh final 0,5% dari omzet</span><b>${rp(A.final)}</b></div><div><span>Syarat PPh final</span>${pilL(l)}</div></div><p class="note ${A.pilih==='final'&&l.boleh!==true?'':'g'}" style="margin-top:12px">${pilih}</p><p class="hint">Sekarang memakai ${fin?'PPh final':'tarif umum'}. Sesudah memilih tarif umum, tidak bisa kembali ke PPh final. <a href="#rekap-pph">Ubah skema</a></p></div>
 <div class="card"><h3>Batas omzet ${M48}</h3><div class="bar" style="height:16px"><i style="width:${Math.min(100,A.terpakai*100)}%;background:${A.terpakai>.8?'var(--red)':A.terpakai>.6?'var(--orange)':'var(--blue)'}"></i></div><div class="rows" style="margin-top:8px"><div><span>Omzet sampai ${fd(POS)}</span><b>${rp(B.omzet)}</b></div><div><span>Perkiraan setahun</span><b>${rp(om)}</b></div><div><span>Terpakai dari batas</span><b>${pct(A.terpakai)}</b></div></div><p class="hint">${om>PB.BATAS_FINAL?`Bila omzet ${Y} lewat ${M48}, mulai ${Y+1} wajib memakai tarif umum.${set().pkp===false?' Usaha juga wajib dikukuhkan sebagai PKP.':''}`:`Lewat batas ini, PPh final tidak bisa dipakai mulai tahun berikutnya${set().pkp===false?' dan usaha wajib menjadi PKP':''}.`}</p></div>
 <div class="card"><h3>Angsuran PPh 25</h3>${fin?'<p style="margin:0">Tidak ada angsuran selama memakai PPh final.</p>':`<div class="rows"><div><span>Angsuran setahun (${rp(+set().pph25||0)} × 12)</span><b>${rp(p25)}</b></div><div><span>Perkiraan dipotong pihak lain</span><b>${rp(R(B.dipotong*P.f))}</b></div><div><span>Perkiraan PPh terutang</span><b>${rp(A.umum.pph)}</b></div><div><span><b>${sel>0?'Perkiraan lebih bayar':'Perkiraan kurang bayar'}</b></span><b>${rp(Math.abs(R(sel)))}</b></div></div><p class="note ${sel>0?'':'i'}" style="margin-top:10px">${sel>0?(p25?'Pajak yang dibayar di muka lebih besar dari perkiraan pajak setahun. Konsultan bisa mempertimbangkan permohonan pengurangan angsuran.':'Potongan pihak lain sudah lebih besar dari perkiraan pajak setahun.'):sel<0?'Siapkan dana untuk melunasi kekurangannya sebelum SPT Tahunan dilaporkan.':'Pajak di muka sama dengan perkiraan pajak setahun.'}</p>`}</div></div>`};

/* ---------- tindakan ---------- */
V.addEventListener('click',e=>{const b=e.target.closest('[data-pb]');if(!b)return;if(b.dataset.pb==='excel')unduh();if(b.dataset.pb==='reset'){SI=null;rerender()}});
V.addEventListener('toggle',e=>{if(e.target.id==='pbAtur')ST.pbAtur=e.target.open},true);
V.addEventListener('submit',e=>{const f=e.target,c=f.classList;if(!c||!(c.contains('pbForm')||c.contains('pbSim')))return;e.preventDefault();e.stopPropagation();const v=n=>f.elements[n].value.trim();
 if(c.contains('pbSim')){const o=Number(v('omzet')),l=Number(v('laba'));if(v('omzet')===''||v('laba')===''||!(o>=0)||!Number.isFinite(l)){toast('Isi omzet dan laba dengan angka');return}if(l>o&&!window.__dua('Laba lebih besar dari omzet. Tetap dihitung?'))return;SI={key:SS().pid+'|'+Y,omzet:R(o),laba:R(l)};rerender();return}
 try{CoreLS.harus('company:update')}catch(x){toast(x.message);return}
 const s=set(),t=v('wpTgl'),u=v('umumSejak'),k=v('skema');
 if(t&&(!/^\d{4}-\d\d-\d\d$/.test(t)||t>SIM.HARI)){toast('Tanggal terdaftar tidak valid');return}
 if(u&&!(/^\d{4}$/.test(u)&&+u>=1984&&+u<=+SIM.HARI.slice(0,4)+1)){toast('Tahun tarif umum tidak valid');return}
 if(k==='final'){const l=PB.layakFinal({tahun:Y,bentuk:s.bentuk,daftar:t,omzetLalu:omzetLalu()[0],umumSejak:+u||0});if(l.boleh===false){toast('PPh final tidak bisa dipilih. '+l.sebab);return}}
 if(k!==(s.skema||'umum')&&!window.__dua(k==='final'?'Pajak '+Y+' akan dihitung 0,5% dari omzet tiap bulan dan angsuran PPh 25 tidak dipakai. Lanjutkan?':'Pajak '+Y+' akan dihitung dengan tarif umum dari laba fiskal. Lanjutkan?'))return;
 if(t)s.wpTgl=t;else delete s.wpTgl;if(u)s.umumSejak=+u;else delete s.umumSejak;if(k!==(s.skema||'umum'))s.skema=k;
 logAct('Mengubah skema PPh',(k==='final'?'PPh final 0,5%':'Tarif umum')+' '+Y);SIM.commit();rerender();toast('Data skema pajak disimpan')},true);
const css=document.createElement('style');css.textContent='.pbKpi b{font-size:clamp(16px,1.55vw,22px)!important;overflow-wrap:anywhere}.pbRows>div{gap:16px}.pbRows b{overflow-wrap:anywhere}.pbRows>div>b{text-align:right}';document.head.appendChild(css);
})();
