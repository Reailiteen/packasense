"use client";

import { Bell, RefreshCw } from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useProjectStore } from "@/lib/store";

const descriptions = {
  created: "Project created",
  imported: "Project imported",
  updated: "Project updated",
  renamed: "Project renamed",
  duplicated: "Project duplicated",
  archived: "Project archived",
  restored: "Project restored",
  deleted: "Project deleted",
  revised: "Revision updated",
} as const;

export function NotificationsMenu() {
  const activity = useProjectStore((state) => state.activity);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="tool-btn button-icon-only notification-button" aria-label="Notifications">
          <Bell size={15} strokeWidth={1.7} />
          {activity.length > 0 && <span className="notification-indicator" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="notification-popover">
        <DropdownMenuLabel className="menu-heading">Recent activity</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {activity.slice(0, 7).map((item, index) => (
          <DropdownMenuItem key={item.id} disabled className="notification-entry">
            <span className="notification-avatar"><RefreshCw size={13} /></span>
            <span className="notification-text">
              <span>{descriptions[item.type]} <strong>{item.projectName}</strong></span>
              <span>{index === 0 && activity.length ? "Most recent" : formatDistanceToNowStrict(new Date(item.at), { addSuffix: true })}</span>
            </span>
          </DropdownMenuItem>
        ))}
        {activity.length === 0 && <p className="subtle-copy" style={{ padding: "8px 14px" }}>New project activity will appear here.</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
