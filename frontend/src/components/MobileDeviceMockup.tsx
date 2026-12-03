"use client";

import React, { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Battery, CheckCircle2, Lock, QrCode, WifiOff } from "lucide-react";
import { sounds } from "./SoundEffects";
import { Account } from "@/types/mesh";

interface MobileDeviceMockupProps {
  accounts: Account[];
  senderVpa: string;
  setSenderVpa: (v: string) => void;
  selectedSenderAccount: Account | null;
  receiverVpa: string;
  setReceiverVpa: (v: string) => void;
  amount: number;
  setAmount: (v: number) => void;
  pin: string;
  setPin: (v: string) => void;
  onInject: () => void;
  isInjecting: boolean;
  lastPacketId: string | null;
  theme?: "light" | "dark";
}

const DEMO_VPAS = ["alice@demo", "bob@demo", "carol@demo", "dave@demo"];
const QUICK_AMOUNTS = [100, 250, 500];

export default function MobileDeviceMockup({
  accounts,
  senderVpa,
  setSenderVpa,
  selectedSenderAccount,
  receiverVpa,
  setReceiverVpa,
  amount,
  setAmount,
  pin,
  setPin,
  onInject,
  isInjecting,
  lastPacketId,
  theme = "light",
}: MobileDeviceMockupProps) {
  const [showQr, setShowQr] = useState<boolean>(false);
  const isDark = theme === "dark";

  const vpaOptions = useMemo(() => {
    const fromAccounts = accounts.map((a) => a.vpa);
    return fromAccounts.length > 0 ? fromAccounts : DEMO_VPAS;
  }, [accounts]);

  const qrPayload = useMemo(
    () =>
      JSON.stringify({
        scheme: "upi-offline-mesh",
        sender: senderVpa,
        receiver: receiverVpa,
        amount,
        currency: "INR",
      }),
    [senderVpa, receiverVpa, amount]
  );

  const handleKeypadPress = (digit: string) => {
    sounds.playClick();
    if (digit === "del") {
      setPin(pin.slice(0, -1));
    } else if (pin.length < 4) {
      setPin(pin + digit);
    }
  };

  return (
    <div className="workbench-panel rounded-2xl p-5 flex flex-col items-center w-full max-w-sm space-y-4">
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-mono text-[10px] font-bold">
            STEP 01
          </span>
          <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-zinc-200">
            Offline Sender Phone
          </h3>
        </div>
        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
          ECDSA P-256
        </span>
      </div>

      {/* Smartphone Chassis */}
      <div
        className={`w-full max-w-[310px] rounded-[40px] p-2.5 relative overflow-hidden ${
          isDark
            ? "bg-zinc-900 border-[4px] border-zinc-700 shadow-2xl"
            : "bg-slate-200 border-[4px] border-slate-300 shadow-lg"
        }`}
      >
        <div className="absolute top-3.5 left-1/2 -translate-x-1/2 w-20 h-3.5 bg-slate-950 rounded-full z-30 flex items-center justify-end px-2">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        </div>

        <div className="w-full bg-white dark:bg-zinc-950 rounded-[32px] p-4 pt-6 flex flex-col justify-between min-h-[515px] border border-slate-200/80 dark:border-zinc-800">
          {/* Status Bar */}
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-zinc-400 px-1 mb-2 font-mono">
            <span>09:41</span>
            <div className="flex items-center space-x-1.5 text-amber-700 dark:text-amber-400">
              <span className="text-[10px] uppercase font-bold">No 4G</span>
              <WifiOff className="w-3.5 h-3.5" />
              <Battery className="w-3.5 h-3.5 text-slate-600 dark:text-zinc-300" />
            </div>
          </div>

          {/* App Header */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
            <div className="flex items-center space-x-2">
              <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                U
              </div>
              <div>
                <span className="font-bold text-xs text-slate-900 dark:text-zinc-100 block leading-none">
                  UPI Offline Lite
                </span>
                <span className="text-[10px] font-mono text-slate-600 dark:text-zinc-400 tabular-nums">
                  {selectedSenderAccount
                    ? `Bal: ₹${Number(selectedSenderAccount.balance).toFixed(2)} • Seq #${selectedSenderAccount.lastSequenceNumber || 0}`
                    : "Limit: ₹5,000.00"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowQr(!showQr)}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-900 text-slate-500 cursor-pointer transition"
              aria-label="Toggle payment QR code"
              title="Toggle QR Code"
            >
              <QrCode className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </button>
          </div>

          {showQr ? (
            <div className="flex-1 flex flex-col items-center justify-center p-3 text-center space-y-3">
              <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-sm">
                <QRCodeSVG value={qrPayload} size={150} />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
                Scan via BLE or Camera to inspect payment intent
              </p>
              <button
                type="button"
                onClick={() => setShowQr(false)}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 cursor-pointer"
              >
                Back to keypad
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between py-2 space-y-2.5">
              {/* Sender & Receiver Selectors */}
              <div className="bg-slate-50 dark:bg-zinc-900/80 p-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="sender-vpa" className="text-slate-500 dark:text-zinc-400 font-medium">
                    From
                  </label>
                  <select
                    id="sender-vpa"
                    value={senderVpa}
                    onChange={(e) => setSenderVpa(e.target.value)}
                    className="font-mono text-xs font-bold text-right text-slate-900 dark:text-zinc-100 bg-transparent cursor-pointer"
                  >
                    {vpaOptions.map((v) => (
                      <option key={v} value={v} className="bg-white dark:bg-zinc-900">
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between text-[11px] border-t border-slate-200/70 dark:border-zinc-800 pt-1.5">
                  <label htmlFor="receiver-vpa" className="text-slate-500 dark:text-zinc-400 font-medium">
                    To
                  </label>
                  <select
                    id="receiver-vpa"
                    value={receiverVpa}
                    onChange={(e) => setReceiverVpa(e.target.value)}
                    className="font-mono text-xs font-bold text-right text-slate-900 dark:text-zinc-100 bg-transparent cursor-pointer"
                  >
                    {vpaOptions.map((v) => (
                      <option key={v} value={v} className="bg-white dark:bg-zinc-900">
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Amount Input & Quick Presets */}
              <div className="text-center space-y-1.5">
                <div className="flex items-center justify-center space-x-1 font-mono">
                  <span className="text-lg font-bold text-slate-400">₹</span>
                  <input
                    aria-label="Payment amount in rupees"
                    type="number"
                    min={1}
                    max={5000}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white bg-transparent text-center w-28"
                  />
                </div>
                <div className="flex items-center justify-center space-x-1.5">
                  {QUICK_AMOUNTS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setAmount(preset);
                      }}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border transition cursor-pointer ${
                        amount === preset
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-blue-400"
                      }`}
                    >
                      ₹{preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* PIN Dots + Demo Hint */}
              <div className="space-y-1">
                <div className="flex items-center justify-center space-x-2">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className={`w-2.5 h-2.5 rounded-full border transition-all ${
                        pin.length > idx
                          ? "bg-blue-600 dark:bg-blue-400 border-blue-600 dark:border-blue-400 scale-110"
                          : "border-slate-300 dark:border-zinc-700 bg-transparent"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[10px] text-center font-mono text-slate-600 dark:text-zinc-400">
                  Demo PIN: 1234
                </p>
              </div>

              {/* Numeric Keypad */}
              <div className="grid grid-cols-3 gap-1.5 text-center font-mono font-bold text-xs select-none">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "del"].map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      if (k === "C") {
                        sounds.playClick();
                        setPin("");
                      } else {
                        handleKeypadPress(k);
                      }
                    }}
                    type="button"
                    aria-label={k === "del" ? "Delete digit" : k === "C" ? "Clear PIN" : `Digit ${k}`}
                    className="py-2 rounded-lg bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 border border-slate-200/70 dark:border-zinc-800 active:scale-95 transition cursor-pointer"
                  >
                    {k === "del" ? "⌫" : k}
                  </button>
                ))}
              </div>

              {lastPacketId && (
                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[10px] font-mono text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                  <span className="flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>Buffered: {lastPacketId.slice(0, 8)}</span>
                  </span>
                  <span>Ready for BLE</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  sounds.playBleChirp();
                  onInject();
                }}
                disabled={isInjecting || pin.length < 4}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center space-x-2 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{isInjecting ? "Signing & Encrypting..." : "Sign & Broadcast via BLE"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
