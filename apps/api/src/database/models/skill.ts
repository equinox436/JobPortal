import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from 'sequelize';
import { sequelize } from '../connection';

/**
 * Platform-wide skill dictionary. Both jobseeker skills (user_skills) and
 * job requirements (job_skills) reference this table — one canonical,
 * normalized name per skill keeps matching algorithms reliable.
 */
export class Skill extends Model<
  InferAttributes<Skill, { omit: 'createdAt' | 'updatedAt' }>,
  InferCreationAttributes<Skill>
> {
  declare id: CreationOptional<string>;
  declare name: string;
  /** Normalized slug, e.g. "rest-api" — used for exact matching. */
  declare slug: string;
  declare category: CreationOptional<string | null>;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
}

Skill.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING(100), allowNull: false },
    slug: { type: DataTypes.STRING(120), allowNull: false, unique: true },
    category: { type: DataTypes.STRING(80), allowNull: true },
  },
  {
    sequelize,
    modelName: 'Skill',
    tableName: 'skills',
    indexes: [{ unique: true, fields: ['slug'] }],
  },
);
