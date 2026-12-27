/* ===== Umur piutang & utang: sisa per nama dari jurnal (termasuk Upload GL), dan umur per nota bila notanya ada ===== */
(()=>{
const PN=window.PerNama,ARR=['Piutang','Utang'],PAJAK=/ppn|pph|pajak|cadangan|penyisihan/i;
const USAHA={Piutang:a=>/^1122/.test(a),Utang:a=>/^2102/.test(a)};
const cocokNama={Piutang:a=>a[0]==='1'&&/piutang/i.test(COA[a][0]),Utang:a=>a[0]==='2'&&/utang/i.test(COA[a][0])};
/* akun piutang/utang yang ada isinya; akun usaha digabung jadi satu pilihan */
const pilihan=(t,e)=>{const ada=new Set(e.J.map(j=>j.a)),l=[...ada].filter(a=>COA[a]&&!USAHA[t](a)&&cocokNama[t](a)&&!PAJAK.test(COA[a][0])).sort();return [['usaha',t+' usaha'],...l.map(a=>[a,an(a)])]};
const awal=t=>(SS().saInv||[]).filter(x=>x.j===t);
const hitung=(t,k,e)=>{const akun=new Set(k==='usaha'?Object.keys(COA).filter(USAHA[t]):[k]);return {akun,...PN.susun(e.J,{akun,sisi:t==='Piutang'?1:-1,awal:k==='usaha'?awal(t):[]})}};
/* nota yang belum lunas: dari form/Upload Excel dan rincian saldo awal */
function nota(t,e){const L=(t==='Piutang'?openInv('Penjualan',e.cut):openInv('Pembelian',e.cut).concat(openInv('Biaya',e.cut)));
 const j=t==='Piutang'?'Terima':'Bayar',B={};docs.filter(p=>p.jenis===j&&p.tgl<=e.cut).forEach(p=>B[p.ref]=(B[p.ref]||0)+p.total);
 awal(t).slice().sort((a,b)=>String(a.tgl).localeCompare(String(b.tgl))).forEach(n=>{let paid=0;[n.no,'Saldo awal'].forEach(k=>{const p=Math.min(+n.v-paid,B[k]||0);if(p>0){paid+=p;B[k]-=p}});const sisa=+n.v-paid;if(sisa>.5)L.push({no:n.no||'Saldo awal',mitra:n.mitra,tgl:n.tgl,due:n.tgl,total:+n.v,paid,sisa,umur:dDiff(n.tgl,e.cut)})});
 return L}
const ang=v=>v<0?'('+rp(-v)+')':rp(v);
const tanda=q=>[!q.key?pill('Tanpa nama','p-warn'):'',q.key&&q.sisa<0?pill('Minus','p-bad'):'',q.mirip?pill('Nama mirip','p-warn'):''].join(' ')||pill('OK','p-ok');
const JN='Tanpa nama';

function daftar(t,H){const [b1,b2]=t==='Piutang'?['>Penjualan dan penambahan','>Pembayaran dan pengurangan']:['>Pembelian dan penambahan','>Pembayaran dan pengurangan'],C=[];
 if(H.minus.length)C.push(`<b>${H.minus.length} nama minus.</b> ${t==='Piutang'?'Pelanggan membayar lebih besar dari tagihannya':'Pembayaran lebih besar dari tagihan pemasok'}. Bisa uang muka, nota yang belum dicatat, atau salah nama.`);
 if(H.tanpa)C.push(`<b>Rp${ang(H.tanpa.sisa)} tanpa nama.</b> Biasanya saldo awal atau jurnal yang kolom Partner-nya kosong. Minta rinciannya ke klien.`);
 if(H.daftar.some(q=>q.mirip))C.push('<b>Ada nama yang mirip.</b> Kalau orangnya sama, jumlahkan sisanya dan samakan penulisannya di data klien.');
 return (C.length?`<div class="note" style="margin-bottom:12px">${C.map(x=>`<div>${x}</div>`).join('')}</div>`:'')+
 (H.daftar.length?tbl([t==='Piutang'?'Pelanggan':'Pemasok',b1,b2,'>Sisa','Catatan'],H.daftar.map(q=>`<tr data-pn="${esc(q.key||'-')}" style="cursor:pointer"><td><button type="button" class="pnNama" data-pn="${esc(q.key||'-')}">${esc(q.nama||JN)}</button>${q.mirip?`<br><small class="hint">Mirip ${esc(q.mirip.join(', '))}</small>`:''}</td><td class="r">${rp(q.tambah)}</td><td class="r">${rp(q.kurang)}</td><td class="r"><b>${ang(q.sisa)}</b></td><td>${tanda(q)}</td></tr>`),'stack'):`<p class="hint">Tidak ada sisa ${t.toLowerCase()} di periode ini.</p>`)}

function rincian(t,H,k){const q=H.semua.find(x=>(x.key||'-')===k);if(!q)return null;let s=0;const MAX=300,L=q.baris.slice().sort((a,b)=>a.tgl<b.tgl?-1:a.tgl>b.tgl?1:0).map(b=>{s+=b.v;return `<tr${b.vch==='SA'?'':` data-tlv="${esc(b.vch)}"`}><td>${fds(b.tgl)}</td><td><b>${esc(b.vch)}</b></td><td>${esc(b.ket)}</td><td class="r">${b.v>0?rp(b.v):''}</td><td class="r">${b.v<0?rp(-b.v):''}</td><td class="r">${ang(s)}</td></tr>`});
 return `<div class="acts" style="justify-content:flex-start;margin-bottom:12px"><button type="button" class="btn s o" data-pnb="kembali">Kembali ke daftar</button></div><h3>${esc(q.nama||JN)} <span class="m">sisa Rp${ang(q.sisa)}</span></h3>${tbl(['Tanggal','Voucher','Keterangan','>Bertambah','>Berkurang','>Sisa'],L.slice(-MAX),'stack')}${L.length>MAX?`<p class="hint">Menampilkan ${MAX} baris terakhir dari ${L.length}.</p>`:''}`}

function perNota(t,inv,saldo){if(!inv.length)return `<p class="hint" style="margin:0">Umur per nota butuh tanggal jatuh tempo, dan jurnal yang diunggah tidak memuatnya. Yang tampil di sini baru nota dari Isi form, Upload Excel, dan rincian saldo awal.</p>`;
 const bk=[['Belum jatuh tempo',x=>x.umur<=0],['1–30 hari',x=>x.umur>0&&x.umur<=30],['31–60 hari',x=>x.umur>30&&x.umur<=60],['> 60 hari',x=>x.umur>60]],T=inv.reduce((a,x)=>a+x.sisa,0),beda=R(saldo-T);
 return `<div class="grid g4" style="margin-bottom:14px">${bk.map(([n,f],i)=>{const v=inv.filter(f).reduce((a,x)=>a+x.sisa,0);return `<div class="cmp"><div><small class="hint">${n}</small><b style="color:${i===3&&v?'var(--red)':'inherit'}">${rps(v)}</b></div></div>`}).join('')}</div>
 ${tbl(['Nota','Lawan','Tanggal','Jatuh tempo','>Tagihan','>Dibayar','>Sisa','Status','Umur'],inv.map(x=>`<tr><td><b>${esc(x.no)}</b></td><td>${esc(x.mitra)}</td><td>${fds(x.tgl)}</td><td>${fds(x.due)}</td><td class="r">${rp(x.total)}</td><td class="r">${x.paid?rp(x.paid):'–'}</td><td class="r"><b>${rp(x.sisa)}</b></td><td>${pill(...invStat(x))}</td><td>${x.umur>0?pill('lewat '+x.umur+' hari',x.umur>60?'p-bad':'p-warn'):pill('lancar','p-ok')}</td></tr>`),'stack')}
 <p class="hint">Total nota ${rp(T)}, saldo buku besar ${ang(R(saldo))} ${Math.abs(beda)<1?pill('Cocok','p-ok'):pill('Tidak cocok','p-bad')}${Math.abs(beda)<1?'':` Selisih ${ang(beda)} berasal dari jurnal atau saldo awal yang tidak punya nota.`}</p>`}

PG.umur=()=>{const e=E(),t=tabv('um',ARR),O=pilihan(t,e),k=O.some(([a])=>a===ST.pnA)?ST.pnA:'usaha',H=hitung(t,k,e),saldo=(t==='Piutang'?1:-1)*[...H.akun].reduce((s,a)=>s+(e.bal[a]||0),0),rinci=ST.pnK?rincian(t,H,ST.pnK):null,ok=Math.abs(H.total-saldo)<1;
 return ph('Laporan & review','Umur piutang & utang','Sisa per pelanggan dan pemasok dari semua jurnal, sampai '+fd(e.cut)+'.')+`<div class="card">${tabs('um',ARR)}
 ${rinci||`${O.length>1?`<label class="form" style="margin-bottom:12px"><span class="hint">Jenis ${t.toLowerCase()}</span><select id="pnAkun">${O.map(([a,l])=>`<option value="${a}"${a===k?' selected':''}>${esc(l)}</option>`).join('')}</select></label>`:''}${daftar(t,H)}
 <p class="hint">Total ${ang(R(H.total))}, saldo buku besar ${ang(R(saldo))} ${ok?pill('Cocok','p-ok'):pill('Tidak cocok','p-bad')}${H.lunas?` ${H.lunas} nama lain sudah lunas.`:''} Klik nama untuk melihat transaksinya.</p>`}</div>
 ${!rinci&&k==='usaha'?`<div class="card" style="margin-top:16px"><h3>Umur per nota</h3>${perNota(t,nota(t,e),saldo)}</div>`:''}`};
/* panel kontrol di beranda */
window.__puCek=()=>{const e=E(),n=ARR.reduce((s,t)=>{const H=hitung(t,'usaha',e);return s+H.minus.length+(H.tanpa?1:0)},0);return n?`<a href="#umur">${pill(n+' perlu dicek','p-warn')}</a>`:pill('OK','p-ok')};

/* daftar per nama, atau transaksi satu nama bila sedang dibuka */
window.__umUnduh=()=>{const e=E(),t=tabv('um',ARR),O=pilihan(t,e),k=O.some(([a])=>a===ST.pnA)?ST.pnA:'usaha',H=hitung(t,k,e),akun=O.find(o=>o[0]===k)[1],periode='Per '+fd(e.cut),q=ST.pnK&&H.semua.find(x=>(x.key||'-')===ST.pnK);
 if(q){let s=0;return {nama:t+' per nama',judul:akun+' '+(q.nama||JN),berkas:t+' '+(q.nama||JN),periode,kolom:[{t:'Tanggal',p:1},{t:'Voucher',p:1},{t:'Keterangan'},{t:'Bertambah',r:1},{t:'Berkurang',r:1},{t:'Sisa',r:1}],baris:[...q.baris.slice().sort((a,b)=>a.tgl<b.tgl?-1:a.tgl>b.tgl?1:0).map(b=>{s+=b.v;return {s:[fds(b.tgl),b.vch,b.ket,b.v>0?R(b.v):'',b.v<0?R(-b.v):'',R(s)]}}),{g:'tot',s:['','','Jumlah',R(q.tambah),R(q.kurang),R(q.sisa)]}]}}
 const J=f=>R(H.daftar.reduce((s,o)=>s+o[f],0));
 return {nama:t+' per nama',judul:'Daftar '+akun+' per Nama',berkas:t+' per nama',periode,kosong:!H.daftar.length,kolom:[{t:t==='Piutang'?'Pelanggan':'Pemasok'},{t:'Bertambah',r:1},{t:'Berkurang',r:1},{t:'Sisa',r:1}],baris:[...H.daftar.map(o=>({s:[o.nama||JN,R(o.tambah),R(o.kurang),R(o.sisa)]})),{g:'tot',s:['Jumlah',J('tambah'),J('kurang'),J('sisa')]}]}};
V.addEventListener('click',ev=>{if(ev.target.closest('[data-tab="um"]')){ST.pnK=null;ST.pnA='usaha';return}
 const b=ev.target.closest('[data-pnb]');if(b){ST.pnK=null;rerender();return}
 const r=ev.target.closest('[data-pn]');if(r){ST.pnK=r.dataset.pn;rerender();scrollTo(0,0)}},true);
V.addEventListener('change',ev=>{if(ev.target.id==='pnAkun'){ST.pnA=ev.target.value;ST.pnK=null;rerender()}});
addEventListener('hashchange',()=>{ST.pnK=null});
const css=document.createElement('style');css.textContent='.pnNama{background:none;border:0;padding:0;font:inherit;font-weight:600;color:var(--blue,#2563eb);cursor:pointer;text-align:left}.pnNama:hover{text-decoration:underline}';document.head.appendChild(css);
})();
