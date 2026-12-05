/**
 * Model registry — import models here so sequelize knows about all of them
 * before migrations/queries run. Add new models to this file as they are
 * created (jobs, applications, companies, ...).
 *
 * Associations are declared next to each model (Phase 4+) and wired in
 * associate() below.
 */

import { Skill } from './skill';
import { User } from './user';

export { Skill, User };

/** Declare cross-model associations here (called by server + tests). */
export function associateModels(): void {
  // Example (Phase 4):
  // User.hasMany(Application, { foreignKey: 'jobseeker_id' });
  // Application.belongsTo(Job, { foreignKey: 'job_id' });
}
