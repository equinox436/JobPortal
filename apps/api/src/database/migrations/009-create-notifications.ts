import { DataTypes, type QueryInterface } from 'sequelize';

/** Creates in-app notifications (one row per user per event). */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('notifications', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: { type: DataTypes.UUID, allowNull: false },
    type: { type: DataTypes.STRING(30), allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    body: { type: DataTypes.TEXT, allowNull: true },
    link: { type: DataTypes.STRING(500), allowNull: true },
    read_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });

  await context.addIndex('notifications', ['user_id', 'created_at'], { name: 'notifications_user_created_idx' });
  await context.addIndex('notifications', ['user_id', 'read_at'], { name: 'notifications_user_read_idx' });

  await context.addConstraint('notifications', {
    name: 'notifications_user_id_fkey',
    type: 'foreign key',
    fields: ['user_id'],
    references: { table: 'users', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('notifications');
}
