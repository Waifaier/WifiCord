// Baixa o binário standalone do yt-dlp (https://github.com/yt-dlp/yt-dlp) pra
// dentro do projeto, em server/bin/yt-dlp[.exe] — usado por
// server/services/pingoVoice.js pro comando /tocar, no lugar do play-dl.
//
// Por que trocar: o play-dl (biblioteca anterior) vinha devolvendo "Got 403
// from the request" ao tentar pegar o áudio de praticamente qualquer vídeo
// em produção — o YouTube passou a exigir um token mais novo (PO token) que
// o play-dl 1.9.x não implementa, então ele fica preso num erro constante.
// O yt-dlp é mantido ativamente (lançamentos toda semana, quase sempre no
// mesmo dia em que o YouTube muda alguma coisa) e lida com isso sozinho.
//
// Roda automaticamente depois de "npm install" (ver "postinstall" em
// package.json). Não pode nunca falhar o install: se não tiver internet ou
// o download falhar por qualquer motivo, só avisa no log e segue — o /tocar
// aí vai responder com um erro amigável em vez de travar o deploy inteiro.
// Se o binário já existe, não baixa de novo (evita isso em todo npm install).

const fs = require('fs');
const path = require('path');
const https = require('https');

const BIN_DIR = path.join(__dirname, '..', 'server', 'bin');
const IS_WIN = process.platform === 'win32';
const BIN_PATH = path.join(BIN_DIR, IS_WIN ? 'yt-dlp.exe' : 'yt-dlp');

// Nomes dos artefatos publicados em cada release do yt-dlp. Os dois "_linux"
// são os standalone (não precisam de Python instalado no servidor) — para
// Linux e macOS. No Windows, o "yt-dlp.exe" normal já é standalone.
function assetNameForPlatform() {
  if (process.platform === 'win32') return 'yt-dlp.exe';
  if (process.platform === 'darwin') return 'yt-dlp_macos';
  return 'yt-dlp_linux';
}

function download(url, destPath, redirectsLeft) {
  return new Promise((resolve, reject) => {
    if (redirectsLeft < 0) return reject(new Error('Redirecionamentos demais.'));
    https.get(url, { headers: { 'User-Agent': 'wificord-postinstall' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        download(res.headers.location, destPath, redirectsLeft - 1).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('HTTP ' + res.statusCode + ' baixando ' + url));
      }
      const file = fs.createWriteStream(destPath);
      res.pipe(file);
      file.on('finish', () => file.close(() => resolve()));
      file.on('error', reject);
    }).on('error', reject);
  });
}

async function main() {
  try {
    if (fs.existsSync(BIN_PATH)) {
      console.log('🎵 yt-dlp já está em server/bin/ — pulando download.');
      return;
    }
    fs.mkdirSync(BIN_DIR, { recursive: true });
    const asset = assetNameForPlatform();
    const url = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/' + asset;
    console.log('🎵 Baixando yt-dlp (' + asset + ') pro comando /tocar...');
    const tmpPath = BIN_PATH + '.download';
    await download(url, tmpPath, 5);
    fs.renameSync(tmpPath, BIN_PATH);
    if (!IS_WIN) fs.chmodSync(BIN_PATH, 0o755);
    console.log('✅ yt-dlp instalado em server/bin/.');
  } catch (err) {
    console.warn('⚠️  Não consegui baixar o yt-dlp agora (' + err.message + '). O /tocar vai avisar que a música não está disponível até isso ser resolvido — rode "node scripts/postinstall-ytdlp.js" de novo quando tiver internet, ou baixe manualmente de https://github.com/yt-dlp/yt-dlp/releases/latest para server/bin/yt-dlp.');
  }
}

main();
