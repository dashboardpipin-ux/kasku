// Membuat satu berkas HTML berisi aplikasi + data contoh: node tests/buat-pratinjau.js
const fs = require('fs'), path = require('path'), r = path.join(__dirname, '../docs/'), rd = f => fs.readFileSync(r + f, 'utf8');
let h = rd('index.html').replace(/<meta http-equiv.*\n/, '').replace(/<link .*\n/g, '').replace('</head>', () => '<style>' + rd('app.css') + '</style></head>').replace('KasKu</title>', 'KasKu pratinjau</title>');
h = h.replace(/<script src="(.*?)"><\/script>/g, (_, f) => '<script>' + rd(f).replace(/<\/script/g, '<\\/script') + '</script>').replace('</body>', () => "<script>setTimeout(()=>{if(!list('accounts').length)ACT.demo()},400)</script></body>");
fs.writeFileSync(path.join(__dirname, '../kasku-pratinjau.html'), h);
