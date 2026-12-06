import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { USER_ROLES, USER_STATUSES, type UserRole, type UserStatus } from '@recruit/shared-types';
import { sequelize } from '../connection';
import type { JobseekerProfile } from './jobseeker-profile';

/**
 * Login/account record for every platform user (jobseeker, employer, admin).
 * Profile details live in jobseeker_profiles / employer records (Phase 3+).
 *
 * Note: timestamps are declared on the class (typed access) but omitted from
 * InferAttributes — Sequelize's Model.init otherwise requires them in the
 * attributes object. This is type-level only; runtime behavior is unchanged.
 */
export class User extends Model<
  InferAttributes<User, { omit: 'createdAt' | 'updatedAt' | 'deletedAt' | 'profile' }>,
  InferCreationAttributes<User, { omit: 'profile' }>
> {
  declare id: CreationOptional<string>;
  declare email: string;
  declare passwordHash: string;
  declare name: string;
  declare role: UserRole;
  declare status: CreationOptional<UserStatus>;
  declare avatarUrl: CreationOptional<string | null>;
  declare emailVerified: CreationOptional<boolean>;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;
  /** Association (not an attribute) — populated when included in a query. */
  declare profile?: JobseekerProfile | null;
}

User.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    email: { type: DataTypes.STRING(255), allowNull: false, unique: true, validate: { isEmail: true } },
    passwordHash: { type: DataTypes.STRING(255), allowNull: false, field: 'password_hash' },
    name: { type: DataTypes.STRING(120), allowNull: false },
    role: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'jobseeker',
      validate: { isIn: [[...USER_ROLES]] },
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'active',
      validate: { isIn: [[...USER_STATUSES]] },
    },
    avatarUrl: { type: DataTypes.STRING(500), allowNull: true, field: 'avatar_url' },
    emailVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'email_verified' },
  },
  {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    // Soft deletion — keeps audit history while hiding the account.
    paranoid: true,
    indexes: [{ unique: true, fields: ['email'] }],
  },
);
