import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { COMPANY_STATUSES, type CompanyStatus } from '@recruit/shared-types';
import { sequelize } from '../connection';

/**
 * Employer organization that owns job listings.
 *
 * Created by an employer, moderated (verified) by an admin: status starts
 * as `pending` and only `active` companies are publicly listed / allowed
 * to publish jobs.
 *
 * FKs (created_by → users) are declared in migrations only — sync()-built
 * test schemas intentionally skip them (see database/README.md).
 *
 * Note: timestamps are declared on the class (typed access) but omitted
 * from InferAttributes — see the note in models/user.ts.
 */
export class Company extends Model<
  InferAttributes<Company, { omit: 'createdAt' | 'updatedAt' | 'deletedAt' }>,
  InferCreationAttributes<Company>
> {
  declare id: CreationOptional<string>;
  declare name: string;
  declare slug: CreationOptional<string>;
  declare description: CreationOptional<string | null>;
  declare website: CreationOptional<string | null>;
  declare logoUrl: CreationOptional<string | null>;
  declare industry: CreationOptional<string | null>;
  declare companySize: CreationOptional<string | null>;
  declare location: CreationOptional<string | null>;
  declare foundedYear: CreationOptional<number | null>;
  declare status: CreationOptional<CompanyStatus>;
  declare createdBy: string;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;
}

Company.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    slug: { type: DataTypes.STRING(140), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    website: { type: DataTypes.STRING(500), allowNull: true },
    logoUrl: { type: DataTypes.STRING(500), allowNull: true, field: 'logo_url' },
    industry: { type: DataTypes.STRING(80), allowNull: true },
    companySize: { type: DataTypes.STRING(30), allowNull: true, field: 'company_size' },
    location: { type: DataTypes.STRING(120), allowNull: true },
    foundedYear: { type: DataTypes.INTEGER, allowNull: true, field: 'founded_year' },
    status: {
      type: DataTypes.STRING(12),
      allowNull: false,
      defaultValue: 'pending',
      validate: { isIn: [[...COMPANY_STATUSES]] },
    },
    createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
  },
  {
    sequelize,
    modelName: 'Company',
    tableName: 'companies',
    paranoid: true,
    indexes: [
      { unique: true, fields: ['slug'], name: 'companies_slug_unique' },
      { fields: ['status'] },
      { fields: ['created_by'] },
    ],
  },
);
