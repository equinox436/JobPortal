import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { EDUCATION_LEVELS, type EducationLevel } from '@recruit/shared-types';
import { sequelize } from '../connection';
import type { Skill } from './skill';
import type { User } from './user';

/**
 * Structured profile of a jobseeker (one row per user). Created lazily on
 * first GET /jobseekers/profile; skills live in jobseeker_profile_skills.
 *
 * Note: timestamps are declared on the class (typed access) but omitted
 * from InferAttributes — see the note in models/user.ts.
 */
export class JobseekerProfile extends Model<
  InferAttributes<JobseekerProfile, { omit: 'createdAt' | 'updatedAt' | 'deletedAt' | 'skills' | 'user' }>,
  InferCreationAttributes<JobseekerProfile, { omit: 'skills' | 'user' }>
> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare headline: CreationOptional<string | null>;
  declare summary: CreationOptional<string | null>;
  declare location: CreationOptional<string | null>;
  declare phone: CreationOptional<string | null>;
  declare experienceYears: CreationOptional<number>;
  declare educationLevel: CreationOptional<EducationLevel | null>;
  declare links: CreationOptional<Record<string, string>>;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;
  /** Association (not an attribute) — populated when included in a query. */
  declare skills?: Skill[];
  declare user?: User;
}

JobseekerProfile.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false, unique: true, field: 'user_id' },
    headline: { type: DataTypes.STRING(160), allowNull: true },
    summary: { type: DataTypes.TEXT, allowNull: true },
    location: { type: DataTypes.STRING(120), allowNull: true },
    phone: { type: DataTypes.STRING(30), allowNull: true },
    experienceYears: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'experience_years' },
    educationLevel: {
      type: DataTypes.STRING(20),
      allowNull: true,
      field: 'education_level',
      validate: { isIn: [[...EDUCATION_LEVELS]] },
    },
    // JSONB-friendly object: { linkedin?, github?, website? }
    links: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  },
  {
    sequelize,
    modelName: 'JobseekerProfile',
    tableName: 'jobseeker_profiles',
    paranoid: true,
  },
);
