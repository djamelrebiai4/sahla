import fs from 'fs';
import path from 'path';
import https from 'https';
import { webcrypto } from 'crypto';

const root = process.cwd();
const apiDir = path.join(root, 'api');
const dataDir = path.join(root, 'data');
const mediaDir = path.join(root, 'media');
fs.mkdirSync(apiDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(mediaDir, { recursive: true });

const AES_KEY_HEX = 'ddf412b5dc00be09790e05e561511c6838a6dab729cd185fea19236b7d767bfa';
const headers = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'hsksds8c475cs94d8f7g': 'f4a78028-6fca-4815-af10-9127ca8453d89995306-ed6d-47c8-98d6-4ad1036a24e6dd-9594-438a-b690-ec17cb7b3b7d',
  'Referer': 'https://www.sahlab2.online/'
};

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}
async function key() { return webcrypto.subtle.importKey('raw', hexToBytes(AES_KEY_HEX), { name: 'AES-GCM' }, false, ['decrypt', 'encrypt']); }

async function decryptPayload(payload) {
  const binary = Buffer.from(payload, 'base64');
  const bytes = new Uint8Array(binary);
  const iv = bytes.slice(0, 12);
  const tag = bytes.slice(12, 28);
  const cipher = bytes.slice(28);
  const combined = new Uint8Array(cipher.length + tag.length);
  combined.set(cipher, 0); combined.set(tag, cipher.length);
  const plaintext = await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv }, await key(), combined);
  return new TextDecoder().decode(plaintext);
}

async function encryptPayload(plaintext) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(plaintext)));
  const authTag = cipher.slice(cipher.length - 16);
  const body = cipher.slice(0, cipher.length - 16);
  const finalBytes = new Uint8Array(12 + 16 + body.length);
  finalBytes.set(iv, 0); finalBytes.set(authTag, 12); finalBytes.set(body, 28);
  return Buffer.from(finalBytes).toString('base64');
}

async function getJson(endpoint) {
  return new Promise((resolve, reject) => {
    const url = `https://www.sahlab2.online/api/${endpoint}`;
    https.get(url, { headers }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error(`${endpoint}: HTTP ${res.statusCode}`));
        try { resolve(JSON.parse(data)); } catch { resolve({ payload: data }); }
      });
    }).on('error', reject);
  });
}

async function download(url) {
  const filename = path.basename(new URL(url).pathname);
  const dest = path.join(mediaDir, filename);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 0) return filename;
  await new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': headers['User-Agent'], Referer: 'https://www.sahlab2.online/' } }, res => {
      if (res.statusCode !== 200) { res.resume(); resolve(false); return; }
      const out = fs.createWriteStream(dest);
      res.pipe(out);
      out.on('finish', () => { out.close(); resolve(true); });
      out.on('error', reject);
    });
    req.setTimeout(20000, () => req.destroy(new Error('download timeout')));
    req.on('error', reject);
  });
  return filename;
}

const endpoints = ['teil1','teil2','teil3','spteil1','spteil2','sprechenTeil1','sprechenTeil2','sprechenTeil3','horen','horensatz','schreiben','lesenThemen','notifications','content/versions'];

for (const endpoint of endpoints) {
  try {
    const data = await getJson(endpoint);
    const name = endpoint.replaceAll('/', '_') + '.json';
    const json = JSON.stringify(data, null, 2);
    fs.writeFileSync(path.join(apiDir, name), json);
    if (!endpoint.startsWith('content/')) fs.writeFileSync(path.join(dataDir, name), json);
    console.log(`Downloaded API ${endpoint}`);
  } catch (err) { console.warn(`Skipped ${endpoint}: ${err.message}`); }
}

const files = fs.readdirSync(apiDir).filter(name => name.endsWith('.json'));
const mediaUrls = new Set();
for (const file of files) {
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(apiDir, file), 'utf8')); } catch { continue; }
  if (!data.payload) continue;
  try {
    const plain = await decryptPayload(data.payload);
    const re = /https?:\/\/[^\s"'<>]+?\.mp3/gi;
    let match;
    while ((match = re.exec(plain)) !== null) mediaUrls.add(match[0]);
  } catch (err) { console.warn(`Could not inspect ${file}: ${err.message}`); }
}

let downloaded = 0;
for (const url of mediaUrls) {
  try { await download(url); downloaded++; } catch (err) { console.warn(`Could not download ${url}: ${err.message}`); }
}

for (const file of fs.readdirSync(apiDir).filter(name => name.endsWith('.json'))) {
  const filePath = path.join(apiDir, file);
  let data;
  try { data = JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch { continue; }
  if (!data.payload) continue;
  try {
    const plain = await decryptPayload(data.payload);
    const modified = plain.replace(/https?:\/\/[^\s"'<>]+?\/([^\s"'<>\/]+?\.mp3)/gi, '/media/$1');
    if (modified !== plain) {
      data.payload = await encryptPayload(modified);
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
      console.log(`Rewrote audio URLs in ${file}`);
    }
  } catch (err) { console.warn(`Could not rewrite ${file}: ${err.message}`); }
}

console.log(`Audio links found: ${mediaUrls.size}; downloads attempted: ${downloaded}`);
