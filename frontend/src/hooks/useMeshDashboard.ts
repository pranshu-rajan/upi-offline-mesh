"use client";

import { useState, useEffect, useCallback } from "react";
import confetti from "canvas-confetti";
import { sounds } from "@/components/SoundEffects";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  fetchSupabaseAccounts,
  fetchSupabaseTransactions,
} from "@/lib/supabaseClient";
import { Device, Account, Transaction, ServerKeyInfo, LogEntry } from "@/types/mesh";

const INITIAL_DEVICES: Device[] = [
  { deviceId: "phone-alice", hasInternet: false, packetCount: 0, packetIds: [] },
  { deviceId: "phone-bob", hasInternet: false, packetCount: 0, packetIds: [] },
  { deviceId: "phone-stranger1", hasInternet: false, packetCount: 0, packetIds: [] },
  { deviceId: "phone-stranger2", hasInternet: false, packetCount: 0, packetIds: [] },
  { deviceId: "phone-stranger3", hasInternet: false, packetCount: 0, packetIds: [] },
  { deviceId: "phone-bridge", hasInternet: true, packetCount: 0, packetIds: [] },
];

function resolveDefaultApiUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined" && window.location.hostname === "localhost") {
    return "http://localhost:8000/api";
  }
  return "https://upi-offline-mesh-rrm4.onrender.com/api";
}

export function useMeshDashboard() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [apiUrl] = useState<string>(resolveDefaultApiUrl);

  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [isWakingUp, setIsWakingUp] = useState<boolean>(false);
  const [serverKey, setServerKey] = useState<ServerKeyInfo | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"simulation" | "attack">("simulation");
  const [showAiChat, setShowAiChat] = useState<boolean>(false);
  const [showCryptoModal, setShowCryptoModal] = useState<boolean>(false);

  const [devices, setDevices] = useState<Device[]>(INITIAL_DEVICES);
  const [idempotencyCacheSize, setIdempotencyCacheSize] = useState<number>(0);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const [senderVpa, setSenderVpa] = useState("alice@demo");
  const [receiverVpa, setReceiverVpa] = useState("bob@demo");
  const [amount, setAmount] = useState(500);
  const [pin, setPin] = useState("1234");
  const [ttl] = useState(5);
  const [startDevice, setStartDevice] = useState("phone-alice");

  const [isInjecting, setIsInjecting] = useState(false);
  const [isGossiping, setIsGossiping] = useState(false);
  const [isFlushing, setIsFlushing] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [lastCiphertextPreview, setLastCiphertextPreview] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const saved = localStorage.getItem("upi_mesh_theme") as "light" | "dark" | null;
      const resolved = saved === "dark" || saved === "light" ? saved : "light";
      setTheme(resolved);
      document.documentElement.classList.toggle("dark", resolved === "dark");
      document.documentElement.setAttribute("data-theme", resolved);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("upi_mesh_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      document.documentElement.setAttribute("data-theme", next);
      sounds.playClick();
      return next;
    });
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      sounds.enabled = next;
      if (next) sounds.playClick();
      return next;
    });
  }, []);

  const addLog = useCallback((message: string, type: LogEntry["type"] = "info") => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(2, 9),
      time: new Date().toLocaleTimeString(),
      type,
      message,
    };
    setLogs((prev) => [entry, ...prev.slice(0, 99)]);
  }, []);

  const clearLogs = useCallback(() => setLogs([]), []);

  const refreshData = useCallback(async () => {
    try {
      const meshRes = await fetch(`${apiUrl}/mesh/state`, { cache: "no-store" });
      if (meshRes.ok) {
        const meshData = await meshRes.json();
        if (meshData.devices) setDevices(meshData.devices);
        setIdempotencyCacheSize(meshData.idempotencyCacheSize || 0);
        setBackendOnline(true);
        setIsWakingUp(false);
      } else {
        setBackendOnline(false);
      }

      let accountsLoaded = false;
      if (isSupabaseConfigured()) {
        const sbAccounts = await fetchSupabaseAccounts();
        if (sbAccounts && sbAccounts.length > 0) {
          setAccounts(
            sbAccounts.map((a) => ({
              vpa: a.vpa,
              holderName: a.holder_name,
              balance: Number(a.balance),
              version: a.version,
              devicePublicKey: a.device_public_key,
              lastSequenceNumber: a.last_sequence_number,
              offlineLimit: a.offline_limit ? Number(a.offline_limit) : 5000,
            }))
          );
          accountsLoaded = true;
        }
      }
      if (!accountsLoaded) {
        const accRes = await fetch(`${apiUrl}/accounts`, { cache: "no-store" });
        if (accRes.ok) {
          setAccounts((await accRes.json()) || []);
        }
      }

      let txLoaded = false;
      if (isSupabaseConfigured()) {
        const sbTxs = await fetchSupabaseTransactions();
        if (sbTxs && sbTxs.length > 0) {
          setTransactions(
            sbTxs.map((t) => ({
              id: t.id,
              senderVpa: t.sender_vpa,
              receiverVpa: t.receiver_vpa,
              amount: Number(t.amount),
              status: t.status,
              bridgeNodeId: t.bridge_node_id,
              hopCount: t.hop_count,
              settledAt: t.settled_at,
            }))
          );
          txLoaded = true;
        }
      }
      if (!txLoaded) {
        const txRes = await fetch(`${apiUrl}/transactions`, { cache: "no-store" });
        if (txRes.ok) {
          setTransactions((await txRes.json()) || []);
        }
      }
    } catch {
      setBackendOnline(false);
      setIsWakingUp(true);
    }
  }, [apiUrl]);

  useEffect(() => {
    let isMounted = true;
    async function loadKey() {
      try {
        const res = await fetch(`${apiUrl}/server-key`);
        if (res.ok && isMounted) {
          setServerKey(await res.json());
          setBackendOnline(true);
          setIsWakingUp(false);
        }
      } catch {
        if (isMounted) {
          setIsWakingUp(true);
          setBackendOnline(false);
        }
      }
    }

    const timer = setTimeout(() => {
      loadKey();
      refreshData();
    }, 0);
    const interval = setInterval(refreshData, 3000);
    return () => {
      isMounted = false;
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [apiUrl, refreshData]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const sb = getSupabaseClient();
    if (!sb) return;

    const channel = sb
      .channel("upi-mesh-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions" },
        () => {
          sounds.playSettlement();
          addLog("⚡ [SUPABASE REALTIME] New transaction settled in PostgreSQL", "success");
          refreshData();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "accounts" },
        () => refreshData()
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          addLog(
            "⚡ [SUPABASE REALTIME] Connected to live PostgreSQL publication channel",
            "success"
          );
        }
      });

    return () => {
      sb.removeChannel(channel);
    };
  }, [addLog, refreshData]);

  const handleInject = useCallback(async () => {
    if (senderVpa === receiverVpa) {
      sounds.playAlert();
      addLog("Sender and receiver cannot be identical", "warning");
      return;
    }
    setIsInjecting(true);
    try {
      const res = await fetch(`${apiUrl}/demo/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderVpa, receiverVpa, amount, pin, ttl, startDevice }),
      });
      if (res.ok) {
        const data = await res.json();
        setLastCiphertextPreview(data.ciphertext || data.ciphertextPreview);
        sounds.playBleChirp();
        addLog(
          `📤 Packet [${data.packetId.substring(0, 8)}] signed via ECDSA P-256, encrypted via RSA-OAEP + AES-GCM & injected at ${data.injectedAt} (TTL: ${data.ttl})`,
          "inject"
        );
        refreshData();
      } else {
        sounds.playAlert();
        addLog(`Injection failed (status ${res.status}). If backend was asleep, it is waking up!`, "error");
      }
    } catch (err: unknown) {
      sounds.playAlert();
      addLog(`Connecting to backend... (${err instanceof Error ? err.message : String(err)})`, "warning");
    } finally {
      setIsInjecting(false);
    }
  }, [addLog, amount, apiUrl, pin, receiverVpa, refreshData, senderVpa, startDevice, ttl]);

  const handleGossip = useCallback(async () => {
    setIsGossiping(true);
    sounds.playBleChirp();
    try {
      const res = await fetch(`${apiUrl}/mesh/gossip`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        addLog(
          `🔄 BLE Gossip Round: ${data.transfers} packet transfer(s) across peer devices. State: ${JSON.stringify(data.deviceCounts)}`,
          "gossip"
        );
        refreshData();
      } else {
        sounds.playAlert();
        addLog(`Gossip round failed with status ${res.status}`, "error");
      }
    } catch (err: unknown) {
      sounds.playAlert();
      addLog(`Connecting to backend... (${err instanceof Error ? err.message : String(err)})`, "warning");
    } finally {
      setIsGossiping(false);
    }
  }, [addLog, apiUrl, refreshData]);

  const handleFlush = useCallback(async () => {
    setIsFlushing(true);
    try {
      const res = await fetch(`${apiUrl}/mesh/flush`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        addLog(
          `📡 Bridge Flush: ${data.uploadsAttempted} upload(s) fired concurrently into settlement core`,
          "info"
        );

        let settledCount = 0;
        interface BridgeResult {
          bridgeNode: string;
          packetId: string;
          outcome: string;
          reason?: string;
          transactionId?: number;
        }

        data.results.forEach((r: BridgeResult) => {
          if (r.outcome === "SETTLED") {
            settledCount++;
            addLog(
              `✅ SETTLED: Bridge ${r.bridgeNode} delivered packet [${r.packetId}] → Tx ID: ${r.transactionId}`,
              "success"
            );
          } else if (r.outcome === "DUPLICATE_DROPPED") {
            addLog(
              `⚡ DUPLICATE DROPPED: Bridge ${r.bridgeNode} packet [${r.packetId}] caught by atomic idempotency gate (Zero duplicate debit!)`,
              "warning"
            );
          } else {
            addLog(
              `❌ ${r.outcome}: Bridge ${r.bridgeNode} packet [${r.packetId}] rejected: ${r.reason}`,
              "error"
            );
          }
        });

        if (settledCount > 0) {
          sounds.playSettlement();
          confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
        }
        refreshData();
      } else {
        sounds.playAlert();
        addLog(`Flush failed with status ${res.status}`, "error");
      }
    } catch (err: unknown) {
      sounds.playAlert();
      addLog(`Connecting to backend... (${err instanceof Error ? err.message : String(err)})`, "warning");
    } finally {
      setIsFlushing(false);
    }
  }, [addLog, apiUrl, refreshData]);

  const handleReset = useCallback(async () => {
    setIsResetting(true);
    sounds.playClick();
    try {
      const res = await fetch(`${apiUrl}/mesh/reset`, { method: "POST" });
      if (res.ok) {
        addLog("🗑️ Mesh state and idempotency cache cleared successfully", "info");
        setLastCiphertextPreview(null);
        refreshData();
      }
    } catch (err: unknown) {
      addLog(`Reset signal sent. (${err instanceof Error ? err.message : String(err)})`, "warning");
    } finally {
      setIsResetting(false);
    }
  }, [addLog, apiUrl, refreshData]);

  const handleMoveDevice = useCallback(
    async (deviceId: string, x: number, y: number) => {
      try {
        await fetch(`${apiUrl}/mesh/move-device`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deviceId, x, y }),
        });
      } catch {
        // Ignore transient move sync errors
      }
    },
    [apiUrl]
  );

  const totalVolume = transactions
    .filter((t) => t.status === "SETTLED")
    .reduce((acc, curr) => acc + Number(curr.amount), 0);

  const totalPacketsInMesh = devices.reduce((acc, d) => acc + (d.packetCount || 0), 0);

  return {
    theme,
    apiUrl,
    backendOnline,
    isWakingUp,
    serverKey,
    soundEnabled,
    activeTab,
    setActiveTab,
    showAiChat,
    setShowAiChat,
    showCryptoModal,
    setShowCryptoModal,
    devices,
    idempotencyCacheSize,
    accounts,
    transactions,
    logs,
    senderVpa,
    setSenderVpa,
    receiverVpa,
    setReceiverVpa,
    amount,
    setAmount,
    pin,
    setPin,
    setStartDevice,
    isInjecting,
    isGossiping,
    isFlushing,
    isResetting,
    lastCiphertextPreview,
    totalVolume,
    totalPacketsInMesh,
    toggleTheme,
    toggleSound,
    addLog,
    clearLogs,
    refreshData,
    handleInject,
    handleGossip,
    handleFlush,
    handleReset,
    handleMoveDevice,
  };
}
