"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import confetti from "canvas-confetti";
import { sounds } from "@/components/SoundEffects";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  fetchSupabaseAccounts,
  fetchSupabaseTransactions,
} from "@/lib/supabaseClient";
import {
  Device,
  Account,
  Transaction,
  ServerKeyInfo,
  LogEntry,
  TopologyLink,
} from "@/types/mesh";

export type MissionStage = "sign" | "relay" | "flush" | "settled";

const INITIAL_DEVICES: Device[] = [
  { deviceId: "phone-alice", role: "Sender", hasInternet: false, x: 130, y: 190, battery: 89, packetCount: 0, packetIds: [] },
  { deviceId: "phone-bob", role: "Receiver", hasInternet: false, x: 310, y: 195, battery: 73, packetCount: 0, packetIds: [] },
  { deviceId: "phone-stranger1", role: "Relay", hasInternet: false, x: 310, y: 90, battery: 64, packetCount: 0, packetIds: [] },
  { deviceId: "phone-stranger2", role: "Relay", hasInternet: false, x: 320, y: 300, battery: 78, packetCount: 0, packetIds: [] },
  { deviceId: "phone-stranger3", role: "Relay", hasInternet: false, x: 490, y: 195, battery: 45, packetCount: 0, packetIds: [] },
  { deviceId: "phone-bridge", role: "Bridge", hasInternet: true, x: 680, y: 190, battery: 92, packetCount: 0, packetIds: [] },
];

function resolveDefaultApiUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined" && window.location.hostname === "localhost") {
    return "http://localhost:8000/api";
  }
  return "https://upi-offline-mesh-rrm4.onrender.com/api";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
  const [topologyLinks, setTopologyLinks] = useState<TopologyLink[]>([]);
  const [idempotencyCacheSize, setIdempotencyCacheSize] = useState<number>(0);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const [senderVpa, setSenderVpa] = useState("alice@demo");
  const [receiverVpa, setReceiverVpa] = useState("bob@demo");
  const [amount, setAmount] = useState(250);
  const [pin, setPin] = useState("1234");
  const [ttl] = useState(5);
  const [startDevice, setStartDevice] = useState("phone-alice");

  const [isInjecting, setIsInjecting] = useState(false);
  const [isGossiping, setIsGossiping] = useState(false);
  const [isFlushing, setIsFlushing] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isAutoDemoRunning, setIsAutoDemoRunning] = useState(false);
  const [hasSettledInSession, setHasSettledInSession] = useState(false);
  const [lastCiphertext, setLastCiphertext] = useState<string | null>(null);
  const [lastPacketId, setLastPacketId] = useState<string | null>(null);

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
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      time: new Date().toLocaleTimeString(),
      type,
      message,
    };
    setLogs((prev) => [entry, ...prev.slice(0, 99)]);
  }, []);

  const clearLogs = useCallback(() => setLogs([]), []);

  const refreshData = useCallback(async () => {
    try {
      const [meshRes, topoRes] = await Promise.all([
        fetch(`${apiUrl}/mesh/state`, { cache: "no-store" }),
        fetch(`${apiUrl}/mesh/topology`, { cache: "no-store" }),
      ]);

      if (meshRes.ok) {
        const meshData = await meshRes.json();
        if (meshData.devices) setDevices(meshData.devices);
        setIdempotencyCacheSize(meshData.idempotencyCacheSize || 0);
        setBackendOnline(true);
        setIsWakingUp(false);
      } else {
        setBackendOnline(false);
      }

      if (topoRes.ok) {
        const topoData = await topoRes.json();
        if (Array.isArray(topoData.links)) {
          setTopologyLinks(topoData.links);
        }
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
          addLog("[SUPABASE REALTIME] New transaction committed to PostgreSQL", "success");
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
          addLog("[SUPABASE REALTIME] Connected to PostgreSQL CDC stream", "success");
        }
      });

    return () => {
      sb.removeChannel(channel);
    };
  }, [addLog, refreshData]);

  const handleInject = useCallback(async (): Promise<boolean> => {
    if (senderVpa === receiverVpa) {
      sounds.playAlert();
      addLog("Sender and receiver VPAs must be different", "warning");
      return false;
    }
    if (amount <= 0) {
      sounds.playAlert();
      addLog("Payment amount must be greater than ₹0", "warning");
      return false;
    }
    setIsInjecting(true);
    setHasSettledInSession(false);
    try {
      const res = await fetch(`${apiUrl}/demo/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderVpa, receiverVpa, amount, pin, ttl, startDevice }),
      });
      if (res.ok) {
        const data = await res.json();
        setLastCiphertext(data.ciphertext || data.ciphertextPreview);
        setLastPacketId(data.packetId);
        sounds.playBleChirp();
        addLog(
          `Packet [${data.packetId.substring(0, 8)}] signed (ECDSA P-256) + encrypted (RSA-OAEP + AES-GCM) at ${data.injectedAt} (TTL ${data.ttl})`,
          "inject"
        );
        await refreshData();
        return true;
      }
      sounds.playAlert();
      addLog(`Injection failed (HTTP ${res.status}). Wait for backend startup if waking up.`, "error");
      return false;
    } catch (err: unknown) {
      sounds.playAlert();
      addLog(`Backend unreachable: ${err instanceof Error ? err.message : String(err)}`, "warning");
      return false;
    } finally {
      setIsInjecting(false);
    }
  }, [addLog, amount, apiUrl, pin, receiverVpa, refreshData, senderVpa, startDevice, ttl]);

  const handleGossip = useCallback(async (): Promise<number> => {
    setIsGossiping(true);
    sounds.playBleChirp();
    try {
      const res = await fetch(`${apiUrl}/mesh/gossip`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        addLog(
          `BLE Gossip Hop: ${data.transfers} packet transfer(s) across in-range peers`,
          "gossip"
        );
        await refreshData();
        return Number(data.transfers || 0);
      }
      sounds.playAlert();
      addLog(`Gossip round failed (HTTP ${res.status})`, "error");
      return 0;
    } catch (err: unknown) {
      sounds.playAlert();
      addLog(`Backend unreachable: ${err instanceof Error ? err.message : String(err)}`, "warning");
      return 0;
    } finally {
      setIsGossiping(false);
    }
  }, [addLog, apiUrl, refreshData]);

  const handleFlush = useCallback(async (): Promise<boolean> => {
    setIsFlushing(true);
    try {
      const res = await fetch(`${apiUrl}/mesh/flush`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        addLog(
          `Bridge Flush: ${data.uploadsAttempted} concurrent upload(s) dispatched to core ledger`,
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
              `SETTLED: ${r.bridgeNode} delivered [${r.packetId}] -> Tx #${r.transactionId}`,
              "success"
            );
          } else if (r.outcome === "DUPLICATE_DROPPED") {
            addLog(
              `DUPLICATE DROPPED: ${r.bridgeNode} [${r.packetId}] blocked by atomic idempotency gate`,
              "warning"
            );
          } else {
            addLog(
              `REJECTED (${r.outcome}): ${r.bridgeNode} [${r.packetId}] (${r.reason})`,
              "error"
            );
          }
        });

        if (settledCount > 0) {
          setHasSettledInSession(true);
          sounds.playSettlement();
          confetti({ particleCount: 70, spread: 65, origin: { y: 0.65 } });
        }
        await refreshData();
        return settledCount > 0;
      }
      sounds.playAlert();
      addLog(`Flush failed (HTTP ${res.status})`, "error");
      return false;
    } catch (err: unknown) {
      sounds.playAlert();
      addLog(`Backend unreachable: ${err instanceof Error ? err.message : String(err)}`, "warning");
      return false;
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
        addLog("Mesh packet buffers and idempotency cache cleared", "info");
        setLastCiphertext(null);
        setLastPacketId(null);
        setHasSettledInSession(false);
        await refreshData();
      }
    } catch (err: unknown) {
      addLog(`Reset failed: ${err instanceof Error ? err.message : String(err)}`, "warning");
    } finally {
      setIsResetting(false);
    }
  }, [addLog, apiUrl, refreshData]);

  const handleMoveDevice = useCallback(
    async (deviceId: string, x: number, y: number, hasInternet?: boolean) => {
      setDevices((prev) =>
        prev.map((d) =>
          d.deviceId === deviceId
            ? { ...d, x, y, hasInternet: hasInternet ?? d.hasInternet }
            : d
        )
      );
      try {
        await fetch(`${apiUrl}/mesh/move-device`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deviceId, x, y, hasInternet }),
        });
        await refreshData();
      } catch {
        // Ignore transient sync error during drag
      }
    },
    [apiUrl, refreshData]
  );

  const handleSendTamperedPacket = useCallback(
    async (tamperedCiphertext: string) => {
      try {
        const res = await fetch(`${apiUrl}/bridge/ingest`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Bridge-Node-Id": "dissector-tamper-probe",
            "X-Hop-Count": "2",
          },
          body: JSON.stringify({
            packetId: lastPacketId || `tamper-${Date.now()}`,
            ttl: 3,
            createdAt: Date.now(),
            ciphertext: tamperedCiphertext,
          }),
        });
        const result = await res.json();
        if (result.outcome === "INVALID") {
          sounds.playAlert();
          addLog(
            `TAMPER REJECTED: Core returned ${result.outcome} (${result.reason}) via AES-256-GCM tag verification`,
            "success"
          );
        } else {
          addLog(`Tamper probe outcome: ${result.outcome}`, "warning");
        }
        await refreshData();
        return result;
      } catch (err: unknown) {
        addLog(`Tamper probe failed: ${err instanceof Error ? err.message : String(err)}`, "error");
        return null;
      }
    },
    [addLog, apiUrl, lastPacketId, refreshData]
  );

  const runAutoDemo = useCallback(async () => {
    if (isAutoDemoRunning) return;
    setActiveTab("simulation");
    setIsAutoDemoRunning(true);
    addLog("Auto-Demo started: Signing offline payment -> BLE multi-hop relay -> 4G settlement", "info");

    try {
      const injected = await handleInject();
      if (!injected) return;
      await sleep(950);

      for (let hop = 1; hop <= 3; hop++) {
        await handleGossip();
        await sleep(950);
      }

      await handleFlush();
    } finally {
      setIsAutoDemoRunning(false);
    }
  }, [addLog, handleFlush, handleGossip, handleInject, isAutoDemoRunning]);

  const totalVolume = useMemo(
    () =>
      transactions
        .filter((t) => t.status === "SETTLED")
        .reduce((acc, curr) => acc + Number(curr.amount), 0),
    [transactions]
  );

  const totalPacketsInMesh = useMemo(
    () => devices.reduce((acc, d) => acc + (d.packetCount || 0), 0),
    [devices]
  );

  const bridgePacketsCount = useMemo(
    () =>
      devices
        .filter((d) => d.hasInternet)
        .reduce((acc, d) => acc + (d.packetCount || 0), 0),
    [devices]
  );

  const currentStage: MissionStage = useMemo(() => {
    if (hasSettledInSession && bridgePacketsCount === 0) return "settled";
    if (bridgePacketsCount > 0) return "flush";
    if (totalPacketsInMesh > 0) return "relay";
    return "sign";
  }, [bridgePacketsCount, hasSettledInSession, totalPacketsInMesh]);

  const selectedSenderAccount = useMemo(
    () => accounts.find((a) => a.vpa === senderVpa) || null,
    [accounts, senderVpa]
  );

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
    topologyLinks,
    idempotencyCacheSize,
    accounts,
    selectedSenderAccount,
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
    startDevice,
    setStartDevice,
    isInjecting,
    isGossiping,
    isFlushing,
    isResetting,
    isAutoDemoRunning,
    currentStage,
    lastCiphertext,
    lastPacketId,
    totalVolume,
    totalPacketsInMesh,
    bridgePacketsCount,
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
    handleSendTamperedPacket,
    runAutoDemo,
  };
}
