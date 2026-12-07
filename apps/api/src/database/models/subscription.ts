import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import type { SubscriptionPlanId } from '@recruit/shared-types';
import { sequelize } from '../connection';

/**
 * Employer subscription row (Phase 7). Only PAID plans are stored — a
 * company without an active, unexpired row is implicitly on the free
 * plan, which gates how many jobs it may publish concurrently.
 *
 * Note: timestamps are declared on the class (typed access) but omitted
 * from InferAttributes — see the note in models/user.ts.
 */
export class Subscription extends Model<
  InferAttributes<Subscription, { omit: 'createdAt' | 'updatedAt' }>,
  InferCreationAttributes<Subscription>
> {
  declare id: CreationOptional<string>;
  declare companyId: string;
  declare planId: SubscriptionPlanId;
  declare status: CreationOptional<'active' | 'canceled' | 'expired'>;
  declare startedAt: CreationOptional<Date>;
  declare currentPeriodEnd: Date;
  declare cancelAtPeriodEnd: CreationOptional<boolean>;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
}

Subscription.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    companyId: { type: DataTypes.UUID, allowNull: false, field: 'company_id' },
    planId: { type: DataTypes.STRING(20), allowNull: false, field: 'plan_id' },
    status: { type: DataTypes.STRING(12), allowNull: false, defaultValue: 'active' },
    startedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: 'started_at' },
    currentPeriodEnd: { type: DataTypes.DATE, allowNull: false, field: 'current_period_end' },
    cancelAtPeriodEnd: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'cancel_at_period_end' },
  },
  {
    sequelize,
    modelName: 'Subscription',
    tableName: 'subscriptions',
    indexes: [
      { fields: ['company_id'] },
      { fields: ['status', 'current_period_end'] },
    ],
  },
);
