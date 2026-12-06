import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@recruit/shared-types';
import { sequelize } from '../connection';
import type { Job } from './job';
import type { Resume } from './resume';
import type { User } from './user';
import type { ApplicationStatusHistory } from './application-status-history';
import type { Interview } from './interview';

/**
 * A candidate's application to a job — the core ATS entity.
 *
 * Lifecycle follows APPLICATION_STATUS_TRANSITIONS (shared-types):
 *   applied → under_review → shortlisted → interview_scheduled
 *           → interview_completed → hired | rejected
 * Every change is appended to application_status_histories.
 *
 * One row per (job, candidate) — re-applying is not allowed while an
 * application exists (enforced in the service, backed by a unique index).
 *
 * Note: timestamps are declared on the class (typed access) but omitted
 * from InferAttributes — see the note in models/user.ts.
 */
export class Application extends Model<
  InferAttributes<
    Application,
    { omit: 'createdAt' | 'updatedAt' | 'deletedAt' | 'job' | 'candidate' | 'resume' | 'statusHistory' | 'interviews' }
  >,
  InferCreationAttributes<Application, { omit: 'job' | 'candidate' | 'resume' | 'statusHistory' | 'interviews' }>
> {
  declare id: CreationOptional<string>;
  declare jobId: string;
  declare candidateId: string;
  /** Resume attached at apply time (nullable — set to NULL if deleted). */
  declare resumeId: CreationOptional<string | null>;
  declare coverLetter: CreationOptional<string | null>;
  declare status: CreationOptional<ApplicationStatus>;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;
  /** Associations (not attributes) — populated when included in a query. */
  declare job?: Job | null;
  declare candidate?: User | null;
  declare resume?: Resume | null;
  declare statusHistory?: ApplicationStatusHistory[];
  declare interviews?: Interview[];
}

Application.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    jobId: { type: DataTypes.UUID, allowNull: false, field: 'job_id' },
    candidateId: { type: DataTypes.UUID, allowNull: false, field: 'candidate_id' },
    resumeId: { type: DataTypes.UUID, allowNull: true, field: 'resume_id' },
    coverLetter: { type: DataTypes.TEXT, allowNull: true, field: 'cover_letter' },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'applied',
      validate: { isIn: [[...APPLICATION_STATUSES]] },
    },
  },
  {
    sequelize,
    modelName: 'Application',
    tableName: 'applications',
    paranoid: true,
    indexes: [
      { fields: ['job_id', 'candidate_id'], unique: true, name: 'applications_job_candidate_unique' },
      { fields: ['candidate_id'] },
      { fields: ['job_id', 'status'] },
    ],
  },
);
