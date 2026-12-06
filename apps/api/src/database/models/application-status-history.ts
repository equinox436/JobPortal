import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@recruit/shared-types';
import { sequelize } from '../connection';
import type { Application } from './application';
import type { User } from './user';

/**
 * Append-only audit trail of application status changes: who moved which
 * application from which stage to which stage, and when.
 *
 * Event record — no updated_at, no soft delete (never mutated).
 */
export class ApplicationStatusHistory extends Model<
  InferAttributes<ApplicationStatusHistory, { omit: 'application' | 'changer' }>,
  InferCreationAttributes<ApplicationStatusHistory, { omit: 'application' | 'changer' }>
> {
  declare id: CreationOptional<string>;
  declare applicationId: string;
  /** null on the initial "applied" entry. */
  declare fromStatus: CreationOptional<ApplicationStatus | null>;
  declare toStatus: ApplicationStatus;
  /** User who performed the change (candidate on apply, employer/admin later). */
  declare changedBy: string;
  declare changedAt: CreationOptional<Date>;
  /** Associations (not attributes). */
  declare application?: Application | null;
  declare changer?: User | null;
}

ApplicationStatusHistory.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    applicationId: { type: DataTypes.UUID, allowNull: false, field: 'application_id' },
    fromStatus: {
      type: DataTypes.STRING(20),
      allowNull: true,
      field: 'from_status',
      validate: { isIn: [[...APPLICATION_STATUSES, null]] },
    },
    toStatus: {
      type: DataTypes.STRING(20),
      allowNull: false,
      field: 'to_status',
      validate: { isIn: [[...APPLICATION_STATUSES]] },
    },
    changedBy: { type: DataTypes.UUID, allowNull: false, field: 'changed_by' },
    changedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: 'changed_at' },
  },
  {
    sequelize,
    modelName: 'ApplicationStatusHistory',
    tableName: 'application_status_histories',
    timestamps: false,
    indexes: [{ fields: ['application_id'] }],
  },
);
