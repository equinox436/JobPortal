import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import {
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  JOB_STATUSES,
  WORKPLACE_TYPES,
  type EmploymentType,
  type ExperienceLevel,
  type JobStatus,
  type WorkplaceType,
} from '@recruit/shared-types';
import { sequelize } from '../connection';
import type { Company } from './company';

/**
 * A job listing owned by a company. Skills live in job_skills (many-to-many
 * with the shared skills dictionary).
 *
 * Lifecycle: draft → published → closed (see JOB_STATUS_TRANSITIONS in
 * shared-types). Public search only returns `published` jobs whose company
 * is `active`.
 *
 * Note: timestamps are declared on the class (typed access) but omitted
 * from InferAttributes — see the note in models/user.ts.
 */
export class Job extends Model<
  InferAttributes<Job, { omit: 'createdAt' | 'updatedAt' | 'deletedAt' | 'company' }>,
  InferCreationAttributes<Job, { omit: 'company' }>
> {
  declare id: CreationOptional<string>;
  declare title: string;
  declare description: string;
  declare location: string;
  declare workplace: WorkplaceType;
  declare employmentType: EmploymentType;
  declare experienceLevel: ExperienceLevel;
  declare salaryMin: CreationOptional<number | null>;
  declare salaryMax: CreationOptional<number | null>;
  declare currency: CreationOptional<string>;
  declare salaryPeriod: CreationOptional<'hour' | 'month' | 'year'>;
  declare status: CreationOptional<JobStatus>;
  declare viewCount: CreationOptional<number>;
  declare companyId: string;
  declare createdBy: string;
  declare publishedAt: CreationOptional<Date | null>;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;
  /** Association (not an attribute) — populated when included in a query. */
  declare company?: Company | null;
}

Job.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    title: { type: DataTypes.STRING(160), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    location: { type: DataTypes.STRING(120), allowNull: false },
    workplace: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'onsite',
      validate: { isIn: [[...WORKPLACE_TYPES]] },
    },
    employmentType: {
      type: DataTypes.STRING(15),
      allowNull: false,
      defaultValue: 'full_time',
      field: 'employment_type',
      validate: { isIn: [[...EMPLOYMENT_TYPES]] },
    },
    experienceLevel: {
      type: DataTypes.STRING(15),
      allowNull: false,
      defaultValue: 'mid',
      field: 'experience_level',
      validate: { isIn: [[...EXPERIENCE_LEVELS]] },
    },
    salaryMin: { type: DataTypes.INTEGER, allowNull: true, field: 'salary_min' },
    salaryMax: { type: DataTypes.INTEGER, allowNull: true, field: 'salary_max' },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'NPR' },
    salaryPeriod: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'year',
      field: 'salary_period',
      validate: { isIn: [['hour', 'month', 'year']] },
    },
    status: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'draft',
      validate: { isIn: [[...JOB_STATUSES]] },
    },
    viewCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'view_count' },
    companyId: { type: DataTypes.UUID, allowNull: false, field: 'company_id' },
    createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
    publishedAt: { type: DataTypes.DATE, allowNull: true, field: 'published_at' },
  },
  {
    sequelize,
    modelName: 'Job',
    tableName: 'jobs',
    paranoid: true,
    indexes: [
      { fields: ['status', 'published_at'] },
      { fields: ['company_id'] },
      { fields: ['location'] },
    ],
  },
);
