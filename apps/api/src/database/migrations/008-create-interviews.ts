import { DataTypes, type QueryInterface } from 'sequelize';

/** Creates interviews (rounds attached to applications). */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('interviews', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    application_id: { type: DataTypes.UUID, allowNull: false },
    type: { type: DataTypes.STRING(10), allowNull: false },
    scheduled_at: { type: DataTypes.DATE, allowNull: false },
    duration_minutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 45 },
    location: { type: DataTypes.STRING(255), allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.STRING(12), allowNull: false, defaultValue: 'scheduled' },
    result: { type: DataTypes.STRING(10), allowNull: true },
    feedback: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    deleted_at: { type: DataTypes.DATE, allowNull: true },
  });

  await context.addIndex('interviews', ['application_id'], { name: 'interviews_application_id_idx' });
  await context.addIndex('interviews', ['scheduled_at'], { name: 'interviews_scheduled_at_idx' });
  await context.addIndex('interviews', ['status', 'scheduled_at'], { name: 'interviews_status_scheduled_at_idx' });

  await context.addConstraint('interviews', {
    name: 'interviews_application_id_fkey',
    type: 'foreign key',
    fields: ['application_id'],
    references: { table: 'applications', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('interviews');
}
