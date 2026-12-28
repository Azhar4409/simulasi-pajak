/* ===== KKP: kertas kerja pajak. SPT disandingkan dengan Penelaah, Koreksi = Penelaah - SPT =====
   Hitungan di web/kkp.js. Penelaah = pajak di pembukuan + yang seharusnya ada tetapi belum dijurnal (Hak & kewajiban),
   jadi sama dengan Monitoring dan Uji kewajiban. Halaman ini hanya membaca, tidak menyimpan apa pun. ===== */
(()=>{
const K=window.Kkp,IND='kkp',SEMUA='kkp-semua',PPN='kkp-ppn',JPPN='SPT Masa PPN',J21='SPT Masa PPh 21/26',JUNI='SPT Masa PPh Unifikasi';
const jml=(L,f)=>L.reduce((s,x)=>s+(+f(x)||0),0),rpS=v=>Math.abs(v)<.5?'0':v<0?'('+rp(-v)+')':rp(v),sel=v=>v==null?'–':rpS(v);
const mulai=()=>Math.min(SIM.masaPertama(),ST.per),batas=()=>window.__ambang(),pkp=()=>SS().setup.pkp!==false;
const masaKini=()=>{const v=+ST.km;return v>=mulai()&&v<=ST.per?v:Math.max(mulai(),Math.min(ST.per,window.__masaAwal()))};
const sptM=(j,m)=>SPT.find(s=>s.jenis===j&&s.masa===m),isi=(n,k)=>n&&n[k]!=null&&n[k]!==''?+n[k]||0:null;
const setorM=(pj,m)=>jml(SETOR.filter(s=>s.pajak===pj&&s.masa===m),s=>s.nilai);
/* [jenis di Hak & kewajiban, kunci dasar dan pajak di buku] */
const PPH=[['PPh 21','bruto21','pph21','','Penghasilan bruto'],['PPh 23','dpp23','pph23','23','Objek PPh'],['PPh 4(2)','dpp42','pph42','42','Objek PPh'],['PPh 22','dpp22','pph22','22','Objek PPh'],['PPh 26','dpp26','pph26','26','Objek PPh']];

/* ---------- angka setahun, disusun ulang tiap layar digambar ---------- */
function susun(){const HK=window.__hkMasa(1,12),bl=r=>r.bln||mon(r.tgl),satu=new Map();
 /* DPP transaksi yang pajaknya belum dijurnal. Yang DPP-nya sudah ada di buku tidak ditambah lagi */
 const tambah=(pj,k)=>{const o=Array.from({length:13},()=>({v:0,rows:[]}));HK.rows.filter(r=>r.pj===pj&&r.belum>0).forEach(r=>{const m=bl(r),x=docs.find(z=>z.id===r.doc),ada=x?taxOf([x])[k][m]:0,v=Math.max(0,(r.dasar||0)-ada);o[m].v+=v;o[m].rows.push({...r,tambah:v})});
  return o.map((z,m)=>{const b=jml(z.rows,r=>r.belum),q=m&&b?HK.ambil(pj,m).belum/b:0;return {v:z.v*q,q,rows:q?z.rows:[]}})};
 const DK=tambah('PPN keluaran','dppK'),buku=[null],spt=[null],setor=[0];
 for(let m=1;m<=12;m++){buku[m]={dppK:TX.dppK[m]+DK[m].v,ppnK:TX.ppnK[m]+HK.ambil('PPN keluaran',m).belum,dppM:TX.dppM[m],ppnM:TX.ppnM[m]};
  const s=sptM(JPPN,m),r=s&&window.__rinciSpt(s);spt[m]=s?{...Object.fromEntries(['dppK','ppnK','dppM','ppnM'].map(k=>[k,isi(s.nilai,k)])),komp:r&&r.IIE&&r.IIE[2]!=null?+r.IIE[2]:null}:null;setor[m]=setorM('PPN',m)}
 const ppn=K.ppn({buku,spt,setor,awal:(SS().setup.saPajak||{}).ppnLb});
 const pph=PPH.map(([n,d,p,c,nd])=>{const T=tambah(n,d),B=[],S=[];
  for(let m=1;m<=12;m++){B[m]={dasar:(TX[d][m]||0)+T[m].v+(c?0:window.__premi21(m)),pajak:(TX[p][m]||0)+HK.ambil(n,m).belum};
   const s=sptM(c?JUNI:J21,m),v=s&&s.nilai||{},u=c&&Object.keys(v).some(k=>/^pph/.test(k)&&isi(v,k)!=null)?window.__uniSpt(s)[c]:null;S[m]=!s?{}:c?u?{dasar:isi(v,'pph'+c)!=null&&isi(v,'dpp'+c)==null?null:u.dpp,pajak:u.pph}:{}:{dasar:isi(v,'bruto'),pajak:isi(v,'pph')}}
  /* lebih potong masa lalu mengurangi yang disetor, sama dengan Monitoring */
  const by=L=>PajakInti.kompensasi21(Array.from({length:13},(_,m)=>m?L[m].pajak||0:0)).bayar,bB=by(B),bS=by(S);
  return {n,nd,j:c?JUNI:J21,bulan:Array.from({length:13},(_,m)=>{if(!m)return null;const s=setorM(n,m),q=S[m];return {m,kosong:HK.ambil(n,m).kosong,dasar:{spt:q.dasar,penelaah:B[m].dasar},pajak:{spt:q.pajak,penelaah:B[m].pajak},setor:{spt:q.pajak==null?null:s,penelaah:s},sisa:{spt:q.pajak==null?null:bS[m]-s,penelaah:bB[m]-s}}})}});
 return {HK,ppn,pph,DK}}

/* ---------- bagian layar ---------- */
const HS={sama:['Sama','p-ok'],koreksi:['Ada koreksi','p-bad'],belum:['SPT belum lengkap','p-warn'],nihil:['Tidak ada','p-mute']},pillK=h=>pill(...HS[h]);
const selKor=v=>`<td class="r"${v!=null&&Math.abs(v)>batas()?' style="color:var(--red);font-weight:700"':''}>${sel(v)}</td>`;
const KOL=['Uraian','>SPT','>Penelaah','>Koreksi'];
const barisK=(n,b,c='')=>`<tr${c?` class="${c}"`:''}><td>${n}</td><td class="r">${sel(b.spt)}</td><td class="r">${sel(b.penelaah)}</td>${selKor(b.koreksi)}</tr>`;
const pilihMasa=th=>`<label style="display:flex;gap:8px;align-items:center;white-space:nowrap">Masa <select id="kkMasa">${Array.from({length:ST.per-mulai()+1},(_,i)=>i+mulai()).map(m=>`<option value="${m}"${!(th&&ST.kkT)&&m===masaKini()?' selected':''}>${BLNL[m-1]} ${Y}</option>`).join('')}${th?`<option value="th"${ST.kkT?' selected':''}>Setahun (s.d. ${BLNL[ST.per-1]})</option>`:''}</select></label>`;
const bulanTeks=L=>L.map(m=>BLNL[m-1]).join(', ');
const ambilP=(q,k)=>({m:q.m,spt:q.spt?q.spt[k]:null,penelaah:q.penelaah[k]});
const adaP=q=>!!q.spt||['dppK','ppnK','dppM','ppnM','komp','setor'].some(k=>Math.abs(q.penelaah[k])>=.5);

/* ---------- Ringkasan: semua pajak ---------- */
function ringkas(D,dari,sampai){const di=L=>L.filter(q=>q&&q.m>=dari&&q.m<=sampai),O=[];
 if(pkp()){const L=di(D.ppn),b=(n,k,c)=>({n,c,...K.jumlah(L.map(q=>ambilP(q,k)))});O.push({n:'PPN',key:PPN,j:JPPN,baris:[b('DPP penyerahan','dppK'),b('Pajak Keluaran','ppnK'),b('Pajak Masukan','ppnM'),b('Kompensasi masa sebelumnya','komp'),b('Kurang (lebih) bayar','kb'),b('Sudah disetor','setor'),b('Kurang (lebih) disetor','sisa','sub')].filter(x=>x.n==='Kompensasi masa sebelumnya'?dari===sampai&&(x.spt||x.penelaah):x.n!=='Kurang (lebih) bayar'||dari===sampai),kosong:0})}
 D.pph.forEach(p=>{const L=di(p.bulan),b=(n,k,c)=>({n,c,...K.jumlah(L.map(q=>({m:q.m,...q[k]})))}),B=[b(p.nd,'dasar'),b('PPh terutang','pajak'),b('Sudah disetor','setor'),b('Kurang (lebih) disetor','sisa','sub')],kosong=jml(L,q=>q.kosong);
  if(kosong||p.n==='PPh 21'||B.some(x=>Math.abs(x.spt||0)>=.5||Math.abs(x.penelaah)>=.5))O.push({n:p.n,j:p.j,baris:B,kosong})});
 return O.map(o=>({...o,h:K.hasil(o.baris,batas()),belum:[...new Set(o.baris.flatMap(x=>x.belum))].sort((a,b)=>a-b)}))}
function halSemua(){const D=susun(),th=!!ST.kkT,m=masaKini(),dari=th?mulai():m,sampai=th?ST.per:m,O=ringkas(D,dari,sampai),n=h=>O.filter(o=>o.h===h),tanya=window.__hkMasa(dari,sampai).tanya,teks=th?`${BLNL[dari-1]} s.d. ${BLNL[sampai-1]} ${Y}`:`${BLNL[m-1]} ${Y}`;
 const A=n('koreksi'),BL=n('belum');
 return ph('Pajak','KKP: ringkasan semua pajak','Masa '+teks+'. Angka SPT dibandingkan dengan angka Penelaah, yaitu pajak yang seharusnya menurut pembukuan.',pilihMasa(1))+
 `<div class="grid g3" style="margin-bottom:16px">${kpi('warn','c4','Ada koreksi',A.length,A.map(o=>o.n).join(', ')||'tidak ada')}${kpi('check','c2','Sama',n('sama').length,n('sama').map(o=>o.n).join(', ')||'tidak ada')}${kpi('clock','c3','SPT belum lengkap',BL.length,BL.map(o=>o.n).join(', ')||'tidak ada')}</div>
 <div class="card" id="kkInduk"><h3>Induk KKP</h3><div class="scroll"><table class="stack kkT"><thead><tr>${KOL.map(h=>`<th${h[0]==='>'?' class="r"':''}>${h.replace('>','')}</th>`).join('')}</tr></thead><tbody>${O.map((o,i)=>`<tr class="kkG"><th colspan="4" scope="colgroup"><span>${i+1}. ${o.key?`<a href="#${o.key}">${o.n}</a>`:esc(o.n)}</span> ${pillK(o.h)}${o.belum.length?` <small class="hint">${th?'SPT '+bulanTeks(o.belum)+' belum ada atau belum diisi'+(o.baris.some(x=>x.spt!=null)?', jadi masa itu belum ikut dijumlahkan':''):'SPT belum ada atau angkanya belum diisi'}</small>`:''}${o.kosong?` <small class="hint">${o.kosong} transaksi belum bisa dihitung. <a href="#perkiraan-pajak">Isi data pegawai</a></small>`:''}</th></tr>${o.baris.map(b=>barisK(esc(b.n),b,b.c)).join('')}`).join('')}</tbody></table></div>
 <p class="hint">${KET}</p>${pkp()?'':'<p class="hint">PPN tidak tampil karena perusahaan ini bukan PKP.</p>'}<p class="hint">PPh Badan dibandingkan setahun sekali dengan SPT Tahunan. Hitungannya ada di <a href="#rekap-pph">PPh Badan tahunan</a>.</p>${window.__hkCatatan(tanya)}</div>`}
const KET='Koreksi = Penelaah dikurangi SPT. Plus berarti ada yang kurang dilaporkan, angka dalam kurung berarti SPT lebih besar. Khusus Pajak Masukan, plus berarti kredit di SPT lebih kecil dari pembukuan.';

/* ---------- PPN ---------- */
const namaT=x=>x.mitra&&x.mitra!=='–'?x.mitra:x.nama||'';
const barisF=(x,dpp,ppn)=>`<tr${x.vch?` data-hv="${esc(x.vch)}" tabindex="0"`:''}><td data-l="Tanggal" style="white-space:nowrap">${fds(x.tgl)}</td><td data-l="Nama">${esc(namaT(x)||'–')}${x.retur?' <small class="hint">retur</small>':''}</td><td data-l="NPWP">${esc(window.__bvc.mitraNo(namaT(x))||'–')}</td><td data-l="Nomor faktur">${esc(x.nfp||'–')}</td><td class="r" data-l="DPP">${rpS(dpp)}</td><td class="r" data-l="PPN">${rpS(ppn)}</td></tr>`;
function tabelF(grup,akhir){const H=['Tanggal','Nama','NPWP','Nomor faktur','>DPP','>PPN'];
 return `<div class="scroll"><table class="stack kkF"><thead><tr>${H.map(h=>`<th${h[0]==='>'?' class="r"':''}>${h.replace('>','')}</th>`).join('')}</tr></thead><tbody>${grup.filter(g=>g.L.length).map(g=>`${g.t?`<tr class="hd"><td colspan="6" class="kkL">${g.t}</td></tr>`:''}${g.L.slice(0,ST.kkS?1e9:100).map(x=>barisF(x,x.dpp,x.ppn)).join('')}<tr class="sub"><td colspan="4" class="kkL">Jumlah ${g.L.length} transaksi</td><td class="r">${rpS(jml(g.L,x=>x.dpp))}</td><td class="r">${rpS(jml(g.L,x=>x.ppn))}</td></tr>`).join('')}${akhir.map(([t,d,p,c])=>`<tr class="${c||''}"><td colspan="4" class="kkL">${t}</td>${c==='tot'?selKor(d)+selKor(p):`<td class="r">${sel(d)}</td><td class="r">${sel(p)}</td>`}</tr>`).join('')}</tbody></table></div>${!ST.kkS&&grup.some(g=>g.L.length>100)?'<p><button type="button" class="btn s o" data-kks>Tampilkan semua transaksi</button></p>':''}`}
const tigaBaris=(S,P,d,p)=>[['Menurut Penelaah',P[d],P[p],'sub'],['Menurut SPT',S?S[d]:null,S?S[p]:null],['Koreksi',K.koreksi(S&&S[d],P[d]),K.koreksi(S&&S[p],P[p]),'tot']];
function kartuSpt(m,q){const s=sptM(JPPN,m),N=SETOR.filter(z=>z.pajak==='PPN'&&z.masa===m);
 return `<div class="rows" style="margin-bottom:12px"><div><span>SPT Masa PPN</span><b>${s?(+s.pb?'Pembetulan '+s.pb:'Normal')+(s.lapor?', dilapor '+fds(s.tglPb||s.lapor):'')+(s.bpe?'<br><small class="hint">'+esc(s.bpe)+'</small>':'<br><small class="hint">nomor BPE belum ada</small>'):`${pill('Belum diunggah','p-warn')} <button type="button" class="btn s o" data-mna="lapor" data-n="${JPPN}" data-m="${m}">Unggah SPT</button>`}</b></div><div><span>Setoran</span><b>${N.length?N.map(z=>rp(z.nilai)+', '+fds(z.tgl)+(z.ntpn?'<br><small class="hint">NTPN '+esc(z.ntpn)+'</small>':'')).join('<br>'):q.penelaah.kb>=.5?pill('Belum dicatat','p-warn'):'–'}</b></div></div>`}
function kartuEkual(m,D,q){const DK=D.DK[m],tb=new Map(DK.rows.map(r=>[r.doc,r.tambah*DK.q])),dok=docs.filter(x=>x.tgl&&+x.tgl.slice(0,4)===Y&&mon(x.tgl)===m).map(x=>({x,omzet:jml((x.J||[]).filter(j=>/^40/.test(j.a)),j=>j.k-j.d),dpp:taxOf([x]).dppK[m]+(tb.get(x.id)||0)})).filter(d=>Math.abs(d.omzet)>=.5||Math.abs(d.dpp)>=.5);
 const e=K.ekualisasi(dok,q.penelaah.dppK,q.spt&&q.spt.dppK),b=(t,v,c)=>`<tr${c?` class="${c}"`:''}><td>${t}</td>${c==='tot'?selKor(v):`<td class="r">${sel(v)}</td>`}</tr>`,rinci=[...e.luar.map(d=>[d,'Ber-PPN, bukan peredaran usaha',d.dpp]),...e.tanpa.map(d=>[d,'Peredaran usaha tanpa DPP PPN',-d.omzet]),...e.beda.map(d=>[d,'Nilainya berbeda',d.dpp-d.omzet])];
 return `<div class="card" id="kkEkual" style="margin-top:16px"><h3>Ekualisasi peredaran usaha dengan DPP PPN</h3>${tbl(['Uraian','>Jumlah'],[b('Peredaran usaha menurut pembukuan',e.omzet),...[['Ditambah: ber-PPN tetapi bukan peredaran usaha (uang muka, jual aset)',e.nilai.luar],['Dikurangi: peredaran usaha tanpa DPP PPN',-e.nilai.tanpa],['Beda nilai per transaksi',e.nilai.beda],['Penyesuaian lain',e.nilai.lain]].filter(x=>Math.abs(x[1])>=.5).map(x=>b(...x)),b('DPP penyerahan menurut Penelaah',e.penelaah,'sub'),b('DPP penyerahan menurut SPT',e.spt),b('Koreksi',e.koreksi,'tot')])}
 ${rinci.length?`<h4 style="margin:16px 0 6px">Transaksi yang membuatnya berbeda</h4>${tbl(['Tanggal','Transaksi','Sebab','>Pengaruh'],rinci.slice(0,100).map(([d,t,v])=>`<tr${d.x.vch?` data-hv="${esc(d.x.vch)}" tabindex="0"`:''}><td style="white-space:nowrap">${fds(d.x.tgl)}</td><td>${esc([namaT(d.x),d.x.ket||d.x.no].filter(Boolean).join(' · ')||'–')}</td><td>${t}</td><td class="r">${rpS(v)}</td></tr>`),'stack')}${rinci.length>100?`<p class="hint">Baru 100 dari ${rinci.length} transaksi.</p>`:''}`:''}</div>`}
function halPpn(){const D=susun(),m=masaKini(),q=D.ppn[m],S=q.spt,P=q.penelaah,DK=D.DK[m],h=pp=>K.hasil(['dppK','ppnK','dppM','ppnM','kb'].map(k=>({spt:pp.spt?pp.spt[k]:null,penelaah:pp.penelaah[k],koreksi:K.koreksi(pp.spt&&pp.spt[k],pp.penelaah[k])})),batas()),judul=ph('Pajak','KKP PPN','Masa '+BLNL[m-1]+' '+Y+'. Angka SPT Masa PPN dibandingkan dengan pembukuan, sampai ke fakturnya.',pilihMasa());
 if(!pkp())return judul+'<div class="card"><p class="note" style="margin:0">Perusahaan ini bukan PKP, jadi tidak ada KKP PPN.</p></div>';
 const b=(n,k,c)=>barisK(n,{spt:S?S[k]:null,penelaah:P[k],koreksi:K.koreksi(S&&S[k],P[k])},c),g=t=>`<tr class="hd"><td colspan="4" class="kkL">${t}</td></tr>`,telusur=(k,t)=>K.koreksi(S&&S[k],P[k])!=null&&Math.abs(K.koreksi(S[k],P[k]))>batas()?`<button type="button" class="btn s o" data-bv="${m}|${k}">Telusuri ${t}</button>`:'';
 const LK=window.__dokPajak('ppnK').filter(x=>mon(x.tgl)===m),LM=window.__dokPajak('ppnM').filter(x=>mon(x.tgl)===m),fak=LK.filter(window.__berfaktur),gun=LK.filter(x=>!fak.includes(x)),blm=DK.rows.map(r=>({...r,dpp:r.dasar,ppn:r.belum*DK.q})),idB=new Set(DK.rows.map(r=>r.doc)),tanpa=P.dppK-jml(LK,x=>x.dpp)-jml(blm.filter(r=>!LK.some(x=>x.id===r.doc)),r=>r.dpp);
 blm.forEach(r=>{if(LK.some(x=>x.id===r.doc))r.dpp=0});
 const tahun=D.ppn.filter(z=>z&&z.m>=mulai()&&z.m<=ST.per&&(z.m===m||adaP(z)));
 return judul+`<div class="card" id="kkUtama"><h3>PPN masa ${BLNL[m-1]} ${Y} ${pillK(h(q))}</h3>${kartuSpt(m,q)}
 ${tbl(KOL,[g('1. DPP'),b('Penyerahan barang dan jasa','dppK'),b('Perolehan yang Pajak Masukannya dikreditkan','dppM'),g('2. Penghitungan PPN'),b('Pajak Keluaran','ppnK'),b('Pajak Masukan','ppnM'),b('Kompensasi lebih bayar masa sebelumnya','komp'),b('Kurang (lebih) bayar','kb','sub'),g('3. Penyetoran'),b('Sudah disetor','setor'),b('Kurang (lebih) disetor','sisa','sub')],'stack kkT')}
 ${S&&q.kompDari==='buku'&&P.komp>=.5?'<p class="hint">Kompensasi di kolom SPT memakai angka pembukuan, karena SPT masa sebelumnya belum lengkap.</p>':''}<p class="hint">${KET}</p>
 ${telusur('ppnK','')||telusur('ppnM','')?`<div class="acts" style="justify-content:flex-start;margin-top:12px">${telusur('ppnK','Pajak Keluaran')}${telusur('ppnM','Pajak Masukan')}</div>`:''}${window.__hkCatatan(window.__hkMasa(m,m).tanya)}</div>
 <div class="card" id="kkKeluaran" style="margin-top:16px"><h3>Rincian penyerahan dan Pajak Keluaran</h3>${LK.length||blm.length||Math.abs(P.dppK)>=.5||S?tabelF([{t:'A. Digunggung (tanpa faktur per pembeli)',L:gun},{t:'B. Dengan faktur pajak',L:fak},{t:'C. PPN-nya belum dijurnal',L:blm}],[...(Math.abs(tanpa)>=1?[['Penyerahan tanpa PPN',tanpa,0]]:[]),...tigaBaris(S,P,'dppK','ppnK')]):'<p class="hint">Tidak ada penyerahan di masa ini.</p>'}${blm.length?`<div class="acts" style="justify-content:flex-start;margin-top:12px"><button type="button" class="btn s" data-hkb="PPN keluaran|${m}">Buat jurnal yang belum ada</button></div>`:''}</div>
 <div class="card" id="kkMasukan" style="margin-top:16px"><h3>Rincian perolehan dan Pajak Masukan</h3>${LM.length||S?tabelF([{t:'',L:LM}],tigaBaris(S,P,'dppM','ppnM')):'<p class="hint">Tidak ada Pajak Masukan di masa ini.</p>'}</div>
 ${kartuEkual(m,D,q)}
 <div class="card" id="kkTahun" style="margin-top:16px"><h3>PPN sepanjang ${Y}</h3>${tbl(['Masa','>DPP SPT','>DPP Penelaah','>Koreksi DPP','>Kurang (lebih) bayar SPT','>Kurang (lebih) bayar Penelaah','>Koreksi','>Disetor','Hasil'],tahun.map(z=>{const s=z.spt,p=z.penelaah,a=adaP(z);return `<tr${z.m===m?' class="sub"':''}><td><button type="button" class="kkB" data-kk="${z.m}">${BLNL[z.m-1]}</button></td><td class="r">${sel(s&&s.dppK)}</td><td class="r">${sel(p.dppK)}</td>${selKor(K.koreksi(s&&s.dppK,p.dppK))}<td class="r">${sel(s&&s.kb)}</td><td class="r">${sel(p.kb)}</td>${selKor(K.koreksi(s&&s.kb,p.kb))}<td class="r">${sel(p.setor)}</td><td>${pillK(a?h(z):'nihil')}</td></tr>`}),'stack')}</div>`}

/* ---------- menu dan submenu, terbuka hanya selama berada di KKP ---------- */
const SUB=[[SEMUA,'Ringkasan',halSemua],[PPN,'PPN',halPpn]];
{const G=MENU.find(g=>g[1].some(i=>i[0]==='buku-vs-coretax'));G[1].splice(G[1].findIndex(i=>i[0]==='buku-vs-coretax')+1,0,[IND,'KKP (kertas kerja pajak)','list'])}
PG[IND]=halSemua;SUB.forEach(([k,l,f])=>{PG[k]=f;SUBP[k]=IND;ALL.push({k,l:'KKP '+l+' (kertas kerja pajak)',ic:'list',g:'Pajak › KKP'})});
const _sb=sidebar;sidebar=function(c){const G=MENU.find(g=>g[1].some(i=>i[0]===IND)),buka=c===IND||SUBP[c]===IND;
 if(G){for(let i=G[1].length-1;i>=0;i--)if(SUBP[G[1][i][0]]===IND)G[1].splice(i,1);if(buka)G[1].splice(G[1].findIndex(i=>i[0]===IND)+1,0,...SUB.map(([k,l])=>[k,l,'','']))}
 _sb(c===IND?SEMUA:c)};
V.addEventListener('change',e=>{if(e.target.id!=='kkMasa')return;const v=e.target.value;ST.kkT=v==='th'?1:0;ST.kkS=0;if(v!=='th')ST.km=+v;rerender()});
V.addEventListener('click',e=>{const b=e.target.closest('[data-kk],[data-kks]');if(!b)return;if(b.dataset.kk){ST.km=+b.dataset.kk;ST.kkT=0;ST.kkS=0;rerender();scrollTo(0,0)}else{ST.kkS=1;rerender()}});
const css=document.createElement('style');css.textContent='#kkMasa{background:var(--card);border:1px solid var(--line);border-radius:10px;min-height:40px;padding:0 10px;color:var(--ink);font:inherit}#kkUtama h3{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.kkT .kkG th{text-align:left;background:var(--soft);font-size:14px;padding:10px 8px;white-space:normal}.kkT .kkG span:first-child{margin-right:6px}.kkT td.r,.kkF td.r{white-space:nowrap;font-variant-numeric:tabular-nums}.kkB{border:0;background:none;padding:0;font:inherit;color:var(--blue);font-weight:600;cursor:pointer}@media(max-width:600px){.kkL::before{content:none!important}.kkL{display:block!important;padding-inline-start:0!important}}@media(min-width:601px){.kkF{font-size:13px}.kkT th.r,.kkT td.r{width:19%}#kkTahun .pill{white-space:nowrap}#kkTahun th{white-space:normal;vertical-align:bottom}}';document.head.appendChild(css);
window.__kkp={susun,ringkas};
})();
