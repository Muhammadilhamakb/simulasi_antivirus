// src/App.jsx
import React, { useState } from "react";
import Layout from "./components/Layout";
import Card from "./components/Card";
import Button from "./components/Button";

const API = "http://localhost:4000";

export default function App() {
  const [caStatus, setCaStatus] = useState(null);
  const [certificate, setCertificate] = useState(null);
  const [privateKeyBob, setPrivateKeyBob] = useState(null);
  const [publicKeyBob, setPublicKeyBob] = useState(null);
  const [keyPairBob, setKeyPairBob] = useState(null);
  const [message, setMessage] = useState("");
  const [recipientMessage, setRecipientMessage] = useState("");
  const [signature, setSignature] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const [manualPublicKey, setManualPublicKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState([]); // <-- tambahkan logs

  /* ========================
     Helper functions
  ======================== */
  function addLog(msg, type = "info") {
    setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: msg, type }]);
  }

  async function generateRSAKeyPair() {
    const keyPair = await window.crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"]
    );

    const privateKeyJwk = await window.crypto.subtle.exportKey("jwk", keyPair.privateKey);
    const publicKeyJwk = await window.crypto.subtle.exportKey("jwk", keyPair.publicKey);

    const privateKeyPem = await jwkToPemPrivate(privateKeyJwk);
    const publicKeyPem = await jwkToPemPublic(publicKeyJwk);

    return { privateKeyPem, publicKeyPem, keyPair };
  }

  async function jwkToPemPrivate(jwk) {
    const cryptoKey = await window.crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      true,
      ["sign"]
    );
    const pkcs8 = await window.crypto.subtle.exportKey("pkcs8", cryptoKey);
    return `-----BEGIN PRIVATE KEY-----\n${arrayBufferToBase64(pkcs8)}\n-----END PRIVATE KEY-----`;
  }

  async function jwkToPemPublic(jwk) {
    const cryptoKey = await window.crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      true,
      ["verify"]
    );
    const spki = await window.crypto.subtle.exportKey("spki", cryptoKey);
    return `-----BEGIN PUBLIC KEY-----\n${arrayBufferToBase64(spki)}\n-----END PUBLIC KEY-----`;
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary).match(/.{1,64}/g).join("\n");
  }

  /* ========================
     CA functions
  ======================== */
  async function generateCA() {
    try {
      setLoading(true);
      addLog("Memulai generate CA...");
      const res = await fetch(API + "/ca/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Demo CA" }),
      });
      const j = await res.json();
      setCaStatus(j);
      addLog("CA berhasil dibuat ✅", "success");
    } catch (err) {
      addLog("Error generate CA: " + err, "error");
      alert("Error: " + err);
    } finally {
      setLoading(false);
    }
  }

  async function requestCertificate(pubKey) {
    try {
      setLoading(true);
      addLog("Mengirim public key ke CA untuk ditandatangani...");
      const res = await fetch(API + "/ca/sign-public-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identity: "Bob", publicKeyPem: pubKey, validityDays: 365 }),
      });
      const j = await res.json();
      setCertificate(j.certificate);
      addLog("Certificate diterima dari CA ✅", "success");
    } catch (err) {
      addLog("Error request certificate: " + err, "error");
      alert("Error: " + err);
    } finally {
      setLoading(false);
    }
  }

  /* ========================
     Message handlers
  ======================== */
  function handleMessageChange(e) {
    setMessage(e.target.value);
  }

  async function createKeypairAndCertificate() {
    if (!keyPairBob) {
      addLog("Membuat keypair Bob...");
      const keys = await generateRSAKeyPair();
      setPrivateKeyBob(keys.privateKeyPem);
      setPublicKeyBob(keys.publicKeyPem);
      setKeyPairBob(keys.keyPair);
      addLog("Keypair Bob selesai dibuat ✅", "success");
      await requestCertificate(keys.publicKeyPem);
    }
  }

  async function handleSignClick() {
    if (!message) return alert("Masukkan pesan terlebih dahulu");

    await createKeypairAndCertificate();

    addLog("Menandatangani pesan...");
    const enc = new TextEncoder();
    const data = enc.encode(message);
    const signatureBuffer = await window.crypto.subtle.sign(
      { name: "RSASSA-PKCS1-v1_5" },
      keyPairBob.privateKey,
      data
    );
    const sig = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)));
    setSignature(sig);
    addLog("Pesan berhasil di-sign ✅", "success");

    setRecipientMessage(message);
    addLog("Pesan siap dikirim untuk verifikasi...");
  }

  async function verifyMessage() {
    if (!signature) return alert("Belum ada signature");

    const payload = { message: recipientMessage, signature };
    if (certificate) payload.certificate = certificate;
    else if (manualPublicKey) payload.publicKeyPem = manualPublicKey;
    else return alert("Masukkan certificate atau public key penerima");

    try {
      setLoading(true);
      addLog("Mengirim pesan & signature ke server untuk verifikasi...");
      const res = await fetch(API + "/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      setVerifyResult(j);
      addLog("Hasil verifikasi diterima ✅", "success");
    } catch (err) {
      addLog("Error verifikasi: " + err, "error");
      alert("Error: " + err);
    } finally {
      setLoading(false);
    }
  }

  /* ========================
     JSX
  ======================== */
  return (
    <Layout>
      {/* CA */}
      <Card title="Certificate Authority (CA)" className="bg-white shadow-lg p-6 rounded-xl mb-6">
        <p className="text-gray-600 mb-4">CA akan menandatangani sertifikat entity (demo).</p>
        <Button onClick={generateCA} disabled={loading || caStatus} className="bg-blue-600 text-white hover:bg-blue-700">
          {caStatus ? "CA Generated ✔" : "Generate CA"}
        </Button>
        {caStatus && <pre className="bg-gray-50 p-3 mt-4 rounded-lg text-xs overflow-auto max-h-60">{JSON.stringify(caStatus, null, 2)}</pre>}
      </Card>

      {/* Sign message */}
      <Card title="Sign Message" className="bg-white shadow-lg p-6 rounded-xl mb-6">
        <textarea
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3"
          rows={3}
          placeholder="Masukkan pesan..."
          value={message}
          onChange={handleMessageChange}
        />
        <Button onClick={handleSignClick} disabled={loading} className="bg-yellow-500 text-white hover:bg-yellow-600">
          Sign Message
        </Button>
        {signature && <pre className="bg-gray-50 p-3 mt-4 rounded-lg text-xs overflow-auto max-h-60">{signature}</pre>}
        {publicKeyBob && <pre className="bg-gray-50 p-3 mt-4 rounded-lg text-xs overflow-auto max-h-60">Public Key Bob (otomatis dibuat): {publicKeyBob}</pre>}
        {certificate && <pre className="bg-gray-50 p-3 mt-4 rounded-lg text-xs overflow-auto max-h-60">Certificate: {JSON.stringify(certificate, null, 2)}</pre>}
      </Card>

      {/* Verify message */}
<Card title="Verify Message" className="bg-white shadow-lg p-6 rounded-xl mb-6">
  <p className="text-gray-600 text-sm mb-2">Verifikasi pesan dari Bob. Bisa diedit untuk simulasi valid/invalid.</p>
  
  <label className="text-gray-700 text-xs mb-1 block">Pesan untuk verifikasi:</label>
  <textarea
    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3"
    rows={3}
    value={recipientMessage}
    onChange={(e) => setRecipientMessage(e.target.value)}
  />

  <label className="text-gray-700 text-xs mb-1 block">Signature (base64, bisa diubah untuk simulasi):</label>
  <textarea
    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3"
    rows={3}
    value={signature || ""}
    onChange={(e) => setSignature(e.target.value)}
  />

  {certificate && (
    <>
      <label className="text-gray-700 text-xs mb-1 block">Certificate (bisa diedit):</label>
      <textarea
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3"
        rows={5}
        value={JSON.stringify(certificate, null, 2)}
        onChange={(e) => {
          try {
            setCertificate(JSON.parse(e.target.value));
          } catch (err) {
            // jangan crash, bisa tampil warning
          }
        }}
      />
    </>
  )}

  {publicKeyBob && !certificate && (
    <>
      <label className="text-gray-700 text-xs mb-1 block">Public Key Bob (editable):</label>
      <textarea
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3"
        rows={5}
        value={publicKeyBob}
        onChange={(e) => setManualPublicKey(e.target.value)}
      />
    </>
  )}

  <Button
    onClick={verifyMessage}
    disabled={loading || !signature}
    className="bg-red-500 text-white hover:bg-red-600"
  >
    Verify
  </Button>

  {verifyResult && (
    <pre className="bg-gray-50 p-3 mt-4 rounded-lg text-xs overflow-auto max-h-60">
      {JSON.stringify(verifyResult, null, 2)}
    </pre>
  )}
</Card>


      {/* Event log */}
      <Card title="Event Log" className="bg-gray-50 shadow-inner p-4 rounded-xl mb-16">
        {logs.length === 0 && <p className="text-gray-400">Belum ada aktivitas.</p>}
        <ul className="text-xs">
          {logs.map((log, idx) => (
            <li key={idx} className={log.type === "error" ? "text-red-500" : log.type === "success" ? "text-green-600" : "text-gray-700"}>
              {log.time} - {log.message}
            </li>
          ))}
        </ul>
      </Card>
    </Layout>
  );
}
