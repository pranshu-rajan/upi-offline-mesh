"use client";

import React from "react";
import { RefreshCw, RotateCcw, UploadCloud } from "lucide-react";
import { MissionStage } from "@/hooks/useMeshDashboard";

interface ProtocolControlsProps {
  currentStage: MissionStage;
  totalPacketsInMesh: number;
  bridgePacketsCount: number;
  isGossiping: boolean;
  isFlushing: boolean;
  isResetting: boolean;
  onGossip: () => void;
  onFlush: () => void;
  onReset: () => void;
}

export default function ProtocolControls({
  currentStage,
  totalPacketsInMesh,
  bridgePacketsCount,
  isGossiping,
  isFlushing,
  isResetting,
  onGossip,
  onFlush,
  onReset,
}: ProtocolControlsProps) {
  const relayHighlighted = currentStage === "relay";
  const flushHighlighted = currentStage === "flush";

  return (
    <div className="workbench-panel rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-zinc-100">
            Mesh Relay &amp; Settlement Controls
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Propagate packets across Bluetooth peers, then flush 4G bridges to the FastAPI core.
          </p>
        </div>

        <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 px-2.5 py-1 rounded-lg tabular-nums">
          {totalPacketsInMesh} Buffered
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div
          className={`p-4 rounded-xl border space-y-3 flex flex-col justify-between transition ${
            relayHighlighted
              ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700"
              : "workbench-subtle"
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-mono text-[10px] font-bold">
                STEP 02
              </span>
              <span className="text-[11px] font-mono text-slate-600 dark:text-zinc-400">
                TTL − 1 / hop
              </span>
            </div>
            <div className="flex items-center space-x-2 pt-0.5">
              <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span className="font-bold text-xs text-slate-900 dark:text-zinc-100">
                BLE Gossip Hop
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
              Replicates packets to phones within 220m Bluetooth range until a 4G bridge receives a copy.
            </p>
          </div>
          <button
            type="button"
            onClick={onGossip}
            disabled={isGossiping}
            className={`w-full py-2.5 px-3 rounded-lg font-bold text-xs flex items-center justify-center space-x-1.5 transition cursor-pointer disabled:opacity-50 ${
              relayHighlighted
                ? "bg-blue-600 hover:bg-blue-500 text-white shadow-xs"
                : "bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGossiping ? "animate-spin" : ""}`} />
            <span>Run Gossip Hop</span>
          </button>
        </div>

        <div
          className={`p-4 rounded-xl border space-y-3 flex flex-col justify-between transition ${
            flushHighlighted
              ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700"
              : "workbench-subtle"
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-emerald-700 text-white font-mono text-[10px] font-bold">
                STEP 03
              </span>
              <span className="text-[11px] font-mono text-slate-600 dark:text-zinc-400 tabular-nums">
                {bridgePacketsCount} ready at bridge
              </span>
            </div>
            <div className="flex items-center space-x-2 pt-0.5">
              <UploadCloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="font-bold text-xs text-slate-900 dark:text-zinc-100">
                Flush 4G Bridges
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
              Online bridge phones upload buffered ciphertexts concurrently; atomic idempotency settles once.
            </p>
          </div>
          <button
            type="button"
            onClick={onFlush}
            disabled={isFlushing}
            className={`w-full py-2.5 px-3 rounded-lg font-bold text-xs flex items-center justify-center space-x-1.5 transition cursor-pointer disabled:opacity-50 ${
              flushHighlighted
                ? "bg-emerald-700 hover:bg-emerald-600 text-white shadow-xs"
                : "bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800"
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>{isFlushing ? "Settling..." : "Flush Bridges to Core"}</span>
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-between text-xs">
        <span className="text-slate-500 dark:text-zinc-400">Clear mesh buffers to run another test:</span>
        <button
          type="button"
          onClick={onReset}
          disabled={isResetting}
          className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-700 dark:text-zinc-300 hover:text-rose-700 dark:hover:text-rose-300 border border-slate-200 dark:border-zinc-700 font-semibold flex items-center space-x-1.5 transition cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? "animate-spin" : ""}`} />
          <span>Reset Buffers</span>
        </button>
      </div>
    </div>
  );
}
