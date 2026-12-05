import { DataTypes, type QueryInterface } from 'sequelize';

/** Creates the skills dictionary table used by matching algorithms. */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('skills', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    name: { type: DataTypes.STRING(100), allowNull: false },
    slug: { type: DataTypes.STRING(120), allowNull: false },
    category: { type: DataTypes.STRING(80), allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });

  await context.addIndex('skills', ['slug'], { unique: true, name: 'skills_slug_unique' });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('skills');
}
