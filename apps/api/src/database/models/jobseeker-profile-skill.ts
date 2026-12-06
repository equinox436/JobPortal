import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../connection';

/**
 * Junction: jobseeker profiles ↔ skills (many-to-many through table).
 * Composite primary key, no timestamps — a pure link table.
 */
export class JobseekerProfileSkill extends Model {
  declare profileId: string;
  declare skillId: string;
}

JobseekerProfileSkill.init(
  {
    profileId: { type: DataTypes.UUID, allowNull: false, primaryKey: true, field: 'profile_id' },
    skillId: { type: DataTypes.UUID, allowNull: false, primaryKey: true, field: 'skill_id' },
  },
  {
    sequelize,
    modelName: 'JobseekerProfileSkill',
    tableName: 'jobseeker_profile_skills',
    timestamps: false,
  },
);
