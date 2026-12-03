"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Binary,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ShieldCheck,
} from "lucide-react";
import { sounds } from "./SoundEffects";

interface PacketByteDissectorProps {
  ciphertext: string | null;
  onSendTamperedPacket?: (
    tamperedCiphertext: string
  ) => Promise<{ outcome: string; reason?: string } | null>;
}

export default function PacketByteDissector({
  ciphertext,
  onSendTamperedPacket,
}: PacketByteDissectorProps) {
  const [copied, setCopied] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>("rsa");
  const [tamperedCiphertext, setTamperedCiphertext] = useState<string | null>(null);
  const [probeOutcome, setProbeOutcome] = useState<{ outcome: string; reason?: string } | null>(
    null
  );
  const [isProbing, setIsProbing] = useState(false);

  const byteStats = useMemo(() => {
    if (!ciphertext) return null;
    try {
      const bin = atob(ciphertext);
      const totalBytes = bin.length;
      const aesCiphertextBytes = Math.max(0, totalBytes - 256 - 12);
      const hexPreview = Array.from(bin.slice(0, 24))
        .map((ch) => ch.charCodeAt(0).toString(16).padStart(2, "0"))
        .join(" ");
      return { totalBytes, aesCiphertextBytes, hexPreview };
    } catch {
      return { totalBytes: ciphertext.length, aesCiphertextBytes: 0, hexPreview: "" };
    }
  }, [ciphertext]);

  if (!ciphertext || !byteStats) {
    return (
      <div className="workbench-panel rounded-2xl p-6 text-center space-y-2.5">
        <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 flex items-center justify-center mx-auto">
          <Binary className="w-5 h-5" />
        </div>
        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-zinc-200">
          Cryptographic Wire Dissector
        </h4>
        <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
          Sign a payment on the offline phone (Step 01) to inspect its RSA-2048 OAEP + AES-256-GCM wire envelope and test bit-flip tamper rejection.
        </p>
      </div>
    );
  }

  const activeBlob = tamperedCiphertext ?? ciphertext;

  const handleCopy = () => {
    navigator.clipboard.writeText(activeBlob);
    setCopied(true);
    sounds.playClick();
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleSection = (sec: string) => {
    sounds.playClick();
    setExpandedSection(expandedSection === sec ? null : sec);
  };

  const handleFlipBit = () => {
    sounds.playAlert();
    const mid = Math.floor(ciphertext.length / 2);
    const flipped = ciphertext.charAt(mid) === "A" ? "B" : "A";
    setTamperedCiphertext(ciphertext.slice(0, mid) + flipped + ciphertext.slice(mid + 1));
    setProbeOutcome(null);
  };

  const handleProbeServer = async () => {
    if (!tamperedCiphertext || !onSendTamperedPacket) return;
    setIsProbing(true);
    try {
      const res = await onSendTamperedPacket(tamperedCiphertext);
      if (res) setProbeOutcome(res);
    } finally {
      setIsProbing(false);
    }
  };

  const handleRestore = () => {
    sounds.playClick();
    setTamperedCiphertext(null);
    setProbeOutcome(null);
  };

  return (
    <div className="workbench-panel rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 dark:border-zinc-800 gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/80">
            <Binary className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="font-bold text-sm text-slate-900 dark:text-zinc-100">
                Wire Protocol Dissector
              </h3>
              <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                {byteStats.totalBytes} Bytes
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Live structural breakdown of the zero-knowledge packet envelope
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 text-xs font-semibold transition cursor-pointer shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Copy Ciphertext</span>
            </>
          )}
        </button>
      </div>

      {/* Raw Wire Preview */}
      <div className="bg-slate-950 rounded-xl p-3.5 border border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>{tamperedCiphertext ? "Tampered Base64 Envelope" : "Valid Base64 Envelope"}</span>
          <span className="tabular-nums">Header Hex: {byteStats.hexPreview.slice(0, 23)}...</span>
        </div>
        <div className="text-[11px] font-mono break-all leading-relaxed max-h-20 overflow-y-auto text-emerald-400">
          {tamperedCiphertext ? (
            <span>
              {tamperedCiphertext.slice(0, Math.floor(tamperedCiphertext.length / 2))}
              <span className="bg-rose-500/40 text-rose-200 px-1 rounded font-bold">
                {tamperedCiphertext.charAt(Math.floor(tamperedCiphertext.length / 2))}
              </span>
              {tamperedCiphertext.slice(Math.floor(tamperedCiphertext.length / 2) + 1)}
            </span>
          ) : (
            ciphertext
          )}
        </div>
      </div>

      {/* Byte Anatomy Tree */}
      <div className="space-y-2">
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden bg-slate-50/70 dark:bg-zinc-900/50">
          <button
            type="button"
            onClick={() => toggleSection("rsa")}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer hover:bg-slate-100 dark:hover:bg-zinc-900 transition"
          >
            <div className="flex items-center space-x-2.5">
              {expandedSection === "rsa" ? (
                <ChevronDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-zinc-100">
                [0x0000 – 0x00FF] RSA-2048 OAEP Wrapped Session Key (256B)
              </span>
            </div>
            <span className="text-[10px] font-mono font-semibold text-blue-700 dark:text-blue-300">
              SHA-256 + MGF1
            </span>
          </button>
          {expandedSection === "rsa" && (
            <div className="px-3.5 pb-3 pt-1.5 text-xs text-slate-600 dark:text-zinc-300 border-t border-slate-200/70 dark:border-zinc-800">
              Ephemeral 256-bit AES key encrypted under the settlement core&apos;s RSA-2048 public key. Relay phones cannot unwrap it.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden bg-slate-50/70 dark:bg-zinc-900/50">
          <button
            type="button"
            onClick={() => toggleSection("iv")}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer hover:bg-slate-100 dark:hover:bg-zinc-900 transition"
          >
            <div className="flex items-center space-x-2.5">
              {expandedSection === "iv" ? (
                <ChevronDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-zinc-100">
                [0x0100 – 0x010B] AES-GCM Initialization Vector (12B)
              </span>
            </div>
            <span className="text-[10px] font-mono font-semibold text-slate-600 dark:text-zinc-400">
              96-bit CSPRNG
            </span>
          </button>
          {expandedSection === "iv" && (
            <div className="px-3.5 pb-3 pt-1.5 text-xs text-slate-600 dark:text-zinc-300 border-t border-slate-200/70 dark:border-zinc-800">
              Unique random nonce ensuring identical payment amounts produce completely distinct wire ciphertexts.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden bg-slate-50/70 dark:bg-zinc-900/50">
          <button
            type="button"
            onClick={() => toggleSection("tag")}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer hover:bg-slate-100 dark:hover:bg-zinc-900 transition"
          >
            <div className="flex items-center space-x-2.5">
              {expandedSection === "tag" ? (
                <ChevronDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-zinc-100">
                [0x010C – END] Encrypted Payload + 16B GCM Auth Tag ({byteStats.aesCiphertextBytes}B)
              </span>
            </div>
            <span className="text-[10px] font-mono font-semibold text-emerald-700 dark:text-emerald-300">
              128-bit Tag
            </span>
          </button>
          {expandedSection === "tag" && (
            <div className="px-3.5 pb-3 pt-2 text-xs text-slate-600 dark:text-zinc-300 space-y-2.5 border-t border-slate-200/70 dark:border-zinc-800">
              <p>
                Signed payment instruction (VPAs, amount, sequence counter, ECDSA signature). Any single-byte corruption invalidates the Galois tag.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
                <span className="font-mono text-[11px] text-slate-600 dark:text-zinc-400">
                  Test live MITM corruption:
                </span>
                <div className="flex items-center space-x-2">
                  {!tamperedCiphertext ? (
                    <button
                      type="button"
                      onClick={handleFlipBit}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold inline-flex items-center space-x-1.5 transition cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Flip Bit in Packet</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleRestore}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-semibold cursor-pointer"
                      >
                        Restore
                      </button>
                      {onSendTamperedPacket && (
                        <button
                          type="button"
                          onClick={handleProbeServer}
                          disabled={isProbing}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center space-x-1.5 transition cursor-pointer disabled:opacity-50"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{isProbing ? "Probing Bank..." : "Send Tampered to Bank"}</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {probeOutcome && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 font-mono text-[11px] text-emerald-800 dark:text-emerald-300">
                  Server Verdict: <strong>{probeOutcome.outcome}</strong> ({probeOutcome.reason}) — Zero ledger impact.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
