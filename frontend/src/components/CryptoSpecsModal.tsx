"use client";

import React from "react";
import { Key } from "lucide-react";
import { ServerKeyInfo } from "@/types/mesh";

interface CryptoSpecsModalProps {
  isOpen: boolean;
  onClose: () => void;
  serverKey: ServerKeyInfo | null;
}

export default function CryptoSpecsModal({
  isOpen,
  onClose,
  serverKey,
}: CryptoSpecsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="glass-panel max-w-2xl w-full rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 bg-white dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-cyan-400 border border-indigo-200 dark:border-indigo-800">
              <Key className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
              Cryptographic Protocol Specifications
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 dark:hover:text-white font-bold text-sm cursor-pointer p-1"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
          <div className="space-y-1">
            <span className="font-bold text-slate-900 dark:text-white block font-mono">
              1. ECDSA P-256 Hardware Non-Repudiation
            </span>
            <p className="leading-relaxed">
              Each mobile client holds an elliptic curve private key (secp256r1) in hardware. The instruction is signed with SHA256withECDSA over a canonical string including the monotonic sequence counter.
            </p>
          </div>

          <div className="space-y-1">
            <span className="font-bold text-slate-900 dark:text-white block font-mono">
              2. Hybrid RSA-2048 OAEP + AES-256-GCM
            </span>
            <p className="leading-relaxed">
              An ephemeral 256-bit AES key is generated per transaction, wrapped with RSA-2048 OAEP-SHA256, and verified with an authenticated 128-bit Galois authentication tag.
            </p>
          </div>

          <div className="space-y-1">
            <span className="font-bold text-slate-900 dark:text-white block font-mono">
              3. Dual-Tier Idempotency Gate
            </span>
            <p className="leading-relaxed">
              Fast sub-microsecond in-memory cache backed by an atomic PostgreSQL ON CONFLICT DO NOTHING gate deduplicates against concurrent duplicate storms.
            </p>
          </div>

          {serverKey && (
            <div className="space-y-1 pt-2">
              <span className="font-bold text-slate-900 dark:text-white block font-mono">
                Server Public Key Fingerprint
              </span>
              <div className="p-2.5 bg-slate-950 text-emerald-400 rounded-xl font-mono text-[10px] break-all border border-slate-800 shadow-inner">
                {serverKey.publicKey?.substring(0, 160)}...
              </div>
            </div>
          )}
        </div>

        <div className="pt-2 text-right">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer shadow-md shadow-indigo-500/25 transition"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
