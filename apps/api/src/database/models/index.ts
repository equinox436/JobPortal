/**
 * Model registry — import models here so sequelize knows about all of them
 * before migrations/queries run. Add new models to this file as they are
 * created.
 *
 * Associations are declared in associateModels() and run automatically on
 * import, so every consumer (server, tests, seeders) gets them.
 */

import { Company } from './company';
import { Job } from './job';
import { JobSkill } from './job-skill';
import { JobseekerProfile } from './jobseeker-profile';
import { JobseekerProfileSkill } from './jobseeker-profile-skill';
import { Skill } from './skill';
import { User } from './user';

export { Company, Job, JobSkill, JobseekerProfile, JobseekerProfileSkill, Skill, User };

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
}

// Run on import: sequelize needs every association registered before
// sync()/queries touch the junction tables.
associateModels();
