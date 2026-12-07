import { z } from 'zod';

/** GET /api/v1/notifications?page=&pageSize=&unread=true */
export const listNotificationsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  /** `true` to show only unread notifications. */
  unread: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});
export type ListNotificationsInput = z.infer<typeof listNotificationsSchema>;
