/* ===== SPT Tahunan PPh Badan disusun seperti formulirnya: Induk dan Lampiran 1A sampai 1D (web/spt-badan.js) =====
   Isi Induk diikat ke nomor BPE (cocok.ppnI), Lampiran 1 disimpan di cocok.badan.L1 = {s: huruf lampiran, LR, NR, dari}. Di tahun buku Y yang dicatat adalah SPT tahun pajak Y-1. ===== */
(()=>{
const F=window.SptBadan,HAL='dk-badan',NMB='SPT Tahunan PPh Badan',B=window.__bvc,{kartuStatus,unggah,bisa,jaga,beres,rinciOf,taruhR,tabelExcel}=window.__fsBagi;
const J=()=>NMB+' '+TAHUN.lalu,sptB=()=>SPT.find(s=>s.jenis===J()&&s.masa===0)||null,adaBpe=s=>!!(s&&String(s.bpe||'').trim()),angka=x=>x==null||x===''?null:+x;
const TAB=[['I','Induk'],['LR','Lampiran 1 Laba rugi'],['NR','Lampiran 1 Neraca']],NMT={LR:'laba rugi',NR:'posisi keuangan'},tab=()=>TAB.some(t=>t[0]===ST.fbT)?ST.fbT:'I';
const simpananL1=()=>(B.CK().badan||{}).L1||null,sektor=()=>{const l=simpananL1(),a=String(window.__lampiranL1()||'').slice(-1);return l?l.s:F.L1[ST.fbS]?ST.fbS:F.L1[a]?a:'C'},isiL1=j=>(simpananL1()||{})[j]||{},adaL1=j=>Object.keys(isiL1(j)).length>0;
/* akun yang tidak ada di lampiran sektor itu dilepas, dan jumlahnya selalu dihitung ulang */
const rapikan=(s,j,r)=>{const D=F.L1[s][j];return Object.fromEntries(D.akun.filter(a=>(r[a]||[]).some(v=>v!=null&&v!=='')).map(a=>[a,D.kolom.map((_,c)=>D.jenis[c]==='teks'?r[a][c]||null:angka(r[a][c]))]))};
function taruhL1(l,dari){if(!l||!F.L1[l.s])return;const C=B.CK(),lama=simpananL1(),o={s:l.s,LR:{},NR:{},dari:{},...(lama&&lama.s===l.s?lama:{})};['LR','NR'].forEach(j=>{if(l[j]){o[j]=rapikan(l.s,j,l[j]);o.dari={...o.dari,[j]:dari||''}}});C.badan={...(C.badan||{}),L1:o}}
window.__taruhL1=taruhL1;window.__namaL1=l=>l?['LR','NR'].filter(j=>l[j]).map(j=>'Lampiran 1'+l.s+' '+NMT[j]):[];
const beda=(r,n)=>{const h=F.nilai(r);return Object.keys(h).filter(q=>n&&n[q]!=null&&n[q]!==''&&Math.abs(h[q]-Math.max(0,+n[q]||0))>F.tol[q])};
const _rc=window.__rinciCocok;window.__rinciCocok=(j,r,n)=>String(j).startsWith(NMB)?!beda(r,n).length:_rc(j,r,n);

/* satu jalur pencatatan untuk PDF dan isian manual. SPT Tahunan yang sudah ada diganti */
window.__catatBadan=p=>{CoreLS.harus('tax:update');const S=SS(),j=J(),no=String(p.bpe||'').trim().toUpperCase(),ada=S.spt.find(s=>s.jenis===j&&s.masa===0);
 if(no.length<6)throw new Error('Isi nomor BPE dari Coretax.');if(!p.lapor)throw new Error('Isi tanggal lapor.');if(p.lapor>SIM.HARI)throw new Error('Tanggal lapor masih di depan.');
 if(S.spt.some(s=>s!==ada&&String(s.bpe||'').toUpperCase()===no))throw new Error('Nomor BPE '+no+' sudah dipakai SPT lain.');
 S.spt=S.spt.filter(s=>s!==ada);S.spt.push({id:Math.max(0,...S.spt.map(s=>s.id||0))+1,jenis:j,masa:0,lapor:p.lapor,nilai:p.nilai,bpe:no,file:p.file,due:TAHUN.Y+'-04-30'});logAct(ada?'Mengganti SPT':'Mencatat SPT',j)};

/* ---------- tabel: satu bentuk untuk Induk, laba rugi, dan posisi keuangan ---------- */
const pilihan=(q,c)=>c?null:F.PILIHAN[q]||[[1,'Ya'],[0,'Tidak']],KUR=(D,q,v)=>D.kurung&&D.kurung.includes(q)&&v?'('+rp(Math.abs(v))+')':rp(v);
function tabel(D,r,edit,induk){const h=edit||!induk?D.hitung(r):r,K=D.kolom,tarifLain=induk&&angka(((r||{})['11']||[])[0])===4;
 const isi=(q,c)=>D.jenis[c]==='teks'?(((h||{})[q]||[])[c]||null):angka(((h||{})[q]||[])[c]);
 const lihat=(q,c)=>{const v=isi(q,c);if(v==null||v==='')return '<span class="hint">–</span>';if(D.jenis[c]==='yt'){const p=pilihan(q,c).find(x=>x[0]===v);return p?esc(p[1]):'–'}return D.jenis[c]==='teks'?esc(v):q==='11p'?v.toLocaleString('id-ID')+'%':KUR(D,q,v)};
 return `<div class="scroll"><table class="fsI fb${induk?'I':K.length>1?'L':'N'}"><thead><tr><th colspan="2">${induk?'Uraian':'Kode dan nama akun'}</th>${K.map((t,c)=>`<th${D.jenis[c]==='rp'?' class="r"':''}>${t}${D.jenis[c]==='rp'?'<br><small>(Rupiah)</small>':''}</th>`).join('')}</tr></thead><tbody>${D.bagian(r).map(b=>`<tr class="fsB"><td>${b.no?b.no+'.':''}</td><td colspan="${K.length+1}">${esc(b.judul)}</td></tr>`+b.baris.filter(([q])=>q!=='11p'||tarifLain).map(([q,no,u,kol,auto,tebal])=>`<tr${auto===1||tebal?' class="fsJ"':''}><td>${no}</td><td>${esc(u)}</td>${K.map((t,c)=>{const ka=D.jenis[c]==='rp'?' class="r"':'';if(!kol.includes(c))return '<td class="fsX"></td>';
  if(!edit)return `<td${ka}>${lihat(q,c)}</td>`;const hit=auto===1||(auto||[]).includes(c)||induk&&c===1&&auto;if(hit)return `<td${ka}><output data-fbo="${q}|${c}">${lihat(q,c)}</output></td>`;
  const v=((r||{})[q]||[])[c],lab=esc((no+' '+u+', '+t).trim());
  if(D.jenis[c]==='yt')return `<td><select data-fbi="${q}|${c}" aria-label="${lab}"><option value="">belum diisi</option>${pilihan(q,c).map(([n,l])=>`<option value="${n}"${v!=null&&v!==''&&+v===n?' selected':''}>${esc(l)}</option>`).join('')}</select></td>`;
  return `<td${ka}><input ${D.jenis[c]==='teks'?'class="fbK" autocomplete="off"':'type="number" step="any"'} data-fbi="${q}|${c}" value="${v==null?'':esc(v)}" aria-label="${lab}"></td>`}).join('')}</tr>`).join('')).join('')}</tbody></table></div>`}
const lembar=j=>j==='I'?F:F.L1[sektor()][j],draf=j=>ST.fbE&&ST.fbE.j===j&&ST.fbE.pid===SS().pid&&ST.fbE.y===TAHUN.Y&&(j==='I'||ST.fbE.s===sektor())?ST.fbE:null,pesanE=E=>E.pesan?`<p class="note w" style="margin:0 0 12px">${esc(E.pesan)}</p>`:'';
const salahRumus=L=>L.map(x=>`<p class="note w" style="margin:0 0 8px">Tidak sesuai rumus formulir: ${esc(x.nama)}. Tertulis ${rp(x.tertulis)}, seharusnya ${rp(x.seharusnya)}.</p>`).join('');

function kartuInduk(s){const E=draf('I');
 if(E)return `<form id="fbForm" class="card" novalidate><h3>Isi Induk ${esc(J())}</h3><p class="hint" style="margin-top:0">Baris jumlah dihitung sendiri. Baris yang tidak ada di SPT boleh dikosongkan.</p>${pesanE(E)}
  <div class="form" style="margin-bottom:12px"><label>Nomor BPE<input name="bpe" value="${esc(E.bpe||'')}" autocomplete="off"></label><label>Tanggal lapor<input type="date" name="lapor" max="${SIM.HARI}" value="${esc(E.lapor||'')}"></label></div>
  ${tabel(F,E.r,true,1)}<div class="acts" style="margin-top:12px"><button class="btn" type="submit">Simpan Induk</button><button class="btn o" type="button" data-fb="lamp">Isi dari Lampiran 1</button><button class="btn o" type="button" data-fb="batal">Batal</button></div></form>`;
 const ri=rinciOf(s),n=s&&s.nilai||{};
 return `<div class="card"><h3>Induk ${NMB} <span class="m">${s?ri?pill('Lengkap per baris','p-ok'):pill('Baru angka utama','p-warn'):pill('Belum ada','p-mute')}</span></h3>
  ${s&&!ri?'<p class="note" style="margin:0 0 12px">SPT ini dicatat ringkas: hanya penghasilan kena pajak dan PPh terutangnya. Unggah PDF-nya atau isi barisnya supaya lengkap.</p>':''}${ri?salahRumus(F.rumus(ri)):''}
  ${tabel(F,ri||{9:[null,n.pkp],12:[null,n.pph]},false,1)}${bisa()?`<div class="acts" style="margin-top:12px"><button class="btn ${s?'o':''}" type="button" data-fb="isi">${ri?'Ubah rincian':'Isi sendiri'}</button></div>`:''}</div>`}
function kartuL1(j){const s=sektor(),D=lembar(j),E=draf(j),l=simpananL1(),ada=adaL1(j),bl=bisa(),dari=l&&l.dari&&l.dari[j],nm='Lampiran 1'+s+' '+NMT[j];
 if(E)return `<form id="fbForm" class="card" novalidate><h3>Isi ${nm}</h3><p class="hint" style="margin-top:0">Baris jumlah dihitung sendiri. ${j==='LR'?'Tulis biaya dan pengurang sebagai angka positif.':'Tulis akumulasi penyusutan dan cadangan sebagai angka positif, nanti mengurangi aset.'}</p>${pesanE(E)}${tabel(D,E.r,true)}<div class="acts" style="margin-top:12px"><button class="btn" type="submit">Simpan</button><button class="btn o" type="button" data-fb="batal">Batal</button></div></form>`;
 return `<div class="card"><h3>${nm[0].toUpperCase()+nm.slice(1)} <span class="m">${ada?Object.keys(isiL1(j)).length+' akun':'kosong'}</span></h3><p class="hint" style="margin-top:0">${j==='LR'?'Bagian A. Laba komersial dikoreksi sampai menjadi penghasilan neto fiskal, lalu masuk ke Induk angka 4.':'Bagian B. Posisi keuangan akhir tahun '+TAHUN.lalu+'.'}${dari?' Sumber: '+esc(dari)+'.':''}</p>
 <label class="hint" style="display:flex;gap:8px;align-items:center;margin-bottom:12px">Sektor usaha <select id="fbSektor"${bl?'':' disabled'}>${Object.keys(F.L1).map(k=>`<option value="${k}"${k===s?' selected':''}>${F.SEKTOR.find(x=>x[0]===k)[1]} (Lampiran 1${k})</option>`).join('')}</select></label>
 ${bl?`<div class="acts" style="justify-content:flex-start;margin-bottom:12px"><label class="btn s" style="cursor:pointer">Unggah Excel<input type="file" data-fbx="${j}" accept=".xlsx,.xls,.csv" style="display:none" aria-label="Unggah Excel ${nm}"></label><button type="button" class="btn s o" data-fb="format">Unduh format</button><button type="button" class="btn s o" data-fb="isi">${ada?'Ubah isi':'Isi sendiri'}</button>${ada?'<button type="button" class="btn s o" data-fb="kosong">Kosongkan</button>':''}</div>`:''}
 ${ada?tabel(D,isiL1(j),false):'<p class="hint">Belum ada isinya. Unggah PDF SPT-nya, unggah Excel, atau isi sendiri.</p>'}</div>`}

const HS={cocok:['Cocok','p-ok'],nihil:['Nihil','p-mute'],lampiran:['Lampiran 1 belum diisi','p-warn'],induk:['Baris Induk belum diisi','p-warn'],kosong:['Belum diisi','p-mute']};
function kartuCocok(s){const l=simpananL1(),X=F.cocokkan(rinciOf(s),l&&{s:l.s,...(adaL1('LR')?{LR:l.LR}:{}),...(adaL1('NR')?{NR:l.NR}:{})});if(X.every(x=>x.st==='kosong'))return '';const n=v=>v==null?'–':rp(v);
 return `<div class="card" style="margin-top:16px"><h3>Pemeriksaan Induk dan Lampiran 1</h3>${tbl(['Yang diuji','Angka pertama','>Nilai','Dibandingkan dengan','>Nilai','Hasil'],X.map(x=>{const [t,w]=x.st==='beda'?['Beda '+rp(x.induk-x.lampiran),'p-bad']:/^Neraca/.test(x.nama)&&/lampiran|induk/.test(x.st)?['Neraca belum lengkap','p-warn']:HS[x.st];return `<tr><td><b>${x.nama}</b></td><td>${x.a}</td><td class="r">${n(x.induk)}</td><td>${x.b}</td><td class="r">${n(x.lampiran)}</td><td>${pill(t,w)}</td></tr>`}),'stack')}</div>`}

PG[HAL]=()=>{const s=sptB(),t=tab(),l=simpananL1();
 return ph('Pajak',esc(J()),'Yang dilaporkan di Coretax untuk tahun pajak '+TAHUN.lalu+', disusun seperti formulir resminya: Induk dan Lampiran 1.','')+kartuStatus(J(),0,s)+unggah()+
 `<div class="chips fsC" role="group" aria-label="Bagian ${NMB}">${TAB.map(([q,n])=>`<button type="button" class="chip${t===q?' on':''}" data-fb="tab" data-t="${q}" aria-pressed="${t===q}">${n}${q!=='I'&&l&&adaL1(q)?` <small>${Object.keys(l[q]).length}</small>`:''}</button>`).join('')}</div>`+
 (t==='I'?kartuInduk(s):kartuL1(t))+kartuCocok(s)+window.__dokBerkas(0,['badan','bpt'])+
 `<p class="hint" style="margin-top:12px">Susunan formulir mengikuti lampiran PER-11/PJ/2025, dan angkanya sama di PER-12/PJ/2026. Lampiran 2 sampai 14 belum ada di sini. Bukti potong dari pelanggan ada di <a href="#bupot-pelanggan">Bukti potong pelanggan</a>.</p>`};

/* ---------- menyimpan ---------- */
const gagal=t=>{ST.fbE.pesan=t;rerender();V.querySelector('#fbForm').scrollIntoView({block:'start'})},berisi=r=>Object.values(r).flat().some(v=>v!=null&&v!=='');
function simpanInduk(f){const E=ST.fbE,s=sptB(),r=F.hitung(E.r);E.bpe=f.elements.bpe.value.trim();E.lapor=f.elements.lapor.value;
 const kol=F.bagian(r).flatMap(b=>b.baris).filter(b=>b[3].length===2&&b[0]!=='20');
 const silang=kol.find(([k])=>r[k][0]===0&&r[k][1]);if(silang){gagal('Angka '+silang[1].replace('.','')+' dijawab Tidak, tetapi jumlahnya terisi. Betulkan salah satunya.');return}
 if(['4','9','12'].some(k=>r[k][1]==null)){gagal('Isi dulu penghasilan neto fiskal (angka 4), tarif pajak (angka 11), dan PPh terutang (angka 12).');return}
 kol.forEach(([k])=>{if(r[k][0]==null&&r[k][1])r[k][0]=1});
 const n=F.nilai(r),sama=adaBpe(s)&&E.bpe.toUpperCase()===String(s.bpe).trim().toUpperCase();
 if(sama){const b=beda(r,s.nilai);if(b.length){const N={pkp:'Penghasilan kena pajak',pph:'PPh terutang'};gagal('Belum bisa disimpan. Hasilnya berbeda dari SPT yang sudah tercatat: '+b.map(q=>N[q]+' '+rp(n[q])+', tercatat '+rp(+s.nilai[q]||0)).join('; ')+'. Kalau ini SPT pembetulan, isi nomor BPE pembetulannya.');return}taruhR(s,r)}
 else{if(adaBpe(s)&&!window.__dua('Ganti SPT yang tercatat dengan BPE '+s.bpe+'?'))return;try{window.__catatBadan({lapor:E.lapor,bpe:E.bpe,nilai:n,file:'Diisi manual'});taruhR({bpe:E.bpe},r)}catch(e){gagal(e.message);return}}
 ST.fbE=null;beres('Mengisi rincian SPT',J(),'Induk SPT disimpan')}
V.addEventListener('submit',e=>{const f=e.target;if(f.id!=='fbForm')return;e.preventDefault();e.stopPropagation();const E=ST.fbE;if(!E||!jaga())return;if(!berisi(E.r)){toast('Belum ada angka yang diisi');return}
 if(E.j==='I'){simpanInduk(f);return}taruhL1({s:E.s,[E.j]:E.r},'diisi manual');ST.fbE=null;beres('Mengisi Lampiran 1'+E.s,NMT[E.j]+' · '+J(),'Lampiran 1'+E.s+' disimpan')},true);
const catat=t=>{const E=ST.fbE;if(!E)return null;const [k,c]=t.dataset.fbi.split('|'),D=lembar(E.j);(E.r[k]=E.r[k]||D.kolom.map(()=>null))[c]=D.jenis[c]==='teks'?t.value.trim()||null:angka(t.value);return [k,D]};
V.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!t.dataset.fbi||t.tagName!=='INPUT')return;const x=catat(t);if(!x)return;const D=x[1],h=D.hitung(ST.fbE.r);V.querySelectorAll('[data-fbo]').forEach(o=>{const [a,b]=o.dataset.fbo.split('|'),v=h[a][b];o.textContent=v==null?'–':KUR(D,a,v)})});
V.addEventListener('change',e=>{const t=e.target,d=t.dataset||{};
 if(d.fbi&&t.tagName==='SELECT'){const x=catat(t);
  /* tarif menentukan apakah PPh terutang dihitung sendiri atau diisi dari Lampiran 8 */
  if(x&&x[0]==='11'){ST.fbE.r['12']=null;if(ST.fbE.r['11'][0]!==4)delete ST.fbE.r['11p'];rerender()}return}
 if(ST.fbE&&t.form&&t.form.id==='fbForm'&&(t.name==='bpe'||t.name==='lapor')){ST.fbE[t.name]=t.value;return}
 if(t.id==='fbSektor'){const l=simpananL1();if(!l){ST.fbS=t.value;ST.fbE=null;rerender();return}if(!jaga()){rerender();return}
  const lepas=['LR','NR'].reduce((n,j)=>n+Object.keys(l[j]||{}).filter(a=>!F.L1[t.value][j].akun.includes(a)).length,0);if(lepas&&!confirm(lepas+' akun tidak ada di Lampiran 1'+t.value+' dan akan dihapus. Lanjut?')){rerender();return}
  const C=B.CK();C.badan={...C.badan,L1:{...l,s:t.value,LR:rapikan(t.value,'LR',l.LR||{}),NR:rapikan(t.value,'NR',l.NR||{})}};ST.fbE=null;beres('Mengganti sektor Lampiran 1','Lampiran 1'+t.value,'Sektor diganti ke Lampiran 1'+t.value);return}
 if(d.fbx&&t.files&&t.files.length)unggahX(t)});
async function unggahX(t){const j=t.dataset.fbx,s=sektor(),file=t.files[0],pid=SS().pid,y=TAHUN.Y;if(!jaga())return;
 try{const h=F.dariTabel(s,j,await tabelExcel(file));if(SS().pid!==pid||TAHUN.Y!==y)return;
  if(h.salah.length)throw new Error('Belum disimpan. Perbaiki '+h.salah.slice(0,5).join(', ')+(h.salah.length>5?' dan '+(h.salah.length-5)+' lainnya':'')+'.');if(!h.rows.length)throw new Error('Tidak ada akun yang berisi.');
  taruhL1({s,[j]:h.isi},file.name);ST.fbE=null;beres('Mengunggah Lampiran 1'+s,NMT[j]+' · '+h.rows.length+' akun',h.rows.length+' akun masuk ke Lampiran 1'+s)}
 catch(e){t.value='';toast(e.message)}}
/* format berisi semua akun. Baris jumlah tidak perlu diisi, jadi tidak ikut ditulis */
async function format(j){const s=sektor(),D=F.L1[s][j],X=await loadXLSX(),isi=isiL1(j),nama=Object.fromEntries(D.bagian().flatMap(b=>b.baris.map(q=>[q[0],q]))),K=D.kolom.map((t,c)=>[t,c]).filter(([,c])=>j==='NR'||c!==3&&c!==7),ws=X.utils.aoa_to_sheet([['Kode akun','Nama akun',...K.map(k=>k[0])],...D.akun.map(a=>[a,nama[a][2],...K.map(([,c])=>nama[a][3].includes(c)?(isi[a]||[])[c]??'':'')])]);
 ws['!cols']=[{wch:11},{wch:52},...K.map(([t])=>({wch:Math.min(30,t.length+3)}))];const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'Lampiran 1'+s);await saveFile('Format_Lampiran_1'+s+'_'+NMT[j].replace(' ','_')+'.xlsx',new Uint8Array(X.write(wb,{bookType:'xlsx',type:'array'})),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
V.addEventListener('click',e=>{const b=e.target.closest('[data-fb]');if(!b)return;const a=b.dataset.fb,j=tab(),s=sptB();
 if(a==='tab'){ST.fbT=b.dataset.t;rerender();return}if(a==='batal'){ST.fbE=null;rerender();return}if(!jaga())return;
 if(a==='isi'){ST.fbE={j,pid:SS().pid,y:TAHUN.Y,s:sektor(),r:JSON.parse(JSON.stringify(j==='I'?rinciOf(s)||{}:isiL1(j))),bpe:s&&s.bpe||'',lapor:s&&s.lapor||''};rerender()}
 else if(a==='lamp'){const l=simpananL1(),h=F.dariLampiran(l&&adaL1('LR')?l:null);if(!Object.keys(h.rinci).length){toast('Lampiran 1 laba rugi masih kosong');return}Object.assign(ST.fbE.r,h.rinci);ST.fbE.pesan='';rerender();toast('Diisi dari Lampiran 1. Periksa, lalu simpan')}
 else if(a==='format')format(j).catch(x=>toast('Excel gagal: '+x.message));
 else if(a==='kosong'){const l=simpananL1();if(!window.__dua('Kosongkan Lampiran 1'+l.s+' '+NMT[j]+'?'))return;const C=B.CK();l[j]={};if(l.dari)delete l.dari[j];if(!adaL1('LR')&&!adaL1('NR'))delete C.badan.L1;beres('Mengosongkan Lampiran 1'+l.s,NMT[j]+' · '+J(),'Lampiran 1'+l.s+' '+NMT[j]+' dikosongkan')}});

const _u=window.__formSptUnduh;window.__formSptUnduh=key=>{if(key!==HAL)return _u(key);const s=sptB(),ri=rinciOf(s),n=s&&s.nilai||{},r=ri||{9:[null,n.pkp],12:[null,n.pph]},l=simpananL1(),per='Tahun pajak '+TAHUN.lalu,bulat=v=>v==null?'':Math.round(v);
 const lb=(D,h,o)=>({...o,periode:per,kolom:[{t:o.nama==='Induk'?'No.':'Kode',p:1},{t:o.nama==='Induk'?'Uraian':'Nama akun'},...D.kolom.map((t,c)=>({t,...(D.jenis[c]==='rp'?{r:1}:{})}))],baris:D.bagian(h).flatMap(b=>[{g:'hd',s:[(b.no?b.no+'. ':'')+b.judul]},...b.baris.filter(q=>q[0]!=='11p'||(h['11p']||[])[1]!=null).map(([k,no,u,kol,auto,tebal])=>({g:auto===1||tebal?'sub':'',s:[no,u,...D.kolom.map((_,c)=>{const v=(h[k]||[])[c];if(!kol.includes(c)||v==null)return '';if(D.jenis[c]==='yt'){const p=pilihan(k,c).find(x=>x[0]===+v);return p?p[1]:''}return D.jenis[c]==='teks'?v:bulat((D.kurung||[]).includes(k)?-Math.abs(v):+v)})]}))])});
 return [lb(F,r,{nama:'Induk',judul:NMB+' - Induk',berkas:J(),kosong:!s}),...(l?['LR','NR'].filter(adaL1).map(j=>lb(F.L1[l.s][j],F.L1[l.s][j].hitung(l[j]),{nama:'Lampiran 1'+l.s+' '+(j==='LR'?'laba rugi':'neraca'),judul:'Lampiran 1'+l.s+' - '+(j==='LR'?'Laporan laba rugi':'Laporan posisi keuangan'),...(j==='LR'?{lebar:1}:{})})):[])]};
const css=document.createElement('style');css.textContent='.fbI{min-width:760px}.fbL{min-width:1240px}.fbN{min-width:0}.fbI td:nth-child(3){min-width:215px}.fbI td:nth-child(3) select{max-width:230px;width:100%;min-height:36px}.fbL input{width:112px}.fbL input.fbK,.fbK{width:92px;text-align:left}.fbL td:nth-child(2){min-width:220px}.fbN td:nth-child(2){min-width:130px}#fbSektor{min-height:36px;border:1px solid var(--line);border-radius:8px;padding:0 8px;background:var(--card);color:inherit;font:inherit}';document.head.appendChild(css);
})();
