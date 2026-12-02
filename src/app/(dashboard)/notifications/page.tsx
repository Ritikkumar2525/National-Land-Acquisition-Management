"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  Bell,
  Info,
  AlertTriangle,
  CheckCircle,
  ChevronRight,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface NotificationDto {
  id: string;
  slugId: string | null;
  type: "info" | "warning" | "action" | "success";
  title: string;
  message: string;
  read: boolean;
  actionUrl: string | null;
  targetRole: string | null;
  createdAt: string;
  timeAgo: string;
}

const TYPE_ICONS: Record<NotificationDto["type"], React.ReactNode> = {
  info: <Info className="w-5 h-5 text-[#5DFBC1]" />,
  warning: <AlertTriangle className="w-5 h-5 text-[#FB6B3C]" />,
  action: <Bell className="w-5 h-5 text-[#ABFF02]" />,
  success: <CheckCircle className="w-5 h-5 text-[#ABFF02]" />,
};

const TYPE_BGS: Record<NotificationDto["type"], string> = {
  info: "bg-[#5DFBC1]/10 border-[#5DFBC1]/25",
  warning: "bg-[#FB6B3C]/10 border-[#FB6B3C]/25",
  action: "bg-[#ABFF02]/10 border-[#ABFF02]/25",
  success: "bg-[#ABFF02]/10 border-[#ABFF02]/25",
};

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread" | "action" | "warning">("all");

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (filter === "unread") qs.set("unreadOnly", "true");
      if (filter === "action" || filter === "warning") qs.set("type", filter);

      const res = await apiFetch<{
        notifications: NotificationDto[];
        unreadCount: number;
      }>(`/api/notifications?${qs.toString()}`);

      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await apiFetch("/api/notifications/read-all", { method: "POST" });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      window.dispatchEvent(new Event("nlams:badges-refresh"));
    } catch (err) {
      console.error("Failed marking all notifications read:", err);
    } finally {
      setMarkingAll(false);
    }
  };

  const handleClickNotification = async (notif: NotificationDto) => {
    if (!notif.read) {
      try {
        await apiFetch(`/api/notifications/${notif.id}/read`, { method: "PATCH" });
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
        window.dispatchEvent(new Event("nlams:badges-refresh"));
      } catch (err) {
        console.error("Failed to mark notification read:", err);
      }
    }
    if (notif.actionUrl) {
      router.push(notif.actionUrl);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 text-white pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-[#ABFF02]/10 border border-[#ABFF02]/30 rounded-xl text-[#ABFF02]">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-white tracking-tight font-secondary">
              Notifications
            </h1>
            <p className="text-sm text-white/50 mt-0.5 font-secondary">
              Workflow alerts, AI verification triggers, and statutory SLA updates ({unreadCount} unread).
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={unreadCount === 0 || markingAll}
          onClick={() => void handleMarkAllRead()}
          className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-40 text-white rounded-lg transition-colors text-sm font-medium font-secondary"
        >
          {markingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4 text-[#ABFF02]" />}
          Mark all as read
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "all", label: "All Activity" },
            { key: "unread", label: `Unread (${unreadCount})` },
            { key: "action", label: "Action Required" },
            { key: "warning", label: "SLA & Warnings" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={cn(
              "px-3.5 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider border transition-all",
              filter === tab.key
                ? "bg-[#ABFF02]/15 text-[#ABFF02] border-[#ABFF02]/40"
                : "bg-black/40 text-white/60 border-white/10 hover:text-white"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="bg-black/40 backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden divide-y divide-white/5">
        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-white/50 font-mono text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-[#ABFF02]" /> Loading live notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-12 text-center text-white/40 flex flex-col items-center">
            <Bell className="w-8 h-8 text-white/20 mb-3" />
            <p className="font-secondary">No notifications match this view.</p>
          </div>
        ) : (
          notifications.map((notif, idx) => (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.03, 0.25) }}
              key={notif.id}
              onClick={() => void handleClickNotification(notif)}
              className={cn(
                "w-full text-left group relative p-5 hover:bg-white/[0.04] transition-colors flex gap-4 items-start",
                !notif.read && "bg-[#ABFF02]/[0.03]"
              )}
            >
              {!notif.read && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#ABFF02] rounded-r-full" />
              )}

              <div
                className={cn(
                  "w-10 h-10 rounded-full border flex items-center justify-center shrink-0 mt-0.5",
                  TYPE_BGS[notif.type]
                )}
              >
                {TYPE_ICONS[notif.type]}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-3 mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <h3
                      className={cn(
                        "text-sm font-medium truncate font-secondary",
                        !notif.read ? "text-white" : "text-white/70"
                      )}
                    >
                      {notif.title}
                    </h3>
                    {notif.targetRole && (
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono text-white/50 uppercase">
                        {notif.targetRole.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono text-white/40 whitespace-nowrap shrink-0">
                    {notif.timeAgo}
                  </span>
                </div>
                <p
                  className={cn(
                    "text-sm line-clamp-2 font-secondary",
                    !notif.read ? "text-white/80" : "text-white/50"
                  )}
                >
                  {notif.message}
                </p>
              </div>

              {notif.actionUrl && (
                <div className="shrink-0 opacity-50 group-hover:opacity-100 transition-opacity self-center">
                  <ChevronRight className="w-5 h-5 text-[#ABFF02]" />
                </div>
              )}
            </motion.button>
          ))
        )}
      </div>
    </div>
  );
}
