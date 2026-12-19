// Membundel adegan 3D ke docs/adegan.js. Pakai: npm install && npm run bangun
import { rolldown } from 'rolldown';
const di = (f) => new URL(f, import.meta.url).pathname, tiga = di('node_modules/three');
const b = await rolldown({ input: di('adegan.js'), resolve: { alias: { three: tiga + '/build/three.module.js', tambahan: tiga + '/examples/jsm' } } });
await b.write({ file: di('../docs/adegan.js'), format: 'esm', minify: true, banner: '/* Memuat three.js (c) 2010-2026 three.js authors, lisensi MIT */' });
