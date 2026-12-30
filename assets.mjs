import fs from 'node:fs';fs.mkdirSync('public',{recursive:true});for(const f of ['192.png','512.png','icon.svg','manifest.webmanifest','sw.js'])fs.copyFileSync(f,'public/'+f)
