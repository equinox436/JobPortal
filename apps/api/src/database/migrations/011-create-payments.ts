import { DataTypes, type QueryInterface } from 'sequelize';

/**
 * Creates payment records for the mock gateway checkout (eSewa/Khalti
 * stand-in). Amounts are whole NPR. References are unique when present
 * (Postgres allows many NULLs) so retries cannot double-confirm.
 */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('payments', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    company_id: { type: DataTypes.UUID, allowNull: true },
    user_id: { type: DataTypes.UUID, allowNull: false },
    plan_id: { type: DataTypes.STRING(20), allowNull: true },
    amount: { type: DataTypes.INTEGER, allowNull: false },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'NPR' },
    method: { type: DataTypes.STRING(10), allowNull: false },
    status: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'pending' },
    reference: { type: DataTypes.STRING(100), allowNull: true },
    paid_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });

  await context.addIndex('payments', ['company_id', 'created_at'], { name: 'payments_company_created_idx' });
  await context.addIndex('payments', ['user_id'], { name: 'payments_user_id_idx' });
  await context.addIndex('payments', ['reference'], { name: 'payments_reference_key', unique: true });

  await context.addConstraint('payments', {
    name: 'payments_company_id_fkey',
    type: 'foreign key',
    fields: ['company_id'],
    references: { table: 'companies', field: 'id' },
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });
  await context.addConstraint('payments', {
    name: 'payments_user_id_fkey',
    type: 'foreign key',
    fields: ['user_id'],
    references: { table: 'users', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('payments');
}
