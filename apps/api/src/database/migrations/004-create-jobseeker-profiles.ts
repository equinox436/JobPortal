import { DataTypes, type QueryInterface } from 'sequelize';

/** Creates jobseeker_profiles + its skills junction table. */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('jobseeker_profiles', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: { type: DataTypes.UUID, allowNull: false },
    headline: { type: DataTypes.STRING(160), allowNull: true },
    summary: { type: DataTypes.TEXT, allowNull: true },
    location: { type: DataTypes.STRING(120), allowNull: true },
    phone: { type: DataTypes.STRING(30), allowNull: true },
    experience_years: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    education_level: { type: DataTypes.STRING(20), allowNull: true },
    links: { type: DataTypes.JSONB, allowNull: false, defaultValue: '{}' },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    deleted_at: { type: DataTypes.DATE, allowNull: true },
  });

  await context.addIndex('jobseeker_profiles', ['user_id'], {
    unique: true,
    name: 'jobseeker_profiles_user_id_unique',
  });

  await context.addConstraint('jobseeker_profiles', {
    name: 'jobseeker_profiles_user_id_fkey',
    type: 'foreign key',
    fields: ['user_id'],
    references: { table: 'users', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  // Pure link table: composite PK, no timestamps (matches model).
  await context.createTable('jobseeker_profile_skills', {
    profile_id: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
    skill_id: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
  });

  await context.addConstraint('jobseeker_profile_skills', {
    name: 'profile_skills_profile_id_fkey',
    type: 'foreign key',
    fields: ['profile_id'],
    references: { table: 'jobseeker_profiles', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  await context.addConstraint('jobseeker_profile_skills', {
    name: 'profile_skills_skill_id_fkey',
    type: 'foreign key',
    fields: ['skill_id'],
    references: { table: 'skills', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('jobseeker_profile_skills');
  await context.dropTable('jobseeker_profiles');
}
