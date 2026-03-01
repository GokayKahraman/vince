'use strict';
const fs = require('fs');
const path = require('path');
const p = path.join(__dirname, '../dist/generated/prisma/client.js');
function patch() {
  if (!fs.existsSync(p)) return;
  let code = fs.readFileSync(p, 'utf8');
  if (code.includes('import.meta.url')) {
    code = code.replace(
      /globalThis\s*\[\s*['"]__dirname['"]\s*\]\s*=\s*path\.dirname\(\s*\(\s*0\s*,\s*node_url_1\.fileURLToPath\)\(\s*import\.meta\.url\s*\)\s*\);/,
      "globalThis['__dirname'] = __dirname;"
    );
    fs.writeFileSync(p, code);
  }
}
setInterval(patch, 2000);
patch();
