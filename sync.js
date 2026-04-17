// api/sync.js — Vercel Serverless Function
// Endpoint: POST /api/sync  { action: 'save', data: {...}, token: '...' }
//           GET  /api/sync?action=load&token=...
//
// Gunakan Google Drive API untuk simpan/load JSON file.
// Token = Google OAuth access_token dari browser (GAPI).

const https = require('https');

const FILE_NAME   = 'sistem-hidup-harman.json';
const FOLDER_NAME = 'Sistem Hidup Harman';

// ── Helper: call Google Drive API ──
function driveReq(method, path, token, body) {
  return new Promise((resolve, reject) => {
    const isUpload = path.includes('upload');
    const host = isUpload ? 'www.googleapis.com' : 'www.googleapis.com';
    const bodyStr = body ? JSON.stringify(body) : '';
    const options = {
      hostname: host,
      path,
      method,
      headers: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json',
        ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {})
      }
    };
    const req = https.request(options, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch(e) { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if(bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function getOrCreateFolder(token) {
  const q = encodeURIComponent(`name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const res = await driveReq('GET', `/drive/v3/files?q=${q}&fields=files(id,name)`, token);
  if(res.body.files && res.body.files.length > 0) return res.body.files[0].id;
  const create = await driveReq('POST', '/drive/v3/files', token, {
    name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder'
  });
  return create.body.id;
}

async function findFile(token, folderId) {
  const q = encodeURIComponent(`name='${FILE_NAME}' and '${folderId}' in parents and trashed=false`);
  const res = await driveReq('GET', `/drive/v3/files?q=${q}&fields=files(id,name)`, token);
  return res.body.files?.[0]?.id || null;
}

async function loadFile(token, fileId) {
  const res = await driveReq('GET', `/drive/v3/files/${fileId}?alt=media`, token);
  return res.body;
}

async function saveFile(token, folderId, fileId, content) {
  const contentStr = JSON.stringify(content);
  // Use multipart upload
  return new Promise((resolve, reject) => {
    const boundary = '-------314159265358979323846';
    const metadata = JSON.stringify(fileId
      ? { name: FILE_NAME }
      : { name: FILE_NAME, parents: [folderId] }
    );
    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      metadata,
      `--${boundary}`,
      'Content-Type: application/json',
      '',
      contentStr,
      `--${boundary}--`
    ].join('\r\n');

    const method = fileId ? 'PATCH' : 'POST';
    const path = fileId
      ? `/upload/drive/v3/files/${fileId}?uploadType=multipart`
      : `/upload/drive/v3/files?uploadType=multipart`;

    const options = {
      hostname: 'www.googleapis.com',
      path,
      method,
      headers: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': `multipart/related; boundary="${boundary}"`,
        'Content-Length': Buffer.byteLength(body)
      }
    };
    const req = https.request(options, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch(e) { resolve(data); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// ── Main handler ──
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');

  if(req.method === 'OPTIONS') return res.status(200).end();

  try {
    const token = req.method === 'GET'
      ? req.query?.token
      : req.body?.token;

    if(!token) return res.status(401).json({ ok: false, error: 'Token diperlukan' });

    const action = req.method === 'GET'
      ? (req.query?.action || 'load')
      : (req.body?.action || 'save');

    const folderId = await getOrCreateFolder(token);
    const fileId   = await findFile(token, folderId);

    if(action === 'load') {
      const data = fileId ? await loadFile(token, fileId) : {};
      return res.status(200).json({ ok: true, data });
    }

    if(action === 'save') {
      const data = req.body?.data || {};
      await saveFile(token, folderId, fileId, data);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ ok: false, error: 'Unknown action' });

  } catch(err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: err.message });
  }
};
