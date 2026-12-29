/* ===== Dokumen pajak dari Coretax: kelengkapan per masa dan berkas yang diunggah klien =====
   Berkas disimpan di S.bukti dengan kunci pajak:<masa>:<jenis>:<waktu>, jadi ikut jalur lampiran yang sama (isi diperiksa server, akun klien boleh menambah).
   "Lengkap" dihitung dari data yang sudah dicatat (SPT, lampiran, NTPN); berkas yang belum dicatat ditandai supaya konsultan menyalinnya. ===== */
(()=>{
const SM=window.SptMasa,U=()=>SIM.PRS.peran()==='user',BK=()=>{const S=SS();return S.bukti||(S.bukti={})};
const JENIS=[['spt-ppn','SPT Masa PPN + BPE'],['spt-uni','SPT Masa PPh Unifikasi + BPE'],['spt-21','SPT Masa PPh 21/26 + BPE'],['ntpn','Bukti setor (NTPN)'],['fk','Daftar faktur keluaran'],['fm','Daftar faktur masukan'],['bpd','Bukti potong yang kita buat'],['bp21','Bukti potong PPh 21/26'],['bpt','Bukti potong/pungut dari pihak lain'],
 ['pib','PIB / dokumen impor'],['surat','Surat DJP (SP2DK, STP, SKP)'],['tl','Buku besar wajib pajak (Coretax)'],['badan','SPT Tahunan PPh Badan + BPE'],['lain','Dokumen pajak lainnya']];
const TAHUNAN=['badan','bpt','surat','tl','lain'],nmJ=j=>(JENIS.find(x=>x[0]===j)||[0,j])[1],BACA={fk:'fk',fm:'fm',bpd:'bpd',bpt:'bp'};
const berkas=()=>Object.entries(BK()).filter(([k,b])=>k.startsWith('pajak:')&&b&&b.dp&&+b.dp.y===Y).map(([k,b])=>({k,b,...b.dp})).sort((a,b)=>b.t<a.t?-1:1);
const xlsx=b=>/\.xlsx$/i.test(b.n||'');

/* satu baris = satu masa; tiap kolom: perlu atau tidak, sudah dicatat atau belum, dan apakah berkasnya sudah ada */
const KOLOM=[['spt-ppn','SPT PPN'],['spt-uni','SPT PPh Unifikasi'],['spt-21','SPT PPh 21'],['fk','Faktur keluaran'],['fm','Faktur masukan'],['bpd','Bukti potong dibuat'],['ntpn','Bukti setor (NTPN)']];
const NMS={'spt-ppn':'SPT Masa PPN','spt-uni':'SPT Masa PPh Unifikasi','spt-21':'SPT Masa PPh 21/26'};
function masa(m,F){const B=window.__bvc,spt=j=>SPT.find(s=>s.jenis===j&&s.masa===m),row=j=>SIM.laporRows().find(r=>r.jenis===j&&r.masa===m)||{},due={ppn:(row(NMS['spt-ppn'])||{}).due||SIM.D(m+1,SIM.lastDay(m+1)),pph:due20(m)};
 const punya=j=>F.some(f=>+f.m===m&&f.j===j),st=(j,d)=>({j,...SM.statusDokumen({hariIni:SIM.HARI,mulai:SIM.D(m,SIM.lastDay(m)),berkas:punya(j),...d})}),P=spt(NMS['spt-ppn']),N=spt(NMS['spt-uni']);
 const lap=j=>{const s=spt(NMS[j]);return st(j,{perlu:!!s||window.__adaObjek(NMS[j],m),ada:!!s&&!!String(s.bpe||'').trim(),kurang:s?'Kurang BPE':'',due:j==='spt-ppn'?due.ppn:due.pph})};
 const byr=SIM.bayarRows().filter(r=>r.masa===m&&r.v>0),sudah=byr.filter(r=>r.tgl),ntpn=byr.filter(r=>r.ntpn);
 return [lap('spt-ppn'),lap('spt-uni'),lap('spt-21'),
  st('fk',{perlu:B.fkDocs(m).length>0||!!(P&&+P.nilai.ppnK>0&&!(TX.ppnK[m]>0)),ada:B.rowsM('fk',m).length>0,due:due.ppn}),
  st('fm',{perlu:TX.ppnM[m]>0||!!(P&&+P.nilai.ppnM>0),ada:B.rowsM('fm',m).length>0,due:due.ppn}),
  st('bpd',{perlu:TX.pph23[m]+TX.pph42[m]>0||!!(N&&+N.nilai.pph>0),ada:B.rowsM('bpd',m).length>0,due:due.pph}),
  st('ntpn',{perlu:byr.length>0,ada:byr.length>0&&ntpn.length===byr.length,kurang:sudah.length>ntpn.length?'NTPN belum diisi':ntpn.length?ntpn.length+' dari '+byr.length:'',due:byr.map(r=>r.due).sort()[0]||due.pph})]}
window.__dokMasa=m=>masa(m,berkas());
const LBL={lengkap:['Lengkap','p-ok'],kurang:['Kurang','p-warn'],catat:['Berkas ada, belum dicatat','p-info'],lewat:['Belum ada','p-bad'],belum:['Belum ada','p-warn'],tunggu:['Belum waktunya','p-mute'],tidak:['–','']};
const lbl=c=>c.st==='tidak'?'<span class="hint">–</span>':pill(c.st==='kurang'&&c.teks||LBL[c.st][0],LBL[c.st][1]);
const kini=()=>{const v=+ST.km;return v>=1&&v<=ST.per?v:window.__masaAwal()};
const awalM=()=>Math.min(SIM.masaPertama(),kini());

function kartuLengkap(){const F=berkas(),m0=awalM(),M=[];for(let m=m0;m<=ST.per;m++)M.push([m,masa(m,F)]);
 const perlu=L=>L.filter(c=>c.st!=='tidak'&&c.st!=='tunggu'),n=M.reduce((s,[,L])=>s+perlu(L).filter(c=>c.st!=='lengkap').length,0);
 return `<div class="card" id="dkLengkap" style="margin-bottom:16px"><h3>Kelengkapan dokumen per masa <span class="m">${n?pill(n+' belum lengkap','p-warn'):pill('Semua lengkap','p-ok')}</span></h3><p class="hint" style="margin-top:0">Klik satu masa untuk melihat dan mengisi dokumennya di bawah. Tanda – berarti tidak perlu, karena tidak ada transaksinya di buku.</p>
 ${tbl(['Masa',...KOLOM.map(k=>k[1]),'Berkas'],M.map(([m,L])=>`<tr data-dkm="${m}" tabindex="0" style="cursor:pointer${m===kini()?';background:var(--bg2,#f1f5f9)':''}"><td><b>${BLNL[m-1]}</b></td>${L.map(c=>`<td>${lbl(c)}</td>`).join('')}<td>${F.filter(f=>+f.m===m).length||'–'}</td></tr>`),'dkT')}
 <p class="hint">SPT Tahunan PPh Badan ${TAHUN.lalu}: ${SPT.some(s=>s.masa===0&&s.bpe)?pill('Lengkap','p-ok'):F.some(f=>f.j==='badan')?pill('Berkas ada, belum dicatat','p-info'):pill('Belum ada','p-warn')}</p></div>`}
const bolehHapus=f=>!U()||f.oleh===SIM.PRS.sebagai();
const barisF=f=>`<tr><td>${esc(nmJ(f.j))}</td><td><a href="${esc(f.b.url||'')}" download="${esc(f.b.n||'dokumen')}">${esc(f.b.n||'')}</a><br><small class="hint">${esc(f.t||'')} · ${esc(f.oleh||'')}</small></td><td>${!U()&&BACA[f.j]&&xlsx(f.b)&&+f.m?`<button type="button" class="btn s o" data-dk="baca" data-k="${esc(f.k)}">Baca jadi lampiran</button> `:''}${!U()&&/^(spt-|badan)/.test(f.j)&&f.b.type==='application/pdf'||!U()&&f.j==='ntpn'&&f.b.type==='application/pdf'?`<button type="button" class="btn s o" data-dk="pdf" data-k="${esc(f.k)}">Baca angkanya</button> `:''}${bolehHapus(f)?`<button type="button" class="btn s o" data-dk="hapus" data-k="${esc(f.k)}">Hapus</button>`:''}</td></tr>`;

window.__dokBerkas=(m,J)=>{const F=berkas().filter(f=>+f.m===m&&J.includes(f.j));return F.length?`<div class="card" style="margin-top:16px"><h3>Berkas yang sudah diunggah <span class="m">${F.length}</span></h3>${tbl(['Jenis','Berkas',''],F.map(barisF),'stack')}</div>`:''};
/* ---------- kartu "Dokumen masa ini" di submenu SPT: semua dokumen satu jenis pajak diunggah di satu tempat ----------
   k = {J: nama SPT, dok}, m = masa, atau 0 untuk SPT Tahunan. Isi dok: spt = jenis berkas SPT-nya; pajak = jenis setoran; lain = berkas yang tidak wajib; setorTh dan kbTh = setoran tahunan dan nilainya menurut SPT (null = belum diketahui);
   daftar = [{j: jenis berkas, f: lampiran tujuannya, f12: tujuan di masa Desember, hitung: lampiran yang dihitung isinya, sat, v dan nv: kolom nilai dan namanya, bebas: tidak masuk hitungan kelengkapan}].
   Penyimpanannya sama dengan Seluruh dokumen, jadi cukup diunggah sekali. */
const TERIMA='.pdf,.jpg,.jpeg,.png,.xlsx',lampJ=J=>/^SPT Tahunan/.test(J)?window.__lampBadan:window.__lampMasa;
window.__dokKartu=(m,k,bisa)=>{const F=berkas().filter(f=>+f.m===m),D=k.dok,s=SPT.find(x=>x.jenis===k.J&&x.masa===m),LJ=lampJ(k.J),bs=window.__bsSibuk(),J=[D.spt,...D.daftar.map(d=>d.j),'ntpn',...D.lain];
 const FM=F.filter(f=>J.includes(f.j)&&(f.j!=='ntpn'||!f.pj||f.pj===D.setorTh||D.pajak.includes(f.pj))),punya=(j,pj)=>FM.some(f=>f.j===j&&(!pj||!f.pj||f.pj===pj)),akhir=m?SIM.D(m,SIM.lastDay(m)):TAHUN.lalu+'-12-31';
 const nilai=o=>SM.statusDokumen({hariIni:SIM.HARI,mulai:akhir,...o}),S0=m?Object.fromEntries(masa(m,F).map(c=>[c.j,c])):{badan:nilai({perlu:true,ada:!!s&&!!String(s.bpe||'').trim(),kurang:s?'Kurang BPE':'',berkas:punya('badan'),due:Y+'-04-30'})};
 const batasL=m?(SIM.laporRows().find(r=>r.jenis===k.J&&r.masa===m)||{}).due:Y+'-04-30';
 const pilihF=(nm,t,a,cls)=>`<label class="btn s${cls}" style="cursor:pointer">${t}<input type="file" ${a} style="display:none" aria-label="${t} ${esc(nm)}"></label>`,simpanS=(j,nm,pj)=>pilihF(nm,'Unggah',`multiple data-dkf="${j}" data-m="${m}"${pj?` data-pj="${esc(pj)}"`:''} accept="${TERIMA}"`,' o');
 const B=[],tambah=(kunci,nm,ket,c,btn,hitung)=>B.push({kunci,nm,ket,c,btn,hitung}),garis=c=>c.st==='lengkap'||c.st==='tidak'?' o':'';
 tambah(D.spt,nmJ(D.spt),s?(+s.pb?'Pembetulan '+s.pb:'Normal')+(s.tglPb||s.lapor?', dilapor '+fds(s.tglPb||s.lapor):'')+(s.bpe?'. '+esc(s.bpe):''):'PDF SPT dan BPE, pilih keduanya sekaligus'+(batasL?'. Batas lapor '+fd(batasL):''),S0[D.spt],pilihF(nmJ(D.spt),bs?'Membaca…':'Unggah',`id="bsIn" multiple accept=".pdf,application/pdf"${bs?' disabled':''}`,garis(S0[D.spt])),1);
 D.daftar.forEach(d=>{const f=m===12&&d.f12||d.f,L=(d.hitung||[d.f]).flatMap(x=>LJ.baris(k.J,x,m)),dari=LJ.sumber(k.J,f,m),c=d.bebas?nilai({perlu:false,ada:L.length>0,berkas:punya(d.j),due:batasL}):S0[d.j];
  tambah(d.j,nmJ(d.j),L.length?L.length+' '+d.sat+', '+d.nv+' '+rp(L.reduce((t,r)=>t+(+r[d.v]||0),0))+(dari?'. Sumber: '+esc(dari):''):'Excel, atau terisi sendiri kalau PDF SPT-nya memuat daftarnya',c,pilihF(nmJ(d.j),LJ.baris(k.J,f,m).length?'Ganti':'Unggah',`data-dkd="${d.j}" data-m="${m}" data-f="${f}" data-j="${esc(k.J)}" data-sat="${d.sat}" accept="${TERIMA},.xls,.csv"`,garis(c)),!d.bebas)});
 /* satu baris per jenis setoran. Kalau pembukuan masanya belum diisi tetapi SPT-nya kurang bayar, dipakai angka SPT */
 let Q;const kbSpt=pj=>{if(!s)return 0;Q=Q||window.__kkp.susun();const z=pj==='PPN'?(Q.ppn[m]||{}).spt:(Q.pph.find(p=>p.n===pj)||{bulan:[]}).bulan[m];return Math.max(0,+(z&&(pj==='PPN'?z.kb:z.kb.spt))||0)};
 const setor=[...D.pajak,...(D.setorTh?[D.setorTh]:[])].map(pj=>{const th=pj===D.setorTh;const byr=SIM.bayarRows().filter(r=>r.masa===m&&r.v>0&&r.pajak===pj),ST_=SETOR.filter(x=>x.masa===m&&x.pajak===pj),bayar=ST_.reduce((t,x)=>t+x.nilai,0),buku=byr.reduce((t,r)=>t+r.v,0),harus=th?D.kbTh||0:byr.length?buku:kbSpt(pj),kurang=Math.max(0,harus-bayar),beres=kurang<=1000&&ST_.length>0&&ST_.every(x=>x.ntpn);
  const tg=kurang>1000||!ST_.length?SIM.DRAFT.filter(x=>x.sub==='Bayar pajak'&&x.pajak===pj&&+x.masa===m).length:0; /* sudah dicatat, belum disetujui */
  return {pj,ST_,harus,kurang,tg,buta:th&&D.kbTh==null,dari:byr.length?'pembukuan':'SPT',c:nilai({berkas:punya('ntpn',pj)&&!ST_.length,perlu:harus>=.5,ada:beres,kurang:!ST_.length?'':ST_.every(x=>x.ntpn)?'Kurang setor':'NTPN belum diisi',due:byr.map(r=>r.due).sort()[0]||(pj==='PPN'||th?batasL:due15(m))||SIM.HARI})}}),adaS=setor.filter(z=>z.harus>=.5||z.ST_.length);
 (adaS.length?adaS:setor.slice(0,1)).forEach(z=>{const satu=adaS.length||setor.length===1,nm='Bukti setor '+(satu?z.pj+' ':'')+'(NTPN)';
  tambah('ntpn',nm,(z.tg?'Setorannya sudah dicatat, menunggu disetujui di Kotak Verifikasi<br>':'')+(z.ST_.length?z.ST_.map(x=>rp(x.nilai)+', '+fds(x.tgl)+(x.ntpn?'. NTPN '+esc(x.ntpn):'')).join('<br>')+(z.kurang>1000?'<br>Masih kurang '+rp(z.kurang):''):z.harus>=.5?'Yang harus disetor menurut '+z.dari+' '+rp(z.harus):z.buta?s?'SPT-nya dicatat ringkas, jadi kurang bayarnya belum diketahui':'Kurang bayarnya terisi setelah SPT diunggah':'Tidak ada yang harus disetor'),z.c,(z.tg?'<a class="btn s" href="#verifikasi" title="Setorannya sudah dicatat, tetapi masih menunggu di Kotak Verifikasi">Setujui</a> ':z.kurang>1000||z.buta&&s&&!z.ST_.length?`<button type="button" class="btn s" data-mna="setor" data-n="${esc(z.pj)}" data-m="${m}" data-v="${R(z.kurang)}">Catat setoran</button> `:'')+simpanS('ntpn',nm,satu?z.pj:''),1)});
 const adaB=(j,pj)=>({st:punya(j,pj)?'ada':'tidak'});
 D.lain.forEach(j=>tambah(j,nmJ(j),'Hanya kalau ada impor',adaB(j),simpanS(j,nmJ(j))));
 const W=B.filter(b=>b.hitung),kurang=W.filter(b=>!['tidak','tunggu','lengkap'].includes(b.c.st)).length;
 return (bisa?kartuSetor():'')+`<div class="card" id="dkKartu" style="margin-bottom:16px"><h3>${m?'Dokumen masa '+BLNL[m-1]+' '+Y:'Dokumen SPT Tahunan '+TAHUN.lalu} <span class="m">${kurang?pill(kurang+' belum lengkap','p-warn'):W.some(b=>b.c.st==='lengkap')?pill('Lengkap','p-ok'):''}</span></h3>${tbl(['Dokumen','Status',''],B.map(b=>`<tr data-dkb="${b.kunci}"><td><b>${esc(b.nm)}</b><br><small class="hint">${b.ket}</small></td><td>${b.c.st==='ada'?pill('Ada','p-ok'):lbl(b.c)}</td><td style="white-space:nowrap">${bisa?b.btn:''}</td></tr>`),'stack')}
 ${FM.length?`<h4 style="margin:16px 0 6px">Berkas tersimpan (${FM.length})</h4>${tbl(['Jenis','Berkas',''],FM.map(barisF),'stack')}`:''}
 <p class="hint">Pakai PDF asli dari Coretax, bukan scan atau foto, supaya angkanya terbaca. Semua berkas juga muncul di <a href="#dk-semua">Seluruh dokumen</a>.</p></div>`+(bisa?window.__bsLayar(true):'')};
const satuBulan=(L,m)=>!m||L.some(r=>!r.tgl||r.tgl.slice(0,7)===Y+'-'+String(m).padStart(2,'0'));
async function daftar(t){const {dkd:j,f,j:J,sat}=t.dataset,m=+t.dataset.m,file=t.files[0],pid=SS().pid,y=Y,nm=nmJ(j)[0].toLowerCase()+nmJ(j).slice(1),per=m?'masa '+BLNL[m-1]+' '+Y:'tahun '+TAHUN.lalu,LJ=lampJ(J);
 try{CoreLS.harus('tax:update');if(!/\.(xlsx|xls|csv)$/i.test(file.name)){const g=await taruh([file],j,m);toast(g||'Berkas tersimpan. Isinya hanya terbaca dari Excel, jadi unggah juga Excel-nya');rerender();return}
  const L=await LJ.baca(J,f,file);if(SS().pid!==pid||TAHUN.Y!==y)return;const ada=LJ.baris(J,f,m).length;
  if(!satuBulan(L,m)&&!window.__dua('Tidak ada '+sat+' bertanggal '+BLNL[m-1]+' '+Y+' di berkas ini. Tetap simpan sebagai '+nm+' '+per+'?')||ada&&!window.__dua('Ganti '+nm+' '+per+'? Yang sekarang '+ada+' baris, diganti '+L.length+' baris dari '+file.name+'.')){rerender();return}
  LJ.simpan(J,f,m,L,file.name);logAct('Mengunggah '+nm,per+' · '+L.length+' baris · '+file.name);SIM.commit();const g=/\.xlsx$/i.test(file.name)?await taruh([file],j,m):'';rerender();toast(L.length+' '+sat+' masuk ke '+nm+(g?'. Berkasnya tidak ikut tersimpan: '+g:''))}
 catch(e){rerender();toast(e.message.replace('Unduh format','Unduh format di bagian '+(FORMAT[f]||f)+' di bawah'))}}
const FORMAT={L1A:'L-IA',L1B:'L-IB',D1A:'Daftar-I',L3B:'Lampiran 3'};
const lama=PG['spt-coretax'];PG['spt-coretax']=()=>{const h=lama(),i=h.indexOf('<div class="grid g3">'),F=berkas().filter(f=>+f.m===kini()),TH=berkas().filter(f=>!+f.m);if(i<0)return h;
 return h.slice(0,i)+kartuSetor()+kartuLengkap()+`<h3 id="dkMasa" style="margin:4px 0 10px;scroll-margin-top:90px">Dokumen masa ${BLNL[kini()-1]} ${Y}</h3>`+(F.length?`<div class="card" style="margin-bottom:16px"><h3>Berkas yang sudah diunggah</h3>${tbl(['Jenis','Berkas',''],F.map(barisF),'stack')}</div>`:'')+h.slice(i)+(TH.length?`<div class="card" style="margin-top:16px"><h3>Berkas tahunan <span class="m">${TH.length}</span></h3>${tbl(['Jenis','Berkas',''],TH.map(barisF),'stack')}</div>`:'')};

const mU=()=>ST.dkTh?0:kini();
PG['unggah-dok']=()=>{const m=mU(),F=berkas(),lm=(SS().uploads||[]).length,ku=m?masa(m,F).filter(c=>['lewat','belum','kurang'].includes(c.st)&&!F.some(f=>+f.m===m&&f.j===c.j)):[];
 const pilih=`<label class="hint" style="display:inline-flex;gap:8px;align-items:center">Masa <select id="dkMasaU">${BLNL.slice(0,ST.per).map((b,i)=>`<option value="${i+1}"${m===i+1?' selected':''}>${b} ${Y}</option>`).join('')}<option value="0"${m?'':' selected'}>Tahunan ${Y}</option></select></label>`;
 return ph('Pajak','Unggah dokumen pajak','Unggah dokumen yang diunduh dari Coretax. Berkasnya tersimpan dan bisa dibuka lagi'+(U()?' oleh konsultan.':'.'),pilih)+kartuSetor()+
 (m?`<p class="note ${ku.length?'':'g'}" style="margin:0 0 16px">${ku.length?`<b>Masih diminta untuk masa ${BLNL[m-1]}:</b> ${ku.map(c=>esc(nmJ(c.j))).join(', ')}.`:`Tidak ada dokumen yang diminta untuk masa ${BLNL[m-1]}.`}</p>`:'')+
 `<div class="grid g2"><div class="card"><h3>Pilih jenis dokumen</h3><div class="rows">${JENIS.filter(([j])=>m?j!=='badan':TAHUNAN.includes(j)).map(([j,n])=>{const a=F.filter(f=>+f.m===m&&f.j===j).length;return `<div><span>${ku.some(c=>c.j===j)?'<b>'+esc(n)+'</b> '+pill('diminta','p-warn'):esc(n)}${a?' '+pill(a+' berkas','p-ok'):''}</span><b><label class="btn s o" style="cursor:pointer">Unggah<input type="file" multiple data-dkf="${j}" style="display:none" accept=".pdf,.jpg,.jpeg,.png,.xlsx" aria-label="Unggah ${esc(n)}"></label></b></div>`}).join('')}</div>
 <p class="hint">Bisa PDF, foto (JPG/PNG), atau Excel (.xlsx). Boleh pilih beberapa berkas sekaligus.</p></div>
 <div class="card"><h3>Berkas ${m?'masa '+BLNL[m-1]:'tahunan'} <span class="m">${F.filter(f=>+f.m===m).length}</span></h3>${F.some(f=>+f.m===m)?tbl(['Jenis','Berkas',''],F.filter(f=>+f.m===m).map(barisF),'stack'):'<p class="hint">Belum ada berkas.</p>'}${lm&&!U()?`<p class="hint">${lm} catatan unggahan lama hanya berisi nama berkas, tanpa isinya. Unggah ulang berkasnya di sini.</p>`:''}</div></div>`+(U()?'':'<p class="hint" style="margin-top:12px">Angka SPT tetap diisi di tab <a href="#upload-spt">Unggah SPT & bupot</a>. PDF SPT dan BPE dari Coretax dibaca otomatis di sana.</p>')};

/* Excel dibaca apa adanya; PDF dan foto memakai pembaca lampiran yang sama dengan bukti transaksi */
const bacaXlsx=f=>new Promise((ok,no)=>{const srv=!!CoreLS.server&&SS().pid!=='contoh',max=srv?3e6:450000;if(f.size>max){no(new Error('Excel maksimal '+(srv?'3 MB':'450 KB')+' per berkas.'));return}
 const r=new FileReader();r.onerror=()=>no(new Error('File tidak bisa dibaca'));r.onload=()=>{const url='data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,'+String(r.result).split(',')[1];ok({n:f.name,type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',url,size:url.length,tgl:new Date().toISOString().slice(0,10)})};r.readAsDataURL(f)});
async function taruh(L,j,m,pj){const pid=SS().pid,out=[],gagal=[];
 for(const f of L){try{out.push(await(/\.xlsx$/i.test(f.name)?bacaXlsx(f):window.__fileToBukti(f)))}catch(e){gagal.push(f.name+': '+e.message)}}
 if(SS().pid!==pid)return 'perusahaan berganti';
 if(JSON.stringify(SS()).length+out.reduce((s,b)=>s+b.size,0)>25e6)return 'penyimpanan hampir penuh';
 const w=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16).replace('T',' ');
 out.forEach((b,i)=>{BK()['pajak:'+m+':'+j+':'+Date.now().toString(36)+i]={...b,dp:{j,m,y:Y,...(pj?{pj}:{}),t:w,oleh:SIM.PRS.sebagai()}}});
 if(out.length){logAct('Mengunggah dokumen pajak',nmJ(j)+' · '+(m?BLNL[m-1]:'Tahunan')+' · '+out.map(b=>b.n).join(', '));SIM.commit()}
 return gagal[0]||''}
window.__taruhDok=taruh;
/* ---------- PDF bukti setor dibaca, diperiksa, lalu jadi setoran di Kotak Verifikasi ----------
   Tidak ada yang dicatat sendiri: hasil bacaannya ditampilkan dulu di #dkSetor. */
const pdfF=f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf';
async function bacaSetor(L){const pid=SS().pid,H=[];for(const f of L){let r;try{r=BacaSpt.bacaSetor(await window.__teksPdf(f))}catch(e){r={gagal:e.message}}
  if(r.gagal||!r.ada||!r.rows.length)H.push({f:f.name,npwp:r.npwp,ntpn:r.ntpn,tgl:r.tgl,gagal:r.gagal?'PDF tidak bisa dibuka':!r.ada?'Bukan bukti setor, atau hasil scan yang tulisannya tidak terbaca':'Kode akun pajaknya tidak terbaca'});else r.rows.forEach(z=>H.push({f:f.name,npwp:r.npwp,ntpn:r.ntpn,tgl:r.tgl,...z}))}
 if(SS().pid===pid)ST.dkSetor={pid,y:Y,hal:location.hash,H}}
/* ok = siap dicatat; selain itu alasannya. masa 0 = Desember tahun lalu, atau tahun pajak lalu untuk PPh 29 */
function periksaSetor(r){if(r.gagal)return {t:r.gagal};const S=SS(),beda=t=>({t});
 if(r.npwp&&S.setup.npwp&&!BacaSpt.samaNpwp(r.npwp,S.setup.npwp))return beda('NPWP di bukti ini bukan milik '+S.setup.nama);
 if(!r.pajak)return beda('Kode '+r.kap+(r.kjs?'-'+r.kjs:'')+' bukan setoran masa biasa (misalnya deposit atau STP), jadi catat sendiri');
 const th29=r.pajak==='PPh 29',kosong=[[r.ntpn,'NTPN'],[r.tgl,'tanggal bayar'],[r.nilai>0,'nilai'],[r.tahun&&(th29||r.masa),'masa pajak']].filter(x=>!x[0]).map(x=>x[1]);if(kosong.length)return beda('Tidak terbaca: '+kosong.join(', '));
 if(+r.tgl.slice(0,4)!==Y)return beda('Dibayar tahun '+r.tgl.slice(0,4)+'. Buka dulu tahun buku itu');if(r.tgl>SIM.HARI)return beda('Tanggal bayarnya belum terjadi');
 const masa=th29?(r.tahun===Y-1?0:null):r.tahun===Y?r.masa:r.tahun===Y-1&&r.masa===12?0:null;if(masa==null)return beda('Pajak '+(th29||!r.masa?'tahun ':BLNL[r.masa-1]+' ')+r.tahun+', tidak bisa dicatat di tahun buku '+Y);
 const A=[...S.docs,...S.drafts].filter(x=>x.sub==='Bayar pajak').map(x=>({pajak:x.pajak,masa:+x.masa,tgl:x.tgl,nilai:((x.jl||[])[0]||[])[1]||0,ntpn:x.ntpn,d:S.drafts.includes(x)})).concat(SIM.SETOR),no=v=>String(v||'').toUpperCase().replace(/\s/g,'');
 const sama=A.find(x=>x.pajak===r.pajak&&no(x.ntpn)===no(r.ntpn))||A.find(x=>x.pajak===r.pajak&&x.masa===masa&&x.tgl===r.tgl&&Math.abs(x.nilai-r.nilai)<1);
 if(sama)return {sudah:1,t:sama.d?'Sudah dicatat, menunggu di Kotak Verifikasi':'Sudah dicatat'};if(locked(r.tgl))return beda('Bulan bayarnya sudah dikunci. Buka kuncinya di Tutup Buku & Audit');
 return {ok:1,masa,t:'Siap dicatat'+(r.npwp?'':'. NPWP tidak terbaca, pastikan milik '+S.setup.nama)}}
const setorSiap=()=>{const D=ST.dkSetor,ada=new Set();return !D||D.pid!==SS().pid||D.y!==Y||D.hal!==location.hash?[]:D.H.map(r=>{let c=periksaSetor(r);const k=r.ntpn+'|'+r.pajak;if(c.ok){if(ada.has(k))c={sudah:1,t:'Sama dengan baris di atasnya'};ada.add(k)}return {r,c}})};
const ketMasa=r=>r.pajak==='PPh 29'?'Tahun '+r.tahun:r.masa?BLNL[r.masa-1]+(r.tahun?' '+r.tahun:''):'';
function kartuSetor(){const L=setorSiap(),n=L.filter(x=>x.c.ok).length;if(!L.length||U())return '';
 return `<div class="card" id="dkSetor" style="margin-bottom:16px;border:2px solid var(--blue);scroll-margin-top:125px"><h3>Hasil baca bukti setor <span class="m">${n?pill(n+' siap dicatat','p-info'):''}</span></h3>${tbl(['Berkas','Pajak','Masa','Tanggal bayar','>Nilai','NTPN','Hasil'],L.map(({r,c})=>`<tr><td>${esc(r.f)}</td><td>${esc(r.pajak||r.kap||'–')}</td><td>${esc(ketMasa(r)||'–')}</td><td>${r.tgl?fds(r.tgl):'–'}</td><td class="r">${r.nilai?rp(r.nilai):'–'}</td><td>${esc(r.ntpn||'–')}</td><td>${pill(c.ok?'Siap':c.sudah?'Sudah ada':'Tidak bisa',c.ok?'p-ok':c.sudah?'p-mute':'p-bad')}<br><small class="hint">${esc(c.t)}</small></td></tr>`),'stack')}
 <p class="hint">Bandingkan dulu dengan PDF-nya. Setelah dikirim, setujui di Kotak Verifikasi supaya jadi jurnal.${L.some(x=>!x.c.ok&&!x.c.sudah)?' Yang tidak bisa dibaca dicatat lewat tombol Catat setoran.':''}</p><div class="acts" style="justify-content:flex-start">${n?`<button type="button" class="btn" data-dks="kirim">Kirim ${n} setoran ke Kotak Verifikasi</button>`:''}<button type="button" class="btn o" data-dks="tutup">Tutup</button></div></div>`}
window.__dkSetor=kartuSetor;
function kirimSetor(){const S=SS(),L=setorSiap().filter(x=>x.c.ok);if(!L.length)return;
 L.forEach(({r,c})=>{const x={id:++S.nid,jenis:'Lain',sub:'Bayar pajak',tgl:r.tgl,mitra:'Kas negara',no:'',pre:'KK',pajak:r.pajak,masa:c.masa,ntpn:r.ntpn,ket:'Setor '+r.pajak+(r.pajak==='PPh 29'?' tahun pajak '+r.tahun:' masa '+ketMasa(r)),jl:[[PAJAK_AK[r.pajak],r.nilai,0],['1101-02',0,r.nilai]],src:'Bukti setor PDF',by:'File '+r.f};S.drafts.push(x);logAct('Membaca bukti setor',x.ket+' · '+r.f)});
 ST.dkSetor=null;SIM.commit();rerender();toast(L.length+' setoran masuk Kotak Verifikasi. Setujui di sana supaya jadi jurnal.')}
const lihatSetor=()=>{const h=document.getElementById('dkSetor');if(h)h.scrollIntoView({block:'start'})};
async function bacaLagi(k){const f=berkas().find(x=>x.k===k);if(!f)return;try{const r=await fetch(f.b.url);if(!r.ok)throw new Error('berkas tidak bisa diambil');await bacaSetor([new File([await r.blob()],f.b.n,{type:'application/pdf'})]);rerender();lihatSetor()}catch(e){toast('Gagal membaca: '+e.message)}}
async function simpan(t){const L=[...t.files],j=t.dataset.dkf,m=t.dataset.m?+t.dataset.m:mU(),g=await taruh(L,j,m,t.dataset.pj),P=j==='ntpn'&&!U()&&!g?L.filter(pdfF):[];
 if(P.length)await bacaSetor(P);toast(g||L.length+' berkas tersimpan'+(P.length?'. Periksa hasil bacanya di layar':''));rerender();if(P.length)lihatSetor()}
async function bacaPdf(k){const F=berkas(),f=F.find(x=>x.k===k);if(!f)return;try{const L=[];for(const q of F.filter(x=>x.j===f.j&&+x.m===+f.m&&x.b.type==='application/pdf')){const r=await fetch(q.b.url);if(!r.ok)throw new Error('berkas tidak bisa diambil');L.push(new File([await r.blob()],q.b.n,{type:'application/pdf'}))}if(!document.getElementById('bsHasil'))location.hash='upload-spt';window.__bacaSpt(L,true)}catch(e){toast('Gagal membaca: '+e.message)}}
async function baca(k){const f=berkas().find(x=>x.k===k);if(!f)return;try{const r=await fetch(f.b.url);if(!r.ok)throw new Error('berkas tidak bisa diambil');const d=new DataTransfer();d.items.add(new File([await r.blob()],f.b.n));
 ST.km=+f.m;const i=document.createElement('input');i.type='file';i.dataset.ckUp=BACA[f.j];i.hidden=true;V.appendChild(i);i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}))}catch(e){toast('Gagal membaca: '+e.message)}}
V.addEventListener('change',e=>{const t=e.target;if(t.id==='dkMasaU'){ST.dkTh=+t.value?0:1;if(+t.value)ST.km=+t.value;rerender();return}if(t.dataset&&t.dataset.dkf&&t.files&&t.files.length)simpan(t);if(t.dataset&&t.dataset.dkd&&t.files&&t.files.length)daftar(t)});
const pilihM=r=>{ST.km=+r.dataset.dkm;rerender();const h=document.getElementById('dkMasa');if(h)h.scrollIntoView({behavior:'smooth',block:'start'})};
V.addEventListener('click',e=>{const r=e.target.closest('[data-dkm]');if(r){pilihM(r);return}const q=e.target.closest('[data-dks]');if(q){if(q.dataset.dks==='kirim')kirimSetor();else{ST.dkSetor=null;rerender()}return}const b=e.target.closest('[data-dk]');if(!b)return;const k=b.dataset.k,f=BK()[k];if(!f)return;
 if(b.dataset.dk==='baca'){baca(k);return}
 if(b.dataset.dk==='pdf'){(k.split(':')[2]==='ntpn'?bacaLagi:bacaPdf)(k);return}
 if(!window.__dua('Hapus '+(f.n||'berkas ini')+'?'))return;delete BK()[k];logAct('Menghapus dokumen pajak',f.n||'');SIM.commit();rerender();toast('Berkas dihapus')});
V.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-dkm]')){e.preventDefault();pilihM(e.target)}});
const css=document.createElement('style');css.textContent='.dkT td,.dkT th{white-space:normal}.dkT .pill{white-space:normal;text-align:center}';document.head.appendChild(css);
})();
