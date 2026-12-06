import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../connection';

/**
 * A resume document uploaded by a jobseeker (PDF/DOC/DOCX, ≤5 MB).
 * The file lives on local disk in development (`uploads/resumes/`);
 * applications reference it with ON DELETE SET NULL.
 *
 * Note: timestamps are declared on the class (typed access) but omitted
 * from InferAttributes — see the note in models/user.ts.
 */
export class Resume extends Model<
  InferAttributes<Resume, { omit: 'createdAt' | 'updatedAt' | 'deletedAt' }>,
  InferCreationAttributes<Resume>
> {
  declare id: CreationOptional<string>;
  declare userId: string;
  /** Original filename as chosen by the candidate. */
  declare originalName: string;
  /** Stored filename on disk (uuid + extension). */
  declare fileName: string;
  declare mimeType: string;
  /** Size in bytes. */
  declare size: number;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;
}

Resume.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
    originalName: { type: DataTypes.STRING(255), allowNull: false, field: 'original_name' },
    fileName: { type: DataTypes.STRING(255), allowNull: false, field: 'file_name' },
    mimeType: { type: DataTypes.STRING(100), allowNull: false, field: 'mime_type' },
    size: { type: DataTypes.INTEGER, allowNull: false },
  },
  {
    sequelize,
    modelName: 'Resume',
    tableName: 'resumes',
    paranoid: true,
    indexes: [{ fields: ['user_id'] }],
  },
);
