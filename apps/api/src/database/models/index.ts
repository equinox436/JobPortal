/**
 * Model registry — import models here so sequelize knows about all of them
 * before migrations/queries run. Add new models to this file as they are
 * created.
 *
 * Associations are declared in associateModels() and run automatically on
 * import, so every consumer (server, tests, seeders) gets them.
 */

import { Application } from './application';
import { ApplicationStatusHistory } from './application-status-history';
import { Company } from './company';
import { Interview } from './interview';
import { Job } from './job';
import { JobSkill } from './job-skill';
import { JobseekerProfile } from './jobseeker-profile';
import { JobseekerProfileSkill } from './jobseeker-profile-skill';
import { Notification } from './notification';
import { Payment } from './payment';
import { Resume } from './resume';
import { Skill } from './skill';
import { Subscription } from './subscription';
import { User } from './user';

export {
  Application,
  ApplicationStatusHistory,
  Company,
  Interview,
  Job,
  JobSkill,
  JobseekerProfile,
  JobseekerProfileSkill,
  Notification,
  Payment,
  Resume,
  Skill,
  Subscription,
  User,
};

/** Declare cross-model associations here (called by server + tests). */
export function associateModels(): void {
  // Companies ↔ users
  Company.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });
  User.hasMany(Company, { foreignKey: 'createdBy', as: 'companies' });

  // Jobs ↔ companies / users
  Job.belongsTo(Company, { foreignKey: 'companyId', as: 'company' });
  Company.hasMany(Job, { foreignKey: 'companyId', as: 'jobs' });
  Job.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });

  // Jobs ↔ skills (many-to-many)
  Job.belongsToMany(Skill, { through: JobSkill, foreignKey: 'jobId', otherKey: 'skillId', as: 'skills' });
  Skill.belongsToMany(Job, { through: JobSkill, foreignKey: 'skillId', otherKey: 'jobId', as: 'jobs' });

  // Jobseeker profiles ↔ users / skills
  JobseekerProfile.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  User.hasOne(JobseekerProfile, { foreignKey: 'userId', as: 'profile' });
  JobseekerProfile.belongsToMany(Skill, {
    through: JobseekerProfileSkill,
    foreignKey: 'profileId',
    otherKey: 'skillId',
    as: 'skills',
  });
  Skill.belongsToMany(JobseekerProfile, {
    through: JobseekerProfileSkill,
    foreignKey: 'skillId',
    otherKey: 'profileId',
    as: 'profiles',
  });

  // Resumes ↔ users
  Resume.belongsTo(User, { foreignKey: 'userId', as: 'owner' });
  User.hasMany(Resume, { foreignKey: 'userId', as: 'resumes' });

  // Applications ↔ jobs / candidates / resumes
  Application.belongsTo(Job, { foreignKey: 'jobId', as: 'job' });
  Job.hasMany(Application, { foreignKey: 'jobId', as: 'applications' });
  Application.belongsTo(User, { foreignKey: 'candidateId', as: 'candidate' });
  User.hasMany(Application, { foreignKey: 'candidateId', as: 'applications' });
  Application.belongsTo(Resume, { foreignKey: 'resumeId', as: 'resume' });
  Resume.hasMany(Application, { foreignKey: 'resumeId', as: 'applications' });

  // Application status audit trail
  Application.hasMany(ApplicationStatusHistory, { foreignKey: 'applicationId', as: 'statusHistory' });
  ApplicationStatusHistory.belongsTo(Application, { foreignKey: 'applicationId', as: 'application' });
  ApplicationStatusHistory.belongsTo(User, { foreignKey: 'changedBy', as: 'changer' });

  // Interviews ↔ applications (rounds)
  Application.hasMany(Interview, { foreignKey: 'applicationId', as: 'interviews' });
  Interview.belongsTo(Application, { foreignKey: 'applicationId', as: 'application' });

  // Notifications ↔ users
  User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications' });
  Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });

  // Billing ↔ companies / users
  Company.hasMany(Subscription, { foreignKey: 'companyId', as: 'subscriptions' });
  Subscription.belongsTo(Company, { foreignKey: 'companyId', as: 'company' });
  Company.hasMany(Payment, { foreignKey: 'companyId', as: 'payments' });
  Payment.belongsTo(Company, { foreignKey: 'companyId', as: 'company' });
  User.hasMany(Payment, { foreignKey: 'userId', as: 'payments' });
  Payment.belongsTo(User, { foreignKey: 'userId', as: 'payer' });
}

// Run on import: sequelize needs every association registered before
// sync()/queries touch the junction tables.
associateModels();
