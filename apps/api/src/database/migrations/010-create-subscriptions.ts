import { DataTypes, type QueryInterface } from 'sequelize';

/**
 * Creates employer subscriptions. Only PAID plans get a row — a company
 * without an active, unexpired row is on the free plan.
 */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('subscriptions', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    company_id: { type: DataTypes.UUID, allowNull: false },
    plan_id: { type: DataTypes.STRING(20), allowNull: false },
    status: { type: DataTypes.STRING(12), allowNull: false, defaultValue: 'active' },
    started_at: { type: DataTypes.DATE, allowNull: false },
    current_period_end: { type: DataTypes.DATE, allowNull: false },
    cancel_at_period_end: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });

  await context.addIndex('subscriptions', ['company_id'], { name: 'subscriptions_company_id_idx' });
  await context.addIndex('subscriptions', ['status', 'current_period_end'], {
    name: 'subscriptions_status_period_idx',
  });

  await context.addConstraint('subscriptions', {
    name: 'subscriptions_company_id_fkey',
    type: 'foreign key',
    fields: ['company_id'],
    references: { table: 'companies', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('subscriptions');
}
