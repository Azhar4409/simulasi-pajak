/* ===== Layar yang di desain masih contoh, di aplikasi memakai data dan layanan nyata ===== */
(()=>{
/* ---------- Asisten pajak AI ---------- */
const CHAT=[];let sibuk=false;
PG.asisten=()=>{const siap=CoreAI.siap();
 return ph('Analisis','Asisten pajak AI','Tanya jawab berdasarkan koleksi aturan pajak dan data perusahaan ini.')+
 `<div class="card chat">${siap?'':'<p class="note" style="margin-top:0">AI belum aktif. Jalankan aplikasi lewat server.js dan isi GEMINI_API_KEY atau OPENROUTER_API_KEY di file .env.</p>'}
 ${CHAT.length?'':'<p class="hint" style="margin-top:0">Contoh: Penjualan beras ke pembeli umum perlu dibuatkan faktur tidak?</p>'}
 ${CHAT.map(c=>c.r==='u'?`<div class="q">${esc(c.t)}</div>`:`<div class="a"><span style="white-space:pre-wrap">${esc(c.t)}</span>${c.k?`<cite>${esc(c.k)}</cite>`:''}</div>`).join('')}
 <form id="aiForm" class="form" style="grid-template-columns:minmax(0,1fr) auto;margin-top:12px"><label><span class="hint">Pertanyaan</span><input id="aiQ" maxlength="2000" autocomplete="off" placeholder="Tulis pertanyaan pajak…"${siap&&!sibuk?'':' disabled'}></label><div style="align-self:end"><button class="btn" type="submit"${siap&&!sibuk?'':' disabled'}>${sibuk?'Menjawab…':'Kirim'}</button></div></form>
 <p class="hint">Pertanyaan dan ringkasan angka perusahaan dikirim ke penyedia AI (Gemini atau OpenRouter). Jawaban AI bukan nasihat resmi. Periksa ulang dengan aturan terbaru.</p></div>`};
V.addEventListener('submit',async e=>{if(e.target.id!=='aiForm')return;e.preventDefault();const q=document.getElementById('aiQ').value.trim();if(!q||sibuk)return;
 const S=SS(),L=E().L,p0=S.pid;CHAT.push({r:'u',t:q});sibuk=true;rerender();
 const sys=`Anda asisten pajak Indonesia untuk aplikasi pembukuan. Jawab HANYA berdasarkan KUMPULAN ATURAN berikut. DILARANG mengarang nomor pasal, UU, PP, PMK, atau PER di luar daftar. Sebut nomor aturan dalam kurung siku, misalnya [2]. Bila tidak ada dasarnya, tulis "NEEDS_REVIEW" dan jelaskan apa yang perlu dicek. Jawab ringkas dalam bahasa Indonesia tanpa markdown.
KUMPULAN ATURAN:
${ATURAN_PAJAK.map(a=>`[${a.id}] ${a.a} (berlaku ${a.b}): ${a.isi}`).join('\n')}
Data perusahaan ${Y} s.d. ${POS}: PKP ${S.setup.pkp===false?'tidak':'ya'}, bentuk ${S.setup.bentuk||'-'}, penjualan bersih Rp${rp(L.pj)}, laba sebelum pajak Rp${rp(L.laba)}, ${docs.length} transaksi disetujui.`;
 let j;try{j=await CoreAI.tanya(sys,CHAT.slice(-8).map(c=>({role:c.r==='u'?'user':'assistant',content:c.t})),ATURAN_PAJAK)}catch(err){j={t:'Gagal menjawab: '+err.message}}
 sibuk=false;if(SS().pid===p0)CHAT.push({r:'a',...j});if(cur()==='asisten'){rerender();const i=document.getElementById('aiQ');if(i)i.focus()}});
/* percakapan milik perusahaan sebelumnya tidak terbawa */
const _ubah=window.__prUbah;let pid=SS().pid;window.__prUbah=()=>{if(SS().pid!==pid){pid=SS().pid;CHAT.length=0}_ubah()};

/* ---------- Pengaturan: akun, akses, AI, cadangan ---------- */
let akses=null;
const muatAkses=async()=>{const p=SS().pid;if(!CoreLS.boleh('users:manage')||(akses&&akses.pid===p))return;akses={pid:p,L:[]};try{const L=await CoreLS.pengguna(p);akses={pid:p,L}}catch(e){akses={pid:p,L:[],err:e.message}}if(cur()==='pengaturan')rerender()};
PG.pengaturan=()=>{muatAkses();const a=CoreLS.akun,A=akses&&akses.pid===SS().pid?akses:{L:[]};
 return ph('Pengaturan','Pengaturan','Akun yang sedang masuk, siapa saja yang boleh membuka perusahaan ini, dan layanan AI.')+
 `<div class="grid g2"><div class="card"><h3>Akun ini</h3><div class="rows"><div><span>Nama</span><b>${esc(a.nama)}</b></div><div><span>Peran</span><b>${esc(a.label)}</b></div><div><span>Menyetujui transaksi</span><b>${CoreLS.boleh('transaction:approve')?'Boleh':'Tidak'}</b></div><div><span>Mengunci periode</span><b>${CoreLS.boleh('period:lock')?'Boleh':'Tidak'}</b></div></div></div>
 <div class="card"><h3>Asisten & baca nota AI</h3><p class="hint" style="margin-top:0">${CoreAI.siap()?pill('Aktif','p-ok')+' Kunci AI dibaca dari server (.env).':pill('Belum aktif','p-warn')+' Jalankan server.js dan isi kunci AI di .env.'}</p></div></div>
 ${CoreLS.boleh('users:manage')?`<div class="card" style="margin-top:16px"><h3>Akses ke ${esc(SS().setup.nama)}</h3><p class="hint" style="margin-top:0">Akun yang dicentang bisa membuka perusahaan ini sesuai perannya.</p>${A.err?`<p class="note">${esc(A.err)}</p>`:tbl(['Akses','Nama','Nama masuk','Peran'],A.L.map(u=>`<tr><td><input type="checkbox" data-akses="${esc(u.id)}"${u.akses?' checked':''}${u.id===a.id?' disabled':''} aria-label="Akses ${esc(u.nama)}"></td><td><b>${esc(u.nama)}</b></td><td>${esc(u.username)}</td><td>${esc(CoreLS.namaPeran(u.role))}</td></tr>`),'stack')}</div>`:''}
 ${CoreLS.boleh('data:backup')?`<div class="card" style="margin-top:16px"><h3>Cadangan semua perusahaan</h3><p class="hint" style="margin-top:0">Satu file berisi semua perusahaan yang bisa Anda buka. Cadangan per perusahaan ada di Data simulasi.</p><button class="btn o" type="button" data-sim="cadang-semua">Unduh cadangan lengkap</button>${CoreLS.boleh('data:restore')?`<label style="display:block;margin-top:14px"><span class="hint">Pulihkan dari cadangan lengkap (data yang ada di file mengganti data sekarang)</span><input type="file" id="pulihIn" accept=".json,application/json" style="max-width:100%"></label>`:''}</div>`:''}`};
V.addEventListener('change',async e=>{const t=e.target;
 if(t.dataset&&t.dataset.akses){t.disabled=true;try{await CoreLS.aturAkses(SS().pid,t.dataset.akses,t.checked);toast('Akses disimpan')}catch(x){toast(x.message)}akses=null;rerender();return}
 if(t.id==='pulihIn'){const f=t.files[0];if(!f)return;if(!confirm('Pulihkan semua perusahaan dari '+f.name+'? Data sekarang untuk perusahaan di file itu akan diganti.')){t.value='';return}try{await CoreLS.pulihkan(await f.text())}catch(x){toast('Gagal memulihkan: '+x.message);t.value=''}}});
ACT['cadang-semua']=async()=>{try{await saveFile('Cadangan_lengkap_pembukuan.json',new TextEncoder().encode(JSON.stringify(await CoreLS.cadangan())),'application/json')}catch(x){toast(x.message)}};

/* transaksi yang dicatat di tampilan lama tidak dipindah otomatis: beri tahu */
const _r=route;route=function(){_r();const n=CoreLS.lama(SS().pid);if(n&&cur()==='beranda')V.insertAdjacentHTML('afterbegin',`<p class="note" id="dataLama" style="margin-bottom:14px"><b>${n} transaksi ada di tampilan lama.</b> Belum dipindahkan ke tampilan ini. <a href="index-lama.html">Buka tampilan lama</a></p>`)};
})();
