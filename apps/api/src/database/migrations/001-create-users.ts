import { DataTypes, type QueryInterface } from 'sequelize';

/** Creates the users table (login/account records for all roles). */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('users', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    role: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'jobseeker' },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active' },
    avatar_url: { type: DataTypes.STRING(500), allowNull: true },
    email_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    deleted_at: { type: DataTypes.DATE, allowNull: true },
  });

  await context.addIndex('users', ['role']);
  await context.addIndex('users', ['status']);
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('users');
}
