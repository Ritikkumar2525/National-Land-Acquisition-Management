// @ts-nocheck
"use client";

import React from "react";
import { motion } from "framer-motion";
import { Bell, Info, AlertTriangle, CheckCircle, ChevronRight, CheckCircle2 } from "lucide-react";
import { mockNotifications } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const TYPE_ICONS = {
  info: <Info className="w-5 h-5 text-blue-500" />,
  warning: <AlertTriangle className="w-5 h-5 text-yellow-500" />,
  action: <Bell className="w-5 h-5 text-purple-500" />,
  success: <CheckCircle className="w-5 h-5 text-green-500" />,
};

const TYPE_BGS = {
  info: "bg-blue-50",
  warning: "bg-yellow-50",
  action: "bg-purple-50",
  success: "bg-green-50",
};

export default function NotificationsPage() {
  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-[--c-surface-alt] rounded-xl text-[--c-primary]">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-[--c-primary] tracking-tight">Notifications</h1>
            <p className="text-sm text-gray-500 mt-0.5">Stay updated on your tasks and system alerts.</p>
          </div>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-lg transition-colors text-sm font-medium shadow-sm">
          <CheckCircle2 className="w-4 h-4" />
          Mark all as read
        </button>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
        {mockNotifications.map((notif, idx) => (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            key={notif.id}
            className={cn(
              "group relative p-5 border-b border-gray-50 hover:bg-gray-50/80 transition-colors flex gap-4 items-start cursor-pointer",
              !notif.read && "bg-blue-50/10"
            )}
          >
            {/* Unread Indicator Line */}
            {!notif.read && (
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-r-full" />
            )}
            
            <div className={cn(
              "w-10 h-10 rounded-full flex items-center justify-center shrink-0 mt-0.5",
              TYPE_BGS[notif.type as keyof typeof TYPE_BGS] || "bg-gray-50"
            )}>
              {TYPE_ICONS[notif.type as keyof typeof TYPE_ICONS] || <Bell className="w-5 h-5 text-gray-500" />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 mb-1">
                <h3 className={cn(
                  "text-sm font-medium truncate",
                  !notif.read ? "text-gray-900" : "text-gray-700"
                )}>
                  {notif.title}
                </h3>
                <span className="text-xs text-gray-400 whitespace-nowrap shrink-0 mt-0.5">
                  {notif.timeAgo}
                </span>
              </div>
              <p className={cn(
                "text-sm line-clamp-2",
                !notif.read ? "text-gray-700" : "text-gray-500"
              )}>
                {notif.message}
              </p>
            </div>

            <div className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity self-center">
              <ChevronRight className="w-5 h-5 text-gray-400" />
            </div>
          </motion.div>
        ))}

        {mockNotifications.length === 0 && (
          <div className="p-12 text-center text-gray-500 flex flex-col items-center">
            <Bell className="w-8 h-8 text-gray-300 mb-3" />
            <p>No new notifications</p>
          </div>
        )}
      </div>
    </div>
  );
}
