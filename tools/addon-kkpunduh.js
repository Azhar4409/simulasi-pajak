/* ===== Unduh KKP ke Excel: satu berkas untuk satu masa (semua pajak) atau setahun. Isinya dibaca dari layar KKP, jadi angkanya sama. Berkas dibuat di web/excel-kertas.js ===== */
(()=>{
const X=window.ExcelKertas,HAL=[['kkp-ppn','PPN'],['kkp-21','PPh 21'],['kkp-23','PPh 23'],['kkp-42','PPh 4(2)']],pkp=()=>SS().setup.pkp!==false;
const rapi=s=>s.replace(/\u00a0/g,' ').split('\n').map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n');
/* Di tabel per bulan, tebal hanya menandai masa yang sedang dipilih di layar, jadi tidak ikut ke Excel. */
/* tautan dan tombol tidak berguna di Excel: kalimat yang memuat ajakan membuka menu dibuang */
function baca(html){const t=document.createElement('template');t.innerHTML=html;const D=t.content;
 D.querySelectorAll('button').forEach(b=>b.classList.contains('kkB')?b.replaceWith(b.textContent):b.remove());
 D.querySelectorAll('small a').forEach(a=>a.remove());D.querySelectorAll('p a').forEach(a=>{a.textContent='\u0001'+a.textContent});
 D.querySelectorAll('td .pill,.kkG .pill').forEach(p=>{if(p.parentElement.textContent.trim()!==p.textContent.trim())p.textContent=' ('+p.textContent.trim()+')'});D.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));return D}
const kalimat=s=>rapi(s).split(/(?<=\.)\s+/).filter(z=>!z.includes('\u0001')).join(' ');
function sel(c){const v=rapi(c.textContent),n=c.colSpan||1,r=c.classList.contains('r'),d=/^(\d\d)\/(\d\d)\/(\d{4})$/.exec(v);
 if(r&&/^\(?[\d.]+\)?$/.test(v))return {v:(v[0]==='('?-1:1)*Number(v.replace(/\D/g,'')),k:'angka',n};
 if(d)return {v:Math.round(Date.UTC(+d[3],d[2]-1,+d[1])/864e5)+25569,k:'tanggal',n};
 if(/^\d+(,\d+)?%$/.test(v))return {v:Math.round(Number(v.slice(0,-1).replace(',','.'))*1e4)/1e6,k:'persen',n};
 return {v:v==='–'?'':v,k:r&&(v==='–'||!v)?'angka':'teks',n}}
const bacaTabel=T=>({kepala:[...T.querySelectorAll('thead th')].map(h=>rapi(h.textContent)),baris:[...T.querySelectorAll('tbody tr')].map(tr=>({g:T.closest('#kkTahun')?tr.classList.contains('tot')?'tot':'':tr.classList.contains('kkG')?'hd':['hd','sub','tot'].find(g=>tr.classList.contains(g))||'',sel:[...tr.cells].map(sel)}))});

function lembar(nama,html,periode,pilih){const D=baca(html),s=SS().setup,B=[],kosong=()=>B.push({sel:[]}),satu=(v,g)=>B.push({sel:[{v,g}],penuh:1}),pasangan=(a,b)=>B.push({sel:[{v:a,g:'label'},{v:b,g:'ket'}],nilai:1});let K=4;
 satu(s.nama||'Perusahaan','judul');satu(rapi((D.querySelector('h1')||{textContent:nama}).textContent)+', '+periode,'sub');
 if(s.npwp)pasangan('NPWP',String(s.npwp));pasangan('Dihitung sampai',fd(POS));pasangan('Diunduh',fd(SIM.HARI));
 [...D.querySelectorAll('.card')].filter(c=>!c.matches('.kpi')&&(!pilih||c.matches(pilih))).forEach(c=>{kosong();const h=c.querySelector('h3');if(h){const p=h.querySelector('.pill');if(p)p.textContent=' ('+p.textContent.trim()+')';satu(rapi(h.textContent),'sub')}
  c.querySelectorAll('.rows>div,table,p,h4').forEach(e=>{if(e.matches('.rows>div'))pasangan(rapi(e.children[0].textContent),rapi(e.children[1].textContent).replace(/\n/g,'; '));
   else if(e.matches('h4'))satu(rapi(e.textContent),'label');else if(e.matches('p')){const t=kalimat(e.textContent);if(t)satu(t,'ket')}
   else{const T=bacaTabel(e);K=Math.max(K,T.kepala.length);B.push(...X.tabel(T,B.length+1))}})});
 kosong();B.push({sel:[{v:'Disusun oleh',g:'label'},null,{v:'Direviu oleh',g:'label'}]},{sel:[]},{sel:[]},{sel:[{v:'',g:'tandatangan'},null,{v:'',g:'tandatangan'}]},{sel:[{v:'Nama dan tanggal',g:'ket'},null,{v:'Nama dan tanggal',g:'ket'}]});
 const lebar=Array.from({length:K},(_,c)=>{let w=c?13:20;B.forEach(b=>{const x=b.sel[c];if(!x||b.penuh||b.nilai||b.gabung&&c>=b.gabung[0]&&c<=b.gabung[1]||x.v==null)return;const n=typeof x.v==='number'?/^(tanggal|persen)$/.test(x.g)?11:Math.round(Math.abs(x.v)).toLocaleString('id-ID').length+4:x.g==='kepala'?Math.max(...x.v.split(' ').map(t=>t.length))+3:Math.max(...String(x.v).split('\n').map(t=>t.length))*1.05+2;w=Math.max(w,Math.min(c?32:44,Math.ceil(n)))});return w});
 B.forEach(b=>{if(b.penuh)b.gabung=[0,K-1];if(b.nilai)b.gabung=[1,K-1]});return {nama,lebar,baris:B}}

/* m = nomor masa, atau 0 untuk gabungan (Januari s.d. masa yang dipilih; di halaman PPh Badan s.d. bulan terakhir). Pilihan di layar dikembalikan seperti semula */
const akhir=()=>{const s=document.getElementById('kkMasa');return s&&/^sd/.test(s.value)?+s.value.slice(2):ST.per},teksG=()=>{const a=Math.min(SIM.masaPertama(),ST.per);return 'Masa '+(a<akhir()?BLNL[a-1]+' s.d. ':'')+BLNL[akhir()-1]+' '+Y};
function susun(m){const dulu=['km','kkT','kkS','kkX'].map(k=>[k,ST[k]]),L=[],H=HAL.filter(h=>h[0]!=='kkp-ppn'||pkp());
 try{ST.kkS=1;ST.kkX=1;ST.kkT=m?0:akhir();if(m)ST.km=m;const per=m?'Masa '+BLNL[m-1]+' '+Y:teksG();L.push(lembar('Ringkasan',PG['kkp-semua'](),per));
  H.forEach(([k,n])=>L.push(lembar(n,PG[k](),per)));if(!m&&akhir()===ST.per)L.push(lembar('PPh Badan',PG['kkp-badan'](),per))}
 finally{dulu.forEach(([k,v])=>{if(v===undefined)delete ST[k];else ST[k]=v})}return L}
const masaKini=()=>{const s=document.getElementById('kkMasa');return s&&/^\d/.test(s.value)?+s.value:0};
async function unduh(b){const m=masaKini(),t=b.textContent;b.disabled=true;b.textContent='Menyiapkan…';
 try{const nama=['KKP',SS().setup.nama||'',m?BLNL[m-1]+' '+Y:teksG().replace('Masa ','')].join(' ').replace(/[^\w.-]+/g,' ').trim();await window.__glPetak.saveFile(nama+'.xlsx',X.buat(susun(m)),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
 catch(e){toast('Excel gagal: '+e.message)}finally{b.disabled=false;b.textContent=t}}
['buku-vs-coretax','kkp-semua',...HAL.map(h=>h[0]),'kkp-badan'].forEach(k=>{const lama=PG[k];PG[k]=()=>lama().replace(/^(<div class="ph"><div>[\s\S]*?<\/div>)(<div class="acts">)?/,(_,a,b)=>a+'<div class="acts"><button type="button" class="btn o" data-kku>'+(k==='kkp-badan'?'Unduh KKP setahun':'Unduh KKP (Excel)')+'</button>'+(b?'':'</div>'))});
V.addEventListener('click',e=>{const b=e.target.closest('[data-kku]');if(b)unduh(b)});
window.__kkpExcel=susun;
})();
