/* ===== Persediaan bahan (manufaktur) =====
   Golongan barang diatur di Master data > Barang. Hitungannya ada di mesin (GOL_BRG, tutupStok); di sini hanya layarnya. */
(()=>{
const NM={'1401-01':'Barang dagangan / barang jadi'};Object.values(GOL_BRG).forEach(g=>{NM[g[0]]=g[2]});
V.addEventListener('change',e=>{const t=e.target;if(!t.dataset||t.dataset.gol==null)return;const b=SS().barang[+t.dataset.gol];if(!b)return;
 try{CoreLS.harus('master:manage')}catch(x){toast(x.message);rerender();return}
 if(t.value)b.gol=t.value;else delete b.gol;syncPers();const nm=OPT_GOL().find(g=>g[0]===t.value)[1];logAct('Mengubah golongan barang',b.n+' · '+nm);SIM.commit();toast(b.n+': '+nm);rerender()});
const _ps=PG.persediaan;PG.persediaan=()=>{const h=_ps(),e=E(),bahan=BRG.filter(b=>b.gol);if(!bahan.length)return h;
 if(e.fifo)return h.replace('<form class="card" data-sf="opname"',m=>'<p class="note" style="margin-top:16px">Golongan bahan baru dipakai pada metode periodik. Di metode ini semua barang masih masuk ke Persediaan Barang Dagangan (1401-01).</p>'+m);
 const op=e.op,belum=bahan.filter(b=>{const i=e.items.find(z=>z.n===b.n);return i&&i.fisik==null&&(i.awal||i.beli)});
 const G=e.gol.filter(g=>g.awal||g.beli||g.akhir),jml=k=>G.reduce((s,g)=>s+g[k],0);
 const kartu=`<div class="card" style="margin-top:16px"><h3>Persediaan per golongan <span class="m">s.d. ${cutTxt()}</span></h3>${tbl(['Golongan','>Persediaan awal','>Pembelian bersih','>Persediaan akhir','>Terpakai / terjual'],G.map(g=>`<tr><td><b>${esc(NM[g.a])}</b><br><small class="hint">${g.a}</small></td><td class="r">${rp(g.awal)}</td><td class="r">${rp(g.beli)}</td><td class="r">${rp(g.akhir)}</td><td class="r"><b>${rp(g.awal+g.beli-g.akhir)}</b></td></tr>`).concat(G.length>1?[`<tr class="tot"><td>Total</td><td class="r">${rp(jml('awal'))}</td><td class="r">${rp(jml('beli'))}</td><td class="r">${rp(jml('akhir'))}</td><td class="r">${rp(jml('awal')+jml('beli')-jml('akhir'))}</td></tr>`]:[]),'stack')}
 ${belum.length?`<p class="note"><b>${belum.length} bahan belum dihitung fisiknya</b> (${belum.slice(0,3).map(b=>esc(b.n)).join(', ')}${belum.length>3?', …':''}). Pemakaian produksi baru terbaca dari stok opname, jadi sekarang bahan ini dianggap masih utuh dan laba terlihat terlalu besar. Isi kolom Fisik di bawah.</p>`:''}</div>`;
 return h.replace('<form class="card" data-sf="opname"',m=>kartu+m)};
/* akun pembelian dan golongan barang harus sejalan, supaya HPP bahan dan barang dagangan tidak tertukar */
if(window.__RULES)window.__RULES.push(['gol-brg','Jenis & golongan barang tidak sama','Pembelian memakai akun bahan tetapi barangnya bukan bahan, atau sebaliknya','warn']);
const _rj=window.__revJenis;window.__revJenis=(x,add,live)=>{if(x.jenis==='Pembelian'&&x.lines&&!/^(FIFO|Average)$/.test(SS().setup.metode)){const bhn=/^5022/.test(akBeli(x)),L=x.lines.filter(l=>BRG.some(b=>b.n===l.brg)&&isBahan(l.brg)!==bhn);
  if(L.length)add('gol-brg',[...new Set(L.map(l=>l.brg))].join(', ')+(bhn?': dibeli sebagai bahan, tetapi golongannya di Master data masih barang dagangan':': golongannya bahan, tetapi dicatat di '+an('5001-01')+'. Klik Ubah lalu pilih jenis bahan'))}
 return _rj?_rj(x,add,live):undefined};
})();
