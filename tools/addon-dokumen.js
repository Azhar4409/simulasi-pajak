/* ===== Dokumen pajak dari Coretax: kelengkapan per masa dan berkas yang diunggah klien =====
   Berkas disimpan di S.bukti dengan kunci pajak:<masa>:<jenis>:<waktu>, jadi ikut jalur lampiran yang sama (isi diperiksa server, akun klien boleh menambah).
   "Lengkap" dihitung dari data yang sudah dicatat (SPT, lampiran, NTPN); berkas yang belum dicatat ditandai supaya konsultan menyalinnya. ===== */
(()=>{
const SM=window.SptMasa,U=()=>SIM.PRS.peran()==='user',BK=()=>{const S=SS();return S.bukti||(S.bukti={})};
const JENIS=[['spt-ppn','SPT Masa PPN + BPE'],['spt-uni','SPT Masa PPh Unifikasi + BPE'],['spt-21','SPT Masa PPh 21/26 + BPE'],['ntpn','Bukti setor (NTPN)'],['fk','Daftar faktur keluaran'],['fm','Daftar faktur masukan'],['bpd','Bukti potong yang kita buat'],['bpt','Bukti potong/pungut dari pihak lain'],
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
const barisF=f=>`<tr><td>${esc(nmJ(f.j))}</td><td><a href="${esc(f.b.url||'')}" download="${esc(f.b.n||'dokumen')}">${esc(f.b.n||'')}</a><br><small class="hint">${esc(f.t||'')} · ${esc(f.oleh||'')}</small></td><td>${!U()&&BACA[f.j]&&xlsx(f.b)&&+f.m?`<button type="button" class="btn s o" data-dk="baca" data-k="${esc(f.k)}">Baca jadi lampiran</button> `:''}${!U()&&/^(spt-|badan)/.test(f.j)&&f.b.type==='application/pdf'?`<button type="button" class="btn s o" data-dk="pdf" data-k="${esc(f.k)}">Baca angkanya</button> `:''}${bolehHapus(f)?`<button type="button" class="btn s o" data-dk="hapus" data-k="${esc(f.k)}">Hapus</button>`:''}</td></tr>`;

window.__dokBerkas=(m,J)=>{const F=berkas().filter(f=>+f.m===m&&J.includes(f.j));return F.length?`<div class="card" style="margin-top:16px"><h3>Berkas yang sudah diunggah <span class="m">${F.length}</span></h3>${tbl(['Jenis','Berkas',''],F.map(barisF),'stack')}</div>`:''};
/* ---------- kartu "Dokumen masa ini" di submenu SPT: semua dokumen satu jenis pajak diunggah di satu tempat ----------
   k = {J: nama SPT, dok: {spt, daftar: {jenis berkas: lampiran}, pajak: [jenis setoran], lain: [berkas yang tidak wajib]}}. Penyimpanannya sama dengan Seluruh dokumen, jadi cukup diunggah sekali. */
const TERIMA='.pdf,.jpg,.jpeg,.png,.xlsx';
window.__dokKartu=(m,k,bisa)=>{const F=berkas().filter(f=>+f.m===m),D=k.dok,S0=Object.fromEntries(masa(m,F).map(c=>[c.j,c])),s=SPT.find(x=>x.jenis===k.J&&x.masa===m),J=[D.spt,...Object.keys(D.daftar),'ntpn',...D.lain];
 const punya=f=>J.includes(f.j)&&(f.j!=='ntpn'||!f.pj||f.pj===D.pajak[0]),FM=F.filter(punya),bs=window.__bsSibuk();
 const pilihF=(j,t,a,cls)=>`<label class="btn s${cls}" style="cursor:pointer">${t}<input type="file" ${a} style="display:none" aria-label="${t} ${esc(nmJ(j))}"></label>`,simpanS=(j,cls)=>pilihF(j,'Unggah',`multiple data-dkf="${j}" data-m="${m}"${j==='ntpn'?` data-pj="${D.pajak[0]}"`:''} accept="${TERIMA}"`,cls);
 const byr=SIM.bayarRows().filter(r=>r.masa===m&&r.v>0&&D.pajak.includes(r.pajak)),ST_=SETOR.filter(x=>x.masa===m&&D.pajak.includes(x.pajak)),kurang=byr.reduce((t,r)=>t+Math.max(0,r.v-r.paid),0),sudah=byr.length>0&&byr.every(r=>r.ntpn&&r.paid+1000>=r.v);
 /* pembukuan masanya belum diisi, tetapi SPT-nya kurang bayar: pakai angka SPT */
 const kbS=byr.length||!s?0:Math.max(0,D.kb(m)),sisaS=Math.max(0,kbS-ST_.reduce((t,x)=>t+x.nilai,0)),harus=byr.length>0||kbS>=.5,batasL=(SIM.laporRows().find(r=>r.jenis===k.J&&r.masa===m)||{}).due;
 const nt=SM.statusDokumen({hariIni:SIM.HARI,mulai:SIM.D(m,SIM.lastDay(m)),berkas:FM.some(f=>f.j==='ntpn')&&!sudah,perlu:harus,ada:sudah||!byr.length&&sisaS<=1000&&ST_.some(x=>x.ntpn),kurang:ST_.length?ST_.every(x=>x.ntpn)?'Kurang setor':'NTPN belum diisi':'',due:byr.map(r=>r.due).sort()[0]||batasL||SIM.HARI});
 const baris=J.map(j=>{const c=j==='ntpn'?nt:D.lain.includes(j)?{st:FM.some(f=>f.j===j)?'ada':'tidak'}:S0[j],o=c.st==='lengkap'||c.st==='tidak'?' o':'';let ket='',btn='';
  if(j===D.spt){ket=s?(+s.pb?'Pembetulan '+s.pb:'Normal')+(s.tglPb||s.lapor?', dilapor '+fds(s.tglPb||s.lapor):'')+(s.bpe?'. '+esc(s.bpe):''):'PDF SPT dan BPE, pilih keduanya sekaligus'+(batasL?'. Batas lapor '+fd(batasL):'');btn=pilihF(j,bs?'Membaca…':'Unggah',`id="bsIn" multiple accept=".pdf,application/pdf"${bs?' disabled':''}`,o)}
  else if(D.daftar[j]){const R0=window.__bvc.rowsM(j,m),C=window.__bvc.CK(),dari=j==='fm'?C.fmUp[m]:C.lmp[j+'|'+m];ket=R0.length?R0.length+' faktur, PPN '+rp(R0.reduce((t,r)=>t+(+r.ppn||0),0))+(dari?'. Sumber: '+esc(dari):''):'Excel dari Coretax. Terisi sendiri kalau PDF SPT-nya memuat daftarnya';btn=pilihF(j,R0.length?'Ganti':'Unggah',`data-dkd="${j}" data-m="${m}" data-f="${D.daftar[j]}" data-j="${esc(k.J)}" accept="${TERIMA},.xls,.csv"`,o)}
  else if(j==='ntpn'){ket=ST_.length?ST_.map(x=>rp(x.nilai)+', '+fds(x.tgl)+(x.ntpn?'. NTPN '+esc(x.ntpn):'')).join('<br>'):byr.length?'Yang harus disetor menurut pembukuan '+rp(byr.reduce((t,r)=>t+r.v,0)):kbS>=.5?'Yang harus disetor menurut SPT '+rp(kbS):'Tidak ada yang harus disetor';
   btn=((kurang||sisaS)>1000?`<button type="button" class="btn s" data-mna="setor" data-n="${esc(D.pajak[0])}" data-m="${m}" data-v="${R(kurang||sisaS)}">Catat setoran</button> `:'')+simpanS(j,' o')}
  else{ket='Hanya kalau ada impor';btn=simpanS(j,' o')}
  return `<tr data-dkb="${j}"><td><b>${esc(j==='ntpn'?'Bukti setor '+D.pajak[0]+' (NTPN)':nmJ(j))}</b><br><small class="hint">${ket}</small></td><td>${c.st==='ada'?pill('Ada','p-ok'):lbl(c)}</td><td style="white-space:nowrap">${bisa?btn:''}</td></tr>`});
 const wajib=[D.spt,...Object.keys(D.daftar)].map(j=>S0[j]).concat(nt).filter(c=>!['tidak','tunggu','lengkap'].includes(c.st)).length,ada=[D.spt,...Object.keys(D.daftar)].some(j=>S0[j].st==='lengkap')||nt.st==='lengkap';
 return `<div class="card" id="dkKartu" style="margin-bottom:16px"><h3>Dokumen masa ${BLNL[m-1]} ${Y} <span class="m">${wajib?pill(wajib+' belum lengkap','p-warn'):ada?pill('Lengkap','p-ok'):''}</span></h3>${tbl(['Dokumen','Status',''],baris,'stack')}
 ${FM.length?`<h4 style="margin:16px 0 6px">Berkas tersimpan (${FM.length})</h4>${tbl(['Jenis','Berkas',''],FM.map(barisF),'stack')}`:''}
 <p class="hint">Pakai PDF asli dari Coretax, bukan scan atau foto, supaya angkanya terbaca. Semua berkas juga muncul di <a href="#dk-semua">Seluruh dokumen</a>.</p></div>`+(bisa?window.__bsLayar(true):'')};
const satuBulan=(L,m)=>L.some(r=>!r.tgl||r.tgl.slice(0,7)===Y+'-'+String(m).padStart(2,'0'));
async function daftar(t){const {dkd:j,f,j:J}=t.dataset,m=+t.dataset.m,file=t.files[0],pid=SS().pid,nm=nmJ(j).toLowerCase(),per=BLNL[m-1]+' '+Y;
 try{CoreLS.harus('tax:update');if(!/\.(xlsx|xls|csv)$/i.test(file.name)){const g=await taruh([file],j,m);toast(g||'Berkas tersimpan. Isinya hanya terbaca dari Excel, jadi unggah juga Excel-nya');rerender();return}
  const L=await window.__bacaLamp(J,f,file);if(SS().pid!==pid)return;const ada=window.__bvc.rowsM(j,m).length;
  if(!satuBulan(L,m)&&!window.__dua('Tidak ada faktur bertanggal '+per+' di berkas ini. Tetap simpan sebagai '+nm+' masa '+per+'?')||ada&&!window.__dua('Ganti '+nm+' masa '+per+'? Yang sekarang '+ada+' baris, diganti '+L.length+' baris dari '+file.name+'.')){rerender();return}
  window.__lampSpt(J,m,{[f]:L},file.name);logAct('Mengunggah '+nm,per+' · '+L.length+' baris · '+file.name);SIM.commit();const g=/\.xlsx$/i.test(file.name)?await taruh([file],j,m):'';rerender();toast(L.length+' faktur masuk ke '+nm+(g?'. Berkasnya tidak ikut tersimpan: '+g:''))}
 catch(e){rerender();toast(e.message.replace('Unduh format','Unduh format di bagian '+f+' di bawah'))}}
const lama=PG['spt-coretax'];PG['spt-coretax']=()=>{const h=lama(),i=h.indexOf('<div class="grid g3">'),F=berkas().filter(f=>+f.m===kini());if(i<0)return h;
 return h.slice(0,i)+kartuLengkap()+`<h3 id="dkMasa" style="margin:4px 0 10px;scroll-margin-top:90px">Dokumen masa ${BLNL[kini()-1]} ${Y}</h3>`+(F.length?`<div class="card" style="margin-bottom:16px"><h3>Berkas yang sudah diunggah</h3>${tbl(['Jenis','Berkas',''],F.map(barisF),'stack')}</div>`:'')+h.slice(i)};

const mU=()=>ST.dkTh?0:kini();
PG['unggah-dok']=()=>{const m=mU(),F=berkas(),lm=(SS().uploads||[]).length,ku=m?masa(m,F).filter(c=>['lewat','belum','kurang'].includes(c.st)&&!F.some(f=>+f.m===m&&f.j===c.j)):[];
 const pilih=`<label class="hint" style="display:inline-flex;gap:8px;align-items:center">Masa <select id="dkMasaU">${BLNL.slice(0,ST.per).map((b,i)=>`<option value="${i+1}"${m===i+1?' selected':''}>${b} ${Y}</option>`).join('')}<option value="0"${m?'':' selected'}>Tahunan ${Y}</option></select></label>`;
 return ph('Pajak','Unggah dokumen pajak','Unggah dokumen yang diunduh dari Coretax. Berkasnya tersimpan dan bisa dibuka lagi'+(U()?' oleh konsultan.':'.'),pilih)+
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
async function simpan(t){const L=[...t.files],g=await taruh(L,t.dataset.dkf,t.dataset.m?+t.dataset.m:mU(),t.dataset.pj);toast(g||L.length+' berkas tersimpan');rerender()}
async function bacaPdf(k){const F=berkas(),f=F.find(x=>x.k===k);if(!f)return;try{const L=[];for(const q of F.filter(x=>x.j===f.j&&+x.m===+f.m&&x.b.type==='application/pdf')){const r=await fetch(q.b.url);if(!r.ok)throw new Error('berkas tidak bisa diambil');L.push(new File([await r.blob()],q.b.n,{type:'application/pdf'}))}if(!document.getElementById('bsHasil'))location.hash='upload-spt';window.__bacaSpt(L,true)}catch(e){toast('Gagal membaca: '+e.message)}}
async function baca(k){const f=berkas().find(x=>x.k===k);if(!f)return;try{const r=await fetch(f.b.url);if(!r.ok)throw new Error('berkas tidak bisa diambil');const d=new DataTransfer();d.items.add(new File([await r.blob()],f.b.n));
 ST.km=+f.m;const i=document.createElement('input');i.type='file';i.dataset.ckUp=BACA[f.j];i.hidden=true;V.appendChild(i);i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}))}catch(e){toast('Gagal membaca: '+e.message)}}
V.addEventListener('change',e=>{const t=e.target;if(t.id==='dkMasaU'){ST.dkTh=+t.value?0:1;if(+t.value)ST.km=+t.value;rerender();return}if(t.dataset&&t.dataset.dkf&&t.files&&t.files.length)simpan(t);if(t.dataset&&t.dataset.dkd&&t.files&&t.files.length)daftar(t)});
const pilihM=r=>{ST.km=+r.dataset.dkm;rerender();const h=document.getElementById('dkMasa');if(h)h.scrollIntoView({behavior:'smooth',block:'start'})};
V.addEventListener('click',e=>{const r=e.target.closest('[data-dkm]');if(r){pilihM(r);return}const b=e.target.closest('[data-dk]');if(!b)return;const k=b.dataset.k,f=BK()[k];if(!f)return;
 if(b.dataset.dk==='baca'){baca(k);return}
 if(b.dataset.dk==='pdf'){bacaPdf(k);return}
 if(!window.__dua('Hapus '+(f.n||'berkas ini')+'?'))return;delete BK()[k];logAct('Menghapus dokumen pajak',f.n||'');SIM.commit();rerender();toast('Berkas dihapus')});
V.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-dkm]')){e.preventDefault();pilihM(e.target)}});
const css=document.createElement('style');css.textContent='.dkT td,.dkT th{white-space:normal}.dkT .pill{white-space:normal;text-align:center}';document.head.appendChild(css);
})();
