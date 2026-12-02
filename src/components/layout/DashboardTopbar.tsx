"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Search,
  Shield,
  Info,
  CheckCheck,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Database,
  Brain,
  HardDrive,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface TopbarNotification {
  id: string;
  type: "info" | "warning" | "action" | "success";
  title: string;
  message: string;
  read: boolean;
  actionUrl: string | null;
  timeAgo: string;
}

interface HealthSummary {
  ok: boolean;
  database: string;
  storage: string;
  aiService: string;
  timestamp: string;
}

export function DashboardTopbar() {
  const pathname = usePathname();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [notifications, setNotifications] = useState<TopbarNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [chainValid, setChainValid] = useState<{ valid: boolean; totalRecords: number } | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const title =
    pathname === "/dashboard"
      ? "System Overview"
      : pathname
          .split("/")
          .pop()
          ?.replace(/-/g, " ")
          .replace(/\b\w/g, (l) => l.toUpperCase()) || "Dashboard";

  const loadNotifications = useCallback(async () => {
    try {
      const res = await apiFetch<{
        notifications: TopbarNotification[];
        unreadCount: number;
      }>("/api/notifications?limit=8");
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // Ignore while signing in
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [pathname, loadNotifications]);

  useEffect(() => {
    const handler = () => {
      void loadNotifications();
    };
    window.addEventListener("nlams:badges-refresh", handler);
    return () => window.removeEventListener("nlams:badges-refresh", handler);
  }, [loadNotifications]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setInfoOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleOpenHealth = async () => {
    const next = !infoOpen;
    setInfoOpen(next);
    setNotifOpen(false);
    if (next) {
      try {
        const [hRes, aRes] = await Promise.all([
          apiFetch<HealthSummary>("/api/health"),
          apiFetch<{ valid: boolean; totalRecords: number }>("/api/audit/verify").catch(() => null),
        ]);
        setHealth(hRes);
        if (aRes) setChainValid(aRes);
      } catch {
        setHealth(null);
      }
    }
  };

  const handleMarkReadAndGo = async (n: TopbarNotification) => {
    if (!n.read) {
      try {
        await apiFetch(`/api/notifications/${n.id}/read`, { method: "PATCH" });
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
        setUnreadCount((c) => Math.max(0, c - 1));
        window.dispatchEvent(new Event("nlams:badges-refresh"));
      } catch {
        // ignore
      }
    }
    setNotifOpen(false);
    if (n.actionUrl) {
      router.push(n.actionUrl);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiFetch("/api/notifications/read-all", { method: "POST" });
      setNotifications((prev) => prev.map((x) => ({ ...x, read: true })));
      setUnreadCount(0);
      window.dispatchEvent(new Event("nlams:badges-refresh"));
    } catch {
      // ignore
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/projects?search=${encodeURIComponent(q)}`);
  };

  return (
    <header className="h-16 flex items-center justify-between pl-6 pr-16 md:pr-6 bg-[#052424] border-b border-white/5 shrink-0 z-30 sticky top-0">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-secondary font-medium text-white tracking-wide">{title}</h1>
        <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10">
          <Shield className="w-3.5 h-3.5 text-[#ABFF02]" />
          <span className="text-xs font-mono text-white/60">PostgreSQL + Audit Ledger</span>
        </div>
      </div>

      <div ref={dropdownRef} className="flex items-center gap-3 relative">
        <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
          <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects, districts, codes..."
            className="w-64 bg-black/40 border border-white/10 rounded-lg pl-9 pr-4 py-1.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
          />
        </form>

        {/* System Status Button */}
        <button
          type="button"
          onClick={handleOpenHealth}
          title="System Health & Cryptographic Integrity"
          className={cn(
            "p-2 rounded-lg transition-colors",
            infoOpen ? "bg-white/15 text-[#ABFF02]" : "text-white/60 hover:text-white hover:bg-white/10"
          )}
        >
          <Info className="w-5 h-5" />
        </button>

        {/* Live Notifications Bell */}
        <button
          type="button"
          onClick={() => {
            const next = !notifOpen;
            setNotifOpen(next);
            setInfoOpen(false);
            if (next) void loadNotifications();
          }}
          title="Notifications"
          className={cn(
            "relative p-2 rounded-lg transition-colors",
            notifOpen ? "bg-white/15 text-white" : "text-white/60 hover:text-white hover:bg-white/10"
          )}
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[#FB6B3C] text-[10px] font-mono font-bold text-black border-2 border-[#052424]">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {/* Notifications Dropdown */}
        {notifOpen && (
          <div className="absolute right-0 top-12 w-96 max-w-[calc(100vw-2rem)] bg-[#061c1c] border border-white/15 rounded-xl shadow-2xl overflow-hidden z-50">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/30">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-white">Notifications</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-[10px] font-mono rounded-full bg-[#FB6B3C]/20 text-[#FB6B3C] border border-[#FB6B3C]/30">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-xs text-[#ABFF02] hover:underline font-mono"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-white/40 font-secondary">
                  No notifications yet.
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void handleMarkReadAndGo(n)}
                    className={cn(
                      "w-full text-left px-4 py-3 hover:bg-white/5 transition-colors flex items-start gap-3",
                      !n.read && "bg-[#ABFF02]/[0.04]"
                    )}
                  >
                    <div className="mt-0.5 shrink-0">
                      {n.type === "warning" ? (
                        <AlertTriangle className="w-4 h-4 text-[#FB6B3C]" />
                      ) : n.type === "success" ? (
                        <CheckCircle2 className="w-4 h-4 text-[#ABFF02]" />
                      ) : (
                        <Bell className="w-4 h-4 text-[#5DFBC1]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-white truncate">{n.title}</span>
                        <span className="text-[10px] font-mono text-white/40 shrink-0">{n.timeAgo}</span>
                      </div>
                      <p className="text-xs text-white/55 line-clamp-2 mt-0.5">{n.message}</p>
                    </div>
                    {!n.read && <span className="w-2 h-2 rounded-full bg-[#FB6B3C] mt-1.5 shrink-0" />}
                  </button>
                ))
              )}
            </div>

            <Link
              href="/notifications"
              onClick={() => setNotifOpen(false)}
              className="flex items-center justify-between px-4 py-2.5 bg-black/40 border-t border-white/10 text-xs font-mono text-[#ABFF02] hover:bg-white/5 transition-colors"
            >
              <span>View all notifications</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* System Health Popover */}
        {infoOpen && (
          <div className="absolute right-10 top-12 w-80 bg-[#061c1c] border border-white/15 rounded-xl shadow-2xl p-4 z-50 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-white/60">
                NLAMS Platform Status
              </span>
              <span
                className={cn(
                  "text-[10px] font-mono px-2 py-0.5 rounded-full border",
                  health?.ok
                    ? "bg-[#ABFF02]/10 text-[#ABFF02] border-[#ABFF02]/30"
                    : "bg-[#FB6B3C]/10 text-[#FB6B3C] border-[#FB6B3C]/30"
                )}
              >
                {health ? (health.ok ? "OPERATIONAL" : "DEGRADED") : "CHECKING..."}
              </span>
            </div>

            {health && (
              <div className="space-y-2 text-xs font-mono">
                <div className="flex items-center justify-between text-white/75">
                  <span className="flex items-center gap-2">
                    <Database className="w-3.5 h-3.5 text-[#5DFBC1]" /> PostgreSQL 17
                  </span>
                  <span className="text-[#ABFF02] uppercase">{health.database}</span>
                </div>
                <div className="flex items-center justify-between text-white/75">
                  <span className="flex items-center gap-2">
                    <HardDrive className="w-3.5 h-3.5 text-[#5DFBC1]" /> Vault Storage
                  </span>
                  <span className="text-white uppercase">{health.storage}</span>
                </div>
                <div className="flex items-center justify-between text-white/75">
                  <span className="flex items-center gap-2">
                    <Brain className="w-3.5 h-3.5 text-[#5DFBC1]" /> LangGraph AI Agent
                  </span>
                  <span className={health.aiService === "up" ? "text-[#ABFF02] uppercase" : "text-[#FB6B3C] uppercase"}>
                    {health.aiService}
                  </span>
                </div>
                {chainValid && (
                  <div className="flex items-center justify-between text-white/75 pt-1 border-t border-white/10">
                    <span className="flex items-center gap-2">
                      <Shield className="w-3.5 h-3.5 text-[#ABFF02]" /> Audit Chain ({chainValid.totalRecords})
                    </span>
                    <span className={chainValid.valid ? "text-[#ABFF02]" : "text-[#FB6B3C]"}>
                      {chainValid.valid ? "VERIFIED" : "MISMATCH"}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
