import { DataTypes, type QueryInterface } from 'sequelize';

/** Creates applications + their append-only status audit trail. */
export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.createTable('applications', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    job_id: { type: DataTypes.UUID, allowNull: false },
    candidate_id: { type: DataTypes.UUID, allowNull: false },
    resume_id: { type: DataTypes.UUID, allowNull: true },
    cover_letter: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'applied' },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    deleted_at: { type: DataTypes.DATE, allowNull: true },
  });

  // One application per (job, candidate).
  await context.addIndex('applications', ['job_id', 'candidate_id'], {
    name: 'applications_job_candidate_unique',
    unique: true,
  });
  await context.addIndex('applications', ['candidate_id'], { name: 'applications_candidate_id_idx' });
  await context.addIndex('applications', ['job_id', 'status'], { name: 'applications_job_id_status_idx' });

  await context.addConstraint('applications', {
    name: 'applications_job_id_fkey',
    type: 'foreign key',
    fields: ['job_id'],
    references: { table: 'jobs', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  await context.addConstraint('applications', {
    name: 'applications_candidate_id_fkey',
    type: 'foreign key',
    fields: ['candidate_id'],
    references: { table: 'users', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  // Resume deleted → application keeps its history with a null reference.
  await context.addConstraint('applications', {
    name: 'applications_resume_id_fkey',
    type: 'foreign key',
    fields: ['resume_id'],
    references: { table: 'resumes', field: 'id' },
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });

  // Append-only status log (no updated_at, no soft delete — see the model).
  await context.createTable('application_status_histories', {
    id: { type: DataTypes.UUID, allowNull: false, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    application_id: { type: DataTypes.UUID, allowNull: false },
    from_status: { type: DataTypes.STRING(20), allowNull: true },
    to_status: { type: DataTypes.STRING(20), allowNull: false },
    changed_by: { type: DataTypes.UUID, allowNull: false },
    changed_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });

  await context.addIndex('application_status_histories', ['application_id'], {
    name: 'application_status_histories_application_id_idx',
  });

  await context.addConstraint('application_status_histories', {
    name: 'application_status_histories_application_id_fkey',
    type: 'foreign key',
    fields: ['application_id'],
    references: { table: 'applications', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  await context.addConstraint('application_status_histories', {
    name: 'application_status_histories_changed_by_fkey',
    type: 'foreign key',
    fields: ['changed_by'],
    references: { table: 'users', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.dropTable('application_status_histories');
  await context.dropTable('applications');
}
