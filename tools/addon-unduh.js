/* ===== Unduh Excel dan PDF untuk laporan akuntansi. Satu susunan dipakai untuk keduanya, jadi angkanya sama dengan layar. PDF dibuat di web/laporan-pdf.js ===== */
(()=>{
const BLNP=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const tglP=d=>{const [y,m,h]=d.split('-');return +h+' '+BLNP[+m-1]+' '+y};
const nm=a=>COA[a]?COA[a][0]:a,ada=v=>Math.abs(v)>=.5;
const sampai=()=>`Periode 1 Januari s.d. ${tglP(E().cut)}`,per=()=>'Per '+tglP(E().cut);
const ttd=()=>{const s=SS().setup;return {jabatan:s.bentuk==='Orang pribadi'?'Pemilik':'Direktur',nama:s.direktur||''}};

/* laporan yang tersusun dari pos dibaca dari tabel di layarnya, supaya susunan dan standarnya (termasuk PSAK 118) selalu ikut */
function dariLayar(hal,tab,isi){const dulu=ST.tab[tab];ST.tab[tab]=isi;const t=document.createElement('template');try{t.innerHTML=PG[hal]()}finally{if(dulu===undefined)delete ST.tab[tab];else ST.tab[tab]=dulu}
 const T=t.content.querySelector('table'),teks=x=>x.textContent.replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();T.querySelectorAll('.tlk').forEach(x=>x.remove());
 const kolom=[...T.querySelectorAll('thead th')].map(h=>({t:teks(h),...(h.classList.contains('r')?{r:1}:{})}));
 const baris=[...T.querySelectorAll('tbody tr')].map(tr=>{const C=[...tr.cells],g=['hd','sub','tot'].find(c=>tr.classList.contains(c))||(C[0].colSpan>1?'ket':'');
  return {g,i:/^\u00a0/.test(C[0].textContent)?1:0,s:C.map(c=>{const v=teks(c);return c.classList.contains('r')&&/^\(?[\d.]+\)?$/.test(v)?(v[0]==='('?-1:1)*Number(v.replace(/\D/g,'')):v})}});
 baris.forEach(b=>{if((b.g==='sub'||b.g==='tot')&&b.s[1]==='')b.s[1]=0});
 /* kolom pembanding dibuang bila tahun lalu tidak ada datanya */
 const n=kolom.length-1;if(n>1&&baris.every(b=>!b.s[n])){kolom.pop();baris.forEach(b=>b.s.splice(n))}
 return {kolom,baris}}

const lr=()=>({nama:'Laba rugi',judul:'Laporan Laba Rugi',periode:sampai(),ttd:ttd(),...dariLayar('lk','lk','Laba rugi')});
const nrc=()=>({nama:'Neraca',judul:'Neraca',periode:per(),ttd:ttd(),...dariLayar('lk','lk','Neraca')});
const kas=m=>({nama:'Arus kas',judul:'Laporan Arus Kas',periode:sampai()+' ('+m.toLowerCase()+')',ttd:ttd(),...dariLayar('arus-kas','ak',m)});
const metode=()=>tabv('ak',['Metode langsung','Metode tidak langsung']);

/* buku besar memakai akun klien bila sedang ditampilkan, sama seperti layarnya */
function buku(){const K=window.__bkUnduh();if(K)return K;const e=E(),A={};e.J.forEach(j=>(A[j.a]=A[j.a]||[]).push(j));
 return {akun:Object.keys(A).sort().map(a=>({kode:a,nama:nm(a),saldo:e.bal[a]||0,baris:A[a]})),pilih:ST.acc||'1101-02'}}
function nsaldo(){const L=buku().akun.filter(o=>ada(o.saldo)),D=L.reduce((s,o)=>s+Math.max(o.saldo,0),0),K=L.reduce((s,o)=>s+Math.max(-o.saldo,0),0);
 return {nama:'Neraca saldo',judul:'Neraca Saldo',periode:per(),kolom:[{t:'Kode',p:1},{t:'Nama akun'},{t:'Debit',r:1},{t:'Kredit',r:1}],baris:[...L.map(o=>({s:[o.kode,o.nama,o.saldo>0?R(o.saldo):'',o.saldo<0?R(-o.saldo):'']})),{g:'tot',s:['','Jumlah',R(D),R(K)]}]}}
function besar(semua){const B=buku(),L=semua?B.akun.filter(o=>o.baris.length):B.akun.filter(o=>o.kode===B.pilih),baris=[];
 L.forEach(o=>{let s=0,D=0,K=0;baris.push({g:'hd',s:[o.kode+' '+o.nama]});o.baris.forEach(j=>{s+=j.d-j.k;D+=j.d;K+=j.k;baris.push({s:[fds(j.tgl),j.vch,j.ket,j.d?R(j.d):'',j.k?R(j.k):'',R(s)]})});baris.push({g:'sub',s:['','','Jumlah',R(D),R(K),R(s)]})});
 return {nama:'Buku besar',judul:semua||!L[0]?'Buku Besar':'Buku Besar '+L[0].nama,berkas:semua||!L[0]?'Buku besar semua akun':'Buku besar '+L[0].kode,periode:sampai(),kosong:!baris.length,kolom:[{t:'Tanggal',p:1},{t:'Voucher',p:1},{t:'Keterangan'},{t:'Debit',r:1},{t:'Kredit',r:1},{t:'Saldo',r:1}],baris}}
function jurnal(){const L=window.__juFilt(),saring=L.length!==window.__flatJU().length;let v='';
 return {nama:'Jurnal umum',judul:'Jurnal Umum',lebar:1,periode:sampai()+(saring?' (sebagian, sesuai saringan)':''),kosong:!L.length,kolom:[{t:'Tanggal',p:1},{t:'No. jurnal',p:1},{t:'Partner'},{t:'Kode',p:1},{t:'Nama akun'},{t:'Keterangan'},{t:'Debit',r:1},{t:'Kredit',r:1}],
  baris:[...L.map(r=>{const b=r.vch!==v;v=r.vch;return {s:[b?fds(r.tgl):'',b?r.vch:'',b?r.partner:'',r.akun,r.nakun,b?r.ket:'',r.d?R(r.d):'',r.k?R(r.k):'']}}),{g:'tot',s:['','','','','','Jumlah',R(L.reduce((s,r)=>s+r.d,0)),R(L.reduce((s,r)=>s+r.k,0))]}]}}
function lajur(){const L=window.__lajur(),DK=v=>[ada(v)&&v>0?R(v):'',ada(v)&&v<0?R(-v):''],J=Array(10).fill(0),baris=L.map(r=>{const s=[r.ns,r.adj,r.s,r.lr,r.nr].flatMap(DK);s.forEach((v,i)=>J[i]+=v||0);return {s:[r.a,nm(r.a),...s]}}),laba=J[7]-J[6];
 baris.push({g:'sub',s:['','Jumlah',...J]},{s:['',laba<0?'Rugi bersih':'Laba bersih','','','','','','',laba>0?laba:'',laba<0?-laba:'',laba<0?-laba:'',laba>0?laba:'']},{g:'tot',s:['','Seimbang','','','','','','',J[6]+Math.max(laba,0),J[7]+Math.max(-laba,0),J[8]+Math.max(-laba,0),J[9]+Math.max(laba,0)]});
 return {nama:'Neraca lajur',judul:'Neraca Lajur',lebar:1,periode:sampai(),kolom:[{t:'Kode',p:1},{t:'Nama akun'},...['Neraca saldo','Penyesuaian','Disesuaikan','Laba rugi','Neraca'].flatMap(n=>[{t:n+' D',r:1},{t:n+' K',r:1}])],baris}}

/* halaman: [laporan yang diunduh, nama berkas, tombol Excel bawaan sudah ada] */
const HAL={lk:[()=>[lr(),nrc(),kas(metode())],'Laporan keuangan'],'arus-kas':[()=>[kas(metode())],'Arus kas'],'lr-fiskal':[()=>{const r=window.__lrFiskal();return [{...r,periode:sampai()+(r.status?'. '+r.status:''),ttd:ttd()}]},'Laba rugi fiskal'],'neraca-coretax':[()=>{const r=window.__neracaCoretax();return [{...r,periode:per()+'. '+r.status,ttd:ttd()}]},'Neraca Coretax'],'neraca-lajur':[()=>[lajur()],'Neraca lajur',1],'jurnal-umum':[()=>[jurnal()],'Jurnal umum',1],
 'buku-besar':[()=>[tabv('bb',['Neraca saldo','Buku besar'])==='Buku besar'?besar(!!ST.unSemua):nsaldo()]],umur:[()=>[window.__umUnduh()]],kewajiban:[()=>window.__hakWajib().map(r=>({...r,ttd:ttd()}))],...Object.fromEntries(window.__hkHal.map(k=>[k,[()=>window.__hakWajib(k).map(r=>({...r,ttd:ttd()}))]])),...Object.fromEntries(['dk-ppn','dk-uni','dk-21','dk-badan'].map(k=>[k,[()=>window.__formSptUnduh(k)]])),pemenuhan:[()=>[{...window.__monitorUnduh(),ttd:ttd()}]],'buku-vs-coretax':[()=>[{...window.__ujiUnduh(),ttd:ttd()}]]};
const tombol=k=>(k==='buku-besar'&&tabv('bb',['Neraca saldo','Buku besar'])==='Buku besar'?`<label class="unSemua"><input type="checkbox" id="unSemua"${ST.unSemua?' checked':''}> Semua akun</label>`:'')+(HAL[k][2]?'':`<button type="button" class="btn o" data-un="xlsx" data-hal="${k}">Unduh Excel</button>`)+`<button type="button" class="btn o" data-un="pdf" data-hal="${k}">Unduh PDF</button>`;
/* tombol unduh hasil uji ada di dalam kartunya di Ringkasan KKP */
Object.keys(HAL).filter(k=>k!=='buku-vs-coretax').forEach(k=>{const lama=PG[k];PG[k]=()=>lama().replace(/^(<div class="ph"><div>[\s\S]*?<\/div>)(<div class="acts">)?/,(_,a,b)=>a+'<div class="acts">'+tombol(k)+(b?'':'</div>'))});

/* nama lembar Excel dibatasi 31 huruf */
function excel(X,L){const wb=X.utils.book_new();L.forEach(r=>{const K=r.kolom.length,isi=[[r.usaha],[r.judul],[r.periode],[],r.kolom.map(k=>k.t),...r.baris.map(b=>b.s.map((v,c)=>c===0&&b.i?'   '+v:v))],ws=X.utils.aoa_to_sheet(isi);
  Object.keys(ws).forEach(a=>{if(a[0]!=='!'&&ws[a].t==='n')ws[a].z='#,##0;(#,##0)'});
  ws['!cols']=r.kolom.map((k,c)=>({wch:Math.min(60,Math.max(k.t.length,...r.baris.map(b=>b.g==='hd'||b.g==='ket'?0:typeof b.s[c]==='number'?LaporanPdf.angka(b.s[c]).length:String(b.s[c]??'').length+(b.i?3:0)))+2)}));
  ws['!merges']=[0,1,2].map(q=>({s:{r:q,c:0},e:{r:q,c:K-1}}));X.utils.book_append_sheet(wb,ws,r.nama.slice(0,31))});return wb}

async function unduh(b){const k=b.dataset.hal,pdf=b.dataset.un==='pdf',teks=b.textContent;b.disabled=true;b.textContent='Menyiapkan…';
 try{if(!E().J.length){toast('Belum ada jurnal di periode ini');return}
  const usaha=SS().setup.nama||'',L=HAL[k][0]().map(r=>({usaha,...r}));if(L.every(r=>r.kosong)){toast('Tidak ada isi yang bisa diunduh');return}
  const nama=[HAL[k][1]||L[0].berkas||L[0].nama,usaha,'sd',E().cut].join(' ').replace(/[^\w.-]+/g,' ').trim();
  if(pdf)await window.__glPetak.saveFile(nama+'.pdf',LaporanPdf.buat(L),'application/pdf');else (await loadXLSX()).writeFile(excel(window.XLSX,L),nama+'.xlsx')}
 catch(e){toast((pdf?'PDF':'Excel')+' gagal: '+e.message)}
 /* layar digambar ulang karena penelusuran pos ikut tersusun ulang saat laporan dibaca */
 finally{b.disabled=false;b.textContent=teks;if(location.hash==='#'+k)rerender()}}
V.addEventListener('click',e=>{const b=e.target.closest('[data-un]');if(b)unduh(b)});
V.addEventListener('change',e=>{if(e.target.id==='unSemua')ST.unSemua=e.target.checked});
window.__laporan=k=>HAL[k][0]();
const css=document.createElement('style');css.textContent='.unSemua{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-weight:600;cursor:pointer}.unSemua input{width:18px;height:18px}';document.head.appendChild(css);
})();
