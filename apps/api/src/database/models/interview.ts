import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import {
  INTERVIEW_RESULTS,
  INTERVIEW_STATUSES,
  INTERVIEW_TYPES,
  type InterviewResult,
  type InterviewStatus,
  type InterviewType,
} from '@recruit/shared-types';
import { sequelize } from '../connection';
import type { Application } from './application';

/**
 * An interview round attached to an application. Scheduling one moves the
 * application to `interview_scheduled`; submitting feedback moves it to
 * `interview_completed` (see the interviews module service).
 *
 * Note: timestamps are declared on the class (typed access) but omitted
 * from InferAttributes — see the note in models/user.ts.
 */
export class Interview extends Model<
  InferAttributes<Interview, { omit: 'createdAt' | 'updatedAt' | 'deletedAt' | 'application' }>,
  InferCreationAttributes<Interview, { omit: 'application' }>
> {
  declare id: CreationOptional<string>;
  declare applicationId: string;
  declare type: InterviewType;
  declare scheduledAt: Date;
  declare durationMinutes: CreationOptional<number>;
  declare location: CreationOptional<string | null>;
  declare notes: CreationOptional<string | null>;
  declare status: CreationOptional<InterviewStatus>;
  declare result: CreationOptional<InterviewResult | null>;
  declare feedback: CreationOptional<string | null>;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;
  /** Association (not an attribute). */
  declare application?: Application | null;
}

Interview.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    applicationId: { type: DataTypes.UUID, allowNull: false, field: 'application_id' },
    type: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: { isIn: [[...INTERVIEW_TYPES]] },
    },
    scheduledAt: { type: DataTypes.DATE, allowNull: false, field: 'scheduled_at' },
    durationMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 45, field: 'duration_minutes' },
    location: { type: DataTypes.STRING(255), allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.STRING(12),
      allowNull: false,
      defaultValue: 'scheduled',
      validate: { isIn: [[...INTERVIEW_STATUSES]] },
    },
    result: {
      type: DataTypes.STRING(10),
      allowNull: true,
      validate: { isIn: [[...INTERVIEW_RESULTS, null]] },
    },
    feedback: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Interview',
    tableName: 'interviews',
    paranoid: true,
    indexes: [
      { fields: ['application_id'] },
      { fields: ['scheduled_at'] },
      { fields: ['status', 'scheduled_at'] },
    ],
  },
);
