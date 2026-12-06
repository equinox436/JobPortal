import { DataTypes, type QueryInterface } from 'sequelize';

/** Creates jobs + its skills junction table. */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('jobs', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    title: { type: DataTypes.STRING(160), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    location: { type: DataTypes.STRING(120), allowNull: false },
    workplace: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'onsite' },
    employment_type: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'full_time' },
    experience_level: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'mid' },
    salary_min: { type: DataTypes.INTEGER, allowNull: true },
    salary_max: { type: DataTypes.INTEGER, allowNull: true },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'NPR' },
    salary_period: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'year' },
    status: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'draft' },
    view_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    company_id: { type: DataTypes.UUID, allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: false },
    published_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    deleted_at: { type: DataTypes.DATE, allowNull: true },
  });

  await context.addIndex('jobs', ['status', 'published_at'], { name: 'jobs_status_published_at_idx' });
  await context.addIndex('jobs', ['company_id'], { name: 'jobs_company_id_idx' });
  await context.addIndex('jobs', ['location'], { name: 'jobs_location_idx' });

  await context.addConstraint('jobs', {
    name: 'jobs_company_id_fkey',
    type: 'foreign key',
    fields: ['company_id'],
    references: { table: 'companies', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  await context.addConstraint('jobs', {
    name: 'jobs_created_by_fkey',
    type: 'foreign key',
    fields: ['created_by'],
    references: { table: 'users', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  // Pure link table: composite PK, no timestamps (matches model).
  await context.createTable('job_skills', {
    job_id: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
    skill_id: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
  });

  await context.addConstraint('job_skills', {
    name: 'job_skills_job_id_fkey',
    type: 'foreign key',
    fields: ['job_id'],
    references: { table: 'jobs', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  await context.addConstraint('job_skills', {
    name: 'job_skills_skill_id_fkey',
    type: 'foreign key',
    fields: ['skill_id'],
    references: { table: 'skills', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('job_skills');
  await context.dropTable('jobs');
}
