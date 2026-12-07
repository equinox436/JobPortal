import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import type { PaymentMethod, PaymentStatus, SubscriptionPlanId } from '@recruit/shared-types';
import { sequelize } from '../connection';
import type { Company } from './company';

/**
 * Payment record for the mock gateway checkout (Phase 7). Amounts are
 * whole NPR. Status machine: pending → paid | failed; paid → refunded.
 * Confirmation (webhook or demo confirm) is idempotent: only a `pending`
 * row can transition, and `reference` is unique.
 *
 * Note: timestamps are declared on the class (typed access) but omitted
 * from InferAttributes — see the note in models/user.ts.
 */
export class Payment extends Model<
  InferAttributes<Payment, { omit: 'createdAt' | 'updatedAt' | 'company' }>,
  InferCreationAttributes<Payment, { omit: 'company' }>
> {
  declare id: CreationOptional<string>;
  /** SET NULL: payments outlive company deletion for accounting. */
  declare companyId: CreationOptional<string | null>;
  declare userId: string;
  declare planId: CreationOptional<SubscriptionPlanId | null>;
  declare amount: number;
  declare currency: CreationOptional<string>;
  declare method: PaymentMethod;
  declare status: CreationOptional<PaymentStatus>;
  declare reference: CreationOptional<string | null>;
  declare paidAt: CreationOptional<Date | null>;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
  /** Association (not an attribute) — populated when included in a query. */
  declare company?: Company | null;
}

Payment.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    companyId: { type: DataTypes.UUID, allowNull: true, field: 'company_id' },
    userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
    planId: { type: DataTypes.STRING(20), allowNull: true, field: 'plan_id' },
    amount: { type: DataTypes.INTEGER, allowNull: false },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'NPR' },
    method: { type: DataTypes.STRING(10), allowNull: false },
    status: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'pending' },
    reference: { type: DataTypes.STRING(100), allowNull: true },
    paidAt: { type: DataTypes.DATE, allowNull: true, field: 'paid_at' },
  },
  {
    sequelize,
    modelName: 'Payment',
    tableName: 'payments',
    indexes: [
      { fields: ['company_id', 'created_at'] },
      { fields: ['user_id'] },
      { fields: ['reference'], unique: true },
    ],
  },
);
