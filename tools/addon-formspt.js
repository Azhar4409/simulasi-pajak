/* ===== Dokumen pajak dari Coretax dibagi per SPT; SPT Masa PPN, PPh Unifikasi, dan PPh 21/26 mengikuti formulirnya =====
   Isi Induk dan lampiran disimpan di S.cocok, bukan di SPT-nya: catatan SPT yang sudah ber-BPE dikunci server. Isi Induk diikat ke nomor BPE, jadi pembetulan punya isinya sendiri. Formulir A2, B2, dan Daftar-I memakai daftar yang sudah dipakai Uji kewajiban (cocok.fk, cocok.fm, dan cocok.bpd).
   Empat angka utama SPT yang sudah ber-BPE tidak diubah di sini; perubahannya lewat pembetulan. ===== */
(()=>{
const PPN='SPT Masa PPN',UNI_='SPT Masa PPh Unifikasi',P21_='SPT Masa PPh 21/26',B=window.__bvc,bisa=()=>SIM.PRS.peran()!=='user'&&CoreLS.boleh('tax:update');
const kini=()=>{const v=+ST.km;return v>=1&&v<=ST.per?v:window.__masaAwal()},sptM=(j,m)=>SPT.find(s=>s.jenis===j&&s.masa===m)||null,adaBpe=s=>!!(s&&String(s.bpe||'').trim());
const pilihM=()=>`<label class="hint" style="display:inline-flex;gap:8px;align-items:center">Masa <select data-l4s="km">${BLNL.slice(0,ST.per).map((b,i)=>`<option value="${i+1}"${i+1===kini()?' selected':''}>${b} ${Y}</option>`).join('')}</select></label>`;

/* ---------- tiga SPT, satu cara kerja. tb: lampiran yang disimpan di daftar milik Uji kewajiban ---------- */
const NM={dppK:'DPP penyerahan',ppnK:'PPN keluaran',dppM:'DPP masukan',ppnM:'PPN masukan',pph23:'PPh 23',pph42:'PPh 4(2)',pph22:'PPh 22',pph26:'PPh 26',pph:'PPh 21/26 dipotong'};
const SK={'dk-ppn':{F:FormSpt.ppn,J:PPN,sim:'ppn',tb:{A2:'fk',B2:'fm'},berkas:['spt-ppn','fk','fm','pib'],desk:'Isi SPT yang dilaporkan di Coretax, disusun seperti formulir resminya: Induk dan lampiran A1 sampai C.',
  tab:f=>f+' '+FormSpt.LAMPIRAN[f].nama,ket:D=>' Jumlahnya masuk ke Induk butir '+D.induk+'.',ringkas:n=>({IC:[n.dppK],IIIA:[null,null,n.ppnK],IIG:[n.dppM]}),catRingkas:n=>'PPN masukan yang tercatat Rp'+rp(+n.ppnM||0)+', belum termasuk kompensasi.',tanpa:h=>h.tanpa.A2+h.tanpa.B2?(h.tanpa.A2+h.tanpa.B2)+' faktur nomornya tidak 17 angka atau kode transaksinya tidak dikenali, jadi belum masuk ke baris mana pun.':'',
  wajib:(f,r)=>r.tgl&&(r.nfp||r.no)&&(r.dpp||r.ppn)?'':'Isi nomor, tanggal, dan nilainya dulu',kaki:'Kolom dan rumusnya sama di PER-12/PJ/2026 yang berlaku sejak 1 Oktober 2026.'},
 'dk-uni':{F:FormSpt.uni,J:UNI_,sim:'uni',tb:{D1A:'bpd',D1B:'bpd'},berkas:['spt-uni','bpd'],desk:'PPh 4(2), 15, 22, 23, dan 26 dilaporkan dalam satu SPT. Susunannya seperti formulir resminya: Induk, Daftar-I, Daftar-II, dan Lampiran-I.',
  tab:f=>FormSpt.uni.LAMPIRAN[f].label,ket:()=>'',ringkas:n=>Object.fromEntries(['42','22','23','26'].map(k=>['P'+k,[null,null,null,n['pph'+k]]])),catRingkas:()=>'',tanpa:h=>h.tebak?h.tebak+' baris tidak punya kode jenis setoran, jadi ditempatkan menurut kode objek atau jenis pajaknya. Periksa lagi.':'',
  wajib:(f,r)=>{const k=FormSpt.uni.lengkapi(r);return k.length?'Isi '+k[0]+' dulu':/^D2/.test(f)||r.tgl&&r.no?r.dpp||r.pph?'':'Isi nilainya dulu':'Isi nomor dan tanggalnya dulu'},kaki:'Formulirnya sama di PER-12/PJ/2026 yang berlaku sejak 1 Oktober 2026.',contoh:{no:'2600ABC12',jenis:'PPh Pasal 23',kop:'24-104-01',objek:'Jasa teknik',dpp:10000000,tarif:2,pph:200000,kjs:'411124-100'},
  banding:[['Daftar-I','d1'],['Daftar-II','d2'],['Lampiran-I','l1']],catBanding:'Menurut Induk = setor sendiri + pemotongan, sebelum dikurangi PPh ditanggung pemerintah.'},
 'dk-21':{F:FormSpt.p21,J:P21_,sim:'p21',tb:{},berkas:['spt-21'],desk:'PPh yang dipotong dari gaji, upah, honor, dan penghasilan orang pribadi lainnya. Susunannya seperti formulir resminya: Induk, L-IA, L-IB, L-II, dan L-III.',
  tab:f=>FormSpt.p21.LAMPIRAN[f].label,ket:D=>D.label==='L-IB'?' Dipakai di masa Desember, atau di masa pegawai berhenti.':D.label==='L-II'?' Ini rekap setahun, jadi tidak ikut dijumlahkan ke Induk.':'',ringkas:n=>({B1:[n.pph]}),catRingkas:n=>'PPh 21 dan 26 digabung, dengan penghasilan bruto Rp'+rp(+n.bruto||0)+'.',tanpa:()=>'',
  wajib:(f,r)=>{const k=FormSpt.p21.lengkapi(f,r);return k.length?'Isi '+k[0]+' dulu':r.tgl&&r.no?r.bruto||r.pph?'':'Isi nilainya dulu':'Isi nomor dan tanggalnya dulu'},kaki:'Formulirnya sama di PER-12/PJ/2026 yang berlaku sejak 1 Oktober 2026.',
  contoh:{npwp:'3201010101010001',nama:'Budi (contoh)',no:'2600ABC12',tgl:Y+'-01-31',jenis:'PPh Pasal 21',kop:'21-100-01',objek:'Penghasilan pegawai tetap',bruto:10000000,tarif:2,pph:200000,neg:'IDN',kjs:'411121-100',masa:'01-12/'+Y},contohL3:{kop:'21-100-07',objek:'Imbalan kepada tenaga ahli',pph:250000},
  banding:[['L-IA','l1a'],['L-IB','l1b'],['L-III','l3']],catBanding:'L-II tidak dihitung di sini karena isinya rekap setahun.',bruto:1}};
const kunciS=j=>Object.keys(SK).find(k=>SK[k].J===j),aktif=()=>SK[cur()];
/* pembagian pasal: PPh 15 punya pasal sendiri, dan tulisan "PPh Pasal 22" dikenali. Sebelumnya keduanya terhitung PPh 23 */
const _uc=window.__uniC;window.__uniC=j=>FormSpt.uni.pasalDari('',j)||_uc(j);

/* ---------- lampiran ---------- */
const FMx=k=>Object.keys(k.F.LAMPIRAN),simpanan=(k,f)=>{const C=B.CK();if(k.tb[f])return C[k.tb[f]];C[k.sim]=C[k.sim]||{};return C[k.sim][f]=C[k.sim][f]||[]};
const milik=(r,m)=>(r.m||mon(r.tgl))===m,tabelnya=(f,r)=>!/^D1/.test(f)||(r.tb==='B')===(f==='D1B'),barisL=(k,f,m)=>{const C=B.CK(),L=k.tb[f]?C[k.tb[f]]:(C[k.sim]||{})[f]||[];return L.filter(r=>milik(r,m)&&tabelnya(f,r)&&!r.ign)};
const kunciD=(k,f,m)=>(f==='D1B'?f:k.tb[f]||f)+'|'+m,semuaL=(k,m)=>Object.fromEntries(FMx(k).map(f=>[f,barisL(k,f,m)])),sumber=(k,f,m)=>{const C=B.CK();return f==='B2'?C.fmUp[m]:C.lmp[kunciD(k,f,m)]};
const idBaru=()=>{const C=B.CK();C.n=(C.n||0)+1;return 'r'+C.n},taruhIsi=(k,f,L)=>{const C=B.CK();if(k.tb[f])C[k.tb[f]]=L;else C[k.sim][f]=L};
function taruhL(k,f,m,rows,dari,tambah){const C=B.CK(),L=simpanan(k,f),sisa=tambah?L:L.filter(r=>!(milik(r,m)&&tabelnya(f,r)));
 taruhIsi(k,f,[...sisa,...rows.map(r=>({...r,...(f==='D1B'?{tb:'B'}:{}),id:idBaru(),m}))]);if(dari!=null){if(f==='B2')C.fmUp[m]=dari;else C.lmp[kunciD(k,f,m)]=dari}}
window.__lampSpt=(j,m,lamp,dari)=>{const k=SK[kunciS(j)];if(k)Object.entries(lamp||{}).forEach(([f,L])=>taruhL(k,f,m,L,dari))};
const bpeK=s=>String(s&&s.bpe||'').trim().toUpperCase().replace(/\s+/g,' '),rinciOf=window.__rinciSpt=s=>bpeK(s)&&(B.CK().ppnI||{})[bpeK(s)]||null;
const taruhR=window.__taruhRinci=(s,r)=>{const C=B.CK();(C.ppnI=C.ppnI||{})[bpeK(s)]=Object.fromEntries(Object.entries(r).filter(([,v])=>v.some(x=>x!=null)))};

/* SPT yang dicatat ringkas hanya punya angka utama: ditaruh di baris jumlahnya */
const isiInduk=(k,s)=>s?rinciOf(s)||k.ringkas(s.nilai||{}):{},v0=x=>x==null||x===''?null:+x;
/* kolom yang dihitung sendiri: 1 = semua, atau daftar kolomnya */
const oto=(kol,a)=>a===1?kol:a||[];

function tabelInduk(k,r,edit){const h=edit?k.F.hitung(r):r,K=k.F.kolom;
 return `<div class="scroll"><table class="fsI${K.length<2?' fsI1':''}"><thead><tr><th colspan="2">Uraian</th>${K.map(t=>`<th class="r">${t}<br><small>(Rupiah)</small></th>`).join('')}</tr></thead><tbody>${k.F.bagian(r).map(b=>`<tr class="fsB"><td>${b.no}.</td><td colspan="${K.length+1}">${esc(b.judul)}</td></tr>`+b.baris.map(([q,no,u,kol,auto,tebal])=>`<tr${auto===1||tebal?' class="fsJ"':''}><td>${no}</td><td>${esc(u)}</td>${K.map((t,c)=>{if(!kol.includes(c))return '<td class="fsX"></td>';const v=v0(((h||{})[q]||[])[c]);
  return edit?oto(kol,auto).includes(c)?`<td class="r"><output data-fo="${q}|${c}">${v==null?'–':rp(v)}</output></td>`:`<td class="r"><input type="number" step="any" data-fi="${q}|${c}" value="${v==null?'':v}" aria-label="${esc(b.no+' '+no+' '+u+', '+t)}"></td>`:`<td class="r">${v==null?'<span class="hint">–</span>':rp(v)}</td>`}).join('')}</tr>`).join('')).join('')}</tbody></table></div>`}

function kartuInduk(k,m,s){const E=ST.fsE&&ST.fsE.m===m&&ST.fsE.J===k.J&&ST.fsE.pid===SS().pid?ST.fsE:null,kunci=adaBpe(s);
 if(E)return `<form id="fsForm" class="card" novalidate><h3>Isi Induk ${k.J}</h3><p class="hint" style="margin-top:0">Baris jumlah dihitung sendiri. Baris yang tidak ada di SPT boleh dikosongkan.</p>
  ${E.pesan?`<p class="note w" style="margin:0 0 12px">${esc(E.pesan)}</p>`:''}${kunci?'':`<div class="form" style="margin-bottom:12px"><label>Nomor BPE<input name="bpe" value="${esc(E.bpe||'')}" autocomplete="off"></label><label>Tanggal lapor<input type="date" name="lapor" max="${SIM.HARI}" value="${esc(E.lapor||'')}"></label>${k.bruto?`<label>Penghasilan bruto<input type="number" step="any" name="bruto" value="${E.bruto==null?'':E.bruto}"><small class="hint">Tidak ada di Induk. Ambil dari jumlah L-IA, L-IB, dan L-III.</small></label>`:''}</div>`}
  ${tabelInduk(k,E.r,true)}<div class="acts" style="margin-top:12px"><button class="btn" type="submit">Simpan Induk</button><button class="btn o" type="button" data-fs="lamp">Isi dari lampiran</button><button class="btn o" type="button" data-fs="batal">Batal</button></div></form>`;
 const ri=rinciOf(s),R=ri?k.F.rumus(ri):[];
 return `<div class="card"><h3>Induk ${k.J} <span class="m">${s?ri?pill('Lengkap per baris','p-ok'):pill('Baru angka utama','p-warn'):pill('Belum ada','p-mute')}</span></h3>
  ${s&&!ri?`<p class="note" style="margin:0 0 12px">SPT ini dicatat ringkas: hanya jumlahnya. ${k.catRingkas(s.nilai||{})} Unggah PDF-nya atau isi barisnya supaya lengkap.</p>`:''}
  ${R.map(x=>`<p class="note w" style="margin:0 0 8px">Tidak sesuai rumus formulir: ${esc(x.nama)}. Tertulis ${rp(x.tertulis)}, seharusnya ${rp(x.seharusnya)}.</p>`).join('')}
  ${tabelInduk(k,isiInduk(k,s),false)}${bisa()?`<div class="acts" style="margin-top:12px"><button class="btn ${s?'o':''}" type="button" data-fs="isi">${ri?'Ubah rincian':'Isi sendiri'}</button></div>`:''}</div>`}

const pct=v=>(+v||0).toLocaleString('id-ID')+'%',angkaJ=j=>j==='rp'||j==='pct',selL=(r,k,j)=>angkaJ(j)?`<td class="r">${j==='pct'?pct(r[k]):rp(+r[k]||0)}</td>`:`<td>${j==='tgl'?r[k]?fds(r[k]):'':esc(r[k]||'')}</td>`;
function kartuL(sk,f,m){const D=sk.F.LAMPIRAN[f],K=D.kolom,L=barisL(sk,f,m),bl=bisa(),lihat=ST.fsS===f+m?L:L.slice(0,100),dari=sumber(sk,f,m),t=ST.fsT===f;
 return `<div class="card"><h3>${D.label} <span class="m">${L.length?L.length+' baris':'kosong'}</span></h3><p class="hint" style="margin-top:0">${esc(D.judul)}.${sk.ket(D)}${L.length&&dari?' Sumber: '+esc(dari)+'.':''}</p>
 ${bl?`<div class="acts" style="justify-content:flex-start;margin-bottom:12px"><label class="btn s" style="cursor:pointer">Unggah Excel<input type="file" data-fsx="${f}" accept=".xlsx,.xls,.csv" style="display:none" aria-label="Unggah Excel ${D.label}"></label><button type="button" class="btn s o" data-fs="format" data-f="${f}">Unduh format</button><button type="button" class="btn s o" data-fs="tambah" data-f="${f}">Tambah baris</button>${L.length?`<button type="button" class="btn s o" data-fs="kosong" data-f="${f}">Kosongkan</button>`:''}</div>`:''}
 ${t&&bl?`<form id="fsBaris" data-f="${f}" class="fsN" novalidate><div class="form">${K.map(([k,l,j])=>`<label>${esc(l)}${f==='A1'&&k==='ket'?`<select name="${k}">${sk.F.KET.A1.map(x=>`<option>${x}</option>`).join('')}</select>`:`<input name="${k}" ${angkaJ(j)?'type="number" step="any"':j==='tgl'?'type="date"':'autocomplete="off"'}>`}</label>`).join('')}</div><div class="acts" style="margin-top:10px"><button class="btn s" type="submit">Simpan baris</button><button class="btn s o" type="button" data-fs="tutup">Batal</button></div></form>`:''}
 ${L.length?`<div class="scroll"><table class="fsL"><thead><tr><th>No.</th>${K.map(([,l,j])=>`<th${angkaJ(j)?' class="r"':''}>${esc(l)}</th>`).join('')}${bl?'<th></th>':''}</tr></thead><tbody>${lihat.map((r,i)=>`<tr><td>${i+1}</td>${K.map(([k,,j])=>selL(r,k,j)).join('')}${bl?`<td><button type="button" class="btn s o" data-fs="hapus" data-f="${f}" data-id="${esc(r.id)}" aria-label="Hapus baris ${i+1}">Hapus</button></td>`:''}</tr>`).join('')}
  <tr class="fsJ"><td></td>${K.map(([k,,j],i)=>j==='rp'?`<td class="r">${rp(L.reduce((s,r)=>s+(+r[k]||0),0))}</td>`:`<td>${i?'':'JUMLAH'}</td>`).join('')}${bl?'<td></td>':''}</tr></tbody></table></div>${lihat.length<L.length?`<p class="hint">Baru ${lihat.length} dari ${L.length} baris. <button type="button" class="btn s o" data-fs="semua" data-f="${f}">Tampilkan semua</button></p>`:''}`:'<p class="hint">Belum ada isinya. Kalau SPT-nya memang nihil di bagian ini, biarkan kosong.</p>'}</div>`}

const LST={cocok:['Cocok','p-ok'],beda:['Beda','p-bad'],nihil:['Nihil','p-mute'],lampiran:['Lampiran belum ada','p-warn'],induk:['Baris Induk belum diisi','p-warn'],kosong:['Belum diisi','p-mute']};
function kartuCocok(k,m,s){const F=k.F,X=F.cocokkan(rinciOf(s),semuaL(k,m));if(!X.some(x=>x.n||x.induk))return '';const hs=x=>`<td>${pill(x.st==='beda'?'Beda '+rp(x.induk-x.lampiran):LST[x.st][0],LST[x.st][1])}</td>`,a=v=>`<td class="r">${v?rp(v):'–'}</td>`;
 if(k.banding)return `<div class="card" style="margin-top:16px"><h3>Induk dibandingkan dengan lampirannya</h3>${tbl(['Pajak','>Menurut Induk',...k.banding.map(b=>'>'+b[0]),'>Jumlah lampiran','Hasil'],X.map(x=>`<tr><td><b>${x.nama}</b></td><td class="r">${x.induk==null?'–':rp(x.induk)}</td>${k.banding.map(b=>a(x[b[1]])).join('')}${a(x.lampiran)}${hs(x)}</tr>`),'stack')}<p class="hint">${k.catBanding}</p></div>`;
 return `<div class="card" style="margin-top:16px"><h3>Induk dibandingkan dengan lampirannya</h3>${tbl(['Lampiran','Butir Induk','Yang diuji','>Menurut Induk','>Jumlah lampiran','Hasil'],X.map(x=>`<tr><td><b>${x.f}</b> ${esc(F.LAMPIRAN[x.f].nama)}</td><td>${x.baris}</td><td>${x.apa}</td><td class="r">${x.induk==null?'–':rp(x.induk)}</td><td class="r">${x.lampiran==null?'–':rp(x.lampiran)}</td>${hs(x)}</tr>`),'stack')}</div>`}

/* ---------- bagian yang sama di semua jenis SPT ---------- */
const kartuStatus=(j,m,s)=>{const L=SIM.laporRows().find(r=>r.jenis===j&&r.masa===m)||{},due=L.due||(s&&s.due)||(m?j===PPN?SIM.D(m+1,SIM.lastDay(m+1)):due20(m):Y+'-04-30');
 return `<div class="card" style="margin-bottom:16px"><h3>Status SPT <span class="m">${adaBpe(s)?pill('Sudah dilapor','p-ok'):s?pill('Tercatat, belum ada BPE','p-warn'):due<SIM.HARI?pill('Belum dicatat, lewat batas lapor','p-bad'):pill('Belum dicatat','p-mute')}</span></h3><div class="rows"><div><span>${m?'Masa':'Tahun pajak'}</span><b>${m?BLNL[m-1]+' '+Y:TAHUN.lalu}</b></div><div><span>Batas lapor</span><b>${fd(due)}</b></div>${s?`<div><span>Normal/Pembetulan</span><b>${+s.pb?'Pembetulan '+s.pb:'Normal'}</b></div><div><span>Tanggal lapor</span><b>${s.tglPb||s.lapor?fd(s.tglPb||s.lapor):'–'}</b></div><div><span>Nomor BPE</span><b style="overflow-wrap:anywhere">${esc(s.bpe||'belum ada')}</b></div>`:''}</div></div>`};
const unggah=()=>bisa()?window.__bsLayar():'<p class="note" style="margin:0 0 16px">Unggah berkasnya di <a href="#unggah-dok">Unggah dokumen lain</a>.</p>';

function halForm(key){const k=SK[key],m=kini(),s=sptM(k.J,m),FM=FMx(k),t=FM.includes((ST.fsF||{})[key])?ST.fsF[key]:'I',ciri=f=>{const n=barisL(k,f,m).length;return n?` <small>${n}</small>`:''};
 return ph('Pajak',k.J,k.desk,pilihM())+
 (key==='dk-ppn'&&SS().setup.pkp===false?'<p class="note" style="margin:0 0 16px">Perusahaan ini bukan PKP, jadi biasanya tidak ada SPT Masa PPN.</p>':'')+
 kartuStatus(k.J,m,s)+unggah()+
 `<div class="chips fsC" role="group" aria-label="Bagian ${k.J}">${[['I','Induk'],...FM.map(f=>[f,k.tab(f)])].map(([q,l])=>`<button type="button" class="chip${t===q?' on':''}" data-fs="tab" data-f="${q}" aria-pressed="${t===q}">${esc(l)}${q==='I'?'':ciri(q)}</button>`).join('')}</div>`+
 (t==='I'?kartuInduk(k,m,s):kartuL(k,t,m))+kartuCocok(k,m,s)+window.__dokBerkas(m,k.berkas)+
 `<p class="hint" style="margin-top:12px">Susunan formulir mengikuti lampiran PER-11/PJ/2025. ${k.kaki}</p>`}

/* jenis lain: angka utama dan daftar lampirannya dulu */
const LAIN={'dk-badan':['SPT Tahunan PPh Badan','badan',['Induk halaman 1 dan 2','Lampiran 1 Rekonsiliasi laporan keuangan','Lampiran 2 sampai 14'],['badan','bpt']]};
function halLain(key){const [n,,lam,jb]=LAIN[key],thn=key==='dk-badan',m=thn?0:kini(),J=thn?n+' '+TAHUN.lalu:n,s=sptM(J,m),b=thn?{}:fromBuku(J,m),C=B.CK(),L=thn?C.bp:null;
 return ph('Pajak',esc(J),'Yang dilaporkan di Coretax untuk '+(thn?'tahun pajak '+TAHUN.lalu:'masa yang dipilih')+'.',thn?'':pilihM())+
 kartuStatus(J,m,s)+unggah()+
 `<div class="card" style="margin-bottom:16px"><h3>Angka utama</h3>${tbl(thn?['Isian','>Menurut SPT']:['Isian','>Menurut SPT','>Menurut pembukuan','Hasil'],SPTJ[J].map(([k,l])=>{const v=s?v0((s.nilai||{})[k]):null,x=Math.round(+b[k]||0);return `<tr><td>${esc(l)}</td><td class="r">${v==null?'–':rp(v)}</td>${thn?'':`<td class="r">${rp(x)}</td><td>${v==null?pill(s?'Tidak ada di SPT':'Belum dicatat','p-mute'):Math.abs(x-v)<=window.__ambang()?pill('Cocok','p-ok'):pill('Beda '+rp(x-v),'p-warn')}</td>`}</tr>`}),'stack')}</div>`+
 (L?`<div class="card" style="margin-bottom:16px"><h3>Bukti potong dari pelanggan <span class="m">${L.length} baris</span></h3>${bisa()?`<div class="acts" style="justify-content:flex-start;margin-bottom:12px"><label class="btn s" style="cursor:pointer">Unggah Excel<input type="file" data-ck-up="bp" accept=".xlsx,.xls,.csv" style="display:none"></label><button class="btn s o" type="button" data-sim="ck-tpl" data-k="bp">Unduh format</button></div>`:''}${L.length?tbl(['Nomor','Tanggal','Nama','Jenis','>DPP','>PPh'],L.slice(0,200).map(r=>`<tr><td>${esc(r.no||'')}</td><td>${fds(r.tgl)}</td><td>${esc(r.nama||'')}<br><small class="hint">${esc(r.npwp||'')}</small></td><td>${esc(r.jenis||'')}</td><td class="r">${rp(r.dpp||0)}</td><td class="r">${rp(r.pph||0)}</td></tr>`),'stack')+(L.length>200?`<p class="hint">Baru 200 dari ${L.length} baris.</p>`:''):'<p class="hint">Belum ada isinya.</p>'}</div>`:'')+
 `<div class="card"><h3>Formulir di SPT ini</h3><p class="hint" style="margin-top:0">Tampilan per formulir belum dibuat untuk jenis ini. Sementara yang dicatat baru angka utamanya.</p><ul style="margin:0;padding-left:20px">${lam.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`+window.__dokBerkas(m,jb)}
function halNtpn(){const m=kini(),L=SETOR.filter(s=>s.masa===m);
 return ph('Pajak','Bukti setor (NTPN)','Setoran pajak untuk satu masa, semua jenis pajak.',pilihM())+`<div class="card"><h3>Setoran masa ${BLNL[m-1]} ${Y} <span class="m">${L.length}</span></h3>${L.length?tbl(['Pajak','KAP','Tanggal','>Nilai','NTPN'],L.map(s=>`<tr><td>${esc(s.pajak)}</td><td>${window.__kap(s.pajak)}</td><td>${fds(s.tgl)}</td><td class="r">${rp(s.nilai)}</td><td>${s.ntpn?esc(s.ntpn):pill('belum ada','p-warn')}</td></tr>`),'stack'):'<p class="hint">Belum ada setoran yang dicatat untuk masa ini.</p>'}<div class="acts" style="margin-top:12px"><a class="btn s" href="#bayar">Catat setoran</a><a class="btn s o" href="#unggah-dok">Unggah bukti setor</a></div></div>`+window.__dokBerkas(m,['ntpn'])}

/* ---------- submenu, terbuka hanya selama berada di keluarga Dokumen pajak ---------- */
const IND='spt-coretax',SUBD=[['dk-semua','Seluruh dokumen',()=>PG[IND]()],['dk-ppn',PPN,()=>halForm('dk-ppn')],['dk-21',P21_,()=>halForm('dk-21')],['dk-uni',UNI_,()=>halForm('dk-uni')],['dk-badan',LAIN['dk-badan'][0],()=>halLain('dk-badan')],['dk-ntpn','Bukti setor (NTPN)',halNtpn]];
SUBD.forEach(([k,l,f])=>{PG[k]=f;SUBP[k]=IND;ALL.push({k,l:k==='dk-semua'?'Seluruh dokumen pajak dari Coretax':l+' (dokumen Coretax)',ic:'up',g:'Pajak › Dokumen pajak dari Coretax'})});
const _sb=sidebar;sidebar=function(c){const G=MENU.find(g=>g[1].some(i=>i[0]===IND)),buka=c===IND||SUBP[c]===IND||HL[c]===IND;
 if(G){for(let i=G[1].length-1;i>=0;i--)if(SUBP[G[1][i][0]]===IND)G[1].splice(i,1);if(buka)G[1].splice(G[1].findIndex(i=>i[0]===IND)+1,0,...SUBD.map(([k,l])=>[k,l,'','']))}
 _sb(c===IND?'dk-semua':c)};
const _cb=window.__caraBar;window.__caraBar=(k,html)=>_cb(SUBP[k]===IND?IND:k,html);
const _sc=PG[IND];PG[IND]=()=>[['dk-ppn',PPN],['dk-21',P21_],['dk-uni',UNI_]].reduce((h,[k,n])=>h.replace(`<h3 style="margin:0">${n}</h3>`,`<h3 style="margin:0"><a href="#${k}">${n}</a></h3>`),_sc());

/* ---------- menyimpan ---------- */
const jaga=()=>{if(bisa())return true;toast('Anda tidak berhak mengubah data pajak');return false};
const beres=(a,d,t)=>{logAct(a,d);SIM.commit();rerender();toast(t)};
/* angka utama dari Induk dibandingkan dengan yang tercatat di SPT */
const bedaNilai=(k,r,n)=>{const h=k.F.nilai(r);return Object.keys(h).filter(q=>n[q]!=null&&n[q]!==''&&Math.abs(h[q]-(+n[q]||0))>2)};
window.__rinciCocok=(j,r,n)=>!!kunciS(j)&&!bedaNilai(SK[kunciS(j)],r,n).length;
function simpanInduk(f){const E=ST.fsE,m=E.m,k=SK[kunciS(E.J)],s=sptM(k.J,m),r=k.F.hitung(E.r),gagal=t=>{E.pesan=t;rerender();V.querySelector('#fsForm').scrollIntoView({block:'start'})};if(!Object.values(r).flat().some(v=>v!=null)){toast('Belum ada angka yang diisi');return}
 const n=k.F.nilai(r);
 if(adaBpe(s)){const b=bedaNilai(k,r,s.nilai);
  if(b.length){gagal('Belum bisa disimpan. Hasilnya berbeda dari SPT yang sudah tercatat: '+b.map(q=>NM[q]+' '+rp(n[q])+', tercatat '+rp(+s.nilai[q]||0)).join('; ')+'. SPT yang sudah dilaporkan hanya berubah lewat pembetulan.');return}
  taruhR(s,r)}
 else{E.bpe=f.elements.bpe.value.trim();E.lapor=f.elements.lapor.value;
  /* DPP tidak ada di Induk Unifikasi: diambil dari lampirannya bila PPh-nya cocok */
  if(k.J===UNI_)k.F.cocokkan(r,semuaL(k,m)).forEach(x=>{if(x.p!=='15'&&(x.st==='cocok'||!x.induk&&!x.n))n['dpp'+x.p]=x.dpp});
  if(k.bruto){E.bruto=f.elements.bruto.value.trim();if(E.bruto===''){gagal('Isi penghasilan bruto. Tulis 0 kalau memang tidak ada penghasilan yang dibayar.');return}n.bruto=+E.bruto}
  try{window.__catatSpt(k.J,m,{tgl:E.lapor,bpe:E.bpe,nilai:n});taruhR({bpe:E.bpe},r)}catch(e){gagal(e.message);return}}
 ST.fsE=null;beres('Mengisi rincian '+k.J,BLNL[m-1]+' '+Y,'Induk SPT disimpan')}

const tabelExcel=async file=>{const X=await loadXLSX(),wb=X.read(await file.arrayBuffer(),{type:'array',cellDates:true,raw:/\.csv$/i.test(file.name)});return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''})};
async function unggahL(t){const k=aktif(),f=t.dataset.fsx,file=t.files[0],m=kini(),pid=SS().pid;if(!jaga())return;
 try{const h=k.F.dariTabel(f,await tabelExcel(file));if(SS().pid!==pid)return;
  if(h.salah.length)throw new Error('Belum disimpan. Perbaiki '+h.salah.slice(0,5).join(', ')+(h.salah.length>5?' dan '+(h.salah.length-5)+' lainnya':'')+'.');if(!h.rows.length)throw new Error('Tidak ada baris yang berisi.');
  const l=k.F.LAMPIRAN[f].label;taruhL(k,f,m,h.rows,file.name);beres('Mengunggah lampiran '+k.J,l+' · '+BLNL[m-1]+' · '+h.rows.length+' baris',h.rows.length+' baris masuk ke '+l)}
 catch(e){t.value='';toast(e.message)}}
async function format(sk,f){const lb=sk.F.LAMPIRAN[f].label,K=sk.F.LAMPIRAN[f].kolom,X=await loadXLSX(),C={nama:'PT Contoh',namaB:'PT Contoh Pembeli',npwp:'0000000000000000',npwpB:'0000000000000000',nfp:'04002600000000009',no:'010999',tgl:Y+'-01-15',dpp:12000000,nl:11000000,ppn:1320000,bm:0,ganti:'',tipe:'001',ket:f==='A1'?sk.F.KET.A1[0]:'',...(sk.contoh?{fas:'Tanpa Fasilitas',up:'',nitku:'',status:'NORMAL',akun:'',akunB:'',...sk.contoh,...(f==='L3'?sk.contohL3:{})}:{})},ws=X.utils.aoa_to_sheet([K.map(k=>k[1]),K.map(k=>C[k[0]])]);
 ws['!cols']=K.map(k=>({wch:Math.min(34,k[1].length+2)}));const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,lb.slice(0,31));await saveFile('Format_'+lb.replace(/\W+/g,'_')+'.xlsx',new Uint8Array(X.write(wb,{bookType:'xlsx',type:'array'})),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}

V.addEventListener('submit',e=>{const f=e.target;if(f.id!=='fsForm'&&f.id!=='fsBaris')return;e.preventDefault();e.stopPropagation();if(!jaga())return;if(f.id==='fsForm'){simpanInduk(f);return}
 const sk=aktif(),k=f.dataset.f,K=sk.F.LAMPIRAN[k].kolom,r={};K.forEach(([n,,j])=>{const v=f.elements[n].value.trim();r[n]=angkaJ(j)?+v||0:j==='npwp'||j==='nomor'?v.replace(/\s/g,''):v});
 const kr=sk.wajib(k,r);if(kr){toast(kr);return}ST.fsT='';taruhL(sk,k,kini(),[r],null,true);beres('Menambah baris lampiran '+sk.J,sk.F.LAMPIRAN[k].label+' · '+BLNL[kini()-1],'Baris disimpan')},true);
V.addEventListener('input',e=>{const t=e.target,E=ST.fsE;if(!t.dataset||!t.dataset.fi||!E)return;const [k,c]=t.dataset.fi.split('|');const F=SK[kunciS(E.J)].F;(E.r[k]=E.r[k]||F.kolom.map(()=>null))[c]=v0(t.value);const h=F.hitung(E.r);V.querySelectorAll('[data-fo]').forEach(o=>{const [a,b]=o.dataset.fo.split('|'),v=h[a][b];o.textContent=v==null?'–':rp(v)})});
V.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.fsx&&t.files&&t.files.length){unggahL(t);return}const E=ST.fsE;if(E&&t.form&&t.form.id==='fsForm'&&(t.name==='bpe'||t.name==='lapor'||t.name==='bruto'))E[t.name]=t.value});
V.addEventListener('click',e=>{const b=e.target.closest('[data-fs]');if(!b)return;const a=b.dataset.fs,f=b.dataset.f,m=kini(),k=aktif();if(!k)return;const lb=f&&k.F.LAMPIRAN[f]?k.F.LAMPIRAN[f].label:'';
 if(a==='tab'){ST.fsF={...(ST.fsF||{}),[cur()]:f};ST.fsT='';rerender();return}if(a==='semua'){ST.fsS=f+m;rerender();return}if(a==='tutup'){ST.fsT='';rerender();return}if(a==='batal'){ST.fsE=null;rerender();return}
 if(!jaga())return;
 if(a==='isi'){const s=sptM(k.J,m);ST.fsE={m,J:k.J,pid:SS().pid,r:JSON.parse(JSON.stringify(rinciOf(s)||{})),bpe:s&&s.bpe||'',lapor:s&&s.lapor||'',bruto:k.bruto?k.F.bruto(semuaL(k,m)):null};rerender()}
 else if(a==='lamp'){const h=k.F.dariLampiran(semuaL(k,m));if(!Object.keys(h.rinci).length){toast('Lampiran masa ini masih kosong');return}Object.assign(ST.fsE.r,h.rinci);if(k.bruto)ST.fsE.bruto=k.F.bruto(semuaL(k,m));ST.fsE.pesan=k.tanpa(h);rerender();toast('Diisi dari lampiran. Periksa, lalu simpan')}
 else if(a==='tambah'){ST.fsT=f;rerender();const i=V.querySelector('#fsBaris input');if(i)i.focus()}
 else if(a==='format')format(k,f).catch(x=>toast('Excel gagal: '+x.message));
 else if(a==='hapus'){if(!window.__dua('Hapus baris ini?'))return;taruhIsi(k,f,simpanan(k,f).filter(r=>r.id!==b.dataset.id));beres('Menghapus baris lampiran '+k.J,lb+' · '+BLNL[m-1],'Baris dihapus')}
 else if(a==='kosong'){if(!window.__dua('Kosongkan '+lb+' masa '+BLNL[m-1]+'?'))return;taruhL(k,f,m,[],'');beres('Mengosongkan lampiran '+k.J,lb+' · '+BLNL[m-1],lb+' dikosongkan')}});

/* Unduh Excel dan PDF: satu lembar per formulir yang ada isinya */
window.__formSptUnduh=key=>{const sk=SK[key],F=sk.F,KOL=F.kolom,m=kini(),s=sptM(sk.J,m),r=isiInduk(sk,s),per='Masa '+BLNL[m-1]+' '+Y+(s?+s.pb?', pembetulan '+s.pb:', normal':''),ks=v=>v==null?'':Math.round(v);
 return [{nama:'Induk',judul:sk.J+' - Induk',berkas:sk.J+' '+BLNL[m-1],periode:per,kosong:!s,kolom:[{t:'No.',p:1},{t:'Uraian'},...KOL.map(t=>({t,r:1}))],baris:F.bagian(r).flatMap(b=>[{g:'hd',s:[b.no+'. '+b.judul]},...b.baris.map(([k,no,u,kol,auto,tebal])=>({g:auto===1||tebal?'sub':'',s:[no,u,...KOL.map((_,c)=>kol.includes(c)?ks(v0((r[k]||[])[c])):'')]}))])},
 ...FMx(sk).filter(f=>barisL(sk,f,m).length).map(f=>{const K=F.LAMPIRAN[f].kolom,L=barisL(sk,f,m),lb=F.LAMPIRAN[f].label;return {nama:lb,judul:lb+' - '+F.LAMPIRAN[f].judul,periode:per,lebar:1,kolom:[{t:'No.',p:1},...K.map(([,t,j])=>({t:t.replace(/\//g,' / '),...(angkaJ(j)?{r:1}:{})}))],baris:[...L.map((x,i)=>({s:[i+1,...K.map(([k,,j])=>j==='rp'?ks(+x[k]||0):j==='pct'?pct(x[k]):j==='tgl'?x[k]?fds(x[k]):'':x[k]||'')]})),{g:'sub',s:['',...K.map(([k,,j],i)=>j==='rp'?ks(L.reduce((t,x)=>t+(+x[k]||0),0)):i?'':'JUMLAH')]}]}})]};
const css=document.createElement('style');css.textContent='.fsI{min-width:820px}.fsI1{min-width:0}.fsI td,.fsI th{white-space:normal;vertical-align:middle}.fsI td:first-child{width:44px;padding-right:4px}.fsI td:nth-child(2){min-width:260px}.fsI td.r{white-space:nowrap;font-variant-numeric:tabular-nums}.fsI .fsB td{background:var(--orangef);font-weight:700}.fsI .fsX{background:var(--soft)}.fsJ td{font-weight:700}.fsI input{width:132px;min-height:36px;text-align:right;border:1px solid var(--line);border-radius:8px;padding:0 8px;background:var(--card)}.fsL{min-width:980px}.fsL th{white-space:normal;vertical-align:bottom;min-width:90px}.fsL th:first-child{min-width:0}.fsL td{white-space:nowrap}.fsI1 td:nth-child(2){min-width:130px}.fsC{margin:0 0 12px;flex-wrap:wrap}.fsC small{opacity:.75}.fsN{border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:14px}';document.head.appendChild(css);
})();
