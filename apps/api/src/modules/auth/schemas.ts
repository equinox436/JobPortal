import { z } from 'zod';
import { constants } from '../../config/constants';

/** Registration — admins are provisioned internally, never self-registered. */
export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
  password: z
    .string()
    .min(constants.passwordMinLength, `Password must be at least ${constants.passwordMinLength} characters`)
    .max(128),
  role: z.enum(['jobseeker', 'employer'], {
    errorMap: () => ({ message: 'Role must be jobseeker or employer' }),
  }),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;
