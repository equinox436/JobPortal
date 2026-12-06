import { Router } from 'express';
import adminRoutes from '../modules/admin/routes';
import applicationRoutes from '../modules/applications/routes';
import authRoutes from '../modules/auth/routes';
import companyRoutes from '../modules/companies/routes';
import employerRoutes from '../modules/employers/routes';
import interviewRoutes from '../modules/interviews/routes';
import jobseekerRoutes from '../modules/jobseekers/routes';
import jobRoutes from '../modules/jobs/routes';
import notificationRoutes from '../modules/notifications/routes';
import paymentRoutes from '../modules/payments/routes';
import recommendationRoutes from '../modules/recommendations/routes';
import resumeRoutes from '../modules/resumes/routes';
import skillRoutes from '../modules/skills/routes';
import subscriptionRoutes from '../modules/subscriptions/routes';
import userRoutes from '../modules/users/routes';

/**
 * All versioned REST endpoints live under /api/v1 (see docker-compose / README).
 */
const routes = Router();

routes.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      service: 'recruit-api',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

routes.use('/auth', authRoutes);
routes.use('/users', userRoutes);
routes.use('/skills', skillRoutes);
routes.use('/jobseekers', jobseekerRoutes);
routes.use('/employers', employerRoutes);
routes.use('/companies', companyRoutes);
routes.use('/jobs', jobRoutes);
routes.use('/applications', applicationRoutes);
routes.use('/resumes', resumeRoutes);
routes.use('/interviews', interviewRoutes);
routes.use('/subscriptions', subscriptionRoutes);
routes.use('/payments', paymentRoutes);
routes.use('/notifications', notificationRoutes);
routes.use('/recommendations', recommendationRoutes);
routes.use('/admin', adminRoutes);

export default routes;
