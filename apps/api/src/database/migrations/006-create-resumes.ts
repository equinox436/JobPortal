import { DataTypes, type QueryInterface } from 'sequelize';

/** Creates resumes (uploaded candidate documents). */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('resumes', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: { type: DataTypes.UUID, allowNull: false },
    original_name: { type: DataTypes.STRING(255), allowNull: false },
    file_name: { type: DataTypes.STRING(255), allowNull: false },
    mime_type: { type: DataTypes.STRING(100), allowNull: false },
    size: { type: DataTypes.INTEGER, allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    deleted_at: { type: DataTypes.DATE, allowNull: true },
  });

  await context.addIndex('resumes', ['user_id'], { name: 'resumes_user_id_idx' });

  await context.addConstraint('resumes', {
    name: 'resumes_user_id_fkey',
    type: 'foreign key',
    fields: ['user_id'],
    references: { table: 'users', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('resumes');
}
