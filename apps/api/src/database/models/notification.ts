import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import type { NotificationType } from '@recruit/shared-types';
import { sequelize } from '../connection';

/**
 * In-app notification (Phase 7). Created by services when events happen
 * (pipeline moves, interviews, smart job matches, billing); the bell UI
 * lists them per user and tracks `readAt`.
 *
 * Note: timestamps are declared on the class (typed access) but omitted
 * from InferAttributes — see the note in models/user.ts.
 */
export class Notification extends Model<
  InferAttributes<Notification, { omit: 'createdAt' | 'updatedAt' }>,
  InferCreationAttributes<Notification>
> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare type: NotificationType;
  declare title: string;
  declare body: CreationOptional<string | null>;
  /** In-app route to open when clicked. */
  declare link: CreationOptional<string | null>;
  declare readAt: CreationOptional<Date | null>;
  declare readonly createdAt: CreationOptional<Date>;
  declare readonly updatedAt: CreationOptional<Date>;
}

Notification.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
    type: { type: DataTypes.STRING(30), allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    body: { type: DataTypes.TEXT, allowNull: true },
    link: { type: DataTypes.STRING(500), allowNull: true },
    readAt: { type: DataTypes.DATE, allowNull: true, field: 'read_at' },
  },
  {
    sequelize,
    modelName: 'Notification',
    tableName: 'notifications',
    indexes: [
      { fields: ['user_id', 'created_at'] },
      { fields: ['user_id', 'read_at'] },
    ],
  },
);
