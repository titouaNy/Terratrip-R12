// Petit serveur local sans dépendance : node serveur.mjs  →  http://localhost:8303
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT) || 8303;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream' };

const HOST = process.env.HOST || '127.0.0.1';
const openBrowser = (url) => { if (!process.argv.includes('--no-open')) exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`); };

const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = normalize(join(ROOT, p));
    if (!file.startsWith(normalize(ROOT)) || /[\/](\.|node_modules|tests|tools)/.test(file.slice(ROOT.length - 1))) { res.writeHead(403); return res.end(); }
    await stat(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('Introuvable'); }
});

// Le port est-il déjà occupé par Copilote R12 lui-même (fenêtre déjà ouverte) ?
async function isCopilote(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/index.html`, { signal: AbortSignal.timeout(1500) });
    return r.ok && (await r.text()).includes('Copilote R12');
  } catch { return false; }
}

let port = PORT;
server.on('error', async (err) => {
  if (err.code !== 'EADDRINUSE') { console.error('Impossible de démarrer le serveur :', err.message); process.exit(1); }
  if (await isCopilote(port)) {
    const url = `http://localhost:${port}/`;
    console.log(`Copilote R12 tourne déjà : ${url}`);
    console.log('Ouverture du navigateur. Tu peux fermer cette fenêtre.');
    openBrowser(url);
    setTimeout(() => process.exit(0), 800);
    return;
  }
  if (port < PORT + 10) { console.log(`Le port ${port} est pris par un autre programme, essai sur ${port + 1}...`); port++; server.listen(port, HOST); return; }
  console.error(`Aucun port libre entre ${PORT} et ${PORT + 10}. Ferme d'autres programmes puis relance.`);
  process.exit(1);
});
server.on('listening', () => {
  const url = `http://localhost:${port}/`;
  console.log(`Copilote R12 : ${url}  (Ctrl+C ou fermer cette fenêtre pour arrêter)`);
  openBrowser(url);
});
server.listen(port, HOST);
