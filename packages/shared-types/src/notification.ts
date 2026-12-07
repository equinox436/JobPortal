/**
 * In-app notifications (Phase 7) — created by the API when something the
 * user should know about happens (pipeline moves, interviews, matches,
 * billing). Delivery is in-app first; email can be layered on later.
 */

/** Events that generate a notification row. */
export const NOTIFICATION_TYPES = [
  'application_submitted', // employer: a candidate applied
  'application_status', // candidate: their application moved stage
  'interview_scheduled', // candidate: an interview was booked
  'interview_feedback', // candidate: interview result recorded
  'company_verified', // employer: admin approved the company
  'job_match', // candidate: smart alert — a new job fits their profile
  'payment_confirmed', // employer: gateway confirmed a payment
  'subscription_changed', // employer: plan activated/canceled
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationDTO {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  /** In-app route to open when the notification is clicked. */
  link: string | null;
  /** ISO timestamp when the user read it, or null when unread. */
  readAt: string | null;
  createdAt: string;
}
