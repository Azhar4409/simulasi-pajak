/* ===== Buku besar & neraca saldo menurut akun klien. Pembagiannya di web/buku-klien.js; layar akun aplikasi tetap ada ===== */
(()=>{
const lama=PG['buku-besar'],ARR=['Neraca saldo','Buku besar','Akun bersama'];
const ada=()=>{const K=SS().coaKlien||{},M=SS().glMap||{};return Object.keys(K).some(k=>!K[k].x&&M[k])};
const klien=()=>ada()&&ST.bkMode!=='app';
const hitung=()=>{const S=SS(),e=E();return BukuKlien.susun({J:e.J,ds:e.ds,coa:S.coaKlien,map:S.glMap,saKlien:S.saKlien})};
const nmK=k=>((SS().coaKlien||{})[k]||{}).n||'';
const label=o=>o.klien?o.kode+' '+(o.nama||nmK(o.kode)):an(o.kode);
const co=a=>{const {t,c}=window.__mapSt(a);return c?t+' '+c[1]:''};
const ang=v=>Math.abs(v)<.5?'':v<0?'('+rp(-v)+')':rp(v);
const pilihMode=()=>ada()?`<div class="chips" style="margin-bottom:12px" role="group" aria-label="Tampilan akun">${[['klien','Akun klien'],['app','Akun aplikasi']].map(([k,l])=>`<button type="button" class="chip${(klien()?'klien':'app')===k?' on':''}" data-bk="mode" data-v="${k}">${l}</button>`).join('')}</div>`:'';
const bolehPindah=()=>['transaction:update','transaction:approve','transaction:post'].every(p=>CoreLS.boleh(p));
const asli=x=>x&&typeof x==='object'&&!x.auto?SS().docs.find(d=>d.id===x.id):null;

function neraca(H){const L=H.akun.filter(o=>Math.abs(o.saldo)>=.5||Math.abs(o.jp)>=.5||Math.abs(o.sebelum)>=.5),D=L.reduce((s,o)=>s+Math.max(o.saldo,0),0),K=L.reduce((s,o)=>s+Math.max(-o.saldo,0),0);
 const app=L.filter(o=>!o.klien).length;
 return (L.length?tbl(['Akun klien','COA Coretax','>Sebelum penyesuaian','>Penyesuaian','>Setelah'],L.map(o=>`<tr data-bk="akun" data-v="${esc(o.id)}" style="cursor:pointer"><td>${o.klien?`<b>${esc(o.kode)}</b> ${esc(o.nama||nmK(o.kode))}`:`${esc(an(o.kode))} ${pill('akun aplikasi','p-mute')}`}</td><td><small>${o.app.map(a=>esc(co(a))).join('<br>')}</small></td><td class="r">${ang(o.sebelum)}</td><td class="r">${ang(o.jp)}</td><td class="r">${ang(o.saldo)}</td></tr>`).concat([`<tr class="tot"><td colspan="4">Total debit ${rp(D)} · kredit ${rp(K)}</td><td class="r">${Math.abs(D-K)<1?pill('Seimbang','p-ok'):pill('Selisih '+rp(D-K),'p-bad')}</td></tr>`])):'<p class="hint">Belum ada jurnal di periode ini.</p>')+
 `<div class="acts" style="margin-top:12px;justify-content:flex-start"><button type="button" class="btn s o" data-bk="unduh">Unduh neraca saldo (CSV)</button></div><p class="hint">Debit positif, kredit dalam kurung. Klik akun untuk membuka buku besarnya.${app?' '+app+' akun bertanda "akun aplikasi" belum punya pasangan di <a href="#coa-klien">COA Klien</a>.':''}</p>`}

function buku(H){const L=H.akun.filter(o=>o.klien||Math.abs(o.saldo)>=.5||o.n);
 /* dari halaman lain, tautan buku besar membawa akun aplikasi */
 if(ST.acc&&ST.acc!==ST.bkDari){ST.bkDari=ST.acc;const u=H.utama(ST.acc);ST.bkAk=u?'K'+u:'A'+ST.acc}
 const o=L.find(z=>z.id===ST.bkAk)||L.find(z=>z.n)||L[0];if(!o)return '<p class="hint">Belum ada akun.</p>';
 let s=0;const izin=bolehPindah(),R_=H.baris.filter(b=>b.id===o.id),MAX=300;
 const rows=R_.map(b=>{s+=b.d-b.k;const G=H.kelompok[b.app]||[],d=o.klien&&G.length>1&&izin?asli(b.src):null,bisa=d&&!locked(d.tgl);
  return `<tr${b.vch==='SA'?'':` data-tlv="${esc(b.vch)}"`}><td>${fds(b.tgl)}</td><td><b>${esc(b.vch)}</b></td><td>${esc(b.ket)}</td><td class="r">${b.d?rp(b.d):''}</td><td class="r">${b.k?rp(b.k):''}</td><td class="r">${ang(s)||'0'}</td>${o.bersama=o.bersama||G.length>1,''}<td>${bisa?`<select data-bkp="${d.id}" data-a="${b.app}" data-dari="${esc(o.kode)}" data-bagi="${b.bagi?1:''}" aria-label="Pindahkan ke akun klien lain">${opt(G.map(k=>[k,k+' '+nmK(k)]).concat(G.includes(o.kode)?[]:[[o.kode,label(o)]]),o.kode)}</select>`:''}</td></tr>`});
 const kolom=['Tanggal','Voucher','Keterangan','>Debit','>Kredit','>Saldo'],isi=rows.slice(-MAX).map(r=>o.bersama?r:r.replace(/<td><\/td><\/tr>$/,'</tr>'));
 return `<label class="form" style="margin-bottom:10px"><span class="hint">Akun</span><select id="bkAcc">${L.map(z=>`<option value="${esc(z.id)}"${z.id===o.id?' selected':''}>${esc(label(z))}</option>`).join('')}</select></label>
 <p class="hint">COA Coretax: ${o.app.map(a=>esc(co(a))).join(', ')||'–'}</p>${rows.length?tbl(o.bersama?[...kolom,'Akun klien']:kolom,isi,'stack'):'<p class="hint">Belum ada jurnal di akun ini.</p>'}${rows.length>MAX?`<p class="hint">Menampilkan ${MAX} baris terakhir dari ${rows.length}.</p>`:''}
 ${o.bersama?'<p class="hint">Akun ini berbagi satu akun Coretax dengan akun klien lain. Kalau transaksi salah tempat, pilih akun yang benar di kolom terakhir. Laporan dan pajak tidak berubah.</p>':''}`}

/* akun klien yang berbagi satu akun aplikasi: akun utama untuk transaksi dari form, dan pembagian saldo awal */
const awalApp=()=>{const o={};E().J.forEach(j=>{if(j.vch==='SA')o[j.a]=(o[j.a]||0)+j.d-j.k});return o};
const bolehAwal=()=>CoreLS.boleh('opening-balance:update')&&!SS().setup.saKunci;
function bersama(H){const S=SS(),G=Object.entries(H.kelompok).filter(([,L])=>L.length>1).sort((p,q)=>p[0]<q[0]?-1:1),A=awalApp(),W=S.saKlien||{},bu=CoreLS.boleh('master:manage'),ba=bolehAwal();
 if(!G.length)return '<p class="hint">Setiap akun klien punya akun Coretax sendiri, jadi tidak ada yang perlu dibagi.</p>';
 return `<p class="hint" style="margin-top:0">Akun klien di bawah ini berbagi satu akun Coretax. <b>Akun utama</b> menerima transaksi dari form dan sisa saldo awal yang tidak dibagi. Transaksi dari Upload GL tetap di akun klien aslinya.</p><form id="fBk" onsubmit="return false">${G.map(([a,L])=>{const t=A[a]||0,sg=t<0||(!t&&/^[23]/.test(a))?-1:1,sisa=t-L.slice(1).reduce((s,k)=>s+(+W[k]||0),0),nrc=/^[123]/.test(a);
  return `<h4 style="margin:18px 0 6px">${esc(co(a)||an(a))}${nrc?` <span class="hint">saldo awal ${rp(t*sg)}</span>`:''}</h4>${tbl(['Akun klien','Akun utama',...(nrc?['>Saldo awal (Rp)']:[])],L.map((k,i)=>`<tr><td><b>${esc(k)}</b> ${esc(nmK(k))}</td><td><input type="radio" name="u_${a}" value="${esc(k)}"${i?'':' checked'}${bu?'':' disabled'} aria-label="Jadikan ${esc(k)} akun utama"></td>${nrc?`<td class="r">${i?`<input type="number" step="any" data-bks="${esc(k)}" data-sg="${sg}" value="${+W[k]?W[k]*sg:''}" style="max-width:180px;text-align:right"${ba?'':' disabled'} aria-label="Saldo awal ${esc(k)}">`:`${rp(sisa*sg)}<br><small class="hint">sisanya</small>`}</td>`:''}</tr>`))}`}).join('')}
 ${bu||ba?'<div class="acts" style="margin-top:12px"><button type="button" class="btn" data-bk="simpan">Simpan pembagian</button></div>':''}</form>${S.setup.saKunci?'<p class="hint">Saldo awal sudah dikunci atau berasal dari saldo akhir tahun lalu, jadi pembagiannya tidak bisa diubah di sini.</p>':''}`}

function simpan(){const S=SS(),f=document.getElementById('fBk'),K=S.coaKlien,H=hitung();let ganti=false;
 if(CoreLS.boleh('master:manage'))Object.entries(H.kelompok).filter(([,L])=>L.length>1).forEach(([a,L])=>{const r=f.querySelector(`input[name="u_${a}"]:checked`);if(!r||r.value===L[0])return;L.forEach(k=>{delete K[k].u});K[r.value].u=1;ganti=true});
 if(bolehAwal()){const W={...(S.saKlien||{})},utama=new Set(Object.values(BukuKlien.kelompok(K,S.glMap)).map(L=>L[0]));
  f.querySelectorAll('[data-bks]').forEach(i=>{const v=(+i.value||0)*+i.dataset.sg;if(v)W[i.dataset.bks]=v;else delete W[i.dataset.bks]});
  /* akun utama selalu menampung sisa, jadi nilainya tidak disimpan */
  utama.forEach(k=>delete W[k]);S.saKlien=W}
 logAct('Membagi akun klien yang berbagi akun Coretax',ganti?'Akun utama dan saldo awal':'Saldo awal');SIM.commit();toast('Pembagian disimpan');rerender()}

function unduh(){const q=s=>{const t=String(s);return /[;"\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t},L=hitung().akun.filter(o=>Math.abs(o.saldo)>=.5);
 window.__glPetak.saveFile('Neraca_saldo_klien_'+E().cut+'.csv','\uFEFF'+[['Kode Akun','Nama Akun','Debit','Kredit','COA Coretax'],...L.map(o=>[o.kode,o.klien?o.nama||nmK(o.kode):COA[o.kode][0],o.saldo>0?Math.round(o.saldo):'',o.saldo<0?Math.round(-o.saldo):'',o.app.map(co).join(' / ')])].map(r=>r.map(q).join(';')).join('\r\n'),'text/csv')}

window.__bkUnduh=()=>{if(!klien())return null;const H=hitung(),L=H.akun.filter(o=>o.klien||Math.abs(o.saldo)>=.5||o.n),o=L.find(z=>z.id===ST.bkAk)||L.find(z=>z.n)||L[0];
 return {pilih:o&&o.kode,akun:L.map(z=>({kode:z.kode,nama:z.klien?z.nama||nmK(z.kode):COA[z.kode][0],saldo:z.saldo,baris:H.baris.filter(b=>b.id===z.id)}))}};

PG['buku-besar']=()=>{if(!klien()){if(!['Neraca saldo','Buku besar'].includes(tabv('bb',ARR)))ST.tab.bb=ARR[0];const h=lama();return ada()?h.replace('<div class="card">',m=>pilihMode()+m):h}
 if(!ARR.includes(tabv('bb',ARR)))ST.tab.bb=ARR[0];
 const H=hitung(),t=tabv('bb',ARR);
 return ph('Laporan & review','Buku besar & neraca saldo','Memakai kode dan nama akun klien. Jurnalnya sama dengan buku aplikasi, jadi totalnya juga sama.')+pilihMode()+`<div class="card">${tabs('bb',ARR)}${t==='Buku besar'?buku(H):t==='Akun bersama'?bersama(H):neraca(H)}</div>`};

V.addEventListener('click',e=>{if(e.target.closest('select[data-bkp]')){e.stopPropagation();return}
 const b=e.target.closest('[data-bk]');if(!b)return;const a=b.dataset.bk;
 if(a==='mode'){ST.bkMode=b.dataset.v;rerender()}
 if(a==='akun'){ST.bkAk=b.dataset.v;ST.bkDari=ST.acc;ST.tab.bb='Buku besar';rerender()}
 if(a==='simpan')simpan();if(a==='unduh')unduh()},true);
V.addEventListener('change',e=>{const t=e.target;if(t.id==='bkAcc'){ST.bkAk=t.value;ST.bkDari=ST.acc;rerender();return}
 if(!t.dataset||!t.dataset.bkp)return;const S=SS(),d=S.docs.find(x=>String(x.id)===t.dataset.bkp),a=t.dataset.a,x=docs.find(z=>d&&z.id===d.id);
 if(!d||!x||locked(d.tgl)||!bolehPindah()){toast(d&&locked(d.tgl)?lockMsg():'Transaksi ini tidak bisa dipindah');rerender();return}
 const total=x.J.filter(j=>j.a===a).reduce((s,j)=>s+j.d-j.k,0);
 d.kl=BukuKlien.pindah(d.kl,{a,dari:t.dataset.dari,ke:t.value,total,bagi:!!t.dataset.bagi});
 logAct('Memindahkan ke akun klien lain',(x.vch||d.no||'')+' · '+t.dataset.dari+' → '+t.value);SIM.commit();toast('Dipindah ke '+t.value+' '+nmK(t.value));rerender()});
})();
