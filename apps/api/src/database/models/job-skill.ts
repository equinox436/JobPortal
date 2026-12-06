import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../connection';

/**
 * Junction: jobs ↔ skills (many-to-many through table).
 * Composite primary key, no timestamps — a pure link table.
 */
export class JobSkill extends Model {
  declare jobId: string;
  declare skillId: string;
}

JobSkill.init(
  {
    jobId: { type: DataTypes.UUID, allowNull: false, primaryKey: true, field: 'job_id' },
    skillId: { type: DataTypes.UUID, allowNull: false, primaryKey: true, field: 'skill_id' },
  },
  {
    sequelize,
    modelName: 'JobSkill',
    tableName: 'job_skills',
    timestamps: false,
  },
);
