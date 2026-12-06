import { DataTypes, type QueryInterface } from 'sequelize';

/** Creates the companies table (employer organizations). */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('companies', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    name: { type: DataTypes.STRING(120), allowNull: false },
    slug: { type: DataTypes.STRING(140), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    website: { type: DataTypes.STRING(500), allowNull: true },
    logo_url: { type: DataTypes.STRING(500), allowNull: true },
    industry: { type: DataTypes.STRING(80), allowNull: true },
    company_size: { type: DataTypes.STRING(30), allowNull: true },
    location: { type: DataTypes.STRING(120), allowNull: true },
    founded_year: { type: DataTypes.INTEGER, allowNull: true },
    status: { type: DataTypes.STRING(12), allowNull: false, defaultValue: 'pending' },
    created_by: { type: DataTypes.UUID, allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    deleted_at: { type: DataTypes.DATE, allowNull: true },
  });

  await context.addIndex('companies', ['slug'], { unique: true, name: 'companies_slug_unique' });
  await context.addIndex('companies', ['status'], { name: 'companies_status_idx' });
  await context.addIndex('companies', ['created_by'], { name: 'companies_created_by_idx' });

  await context.addConstraint('companies', {
    name: 'companies_created_by_fkey',
    type: 'foreign key',
    fields: ['created_by'],
    references: { table: 'users', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.removeConstraint('companies', 'companies_created_by_fkey');
  await context.dropTable('companies');
}
