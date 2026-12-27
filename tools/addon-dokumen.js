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
async function taruh(L,j,m){const pid=SS().pid,out=[],gagal=[];
 for(const f of L){try{out.push(await(/\.xlsx$/i.test(f.name)?bacaXlsx(f):window.__fileToBukti(f)))}catch(e){gagal.push(f.name+': '+e.message)}}
 if(SS().pid!==pid)return 'perusahaan berganti';
 if(JSON.stringify(SS()).length+out.reduce((s,b)=>s+b.size,0)>25e6)return 'penyimpanan hampir penuh';
 const w=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16).replace('T',' ');
 out.forEach((b,i)=>{BK()['pajak:'+m+':'+j+':'+Date.now().toString(36)+i]={...b,dp:{j,m,y:Y,t:w,oleh:SIM.PRS.sebagai()}}});
 if(out.length){logAct('Mengunggah dokumen pajak',nmJ(j)+' · '+(m?BLNL[m-1]:'Tahunan')+' · '+out.map(b=>b.n).join(', '));SIM.commit()}
 return gagal[0]||''}
window.__taruhDok=taruh;
async function simpan(t){const L=[...t.files],g=await taruh(L,t.dataset.dkf,mU());toast(g||L.length+' berkas tersimpan');rerender()}
async function bacaPdf(k){const F=berkas(),f=F.find(x=>x.k===k);if(!f)return;try{const L=[];for(const q of F.filter(x=>x.j===f.j&&+x.m===+f.m&&x.b.type==='application/pdf')){const r=await fetch(q.b.url);if(!r.ok)throw new Error('berkas tidak bisa diambil');L.push(new File([await r.blob()],q.b.n,{type:'application/pdf'}))}location.hash='upload-spt';window.__bacaSpt(L,true)}catch(e){toast('Gagal membaca: '+e.message)}}
async function baca(k){const f=berkas().find(x=>x.k===k);if(!f)return;try{const r=await fetch(f.b.url);if(!r.ok)throw new Error('berkas tidak bisa diambil');const d=new DataTransfer();d.items.add(new File([await r.blob()],f.b.n));
 ST.km=+f.m;const i=document.createElement('input');i.type='file';i.dataset.ckUp=BACA[f.j];i.hidden=true;V.appendChild(i);i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}))}catch(e){toast('Gagal membaca: '+e.message)}}
V.addEventListener('change',e=>{const t=e.target;if(t.id==='dkMasaU'){ST.dkTh=+t.value?0:1;if(+t.value)ST.km=+t.value;rerender();return}if(t.dataset&&t.dataset.dkf&&t.files&&t.files.length)simpan(t)});
const pilihM=r=>{ST.km=+r.dataset.dkm;rerender();const h=document.getElementById('dkMasa');if(h)h.scrollIntoView({behavior:'smooth',block:'start'})};
V.addEventListener('click',e=>{const r=e.target.closest('[data-dkm]');if(r){pilihM(r);return}const b=e.target.closest('[data-dk]');if(!b)return;const k=b.dataset.k,f=BK()[k];if(!f)return;
 if(b.dataset.dk==='baca'){baca(k);return}
 if(b.dataset.dk==='pdf'){bacaPdf(k);return}
 if(!window.__dua('Hapus '+(f.n||'berkas ini')+'?'))return;delete BK()[k];logAct('Menghapus dokumen pajak',f.n||'');SIM.commit();rerender();toast('Berkas dihapus')});
V.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-dkm]')){e.preventDefault();pilihM(e.target)}});
const css=document.createElement('style');css.textContent='.dkT td,.dkT th{white-space:normal}.dkT .pill{white-space:normal;text-align:center}';document.head.appendChild(css);
})();
