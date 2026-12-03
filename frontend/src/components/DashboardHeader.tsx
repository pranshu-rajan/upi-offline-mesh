"use client";

import React from "react";
import { Bot, Lock, Moon, Radio, Sun, Volume2, VolumeX } from "lucide-react";
import { sounds } from "@/components/SoundEffects";

interface DashboardHeaderProps {
  theme: "light" | "dark";
  toggleTheme: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  backendOnline: boolean;
  isWakingUp: boolean;
  onRefresh: () => void;
  onOpenCryptoModal: () => void;
  showAiChat: boolean;
  onToggleAiChat: () => void;
}

export default function DashboardHeader({
  theme,
  toggleTheme,
  soundEnabled,
  toggleSound,
  backendOnline,
  isWakingUp,
  onRefresh,
  onOpenCryptoModal,
  showAiChat,
  onToggleAiChat,
}: DashboardHeaderProps) {
  return (
    <header className="border-b border-slate-200 dark:border-zinc-800 sticky top-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        <div className="flex items-center space-x-2 min-w-0 shrink-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Radio className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <h1 className="font-extrabold text-sm sm:text-lg tracking-tight text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                UPI Offline Mesh
              </h1>
              <span className="text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 hidden sm:inline">
                BLE Store &amp; Forward
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 hidden md:block truncate">
              ECDSA P-256 • RSA-2048 OAEP + AES-256-GCM • FastAPI + PostgreSQL
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-1 sm:space-x-2 text-xs shrink-0">
          <button
            onClick={toggleTheme}
            type="button"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="flex items-center space-x-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-semibold transition cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
            <span className="hidden sm:inline font-mono">{theme === "dark" ? "Light" : "Dark"}</span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
            title={soundEnabled ? "Mute Sound Effects" : "Enable Sound Effects"}
            className="hidden sm:inline-flex p-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            title="Click to re-ping settlement engine"
            className={`flex items-center space-x-1.5 px-2 sm:px-3 py-1.5 rounded-full border transition cursor-pointer ${
              backendOnline
                ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                : isWakingUp
                  ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                  : "bg-slate-100 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                backendOnline
                  ? "bg-emerald-500"
                  : isWakingUp
                    ? "bg-amber-500"
                    : "bg-slate-400"
              }`}
            />
            <span className="font-semibold text-[11px] whitespace-nowrap">
              {backendOnline ? (
                <>
                  <span className="hidden sm:inline">Core </span>Online
                </>
              ) : isWakingUp ? (
                "Waking..."
              ) : (
                "Sync"
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onOpenCryptoModal();
            }}
            aria-label="Crypto Specs"
            className="flex items-center space-x-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-blue-400 transition cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden md:inline font-semibold text-[11px]">Crypto Specs</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onToggleAiChat();
            }}
            aria-label="AI Copilot"
            className={`flex items-center space-x-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
              showAiChat
                ? "bg-blue-600 text-white border-blue-600"
                : "border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-blue-400"
            }`}
          >
            <Bot className={`w-3.5 h-3.5 ${showAiChat ? "text-white" : "text-blue-600 dark:text-blue-400"}`} />
            <span className="hidden sm:inline font-semibold text-[11px]">AI Copilot</span>
          </button>
        </div>
      </div>
    </header>
  );
}
