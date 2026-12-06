import { hashPassword } from '../../utils/password';
import { User } from '../models';

/**
 * Demo admin account so company verification (and later admin tooling) is
 * testable without direct database access.
 *
 *   email:    admin@recruit.local
 *   password: Admin123!   (change it if you expose this beyond localhost)
 */
export async function seedAdminUser(): Promise<void> {
  const email = 'admin@recruit.local';
  const existing = await User.findOne({ where: { email } });
  if (existing) return;

  await User.create({
    name: 'Platform Admin',
    email,
    passwordHash: await hashPassword('Admin123!'),
    role: 'admin',
    emailVerified: true,
  });

  console.log(`Seeded admin user: ${email} / Admin123!`);
}
