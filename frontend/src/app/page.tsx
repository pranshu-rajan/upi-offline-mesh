"use client";

import React from "react";
import { Activity, RefreshCw, Skull } from "lucide-react";
import { sounds } from "@/components/SoundEffects";
import { useMeshDashboard } from "@/hooks/useMeshDashboard";
import DashboardHeader from "@/components/DashboardHeader";
import TelemetryHud from "@/components/TelemetryHud";
import MeshTopologyCanvas from "@/components/MeshTopologyCanvas";
import MobileDeviceMockup from "@/components/MobileDeviceMockup";
import ProtocolControls from "@/components/ProtocolControls";
import PacketByteDissector from "@/components/PacketByteDissector";
import AttackStudio from "@/components/AttackStudio";
import LedgerOverview from "@/components/LedgerOverview";
import EventStreamConsole from "@/components/EventStreamConsole";
import CryptoSpecsModal from "@/components/CryptoSpecsModal";
import MeshAiChatbot from "@/components/MeshAiChatbot";

export default function Home() {
  const dash = useMeshDashboard();

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100 flex flex-col selection:bg-indigo-600 selection:text-white transition-colors duration-200">
      <DashboardHeader
        theme={dash.theme}
        toggleTheme={dash.toggleTheme}
        soundEnabled={dash.soundEnabled}
        toggleSound={dash.toggleSound}
        backendOnline={dash.backendOnline}
        isWakingUp={dash.isWakingUp}
        onRefresh={dash.refreshData}
        onOpenCryptoModal={() => dash.setShowCryptoModal(true)}
        showAiChat={dash.showAiChat}
        onToggleAiChat={() => dash.setShowAiChat((prev) => !prev)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {dash.isWakingUp && !dash.backendOnline && (
          <div className="p-4 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/80 rounded-2xl text-xs text-amber-900 dark:text-amber-300 flex items-center justify-between shadow-xs">
            <div className="flex items-center space-x-3">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                <strong>Render Free Tier Cold Start</strong>: The FastAPI settlement backend is spinning up (~15–25s). You can still trigger payments or gossip rounds below!
              </span>
            </div>
            <button
              onClick={dash.refreshData}
              className="px-3 py-1 rounded-xl bg-amber-200/60 dark:bg-amber-900/60 hover:bg-amber-200 dark:hover:bg-amber-800 text-amber-900 dark:text-amber-200 font-bold cursor-pointer transition shadow-xs shrink-0"
            >
              Check Now
            </button>
          </div>
        )}

        <TelemetryHud
          totalVolume={dash.totalVolume}
          totalPacketsInMesh={dash.totalPacketsInMesh}
          idempotencyCacheSize={dash.idempotencyCacheSize}
        />

        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="bg-slate-200/70 dark:bg-slate-900/80 p-1 rounded-2xl border border-slate-300/70 dark:border-slate-800 inline-flex space-x-1 shadow-inner">
            <button
              onClick={() => {
                sounds.playClick();
                dash.setActiveTab("simulation");
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition cursor-pointer ${
                dash.activeTab === "simulation"
                  ? "bg-white dark:bg-slate-800 text-indigo-700 dark:text-cyan-400 shadow-md shadow-slate-300/50 dark:shadow-black/50"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Activity
                className={`w-4 h-4 ${dash.activeTab === "simulation" ? "text-indigo-600 dark:text-cyan-400" : "text-slate-500"}`}
              />
              <span>Interactive Mesh Simulation</span>
            </button>

            <button
              onClick={() => {
                sounds.playClick();
                dash.setActiveTab("attack");
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition cursor-pointer ${
                dash.activeTab === "attack"
                  ? "bg-rose-600 text-white shadow-md shadow-rose-500/25"
                  : "text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-300"
              }`}
            >
              <Skull
                className={`w-4 h-4 ${dash.activeTab === "attack" ? "text-white" : "text-rose-600 dark:text-rose-400"}`}
              />
              <span>Hacker Mode (Security Attack Studio 2.0)</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 font-medium font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Supabase Realtime WebSockets</span>
          </div>
        </div>

        {dash.activeTab === "simulation" ? (
          <>
            <MeshTopologyCanvas
              devices={dash.devices}
              isGossiping={dash.isGossiping}
              onSelectDevice={(id) => dash.setStartDevice(id)}
              onDeviceMove={dash.handleMoveDevice}
              theme={dash.theme}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 flex justify-center">
                <MobileDeviceMockup
                  senderVpa={dash.senderVpa}
                  receiverVpa={dash.receiverVpa}
                  setReceiverVpa={dash.setReceiverVpa}
                  amount={dash.amount}
                  setAmount={dash.setAmount}
                  pin={dash.pin}
                  setPin={dash.setPin}
                  onInject={dash.handleInject}
                  isInjecting={dash.isInjecting}
                  theme={dash.theme}
                />
              </div>

              <div className="lg:col-span-7 space-y-6">
                <ProtocolControls
                  isGossiping={dash.isGossiping}
                  isFlushing={dash.isFlushing}
                  isResetting={dash.isResetting}
                  onGossip={dash.handleGossip}
                  onFlush={dash.handleFlush}
                  onReset={dash.handleReset}
                />

                <PacketByteDissector
                  ciphertextPreview={dash.lastCiphertextPreview}
                  onTamperSimulate={() => {
                    dash.addLog(
                      "🚨 [TAMPER SIMULATOR] Corrupted Byte 128 in ciphertext! Watch next flush fail GCM authentication tag verification.",
                      "warning"
                    );
                  }}
                />
              </div>
            </div>
          </>
        ) : (
          <AttackStudio
            apiUrl={dash.apiUrl}
            onLog={dash.addLog}
            onRefresh={dash.refreshData}
          />
        )}

        <LedgerOverview accounts={dash.accounts} transactions={dash.transactions} />

        <EventStreamConsole logs={dash.logs} onClear={dash.clearLogs} />
      </main>

      <CryptoSpecsModal
        isOpen={dash.showCryptoModal}
        onClose={() => dash.setShowCryptoModal(false)}
        serverKey={dash.serverKey}
      />

      <MeshAiChatbot
        isOpen={dash.showAiChat}
        onToggle={() => dash.setShowAiChat((prev) => !prev)}
        theme={dash.theme}
      />
    </div>
  );
}
