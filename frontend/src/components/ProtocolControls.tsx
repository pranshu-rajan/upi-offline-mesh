"use client";

import React from "react";
import { RefreshCw, RotateCcw, UploadCloud } from "lucide-react";

interface ProtocolControlsProps {
  isGossiping: boolean;
  isFlushing: boolean;
  isResetting: boolean;
  onGossip: () => void;
  onFlush: () => void;
  onReset: () => void;
}

export default function ProtocolControls({
  isGossiping,
  isFlushing,
  isResetting,
  onGossip,
  onFlush,
  onReset,
}: ProtocolControlsProps) {
  return (
    <div className="glass-panel rounded-3xl p-6 sm:p-7 border border-slate-200/90 dark:border-slate-800 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.06)] space-y-5 bg-white/85 dark:bg-slate-900/70">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white tracking-tight">
            Protocol Execution Engine
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Step through the store-and-forward gossip hops and concurrent bridge settlement uploads
          </p>
        </div>

        <span className="text-[11px] font-mono font-bold text-indigo-700 dark:text-cyan-400 bg-indigo-50 dark:bg-cyan-950/80 border border-indigo-200 dark:border-cyan-800 px-3 py-1 rounded-full shadow-xs">
          Step-by-Step Flow
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 flex flex-col justify-between shadow-xs">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2">
              <RefreshCw className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                Step 2: BLE Gossip Round
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Each phone broadcasts held packets to neighboring Bluetooth peers. Hop TTL decrements.
            </p>
          </div>
          <button
            onClick={onGossip}
            disabled={isGossiping}
            className="w-full py-2.5 px-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 font-bold text-xs flex items-center justify-center space-x-1.5 transition cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGossiping ? "animate-spin" : ""}`} />
            <span>Run Gossip Hop</span>
          </button>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 flex flex-col justify-between shadow-xs">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2">
              <UploadCloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                Step 3: Bridges Upload (Parallel)
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Bridge phone walks outside, acquires 4G, and POSTs packets concurrently to settlement core.
            </p>
          </div>
          <button
            onClick={onFlush}
            disabled={isFlushing}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-xs flex items-center justify-center space-x-1.5 transition cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <UploadCloud className={`w-3.5 h-3.5 ${isFlushing ? "animate-bounce" : ""}`} />
            <span>Flush Bridges to Core</span>
          </button>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
        <span className="text-slate-400 font-medium">Need to restart the demo?</span>
        <button
          onClick={onReset}
          disabled={isResetting}
          className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold flex items-center space-x-1.5 transition cursor-pointer disabled:opacity-50 shadow-xs"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? "animate-spin" : ""}`} />
          <span>Reset Mesh Buffers &amp; Cache</span>
        </button>
      </div>
    </div>
  );
}
