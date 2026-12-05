import { z } from 'zod';

/** PATCH /api/v1/users/me — partial update of the caller's own profile basics. */
export const updateMeSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120).optional(),
    avatarUrl: z
      .string()
      .trim()
      .url('Avatar must be a valid URL')
      .max(500)
      .nullable()
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.avatarUrl !== undefined, {
    message: 'Provide at least one field to update',
  });

export type UpdateMeInput = z.infer<typeof updateMeSchema>;
