"use client";

import React from "react";
import { Activity, RefreshCw, Skull } from "lucide-react";
import { sounds } from "@/components/SoundEffects";
import { useMeshDashboard } from "@/hooks/useMeshDashboard";
import DashboardHeader from "@/components/DashboardHeader";
import MissionStepper from "@/components/MissionStepper";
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
    <div className="min-h-screen text-slate-900 dark:text-zinc-100 flex flex-col">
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {dash.isWakingUp && !dash.backendOnline && (
          <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-900 dark:text-amber-300 flex items-center justify-between gap-3">
            <div className="flex items-center space-x-2.5">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                <strong>Render Free Tier Cold Start</strong>: The FastAPI settlement backend is waking up (~15–25s).
              </span>
            </div>
            <button
              type="button"
              onClick={dash.refreshData}
              className="px-3 py-1 rounded-lg bg-amber-200/70 dark:bg-amber-900/60 hover:bg-amber-200 text-amber-950 dark:text-amber-200 font-semibold cursor-pointer shrink-0"
            >
              Check Now
            </button>
          </div>
        )}

        <MissionStepper
          currentStage={dash.currentStage}
          isAutoDemoRunning={dash.isAutoDemoRunning}
          backendOnline={dash.backendOnline}
          onRunAutoDemo={dash.runAutoDemo}
        />

        <TelemetryHud
          totalVolume={dash.totalVolume}
          totalPacketsInMesh={dash.totalPacketsInMesh}
          bridgePacketsCount={dash.bridgePacketsCount}
          idempotencyCacheSize={dash.idempotencyCacheSize}
          activeLinksCount={dash.topologyLinks.length}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-3">
          <div
            role="tablist"
            aria-label="Workbench Mode"
            className="bg-slate-100 dark:bg-zinc-900 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 flex flex-wrap gap-1 w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={dash.activeTab === "simulation"}
              onClick={() => {
                sounds.playClick();
                dash.setActiveTab("simulation");
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center space-x-2 transition cursor-pointer ${
                dash.activeTab === "simulation"
                  ? "bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 shadow-xs"
                  : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Interactive Mesh Simulation</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={dash.activeTab === "attack"}
              onClick={() => {
                sounds.playClick();
                dash.setActiveTab("attack");
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center space-x-2 transition cursor-pointer ${
                dash.activeTab === "attack"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-zinc-400 hover:text-rose-700 dark:hover:text-rose-300"
              }`}
            >
              <Skull className="w-4 h-4" />
              <span>Security Attack Studio</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center space-x-2 text-xs text-slate-500 dark:text-zinc-400 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>PostgreSQL + Realtime Sync</span>
          </div>
        </div>

        {dash.activeTab === "simulation" ? (
          <>
            <MeshTopologyCanvas
              devices={dash.devices}
              topologyLinks={dash.topologyLinks}
              isGossiping={dash.isGossiping}
              onSelectDevice={(id) => dash.setStartDevice(id)}
              onDeviceMove={dash.handleMoveDevice}
              theme={dash.theme}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 min-w-0 flex justify-center">
                <MobileDeviceMockup
                  accounts={dash.accounts}
                  senderVpa={dash.senderVpa}
                  setSenderVpa={dash.setSenderVpa}
                  selectedSenderAccount={dash.selectedSenderAccount}
                  receiverVpa={dash.receiverVpa}
                  setReceiverVpa={dash.setReceiverVpa}
                  amount={dash.amount}
                  setAmount={dash.setAmount}
                  pin={dash.pin}
                  setPin={dash.setPin}
                  onInject={dash.handleInject}
                  isInjecting={dash.isInjecting}
                  lastPacketId={dash.lastPacketId}
                  theme={dash.theme}
                />
              </div>

              <div className="lg:col-span-7 min-w-0 space-y-6">
                <ProtocolControls
                  currentStage={dash.currentStage}
                  totalPacketsInMesh={dash.totalPacketsInMesh}
                  bridgePacketsCount={dash.bridgePacketsCount}
                  isGossiping={dash.isGossiping}
                  isFlushing={dash.isFlushing}
                  isResetting={dash.isResetting}
                  onGossip={dash.handleGossip}
                  onFlush={dash.handleFlush}
                  onReset={dash.handleReset}
                />

                <PacketByteDissector
                  ciphertext={dash.lastCiphertext}
                  onSendTamperedPacket={dash.handleSendTamperedPacket}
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
