/**
 * Notifications module (Phase 7) — persistence + read state, and the
 * notify helpers other services call when something happens.
 *
 * `notifyLater` is the hook used by event producers: it is fire-and-
 * forget so a failed notification can never break the business action
 * that triggered it (apply, status move, interview, billing…).
 */

import type { NotificationDTO, NotificationType, Paginated } from '@recruit/shared-types';
import { Op, type WhereOptions } from 'sequelize';
import { Notification } from '../../database/models';
import { AppError } from '../../utils/AppError';
import { isUuid } from '../../utils/is-uuid';

export function toNotificationDTO(row: Notification): NotificationDTO {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    link: row.link,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  link?: string | null;
}

/** Persist one notification and return its DTO. */
export async function notifyUser(input: NotifyInput): Promise<NotificationDTO> {
  const row = await Notification.create({
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body ?? null,
    link: input.link ?? null,
  });
  return toNotificationDTO(row);
}

/** Fire-and-forget variant for background hooks (errors are swallowed). */
export function notifyLater(input: NotifyInput): void {
  void notifyUser(input).catch(() => undefined);
}

/**
 * Awaited variant for in-request hooks: guarantees the notification
 * exists when the response is sent, but still never throws — a failed
 * notification must not break the business action that triggered it.
 */
export async function notifySafe(input: NotifyInput): Promise<void> {
  try {
    await notifyUser(input);
  } catch {
    // deliberately swallowed (see doc comment)
  }
}

export interface ListNotificationsInput {
  page?: number;
  pageSize?: number;
  /** Only unread rows when true. */
  unread?: boolean;
}

/** The caller's notifications, newest first. */
export async function listFor(
  userId: string,
  query: ListNotificationsInput,
): Promise<Paginated<NotificationDTO>> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;

  const where: WhereOptions = { userId };
  if (query.unread) where.readAt = { [Op.is]: null };

  const { rows, count } = await Notification.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });

  return {
    items: rows.map(toNotificationDTO),
    meta: {
      total: count,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(count / pageSize)),
    },
  };
}

/** Unread badge count for the bell. */
export async function unreadCount(userId: string): Promise<number> {
  return Notification.count({ where: { userId, readAt: { [Op.is]: null } } });
}

/** Marks one of the caller's notifications read (others → 404). */
export async function markRead(userId: string, id: string): Promise<NotificationDTO> {
  if (!isUuid(id)) throw new AppError('Notification not found', 404);
  const row = await Notification.findOne({ where: { id, userId } });
  if (!row) throw new AppError('Notification not found', 404);

  if (!row.readAt) {
    row.readAt = new Date();
    await row.save();
  }
  return toNotificationDTO(row);
}

/** Marks every unread notification of the caller; returns how many. */
export async function markAllRead(userId: string): Promise<number> {
  const [count] = await Notification.update(
    { readAt: new Date() },
    { where: { userId, readAt: { [Op.is]: null } } },
  );
  return count;
}
