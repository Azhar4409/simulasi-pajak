/* ===== Dokumen pajak dari Coretax dibagi per SPT; SPT Masa PPN mengikuti formulirnya (Induk, A1, A2, B1, B2, B3, C) =====
   Isi Induk dan lampiran disimpan di S.cocok, bukan di SPT-nya: catatan SPT yang sudah ber-BPE dikunci server. Isi Induk diikat ke nomor BPE, jadi pembetulan punya isinya sendiri. Lampiran A2 dan B2 memakai daftar faktur yang sudah dipakai Uji kewajiban (cocok.fk dan cocok.fm).
   Empat angka utama SPT yang sudah ber-BPE tidak diubah di sini; perubahannya lewat pembetulan. ===== */
(()=>{
const F=window.FormSpt,PPN='SPT Masa PPN',B=window.__bvc,bisa=()=>SIM.PRS.peran()!=='user'&&CoreLS.boleh('tax:update');
const kini=()=>{const v=+ST.km;return v>=1&&v<=ST.per?v:window.__masaAwal()},sptM=(j,m)=>SPT.find(s=>s.jenis===j&&s.masa===m)||null,adaBpe=s=>!!(s&&String(s.bpe||'').trim());
const pilihM=()=>`<label class="hint" style="display:inline-flex;gap:8px;align-items:center">Masa <select data-l4s="km">${BLNL.slice(0,ST.per).map((b,i)=>`<option value="${i+1}"${i+1===kini()?' selected':''}>${b} ${Y}</option>`).join('')}</select></label>`;

/* ---------- lampiran PPN ---------- */
const TB={A2:'fk',B2:'fm'},FM=Object.keys(F.LAMPIRAN),noK=f=>TB[f]?'nfp':'no';
const simpanan=f=>{const C=B.CK();if(TB[f])return C[TB[f]];C.ppn=C.ppn||{};return C.ppn[f]=C.ppn[f]||[]};
const milik=(r,m)=>(r.m||mon(r.tgl))===m,barisL=(f,m)=>{const C=B.CK(),L=TB[f]?C[TB[f]]:(C.ppn||{})[f]||[];return L.filter(r=>milik(r,m)&&!r.ign)};
const semuaL=m=>Object.fromEntries(FM.map(f=>[f,barisL(f,m)])),sumber=(f,m)=>{const C=B.CK();return f==='B2'?C.fmUp[m]:C.lmp[(TB[f]||f)+'|'+m]};
const idBaru=()=>{const C=B.CK();C.n=(C.n||0)+1;return 'r'+C.n};
function taruhL(f,m,rows,dari,tambah){const C=B.CK(),L=simpanan(f),sisa=tambah?L:L.filter(r=>!milik(r,m)),jadi=[...sisa,...rows.map(r=>({...r,id:idBaru(),m}))];
 if(TB[f])C[TB[f]]=jadi;else C.ppn[f]=jadi;if(dari!=null){if(f==='B2')C.fmUp[m]=dari;else C.lmp[(TB[f]||f)+'|'+m]=dari}}
window.__lampPpn=(m,lamp,dari)=>Object.entries(lamp||{}).forEach(([f,L])=>taruhL(f,m,L,dari));

const bpeK=s=>String(s&&s.bpe||'').trim().toUpperCase().replace(/\s+/g,' '),rinciOf=window.__rinciSpt=s=>bpeK(s)&&(B.CK().ppnI||{})[bpeK(s)]||null;
const taruhR=window.__taruhRinci=(s,r)=>{const C=B.CK();(C.ppnI=C.ppnI||{})[bpeK(s)]=Object.fromEntries(Object.entries(r).filter(([,v])=>v.some(x=>x!=null)))};

/* SPT yang dicatat ringkas hanya punya empat angka: ditaruh di baris jumlahnya */
const ringkas=s=>({IC:[s.nilai.dppK,null,null,null],IIIA:[null,null,s.nilai.ppnK,null],IIG:[s.nilai.dppM,null,null,null]});
const isiInduk=s=>s?rinciOf(s)||ringkas(s):{};
const KOL=['Harga jual / DPP','DPP Nilai Lain / DPP','PPN','PPnBM'],v0=x=>x==null||x===''?null:+x;

function tabelInduk(r,edit){const h=edit?F.hitung(r):r;
 return `<div class="scroll"><table class="fsI"><thead><tr><th colspan="2">Uraian</th>${KOL.map(k=>`<th class="r">${k}<br><small>(Rupiah)</small></th>`).join('')}</tr></thead><tbody>${F.INDUK.map(b=>`<tr class="fsB"><td>${b.no}.</td><td colspan="5">${esc(b.judul)}</td></tr>`+b.baris.map(([k,no,u,kol,auto])=>`<tr${auto?' class="fsJ"':''}><td>${no}</td><td>${esc(u)}</td>${[0,1,2,3].map(c=>{if(!kol.includes(c))return '<td class="fsX"></td>';const v=v0(((h||{})[k]||[])[c]);
  return edit?auto?`<td class="r"><output data-fo="${k}|${c}">${v==null?'–':rp(v)}</output></td>`:`<td class="r"><input type="number" step="any" data-fi="${k}|${c}" value="${v==null?'':v}" aria-label="${esc(b.no+' '+no+' '+u+', '+KOL[c])}"></td>`:`<td class="r">${v==null?'<span class="hint">–</span>':rp(v)}</td>`}).join('')}</tr>`).join('')).join('')}</tbody></table></div>`}

function kartuInduk(m,s){const E=ST.fsE&&ST.fsE.m===m&&ST.fsE.pid===SS().pid?ST.fsE:null,kunci=adaBpe(s);
 if(E)return `<form id="fsForm" class="card" novalidate><h3>Isi Induk SPT Masa PPN</h3><p class="hint" style="margin-top:0">Baris jumlah dihitung sendiri. Baris yang tidak ada di SPT boleh dikosongkan.</p>
  ${E.pesan?`<p class="note w" style="margin:0 0 12px">${esc(E.pesan)}</p>`:''}${kunci?'':`<div class="form" style="margin-bottom:12px"><label>Nomor BPE<input name="bpe" value="${esc(E.bpe||'')}" autocomplete="off"></label><label>Tanggal lapor<input type="date" name="lapor" max="${SIM.HARI}" value="${esc(E.lapor||'')}"></label></div>`}
  ${tabelInduk(E.r,true)}<div class="acts" style="margin-top:12px"><button class="btn" type="submit">Simpan Induk</button><button class="btn o" type="button" data-fs="lamp">Isi dari lampiran</button><button class="btn o" type="button" data-fs="batal">Batal</button></div></form>`;
 const ri=rinciOf(s),R=ri?F.rumus(ri):[];
 return `<div class="card"><h3>Induk SPT Masa PPN <span class="m">${s?ri?pill('Lengkap per baris','p-ok'):pill('Baru angka utama','p-warn'):pill('Belum ada','p-mute')}</span></h3>
  ${s&&!ri?`<p class="note" style="margin:0 0 12px">SPT ini dicatat ringkas: hanya jumlahnya. PPN masukan yang tercatat Rp${rp(+s.nilai.ppnM||0)}, belum termasuk kompensasi. Unggah PDF-nya atau isi barisnya supaya lengkap.</p>`:''}
  ${R.map(x=>`<p class="note w" style="margin:0 0 8px">Tidak sesuai rumus formulir: ${esc(x.nama)}. Tertulis ${rp(x.tertulis)}, seharusnya ${rp(x.seharusnya)}.</p>`).join('')}
  ${tabelInduk(isiInduk(s),false)}${bisa()?`<div class="acts" style="margin-top:12px"><button class="btn ${s?'o':''}" type="button" data-fs="isi">${ri?'Ubah rincian':'Isi sendiri'}</button></div>`:''}</div>`}

const selL=(r,k,j)=>j==='rp'?`<td class="r">${rp(+r[k]||0)}</td>`:`<td>${j==='tgl'?r[k]?fds(r[k]):'':esc(r[k]||'')}</td>`;
function kartuL(f,m){const D=F.LAMPIRAN[f],K=D.kolom,L=barisL(f,m),bl=bisa(),lihat=ST.fsS===f+m?L:L.slice(0,100),dari=sumber(f,m),t=ST.fsT===f;
 return `<div class="card"><h3>Formulir ${f} <span class="m">${L.length?L.length+' baris':'kosong'}</span></h3><p class="hint" style="margin-top:0">${esc(D.judul)}. Jumlahnya masuk ke Induk butir ${D.induk}.${L.length&&dari?' Sumber: '+esc(dari)+'.':''}</p>
 ${bl?`<div class="acts" style="justify-content:flex-start;margin-bottom:12px"><label class="btn s" style="cursor:pointer">Unggah Excel<input type="file" data-fsx="${f}" accept=".xlsx,.xls,.csv" style="display:none" aria-label="Unggah Excel Formulir ${f}"></label><button type="button" class="btn s o" data-fs="format" data-f="${f}">Unduh format</button><button type="button" class="btn s o" data-fs="tambah" data-f="${f}">Tambah baris</button>${L.length?`<button type="button" class="btn s o" data-fs="kosong" data-f="${f}">Kosongkan</button>`:''}</div>`:''}
 ${t&&bl?`<form id="fsBaris" data-f="${f}" class="fsN" novalidate><div class="form">${K.map(([k,l,j])=>`<label>${esc(l)}${f==='A1'&&k==='ket'?`<select name="${k}">${F.KET.A1.map(x=>`<option>${x}</option>`).join('')}</select>`:`<input name="${k}" ${j==='rp'?'type="number" step="any"':j==='tgl'?'type="date"':'autocomplete="off"'}>`}</label>`).join('')}</div><div class="acts" style="margin-top:10px"><button class="btn s" type="submit">Simpan baris</button><button class="btn s o" type="button" data-fs="tutup">Batal</button></div></form>`:''}
 ${L.length?`<div class="scroll"><table class="fsL"><thead><tr><th>No.</th>${K.map(([,l,j])=>`<th${j==='rp'?' class="r"':''}>${esc(l)}</th>`).join('')}${bl?'<th></th>':''}</tr></thead><tbody>${lihat.map((r,i)=>`<tr><td>${i+1}</td>${K.map(([k,,j])=>selL(r,k,j)).join('')}${bl?`<td><button type="button" class="btn s o" data-fs="hapus" data-f="${f}" data-id="${esc(r.id)}" aria-label="Hapus baris ${i+1}">Hapus</button></td>`:''}</tr>`).join('')}
  <tr class="fsJ"><td></td>${K.map(([k,,j],i)=>j==='rp'?`<td class="r">${rp(L.reduce((s,r)=>s+(+r[k]||0),0))}</td>`:`<td>${i?'':'JUMLAH'}</td>`).join('')}${bl?'<td></td>':''}</tr></tbody></table></div>${lihat.length<L.length?`<p class="hint">Baru ${lihat.length} dari ${L.length} baris. <button type="button" class="btn s o" data-fs="semua" data-f="${f}">Tampilkan semua</button></p>`:''}`:'<p class="hint">Belum ada isinya. Kalau SPT-nya memang nihil di bagian ini, biarkan kosong.</p>'}</div>`}

const LST={cocok:['Cocok','p-ok'],beda:['Beda','p-bad'],nihil:['Nihil','p-mute'],lampiran:['Lampiran belum ada','p-warn'],induk:['Baris Induk belum diisi','p-warn'],kosong:['Belum diisi','p-mute']};
function kartuCocok(m,s){const X=F.cocokkan(rinciOf(s),semuaL(m));if(!X.some(x=>x.n||x.induk))return '';
 return `<div class="card" style="margin-top:16px"><h3>Induk dibandingkan dengan lampirannya</h3>${tbl(['Lampiran','Butir Induk','Yang diuji','>Menurut Induk','>Jumlah lampiran','Hasil'],X.map(x=>`<tr><td><b>${x.f}</b> ${esc(F.LAMPIRAN[x.f].nama)}</td><td>${x.baris}</td><td>${x.apa}</td><td class="r">${x.induk==null?'–':rp(x.induk)}</td><td class="r">${x.lampiran==null?'–':rp(x.lampiran)}</td><td>${pill(x.st==='beda'?'Beda '+rp(x.induk-x.lampiran):LST[x.st][0],LST[x.st][1])}</td></tr>`),'stack')}</div>`}

/* ---------- bagian yang sama di semua jenis SPT ---------- */
const kartuStatus=(j,m,s)=>{const L=SIM.laporRows().find(r=>r.jenis===j&&r.masa===m)||{},due=L.due||(s&&s.due)||(m?j===PPN?SIM.D(m+1,SIM.lastDay(m+1)):due20(m):Y+'-04-30');
 return `<div class="card" style="margin-bottom:16px"><h3>Status SPT <span class="m">${adaBpe(s)?pill('Sudah dilapor','p-ok'):s?pill('Tercatat, belum ada BPE','p-warn'):due<SIM.HARI?pill('Belum dicatat, lewat batas lapor','p-bad'):pill('Belum dicatat','p-mute')}</span></h3><div class="rows"><div><span>${m?'Masa':'Tahun pajak'}</span><b>${m?BLNL[m-1]+' '+Y:TAHUN.lalu}</b></div><div><span>Batas lapor</span><b>${fd(due)}</b></div>${s?`<div><span>Normal/Pembetulan</span><b>${+s.pb?'Pembetulan '+s.pb:'Normal'}</b></div><div><span>Tanggal lapor</span><b>${s.tglPb||s.lapor?fd(s.tglPb||s.lapor):'–'}</b></div><div><span>Nomor BPE</span><b style="overflow-wrap:anywhere">${esc(s.bpe||'belum ada')}</b></div>`:''}</div></div>`};
const unggah=()=>bisa()?window.__bsLayar():'<p class="note" style="margin:0 0 16px">Unggah berkasnya di <a href="#unggah-dok">Unggah dokumen lain</a>.</p>';

function halPpn(){const m=kini(),s=sptM(PPN,m),L=semuaL(m),t=FM.includes(ST.fsF)?ST.fsF:'I',ciri=f=>L[f].length?` <small>${L[f].length}</small>`:'';
 return ph('Pajak','SPT Masa PPN','Isi SPT yang dilaporkan di Coretax, disusun seperti formulir resminya: Induk dan lampiran A1 sampai C.',pilihM())+
 (SS().setup.pkp===false?'<p class="note" style="margin:0 0 16px">Perusahaan ini bukan PKP, jadi biasanya tidak ada SPT Masa PPN.</p>':'')+
 kartuStatus(PPN,m,s)+unggah()+
 `<div class="chips fsC" role="group" aria-label="Bagian SPT Masa PPN">${[['I','Induk'],...FM.map(f=>[f,f+' '+F.LAMPIRAN[f].nama])].map(([k,l])=>`<button type="button" class="chip${t===k?' on':''}" data-fs="tab" data-f="${k}" aria-pressed="${t===k}">${esc(l)}${k==='I'?'':ciri(k)}</button>`).join('')}</div>`+
 (t==='I'?kartuInduk(m,s):kartuL(t,m))+kartuCocok(m,s)+window.__dokBerkas(m,['spt-ppn','fk','fm','pib'])+
 '<p class="hint" style="margin-top:12px">Susunan formulir mengikuti lampiran PER-11/PJ/2025. Kolom dan rumusnya sama di PER-12/PJ/2026 yang berlaku sejak 1 Oktober 2026.</p>'}

/* jenis lain: angka utama dan daftar lampirannya dulu */
const LAIN={'dk-21':['SPT Masa PPh 21/26','spt-21',['Induk','L-IA Pemotongan bulanan pegawai tetap','L-IB Pemotongan pegawai tetap dan pensiunan','L-II Pemotongan satu tahun pajak','L-III Pemotongan selain pegawai tetap'],['spt-21']],
 'dk-uni':['SPT Masa PPh Unifikasi','spt-uni',['Induk','Daftar-I Bukti pemotongan dan/atau pemungutan','Daftar-II PPh yang disetor sendiri','Dokumen yang dipersamakan dengan bukti pemotongan'],['spt-uni','bpd']],
 'dk-badan':['SPT Tahunan PPh Badan','badan',['Induk halaman 1 dan 2','Lampiran 1 Rekonsiliasi laporan keuangan','Lampiran 2 sampai 14'],['badan','bpt']]};
function halLain(key){const [n,,lam,jb]=LAIN[key],thn=key==='dk-badan',m=thn?0:kini(),J=thn?n+' '+TAHUN.lalu:n,s=sptM(J,m),b=thn?{}:fromBuku(J,m),C=B.CK(),L=thn?C.bp:key==='dk-uni'?B.rowsM('bpd',m):null;
 return ph('Pajak',esc(J),'Yang dilaporkan di Coretax untuk '+(thn?'tahun pajak '+TAHUN.lalu:'masa yang dipilih')+'.',thn?'':pilihM())+
 (key==='dk-uni'?'<p class="note i" style="margin:0 0 16px">PPh 4(2), 15, 22, 23, dan 26 dilaporkan dalam satu SPT ini.</p>':'')+kartuStatus(J,m,s)+unggah()+
 `<div class="card" style="margin-bottom:16px"><h3>Angka utama</h3>${tbl(thn?['Isian','>Menurut SPT']:['Isian','>Menurut SPT','>Menurut pembukuan','Hasil'],SPTJ[J].map(([k,l])=>{const v=s?v0((s.nilai||{})[k]):null,x=Math.round(+b[k]||0);return `<tr><td>${esc(l)}</td><td class="r">${v==null?'–':rp(v)}</td>${thn?'':`<td class="r">${rp(x)}</td><td>${v==null?pill(s?'Tidak ada di SPT':'Belum dicatat','p-mute'):Math.abs(x-v)<=window.__ambang()?pill('Cocok','p-ok'):pill('Beda '+rp(x-v),'p-warn')}</td>`}</tr>`}),'stack')}</div>`+
 (L?`<div class="card" style="margin-bottom:16px"><h3>${thn?'Bukti potong dari pelanggan':'Bukti potong yang dibuat'} <span class="m">${L.length} baris</span></h3>${bisa()?`<div class="acts" style="justify-content:flex-start;margin-bottom:12px"><label class="btn s" style="cursor:pointer">Unggah Excel<input type="file" data-ck-up="${thn?'bp':'bpd'}" accept=".xlsx,.xls,.csv" style="display:none"></label><button class="btn s o" type="button" data-sim="ck-tpl" data-k="bp">Unduh format</button></div>`:''}${L.length?tbl(['Nomor','Tanggal','Nama','Jenis','>DPP','>PPh'],L.slice(0,200).map(r=>`<tr><td>${esc(r.no||'')}</td><td>${fds(r.tgl)}</td><td>${esc(r.nama||'')}<br><small class="hint">${esc(r.npwp||'')}</small></td><td>${esc(r.jenis||'')}</td><td class="r">${rp(r.dpp||0)}</td><td class="r">${rp(r.pph||0)}</td></tr>`),'stack')+(L.length>200?`<p class="hint">Baru 200 dari ${L.length} baris.</p>`:''):'<p class="hint">Belum ada isinya.</p>'}</div>`:'')+
 `<div class="card"><h3>Formulir di SPT ini</h3><p class="hint" style="margin-top:0">Tampilan per formulir belum dibuat untuk jenis ini. Sementara yang dicatat baru angka utamanya.</p><ul style="margin:0;padding-left:20px">${lam.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`+window.__dokBerkas(m,jb)}
function halNtpn(){const m=kini(),L=SETOR.filter(s=>s.masa===m);
 return ph('Pajak','Bukti setor (NTPN)','Setoran pajak untuk satu masa, semua jenis pajak.',pilihM())+`<div class="card"><h3>Setoran masa ${BLNL[m-1]} ${Y} <span class="m">${L.length}</span></h3>${L.length?tbl(['Pajak','KAP','Tanggal','>Nilai','NTPN'],L.map(s=>`<tr><td>${esc(s.pajak)}</td><td>${window.__kap(s.pajak)}</td><td>${fds(s.tgl)}</td><td class="r">${rp(s.nilai)}</td><td>${s.ntpn?esc(s.ntpn):pill('belum ada','p-warn')}</td></tr>`),'stack'):'<p class="hint">Belum ada setoran yang dicatat untuk masa ini.</p>'}<div class="acts" style="margin-top:12px"><a class="btn s" href="#bayar">Catat setoran</a><a class="btn s o" href="#unggah-dok">Unggah bukti setor</a></div></div>`+window.__dokBerkas(m,['ntpn'])}

/* ---------- submenu, terbuka hanya selama berada di keluarga Dokumen pajak ---------- */
const IND='spt-coretax',SUBD=[['dk-semua','Seluruh dokumen',()=>PG[IND]()],['dk-ppn',PPN,halPpn],...Object.keys(LAIN).map(k=>[k,LAIN[k][0],()=>halLain(k)]),['dk-ntpn','Bukti setor (NTPN)',halNtpn]];
SUBD.forEach(([k,l,f])=>{PG[k]=f;SUBP[k]=IND;ALL.push({k,l:k==='dk-semua'?'Seluruh dokumen pajak dari Coretax':l+' (dokumen Coretax)',ic:'up',g:'Pajak › Dokumen pajak dari Coretax'})});
const _sb=sidebar;sidebar=function(c){const G=MENU.find(g=>g[1].some(i=>i[0]===IND)),buka=c===IND||SUBP[c]===IND||HL[c]===IND;
 if(G){for(let i=G[1].length-1;i>=0;i--)if(SUBP[G[1][i][0]]===IND)G[1].splice(i,1);if(buka)G[1].splice(G[1].findIndex(i=>i[0]===IND)+1,0,...SUBD.map(([k,l])=>[k,l,'','']))}
 _sb(c===IND?'dk-semua':c)};
const _cb=window.__caraBar;window.__caraBar=(k,html)=>_cb(SUBP[k]===IND?IND:k,html);
const _sc=PG[IND];PG[IND]=()=>[['dk-ppn',PPN],...Object.entries(LAIN).filter(([k])=>k!=='dk-badan').map(([k,v])=>[k,v[0]])].reduce((h,[k,n])=>h.replace(`<h3 style="margin:0">${n}</h3>`,`<h3 style="margin:0"><a href="#${k}">${n}</a></h3>`),_sc());

/* ---------- menyimpan ---------- */
const jaga=()=>{if(bisa())return true;toast('Anda tidak berhak mengubah data pajak');return false};
const beres=(a,d,t)=>{logAct(a,d);SIM.commit();rerender();toast(t)};
const cocokNilai=(r,n)=>{const h=F.nilai(r);return ['dppK','ppnK','dppM','ppnM'].every(k=>n[k]==null||Math.abs(h[k]-(+n[k]||0))<=2)};
window.__rinciCocok=cocokNilai;
const NM={dppK:'DPP penyerahan',ppnK:'PPN keluaran',dppM:'DPP masukan',ppnM:'PPN masukan'};
function simpanInduk(f){const E=ST.fsE,m=E.m,s=sptM(PPN,m),r=F.hitung(E.r);if(!Object.values(r).flat().some(v=>v!=null)){toast('Belum ada angka yang diisi');return}
 const n=F.nilai(r);
 if(adaBpe(s)){const b=Object.keys(NM).filter(k=>s.nilai[k]!=null&&Math.abs(n[k]-(+s.nilai[k]||0))>2);
  if(b.length){E.pesan='Belum bisa disimpan. Hasilnya berbeda dari SPT yang sudah tercatat: '+b.map(k=>NM[k]+' '+rp(n[k])+', tercatat '+rp(+s.nilai[k]||0)).join('; ')+'. SPT yang sudah dilaporkan hanya berubah lewat pembetulan.';rerender();V.querySelector('#fsForm').scrollIntoView({block:'start'});return}
  taruhR(s,r)}
 else{E.bpe=f.elements.bpe.value.trim();E.lapor=f.elements.lapor.value;try{window.__catatSpt(PPN,m,{tgl:E.lapor,bpe:E.bpe,nilai:n});taruhR({bpe:E.bpe},r)}catch(e){E.pesan=e.message;rerender();V.querySelector('#fsForm').scrollIntoView({block:'start'});return}}
 ST.fsE=null;beres('Mengisi rincian SPT Masa PPN',BLNL[m-1]+' '+Y,'Induk SPT disimpan')}

const tabelExcel=async file=>{const X=await loadXLSX(),wb=X.read(await file.arrayBuffer(),{type:'array',cellDates:true,raw:/\.csv$/i.test(file.name)});return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''})};
async function unggahL(t){const f=t.dataset.fsx,file=t.files[0],m=kini(),pid=SS().pid;if(!jaga())return;
 try{const h=F.dariTabel(f,await tabelExcel(file));if(SS().pid!==pid)return;
  if(h.salah.length)throw new Error('Belum disimpan. Perbaiki '+h.salah.slice(0,5).join(', ')+(h.salah.length>5?' dan '+(h.salah.length-5)+' lainnya':'')+'.');if(!h.rows.length)throw new Error('Tidak ada baris yang berisi.');
  taruhL(f,m,h.rows,file.name);beres('Mengunggah lampiran SPT PPN','Formulir '+f+' · '+BLNL[m-1]+' · '+h.rows.length+' baris',h.rows.length+' baris masuk ke Formulir '+f)}
 catch(e){t.value='';toast(e.message)}}
async function format(f){const K=F.LAMPIRAN[f].kolom,X=await loadXLSX(),C={nama:'PT Contoh',namaB:'PT Contoh Pembeli',npwp:'0000000000000000',npwpB:'0000000000000000',nfp:'04002600000000009',no:'010999',tgl:Y+'-01-15',dpp:12000000,nl:11000000,ppn:1320000,bm:0,ganti:'',tipe:'001',ket:f==='A1'?F.KET.A1[0]:''},ws=X.utils.aoa_to_sheet([K.map(k=>k[1]),K.map(k=>C[k[0]])]);
 ws['!cols']=K.map(k=>({wch:Math.min(34,k[1].length+2)}));const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'Formulir '+f);await saveFile('Format_Formulir_'+f+'.xlsx',new Uint8Array(X.write(wb,{bookType:'xlsx',type:'array'})),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}

V.addEventListener('submit',e=>{const f=e.target;if(f.id!=='fsForm'&&f.id!=='fsBaris')return;e.preventDefault();e.stopPropagation();if(!jaga())return;if(f.id==='fsForm'){simpanInduk(f);return}
 const k=f.dataset.f,K=F.LAMPIRAN[k].kolom,r={};K.forEach(([n,,j])=>{const v=f.elements[n].value.trim();r[n]=j==='rp'?+v||0:j==='npwp'||j==='nomor'?v.replace(/\s/g,''):v});
 if(!r.tgl||!r[noK(k)]||!(r.dpp||r.ppn)){toast('Isi nomor, tanggal, dan nilainya dulu');return}ST.fsT='';taruhL(k,kini(),[r],null,true);beres('Menambah baris lampiran SPT PPN','Formulir '+k+' · '+BLNL[kini()-1],'Baris disimpan')},true);
V.addEventListener('input',e=>{const t=e.target,E=ST.fsE;if(!t.dataset||!t.dataset.fi||!E)return;const [k,c]=t.dataset.fi.split('|');(E.r[k]=E.r[k]||[null,null,null,null])[c]=v0(t.value);const h=F.hitung(E.r);V.querySelectorAll('[data-fo]').forEach(o=>{const [a,b]=o.dataset.fo.split('|'),v=h[a][b];o.textContent=v==null?'–':rp(v)})});
V.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.fsx&&t.files&&t.files.length){unggahL(t);return}const E=ST.fsE;if(E&&t.form&&t.form.id==='fsForm'&&(t.name==='bpe'||t.name==='lapor'))E[t.name]=t.value});
V.addEventListener('click',e=>{const b=e.target.closest('[data-fs]');if(!b)return;const a=b.dataset.fs,f=b.dataset.f,m=kini();
 if(a==='tab'){ST.fsF=f;ST.fsT='';rerender();return}if(a==='semua'){ST.fsS=f+m;rerender();return}if(a==='tutup'){ST.fsT='';rerender();return}if(a==='batal'){ST.fsE=null;rerender();return}
 if(!jaga())return;
 if(a==='isi'){const s=sptM(PPN,m);ST.fsE={m,pid:SS().pid,r:JSON.parse(JSON.stringify(rinciOf(s)||{})),bpe:s&&s.bpe||'',lapor:s&&s.lapor||''};rerender()}
 else if(a==='lamp'){const h=F.dariLampiran(semuaL(m)),n=h.tanpa.A2+h.tanpa.B2;if(!Object.keys(h.rinci).length){toast('Lampiran masa ini masih kosong');return}Object.assign(ST.fsE.r,h.rinci);ST.fsE.pesan=n?n+' faktur nomornya tidak 17 angka atau kode transaksinya tidak dikenali, jadi belum masuk ke baris mana pun.':'';rerender();toast('Diisi dari lampiran. Periksa, lalu simpan')}
 else if(a==='tambah'){ST.fsT=f;rerender();const i=V.querySelector('#fsBaris input');if(i)i.focus()}
 else if(a==='format')format(f).catch(x=>toast('Excel gagal: '+x.message));
 else if(a==='hapus'){if(!window.__dua('Hapus baris ini?'))return;const C=B.CK(),L=simpanan(f).filter(r=>r.id!==b.dataset.id);if(TB[f])C[TB[f]]=L;else C.ppn[f]=L;beres('Menghapus baris lampiran SPT PPN','Formulir '+f+' · '+BLNL[m-1],'Baris dihapus')}
 else if(a==='kosong'){if(!window.__dua('Kosongkan Formulir '+f+' masa '+BLNL[m-1]+'?'))return;taruhL(f,m,[],'');beres('Mengosongkan lampiran SPT PPN','Formulir '+f+' · '+BLNL[m-1],'Formulir '+f+' dikosongkan')}});

/* Unduh Excel dan PDF: satu lembar per formulir yang ada isinya */
window.__formPpnUnduh=()=>{const m=kini(),s=sptM(PPN,m),r=isiInduk(s),per='Masa '+BLNL[m-1]+' '+Y+(s?+s.pb?', pembetulan '+s.pb:', normal':''),ks=v=>v==null?'':Math.round(v);
 return [{nama:'Induk',judul:'SPT Masa PPN - Induk',berkas:'SPT Masa PPN '+BLNL[m-1],periode:per,kosong:!s,kolom:[{t:'No.',p:1},{t:'Uraian'},...KOL.map(t=>({t,r:1}))],baris:F.INDUK.flatMap(b=>[{g:'hd',s:[b.no+'. '+b.judul]},...b.baris.map(([k,no,u,kol,auto])=>({g:auto?'sub':'',s:[no,u,...[0,1,2,3].map(c=>kol.includes(c)?ks(v0((r[k]||[])[c])):'')]}))])},
 ...FM.filter(f=>barisL(f,m).length).map(f=>{const K=F.LAMPIRAN[f].kolom,L=barisL(f,m);return {nama:'Formulir '+f,judul:'Formulir '+f+' - '+F.LAMPIRAN[f].judul,periode:per,lebar:1,kolom:[{t:'No.',p:1},...K.map(([,t,j])=>({t:t.replace(/\//g,' / '),...(j==='rp'?{r:1}:{})}))],baris:[...L.map((x,i)=>({s:[i+1,...K.map(([k,,j])=>j==='rp'?ks(+x[k]||0):j==='tgl'?x[k]?fds(x[k]):'':x[k]||'')]})),{g:'sub',s:['',...K.map(([k,,j],i)=>j==='rp'?ks(L.reduce((t,x)=>t+(+x[k]||0),0)):i?'':'JUMLAH')]}]}})]};
const css=document.createElement('style');css.textContent='.fsI{min-width:820px}.fsI td,.fsI th{white-space:normal;vertical-align:middle}.fsI td:first-child{width:44px;padding-right:4px}.fsI td:nth-child(2){min-width:260px}.fsI td.r{white-space:nowrap;font-variant-numeric:tabular-nums}.fsI .fsB td{background:var(--orangef);font-weight:700}.fsI .fsX{background:var(--soft)}.fsJ td{font-weight:700}.fsI input{width:132px;min-height:36px;text-align:right;border:1px solid var(--line);border-radius:8px;padding:0 8px;background:var(--card)}.fsL{min-width:980px}.fsL th{white-space:normal;vertical-align:bottom;min-width:90px}.fsL th:first-child{min-width:0}.fsL td{white-space:nowrap}.fsC{margin:0 0 12px;flex-wrap:wrap}.fsC small{opacity:.75}.fsN{border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:14px}';document.head.appendChild(css);
})();
