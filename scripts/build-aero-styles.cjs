// Regenerar após editar uma das folhas abaixo; o Fluid original não é alterado.
const fs = require('node:fs');
const path = require('node:path');
const names = ['style', 'premium-theme', 'pingo', 'call-system', 'slash-commands', 'chat-fluid', 'notification-studio', 'appearance-memory'];
let output = '@layer wc-legacy,wc-material,wc-visibility;\n@layer wc-legacy{\n';
for (const name of names) {
  let css = fs.readFileSync(path.join(__dirname, '../client/css', name + '.css'), 'utf8');
  css = css.replace(/!important\b/gi, '').replace(/url\((['"]?)([^)'"\s]+)\1\)/g, (all, quote, value) => {
    if (/^(?:data:|https?:|\/|#)/.test(value)) return all;
    return 'url("' + path.posix.normalize('/css/' + value) + '")';
  });
  output += '\n/* ' + name + ' */\n' + css + '\n';
}
fs.writeFileSync(path.join(__dirname, '../client/css/aero-compat.css'), output + '\n}\n');
console.log('Compatibilidade Aero atualizada.');
