/* Membangun tampilan aplikasi dari satu file HTML desain.
   Pakai:  node tools/build-ui.mjs ["nama file desain.html"]
   Hasil:  index.html, web/app.js, web/style.css (jangan diedit manual, ubah desainnya atau tambalan di bawah) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { yearText } from './teks-tahun.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = process.argv[2] || 'Simulasi web akuntansi dan pajak (2) (1).html';
const html = fs.readFileSync(path.resolve(ROOT, SOURCE), 'utf8').replace(/\r\n/g, '\n');

function between(text, start, end, from = 0) {
  const a = text.indexOf(start, from);
  const b = text.indexOf(end, a + start.length);
  if (a < 0 || b < 0) throw new Error(`Bagian tidak ditemukan: ${start}`);
  return { text: text.slice(a + start.length, b), start: a, end: b + end.length };
}

const css = between(html, '<style>', '</style>').text;
const labels = between(html, '<script>new MutationObserver', '</script>').text;
const bodyAt = html.indexOf('<body>') + '<body>'.length;
const script = between(html, '<script>', '</script>', bodyAt);
const shell = html.slice(bodyAt, script.start);

/* [keterangan, teks lama, teks baru]: teks lama wajib ada tepat satu kali */
const PATCHES = [
  ['penyimpanan ke core', 'const LS=(()=>{const M={};', 'const LS=window.CoreLS||(()=>{const M={};'],
  ['perusahaan baru dari profil core', 'const o=JSON.parse(LS.get(k));if(o&&o.v===1&&o.docs)return migrasiCoa(o)',
    'const o=JSON.parse(LS.get(k));if(o&&o.__baru){const s=emptyTotal();Object.assign(s.setup,o.__baru);s.pid=o.pid;return s}if(o&&o.v===1&&o.docs)return migrasiCoa(o)'],
  ['tolak simpan tanpa izin', 'return true}catch(e){gagalSimpan();return false}}', 'return true}catch(e){if(e&&e.izin)CoreLS.tolak(S.pid,e);else gagalSimpan();return false}}'],
  ['peran dari akun', "peran:()=>regBaca().peran==='kons'?'kons':'user'", 'peran:()=>CoreLS.akun.peran'],
  ['nama dari akun', "sebagai(){return this.peran()==='user'?S.user||'User':S.kons||'Konsultan'}", 'sebagai(){return CoreLS.akun.nama}'],
  ['izin tambah perusahaan', 'tambah(nama,isi,user,kons){', "tambah(nama,isi,user,kons,tahun){CoreLS.harus('company:create');"],
  ['tahun mulai perusahaan baru', "if(!isi)o.log=[{...o.log[0],a:'Membuat perusahaan',d:nama}];", "if(!isi){o.log=[{...o.log[0],a:'Membuat perusahaan',d:nama}];if(tahun)o.setup.saTgl=(tahun-1)+'-12-31'}"],
  ['tahun mulai perusahaan baru: isian', "${isian('prKons','Nama konsultan (boleh menyusul)','','mis. Sari')}<button", "${isian('prKons','Nama konsultan (boleh menyusul)','','mis. Sari')}<label>Mulai tahun buku<select id=\"prTahun\">${[0,1,2,3,4,5].map(n=>`<option>${new Date().getFullYear()-n}</option>`).join('')}</select></label><button"],
  ['tahun mulai perusahaan baru: simpan', "buka(()=>P.tambah(n,null,u,k),()=>", "const th=+document.getElementById('prTahun').value;buka(()=>{P.tambah(n,null,u,k,th);CoreLS.pilihTahun(SS().pid,th)},()=>"],
  ['izin hapus perusahaan', 'hapus(id){if(id===S.pid)', "hapus(id){CoreLS.harus(id==='contoh'?'transaction:reject':'company:delete');if(id===S.pid)"],
  ['hapus perusahaan di core', 'r.daftar=r.daftar.filter(p=>p.id!==id);regTulis(r)}', 'r.daftar=r.daftar.filter(p=>p.id!==id);regTulis(r);CoreLS.hapus(id)}'],
  ['peran di riwayat', 'u:PRS.sebagai(),a,d}', 'u:PRS.sebagai(),p:PRS.peran(),a,d}'],
  ['pembuat transaksi', "x.src=x.src||'Form';x.by='Anda';", "x.src=x.src||'Form';x.by=SIM.PRS.sebagai();"],
  ['pekerjaan user', "S.log.filter(l=>l.u===(S.user||'User')||(l.u==='Anda'))", "S.log.filter(l=>l.p?l.p==='user':l.u===(S.user||'User')||l.u==='Anda')"],
  ['tanpa ganti peran', "const tukarPeran=P.kunci()?'':", "const tukarPeran=window.CoreLS?'':"],
  ['akun di menu samping', "const k=P.kunci();\n if(k)s.outerHTML=`<div class=\"akun\"><span>${esc(P.sebagai())}<small>${k.peran==='user'?'User':'Konsultan'}</small>",
    "const k=CoreLS.akun;\n if(k)s.outerHTML=`<div class=\"akun\"><span>${esc(k.nama)}<small>${esc(k.label)}</small>"],
  ['keluar lewat core', 'const keluar=()=>{', 'const keluar=()=>{if(window.CoreLS){CoreLS.keluar();return}'],
  ['peran terkunci pada akun', "window.__gantiPeran=v=>{if(P.kunci()){toast('Keluar dulu untuk masuk dengan akun lain');return}",
    "window.__gantiPeran=v=>{if(window.CoreLS){toast('Peran mengikuti akun. Keluar dulu untuk masuk dengan akun lain');return}"],
  ['tombol versi konsultan', "if(P.kunci())V.querySelectorAll('[data-pu=\"kons\"]'+(SS().pid==='contoh'?'':',[data-sim=\"seed\"]'))", "V.querySelectorAll('[data-pu=\"kons\"]')"],
  ['batas lampiran', '.length+add<4.6e6', '.length+add<25e6'],
  ['scan lewat ai.js', "sampleFn=window.claude&&await window.claude.use('sample')", 'sampleFn=await window.CoreAI.scan()'],
  ['cara bayar scan tidak ditebak', "x.cara=['Kas','Bank','Kredit'].includes(r.cara)?r.cara:'Bank';", "x.cara=['Kas','Bank','Kredit'].includes(r.cara)?r.cara:'';s.bayar=[r.metode?'Dibayar dengan '+r.metode:'',r.bukti_bayar?'Tertulis di nota: '+String(r.bukti_bayar):''].filter(Boolean).join('. ');"],
  ['cara bayar scan wajib dipilih 1', "['Kredit','Kredit / tempo']],x.cara)}</select></label><label>Termin (hari)<input name=\"termin\" type=\"number\" min=\"0\" value=\"${x.termin||''}\"></label>\n  ${bi?",
    "['Kredit','Kredit / tempo'],...(x.cara?[]:[['','Pilih cara bayar']])],x.cara)}</select>${s.bayar||!x.cara?`<span class=\"hint\">${esc(s.bayar||'Cara bayar tidak tertulis di nota.')}</span>`:''}</label><label>Termin (hari)<input name=\"termin\" type=\"number\" min=\"0\" value=\"${x.termin||''}\"></label>\n  ${bi?"],
  ['cara bayar scan wajib dipilih 3', "const x=scRead();if(!el||!x)return;let c;", "const x=scRead();if(!el||!x)return;if(!x.cara){el.innerHTML='<p class=\"note\" style=\"margin:0\">Pilih cara bayar dulu. Jurnalnya tampil sesudah itu.</p>';return}let c;"],
  ['tombol kirim scan', "data-sim=\"sc-send\">${saveLabel()}</button>", "data-sim=\"sc-send\">Simpan ke kotak verifikasi</button>"],
  ['cara bayar scan wajib dipilih 2', "ACT['sc-send']=()=>{const s=SC();const x=scRead();if(!x)return;", "ACT['sc-send']=()=>{const s=SC();const x=scRead();if(!x)return;if(!x.cara){toast('Pilih cara bayar dulu');const c=document.querySelector('#fSc [name=cara]');if(c)c.focus();return}"],
  ['batas PDF di server', "if(file.size>450000){no(new Error('PDF maksimal 450 KB di simulasi ini (data disimpan di browser). Foto atau kecilkan dulu.'));return}",
    "{const srv=!!window.CoreLS.server&&SS().pid!=='contoh';if(file.size>(srv?3e6:450000)){no(new Error(srv?'PDF maksimal 3 MB per berkas. Foto atau kecilkan dulu.':'PDF maksimal 450 KB di simulasi ini (data disimpan di browser). Foto atau kecilkan dulu.'));return}}"],
  ['teks scan 1', 'Claude sedang membaca nota…\';', 'AI sedang membaca nota…\';'],
  ['teks scan 2', '<p>Claude sedang membaca nota…</p>', '<p>AI sedang membaca nota…</p>'],
  ['teks scan 3', 'Foto dibaca oleh Claude:', 'Foto dibaca oleh AI:'],
  ['teks scan 4', 'Baca otomatis hanya tersedia saat artifact dibuka di Claude. Di sini foto', 'Baca otomatis belum aktif: jalankan server.js dan isi kunci AI di .env. Sementara itu foto'],
  ['teks scan 5', 'Baca ulang dengan Claude', 'Baca ulang dengan AI'],
  ['teks scan 6', "'Claude membaca isi nota dan mengisi form'", "'AI membaca isi nota dan mengisi form'"],
  ['teks scan 7', 'dibaca Claude, yakin', 'dibaca AI, yakin'],
  ['pesan gagal scan', "'Nota belum bisa dibaca otomatis; isi manual.'}", "'Nota belum bisa dibaca otomatis; isi manual.'+(err&&err.message?' ('+err.message+')':'')}"],
  ['layar yang sudah tersambung', "pengingat:1,asisten:1,pengaturan:1,coa:0", 'pengingat:1,coa:0'],
  ['kode akun aplikasi sendiri tidak ditebak ulang', " const n=String(name).toLowerCase(),kn=kelNama(code,n);const kl=kn||KLS[String(code).trim()[0]];",
    " const n=String(name).toLowerCase();{const k=String(code).trim(),r=!COA[k]&&COA_INDUK_NAMA(k);if(COA[k]&&COA[k][0].trim().toLowerCase()===n.trim())return {a:k,c:99,why:'Kode dan nama sama dengan akun aplikasi'};if(r&&r.trim().toLowerCase()===n.trim())return {a:'',c:0,why:'Akun '+k+' ada di COA Coretax tetapi belum dipakai perusahaan ini. Tambahkan lewat COA, atau pilih akun lain'}}const kn=kelNama(code,n),kl=kn||KLS[String(code).trim()[0]];"],
  ['akses nama COA induk', 'const SIM={Y,POS,', "window.COA_INDUK_NAMA=k=>{const r=COA_INDUK.find(z=>z[0]===k);return r?r[1]:''};\nconst SIM={Y,POS,"],
  ['jurnal bukan mutasi bank', "window.__upSalah=(rows,fname)=>{", "window.__upSalah=(rows,fname)=>{if(rows.slice(0,15).some(r=>{const h=r.map(c=>String(c??'').trim().toLowerCase());return h.some(c=>/^(kode|no\\.?) ?akun/.test(c))&&h.some(c=>/^deb[ie]t/.test(c))&&h.some(c=>/^(kredit|credit)/.test(c))}))return fname+' berisi jurnal, bukan daftar transaksi. '+(SIM.PRS.peran()==='user'?'Minta konsultan mengunggahnya di menu Upload GL / TB.':'Unggah di menu Upload GL / TB (cara input nomor 5).');"],
  /* ----- pajak: aturan dari tax.js, pembacaan jurnal dari web/pajak-inti.js ----- */
  ['tarif PPN dari tax.js 1', "const ppnRate=(tgl,mewah)=>tgl<'2022-04-01'?0.10:tgl<'2025-01-01'?0.11:mewah?0.12:0.11;",
    "const ppnBawaan=(tgl,mewah)=>PajakInti.ppn(tgl,mewah)||{tarif:10,frac:1};\nconst ppnRate=(tgl,mewah)=>{const P=ppnBawaan(tgl,mewah);return Math.round(P.tarif*P.frac*1e4)/1e6};"],
  ['tarif PPN dari tax.js 2', "const tarif=+x.tarifM||(t<'2022-04-01'?10:t<'2025-01-01'?11:12);", "const B0=ppnBawaan(t,!!(l&&l.mewah));const tarif=+x.tarifM||B0.tarif;"],
  ['tarif PPN dari tax.js 3', "/100:(tarif===12&&t>='2025-01-01'&&!(l&&l.mewah)?11/12:1);", "/100:(tarif===B0.tarif?B0.frac:1);"],
  ['tarif PPh dari tax.js', "const TARIF=k=>/^28-403/.test(k)?10:/^24-10[123]/.test(k)?15:2;", "const TARIF=(k,t)=>PajakInti.tarifKop(k,t)??(/^28-403/.test(k)?10:/^24-10[123]/.test(k)?15:2);"],
  ['tarif PPh per tanggal', 'return {kop,jenis,tarif:TARIF(kop)}}', 'return {kop,jenis,tarif:TARIF(kop,x.tgl)}}'],
  ['jurnal bebas dibaca mesin pajak', "if(x.sub==='Jurnal universal'&&window.__taxUni)window.__taxUni(x,T,m,npkp);",
    "if(x.sub==='Jurnal universal'&&window.__taxUni)window.__taxUni(x,T,m,npkp);\n  PajakInti.tambahRekap(x,T,m,npkp);"],
  ['PPN masukan tidak dipindahkan dua kali', "const t=D(m,lastDay(m));if(t<=POS&&T0.ppnM[m])ds.push(",
    "const t=D(m,lastDay(m)),sdh=PajakInti.sudahKompensasi(ds,m);T0.ppnM[m]=sdh?Math.max(0,T0.ppnM[m]-sdh):T0.ppnM[m];if(t<=POS&&T0.ppnM[m])ds.push("],
  ['setoran dari jurnal bebas', "nilai:x.total,ntpn:x.ntpn||''})));", "nilai:x.total,ntpn:x.ntpn||''})).concat(PajakInti.setoranJurnal(docs)));"],
  ['nama bukti potong', "x.pphJ==='PPh 23'?'BPPU (PPh 23)':'BPPU (PPh 4(2))'", "x.pphJ==='PPh 26'?'BPNR (PPh 26)':'BPPU ('+x.pphJ+')'"],
  ['nomor bukti potong tidak dikarang', "no:D(m+1,18)<=POS?(x.pphJ==='PPh 21'", "no:x.nbp?x.nbp:S.pid!=='contoh'?'(belum terbit)':D(m+1,18)<=POS?(x.pphJ==='PPh 21'"],
  ['bukti potong bunga tidak dikarang', "no:'BCA'+pad(m)+'2026'+(7000+m),tgl:x.tgl,masa:m,mitra:'Bank BCA'", "no:S.pid==='contoh'?'BCA'+pad(m)+'2026'+(7000+m):x.nbp||'(menunggu bupot)',tgl:x.tgl,masa:m,mitra:S.pid==='contoh'?'Bank BCA':an(rekDoc(x)).slice(8)"],
  ['bukti potong dari jurnal', " docs.filter(x=>x.bunga).forEach(x=>{const m=mon(x.tgl);if(D(m+1,20)>POS)return;bp.push(", " bp.push(...PajakInti.bupotJurnal(docs));\n docs.filter(x=>x.bunga).forEach(x=>{const m=mon(x.tgl);if(D(m+1,20)>POS)return;bp.push("],
  ['masa yang wajib lapor', 'const KMK=0.0105;', `const KMK=0.0105;
/* kewajiban lapor mengikuti keadaan perusahaan: PKP (dan sejak kapan), serta ada tidaknya objek PPh di masa itu */
const masaBuku=m=>{const t=S.setup.saTgl;return !(t&&t>'2025-12-31'&&D(m,lastDay(m))<=t)};
const ppnWajib=m=>S.setup.pkp!==false&&masaBuku(m)&&!(S.setup.pkpTgl&&S.setup.pkpTgl>D(m,lastDay(m)));
const adaObjek=(j,m)=>j==='SPT Masa PPN'?ppnWajib(m):masaBuku(m)&&(/21/.test(j)?['bruto21','pph21']:['dpp23','pph23','dpp42','pph42','dpp22','pph22','dpp26','pph26']).some(k=>TX[k][m])||(/21/.test(j)&&!!window.__g21Lebih&&window.__g21Lebih(m).v>0);
window.__adaObjek=adaObjek;`],
  ['status lapor tanpa objek', "}else if(due<POS){st='Belum lapor';cls='p-bad'}", "}else if(due<POS&&!adaObjek(j,m)){st='Tidak ada objek';cls='p-mute'}else if(due<POS){st='Belum lapor';cls='p-bad'}"],
  /* saldo awal yang masuk lewat Upload GL (jurnal 1 Januari, hanya akun neraca) bukan arus kas, dan menjadi pembanding 31 Desember tahun lalu */
  ['saldo awal dari jurnal: arus kas', "function arusKas(e){const by=new Map();e.J.forEach(j=>{if(j.vch==='SA')return;", "const awalJurnal=e=>{const B=new Map();e.J.forEach(j=>{if(j.vch!=='SA'&&j.tgl===TAHUN.Y+'-01-01'&&j.src&&typeof j.src==='object')B.set(j.vch,[...(B.get(j.vch)||[]),j])});return new Set([...B].filter(([,L])=>/saldo[\\s_-]*awal/i.test(L[0].src.no+' '+L[0].src.ket)&&L.every(j=>/^[123]/.test(j.a))).map(([v])=>v))};\nconst saldoAwal=e=>{const o={...SA},W=awalJurnal(e);e.J.forEach(j=>{if(W.has(j.vch))o[j.a]=(o[j.a]||0)+j.d-j.k});return o};window.__saldoAwal=saldoAwal;window.__awalJurnal=awalJurnal;\nfunction arusKas(e){const SA=saldoAwal(e),W=awalJurnal(e),by=new Map();e.J.forEach(j=>{if(j.vch==='SA'||W.has(j.vch))return;"],
  /* pindah dana yang lewat akun perantara klien: masuk dan keluar saling hapus, yang tampil hanya selisihnya */
  ['arus kas: pindah dana lewat akun perantara 1', "const awalJurnal=e=>{", "const PINDAH=/(antar|antara)[ -]*(rekening|rek\\b|bank|kas)|ayat silang|pindah[ -]*(dana|buku|rekening)|overbooking/i,LPINDAH='Selisih pindah dana antar rekening';\nconst akunPindah=j=>{const K=SS().coaKlien||{},L=(j.src&&j.src.kl||[]).filter(z=>z[1]===j.a);return L.length?L.every(z=>PINDAH.test((K[z[0]]||{}).n||'')):PINDAH.test(nm(j.a))};\nconst awalJurnal=e=>{"],
  ['arus kas: pindah dana lewat akun perantara 2', "else if(cls==='op'){O+=c;k=/^(40|", "else if(cls==='op'){O+=c;k=nk.length&&nk.every(akunPindah)?LPINDAH:/^(40|"],
  ['arus kas: pindah dana lewat akun perantara 3', " const kas=Object.keys(e.bal).filter(isKas);const awal=", " if(cat.op.has(LPINDAH)&&Math.abs(cat.op.get(LPINDAH).n)<0.5)cat.op.delete(LPINDAH);\n const kas=Object.keys(e.bal).filter(isKas);const awal="],
  ['laba rugi fiskal: menu', "addMenu('Laporan & review','lk',['arus-kas','Arus kas','chart','baru']);", "addMenu('Laporan & review','lk',['arus-kas','Arus kas','chart','baru']);addMenu('Laporan & review','arus-kas',['lr-fiskal','Laba rugi fiskal','scale','baru']);addMenu('Laporan & review','lr-fiskal',['neraca-coretax','Neraca Coretax','scale','baru']);PG['lr-fiskal']=PG['neraca-coretax']=()=>'';/* layarnya dipasang addon */"],
  ['laba rugi fiskal: tab', "['arus-kas','Arus kas']]]", "['arus-kas','Arus kas'],['lr-fiskal','Laba rugi fiskal'],['neraca-coretax','Neraca Coretax']]]"],
  ['saldo awal dari jurnal: neraca', "const e=E(),L=e.L;for(const k in GRP)delete GRP[k];", "const e=E(),L=e.L,SA=saldoAwal(e);for(const k in GRP)delete GRP[k];"],
  ['unduh PDF: tombol contoh', "Neraca lajur</a>':''}`+btn('Unduh PDF','mock',1))+", "Neraca lajur</a>':''}`)+"],
  ['unduh: jurnal sesuai saringan', "const PIV=[['','Tanpa ringkasan']", "window.__juFilt=()=>filt(flat(E()));const PIV=[['','Tanpa ringkasan']"],
  ['wajib lapor PPN', "lapor:dueEnd(m),denda:500000,wajibLapor:true,", "lapor:dueEnd(m),denda:500000,wajibLapor:window.__adaObjek('SPT Masa PPN',m),"],
  ['DPP di rincian pajak', "+(x.ket?' · '+x.ket:''),n:p})};", "+(x.ket?' · '+x.ket:''),n:p,dpp:v})};"],
  ['catatan contoh di dashboard 1', '<p class="hint">Mei: PPN masukan naik karena beli rak & freezer. Beras dan gula dibebaskan PPN, jadi PPN keluaran lebih kecil dari omzet.</p>', '${SIM.S.pid===\'contoh\'?\'<p class="hint">Mei: PPN masukan naik karena beli rak & freezer. Beras dan gula dibebaskan PPN, jadi PPN keluaran lebih kecil dari omzet.</p>\':\'\'}'],
  ['catatan contoh di dashboard 2', '<div class="note" style="margin-top:12px">SPT Masa PPh November jatuh tempo 20 Des, SPT Masa PPN November 31 Des. Setoran PPh 21, 23 dan 4(2) November sudah masuk 12 Des.</div>', '${window.__catatanTempo?window.__catatanTempo():\'\'}'],
  ['identitas di Upload GL 1', "d:/^(debit|debet|dr)/,k:/^(kredit|credit|cr)/});\n if(!h||h.ix.kode==null", "d:/^(debit|debet|dr)/,k:/^(kredit|credit|cr)/,mitra:/^(partner|lawan|mitra|customer|vendor|nama (pelanggan|pemasok))/,nfp:/^(no\\.?|nomor)\\s*(seri\\s*)?faktur/,nbp:/^(no\\.?|nomor)\\s*(bupot|bukti potong)/,ntpn:/^(no\\.?\\s*)?ntpn/});\n if(!h||h.ix.kode==null"],
  ['identitas di Upload GL 2', "d:num(c[ix.d]),k:num(c[ix.k])})).filter(r=>r.kode&&(r.d||r.k))}", "d:num(c[ix.d]),k:num(c[ix.k]),...Object.fromEntries(['mitra','nfp','nbp','ntpn'].filter(q=>ix[q]!=null&&String(c[ix[q]]??'').trim()).map(q=>[q,String(c[ix[q]]).trim()]))})).filter(r=>r.kode&&(r.d||r.k))}"],
  ['identitas di Upload GL 3', "VV.forEach(v=>{const d={jenis:'Lain',sub:'Jurnal manual',pre:'JU',tgl:v.t,mitra:'–',no:v.no,ket:v.ket||('Impor '+v.no),jl:v.J,", "VV.forEach(v=>{const I=Object.fromEntries(['mitra','nfp','nbp','ntpn'].map(q=>[q,(v.L.find(r=>r[q])||{})[q]]).filter(q=>q[1]));const d={jenis:'Lain',sub:'Jurnal manual',pre:'JU',tgl:v.t,mitra:'–',no:v.no,ket:v.ket||('Impor '+v.no),...I,jl:v.J,"],
  /* PPN jasa luar negeri: disetor sendiri, terpisah dari PPN keluaran − masukan */
  ['PPN JLN: akun', "PAJAK_AK['PPh 22']='2191-07';", "PAJAK_AK['PPN JLN']='2191-09';PAJAK_AK['PPh final 0,5%']='5399-02';PAJAK_AK['PPh 22']='2191-07';"],
  ['PPN JLN: rekap', "PajakInti.tambahRekap(x,T,m,npkp);", "PajakInti.tambahRekap(x,T,m,npkp);T.jln[m]+=PajakInti.ppnJln(x);"],
  ['PPN JLN: kolom rekap', "dpp26:z(),pph26:z(),pend:z()", "dpp26:z(),pph26:z(),jln:z(),pend:z()"],
  ['PPN JLN: jatuh tempo', "['PPh 26',TX.pph26[m],D(m+1,15)],['PPh 25',p25", "['PPh 26',TX.pph26[m],D(m+1,15)],['PPN JLN',TX.jln[m],D(m+1,15)],['PPh 25',p25"],
  ['PPN JLN: kewajiban', "  {k:'PPh 25',n:'Angsuran PPh 25',spt:null,", "  ...(TX.jln[m]?[{k:'PPN JLN',n:'PPN jasa luar negeri',spt:null,dasar:0,buku:TX.jln[m],wajib:TX.jln[m],setor:D(m+1,15),lapor:due20(m),denda:0,wajibLapor:false,src:'PPN jasa dari luar negeri yang disetor sendiri',setorK:['PPN JLN']}]:[]),\n  {k:'PPh 25',n:'Angsuran PPh 25',spt:null,"],
  ['PPN JLN: status', "else if(r.k==='PPh 25'&&kurang<=1000)", "else if((r.k==='PPh 25'||r.k==='PPN JLN'||r.k==='PPh final 0,5%')&&kurang<=1000)"],
  ['PPN JLN: saldo akun', "'PPh 22':'pph22','PPh 26':'pph26'}[p]]", "'PPh 22':'pph22','PPh 26':'pph26','PPN JLN':'jln'}[p]]"],
  ['PPN JLN: nama awam', "'PPh 26':'Pajak ke luar negeri (PPh 26)'}", "'PPh 26':'Pajak ke luar negeri (PPh 26)','PPN JLN':'PPN jasa dari luar negeri'}"],
  /* ----- tahun buku & tanggal (web/tahun-buku.js) ----- */
  ['tahun 1: tanggal posisi', "const Y=2026,POS='2026-12-14',POSD=14;", "window.TAHUN=window.TAHUN||TahunBuku.tanggal({contoh:true});\nlet Y=TAHUN.Y,POS=TAHUN.POS;const POSD=+POS.slice(8),HARI=TAHUN.hari;"],
  ['tahun 2: buku disimpan bentuk baku', "LS.set(r.aktif===S.pid?KEY:slotK(S.pid),JSON.stringify(S));if(ubah)", "LS.set(r.aktif===S.pid?KEY:slotK(S.pid),JSON.stringify(TahunBuku.bakukan(S)));if(ubah)"],
  ['tahun 3: hapus', "LS.set(KEY,JSON.stringify(S));LS.del(slotK(S.pid));r.aktif=S.pid}", "LS.set(KEY,JSON.stringify(TahunBuku.bakukan(S)));LS.del(slotK(S.pid));r.aktif=S.pid}"],
  ['tahun 4: ganti buku', "COA_J=null;S=migrasiCoa(s);rebuild();", "COA_J=null;S=TahunBuku.sajikan(migrasiCoa(s),Y,tutupTahun);rebuild();if(CoreLS.cekTahun)CoreLS.cekTahun();"],
  ['tahun 5: buku pertama dibuka', "S=load()||Object.assign(genSeed(),{pid:'contoh'});rebuild();", "S=TahunBuku.sajikan(load()||Object.assign(genSeed(),{pid:'contoh'}),Y,tutupTahun);rebuild();"],
  ['tahun 6: saldo akhir', "function rebuild(){", `/* saldo akhir tahun y sebagai saldo awal tahun berikutnya; memakai mesin yang sama, tanpa menyimpan apa pun */
function tutupTahun(book,y){const lama=[S,Y,POS];let h;
 try{Y=y;POS=y+'-12-31';S=TahunBuku.sajikan(clone(book),y,tutupTahun);rebuild();
  const B=badan(POS),E=B.E,sa={};Object.entries(E.bal).forEach(([a,v])=>{if(/^[123]/.test(a)&&Math.abs(v)>=.5)sa[a]=v});
  const ld=(sa['3200-01']||0)+(sa['3200-02']||0)+Object.entries(E.bal).reduce((s,[a,v])=>/^[123]/.test(a)?s:s+v,0);delete sa['3200-02'];if(Math.abs(ld)>=.5)sa['3200-01']=ld;else delete sa['3200-01'];
  const lunas={};docs.filter(p=>p.jenis==='Terima'||p.jenis==='Bayar').forEach(p=>{const k=p.jenis+'|'+p.ref;lunas[k]=(lunas[k]||0)+p.total});
  const saInv=[];(S.saInv||[]).slice().sort((a,b)=>String(a.tgl).localeCompare(String(b.tgl))).forEach(n=>{const j=n.j==='Piutang'?'Terima':'Bayar';let v=+n.v||0;[j+'|'+n.no,j+'|Saldo awal'].forEach(k=>{const p=Math.min(v,lunas[k]||0);if(p>0){v-=p;lunas[k]-=p}});if(v>.5)saInv.push({...n,v})});
  docs.filter(x=>x.cara==='Kredit'&&x.total-(x.lunas||0)>.5).forEach(x=>saInv.push({j:x.jenis==='Penjualan'?'Piutang':'Utang',mitra:x.mitra,no:x.no,tgl:x.tgl,v:x.total-(x.lunas||0)}));
  const lapis=E.fifo?fifoRun(docs,POS).lay:{},barang={};E.items.forEach(i=>{barang[i.n]={awal:i.qty,...(i.qty>0?{hb:i.nilai/i.qty}:{}),...(lapis[i.n]?{lapis:lapis[i.n]}:{})}});
  let lb=+((S.setup.saPajak||{}).ppnLb)||0;for(let m=1;m<=12;m++)lb=Math.max(0,lb-(TX.ppnK[m]-TX.ppnM[m]));
  const rugi={};let pakai=B.komp;Object.entries((S.setup.saPajak||{}).rugi||{}).sort().forEach(([t,v])=>{const p=Math.min(pakai,+v||0);pakai-=p;if(+v-p>0&&+t>=y-4)rugi[t]=+v-p});if(B.fiskal<0&&B.skema!=='final')rugi[y]=-B.fiskal;
  const balik=docs.filter(x=>+x.tgl.slice(5,7)===12&&x.jenis==='Lain'&&(x.balik&&!x.auto||x.sub==='Penilaian ulang valas')).map(x=>({asal:x.id,pre:x.pre||'JU',ket:x.ket||'',jl:(x.jl||[]).map(j=>[j[0],+j[2]||0,+j[1]||0])}));
  h=clone({sa,saInv,saKlien:typeof BukuKlien==='undefined'?undefined:BukuKlien.tutup({J:E.J,ds:E.ds,coa:S.coaKlien,map:S.glMap,saKlien:S.saKlien}),barang,aset:ASET.filter(a=>!a.sold).map(({sold,...a})=>a),ppnLb:lb,rugi,balik,LR:{pj:E.L.pj,hpp:E.L.hpp,beban:E.L.beban,lain:E.L.lain,laba:E.L.laba}});
 }finally{[S,Y,POS]=lama}
 return h}
/* dihitung ulang sesudah semua layar memasang kaitannya (valas, PPh 22/26) */
function segarTahun(){if(TahunBuku.turunan(S)){S=TahunBuku.sajikan(TahunBuku.bakukan(S),Y,tutupTahun);rebuild()}}
const masaPertama=()=>{const L=S.docs.filter(d=>d.tgl&&d.tgl<=POS);return !L.length?13:L.some(d=>+d.tgl.slice(0,4)<Y)?1:Math.min(...L.map(d=>mon(d.tgl)))};

function rebuild(){`],
  ['tahun 7: jurnal balik dari Desember tahun lalu', " ds.sort((a,b)=>a.tgl<b.tgl?-1:a.tgl>b.tgl?1:a.id-b.id);\n const seq={}", " ((TahunBuku.info(S)||{akhir:{}}).akhir.balik||[]).forEach((x,i)=>ds.push(calc({id:4e6+i,auto:true,jenis:'Lain',sub:'Jurnal balik',tgl:Y+'-01-01',mitra:'–',jl:clone(x.jl),ket:'Jurnal balik '+(Y-1)+': '+x.ket,pre:x.pre,balikDari:x.asal})));\n ds.sort((a,b)=>a.tgl<b.tgl?-1:a.tgl>b.tgl?1:a.id-b.id);\n const seq={}"],
  ['tahun 8: persediaan awal FIFO', "BRG.forEach(b=>lay[b.n]=b.awal>0?[{q:b.awal,c:b.hb}]:[]);", "BRG.forEach(b=>lay[b.n]=b.lapis?clone(b.lapis):b.awal>0?[{q:b.awal,c:b.hbA??b.hb}]:[]);"],
  ['tahun 9: persediaan awal rata-rata', "(o.awal*b.hb+o.vb)/(o.awal+o.beli)", "(o.awal*(b.hbA??b.hb)+o.vb)/(o.awal+o.beli)"],
  ['tahun 10: bulan berjalan', "const cutOf=m=>m>=12?POS:D(m,lastDay(m));", "const cutOf=m=>m>=mon(POS)?POS:D(m,lastDay(m));"],
  ['tahun 11: bulan berjalan di tutup buku', "mCut=m=>m>=12?POS:mE(m);", "mCut=m=>m>=mon(POS)?POS:mE(m);"],
  ['tahun 12: pajak Desember disetor tahun berikutnya', ".concat(PajakInti.setoranJurnal(docs)));", ".concat(PajakInti.setoranJurnal(docs),setoranDes()));"],
  ['tahun 13: pajak Desember', "const due20=m=>D(m+1,20)", `const setoranDes=()=>{const L=S.docs.filter(x=>x.tgl&&x.tgl.slice(0,4)===String(Y+1)&&x.tgl<=HARI);
 return L.filter(x=>x.sub==='Bayar pajak'&&+x.masa===0).map(x=>({pajak:x.pajak,masa:12,tgl:x.tgl,nilai:calc(clone(x)).total,ntpn:x.ntpn||''})).concat(PajakInti.setoranJurnal(L).filter(s=>s.masa===0).map(s=>({...s,masa:12})))};
const due20=m=>D(m+1,20)`],
  ['tahun 14: pintu mesin', "const SIM={Y,POS,", "const SIM={Y,POS,HARI,segarTahun,masaPertama,"],
  ['tahun 15: pembanding', "const LY={pj:1984500000,hpp:1658200000,beban:268400000,lain:1520000,laba:59420000};", "const LY={};['pj','hpp','beban','lain','laba'].forEach(k=>Object.defineProperty(LY,k,{get:()=>TahunBuku.pembanding(SIM.S)[k]}));"],
  ['tahun 16: pembanding kosong', "const ch=(L.pj-ytdLY)/ytdLY;", "const ch=ytdLY?(L.pj-ytdLY)/ytdLY:null;"],
  ['tahun 17: pembanding kosong', "`<span class=\"${ch>=0?'up':'dn'}\">${ch>=0?'▲':'▼'} ${pct(Math.abs(ch))}</span> vs periode sama 2025`", "ch==null?'belum ada pembanding tahun lalu':`<span class=\"${ch>=0?'up':'dn'}\">${ch>=0?'▲':'▼'} ${pct(Math.abs(ch))}</span> vs periode sama 2025`"],
  ['tahun 18: periode bawaan', "const ST={per:12,", "const ST={per:TAHUN.bulan,"],
  ['tahun 19: pilihan periode', "fBln.innerHTML=BLN.map((b,i)=>`<option value=\"${i+1}\"${i===11?' selected':''}>${i===11?'Jan – 14 Des':'s.d. '+b}</option>`).join('');", "fBln.innerHTML=BLN.slice(0,TAHUN.bulan).map((b,i)=>`<option value=\"${i+1}\"${i===TAHUN.bulan-1?' selected':''}>${i===TAHUN.bulan-1?'Jan – '+TAHUN.posPendek:'s.d. '+b}</option>`).join('');"],
  ['tahun 20: pilihan tahun', "document.getElementById('fThn').onchange=e=>{if(e.target.value!=='2026'){toast('Simulasi: tahun 2025 sudah tutup buku, angkanya tampil sebagai pembanding di laporan');e.target.value='2026'}};", "{const f=document.getElementById('fThn');const lama=CoreLS.tahunSebelum();f.innerHTML=TAHUN.pilihan.map(y=>`<option${y===Y?' selected':''}>${y}</option>`).join('')+(lama.length?`<optgroup label=\"Tahun sebelumnya\">${lama.map(y=>`<option>${y}</option>`).join('')}</optgroup>`:'');f.onchange=()=>CoreLS.gantiTahun(+f.value)}"],
  ['tahun 21: teks periode', "const cutTxt=()=>ST.per===12?'14 Des 2026'", "const cutTxt=()=>ST.per>=TAHUN.bulan?TAHUN.posTxt"],
  ['tahun 22: penyusutan', "for(let y=2020;y<=2026;y++)", "for(let y=2020;y<=Y;y++)"],
  ['tahun 23: profil', "Tanggal simulasi dikunci di 14 Des 2026 supaya status jatuh tempo pajak bisa dicoba.", "${TAHUN.contoh?'Tanggal data contoh dikunci di '+TAHUN.posTxt+' supaya status jatuh tempo pajak bisa dicoba.':'Posisi data: '+TAHUN.posTxt+' ('+TAHUN.sebut+'). Tahun buku dipilih di bagian atas layar.'}"],
  ['tahun 24: tanggal saldo awal', '<input name="t" type="date" min="2025-12-31" max="2026-11-30" value="${saTgl()}">', '<input name="t" type="date" min="2015-12-31" max="${addD(TAHUN.hari,-1)}" value="${saTgl()}">'],
  ['tahun 25: tanggal saldo awal', "if(!v||v<'2025-12-31'){toast('Tanggal paling awal 31 Des 2025');return}const S=SS();", "if(!v||v<'2015-12-31'||v>=TAHUN.hari){toast('Tanggal harus sesudah 30 Des 2015 dan sebelum hari ini');return}const S=SS();{const n=[...S.docs,...S.drafts].filter(d=>d.tgl&&d.tgl<=v).length;if(n){toast('Ada '+n+' transaksi bertanggal sampai '+fd(v)+'. Hapus atau pindahkan dulu.');return}if(S.pid==='contoh'&&v!=='2025-12-31'&&!v.startsWith('2026')){toast('Data contoh hanya untuk tahun 2026');return}}"],
  ['tahun 25b: saldo awal mundur ke tahun lain', "S.setup.saTgl=v;syncAset();logAct('Mengubah tanggal saldo awal',fd(v));saDone('Tanggal saldo awal jadi '+fd(v))", "TahunBuku.mundur(S,v);syncAset();logAct('Mengubah tanggal saldo awal',fd(v));saDone('Tanggal saldo awal jadi '+fd(v));if(CoreLS.cekTahun)CoreLS.cekTahun()"],
  /* ----- COA klien (web/coa-klien.js, layar di addon-coa.js) ----- */
  ['COA klien: nama rekening', "window.__rekCari=cari;", "window.__rekCari=cari;window.__rek={BANKS,baku,dipakai,namai,batalNama};"],
  ['COA klien: pinjam pembaca file dan saran akun', "SIM.rekonStatus=rkStatus;SIM.cekTutup=cekTutup;", "SIM.rekonStatus=rkStatus;SIM.cekTutup=cekTutup;\nwindow.__glPetak={saran,bisa,readFile,saveFile,mulai:()=>{window.__BU=new Set(Object.values(GLM()).filter(a=>/^1101-0[2-9]$/.test(a)))}};"],
  ['tahun 26: rugi 5 tahun', "const SA_RY=[2021,2022,2023,2024,2025];", "const SA_RY=[5,4,3,2,1].map(n=>Y-n);"],
  ['tahun 27: rugi 5 tahun', "kerugian 2021 sampai 2025", "kerugian ${Y-5} sampai 2025"],
  ['tahun 28: rugi 5 tahun', "Total sisa kerugian fiskal 2021–2025", "Total sisa kerugian fiskal ${Y-5}–2025"],
  ['tahun 29: rugi 5 tahun', "(tanpa rugi 2021)</span><b>${rp(Math.max(0,B.rg-B.komp-(+rg[2021]||0)))}", "(tanpa rugi ${Y-5})</span><b>${rp(Math.max(0,B.rg-B.komp-(+rg[Y-5]||0)))}"],
  ['tahun 30: buka kunci saldo awal', "ACT['sa-buka']=()=>{", "ACT['sa-buka']=()=>{if(TahunBuku.turunan(SIM.S)){toast('Saldo awal '+Y+' dihitung dari saldo akhir '+(Y-1)+'. Betulkan transaksinya di tahun '+(Y-1)+'.');return}"],
  ['tahun 31: buka kunci Januari', "S.setup.kunci=m>1?mE(m-1):'';", "S.setup.kunci=m>1?mE(m-1):TahunBuku.turunan(S)?(Y-1)+'-12-31':'';"],
  ['tahun 32: cadangan', "JSON.stringify(SS(),null,1)", "JSON.stringify(TahunBuku.bakukan(SS()),null,1)"],
  ['tahun 33: masa pertama', "const m1=S.docs.length?Math.min(...S.docs.map(d=>mon(d.tgl))):13;", "const m1=SIM.masaPertama();"],
  ['tahun 34: masa pertama', "const m1=Math.min(...S.docs.map(d=>mon(d.tgl))),per=ST.per;", "const m1=SIM.masaPertama(),per=ST.per;"],
  ['tahun 35: status hari ini', "const s=dDiff(POS,r.setor);return s<0", "const s=dDiff(SIM.HARI,r.setor);return s<0"],
  ['tahun 36: status hari ini', ":due<POS?pill('Belum dilapor · lewat'", ":due<SIM.HARI?pill('Belum dilapor · lewat'"],
  ['tahun 37: status hari ini', "&&r.perluLapor&&!r.spt&&dDiff(POS,r.lapor)<=7", "&&r.perluLapor&&!r.spt&&dDiff(SIM.HARI,r.lapor)<=7"],
  ['tahun 38: tanggal lapor', "${dateIn('lapor',POS).replace('min=\"2026-01-01\"','min=\"2026-01-01\"')}", "${dateIn('lapor',SIM.HARI).replace(/max=\"[^\"]*\"/,'max=\"'+SIM.HARI+'\"')}"],
  ['tahun 39: jurnal balik Desember', "Tanggal Desember: pembalik jatuh di tahun berikutnya, di luar simulasi 2026.", "Tanggal Desember: dibalik otomatis 1 Januari tahun berikutnya."],
  ['tahun 40: tutup Desember', "'Desember baru bisa ditutup setelah 31 Des (tanggal simulasi '+fd(POS)+').'", "'Desember baru bisa ditutup setelah 31 Des (sekarang '+fd(SIM.HARI)+').'"],
  ['tahun 42: perkiraan setahun', "const fakt=365/348;", "const fakt=365/TAHUN.keHari;"],
  ['tahun 43: perusahaan baru mulai tahun ini', "s.setup={nama:'Usaha baru',npwp:'',metode:'Periodik',auto:false,pph25:0,bentuk:'CV'};", "s.setup={nama:'Usaha baru',npwp:'',metode:'Periodik',auto:false,pph25:0,bentuk:'CV',saTgl:(now.getFullYear()-1)+'-12-31'};"],
  ['kode objek bukti potong 1', "const kopOf=x=>{const c=", "const kopOf=x=>{const pilih=window.__kopBupot&&window.__kopBupot(x);if(pilih)return pilih;const c="],
  ['kode objek bukti potong 2', "const k=(KOP[x.kat.slice(0,4)]||KOP._)[0];", "const k=window.__kopBupot&&window.__kopBupot(x)||(KOP[x.kat.slice(0,4)]||KOP._)[0];"],
  ['kotak unggah SPT yang tidak berfungsi', '\n <div class="drop" style="margin-top:12px"><b>Unggah file SPT / BPE / bupot (PDF, XML, Excel)</b><br><small>Contoh tampilan: pembacaan file belum aktif di simulasi.</small></div></form>', '</form>'],
  ['nomor BPE wajib', 'placeholder="dari bukti penerimaan elektronik"></label>', 'placeholder="wajib, dari bukti penerimaan elektronik" required></label>'],
  /* ----- buku vs Coretax (web/cocok-coretax.js) ----- */
  ['cocok 1: faktur masukan dari semua jurnal', "const fmDocs=()=>docs.filter(x=>(x.jenis==='Pembelian'||x.jenis==='Biaya')&&(+x.ppn||0)>0&&inY(x));", "const fmDocs=()=>window.__dokPajak('ppnM').filter(x=>x.ppn>0);"],
  ['cocok 2: bukti potong pelanggan dari semua jurnal', "const bpDocs=()=>docs.filter(x=>x.jenis==='Terima'&&(+x.pphPel||0)>0&&inY(x));", "const bpDocs=()=>window.__dokPajak('hak').filter(x=>x.pphPel>0);"],
  ['cocok 3: faktur keluaran dari semua jurnal', "const fkDocs=m=>docs.filter(x=>x.jenis==='Penjualan'&&inY(x)&&mon(x.tgl)===m&&(+x.ppn||0)>0&&dig(mitraOf(x.mitra).id).length===16);", "const fkDocs=m=>window.__dokFaktur('ppnK').filter(x=>mon(x.tgl)===m);"],
  ['cocok 4: bukti potong dari semua jurnal', "const bpdDocs=m=>docs.filter(x=>x.jenis==='Biaya'&&x.pph&&x.pphJ!=='PPh 21'&&inY(x)&&mon(x.tgl)===m);", "const bpdDocs=m=>['23','42','22','26'].flatMap(c=>window.__dokPajak('pph'+c)).filter(x=>mon(x.tgl)===m&&x.pph>0);"],
  ['cocok 5: satu cara memasangkan', "const used=new Set(),pairs=[];const pd=new Set();\n const take=(d,r,how)=>{", "return window.__pasangFM(window.__dokFaktur('ppnM'),rows,C);const used=new Set(),pairs=[];const pd=new Set();\n const take=(d,r,how)=>{"],
  ['cocok 6: satu cara memasangkan', "function cocokRows(D_,rows,o){", "function cocokRows(D_,rows,o){return window.__pasangRows(D_,rows,o);"],
  ['cocok 7: hak dari semua jurnal', "const bpB=sum(BUPOT.filter(b=>b.arah==='Diterima'&&b.masa===m&&/pelanggan/.test(b.jenis)),b=>b.pph)", "const bpB=sum(bpDocs().filter(x=>mon(x.tgl)===m),x=>x.pphPel)"],
  ['cocok 8: batas selisih dan penjelasan', "const nt=(C.note||{})[m+'|'+r.k];\n  r.d=d;r.st=r.c==null?(r.b?'Belum lapor':'Tidak ada'):Math.abs(d)<=1000?'Sama':nt?'Dijelaskan':'Beda';r.note=nt;return r})}", "const q=CocokCoretax.status(r,(C.jelas||{})[m+'|'+r.k]||(C.note||{})[m+'|'+r.k],window.__ambang());\n  r.d=d;r.st=q.st;r.note=q.teks;r.basi=q.basi;return r})}"],
  ['cocok 9: pintu', "window.__bvc={posBC,", "window.__bvc={samePartner,matchFM,selMC,mitraNo:n=>dig(mitraOf(n).id),CK,posBC,"],
  ['cocok 10: rincian per akun', "window.__rinciBC=rinciBC;", "window.__rinciBC=rinciBC;window.__kartuBC=m=>kartuBC(m);"],
  ['cocok 11: koreksi selalu lewat verifikasi', "if(S.setup.auto){S.docs.push(x);logAct(wasEdit?'Mengubah & menyetujui'", "if(S.setup.auto&&x.jt!=='?'&&x.src!==CocokCoretax.SUMBER&&x.src!=='Scan nota'){S.docs.push(x);logAct(wasEdit?'Mengubah & menyetujui'"],
  ['cocok 12: isian usulan koreksi', "if(o)x={tgl:today(),ref:o.id,ket:'',jl:[['',0,0],['',0,0]]}}", "if(o)x={tgl:today(),ref:o.id,ket:'',jl:[['',0,0],['',0,0]],...(ST.jkIsi&&ST.jkIsi.ref===o.id?ST.jkIsi:{})}}"],
  ['cocok 13: tanda usulan koreksi', "novalidate>${editBar(ed,route)}<div class=\"form\"><label>Tanggal${dateIn('tgl',x.tgl)}</label>${jkF}", "novalidate>${editBar(ed,route)}${x.bvc?`<input type=\"hidden\" name=\"bvc\" value=\"${esc(x.bvc)}\"><p class=\"note i\" style=\"margin-top:0\">Usulan koreksi dari Buku vs Coretax. Periksa akun dan nilainya. Setelah disimpan, usulan ini menunggu persetujuan di Kotak verifikasi.</p>`:''}<div class=\"form\"><label>Tanggal${dateIn('tgl',x.tgl)}</label>${jkF}"],
  ['cocok 14: tanda usulan koreksi', "...(jk?{ref:rd?rd.id:null,", "...(jk&&f.elements.bvc?{bvc:f.elements.bvc.value,src:CocokCoretax.SUMBER,mitra:rd&&rd.mitra||'–'}:{}),...(jk?{ref:rd?rd.id:null,"],
  ['hak wajib 1: jurnal susulan tetap terhubung sesudah diubah', "if(o&&o.kl&&!x.kl)x.kl=o.kl;", "if(o&&o.kl&&!x.kl)x.kl=o.kl;if(o&&o.hkw&&x.ref===o.ref)x.hkw=o.hkw;"],
  ['hak wajib 2: buku baru tanpa peta pajak lama', "s.kwExtra=[];s.glMap={};", "s.kwExtra=[];s.petaPajak={};s.pajakTrx={};s.glMap={};"],
  ['akun utang denda pajak 1', "const COA_EXTRA={", "const COA_EXTRA={'2191-10':['Utang Denda & Sanksi Pajak','Utang Pajak','tambahan: padanan 2191-03, denda dan bunga pajak yang belum dibayar'],"],
  ['akun utang denda pajak 2', "window.MAPAPP_BAKU={", "window.MAPAPP_BAKU={'2191-10':'2191-03',"],
  ['cocok 15: isian dipakai sekali', "if(x.pre==='JK')ST.jkRef=null;", "if(x.pre==='JK'){ST.jkRef=null;ST.jkIsi=null}"],
  ['cocok 16: isian koreksi biasa', "ACT['jk-dari']=b=>{ST.jkRef=+b.dataset.id;", "ACT['jk-dari']=b=>{ST.jkIsi=null;ST.jkRef=+b.dataset.id;"],
  ['batas selisih 1', "Math.abs(d)<=1000?'OK':'TELUSURI'", "Math.abs(d)<=window.__ambang()?'OK':'TELUSURI'"],
  ['batas selisih 2', "Math.abs(pr.buku-pr.spt)>1000?'PERHATIAN'", "Math.abs(pr.buku-pr.spt)>window.__ambang()?'PERHATIAN'"],
  ['batas selisih 3', "Math.abs(sel)<=1000?'Cocok'", "Math.abs(sel)<=window.__ambang()?'Cocok'"],
  ['batas selisih 4', "if(A.tanpa>1000)", "if(A.tanpa>window.__ambang())"],
  ['batas selisih 5', "Math.abs(c.d)<=1000)return []", "Math.abs(c.d)<=window.__ambang())return []"],
  ['batas selisih 6', "return Math.abs(p.buku-p.spt)>1000?", "return Math.abs(p.buku-p.spt)>window.__ambang()?"],
  ['cocok 17: koreksi ikut transaksi asalnya', "const pasang=(id,v,ket)=>{const d=byId.get(id);if(!d)return false;", "const pasang=(id,v,ket)=>{const d=byId.get(id);if(!d)return false;window.__bagianKoreksi(r.k,id).forEach(j=>{const z=byId.get(j.id);if(z){z.c=j.v;z.g.c+=j.v;left-=j.v;v-=j.v}});"],
  ['ekualisasi 1: penjelasan bernilai', "?'OK':'TELUSURI'})}", "?'OK':window.__eqJelas(p.k+'|'+m,d)?'DIJELASKAN':'TELUSURI'})}"],
  ['ekualisasi 2: warna dijelaskan', "s==='TELUSURI'?'var(--redf);color:var(--red)':'var(--soft);color:var(--mute)'", "s==='TELUSURI'?'var(--redf);color:var(--red)':s==='DIJELASKAN'?'var(--bluef,#dbeafe);color:var(--blue)':'var(--soft);color:var(--mute)'"],
  ['ekualisasi 3: keterangan warna', "['Cocok (toleransi Rp1.000)','#16a34a'],['Telusuri','#dc2626'],", "['Cocok (selisih paling banyak Rp'+rp(window.__ambang())+')','#16a34a'],['Telusuri','#dc2626'],['Dijelaskan','#2563eb'],"],
  ['ekualisasi 4: batas selisih di teks', "'selisih ≤ Rp1.000'", "'selisih paling banyak Rp'+rp(window.__ambang())"],
  ['ekualisasi 5: biaya objek dari semua jurnal', "window.__eqJasaP=(m,J)=>objDocs(m).filter(x=>objekOf(x).jenis===J).reduce((a,x)=>a+x.dpp,0);window.__eqPotP=(m,J)=>objDocs(m).filter(x=>objekOf(x).jenis===J).reduce((a,x)=>a+seharusnya(x),0);", "/* yang sudah dipotong dari semua jurnal (form, jurnal bebas, Upload GL) ditambah biaya objek yang belum dipotong */\nconst semuaObjek=(m,J)=>{const P=window.__dokPajak(J==='PPh 23'?'pph23':'pph42').filter(x=>mon(x.tgl)===m),id=new Set(P.map(x=>x.id));return [...P,...objDocs(m).filter(x=>objekOf(x).jenis===J&&!id.has(x.id)).map(x=>({...x,pph:seharusnya(x)}))]};\nwindow.__eqJasaP=(m,J)=>semuaObjek(m,J).reduce((a,x)=>a+x.dpp,0);window.__eqPotP=(m,J)=>semuaObjek(m,J).reduce((a,x)=>a+x.pph,0);window.__belumPotong=(m,J)=>tanpaPotong(m).filter(x=>objekOf(x).jenis===J).map(x=>({...x,pph:seharusnya(x)}));"],
  ['ekualisasi 6: akun dari semua jurnal', "  if(x.jenis==='Penjualan')add(x.kat||'4002-01','pered',m,x.dpp);", "  if(!/^(Penjualan|Pembelian|Biaya)$/.test(x.jenis)){dariJurnal(x,m);return}\n  if(x.jenis==='Penjualan')add(x.kat||'4002-01','pered',m,x.dppP??x.dpp);"],
  ['ekualisasi 7: akun dari semua jurnal', "x.lines.filter(l=>l.ppn).reduce((s,l)=>s+l.dpp,0))}\n  if(x.jenis==='Biaya'&&x.pphJ==='PPh 21')", "x.lines.filter(l=>l.ppn).reduce((s,l)=>s+(l.dppP??l.dpp),0))}\n  if(x.jenis==='Biaya'&&x.pphJ==='PPh 21')"],
  ['ekualisasi 8: akun dari semua jurnal', " const acc={};const add=(a,k,m,v)=>{", " const tr=Eku.tarif(POS);const akunBesar=(x,re)=>{const o={};(x.J||[]).forEach(j=>{if(re.test(j.a))o[j.a]=(o[j.a]||0)+j.d-j.k});return Object.keys(o).sort((a,b)=>Math.abs(o[b])-Math.abs(o[a]))[0]};const objAk=new Map(),objJ={};\n const dariJurnal=(x,m)=>{const T=taxOf([x]);[['dppK','pered',/^4/,'4002-01'],['dppM','pm',/^(5|14(?!23)|15|16)/,'5001-01'],['bruto21','gaji',/^5/,'5311-01'],['dpp23','obj',/^5/,'5317-01'],['dpp42','obj',/^5/,'5317-01']].forEach(([t,k,re,df])=>{if(Math.abs(T[t][m])<.5)return;const a=akunBesar(x,re)||df;add(a,k,m,T[t][m]);if(k==='obj'){objAk.set(x.id,a);objJ[a]=t==='dpp23'?'PPh 23':'PPh 4(2)'}})};\n const acc={};const add=(a,k,m,v)=>{"],
  ['ekualisasi 9: bukti potong terbit', "BUPOT.filter(b=>b.arah==='Dibuat'&&b.masa<=M&&due(b.masa)&&b.docId).forEach(b=>{const x=docs.find(d=>d.id===b.docId);if(x)bpd[x.kat]=(bpd[x.kat]||0)+b.dpp});", "(SIM.S.pid==='contoh'?BUPOT.filter(b=>b.arah==='Dibuat'):window.__bupotRows().filter(b=>b.status==='terbit').map(b=>({docId:b.id,masa:b.masa,dpp:b.dpp,jenis:b.jenis}))).filter(b=>b.masa<=M&&due(b.masa)&&b.docId&&/PPh (23|4\\(2\\))/.test(b.jenis)).forEach(b=>{const x=docs.find(d=>d.id===b.docId),a=x&&(objAk.get(x.id)||x.kat);if(a)bpd[a]=(bpd[a]||0)+b.dpp});"],
  ['ekualisasi 10: objek dari jurnal', "const kop=objekOf(docs.find(x=>x.kat===a&&objekOf(x)));", "const kop=objekOf(docs.find(x=>x.kat===a&&objekOf(x))||{})||{jenis:objJ[a]||'PPh 23/4(2)',kop:'dari jurnal'};"],
  ['ekualisasi 11: tarif dari aturan', "Math.max(0,b1-d1)*0.11", "Math.max(0,b1-d1)*tr.ppn"],
  ['ekualisasi 12: tarif dari aturan', "Math.max(0,d2-b2)*0.11", "Math.max(0,d2-b2)*tr.ppn"],
  ['ekualisasi 13: tarif dari aturan', "Math.max(0,b3-d3)*0.05", "Math.max(0,b3-d3)*tr.pph21"],
  ['ekualisasi 14: tarif dari aturan', "Math.max(0,nb-sf.fis)*0.22", "Math.max(0,nb-sf.fis)*tr.badan"],
  ['ekualisasi 15: teks tarif', "Potensi kurang bayar: PPN 11% × selisih DPP, PPh potput sesuai tarif, PPh 21 ±5%, penyusutan 22%.", "Perkiraan kurang bayar: PPN ${pct(Eku.tarif(POS).ppn)} × selisih DPP, PPh potput sesuai tarif, PPh 21 memakai lapisan terendah ${pct(Eku.tarif(POS).pph21)}, penyusutan ${pct(Eku.tarif(POS).badan)}. Ini perkiraan, bukan ketetapan."],
  ['ekualisasi 16: penjelasan akun', "notes[id]?'Dijelaskan'", "window.__eqJelas(id,sel)?'Dijelaskan'"],
  ['ekualisasi 17: penjelasan akun', "note:notes[id]||x.auto", "note:Eku.teks(notes[id])||x.auto"],
  ['ekualisasi 18: penjelasan afiliasi', "st:notes.AFIL?'Dijelaskan':'Temuan',pot:0,note:notes.AFIL||''", "st:window.__eqJelas('AFIL',sum(af,x=>x.dpp))?'Dijelaskan':'Temuan',pot:0,note:Eku.teks(notes.AFIL)"],
  ['ekualisasi 19: penjelasan tanpa padanan', "st:notes[k]?'Dijelaskan':'Temuan',pot:0,note:notes[k]||''", "st:window.__eqJelas(k,-A.tanpa)?'Dijelaskan':'Temuan',pot:0,note:Eku.teks(notes[k])"],
  ['ekualisasi 20: pintu', " return rows}\n/* heatmap per tingkat", " return rows}\nwindow.__ekualCOA=ekualCOA;\n/* heatmap per tingkat"],
  ['ekualisasi 21: warna heatmap', "else if(cs.some(c=>c.st==='OK'))st='Cocok';else st='Belum'", "else if(cs.some(c=>c.st==='DIJELASKAN')){st='Dijelaskan';d=cs.reduce((a,c)=>a+Math.abs(c.d||0),0)}else if(cs.some(c=>c.st==='OK'))st='Cocok';else st='Belum'"],
  ['ekualisasi 22: tombol jelaskan', "`<input data-l4n=\"${esc(r.id)}\" value=\"${esc(SX().eqNote[r.id]||'')}\" placeholder=\"${esc(r.note||'Tulis penjelasan…')}\" style=\"min-width:160px\">`", "Eku.sel(r)"],
  ['ekualisasi 23: isian teks lama', "if(t.dataset.l4n!=null){const k=t.dataset.l4n;if(t.value.trim())S.eqNote[k]=t.value.trim();else delete S.eqNote[k];SIM.commit();toast('Penjelasan disimpan');rerender();return}", ""],
  ['ekualisasi 24: isi penjelasan', "Isi penjelasan → status jadi Dijelaskan.", "Penjelasan berlaku selama selisihnya tidak berubah."],
  ['ekualisasi 25: kas dari jurnal bebas', "const tunai=tr.reduce((a,x)=>a+(x.jenis==='Terima'?x.total:x.total),0);", "const tunai=tr.reduce((a,x)=>a+x.total,0)+Eku.kasJurnal(docs.filter(x=>x.tgl<=cut))+Eku.kasMuka(docs.filter(x=>x.tgl<=cut));"],
  ['ekualisasi 26: penyebab yang terbukti saja', "if(!L.length)L=ds.filter(x=>sk==='pered'||sk==='ppnk'?x.jenis==='Penjualan':sk==='dppm'||sk==='ppnm'?(x.jenis==='Pembelian'||x.jenis==='Biaya')&&x.ppn:x.jenis==='Biaya'&&x.pph);", ""],
  ['ekualisasi 27: pintu', "const SIM={Y,POS,HARI,", "/* penjelasan selisih ekualisasi; yang sudah dijelaskan di Buku vs Coretax dengan nilai sama tidak perlu ditulis dua kali */\nconst EQ_BVC=k=>({ppnk:'ppnK',ppnm:'ppnM',pph21:'pph21'})[k]||(/^pot\\d\\d$/.test(k)?'unif'+k.slice(3):'');\nwindow.__eqCatatan=(id,d)=>{const cek=q=>CocokCoretax.status({b:d,c:0},q,window.__ambang()),n=(S.eqNote||{})[id],a=cek(n);if(a.st==='Dijelaskan')return n;const [k,m]=String(id).split('|'),b=m&&EQ_BVC(k),q=b&&((S.cocok||{}).jelas||{})[m+'|'+b];return q&&cek(q).st==='Dijelaskan'?q:null};\nwindow.__eqJelas=(id,d)=>!!window.__eqCatatan(id,d);\nconst SIM={Y,POS,HARI,"],
  ['tanggapan SP2DK di daftar pekerjaan', "if(!it.length)it.push(['Tidak ada pekerjaan tertunda'", "window.__sp2dkIngat().forEach(x=>it.unshift(x));\n if(!it.length)it.push(['Tidak ada pekerjaan tertunda'"],
  ['fiskal 1: rincian PPh Badan', "function badan(cut){", "function badan(cut,korKhusus){"],
  ['fiskal 2: koreksi dari satu sumber', "if(window.__korFiskal)kor=window.__korFiskal(E);", "if(korKhusus)kor=korKhusus;else if(window.__korFiskal)kor=window.__korFiskal(E);"],
  ['fiskal 3: umur aset dan penjualan aset', "function susutFiskal(cut){let kom=0,fis=0;const mm=+cut.slice(5,7);ASET.forEach(a=>{for(let m=1;m<=mm;m++){if(D(m,lastDay(m))>cut)break;if(a.tgl.slice(0,7)<=`${Y}-${String(m).padStart(2,'0')}`){kom+=R(window.__depM(a,Y,m));fis+=R(a.h/umurF(a.kel)/12)}}});return {kom,fis}}", "function susutFiskal(cut){let b=0;while(b<12&&D(b+1,lastDay(b+1))<=cut)b++;const mf=((SIM.S.ext||{}).aset)||{};return RekonFiskal.susut(ASET,{Y,bulan:b,dep:window.__depM,metode:a=>(mf[a.n]||{}).mf||'GL'})}"],
  ['fiskal 4: usulan memakai kode koreksi', "o.push({id:'kor:'+a,a,n:nmA(a),", "o.push({id:'kor:'+a,a,kode:(tag.match(/F(?:PO|NE)-\\d\\d/)||[a==='5399-02'?'FPO-06':sign(tag)<0?'FNE-01':'FPO-12'])[0],nom:/nominatif/.test(tag),n:nmA(a),"],
  ['fiskal 5: arah mengikuti saldo', "arah:sign(tag),v,l1:", "arah:bal[a]<0?-1:1,v,l1:"],
  ['fiskal 6: penyusutan', "o.push({id:'susut',a:'5314-01',n:'Selisih penyusutan komersial − fiskal',dasar:`Komersial ${rp(sf.kom)} vs fiskal ${rp(sf.fis)} (umur fiskal per kelompok, garis lurus). Dasar hukum: UU PPh Pasal 11`,", "o.push({id:'susut',a:'5314-01',kode:d>=0?'FPO-09':'FNE-02',n:'Selisih penyusutan',dasar:`Penyusutan di buku Rp${rp(sf.kom)}, menurut pajak Rp${rp(sf.fis)}. Dasar hukum: UU PPh Pasal 11 dan PMK 72/2023`,"],
  ['fiskal 7: aset dijual, penghasilan final', " const af=docs.filter(x=>inY(x)&&mon(x.tgl)<=M&&/Biaya|Pembelian/", " if(Math.abs(sf.jual)>1000)o.push({id:'jual',a:'',kode:sf.jual>0?'FPO-12':'FNE-04',sifat:'Beda waktu',n:'Selisih laba atau rugi penjualan aset',dasar:'Nilai buku aset yang dijual berbeda antara pembukuan dan pajak. Dasar hukum: UU PPh Pasal 11 dan PMK 72/2023',arah:sf.jual>0?1:-1,v:Math.abs(sf.jual),l1:'',src:'Daftar aset'});\n {const fin=o.filter(u=>u.kode==='FNE-01'&&u.arah<0&&u.a!=='4511-01'),nf=sum(fin,u=>u.v),br=L.pj+Object.keys(bal).filter(a=>/^4[1-9]/.test(a)&&bal[a]<0).reduce((s,a)=>s-bal[a],0);\n  if(nf>0)o.push({id:'final',a:'',kode:'FPO-11',n:'Biaya untuk penghasilan yang sudah PPh final',dasar:`Penghasilan final Rp${rp(nf)} adalah ${pct(nf/(br||1))} dari seluruh penghasilan. Biaya untuk memperolehnya tidak boleh ikut mengurangi laba. Isi nilainya bila ada. Dasar hukum: PP 94/2010 Pasal 13`,arah:1,v:0,l1:'',src:'Aturan transaksi'})}\n const af=docs.filter(x=>inY(x)&&mon(x.tgl)<=M&&/Biaya|Pembelian/"],
  ['fiskal 8: afiliasi', "o.push({id:'afil',a:'',", "o.push({id:'afil',kode:'FPO-04',a:'',"],
  ['fiskal 9: afiliasi', "koreksi bila harga tidak wajar. Nilai awal 0; isi lewat Ubah bila ada selisih harga wajar.", "koreksi bila harganya tidak wajar. Isi nilainya bila ada selisih dengan harga wajar."],
  ['fiskal 10: belum dipotong bukan koreksi', "const tanpa=docs.filter(x=>inY(x)&&mon(x.tgl)<=M&&objekOf(x)&&!x.pph);\n if(tanpa.length)o.push({id:'objek',", "const tanpa=[];\n if(tanpa.length)o.push({id:'objek',"],
  ['fiskal 11: deteksi deskripsi', "o.push({id:'desk:'+h.x.id+':'+h.id+':'+h.a,a:h.a,", "o.push({id:'desk:'+h.x.id+':'+h.id+':'+h.a,baris:h.x.id+':'+h.a,trx:h.x.id,kode:/tilang/i.test(h.x.ket||h.kata)?'FPO-12':({sumbangan:'FPO-05',pribadi:'FPO-01',sanksi:'FPO-08',pajak:'FPO-06'})[h.id]||'FPO-12',...(h.id==='aset'?{sifat:'Beda waktu'}:{}),a:h.a,"],
  ['fiskal 12: keputusan', "const F=SX().fiskal;return o.map(u=>{const f=F[u.id]||{};return {...u,st:f.st||(PASTI.includes(u.id)?'Diterima':'Usulan'),nilai:f.st==='Diubah'?+f.nilai:u.v}})}", "const F=SX().fiskal;return RekonFiskal.terapkan([...o.map(u=>({...u,pasti:PASTI.includes(u.id),info:!u.v})),...RekonFiskal.daftarManual(F)],F,{batas:window.__ambang(),sebagian:e.cut<POS})}"],
  ['fiskal 13: sanksi pajak pasti dikoreksi', "const PASTI=['kor:5409-01',", "const PASTI=['kor:5399-01','kor:5409-01',"],
  ['fiskal 14: satu hitungan', "window.__korFiskal=e=>usulan(e).filter(u=>(u.st==='Diterima'||u.st==='Diubah')&&u.nilai).map(u=>[u.n+(u.st==='Diubah'?' (diubah)':''),u.arah*u.nilai]);", "window.__korFiskal=e=>RekonFiskal.koreksi(usulan(e));window.__usulanFiskal=usulan;window.__susutFiskal=susutFiskal;window.__akunSusut=a=>{const c=CIx(a);return /^5314|^5330/.test(a)||!!c&&/penyusutan/.test(c[10])};"],
  ['fiskal 15: dasar hukum biaya pribadi', "dh:'UU PPh Pasal 9 ayat (1) huruf i: biaya untuk kepentingan pribadi pemegang saham/pengurus tidak boleh dibiayakan'", "dh:'UU PPh Pasal 9 ayat (1) huruf b dan huruf i: biaya untuk kepentingan pribadi pemegang saham atau pengurus tidak boleh dibiayakan'"],
  ['fiskal 16: keputusan lama lewat tombol', "if(a==='fk'){const id=b.dataset.id,st=b.dataset.st;if(st==='Usulan')delete S.fiskal[id];else S.fiskal[id]={...(S.fiskal[id]||{}),st:st==='Diterima'&&S.fiskal[id]&&S.fiskal[id].st==='Diubah'?'Diubah':st};SIM.logAct('Rekon fiskal: '+st,id);SIM.commit();rerender()}});", "});"],
  ['fiskal 17: nilai lama lewat isian', "if(t.dataset.l4v!=null){S.fiskal[t.dataset.l4v]={st:'Diubah',nilai:+t.value||0};SIM.logAct('Rekon fiskal: ubah nilai',t.dataset.l4v);SIM.commit();toast('Nilai koreksi diubah');rerender()}});", "});"],
  ['fiskal 19: sumber usulan', "src:'Tanda koreksi di COA induk'", "src:'Menurut jenis akunnya'"],
  ['fiskal 20: sumber usulan', "src:'Deteksi deskripsi (kata \"'+h.kata+'\")'", "src:'Dari kata \"'+h.kata+'\" di keterangan transaksi'"],
  ['fiskal 21: sumber usulan', "src:'Perbandingan penyusutan'", "src:'Daftar aset'"],
  ['fiskal 22: dasar hukum penghasilan final', " if(/PPh final|pajak penghasilan|PPh badan/i.test(t))return", " if(/FNE-01/.test(t)&&a!=='4511-01')return 'UU PPh Pasal 4 ayat (2) dan ayat (3): penghasilan yang sudah kena PPh final atau bukan objek pajak dikeluarkan dari laba fiskal';\n if(/PPh final|pajak penghasilan|PPh badan/i.test(t))return"],
  ['fiskal 23: nama menu', "it['rekon-fiskal']=['rekon-fiskal','Rekon fiskal (koreksi +/−)','scale','baru']", "it['rekon-fiskal']=['rekon-fiskal','Rekonsiliasi fiskal','scale']"],
  ['fiskal 18: nama koreksi di rekap', "<div><span>Koreksi: ${k[0]}</span>", "<div><span>Koreksi: ${esc(k[0])}</span>"],
  ['badan 1: PPh final per bulan', "Math.round((TX.pend[m]||0)*0.005)", "finalBln()[m]"],
  ['badan 2: angsuran hanya untuk tarif umum', "const p25=+SIM.S.setup.pph25||0;const od=objDocs(m);", "const p25=SIM.S.setup.skema==='final'?0:+SIM.S.setup.pph25||0;const od=objDocs(m);"],
  ['badan 3: angsuran hanya untuk tarif umum', "const p25=+SIM.S.setup.pph25||0,set25=", "const p25=SIM.S.setup.skema==='final'?0:+SIM.S.setup.pph25||0,set25="],
  ['badan 4: angsuran hanya untuk tarif umum', "const p25=+SIM.S.setup.pph25||0;if(p25)put('Kewajiban','PPh 25'", "const p25=SIM.S.setup.skema==='final'?0:+SIM.S.setup.pph25||0;if(p25)put('Kewajiban','PPh 25'"],
  ['badan 5: PPh final di kewajiban', "'Tidak ada angsuran',setorK:['PPh 25']}]}", "'Tidak ada angsuran',setorK:['PPh 25']},...(SIM.S.setup.skema==='final'?[{k:'PPh final 0,5%',n:'PPh final 0,5%',spt:null,dasar:SIM.omzetBln()[m],buku:SIM.finalBln()[m],wajib:SIM.finalBln()[m],setor:D(m+1,15),lapor:due20(m),denda:0,wajibLapor:false,src:'0,5% dari omzet bulan ini',setorK:['PPh final 0,5%']}]:[])]}"],
  ['badan 6: pintu hitungan', "laporRows,bayarRows,ekual,badan,persAwal:0", "laporRows,bayarRows,ekual,badan,finalBln,omzetBln,persAwal:0"],
  ['badan 7: pasangan bukti potong pelanggan', "const BPCLS={", "window.__matchBP=matchBP;const BPCLS={"],
  ['badan 8: teks dashboard', "'PPh 25 sudah melebihi estimasi ('", "'Pajak di muka melebihi estimasi ('"],
  ['badan 9: teks dashboard', "kpi('bank','c3','Estimasi PPh 29 Badan',", "kpi('bank','c3',B.skema==='final'?'PPh final belum disetor':B.op?'Perkiraan kurang bayar PPh':'Estimasi PPh 29 Badan',"],
  ['badan 10: uji angsuran', "['PPh 25 vs estimasi PPh terutang','L-7',B.p29<0?'PERHATIAN':'OK',B.p29<0?'Angsuran melebihi estimasi; pertimbangkan pengurangan PPh 25':'Sesuai'", "['Pajak di muka vs estimasi PPh terutang','L-7',B.p29<0?'PERHATIAN':'OK',B.p29<0?'Angsuran dan potongan melebihi estimasi Rp'+rp(-B.p29):'Sesuai'"],
  ['badan 11: tarif koreksi bulanan', "±Rp${rp(R(ndTot*0.22))} (tarif 22%; bisa lebih kecil dengan Pasal 31E)", "${SS().setup.skema==='final'?'Rp0 karena memakai PPh final':`±Rp${rp(R(ndTot*Eku.tarif(POS).badan))} (tarif ${pct(Eku.tarif(POS).badan)}, bisa lebih kecil dengan Pasal 31E)`}"],
  ['badan 12: bentuk usaha', "opt(['PT','CV','Orang pribadi'],s.bentuk)", "opt([...new Set(['PT','PT Perorangan','CV','Firma','Koperasi','BUMDes','Yayasan','Orang pribadi',s.bentuk||'PT'])],s.bentuk)"],
  ['badan 13: rincian Excel', "['Kredit PPh 25',B.kredit],['PPh 29 (kurang/lebih bayar)',B.p29],[],['Pembanding PP 55 (0,5% × peredaran)',B.final]]", "...(B.skema==='final'?[['PPh final disetor',B.kredit]]:[['Kredit PPh 25',B.kreditRinci.pph25],['Kredit PPh 22, PPh 23, dan potongan lain',B.dipotong]]),['Kurang (lebih) bayar',B.p29],[],['Pembanding PPh final 0,5% dari omzet',B.final]]"],
  ['badan 15: skema di Cara pembukuan', "FORMS.profil=f=>{const S=SS();const E_=f.elements,g=n=>E_[n].value;", "FORMS.profil=f=>{const S=SS();const E_=f.elements,g=n=>E_[n].value;if(E_.skema){const p=window.__skemaDitolak(g('skema'));if(p){toast(p);return}}"],
  ['badan 14: nama menu', "['rekap-pph','Rekap PPh & PPh Badan','list']", "['rekap-pph','PPh Badan','list']"],
  ['pintu batas selisih', "const SIM={Y,POS,HARI,", "window.__ambang=()=>CocokCoretax.ambang(S.setup.ambangPajak);\nconst SIM={Y,POS,HARI,"],
  ['tahun 41: tutup bulan berjalan', "if(m===12)out.push({t:'Bulan sudah berakhir'", "if(m>=TAHUN.bulan)out.push({t:'Bulan sudah berakhir'"],
  ["nota saldo awal: sisa per nota", "function saldoAwalSisa(j){const ak=j==='Terima'?'1122-01':'2102-01';const sa=Math.abs(SA[ak]||0);const paid=docs.filter(p=>p.jenis===j&&p.ref==='Saldo awal')", "/* nota lama dari Saldo awal. Pelunasannya memakai nomor nota, atau 'Saldo awal' (mengurangi nota terlama dulu) */\nfunction notaAwal(j,draf){const n=[...docs,...(draf?DRAFT:[])].filter(p=>p.jenis===j),jual=j==='Terima'?'Penjualan':'Pembelian';let u=n.filter(p=>p.ref==='Saldo awal').reduce((a,p)=>a+(+p.total||0),0);\n return (SS().saInv||[]).filter(x=>x.j===(j==='Terima'?'Piutang':'Utang')&&x.no&&!docs.some(d=>d.jenis===jual&&d.no===x.no)).sort((a,b)=>String(a.tgl).localeCompare(String(b.tgl))).map(x=>{const byr=n.filter(p=>p.ref===x.no).reduce((a,p)=>a+(+p.total||0),0);let sisa=Math.max(0,+x.v-byr);const k=Math.min(sisa,u);u-=k;sisa-=k;return {no:x.no,mitra:x.mitra,tgl:x.tgl,total:+x.v,sisa}})}\nconst bayarAwal=p=>p.ref==='Saldo awal'||(p.jenis==='Terima'||p.jenis==='Bayar')&&notaAwal(p.jenis).some(x=>x.no===p.ref);\nfunction saldoAwalSisa(j){const ak=j==='Terima'?'1122-01':'2102-01';const sa=Math.abs(SA[ak]||0);const paid=docs.filter(p=>p.jenis===j&&bayarAwal(p))"],
  ["nota saldo awal: pilihan di form", "const sas=saldoAwalSisa(j);\n const pend", "const sas=saldoAwalSisa(j),awl=notaAwal(j).filter(x=>x.sisa>.5),sasL=sas-awl.reduce((a,x)=>a+x.sisa,0);\n const pend"],
  ["nota saldo awal: pilihan di form 2", "...(sas>0?[['Saldo awal',`Saldo awal 2025 · sisa ${rp(sas)}`]]:[])]", "...awl.map(x=>[x.no,`${x.no} · ${x.mitra} · nota ${TAHUN.lalu}, sisa ${rp(x.sisa)}`]),...(sasL>.5?[['Saldo awal',`Saldo awal ${TAHUN.lalu} · sisa ${rp(sasL)}`]]:[])]"],
  ["nota saldo awal: daftar terbuka", "concat(sas>0?[`<tr><td><b>Saldo awal</b></td><td>–</td><td class=\"r\"><b>${rp(sas)}</b></td></tr>`]:[])", "concat(awl.map(x=>`<tr><td><b>${esc(x.no)}</b><br><small class=\"hint\">${esc(x.mitra)}</small></td><td>nota ${TAHUN.lalu}</td><td class=\"r\"><b>${rp(x.sisa)}</b></td></tr>`),sasL>.5?[`<tr><td><b>Saldo awal</b></td><td>–</td><td class=\"r\"><b>${rp(sasL)}</b></td></tr>`]:[])"],
  ["nota saldo awal: jumlah nota", "terbuka <span class=\"m\">${inv.length} nota · ${rps(inv", "terbuka <span class=\"m\">${inv.length+awl.length} nota · ${rps(inv"],
  ["nota saldo awal: isian form", "else if(ref==='Saldo awal'){f.elements.mitra.value=j==='Terima'?'Pelanggan (saldo awal)':'Pemasok (saldo awal)';f.elements.total.value=R(saldoAwalSisa(j))}}", "else if(notaAwal(j).some(x=>x.no===ref)){const a=notaAwal(j).find(x=>x.no===ref);f.elements.mitra.value=a.mitra;f.elements.total.value=R(a.sisa)}else if(ref==='Saldo awal'){f.elements.mitra.value=j==='Terima'?'Pelanggan (saldo awal)':'Pemasok (saldo awal)';f.elements.total.value=R(saldoAwalSisa(j)-notaAwal(j).reduce((a,x)=>a+x.sisa,0))}}"],
  ["nota saldo awal: ringkasan form", "const tot=inv?inv.total:ref==='Saldo awal'?", "const awl=!inv&&notaAwal(j).find(x=>x.no===ref),tot=inv?inv.total:awl?awl.total:ref==='Saldo awal'?"],
  ["nota saldo awal: uji peredaran", "(x.jenis==='Terima'&&x.ref!=='Saldo awal'||(x.jenis==='Penjualan'&&x.cara!=='Kredit'))", "(x.jenis==='Terima'&&!bayarAwal(x)||(x.jenis==='Penjualan'&&x.cara!=='Kredit'))"],
  ["nota saldo awal: uji peredaran 2", "docs.filter(x=>x.jenis==='Terima'&&x.ref==='Saldo awal'&&x.tgl<=cut)", "docs.filter(x=>x.jenis==='Terima'&&bayarAwal(x)&&x.tgl<=cut)"],
  ["nota saldo awal: Upload Excel", "if(ref&&!o)err.push('Nota '+ref+' tidak ditemukan di buku, kotak verifikasi, atau baris di atasnya');", "const aw=ref&&!o?notaAwal(jenis,true).find(n=>norm(n.no)===norm(ref)):null;if(ref&&!o&&!aw)err.push('Nota '+ref+' tidak ditemukan di buku, kotak verifikasi, baris di atasnya, atau saldo awal');if(aw&&v>0){const sisa=aw.sisa-out.filter(q=>q.x&&!q.dibuku&&q.x.ref===aw.no&&q.x.jenis===jenis).reduce((a,q)=>a+q.x.total,0);if(v>sisa+1)err.push('Nilai pelunasan '+rp(v)+' melebihi sisa nota '+rp(Math.max(0,sisa)))}const pjT=norm(get(r,'Jenis PPh')).replace(/\\s/g,'');let pot=null;if(pjT){const jn={pph23:'PPh 23',pph22:'PPh 22'}[pjT],tr=num(get(r,'Tarif PPh %'))/100;if(jenis==='Bayar')err.push('Jenis PPh tidak dipakai di baris Bayar. Isi di baris Biaya');else if(!jn)err.push('PPh yang dipotong pelanggan harus PPh 23 atau PPh 22');else if(!(tr>0))err.push('Tarif PPh kosong');else if(aw)err.push('Nota tahun lalu tidak punya rincian DPP. Catat potongan PPh-nya lewat Form terima & bayar');else if(o&&v>0){const c=o.dpp!=null&&o.total?o:calc(SIM.clone(o));pot={pphPelJ:jn,pphPel:R(c.dpp*v/c.total*tr),nbp:String(get(r,'No bukti potong dari pelanggan')??'').trim()}}}"],
  ["nota saldo awal: Upload Excel 2", "x:{jenis,tgl,ref,mitra:o?o.mitra:mitra,total:v,", "x:{jenis,tgl,ref:aw?aw.no:ref,mitra:o?o.mitra:aw?aw.mitra:mitra,total:v,...(pot||{}),"],
  ["beranda: posisi data", "<p class=\"hint\">Desember baru sampai tanggal 14 (tanggal simulasi).</p>", "<p class=\"hint\">Transaksi dihitung sampai ${TAHUN.posTxt} (tanggal simulasi).</p>"],
  ["pengingat dari monitoring", "${[['Senin 14 Des 09.00','Halo Toko Sinar Jaya. Besok (15 Des) batas setor PPh 21, 23 dan 4(2) masa November. Setoran sudah tercatat 12 Des, terima kasih.'],['Kamis 17 Des 09.00','Pengingat: 20 Des batas lapor SPT Masa PPh Unifikasi & 21 November. Konsultan sedang menyiapkan, tidak perlu tindakan dari Bapak/Ibu.'],['Senin 28 Des 09.00','PPN November kurang bayar Rp973.060. Kode billing sudah dikirim, mohon setor sebelum 31 Des.']].map(([t,m])=>", "${(SS().pid!=='contoh'?window.__waPesan():[['Senin 14 Des 09.00','Halo Toko Sinar Jaya. Besok (15 Des) batas setor PPh 21, 23 dan 4(2) masa November. Setoran sudah tercatat 12 Des, terima kasih.'],['Kamis 17 Des 09.00','Pengingat: 20 Des batas lapor SPT Masa PPh Unifikasi & 21 November. Konsultan sedang menyiapkan, tidak perlu tindakan dari Bapak/Ibu.'],['Senin 28 Des 09.00','PPN November kurang bayar Rp973.060. Kode billing sudah dikirim, mohon setor sebelum 31 Des.']]).map(([t,m])=>"],
  ["portal klien: nama usaha", "<b>Halo, Toko Sinar Jaya</b>", "<b>Halo, ${esc(SS().setup.nama)}</b>"],
  ["portal klien: status pajak", "${[['Setor PPh November','Selesai','p-ok'],['Lapor PPh November','Disiapkan konsultan','p-info'],['PPN November','Bayar sebelum 31 Des','p-warn']].map(r=>`", "${(SS().pid!=='contoh'?window.__portalStatus():[['Setor PPh November','Selesai','p-ok'],['Lapor PPh November','Disiapkan konsultan','p-info'],['PPN November','Bayar sebelum 31 Des','p-warn']]).map(r=>`"],
  ["portal klien: pertanyaan", "<b>Perlu jawaban Anda (2)</b><div class=\"rows\" style=\"font-size:14px\"><div><span>Nota SPBU 12 Des: untuk mobil usaha?</span></div><div><span>Transfer masuk Rp1,5 jt 20 Nov dari siapa?</span></div></div>", "${SS().pid==='contoh'?`<b>Perlu jawaban Anda (2)</b><div class=\"rows\" style=\"font-size:14px\"><div><span>Nota SPBU 12 Des: untuk mobil usaha?</span></div><div><span>Transfer masuk Rp1,5 jt 20 Nov dari siapa?</span></div></div>`:'<b>Perlu jawaban Anda (0)</b><p class=\"hint\" style=\"margin:0\">Belum ada pertanyaan.</p>'}"],
  ["review: batas margin menurut usaha", "['Margin laba kotor (wajar 8–25% dagang sembako)',!L.pj?'OK':", "[SS().pid==='contoh'?'Margin laba kotor (wajar 8–25% dagang sembako)':'Margin laba kotor (tidak minus)',!L.pj?'OK':SS().pid!=='contoh'?(L.kotor<0?'PERIKSA':'OK'):"],
  ["nota saldo awal: mutasi bank", ".map(d=>({d,s:R(sisaOf(d))})).filter(z=>z.s>0.5)", ".map(d=>({d,s:R(sisaOf(d))})).concat(notaAwal(nj==='Penjualan'?'Terima':'Bayar',true).map(x=>({d:x,s:R(x.sisa)}))).filter(z=>z.s>0.5)"],
  ["nota saldo awal: banyak nota", ".map(x=>({...x,sisa2:sisaNota(b.j,x)}))", ".map(x=>({...x,sisa2:sisaNota(b.j,x)})).concat(notaAwal(b.j,true).filter(x=>x.mitra===b.mitra).map(x=>({...x,due:x.tgl,umur:dDiff(x.tgl,POS),sisa2:R(x.sisa)})))"],
  ["nota saldo awal: banyak nota, nama", "const mitras=[...new Set(openInv(nj,POS).filter(x=>!x.cur||x.cur==='IDR').map(x=>x.mitra))]", "const mitras=[...new Set(openInv(nj,POS).filter(x=>!x.cur||x.cur==='IDR').concat(notaAwal(b.j,true).filter(x=>x.sisa>.5)).map(x=>x.mitra))]"],
  ["Upload Excel: kolom bukti potong", "'Jenis transaksi (lihat sheet Daftar)'];window.__UPCOLS", "'Jenis transaksi (lihat sheet Daftar)','No bukti potong dari pelanggan'];window.__UPCOLS"],
  ["Upload Excel: petunjuk PPh dipotong pelanggan", "['  Terima, Bayar: pelunasan nota. Isi \"Nota yang dilunasi\" dan \"Nilai pelunasan\".'],", "['  Terima, Bayar: pelunasan nota. Isi \"Nota yang dilunasi\" dan \"Nilai pelunasan\".'],\n  ['  Terima yang dipotong PPh oleh pelanggan: isi juga Jenis PPh (PPh 23 atau PPh 22), Tarif PPh %, dan No bukti potong bila sudah ada. Nilai pelunasan tetap diisi sebelum dipotong.'],"],
  ["Upload Excel: stok dari file yang sama", "const rekF=new Map();out.forEach(g=>{tandaiAda(g,kolam);", "const rekF=new Map();out.forEach(g=>tandaiAda(g,kolam));window.__stokFile=out.filter(g=>!g.ada&&!g.err.length).map(g=>g.x);out.forEach(g=>{"],
  ["Upload Excel: stok dari file yang sama 2", "return {name:fname,docs:out,err:'',rows,rek:rekF}}", "window.__stokFile=null;return {name:fname,docs:out,err:'',rows,rek:rekF}}"],
  ["review stok: pembelian yang menunggu ikut dihitung", "if(s!=null&&l.qty>s-lain+1e-9)add('stok',l.brg+': dijual '+rp(l.qty)+' '+b.sat+', stok tercatat '+rp(Math.max(0,R(s-lain)))+' '+b.sat)}}", "const F=window.__stokFile||[],Q=(D,j)=>D.filter(d=>d.jenis===j&&(j==='Penjualan'||d.tgl<=x.tgl)).reduce((a,d)=>a+(d.lines||[]).filter(z=>z.brg===l.brg).reduce((t,z)=>t+(+z.qty||0),0),0),ada=s-lain+Q(DRAFT,'Pembelian')+Q(F,'Pembelian')-(F.length?Math.max(0,Q(F,'Penjualan')-l.qty):0);if(s!=null&&l.qty>ada+1e-9)add('stok',l.brg+': dijual '+rp(l.qty)+' '+b.sat+', stok tercatat '+rp(Math.max(0,R(ada)))+' '+b.sat)}}"],
  ["faktur masukan: retur", "return `<a class=\"btn s o\" href=\"#jual\">Catat di form beli</a> <button", "return `${o.r.ppn<0?'<a class=\"btn s o\" href=\"#transaksi-lain\">Catat retur pembelian</a>':'<a class=\"btn s o\" href=\"#jual\">Catat di form beli</a>'} <button"],
  ["faktur masukan: retur tidak kedaluwarsa", "t:m-dm>3?'Lewat batas kredit'", "t:m-dm>3&&!d.retur?'Lewat batas kredit'"],
  ["faktur masukan: retur bukan PPN tertahan", "const a=out.filter(o=>o.t==='Menunggu faktur'),w=", "const a=out.filter(o=>o.t==='Menunggu faktur'&&!o.d.retur),w="],
  ["faktur masukan: saran nota retur", "if(o.t==='Menunggu faktur')return `<small", "if(o.t==='Menunggu faktur'&&o.d.retur)return '<small class=\"hint\">Buat nota returnya di Coretax</small>';if(o.t==='Menunggu faktur')return `<small"],
  ["ringkasan uji: kepatuhan", "function ujiList(){const eq=ekual();const sk=sanksi();", "function ujiList(){const eq=ekual(),MR=window.__monitorRows(),patuh=(L,a,b)=>{const lw=L.filter(r=>r.st==='lewat').length,tl=L.filter(r=>r.st==='telat').length,s=L.reduce((x,r)=>x+(+r.sanksi||0),0);return [lw||tl?'PERIKSA':'OK',lw||tl?[lw?lw+' '+a:'',tl?tl+' '+b:''].filter(Boolean).join(', ')+', perkiraan sanksi Rp'+rp(s):'Tidak ada yang lewat batas']},kLap=patuh(MR.filter(r=>r.jalur!=='setor'),'SPT belum dilapor','dilapor telat'),kSet=patuh(MR.filter(r=>r.jalur==='setor'),'belum atau kurang disetor','disetor telat'),ind=Sp2dk.ringkas(window.__indikasiSp2dk()),belumUji=(L,re)=>{const lw=new Set(MR.filter(r=>r.jalur==='lapor'&&r.st==='lewat'&&re.test(r.n)).map(r=>r.m)).size,ada=L.some(p=>p.cells.some(c=>c.st!=='BELUM'&&inPer(c.m)));return {st:ada||!lw?'OK':'BELUM',t:lw?(ada?'Yang sudah dilapor cocok, ':'')+lw+' masa belum bisa diuji karena SPT-nya belum ada':ada?'Semua masa cocok':'Tidak ada yang perlu diuji'}},uP=belumUji(eq.slice(0,4),/PPN/),uH=belumUji(eq.slice(4),/PPh/);"],
  ["ringkasan uji: PPN belum diuji", "c.st==='TELUSURI'&&inPer(c.m)))?'PERHATIAN':'OK',(()=>{const ms=[...new Set(eq.slice(0,4).flatMap(p=>p.cells.filter(c=>c.st==='TELUSURI'&&inPer(c.m)).map(c=>BLNL[c.m-1])))];return ms.length?'Selisih di '+ms.join(', '):'Semua masa cocok'})()", "c.st==='TELUSURI'&&inPer(c.m)))?'PERHATIAN':uP.st,(()=>{const ms=[...new Set(eq.slice(0,4).flatMap(p=>p.cells.filter(c=>c.st==='TELUSURI'&&inPer(c.m)).map(c=>BLNL[c.m-1])))];return ms.length?'Selisih di '+ms.join(', '):uP.t})()"],
  ["ringkasan uji: PPh belum diuji", "c.st==='TELUSURI'&&inPer(c.m)))?'PERHATIAN':'OK',(()=>{const ms=[...new Set(eq.slice(4).flatMap(p=>p.cells.filter(c=>c.st==='TELUSURI'&&inPer(c.m)).map(c=>BLNL[c.m-1])))];return ms.length?'Selisih di '+ms.join(', '):'Semua masa cocok'})()", "c.st==='TELUSURI'&&inPer(c.m)))?'PERHATIAN':uH.st,(()=>{const ms=[...new Set(eq.slice(4).flatMap(p=>p.cells.filter(c=>c.st==='TELUSURI'&&inPer(c.m)).map(c=>BLNL[c.m-1])))];return ms.length?'Selisih di '+ms.join(', '):uH.t})()"],
  ["ringkasan uji: lapor", "sk.lapor.length?'PERIKSA':'OK',sk.lapor.length+' SPT terlambat, denda '+rp(sk.lapor.reduce((a,r)=>a+r.denda,0)),'lapor'],", "...kLap,'pemenuhan'],"],
  ["ringkasan uji: setor", "sk.bayar.length?'PERIKSA':'OK',sk.bayar.length+' setoran telat, bunga '+rp(sk.bayar.reduce((a,r)=>a+r.bunga,0)),'bayar'],", "...kSet,'pemenuhan'],"],
  ["ringkasan uji: SP2DK", "cntBad()?'PERHATIAN':'OK','Lihat skor risiko','sp2dk']", "ind.tinggi?'PERIKSA':ind.skor?'PERHATIAN':'OK','Skor risiko '+ind.skor+' / 100, '+ind.tinggi+' indikasi berisiko tinggi','sp2dk']"],
  ["uji peredaran: keterangan uang muka", "Arus kas = penerimaan tunai & pelunasan + kenaikan piutang − PPN", "Arus kas = penerimaan tunai, pelunasan & uang muka pelanggan + kenaikan piutang − PPN"],
  ["Upload Excel: kode akun tidak dikenal", "window.__upRekap=(g,akv,brg,err)=>{const ak=akOf(akv);if(!ak)return null;", "window.__upRekap=(g,akv,brg,err)=>{const ak=akOf(akv);if(!ak){err.push('Akun \"'+String(akv).trim()+'\" tidak ada di daftar akun. Isi dengan kode akun, contoh 4002-01');return null}"],
  ["review jenis: jasa di pendapatan lain", "if(j==='L'&&r.ppnK)ad(", "if(j==='L'&&r.ppnK&&!(r.dk==='K'&&/\\bjasa\\b/i.test(r.brg+' '+r.ket)))ad("],
  ["Upload Excel: gaji dan biaya bank bukan pemasok", "||x.pphJ==='PPh 21')return;const r=x.jenis==='Penjualan'", "||x.pphJ==='PPh 21'||x.jenis==='Biaya'&&/^(505[01]|5101-01|531[12]|5322-05)/.test(x.kat||''))return;const r=x.jenis==='Penjualan'"],
  ["jurnal gaji: PPh 21 lebih potong", "if(x.pph)L.push([PPH_AK[x.pphJ],0,x.pph]);L.push([ka,0,x.total])", "if(x.pph)L.push(x.pph<0?[PPH_AK[x.pphJ],-x.pph,0]:[PPH_AK[x.pphJ],0,x.pph]);L.push([ka,0,x.total])"],
  ["PPh 21: nihil tetap tercatat", "if(pot){r.cara='buku';", "if(pot||x.pphJ==='PPh 21'&&/^(isi|master|deskripsi)$/.test(rincian(x,v,akunGaji(a)||a).cara)){r.cara='buku';"],
  ["PPh 21: Desember dihitung setahun", "r.p=r.cara==='kosong'?null:r.L.reduce((s,l)=>s+l.p,0)});return R0}", "r.p=r.cara==='kosong'?null:r.L.reduce((s,l)=>s+l.p,0)});\n if(R0.some(r=>r.L.some(l=>l.st!=='Bukan pegawai'&&ujung(N(l.n))===m)))R0.akhir=(S().setup.saTgl||'')>TAHUN.lalu+'-12-31'?{ragu:[],orang:[],berhenti:[],tengah:1}:PajakInti.akhirTahun21(R0,Array.from({length:m-1},(_,i)=>[i+1,g21(i+1)]),N,m,ujung,k=>((S().pegawai||[]).find(z=>N(z.n)===k)||{}).iur,Y);return R0}"],
  ["PPh 21: tabel hitung setahun", " <details style=\"margin-top:12px\"${ST.g21||ST.g21b", " ${akhirKartu(L.akhir,m)}${iurKartu(m,L)}${bpa1Kartu(m,L.akhir)}${hentiKartu(m,L)}${catatSemua(m,L)}<details style=\"margin-top:12px\"${ST.g21||ST.g21b"],
  ["PPh 21: fungsi kartu setahun", "function kartu(m){const L=g21(m);if(!L.length)return '';const A=new Map();", "/* bulan terakhir bekerja di tahun buku ini; 12 bila tidak berhenti, 0 bila berhenti sebelum tahun ini */\nconst ujung=k=>{const p=(S().pegawai||[]).find(z=>N(z.n)===k),a=p&&p.akhir;return !a||a.slice(0,4)>String(Y)?12:a.slice(0,4)<String(Y)?0:+a.slice(5,7)};\nconst rpM=v=>v<-.5?'('+rp(-v)+')':Math.abs(v)<.5?'–':rp(v);\n/* potongan yang sudah dicatat disamakan dengan hitungan rincian pegawai */\nconst betul=r=>r.x.jenis==='Biaya'&&(!SIM.PRS||SIM.PRS.peran()!=='user')?` <button type=\"button\" class=\"btn s\" data-g21=\"betul\" data-id=\"${r.id}\">Betulkan menjadi Rp${rpM(r.pot+r.kurang).replace('–','0')}</button>`:' Ubah tarif PPh di transaksinya.';\n/* transaksi yang rinciannya pasti dan PPh 21-nya belum dicatat */\nconst siapCatat=L=>L.filter(r=>/^(isi|master|deskripsi)$/.test(r.cara)&&r.p!=null&&r.x.jenis==='Biaya'&&!r.x.pphJ&&Math.abs(r.beda||0)<=1&&L.filter(q=>q.id===r.id).length===1);\nfunction catatSemua(m,L){const C=siapCatat(L);return C.length>1&&(!SIM.PRS||SIM.PRS.peran()!=='user')?`<div class=\"acts\" style=\"justify-content:flex-start;margin-top:12px\"><button type=\"button\" class=\"btn\" data-g21=\"semua\" data-m=\"${m}\">Catat PPh 21 untuk ${C.length} transaksi, Rp${rpM(C.reduce((s,r)=>s+r.p,0)).replace('–','0')}</button></div>`:''}\nfunction akhirKartu(q,m){if(!q)return '';if(q.tengah)return '<p class=\"note w\" style=\"margin-top:12px\">Pembukuan di aplikasi ini dimulai di tengah tahun, jadi gaji sebelum itu belum ada. PPh 21 pegawai di masa terakhirnya masih memakai tarif bulanan (TER). Hitung ulang setahun di luar aplikasi dulu.</p>';\n if(q.ragu.length)return `<p class=\"note w\" style=\"margin-top:12px\">PPh 21 ${m===12?'Desember':'pegawai yang berhenti'} seharusnya dihitung ulang setahun, tetapi rincian pegawai bulan ${q.ragu.map(b=>BLNL[b-1]).join(', ')} belum pasti. Isi dulu rinciannya. Sementara ini angkanya memakai tarif bulanan (TER).</p>`;\n if(!q.orang.length)return '';const s=k=>q.orang.reduce((t,o)=>t+o[k],0),iu=s('iuran')>0;\n return `<h4 style=\"margin:16px 0 6px\">Hitung ulang setahun${m===12?'':' · berhenti di '+BLNL[m-1]}</h4>${tbl(['Pegawai','>Bruto setahun',iu?'>Pengurang':'>Biaya jabatan','>PTKP','>Kena pajak','>PPh setahun',m===12?'>Dipotong Jan-Nov':'>Sudah dipotong','>PPh '+BLNL[m-1]],q.orang.map(o=>`<tr><td><b>${esc(o.n)}</b><br><small class=\"hint\">${esc(o.kode)} · ${o.bulan} bulan</small></td><td class=\"r\">${rp(o.bruto)}</td><td class=\"r\">${rp(o.jabatan+o.iuran)}${o.iuran?`<br><small class=\"hint\">jabatan ${rp(o.jabatan)}<br>iuran ${rp(o.iuran)}</small>`:''}</td><td class=\"r\">${rp(o.ptkp)}</td><td class=\"r\">${rpM(o.pkp)}</td><td class=\"r\">${rpM(o.pajak)}</td><td class=\"r\">${rpM(o.sudah)}</td><td class=\"r\"><b>${rpM(o.kurang)}</b>${o.kurang<0?'<br><small class=\"hint\">lebih potong</small>':''}</td></tr>`).concat(`<tr class=\"tot\"><td>Jumlah</td><td class=\"r\">${rp(s('bruto'))}</td><td class=\"r\">${rp(s('jabatan')+s('iuran'))}</td><td></td><td></td><td class=\"r\">${rpM(s('pajak'))}</td><td class=\"r\">${rpM(s('sudah'))}</td><td class=\"r\">${rpM(s('kurang'))}</td></tr>`),'stack')}<p class=\"hint\">Biaya jabatan 5%, paling banyak Rp500.000 per bulan bekerja. Angka dalam kurung = lebih potong, dikembalikan ke pegawai. Potongan bulan sebelumnya memakai PPh 21 yang seharusnya bila di buku kurang dipotong. ${iu?'Pengurang = biaya jabatan ditambah iuran JHT dan pensiun. Iuran yang mengurangi hanya bagian yang dibayar pegawai. ':''}Belum dihitung: zakat lewat perusahaan dan penghasilan dari perusahaan sebelumnya.</p>${q.berhenti.length?`<p class=\"note w\">Tidak digaji di Desember: ${q.berhenti.map(o=>esc(o.n)+' (terakhir '+BLNL[o.bulan-1]+')').join(', ')}. Bila berhenti, buka masa terakhirnya di kartu ini lalu pilih namanya di \"Pegawai yang berhenti\", supaya PPh setahunnya dihitung di bulan itu.</p>`:''}`}\n/* BPA1 pegawai yang masa terakhirnya bulan m: isi file, yang harus dilengkapi, dan catatan */\nconst bpa1=(m,q)=>{q=q===undefined?g21(m).akhir:q;const P=S().pegawai||[],tg=q&&(q.tengah||q.ragu.length)?[q.tengah?'Pembukuan mulai di tengah tahun, gaji sebelumnya belum ada':'Rincian pegawai bulan '+q.ragu.map(b=>BLNL[b-1]).join(', ')+' belum pasti']:[];\n const h=PajakInti.bpa1({orang:q?q.orang:[],cari:n=>P.find(z=>N(z.n)===N(n)),npwp:S().setup.npwp,tahun:Y});h.galat.unshift(...tg);if(q&&m===12)q.berhenti.forEach(o=>h.catatan.push(o.n+' terakhir digaji '+BLNL[o.bulan-1]+' dan belum ditandai berhenti, jadi belum dibuatkan BPA1'));return h};\nwindow.__bpa1=bpa1;\nfunction bpa1Kartu(m,q){if(!q||!q.orang.length||SIM.PRS&&SIM.PRS.peran()==='user')return '';const h=bpa1(m,q),K=[['Gaji','SalaryPensionJhtTht'],['Tunjangan, lembur','OtherBenefit'],['THR, bonus','TantiemBonusThr']],lain=v=>v.Honorarium+v.InsurancePaidByEmployer+v.Natura,ada=h.baris.some(b=>lain(b.v));if(!h.baris.length)return '';\n return `<details style=\"margin-top:14px\"${h.galat.length?' open':''}><summary style=\"cursor:pointer;font-weight:600\">File BPA1 untuk Coretax (${h.baris.length} pegawai)</summary>${tbl(['Pegawai','NIK','Masa',...K.map(k=>'>'+k[0]),...(ada?['>Honor, asuransi, natura']:[]),'>Bruto'],h.baris.map(b=>`<tr><td><b>${esc(b.n)}</b><br><small class=\"hint\">${esc(b.v.TaxExemptOpt)} · ${esc(b.v.CounterpartPosition)}</small></td><td>${esc(b.v.CounterpartTin||'–')}</td><td>${BLNL[b.v.TaxPeriodMonthStart-1].slice(0,3)}–${BLNL[b.v.TaxPeriodMonthEnd-1].slice(0,3)}<br><small class=\"hint\">${b.v.StatusOfWithholding==='FullYear'?'setahun penuh':'kurang dari setahun'}</small></td>${K.map(k=>`<td class=\"r\">${rpM(b.v[k[1]])}</td>`).join('')}${ada?`<td class=\"r\">${rpM(lain(b.v))}</td>`:''}<td class=\"r\"><b>${rp(b.bruto)}</b></td></tr>`),'stack')}${h.galat.length?`<p class=\"note w\"><b>Lengkapi dulu sebelum unduh XML:</b> ${h.galat.map(esc).join('. ')}. <a href=\"#pihak-lain\">Buka data pegawai</a></p>`:''}${h.catatan.length?`<p class=\"note\">Periksa: ${h.catatan.map(esc).join('. ')}.</p>`:''}\n <div class=\"acts\" style=\"justify-content:flex-start;margin-top:10px\"><button type=\"button\" class=\"btn s\" data-g21=\"bpa1\" data-f=\"xml\" data-m=\"${m}\">Unduh XML untuk Coretax</button><button type=\"button\" class=\"btn s o\" data-g21=\"bpa1\" data-f=\"xlsx\" data-m=\"${m}\">Unduh Excel</button></div><p class=\"hint\">Unggah XML-nya di Coretax, menu eBupot, BPA1, Impor data. Kolom PPh 21 sengaja 0 sesuai petunjuk DJP: Coretax menghitung sendiri dari BPMP yang sudah terbit, jadi terbitkan dulu BPMP bulan sebelumnya. Cocokkan hasilnya dengan tabel di atas. Belum termasuk zakat dan gaji dari perusahaan sebelumnya.</p></details>`}\n/* iuran JHT dan pensiun yang dibayar pegawai: disimpan di data pegawai (iur), dipakai saat hitung setahun */\nconst IUR=[['','Tidak ikut'],['jht','JHT 2%'],['jp','JHT 2% dan pensiun 1%'],['isi','Isi jumlah sendiri']],iurKet=j=>j==='isi'?'jumlah '+Y:j?'ikut gaji sebulan':'–';\nfunction iurKartu(m,L){if(SIM.PRS&&SIM.PRS.peran()==='user')return '';const ada=new Set();L.forEach(r=>r.L.forEach(l=>{if(l.st!=='Bukan pegawai')ada.add(N(l.n))}));const P=(S().pegawai||[]).filter(p=>ada.has(N(p.n))&&p.st!=='Bukan pegawai');if(!P.length)return '';\n const kosong=P.filter(p=>!p.iur),akhir=L.akhir&&L.akhir.orang.length,H=new Map((akhir?L.akhir.orang:[]).map(o=>[N(o.n),o.iuran])),buka=akhir&&kosong.some(p=>H.has(N(p.n)));\n return `<details class=\"g21i g21f\" style=\"margin-top:14px\"${buka?' open':''}><summary style=\"cursor:pointer;font-weight:600\">Iuran JHT dan pensiun yang dibayar pegawai${kosong.length?' <span class=\"pill p-warn\">'+kosong.length+' belum diisi</span>':''}</summary>${tbl(['Pegawai','Program','Upah dasar sebulan, atau jumlah setahun',...(akhir?['>Iuran '+Y]:[])],P.map(p=>{const v=p.iur||{},j=v.j||'';return `<tr data-n=\"${esc(p.n)}\"><td><b>${esc(p.n)}</b></td><td><select data-i=\"j\" aria-label=\"Program iuran ${esc(p.n)}\">${p.iur?'':'<option value=\"?\" selected>Belum diisi</option>'}${IUR.map(([k,t])=>`<option value=\"${k}\"${p.iur&&k===j?' selected':''}>${t}</option>`).join('')}</select></td><td><input data-i=\"v\" type=\"number\" min=\"0\" step=\"any\" value=\"${(j==='isi'?(v.isi||{})[Y]:v.dasar)||''}\" placeholder=\"${iurKet(j)}\"${j?'':' disabled'} aria-label=\"Upah dasar atau jumlah iuran ${esc(p.n)}\"></td>${akhir?`<td class=\"r\">${H.has(N(p.n))?rpM(H.get(N(p.n))):''}</td>`:''}</tr>`}),'stack')}<div class=\"acts\" style=\"justify-content:flex-start;margin-top:10px\"><button type=\"button\" class=\"btn s\" data-g21=\"iur\">Simpan iuran</button></div><p class=\"hint\">Upah dasar boleh kosong: dihitung dari gaji di buku tiap bulan, tanpa THR, bonus, dan lembur. Isi bila upah yang dilaporkan ke BPJS berbeda. Upah untuk pensiun dibatasi Rp${rp(PajakInti.batasJP(Y+'-12'))} sebulan (ketentuan terakhir yang ada di aplikasi). Bagian perusahaan dan BPJS Kesehatan tidak diisi di sini. Yang diisi ini hanya memengaruhi hitungan PPh 21, tidak membuat jurnal.</p></details>`}\ndocument.addEventListener('change',e=>{const s=e.target;if(!s.matches||!s.matches('.g21i [data-i=j]'))return;const i=s.closest('tr').querySelector('[data-i=v]'),j=s.value==='?'?'':s.value;i.value='';i.disabled=!j;i.placeholder=iurKet(j)});\n/* pegawai yang berhenti: ditandai di data pegawai (akhir = tahun-bulan) */\nfunction hentiKartu(m,L){const M=Y+'-'+String(m).padStart(2,'0'),nama=new Map(),kons=!SIM.PRS||SIM.PRS.peran()!=='user';L.forEach(r=>r.L.forEach(l=>{if(l.st!=='Bukan pegawai')nama.set(N(l.n),l.n)}));\n const P=(S().pegawai||[]).filter(p=>nama.has(N(p.n))),stop=P.filter(p=>p.akhir===M),lewat=P.filter(p=>p.akhir&&p.akhir<M&&p.akhir.slice(0,4)===String(Y)),bisa=P.filter(p=>!p.akhir&&lamaST(p.st)==='Tetap');let h='';\n if(lewat.length)h+=`<p class=\"note w\" style=\"margin-top:12px\">${lewat.map(p=>esc(p.n)+' ditandai berhenti di '+BLNL[+p.akhir.slice(5,7)-1]).join(', ')}, tetapi masih digaji di bulan ini. Batalkan tandanya bila masih bekerja. Bila ini pembayaran untuk mantan pegawai, aturan hitungnya berbeda dan belum dihitung di sini.${kons?lewat.map(p=>` <button type=\"button\" class=\"btn s o\" data-g21=\"aktif\" data-n=\"${esc(p.n)}\">Batalkan tanda ${esc(p.n)}</button>`).join(''):''}</p>`;\n if(stop.length&&m<12){const J=new Map();for(let k=m+1;k<=12;k++)g21(k).forEach(r=>r.L.forEach(l=>{if(l.st!=='Bukan pegawai'&&!J.has(N(l.n)))J.set(N(l.n),k)}));const X=stop.filter(p=>J.has(N(p.n)));if(X.length)h+=`<p class=\"note w\" style=\"margin-top:12px\">${X.map(p=>esc(p.n)+' masih digaji di '+BLNL[J.get(N(p.n))-1]).join(', ')}, padahal ditandai berhenti di ${BLNL[m-1]}. Periksa lagi bulan berhentinya.</p>`}\n if(m===12||!kons)return h;\n h+=stop.length?`<div class=\"acts\" style=\"justify-content:flex-start;margin-top:10px\">${stop.map(p=>`<button type=\"button\" class=\"btn s o\" data-g21=\"aktif\" data-n=\"${esc(p.n)}\">${esc(p.n)} tidak jadi berhenti</button>`).join('')}</div>`:'';\n if(bisa.length)h+=`<div class=\"acts g21h\" style=\"justify-content:flex-start;align-items:flex-end;margin-top:12px\"><label style=\"display:grid;gap:4px\">Pegawai yang berhenti<select aria-label=\"Pegawai yang berhenti\" style=\"min-height:42px;padding:0 10px;border:1px solid var(--line);border-radius:10px;background:var(--card)\"><option value=\"\">Pilih nama</option>${bisa.map(p=>`<option value=\"${esc(p.n)}\">${esc(p.n)}</option>`).join('')}</select></label><button type=\"button\" class=\"btn s\" data-g21=\"henti\" data-m=\"${m}\">Terakhir bekerja ${BLNL[m-1]}</button></div>`;return h}\nfunction kartu(m){const L=g21(m);if(!L.length)return '';const A=new Map();"],
  ["PPh 21: keterangan Desember", "${m===12?'<b>Desember dihitung ulang setahun dengan tarif Pasal 17, jadi angka TER di sini hanya perkiraan.</b> ':''}", "${m===12?'Desember: PPh setahun (tarif Pasal 17) dikurangi yang sudah dipotong Januari sampai November. ':''}"],
  ["PPh 21: tombol nihil dan lebih potong", "${r.p>0&&x.jenis==='Biaya'&&!x.pphJ&&r.cara!=='anggapan'&&Math.abs(r.beda||0)<=1?", "${r.p!=null&&(r.p||/^(isi|master|deskripsi)$/.test(r.cara))&&x.jenis==='Biaya'&&!x.pphJ&&r.cara!=='anggapan'&&Math.abs(r.beda||0)<=1?"],
  ["PPh 21: tulisan tombol", "data-g21=\"potong\" data-id=\"${r.id}\">Catat potongan Rp${rp(r.p)}</button>", "data-g21=\"potong\" data-id=\"${r.id}\">${r.p>0?'Catat potongan Rp'+rp(r.p):r.p<0?'Catat pengembalian Rp'+rp(-r.p):'Catat PPh nihil'}</button>"],
  ["PPh 21: kelebihan potong di buku", "karena TER memakai seluruh bruto sebulan.</b> Ubah tarif PPh di transaksinya.`:''}</p>`", "${r.L.some(l=>l.th)?'karena di masa terakhir dihitung ulang setahun':'karena TER memakai seluruh bruto sebulan'}.</b>${betul(r)}`:r.kurang<-1&&r.L.some(l=>l.th)?` <b style=\"color:var(--red)\">Menurut hitungan setahun lebih potong Rp${rp(-r.kurang)}.</b> Dikembalikan ke pegawai.${betul(r)}`:''}</p>`"],
  ["PPh 21: kolom nilai", "<td class=\"r\"><b>${n0(l.p)}</b></td></tr>`),'stack')", "<td class=\"r\"><b>${rpM(l.p)}</b></td></tr>`),'stack')"],
  ["PPh 21: catat semua sekaligus", " const x=S().docs.find(d=>d.id===id);if(!x)return;\n if(a==='simpan'){const L=[...F.", " if(a==='henti'||a==='aktif'){const n=a==='henti'?b.closest('.g21h').querySelector('select').value:b.dataset.n;if(!n){toast('Pilih nama pegawainya dulu');return}const p=(S().pegawai||[]).find(z=>N(z.n)===N(n));if(!p){toast('Belum ada di data pegawai');return}if(a==='henti')p.akhir=Y+'-'+String(b.dataset.m).padStart(2,'0');else delete p.akhir;logAct(a==='henti'?'Menandai pegawai berhenti':'Membatalkan tanda berhenti',p.n+(a==='henti'?' · '+BLNL[b.dataset.m-1]+' '+Y:''));SIM.commit();ulang();toast(a==='henti'?p.n+' berhenti di '+BLNL[b.dataset.m-1]+'. PPh 21-nya dihitung ulang':'Tanda berhenti '+p.n+' dibatalkan');return}\n if(a==='iur'){const B=[...b.closest('.g21i').querySelectorAll('tr[data-n]')].map(r=>({p:(S().pegawai||[]).find(z=>N(z.n)===N(r.dataset.n)),j:r.querySelector('[data-i=j]').value,v:+r.querySelector('[data-i=v]').value||0})).filter(o=>o.p&&o.j!=='?');if(!B.length){toast('Pilih dulu program iuran pegawainya');return}const k=B.find(o=>o.v<0||o.j==='isi'&&!o.v);if(k){toast('Isi jumlah iuran '+k.p.n+' setahun');return}\n  B.forEach(({p,j,v})=>{const l=p.iur||{};p.iur={j};if(l.isi)p.iur.isi=l.isi;if(j==='isi')p.iur.isi={...(l.isi||{}),[Y]:v};else if(j&&v)p.iur.dasar=v});logAct('Mengisi iuran JHT dan pensiun',B.length+' pegawai');SIM.commit();ulang();toast('Iuran '+B.length+' pegawai disimpan');return}\n if(a==='bpa1'){const m=+b.dataset.m;if(b.dataset.f==='xlsx'){window.__unduhCet('bpa1',m).catch(e=>toast('Gagal membuat Excel: '+e.message));return}const h=bpa1(m);if(!h.xml){toast(h.galat[0]?'Belum bisa: '+h.galat[0]:'Belum ada BPA1 di bulan ini');return}saveFile('BPA1_'+String(m).padStart(2,'0')+Y+'.xml',new TextEncoder().encode(h.xml),'application/xml');logAct('Mengunduh BPA1',BLNL[m-1]+' '+Y+' · '+h.baris.length+' pegawai');return}\n if(a==='semua'){const m=+b.dataset.m,C=siapCatat(g21(m)).filter(r=>!locked(r.x.tgl));if(!C.length){toast('Periode ini sudah dikunci');return}const t=C.reduce((s,r)=>s+r.p,0);if(!window.__dua('PPh 21 '+C.length+' transaksi gaji '+BLNL[m-1]+', jumlah Rp'+rpM(t).replace('–','0')+', dicatat di pembayaran gajinya dan masuk utang pajak.'))return;\n  C.forEach(r=>{const x=S().docs.find(d=>d.id===r.id);if(!x)return;x.pphJ='PPh 21';x.pphT=r.p/calc(SIM.clone(x)).dpp});logAct('Mencatat potongan PPh 21',BLNL[m-1]+' · '+C.length+' transaksi · Rp'+rp(t));SIM.commit();ulang();toast('PPh 21 '+C.length+' transaksi dicatat');return}\n const x=S().docs.find(d=>d.id===id);if(!x)return;\n if(a==='simpan'){const L=[...F."],
  ["PPh 21: nihil dan lebih potong boleh dicatat", "if(!r||!(r.p>0))return;\n  if(!window.__dua('PPh 21 Rp'+rp(r.p)+' dipotong dari pembayaran gaji ini dan masuk utang pajak.'))return;", "if(!r||r.p==null||x.pphJ)return;\n  if(!window.__dua(r.p<0?'PPh 21 Rp'+rp(-r.p)+' dikembalikan ke pegawai lewat pembayaran gaji ini dan mengurangi utang pajak.':'PPh 21 Rp'+rp(r.p)+' dipotong dari pembayaran gaji ini dan masuk utang pajak.'))return;"],
  ["BPMP: satu baris per pegawai per masa", "docsM(m,x=>x.jenis==='Biaya'&&x.pphJ==='PPh 21').forEach(x=>{const p=P.find(z=>z.n===x.mitra);if(!p){warn.push(x.no+': '+x.mitra+' belum ada di Pihak lain > Karyawan (PTKP)');}\n    if(p&&p.st!=='Tetap')return;rows.push([null,m,Y,'Resident',p?p.nik:idOf(x.mitra),null,p?p.ptkp:'TK/0',p?p.pos||'Pegawai':'Pegawai','N/A','21-100-01',x.dpp,null,npwpS()+'000000',dtx(x.tgl)])});", "const kc=s=>String(s||'').trim().toLowerCase().replace(/\\s+/g,' '),G=new Map(),RG=window.__g21?window.__g21(m):[];\n   docsM(m,x=>x.jenis==='Biaya'&&x.pphJ==='PPh 21').forEach(x=>{const L=RG.filter(r=>r.id===x.id).flatMap(r=>r.L);(L.length?L:[{n:x.mitra,b:x.dpp}]).forEach(l=>{if(l.st==='Bukan pegawai')return;if(m<12&&(P.find(z=>kc(z.n)===kc(l.n))||{}).akhir===Y+'-'+String(m).padStart(2,'0')){const w=l.n+' berhenti di masa ini: memakai BPA1, bukan BPMP';if(!warn.includes(w))warn.push(w);return}const g=G.get(kc(l.n));if(!g)G.set(kc(l.n),{n:l.n,b:l.b,tgl:x.tgl,no:x.no});else{g.b+=l.b;if(x.tgl>g.tgl)g.tgl=x.tgl}})});\n   if(m===12){if(G.size)warn.push('Desember memakai BPA1 (bukti potong tahunan), bukan BPMP. Unduh lewat baris BPA1 di bawah');G.clear()}\n   G.forEach(g=>{const p=P.find(z=>kc(z.n)===kc(g.n));if(!p)warn.push(g.no+': '+g.n+' belum ada di Pihak lain > Karyawan (PTKP)');\n    if(p&&p.st!=='Tetap')return;rows.push([null,m,Y,'Resident',p?p.nik:idOf(g.n),null,p?p.ptkp:'TK/0',p?p.pos||'Pegawai':'Pegawai','N/A','21-100-01',g.b,null,npwpS()+'000000',dtx(g.tgl)])});"],
  ["PPh 21: label tarif Desember", "' <small class=\"hint\">TER '+kateg(l.ptkp)+'</small>'", "' <small class=\"hint\">'+(l.th?'hitung setahun':'TER '+kateg(l.ptkp))+'</small>'"],
  ["PPh 21: betulkan potongan", " if(a==='potong'){if(locked(x.tgl))", " if(a==='betul'){if(locked(x.tgl)){toast('Periode ini sudah dikunci');return}const r=g21(mon(x.tgl)).find(q=>q.id===id);if(!r||r.cara!=='buku'||!r.L.length||x.jenis!=='Biaya')return;const v=r.pot+r.kurang;if(!window.__dua('PPh 21 di transaksi ini diubah dari Rp'+rpM(r.pot).replace('–','0')+' menjadi Rp'+rpM(v).replace('–','0')+'. Kas dan utang pajaknya ikut berubah. Bila SPT masa ini sudah dilapor, perlu pembetulan.'))return;\n  x.pphJ='PPh 21';x.pphT=v/calc(SIM.clone(x)).dpp;logAct('Membetulkan potongan PPh 21',(x.mitra||'')+' · Rp'+rp(v));SIM.commit();ulang();toast('PPh 21 dibetulkan');return}\n if(a==='potong'){if(locked(x.tgl))"],
  ["PPh 21: kompensasi lebih potong di daftar setoran", "function bayarRows(){const rows=[];", "function bayarRows(){const rows=[],K21=PajakInti.kompensasi21(TX.pph21).bayar;"],
  ["PPh 21: kompensasi lebih potong di daftar setoran 2", "['PPh 21',TX.pph21[m],", "['PPh 21',K21[m],"],
  ["PPh 21: kompensasi di kewajiban masa", "function kew(m){const gj=", "/* PPh 21 semua masa, termasuk yang belum dicatat. Hanya perlu dihitung bila ada pegawai berhenti sebelum masa itu */\nwindow.__komp21=m=>{const Y4=String(Y),a=(SIM.S.pegawai||[]).filter(p=>p.akhir&&p.akhir.slice(0,4)===Y4).map(p=>+p.akhir.slice(5,7)).filter(k=>k<=m),d=a.length?Math.min(...a):m;return PajakInti.kompensasi21(Array.from({length:13},(_,k)=>k>=d&&k<=m?TX.pph21[k]+(window.__g21Lebih?window.__g21Lebih(k).p:0):0))};\nfunction kew(m){const K21=window.__komp21(m);const gj="],
  ["PPh 21: kompensasi di kewajiban masa 2", "buku:TX.pph21[m]+gj.p,wajib:TX.pph21[m]+gj.p", "buku:TX.pph21[m]+gj.p,wajib:K21.bayar[m]"],
  ["PPh 21: kompensasi di rincian per akun", "lain=K-pk-jln;", "k21=L.filter(r=>r.g==='Kewajiban'&&r.pj==='PPh 21').reduce((s,r)=>s+r.p,0),q21=window.__komp21(m),lain=K-pk-jln-k21+q21.bayar[m],rek21=[];if(q21.pakai[m]>.5)rek21.push(['PPh 21 dikurangi lebih potong bulan sebelumnya',-q21.pakai[m]]);if(q21.sisa[m]>.5)rek21.push(['PPh 21 lebih potong, dibawa ke masa berikut',-q21.sisa[m]]);"],
  ["PPh 21: baris kompensasi","<div><span>PPh yang harus disetor (21, 23, 4(2), 22, 26, 25)</span>","${rek21.map(([t,v])=>`<div><span>${t}</span><b>${n0(v)}</b></div>`).join('')}<div><span>PPh yang harus disetor (21, 23, 4(2), 22, 26, 25)</span>"],
  ["PPh 21: tarif dikosongkan bila dihitung setahun","<td class=\"r\">${pt(l.t)}</td>","<td class=\"r\">${l.th?\"–\":pt(l.t)}</td>"],
  ["BPA1: cetakan DJP"," l9:{l:'Lampiran 9 penyusutan'"," bpa1:{l:'PPh 21 pegawai tetap tahunan / berhenti',cv:'BPA1 Excel to XML',per:'masa',build(m){const h=window.__bpa1(m);return {n:h.baris.length,warn:[...h.galat,...h.catatan],sheets:[['DATA',[['NPWP Pemotong',null,npwpS()],[],[null,...PajakInti.BPA1_KOLOM.map(k=>k[0])],...h.baris.map(b=>[null,...PajakInti.BPA1_KOLOM.map(([,k])=>k==='WithholdingDate'&&b.v[k]?dtx(b.v[k]):b.v[k])])]]]}}},\n l9:{l:'Lampiran 9 penyusutan'"],
  ["BPA1: unduh dari kartu gaji","PG['cetakan-djp']=","window.__unduhCet=unduhCet;\nPG['cetakan-djp']="],
  ['pintu untuk jembatan', 'window.ST=ST;route();', 'window.ST=ST;window.__ui={toast:t=>toast(t),rerender:()=>rerender()};\n/*ADDON*/\nSIM.segarTahun();route();']
];

let app = script.text;
for (const [name, before, after] of PATCHES) {
  const count = app.split(before).length - 1;
  if (count !== 1) throw new Error(`Sambungan "${name}" cocok ${count} kali di desain (harus 1). Sesuaikan tools/build-ui.mjs.`);
  app = app.replace(before, () => after);
}
/* sambungan yang di desain muncul lebih dari sekali */
const PERSEDIAAN = '(ST.per===12?348:ST.per*30.4)';
if (app.split(PERSEDIAAN).length !== 4) throw new Error('Rumus umur persediaan di desain berubah.');
app = app.replaceAll(PERSEDIAAN, '(ST.per>=TAHUN.bulan?TAHUN.keHari:ST.per*30.4)');
/* status lapor/setor dibandingkan dengan hari ini, bukan dengan akhir tahun buku yang sedang dibuka */
for (const [from, to] of [['function laporRows(){', '\n return rows}'], ['function bayarRows(){', '\n return rows}'], ['function pemenuhan(m){', 'perluLapor}})}']]) {
  const part = between(app, from, to);
  app = app.slice(0, part.start) + from + part.text.replace(/\bPOS\b/g, from.includes('pemenuhan') ? 'SIM.HARI' : 'HARI') + to + app.slice(part.end);
}
/* pasangan tanpa nama pihak tidak boleh mengisi nomor faktur otomatis */
app = app.replaceAll("o.t!=='Beda nilai'", "o.t!=='Beda nilai'&&o.how!=='tanpa nama'");
/* rincian per akun memakai batas selisih yang sama */
{
  const part = between(app, 'function rinciBC(m){', 'const _bv=PG[');
  app = `${app.slice(0, part.start)}function rinciBC(m){${part.text.replace(/<=1000\b/g, '<=window.__ambang()').replace(/>1000\b/g, '>window.__ambang()')}const _bv=PG[${app.slice(part.end)}`;
}
/* rincian satu sel KK ekualisasi: penyebab dan penjelasan yang tersimpan, digambar addon-sp2dk.js */
{
  const awal = '<div class="grid g2" style="margin-top:16px"><div class="card"><h3>${esc(p.n)} · ${BLNL[+sm-1]}</h3>', akhir = 'paraf penyusun.</p></div></div>';
  const part = between(app, awal, akhir);
  app = `${app.slice(0, part.start)}\${window.__eqRincian(p,c)}${app.slice(part.end)}`;
}
/* layar rekonsiliasi fiskal digambar addon-fiskal.js; hitungannya sama dengan PPh Badan, jadi hitungan kedua dibuang */
{
  const layar = between(app, "PG['rekon-fiskal']=()=>{", '+mockNote};');
  app = `${app.slice(0, layar.start)}window.__kwCard=kwCard;PG['rekon-fiskal']=()=>'';/* tempat menu; layarnya dipasang addon */${app.slice(layar.end)}`;
  const hitung = between(app, 'function hitungFiskal(list,semua){', 'pph:R(fas*0.11+(pkp-fas)*0.22)}}');
  app = app.slice(0, hitung.start) + app.slice(hitung.end);
}
/* PPh Badan: satu hitungan di web/pph-badan.js untuk semua layar; layar PPh Badan dan simulasi digambar addon-badan.js */
{
  const hitung = between(app, 'const rg=Object.values((sp.saPajak||{}).rugi||{})', 'pre,komp,rg}}');
  app = `${app.slice(0, hitung.start)}const pered=L.pj+(lr?+lr.pj||0:0),fin=sp.skema==='final';
 /* batas Pasal 31E memakai seluruh penghasilan, termasuk yang final dan di luar usaha */
 const bruto=Object.entries(E.bal).reduce((s,[a,v])=>a[0]==='4'?s-v:s,0)+(lr?(+lr.pj||0)+Math.max(0,+lr.lain||0):0);
 const H=PphBadan.hitung({tahun:Y,skema:sp.skema,op:PphBadan.orangPribadi(sp.bentuk),fiskal,omzet:pered,bruto,rugi:(sp.saPajak||{}).rugi,kredit:kreditPph(cut),final:fin?finalBln().slice(1,mon(cut)+1).reduce((s,v)=>s+v,0):null,finalSetor:setorPph('PPh final 0,5%',cut)});
 return {...H,E,L,kor,pered,pre,omzetFinal:fin?omzetBln().slice(1,mon(cut)+1).reduce((s,v)=>s+v,0):0}}
/* omzet per bulan dari jurnal penjualan, selain jasa konstruksi yang sudah kena PPh final tersendiri */
const omzetBln=()=>{const o=Array(13).fill(0);docs.forEach(x=>(x.J||[]).forEach(j=>{if(/^40/.test(j.a)&&j.a!=='4004-03')o[mon(x.tgl)]+=j.k-j.d}));return o};
const finalBln=()=>PphBadan.finalBulan(Y,omzetBln(),PphBadan.orangPribadi(S.setup.bentuk));
/* setoran untuk masa di tahun ini; setoran Desember tahun lalu (masa 0) bukan kredit tahun ini */
const setorPph=(pj,cut)=>SETOR.filter(s=>s.pajak===pj&&s.masa>=1&&(s.tgl<=cut||cut>=Y+'-12-31')).reduce((s,x)=>s+x.nilai,0);
/* PPh yang dipotong atau dipungut pihak lain tahun ini. Saldo awal dan jurnal penyelesaian pajak tahun lalu tidak ikut,
   begitu juga PPh 4(2) karena final */
function kreditPph(cut){const D0=docs.filter(x=>x.tgl<=cut&&!(x.J||[]).some(j=>/^(2191-03|1651)/.test(j.a)));
 const mut=a=>Math.max(0,R(D0.reduce((s,x)=>s+(x.J||[]).filter(j=>j.a===a).reduce((t,j)=>t+j.d-j.k,0),0)));
 const final=D0.reduce((s,x)=>s+(x.jlm||[]).filter(j=>j&&j.side==='dipot'&&j.pphJ==='PPh 4(2)').reduce((t,j)=>t+(+j.pph||0),0),0);
 return {pph25:setorPph('PPh 25',cut),pph22:mut('1423-04'),pph23:mut('1423-05'),lain:Math.max(0,mut('1423-02')-final)}}${app.slice(hitung.end)}`;
  for (const [awal, ganti] of [["PG['rekap-pph']=()=>{", "PG['rekap-pph']=()=>'';/* tempat menu; layarnya dipasang addon */"], ['PG.simulasi=()=>{', "PG.simulasi=()=>'';/* tempat menu; layarnya dipasang addon */"]]) {
    const layar = between(app, awal, '+mockNote};');
    app = app.slice(0, layar.start) + ganti + app.slice(layar.end);
  }
}
/* Batas waktu dan sanksi pajak: satu rumus untuk semua layar. Batas di hari Sabtu atau Minggu digeser ke Senin; bunga dihitung
   per setoran, per bulan kalender (bagian bulan dihitung penuh), paling lama 24 bulan (UU KUP Pasal 9 ayat 2a). */
{
  const tukar = (nama, awal, ganti) => { if (app.split(awal).length !== 2) throw new Error(`Sanksi (${nama}): teks tidak ditemukan tepat satu kali.`); app = app.replace(awal, () => ganti); };
  app = app.replaceAll('D(m+1,15)', 'due15(m)');
  tukar('batas', 'const due20=m=>D(m+1,20),dueEnd=m=>D(m+1,lastDay(m+1));', `const geser=t=>{const h=new Date(t+'T00:00:00').getDay();return h===6?addD(t,2):h===0?addD(t,1):t};
const due15=m=>geser(D(m+1,15)),due20=m=>geser(D(m+1,20)),dueEnd=m=>geser(D(m+1,lastDay(m+1)));
const bulanTelat=(due,tgl)=>{if(!tgl||tgl<=due)return 0;const [y,m,d]=due.split('-').map(Number),[Y1,M1,D1]=tgl.split('-').map(Number);return Math.min(24,Math.max(1,(Y1-y)*12+M1-m+(D1>d?1:0)))};
/* ss: setoran [{tgl,nilai}]. bayar = bunga atas yang sudah disetor telat, sisa = bunga atas yang belum disetor sampai hari ini */
const bungaSetor=(wajib,due,ss,hari=HARI)=>{let sisa=wajib,bayar=0,blnBayar=0;[...ss].sort((a,b)=>a.tgl<b.tgl?-1:1).forEach(s=>{const v=Math.min(sisa,s.nilai),b=v>0?bulanTelat(due,s.tgl):0;bayar+=v*KMK*b;blnBayar=Math.max(blnBayar,b);sisa-=v});
 const kurang=sisa>1000?sisa:0,bln=kurang?bulanTelat(due,hari):0;return {bayar:R(bayar),sisa:R(kurang*KMK*bln),kurang,bln,blnBayar}};`);
  tukar('bunga setoran', 'bunga:R(v*KMK*bln),paid', 'bunga:bungaSetor(v,due,ss).bayar,paid');
  tukar('bunga pemenuhan', 'const bunga=R((kurang>1000?kurang:(lateS?r.wajib:0))*KMK*Math.ceil(lateS/30));', 'const hitung=SIM.bungaSetor(r.wajib,r.setor,ss),bunga=hitung.bayar+hitung.sisa;');
  tukar('isi pemenuhan', 'return {...r,m,disetor,tglS,', 'return {...r,sptJ:r.spt,hitung,m,disetor,tglS,');
  tukar('denda yang belum lapor', "denda:s&&late>0?denda:0,bpe:s?s.bpe:''})})}", "denda:s&&late>0?denda:0,potensi:st==='Belum lapor'?denda:0,bpe:s?s.bpe:''})})}");
  tukar('SPT Tahunan belum lapor', "lapor:'',st:'Belum lapor',cls:'p-bad',denda:0,bpe:''});", "lapor:'',st:bd<HARI?'Belum lapor':'Jatuh tempo '+fd(bd),cls:bd<HARI?'p-bad':'p-warn',denda:0,potensi:bd<HARI?1000000:0,bpe:''});");
  tukar('denda di layar', "<td class=\"r\">${r.denda?rp(r.denda):''}</td><td>${r.bpe||''}</td>", "<td class=\"r\">${r.denda?rp(r.denda):r.potensi?rp(r.potensi)+' <small class=\"hint\">perkiraan</small>':''}</td><td>${r.bpe||''}</td>");
  /* angka SPT yang kosong berarti belum diketahui, bukan nol; daftar bukti potong yang belum diunggah juga */
  /* PPh per jenis: akun gabungan 2191-02 hanya tampil bila datanya masih memakainya (lihat addon-hakwajib) */
  tukar('PPh gabungan: daftar akun', '["2191-02","Utang PPh Potput (21/22/23/4(2))","UDMXJ",', '["2191-02","Utang PPh gabungan (akun lama)","",');
  tukar('PPh gabungan: COA Coretax', '["2191-02","Utang PPh Potput (21/22/23/4(2))",2,"Liabilitas Jangka Pendek","","UDMXJ",', '["2191-02","Utang PPh gabungan (akun lama)",2,"Liabilitas Jangka Pendek","","",');
  tukar('PPh gabungan: buang bila kosong', ' setCoaJenis(S.setup.jenisUsaha,usedCodes(S));', " {const u=usedCodes(S);setCoaJenis(S.setup.jenisUsaha,u);if(!u.includes('2191-02')&&!((S.ext||{}).coa||{})['2191-02'])delete COA['2191-02']}");
  tukar('PPh gabungan: saran', "[/(hutang|utang)\\s*pph|pph.*(jasa|maklon)/,'2191-02',85]", "[/pph.*(jasa|maklon)/,'2191-05',75]");
  tukar('PPh tanpa jenis tidak ditebak', " const hit=KAMUS.filter(([re,a])=>bisa(a)&&inK(a)&&re.test(n));", " if(kl==='2'&&/pph|pajak/.test(n)&&!KAMUS.some(([re,a])=>/^2191/.test(a)&&re.test(n)))return {a:'',c:0,why:'Pilih jenis pajaknya: PPh 21, 22, 23, 26, 4(2), PPh Badan, atau PPN'};\n const hit=KAMUS.filter(([re,a])=>bisa(a)&&inK(a)&&re.test(n));");
  app = app.replace(/\[\/pph\.\*\\b\(29\|badan\)\\b\/,'2191-03'/, () => "[/(pph|pajak).*\\b(29|badan)\\b/,'2191-03'");
  tukar('uji: angka SPT kosong', " return [\n  {k:'ppnK',g:'Kewajiban',n:'PPN keluaran'", " const isi=(s,k)=>!s||s.nilai[k]==null||s.nilai[k]===''?null:+s.nilai[k]||0,uAda=sU&&Object.keys(sU.nilai).some(k=>/^pph/.test(k)&&sU.nilai[k]!=null&&sU.nilai[k]!==''),fin=SIM.S.setup.skema==='final',setF=sum(SETOR.filter(s=>s.pajak==='PPh final 0,5%'&&s.masa===m),s=>s.nilai);\n return [\n  {k:'ppnK',g:'Kewajiban',n:'PPN keluaran'");
  tukar('uji: PPN keluaran', "c:sP?+sP.nilai.ppnK||0:null", "c:isi(sP,'ppnK')");
  tukar('uji: PPN masukan', "c:sP?+sP.nilai.ppnM||0:null", "c:isi(sP,'ppnM')");
  tukar('uji: PPh 21', "c:s21?+s21.nilai.pph||0:null", "c:isi(s21,'pph')");
  tukar('uji: Unifikasi', "const u=sU?window.__uniSpt(sU):null;return {k:'unif'+c", "const u=uAda?window.__uniSpt(sU):null;return {k:'unif'+c");
  tukar('uji: PPN bersih', "c:sP?(+sP.nilai.ppnK||0)-(+sP.nilai.ppnM||0):null", "c:isi(sP,'ppnK')==null||isi(sP,'ppnM')==null?null:isi(sP,'ppnK')-isi(sP,'ppnM')");
  tukar('uji: bukti potong diterima', "c:bpB||bpC?bpC:null", "c:(bpB||bpC)&&C.bp.length?bpC:null");
  tukar('uji: PPh final', "  {k:'ppnM',g:'Hak',n:'PPN masukan dikreditkan'", "  ...(fin?[{k:'final',g:'Kewajiban',n:'PPh final 0,5%',b:SIM.finalBln()[m]||0,c:setF||null,src:'Setoran (NTPN)'}]:[]),\n  {k:'ppnM',g:'Hak',n:'PPN masukan dikreditkan'");
  tukar('due15 di lapisan layar', ',due20}', ',due20,due15}');
  tukar('ekspor SIM', 'const SIM={Y,POS,HARI,', 'const SIM={bungaSetor,bulanTelat,due15,Y,POS,HARI,');
}
/* koleksi aturan pajak tetap satu sumber: pajak.js */
const rules = between(fs.readFileSync(path.join(ROOT, 'pajak.js'), 'utf8'), 'const ATURAN = [', '\n];').text;
const addon = ['addon.js', 'addon-pajak.js', 'addon-bupot.js', 'addon-spt.js', 'addon-cocok.js', 'addon-sp2dk.js', 'addon-fiskal.js', 'addon-badan.js', 'addon-neraca.js', 'addon-coa.js', 'addon-bukuklien.js', 'addon-jenis.js', 'addon-bahan.js', 'addon-input.js', 'addon-rekap.js', 'addon-umur.js', 'addon-hakwajib.js', 'addon-monitor.js', 'addon-dokumen.js', 'addon-bacaspt.js', 'addon-formspt.js', 'addon-sptbadan.js', 'addon-unduh.js'].map(name => fs.readFileSync(path.join(ROOT, 'tools', name), 'utf8')).join('\n');
/* tahun yang ditulis di teks layar mengikuti tahun buku yang dibuka */
app = yearText(app, [app.indexOf('function genSeed()'), app.indexOf('/* ====== pajak per masa dari buku')]);
app = app.replace('/*ADDON*/', () => `window.ATURAN_PAJAK=[${rules}\n];\n${addon}`);

const note = `Dibuat oleh tools/build-ui.mjs dari "${SOURCE}". Jangan diedit manual.`;
fs.mkdirSync(path.join(ROOT, 'web'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'web', 'app.js'), `/* ${note} */\n${app}\n`);
/* Mesin jurnal untuk server: potongan yang sama persis dengan web/app.js, supaya server tidak punya rumus sendiri (lihat server/jurnal.mjs) */
const potong = (start, end) => { const p = between(app, start, end); return start + p.text + end; };
fs.writeFileSync(path.join(ROOT, 'server', 'mesin.js'), `/* ${note} */
'use strict';
function buatMesin() {
${potong('/* ====== MESIN SIMULASI', 'window.SIM=SIM;')}
const SS=()=>S;
${potong("const isBrg=n=>!!n&&BRG.some(b=>b.n===n);", 'return mv.length?mv:null};')}
${potong('const KA=()=>{', '};')}
${potong('window.__calcFx=(x,_calc)=>{', 'x.kursBuku=x.totalV?x.total/x.totalV:k;return x};')}
${potong('window.__revalFx=(ds,vch,calcF)=>{', 'a.id-b.id)};')}
/* menghitung satu tahun buku lalu membaca hasilnya; tidak menyimpan apa pun */
return {contoh:()=>genSeed(),awal:book=>TahunBuku.awal(book),kenal:a=>!!(window.COA_INDUK_NAMA(a)||COA_EXTRA[a]||/^1101-\\d\\d$/.test(a)),hitung(book,y,baca){const lama=[S,Y,POS];
 try{Y=y;POS=y+'-12-31';S=TahunBuku.sajikan(clone(book),y,tutupTahun);rebuild();return baca({S,docs,SA,engine,MITRA})}
 finally{[S,Y,POS]=lama;[docs,BRG,MITRA,DRAFT,SETOR,ASET,EM,MON,SPT,BUPOT].forEach(L=>{L.length=0});Object.keys(SA).forEach(k=>delete SA[k])}}};
}
`);
fs.writeFileSync(path.join(ROOT, 'web', 'style.css'), `/* ${note} */\n${css}\n`);
fs.writeFileSync(path.join(ROOT, 'index.html'), `<!DOCTYPE html>
<!-- ${note} -->
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Simulasi Pembukuan Pajak</title>
<link rel="icon" href="data:,">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="web/style.css">
<link rel="stylesheet" href="web/masuk.css">
<script>new MutationObserver${labels}</script>
</head>
<body>${shell}<script src="ai.js"></script>
<script src="tax.js"></script>
<script src="web/pajak-inti.js"></script>
<script src="web/bukti-potong.js"></script>
<script src="web/spt-masa.js"></script>
<script src="web/form-spt.js"></script>
<script src="web/spt-badan.js"></script>
<script src="web/baca-spt.js"></script>
<script src="web/cocok-coretax.js"></script>
<script src="web/sp2dk.js"></script>
<script src="web/rekon-fiskal.js"></script>
<script src="web/pph-badan.js"></script>
<script src="web/tahun-buku.js"></script>
<script src="web/coa-klien.js"></script>
<script src="web/minta-data.js"></script>
<script src="web/rekap.js"></script>
<script src="web/per-nama.js"></script>
<script src="web/laporan-pdf.js"></script>
<script src="web/buku-klien.js"></script>
<script src="web/hak-wajib.js"></script>
<script type="module" src="web/bridge.mjs"></script>
</body>
</html>
`);
console.log(`Selesai: index.html, web/app.js, web/style.css (${PATCHES.length} sambungan)`);
