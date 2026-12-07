'use client';

/**
 * Header notification bell (Phase 7): unread badge, dropdown of the
 * latest notifications, click-to-open (marks read + follows the link),
 * and mark-all-read. Refreshes on mount, when opened, and every 60s.
 */

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import type { NotificationDTO, Paginated } from '@recruit/shared-types';
import { apiFetch, ApiError } from '@/services/api-client';

type NotificationsResponse = Paginated<NotificationDTO> & { unread: number };

/** ISO timestamp → "2m ago", "3h ago", else a short date. */
function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  async function load() {
    try {
      const data = await apiFetch<NotificationsResponse>('/notifications?pageSize=10');
      setItems(data.items);
      setUnread(data.unread);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load notifications');
    }
  }

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Close when clicking outside the panel.
  useEffect(() => {
    if (!open) return;
    function onDocClick(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) void load();
  }

  async function onItemClick(notification: NotificationDTO) {
    try {
      if (!notification.readAt) {
        await apiFetch(`/notifications/${notification.id}/read`, { method: 'PATCH' });
        setUnread((count) => Math.max(0, count - 1));
      }
    } catch {
      // opening still works even if the read-mark fails
    }
    setOpen(false);
    if (notification.link) router.push(notification.link);
  }

  async function markAllRead() {
    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      setUnread(0);
      const now = new Date().toISOString();
      setItems((prev) => prev.map((item) => ({ ...item, readAt: item.readAt ?? now })));
    } catch {
      // best effort — next refresh reconciles
    }
  }

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'}
        aria-expanded={open}
        className="relative rounded-md p-2 text-foreground hover:bg-muted"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-md border border-border bg-popover text-popover-foreground shadow-lg">
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {error && <p className="px-3 py-4 text-sm text-muted-foreground">{error}</p>}
            {!error && items.length === 0 && (
              <p className="px-3 py-4 text-sm text-muted-foreground">No notifications yet.</p>
            )}
            {items.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => void onItemClick(notification)}
                className={`block w-full border-b border-border px-3 py-2.5 text-left last:border-b-0 hover:bg-muted ${
                  notification.readAt ? 'opacity-70' : 'bg-primary/5'
                }`}
              >
                <span className="flex items-start gap-2">
                  {!notification.readAt && (
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{notification.title}</span>
                    {notification.body && (
                      <span className="block truncate text-xs text-muted-foreground">{notification.body}</span>
                    )}
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">
                      {timeAgo(notification.createdAt)}
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
