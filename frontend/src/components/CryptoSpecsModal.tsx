"use client";

import React, { useEffect } from "react";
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
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crypto-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="workbench-panel max-w-2xl w-full rounded-2xl p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-4">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
              <Key className="w-5 h-5" />
            </div>
            <h3
              id="crypto-modal-title"
              className="font-bold text-base text-slate-900 dark:text-zinc-100"
            >
              Cryptographic Protocol Specifications
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-slate-400 hover:text-slate-900 dark:hover:text-white font-bold text-sm cursor-pointer p-1.5 rounded-lg"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 text-xs text-slate-600 dark:text-zinc-300">
          <div className="space-y-1">
            <span className="font-bold text-slate-900 dark:text-zinc-100 block font-mono">
              1. ECDSA P-256 Hardware Non-Repudiation
            </span>
            <p className="leading-relaxed">
              Each mobile client holds an elliptic curve private key (secp256r1) in hardware. Instructions are signed with SHA256withECDSA over a canonical payload including the monotonic sequence counter.
            </p>
          </div>

          <div className="space-y-1">
            <span className="font-bold text-slate-900 dark:text-zinc-100 block font-mono">
              2. Hybrid RSA-2048 OAEP + AES-256-GCM
            </span>
            <p className="leading-relaxed">
              An ephemeral 256-bit AES key is generated per transaction, wrapped with RSA-2048 OAEP-SHA256, and verified with an authenticated 128-bit Galois authentication tag.
            </p>
          </div>

          <div className="space-y-1">
            <span className="font-bold text-slate-900 dark:text-zinc-100 block font-mono">
              3. Dual-Tier Idempotency Gate
            </span>
            <p className="leading-relaxed">
              Fast in-memory cache backed by an atomic PostgreSQL ON CONFLICT DO NOTHING gate deduplicates concurrent duplicate storms across bridge nodes.
            </p>
          </div>

          {serverKey && (
            <div className="space-y-1 pt-1">
              <span className="font-bold text-slate-900 dark:text-zinc-100 block font-mono">
                Server Public Key Fingerprint
              </span>
              <div className="p-2.5 bg-slate-950 text-emerald-400 rounded-xl font-mono text-[10px] break-all border border-slate-800">
                {serverKey.publicKey?.substring(0, 160)}...
              </div>
            </div>
          )}
        </div>

        <div className="pt-1 text-right">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs cursor-pointer transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
