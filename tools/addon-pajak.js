/* ===== Modul pajak: ringkasan, rincian per transaksi, kesiapan data, dan pengaturan =====
   Angka selalu dari rincian pajak yang sama dengan Potensi pajak; tarif dan dasar hukum dari tax.js. */
(()=>{
const PI=window.PajakInti;
const jml=(L,f)=>L.reduce((s,x)=>s+(+f(x)||0),0);
const persen=v=>(v*100).toLocaleString('id-ID',{maximumFractionDigits:2})+'%';
const masaPilih=()=>{const v=+ST.km;return v>=1&&v<=ST.per?v:window.__masaAwal()};
const bukanPkp=()=>SS().setup.pkp===false;

/* ---------- kesiapan data ---------- */
const kesiapan=()=>{const rekap=new Map(),e=EM[12].bal;
 return PI.periksaKesiapan({setup:SS().setup,tahun:Y,posisi:POS,dokumen:docs.filter(x=>!x.auto),semua:SS().docs,draf:SS().drafts.length,mitra:MITRA,masa:x=>mon(x.tgl),
  belumPeta:Object.keys(e).filter(a=>Math.abs(e[a])>=1&&COA[a]&&window.__mapSt&&!window.__mapSt(a).c).sort(),
  rekap:x=>{if(!rekap.has(x.id))rekap.set(x.id,taxOf([x]));return rekap.get(x.id)}})};
const CLS={OK:'p-ok',PERHATIAN:'p-warn',PERIKSA:'p-bad'},LBL={OK:'Siap',PERHATIAN:'Perlu dicek',PERIKSA:'Harus dibetulkan'};
let KS=[];
const kartuKesiapan=()=>{KS=kesiapan();const urut={PERIKSA:0,PERHATIAN:1,OK:2},n=s=>KS.filter(r=>r.status===s).length;
 return `<div class="card" id="siapPajak" style="margin-top:16px"><h3>Kesiapan data pajak <span class="m">${n('OK')} dari ${KS.length} siap</span></h3><p class="hint" style="margin-top:0">Diperiksa dari data yang tersimpan. Angka pajak bisa salah selama masih ada yang harus dibetulkan.</p>${
 tbl(['Pemeriksaan','Status','Temuan',''],KS.map((r,i)=>[r,i]).sort((a,b)=>urut[a[0].status]-urut[b[0].status]).map(([r,i])=>`<tr><td><b>${esc(r.judul)}</b></td><td>${pill(LBL[r.status],CLS[r.status])}</td><td>${esc(r.isi)}</td><td>${r.status==='OK'?'':`${r.docs.length?`<button type="button" class="btn s o" data-pj="docs" data-i="${i}">Lihat</button> `:''}<a class="btn s o" href="#${r.ke}">Buka</a>`}</td></tr>`),'stack')}</div>`};

/* ---------- rincian per transaksi ---------- */
const docDari=id=>docs.find(d=>d.id===id);
function barisPajak(bulan){const out=[];bulan.forEach(m=>window.__rinciPajak(m).forEach(r=>{
  if(r.D.length)r.D.forEach(d=>out.push({m,g:r.g,pj:r.pj,a:r.a,x:docDari(d.id),dpp:+d.dpp||0,p:+d.p||0,ket:r.dh.join(' · ')}));
  else out.push({m,g:r.g,pj:r.pj,a:r.a,x:null,dpp:r.v,p:r.p,ket:r.ket})}));
 return out.sort((a,b)=>((b.x?b.x.tgl:'')+b.m).localeCompare((a.x?a.x.tgl:'')+a.m)||Math.abs(b.p)-Math.abs(a.p))}
const pasalJenis=pj=>({'PPN keluaran':'PPN','PPN masukan':'PPN'}[pj]||(/^PPh (21|22|23|4\(2\)|26)$/.test(pj)?pj:''));
function tarifBaris(b){const j=pasalJenis(b.pj);if(!b.dpp||!j)return null;const v=Math.abs(b.p/b.dpp);
 if(j==='PPN'){const P=PI.ppn(b.x?b.x.tgl:POS),x=b.x;if(!P)return null;const L=x&&x.lines?x.lines.filter(l=>l.ppn):[];
  const l=L[0],tarif=l&&l.tarifP?l.tarifP:P.tarif,frac=l&&l.dppF?l.dppF:P.frac;const sebagian=Math.abs(b.p)<.5?0:Math.abs(b.p)<Math.abs(b.dpp)*tarif/100*frac-Math.max(2,Math.abs(b.p)*.001);if(sebagian===0)return {teks:'Tidak kena PPN',aturan:null,v:0,nol:1};
  return {teks:tarif+'%'+(frac<1?' × '+(Math.abs(frac-11/12)<1e-6?'11/12':persen(frac)):'')+(sebagian?' (sebagian)':''),aturan:Math.abs(tarif-P.tarif)<1e-6?P.aturan:null,v,tarif,frac}}
 if(j==='PPh 21')return {teks:'Tarif efektif '+persen(v),aturan:PI.aturan('PPh 21',b.x?b.x.tgl:POS,'21-100-01'),v};
 const t=b.x&&b.x.pphJ===j&&+b.x.pphT?+b.x.pphT:v,c=PI.cocokkanTarif(j,b.x?b.x.tgl:POS,Math.round(t*1e4)/1e4);return {teks:persen(t),aturan:c.aturan,sah:c.sah,v:t,cek:!c.aturan}}
/* status dokumen: hanya disebut terbit bila nomornya sudah dicatat */
function dokumen(b){const x=b.x;if(!x)return ['Tanpa dokumen','p-mute'];
 if(b.pj==='PPN keluaran'){if(x.retur)return x.nfp?['Nota retur '+x.nfp,'p-ok']:['Nota retur belum dicatat','p-warn'];if(x.nfp)return ['Faktur '+x.nfp,'p-ok'];return x.fp==='Sudah'?['Faktur dibuat, nomor belum dicatat','p-info']:['Belum ada faktur','p-warn']}
 if(b.pj==='PPN masukan')return x.nfp?['Faktur '+x.nfp,'p-ok']:['Nomor faktur belum dicatat','p-warn'];
 if(b.pj==='PPh dipotong pihak lain')return x.nbp?['Bukti potong '+x.nbp,'p-ok']:['Menunggu bukti potong','p-warn'];
 if(/^PPh (21|22|23|4\(2\)|26)$/.test(b.pj)){if(!(+x.pph)&&x.jenis==='Biaya')return ['Belum dipotong','p-bad'];if(!x.nbp&&window.__bupotDoc){const [n,j]=window.__bupotDoc(x,b.pj);if(n)return [n===j?j+' bukti potong terbit':n+' dari '+j+' bukti potong terbit',n===j?'p-ok':'p-warn']}return x.nbp?['Bukti potong '+x.nbp,'p-ok']:['Bukti potong belum terbit','p-warn']}
 return ['–','p-mute']}
const namaDoc=x=>x?(x.no||x.vch||'')+(x.vch&&x.vch!==x.no?' · '+x.vch:''):'';
let BR=[];
function rumus(b,t){if(b.x&&b.x.retur)return `Pengurang karena retur: DPP Rp${rp(Math.abs(b.dpp))}, pajak Rp${rp(Math.abs(b.p))}`;
 if(pasalJenis(b.pj)==='PPN'&&b.x&&b.x.lines){const L=b.x.lines.filter(l=>l.ppn);if(L.length)return L.map(l=>`${esc(l.brg||'Baris')}: Rp${rp(l.dpp)}${l.dppF<1?` × ${Math.abs(l.dppF-11/12)<1e-6?'11/12':persen(l.dppF)} = Rp${rp(l.dppNL)}`:''} × ${l.tarifP}% = Rp${rp(l.ppn)}`).join('<br>')}
 if(t&&t.nol)return 'Tidak ada PPN di transaksi ini. Pastikan barangnya memang dibebaskan atau bukan objek PPN';
 if(!t)return b.x?`Nilai diambil dari jurnal: Rp${rp(b.p)}`:esc(b.ket||'Nilai tetap');
 if(b.x&&PI.bebas(b.x))return `Pajak Rp${rp(b.p)} diambil dari jurnal; dasar pajak Rp${rp(b.dpp)}`;
 return `Rp${rp(b.dpp)} × ${t.teks.replace('Tarif efektif ','')} = Rp${rp(b.p)}`}
function detail(b){const t=tarifBaris(b),[dk,dc]=dokumen(b),x=b.x,al=t&&t.aturan,ra=x&&PI.bebas(x)?PI.bacaDokumen(x).ragu:[];
 const kunciLog=x?[x.no,x.vch].filter(Boolean):[];const log=x?SS().log.filter(l=>kunciLog.some(k=>String(l.d||'').split(' · ').includes(k))):[];
 const br=(a,v)=>`<div><span>${a}</span><b style="text-align:right">${v}</b></div>`;
 return `<div class="card" id="pjDetail" style="margin-bottom:16px"><h3>${esc(b.pj)} · Rp${rp(b.p)} <button type="button" class="btn s o" data-pj="tutup" style="margin-left:auto">Tutup rincian</button></h3><div class="rows">
 ${br('Masa pajak',BLNL[b.m-1]+' '+Y)}${br('Akun asal',esc(b.a)+' '+esc(COA[b.a]?COA[b.a][0]:''))}${x?br('Nomor transaksi',esc(namaDoc(x)))+br('Tanggal',fd(x.tgl))+br('Pelanggan / pemasok',esc(x.mitra&&x.mitra!=='–'?x.mitra:'Tidak dicatat')):''}
 ${br('Dasar pengenaan pajak','Rp'+rp(b.dpp))}${t?br('Tarif',esc(t.teks)+(t.cek?' '+pill('Tidak ada di aturan','p-bad'):'')):''}${br('Perhitungan',rumus(b,t))}
 ${br('Dasar hukum',t&&t.nol?'Belum bisa dipastikan: dibebaskan (UU PPN Pasal 16B) atau bukan objek (Pasal 4A)':al?esc(al.legalRef+', '+al.article):esc((window.__dhPajak||{})[b.pj]||'Belum ada aturan yang cocok'))}${al?br('Berlaku sejak',fd(al.effectiveStart)):''}${br('Dokumen',pill(dk,dc))}</div>
 ${t&&t.cek?`<p class="note w">Tarif ${esc(t.teks)} tidak ada di aturan ${esc(b.pj)} pada ${fd(x.tgl)}. Tarif yang berlaku: ${t.sah.map(persen).join(', ')||'belum tercatat'}.</p>`:''}
 ${al&&al.status!=='VERIFIED'?'<p class="note w">Aturan ini masih perlu ditinjau konsultan.</p>':''}${ra.length?`<p class="note w">${ra.map(esc).join('. ')}.</p>`:''}
 <details${log.length?' open':''} style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Riwayat perubahan (${log.length})</summary>${log.length?tbl(['Waktu','Oleh','Tindakan'],log.map(l=>`<tr><td>${esc(l.t)}</td><td>${esc(l.u)}</td><td>${esc(l.a)}</td></tr>`),'stack'):'<p class="hint">Belum ada perubahan yang tercatat untuk transaksi ini.</p>'}</details>
 ${x?`<div class="acts" style="margin-top:12px;justify-content:flex-start"><button type="button" class="btn s o" data-pj="buka" data-id="${x.id}">Buka jurnalnya</button></div>`:''}</div>`}
const JENIS=['Semua jenis','PPN keluaran','PPN masukan','PPN JLN','PPh 21','PPh 22','PPh 23','PPh 4(2)','PPh 26','PPh 25','PPh dipotong pihak lain'];
const saring=()=>{const f=ST.pjF=ST.pjF||{m:masaPilih(),j:JENIS[0],q:''};if(f.m>ST.per)f.m=ST.per;const q=f.q.trim().toLowerCase();
 return barisPajak(f.m?[f.m]:Array.from({length:ST.per},(_,i)=>i+1)).filter(b=>(f.j===JENIS[0]||b.pj===f.j)&&(!q||[b.a,COA[b.a]&&COA[b.a][0],b.x&&b.x.no,b.x&&b.x.vch,b.x&&b.x.mitra,b.x&&b.x.ket,b.pj].some(v=>String(v||'').toLowerCase().includes(q))))};
function tabelRinci(){BR=saring();const K=jml(BR.filter(b=>b.g==='Kewajiban'),b=>b.p),H=jml(BR.filter(b=>b.g==='Hak'),b=>b.p),batas=200;
 if(!BR.length)return `<p class="note" style="margin:0">Tidak ada pajak yang cocok dengan pilihan ini.${SS().drafts.length?` ${SS().drafts.length} transaksi masih menunggu di <a href="#verifikasi">Kotak verifikasi</a>.`:''}</p>`;
 return tbl(['Tanggal','Transaksi','Pajak','>Dasar pajak','Tarif','>Kewajiban','>Hak','Dokumen',''],BR.slice(0,batas).map((b,i)=>{const t=tarifBaris(b),[dk,dc]=dokumen(b);const n=v=>Math.abs(v)<.5?'0':v<0?'('+rp(-v)+')':rp(v);
  return `<tr><td>${b.x?fds(b.x.tgl):BLN[b.m-1]}</td><td><b>${esc(b.x?b.x.no||b.x.vch:b.ket)}</b><br><small class="hint">${esc(b.x&&b.x.mitra&&b.x.mitra!=='–'?b.x.mitra:b.x?b.x.ket||'':'')}</small></td><td>${esc(b.pj)}<br><small class="hint">${esc(b.a)}</small></td><td class="r">${n(b.dpp)}</td><td>${t?(t.cek?pill(t.teks,'p-bad'):esc(t.teks)):'–'}</td><td class="r">${b.g==='Kewajiban'?n(b.p):''}</td><td class="r">${b.g==='Hak'?n(b.p):b.g==='Final'?'final '+n(b.p):''}</td><td>${pill(dk,dc)}</td><td><button type="button" class="btn s o" data-pj="detail" data-i="${i}">Rincian</button></td></tr>`})
  .concat(`<tr class="tot"><td colspan="5">Jumlah ${BR.length} baris</td><td class="r">${rp(K)}</td><td class="r">${rp(H)}</td><td colspan="2"></td></tr>`),'stack')+(BR.length>batas?`<p class="hint">Menampilkan ${batas} dari ${BR.length} baris. Persempit dengan masa atau pencarian; jumlahnya tetap dari semua baris.</p>`:'')}
PG['rincian-pajak']=()=>{const isi=tabelRinci(),f=ST.pjF;const pil=(id,L,v)=>`<select data-pjf="${id}">${L.map(([k,l])=>`<option value="${esc(k)}"${String(k)===String(v)?' selected':''}>${esc(l)}</option>`).join('')}</select>`;
 return ph('A. Menurut buku','Rincian pajak per transaksi','Dari mana setiap angka pajak berasal. Hanya transaksi yang sudah disetujui; draf dan yang ditolak tidak dihitung.')+
 `<div class="card" style="margin-bottom:16px"><div class="form"><label>Masa pajak${pil('m',[[0,'Januari sampai '+BLNL[ST.per-1]],...BLNL.slice(0,ST.per).map((b,i)=>[i+1,b+' '+Y])],f.m)}</label><label>Jenis pajak${pil('j',JENIS.map(j=>[j,j]),f.j)}</label><label>Cari<input type="search" data-pjf="q" value="${esc(f.q)}" placeholder="Nomor nota, nama, akun" autocomplete="off"></label></div></div>
 <div id="pjSatu"></div><div class="card" id="pjTabel">${isi}</div>`};

/* ---------- ringkasan di dashboard ---------- */
/* bulan sebelum transaksi pertama tidak ditagih: pembukuannya belum ada di sini */
const masaPertama=()=>SIM.masaPertama();
const belumLapor=P=>{const S=new Set(),awal=masaPertama();P.forEach(r=>{if(r.perluLapor&&!r.spt&&r.m>=awal&&/^PPN$|^PPh (21|22|23|4\(2\)|26)$/.test(r.k))S.add((r.k==='PPN'?'SPT Masa PPN':r.k==='PPh 21'?'SPT Masa PPh 21/26':'SPT Masa PPh Unifikasi')+'|'+r.m)});return [...S].map(k=>k.split('|'))};
function ringkas(){const th=tabv('pjr',['Satu masa','Tahun berjalan'])==='Tahun berjalan',m=masaPilih(),bulan=th?Array.from({length:ST.per},(_,i)=>i+1):[m];
 const L=bulan.flatMap(q=>window.__rinciPajak(q)),P=window.__allPem().filter(r=>bulan.includes(r.m)),s=(re,g)=>jml(L.filter(r=>re.test(r.pj)&&(!g||r.g===g)),r=>r.p);
 const pk=s(/^PPN keluaran$/),pm=s(/^PPN masukan$/),jln=s(/^PPN JLN$/),pph=s(/^PPh (21|22|23|4\(2\)|26|25)$/,'Kewajiban'),hakPph=s(/dipotong pihak lain|sudah disetor/,'Hak');
 const bayar=jml(P,r=>Math.min(r.disetor,r.wajib)),kurang=jml(P,r=>r.kurang),BL=belumLapor(P),K=kesiapan(),x=K.filter(r=>r.status==='PERIKSA').length,y=K.filter(r=>r.status==='PERHATIAN').length;
 return `<div id="pjRingkas" style="margin-bottom:16px"><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:12px">${tabs('pjr',['Satu masa','Tahun berjalan'])}${th?`<span class="hint">Januari sampai ${BLNL[ST.per-1]} ${Y}</span>`:`<label class="hint" style="display:inline-flex;gap:8px;align-items:center">Masa <select data-pjf="km">${BLNL.slice(0,ST.per).map((b,i)=>`<option value="${i+1}"${i+1===m?' selected':''}>${b} ${Y}</option>`).join('')}</select></label>`}<a class="btn s o" href="#rincian-pajak" data-pj="asal" data-m="${th?0:m}">Lihat asal angkanya</a></div>
 ${docs.length?'':`<p class="note">Belum ada transaksi yang disetujui, jadi semua angka masih 0.${SS().drafts.length?` ${SS().drafts.length} transaksi menunggu di <a href="#verifikasi">Kotak verifikasi</a>.`:' Mulai dari <a href="#tambah">Tambah transaksi</a>.'}</p>`}
 <div class="grid g4">${kpi('pct','c1',bukanPkp()?'PPN':pk-pm<0?'PPN lebih bayar':'Potensi PPN',bukanPkp()?'–':rp(Math.abs(pk-pm)),bukanPkp()?'Bukan PKP':'keluaran '+rp(pk)+' − masukan '+rp(pm)+(jln?' · belum termasuk PPN jasa luar negeri '+rp(jln):''))}
 ${kpi('coin','c2','Potensi PPh',rp(pph),'yang harus dipotong dan disetor')}${kpi('pay','c4','Kewajiban',rp(jml(P,r=>r.wajib)),'per masa, setelah kompensasi lebih bayar')}${kpi('check','c2','Hak pajak',rp(pm+hakPph),'PPN masukan '+rp(pm)+' · kredit PPh '+rp(hakPph))}
 ${kpi('check','c2','Sudah dibayar',rp(bayar),'dari setoran yang dicatat')}${kpi('warn','c4','Belum dibayar',rp(kurang),kurang>0?P.filter(r=>r.kurang>0).length+' jenis pajak':'tidak ada')}
 ${kpi('send','c3','Belum dilaporkan',BL.length+' SPT',BL.slice(0,2).map(([j,q])=>j.replace('SPT Masa ','')+' '+BLN[q-1]).join(', ')||'tidak ada')}${kpi('shield',x?'c4':'c1','Kesiapan data',x?x+' harus dibetulkan':y?y+' perlu dicek':'Siap',`<a href="#atur-pajak">Lihat pemeriksaan</a>`)}</div></div>`}
{const old=PG.pajak;PG.pajak=()=>{const h=old(),i=h.indexOf('<div class="grid');return i<0?h+ringkas():h.slice(0,i)+ringkas()+h.slice(i)}}
/* Januari-Februari: pajak masa Desember masih dikerjakan, tetapi datanya ada di tahun buku sebelumnya */
const catatanDes=()=>Y>TAHUN.pertama&&Y===+TAHUN.hari.slice(0,4)&&TAHUN.bulan<=2?`<div class="note i" style="margin-bottom:16px;display:flex;gap:12px;flex-wrap:wrap;align-items:center"><span>Pajak masa Desember ${Y-1} disetor dan dilaporkan di Januari ${Y}. Statusnya ada di tahun buku ${Y-1}.</span><button type="button" class="btn s o" data-pj="tahun-lalu">Buka tahun ${Y-1}</button></div>`:'';
['pajak','pajak-saya'].forEach(k=>{const lama=PG[k];PG[k]=()=>{const h=lama(),n=catatanDes(),i=h.indexOf('<div class="card');return !n?h:i<0?h+n:h.slice(0,i)+n+h.slice(i)}});
window.__catatanTempo=()=>{const L=bayarRows().filter(r=>/^Jatuh tempo/.test(r.st)&&r.cls==='p-warn').map(r=>`setor ${r.pajak} ${BLNL[r.masa-1]} paling lambat ${fd(r.due)}`).concat(laporRows().filter(r=>/^Jatuh tempo/.test(r.st)&&(window.__adaObjek(r.jenis,r.masa))).map(r=>`${r.jenis} ${BLNL[r.masa-1]} paling lambat ${fd(r.due)}`));
 return L.length?`<div class="note" style="margin-top:12px">Berikutnya: ${esc(L.slice(0,4).join('; '))}.</div>`:''};

/* ---------- pajak saya: status lapor dan dokumen ---------- */
{const old=PG['pajak-saya'];PG['pajak-saya']=()=>{const h=old();if(!SS().docs.length)return h;const per=ST.per;ST.per=12;let P;try{P=window.__allPem().filter(r=>r.m>=masaPertama()&&r.m<=mon(POS)&&(r.wajib||r.perluLapor||r.spt)&&r.k!=='PPh 25')}finally{ST.per=per}
 const G=new Map();P.forEach(r=>{const j=r.k==='PPN'?'PPN':r.k==='PPh 21'?'Pajak gaji (PPh 21)':'Pajak jasa, sewa & lainnya (PPh Unifikasi)',k=r.m+'|'+j;const g=G.get(k)||{m:r.m,j,spt:null,wajib:0,kurang:0,ntpn:[],lapor:r.lapor,perlu:false};g.spt=g.spt||r.spt;g.wajib+=r.wajib;g.kurang+=r.kurang;if(r.ntpn)g.ntpn.push(r.ntpn);g.perlu=g.perlu||r.perluLapor;G.set(k,g)});
 const L=[...G.values()].filter(g=>g.perlu&&g.m<mon(POS)).sort((a,b)=>b.m-a.m),bl=L.filter(g=>!g.spt);
 const st=g=>g.spt?['Sudah dilaporkan '+fds(g.spt.lapor),'p-ok']:dDiff(SIM.HARI,g.lapor)<0?['Belum dilaporkan, lewat batas','p-bad']:['Belum dilaporkan','p-warn'];
 const dok=g=>[g.wajib<=0?'tidak ada setoran':g.ntpn.length?'bukti bayar ada':g.kurang>1000?'belum dibayar':'nomor bukti bayar belum dicatat',g.spt&&g.spt.bpe?'bukti lapor ada':'bukti lapor belum ada'].join(' · ');
 return h+(L.length?`<div class="card" id="pjLapor" style="margin-top:16px"><h3>Laporan pajak <span class="m">${bl.length?bl.length+' belum dilaporkan':'semua sudah dilaporkan'}</span></h3><p class="hint" style="margin-top:0">Pajak perlu dibayar dan juga dilaporkan. Pelaporannya dikerjakan konsultan di Coretax.</p>${tbl(['Masa','Pajak','Batas lapor','Status','Dokumen'],[...bl,...L.filter(g=>g.spt)].slice(0,12).map(g=>{const [t,c]=st(g);return `<tr><td>${BLNL[g.m-1]}</td><td><b>${esc(g.j)}</b></td><td>${fds(g.lapor)}</td><td>${pill(t,c)}</td><td>${esc(dok(g))}</td></tr>`}),'stack')}</div>`:'')}}

/* ---------- pengaturan pajak ---------- */
const NMS={npwp:'NPWP',pkp:'Status PKP',pkpTgl:'Tanggal pengukuhan PKP',klu:'Kode KLU',skema:'Skema PPh Badan',wpTgl:'Tanggal terdaftar NPWP',umumSejak:'Tarif umum dipilih sejak',pph25:'Angsuran PPh 25',bentuk:'Bentuk usaha',jenisUsaha:'Jenis usaha',ambangPajak:'Batas selisih buku vs Coretax'};
const NJU={U:'Umum',D:'Dagang',M:'Manufaktur',X:'Manufaktur dan dagang',J:'Jasa'};
const nilaiSet=(k,v)=>k==='ambangPajak'&&!v?'Rp1.000 (bawaan)':k==='pkp'?(v===false?'Bukan PKP':'PKP'):v===''||v==null?'kosong':k==='pph25'||k==='ambangPajak'?'Rp'+rp(v):k==='pkpTgl'||k==='wpTgl'?fd(v):k==='skema'?(v==='final'?'PPh final 0,5%':'Tarif umum'):k==='jenisUsaha'?NJU[v]||v:String(v);
let RW=null;
const muatRiwayat=()=>{const p=SS().pid,r=CoreLS.revisi?CoreLS.revisi(p):0;if(RW&&RW.p===p&&RW.r===r)return;RW={p,r,L:RW&&RW.p===p?RW.L:[],muat:true};CoreLS.riwayatPajak(p).then(L=>{RW={p,r,L}},e=>{RW={p,r,L:[],err:e.message}}).then(()=>{if(cur()==='atur-pajak'&&SS().pid===p)rerender()})};
const berlaku=()=>{const e=EM[12],ada=k=>jml(TX[k],v=>Math.abs(v))>0,S=SS().setup,gaji=Array.from({length:12},(_,i)=>window.__g21Lebih?window.__g21Lebih(i+1).v:0).some(v=>v>0);
 return [['PPN',!bukanPkp(),bukanPkp()?'Tidak berlaku karena bukan PKP':'Berlaku karena perusahaan PKP'+(S.pkpTgl?' sejak '+fd(S.pkpTgl):'')],
  ['PPh 21',ada('bruto21')||gaji,'Biaya gaji, upah, atau honor'],['PPh 22',ada('dpp22')||ada('pph22'),'Pemungutan PPh 22 yang dicatat di transaksi'],['PPh 23',ada('dpp23')||docs.some(x=>{const o=window.__objekOf(x);return o&&o.jenis==='PPh 23'}),'Biaya jasa dan sewa selain tanah/bangunan'],
  ['PPh 4(2)',ada('dpp42')||docs.some(x=>{const o=window.__objekOf(x);return o&&o.jenis==='PPh 4(2)'}),'Sewa tanah/bangunan dan pajak final lain'],['PPh 26',ada('dpp26')||ada('pph26'),'Pembayaran ke luar negeri'],['PPh Badan',!PphBadan.orangPribadi(S.bentuk),PphBadan.orangPribadi(S.bentuk)?'Orang pribadi tidak dikenai PPh Badan':S.skema==='final'?'Skema PPh final 0,5%':'Skema tarif umum']]};
PG['atur-pajak']=()=>{muatRiwayat();const s=SS().setup,T=['Kesiapan data','Profil pajak','Tarif & aturan','Akun & objek pajak','Riwayat'],t=tabv('pjs',T);let b='';
 if(t===T[0])b=kartuKesiapan();
 if(t===T[1])b=`<div class="grid g2" style="margin-top:16px"><div class="card"><h3>Profil pajak perusahaan</h3><div class="rows">${Object.keys(NMS).map(k=>`<div><span>${NMS[k]}</span><b>${esc(k==='npwp'?PI.samarkan(s.npwp)||'kosong':nilaiSet(k,s[k]))}</b></div>`).join('')}<div><span>Tahun pajak</span><b>${Y}</b></div></div><div class="acts" style="margin-top:12px;justify-content:flex-start"><a class="btn s o" href="#profil">Ubah profil</a><a class="btn s o" href="#kalender">Ubah angsuran PPh 25</a></div></div>
  <div class="card"><h3>Pajak yang berlaku</h3><p class="hint" style="margin-top:0">Ditentukan dari status perusahaan dan transaksinya, tidak dipasang semua.</p>${tbl(['Pajak','Status','Alasan'],berlaku().map(([n,a,k])=>`<tr><td><b>${n}</b></td><td>${pill(a?'Berlaku':'Belum ada objek',a?'p-ok':'p-mute')}</td><td>${esc(k)}</td></tr>`),'stack')}</div></div>`;
 if(t===T[2]){const J=['PPN','PPh 21','PPh 22','PPh 23','PPh 4(2)','PPh 26','PPh Badan'],j=J.includes(ST.pjJ)?ST.pjJ:'PPN',tg=ST.pjT||POS;const L=TAX_RULES.filter(r=>r.taxType===j).sort((a,b)=>a.objectName.localeCompare(b.objectName)||b.effectiveStart.localeCompare(a.effectiveStart));const on=r=>r.effectiveStart<=tg&&(!r.effectiveEnd||tg<=r.effectiveEnd);
  b=`<div class="card" style="margin-top:16px"><h3>Tarif menurut tanggal berlaku</h3><p class="hint" style="margin-top:0">Tarif dipilih otomatis dari tanggal transaksi. Aturan lama disimpan supaya transaksi lama tidak ikut berubah.</p><div class="form"><label>Jenis pajak<select data-pjf="J">${J.map(x=>`<option${x===j?' selected':''}>${x}</option>`).join('')}</select></label><label>Berlaku pada tanggal<input type="date" data-pjf="T" value="${esc(tg)}"></label></div>
  ${tbl(['Objek','Tarif','Berlaku','Dasar hukum','Status'],L.map(r=>`<tr${on(r)?'':' style="opacity:.6"'}><td><b>${esc(r.objectName)}</b><br><small class="hint">${esc(r.formula)}</small></td><td>${r.rate==null||(j==='PPh 21')?'Tarif efektif / progresif':persen(r.rate)}</td><td>${fd(r.effectiveStart)} – ${r.effectiveEnd?fd(r.effectiveEnd):'sekarang'}</td><td>${esc(r.legalRef+', '+r.article)}</td><td>${on(r)?pill('Berlaku','p-ok'):pill('Tidak berlaku','p-mute')}${r.status==='VERIFIED'?'':' '+pill('Perlu ditinjau','p-warn')}</td></tr>`),'stack')}</div>`}
 if(t===T[3]){const e=EM[12].bal,L=Object.keys(COA).filter(a=>/^[45]|^1(401|5)/.test(a)&&Math.abs(e[a]||0)>=1).sort();
  b=`<div class="card" style="margin-top:16px"><h3>Akun dan objek pajaknya</h3><p class="hint" style="margin-top:0">Akun yang dipakai tahun ini. Objek pajak mengikuti COA Coretax yang dipetakan ke akun itu.</p>${L.length?tbl(['Akun','>Saldo','COA Coretax','Objek PPh','Koreksi fiskal'],L.map(a=>{const c=window.__mapSt(a).c;return `<tr><td><b>${esc(a)}</b> ${esc(COA[a][0])}</td><td class="r">${rp(e[a])}</td><td>${c?esc(c[0]+' '+c[1]):pill('Belum dipetakan','p-warn')}</td><td>${c&&c[8]?esc(c[8])+(c[9]?'<br><small class="hint">'+esc(c[9])+'</small>':''):'–'}</td><td>${c&&c[7]?esc(c[7]):'–'}</td></tr>`}),'stack'):'<p class="hint">Belum ada akun yang dipakai.</p>'}<div class="acts" style="margin-top:12px;justify-content:flex-start"><a class="btn s o" href="#coa-peta">Ubah pemetaan</a><a class="btn s o" href="#data-pajak-master">Data pajak barang & partner</a></div></div>`}
 if(t===T[4])b=`<div class="card" style="margin-top:16px"><h3>Riwayat perubahan profil pajak</h3>${RW.err?`<p class="note w">Riwayat tidak bisa dibaca: ${esc(RW.err)}</p>`:RW.L.length?tbl(['Waktu','Oleh','Yang berubah','Dari','Menjadi'],RW.L.flatMap(r=>r.changes.map(c=>`<tr><td>${esc(new Date(r.at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}))}</td><td>${esc(r.byName)}</td><td><b>${esc(NMS[c.key]||c.key)}${c.year?' '+esc(c.year):''}</b></td><td>${esc(nilaiSet(c.key,c.from))}</td><td>${esc(nilaiSet(c.key,c.to))}</td></tr>`)),'stack'):`<p class="hint">${RW.muat?'Memuat riwayat…':'Belum ada perubahan yang tercatat.'}</p>`}</div>`;
 return ph('Pajak','Pengaturan pajak','Data yang menentukan hitungan pajak '+esc(s.nama)+'.')+tabs('pjs',T)+b};

/* ---------- menu ---------- */
/* semua halaman pajak di sidebar jadi tujuh menu (window.__menuPajak); halaman lain jadi tab di dalamnya, dashboard dan Pajak saya lewat pencarian */
{const G=['Pajak','A. Menurut buku','B. Menurut Coretax','C. Buku vs Coretax','Akhir tahun'],P=window.__menuPajak,ik={},at=MENU.findIndex(g=>G.includes(g[0]));
 MENU.forEach(g=>g[1].forEach(m=>{ik[m[0]]=m[2]}));
 for(let n=MENU.length-1;n>=0;n--)if(G.includes(MENU[n][0]))MENU.splice(n,1);
 MENU.splice(at,0,['Pajak',P.map(([k,l,ic])=>[k,l,ic||ik[k]||'dok'])]);
 [['atur-pajak','Pengaturan pajak','gear','Pengaturan › Profil & pengaturan'],['bukti-potong','Pemotongan & bukti potong','dok'],['spt-masa','SPT Masa','send'],['rincian-pajak','Rincian pajak per transaksi','list']].forEach(([k,l,ic,g])=>{if(!ALL.some(z=>z.k===k))ALL.push({k,l,ic,g:g||'Pajak'})});
 ALL.forEach(z=>{const m=P.find(p=>p[0]===z.k||p[3].some(t=>t[0]===z.k));if(m)z.g=m[3].length?'Pajak › '+m[1]:'Pajak'})}

/* ---------- tindakan ---------- */
const segar=()=>{const t=document.getElementById('pjTabel');if(t)t.innerHTML=tabelRinci();const d=document.getElementById('pjSatu');if(d)d.innerHTML=''};
const ubahF=t=>{const k=t.dataset.pjf;if(k==='km'){ST.km=+t.value;rerender();return}if(k==='J'){ST.pjJ=t.value;rerender();return}if(k==='T'){ST.pjT=t.value;rerender();return}
 ST.pjF[k]=k==='m'?+t.value:t.value;segar()};
V.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.pjf&&e.target.dataset.pjf!=='q')ubahF(e.target)});
V.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.pjf==='q')ubahF(e.target)});
V.addEventListener('click',e=>{const b=e.target.closest('[data-pj]');if(!b)return;const a=b.dataset.pj,d=document.getElementById('pjSatu');
 if(a==='detail'&&BR[+b.dataset.i]){d.innerHTML=detail(BR[+b.dataset.i]);d.scrollIntoView({block:'start',behavior:'smooth'})}
 if(a==='asal'){ST.pjF={m:+b.dataset.m,j:JENIS[0],q:''};return}
 if(a==='tahun-lalu'){CoreLS.gantiTahun(Y-1);return}
 if(a==='tutup')d.innerHTML='';
 if(a==='buka'||a==='docs'){const L=a==='buka'?[docDari(+b.dataset.id)]:KS[+b.dataset.i].docs;window.__tlOpen({k:'vchs',t:a==='buka'?'Jurnal transaksi':KS[+b.dataset.i].judul,rows:L.filter(Boolean).map(x=>({id:x.id,t:x.tgl||'',v:x.vch||x.no||'',ket:[x.mitra&&x.mitra!=='–'?x.mitra:'',x.ket].filter(Boolean).join(' · '),n:x.total||0})),kol:'>Nilai'})}});
const css=document.createElement('style');css.textContent='#pjSatu,#pjDetail{scroll-margin-top:90px}#pjDetail h3{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#pjDetail .rows>div{align-items:flex-start;gap:16px}#pjDetail .rows b{max-width:65%;overflow-wrap:anywhere}#pjRingkas .grid{align-items:stretch}#pjRingkas select{background:var(--card);border:1px solid var(--line);border-radius:10px;min-height:40px;padding:0 10px;color:var(--ink)}@media(min-width:601px){#pjTabel th,#pjTabel td{padding-inline:5px}#pjTabel th:first-child,#pjTabel td:first-child{white-space:nowrap}}';document.head.appendChild(css);
})();
