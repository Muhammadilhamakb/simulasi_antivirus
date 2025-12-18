// server.js
// Simulasi CA untuk Mode C (Bob/Alice di client, CA di server)
// Endpoints:
//  POST /ca/generate                -> generate CA keypair
//  GET  /ca/public                  -> get CA public key (PEM)
//  POST /ca/sign-public-key         -> accept { identity, publicKeyPem, validityDays } -> return certificate
//  POST /verify                     -> optional: verify { certificate, message, signature } on server

const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: '1mb' }));

/* -------------------------
   In-memory storage (sim)
   ------------------------- */
let CA = null; // { privateKeyPem, publicKeyPem, name, createdAt }

/* -------------------------
   Utils
   ------------------------- */
function generateRSAKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return { publicKey, privateKey };
}

function signWithPrivateKey(privateKeyPem, dataBuffer) {
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(dataBuffer);
  sign.end();
  return sign.sign(privateKeyPem, 'base64');
}

function verifyWithPublicKey(publicKeyPem, dataBuffer, signatureBase64) {
  const verify = crypto.createVerify('RSA-SHA256');
  verify.update(dataBuffer);
  verify.end();
  return verify.verify(publicKeyPem, signatureBase64, 'base64');
}

/* -------------------------
   Health
   ------------------------- */
app.get('/', (req, res) => {
  res.json({ status: 'ok', mode: 'CA server (Mode C simulation)' });
});

/* -------------------------
   1) Generate CA keypair
   ------------------------- */
/*
Request (optional): { name: "Demo CA" }
Response: { message, caName, caPublicKeyPem }
*/
app.post('/ca/generate', (req, res) => {
  const name = req.body.name || 'Demo CA';
  const keys = generateRSAKeyPair();
  CA = {
    privateKeyPem: keys.privateKey,
    publicKeyPem: keys.publicKey,
    name,
    createdAt: new Date().toISOString(),
  };
  res.json({
    message: 'CA generated',
    caName: CA.name,
    caCreatedAt: CA.createdAt,
    caPublicKeyPem: CA.publicKeyPem,
  });
});

/* -------------------------
   2) Get CA public key
   ------------------------- */
app.get('/ca/public', (req, res) => {
  if (!CA) return res.status(400).json({ error: 'CA not generated yet' });
  res.json({
    caName: CA.name,
    caPublicKeyPem: CA.publicKeyPem,
    caCreatedAt: CA.createdAt,
  });
});

/* -------------------------
   3) CA signs public key (CSR-like)
   ------------------------- */
/*
Request:
{
  identity: "Bob",
  publicKeyPem: "-----BEGIN PUBLIC KEY-----....",
  validityDays: 365  // optional
}

Response:
{
  certificate: {
    payload: { identity, publicKeyPem, issuer, issuedAt, validTo },
    signature: "base64..."
  }
}
*/
app.post('/ca/sign-public-key', (req, res) => {
  if (!CA) return res.status(400).json({ error: 'CA not generated' });

  const { identity, publicKeyPem, validityDays } = req.body;
  if (!identity || !publicKeyPem) {
    return res.status(400).json({ error: 'identity and publicKeyPem are required' });
  }

  const issuedAt = new Date().toISOString();
  const validDays = Number.isInteger(validityDays) ? validityDays : 365;
  const validTo = new Date(Date.now() + validDays * 24 * 3600 * 1000).toISOString();

  const payload = {
    identity,
    publicKeyPem,
    issuer: CA.name,
    issuedAt,
    validTo,
  };

  const payloadString = JSON.stringify(payload);
  // CA signs the payload (stringified)
  const signature = signWithPrivateKey(CA.privateKeyPem, Buffer.from(payloadString, 'utf8'));

  const certificate = {
    payload,
    signature,
  };

  // Return certificate to caller (Bob should store it client-side)
  res.json({
    message: 'Certificate issued',
    certificate,
  });
});

/* -------------------------
   4) Verify endpoint (optional server-side verify)
   ------------------------- */
/*
Request:
{
  certificate: { payload, signature },   // required
  message: "the original message that was signed", // required
  signature: "base64 signature produced by sender's private key" // required
}

Behavior:
- verify certificate signature using CA public key
- check certificate expiry
- verify message signature using publicKeyPem in certificate.payload
*/
app.post('/verify', (req, res) => {
  if (!CA) return res.status(400).json({ error: 'CA not generated' });

  const { certificate, message, signature } = req.body;
  if (!certificate || !certificate.payload || !certificate.signature) {
    return res.status(400).json({ error: 'certificate (with payload & signature) required' });
  }
  if (!message) return res.status(400).json({ error: 'message required' });
  if (!signature) return res.status(400).json({ error: 'message signature required' });

  // 1) Verify certificate signature
  const certPayloadString = JSON.stringify(certificate.payload);
  let certValid = false;
  try {
    certValid = verifyWithPublicKey(CA.publicKeyPem, Buffer.from(certPayloadString, 'utf8'), certificate.signature);
  } catch (err) {
    return res.status(500).json({ error: 'error verifying certificate signature', details: err.message });
  }

  if (!certValid) {
    return res.json({ certificateValid: false, messageValid: false, reason: 'certificate signature invalid' });
  }

  // 2) Check expiry
  const now = new Date();
  if (new Date(certificate.payload.validTo) < now) {
    return res.json({ certificateValid: false, messageValid: false, reason: 'certificate expired' });
  }

  // 3) Verify message signature menggunakan **plaintext message** dari client
  const publicKeyPem = certificate.payload.publicKeyPem;
  let messageValid = false;
  try {
    messageValid = verifyWithPublicKey(publicKeyPem, Buffer.from(message, 'utf8'), signature);
  } catch (err) {
    return res.status(500).json({ error: 'error verifying message signature', details: err.message });
  }

  // 4) Kirim hasil verify
  res.json({
    certificateValid: true,
    messageValid,
  });
});



/* -------------------------
   Start server
   ------------------------- */
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`CA server (Mode C) running on port ${PORT}`);
});
