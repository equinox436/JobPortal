import type { InterviewDTO, Paginated, UserRole } from '@recruit/shared-types';
import { Op } from 'sequelize';
import {
  Application,
  Company,
  Interview,
  Job,
  JobseekerProfile,
  User,
} from '../../database/models';
import { AppError } from '../../utils/AppError';
import * as applicationService from '../applications/service';
import { notifySafe } from '../notifications/service';
import type { ListInterviewsInput, ScheduleInterviewInput, UpdateInterviewInput, InterviewFeedbackInput } from './schemas';

/** Viewer identity used for scoping decisions. */
interface Viewer {
  id: string;
  role: UserRole;
}

function applicationInclude() {
  return [
    {
      model: Application,
      as: 'application',
      include: [
        {
          model: Job,
          as: 'job',
          attributes: ['id', 'title', 'companyId'],
          include: [{ model: Company, as: 'company', attributes: ['id', 'name', 'slug', 'createdBy'] }],
        },
        {
          model: User,
          as: 'candidate',
          attributes: ['id', 'name'],
          include: [{ model: JobseekerProfile, as: 'profile', attributes: ['headline'] }],
        },
      ],
    },
  ];
}

export function toInterviewDTO(interview: Interview): InterviewDTO {
  const application = interview.application ?? null;
  return {
    id: interview.id,
    applicationId: interview.applicationId,
    type: interview.type,
    scheduledAt: interview.scheduledAt.toISOString(),
    durationMinutes: interview.durationMinutes,
    location: interview.location,
    notes: interview.notes,
    status: interview.status,
    result: interview.result,
    feedback: interview.feedback,
    createdAt: interview.createdAt.toISOString(),
    updatedAt: interview.updatedAt.toISOString(),
    job: application?.job
      ? { id: application.job.id, title: application.job.title }
      : undefined,
    candidate: application?.candidate
      ? {
          id: application.candidate.id,
          name: application.candidate.name,
          headline: application.candidate.profile?.headline ?? null,
        }
      : undefined,
  };
}

/**
 * Loads an interview visible to the viewer: the candidate on its
 * application, employers who own the job's company, or admins.
 * Everyone else gets 404 (existence is secret).
 */
async function loadForViewer(id: string, viewer: Viewer): Promise<Interview> {
  const interview = await Interview.findByPk(id, { include: applicationInclude() });
  if (!interview) throw new AppError('Interview not found', 404);

  const application = interview.application;
  const isCandidate = application?.candidateId === viewer.id;
  const isEmployer =
    viewer.role === 'employer' && !!application?.job?.company && application.job.company.createdBy === viewer.id;
  const isAdmin = viewer.role === 'admin';

  if (!application || (!isCandidate && !isEmployer && !isAdmin)) {
    throw new AppError('Interview not found', 404);
  }
  return interview;
}

/**
 * Schedules an interview round. The application must be `shortlisted`
 * (first round) or already `interview_scheduled` (follow-up rounds);
 * scheduling the first round advances the pipeline with an audit entry.
 */
export async function schedule(viewer: Viewer, input: ScheduleInterviewInput): Promise<InterviewDTO> {
  const app = await Application.findByPk(input.applicationId, {
    include: [
      {
        model: Job,
        as: 'job',
        attributes: ['id', 'title', 'companyId'],
        include: [{ model: Company, as: 'company', attributes: ['id', 'name', 'createdBy'] }],
      },
    ],
  });

  if (!app) throw new AppError('Application not found', 404);

  const isEmployer = viewer.role === 'employer' && !!app.job?.company && app.job.company.createdBy === viewer.id;
  const isAdmin = viewer.role === 'admin';
  if (!isEmployer && !isAdmin) throw new AppError('Application not found', 404);

  if (app.status !== 'shortlisted' && app.status !== 'interview_scheduled') {
    throw new AppError(
      `Only shortlisted candidates can be interviewed (current status: "${app.status}")`,
      400,
    );
  }

  const interview = await Interview.create({
    applicationId: app.id,
    type: input.type,
    scheduledAt: input.scheduledAt,
    durationMinutes: input.durationMinutes,
    location: input.location ?? null,
    notes: input.notes ?? null,
  });

  if (app.status === 'shortlisted') {
    app.status = 'interview_scheduled';
    await app.save();
    await applicationService.recordTransition(app.id, 'shortlisted', 'interview_scheduled', viewer.id);
  }

  // Tell the candidate an interview was booked (awaited, never throws).
  await notifySafe({
    userId: app.candidateId,
    type: 'interview_scheduled',
    title: `Interview scheduled: ${app.job?.title ?? 'your application'}`,
    body: `${input.type} interview on ${input.scheduledAt.toISOString()}${input.location ? ` — ${input.location}` : ''}`,
    link: '/jobseeker/applications',
  });

  const fresh = await Interview.findByPk(interview.id, { include: applicationInclude() });
  return toInterviewDTO(fresh!);
}

/** Role-scoped list: jobseekers see their own, employers their company's. */
export async function list(viewer: Viewer, query: ListInterviewsInput): Promise<Paginated<InterviewDTO>> {
  const conditions: Array<Record<string, unknown>> = [];

  if (viewer.role === 'jobseeker') {
    conditions.push({ '$application.candidate_id$': viewer.id });
  } else if (viewer.role === 'employer') {
    conditions.push({ '$application.job.company.created_by$': viewer.id });
  }

  if (query.status) conditions.push({ status: query.status });
  if (query.applicationId) conditions.push({ applicationId: query.applicationId });
  if (query.upcoming === true) conditions.push({ scheduledAt: { [Op.gte]: new Date() } });
  if (query.upcoming === false) conditions.push({ scheduledAt: { [Op.lt]: new Date() } });

  const { rows, count } = await Interview.findAndCountAll({
    where: { [Op.and]: conditions } as never,
    include: applicationInclude(),
    order: [['scheduledAt', query.upcoming === false ? 'DESC' : 'ASC']],
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
    distinct: true,
  });

  return {
    items: rows.map(toInterviewDTO),
    meta: {
      total: count,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(count / query.pageSize)),
    },
  };
}

/**
 * Reschedules or cancels an interview. Only `scheduled` interviews can be
 * changed; completion happens exclusively through the feedback endpoint.
 *
 * Note: cancelling does NOT rewind the application — the pipeline is
 * forward-only. The employer re-schedules a new round (allowed from
 * `interview_scheduled`) or rejects the candidate.
 */
export async function update(id: string, viewer: Viewer, input: UpdateInterviewInput): Promise<InterviewDTO> {
  const interview = await loadForViewer(id, viewer);

  if (interview.status !== 'scheduled') {
    throw new AppError(`Cannot modify a "${interview.status}" interview`, 400);
  }

  if (input.type !== undefined) interview.type = input.type;
  if (input.scheduledAt !== undefined) interview.scheduledAt = input.scheduledAt;
  if (input.durationMinutes !== undefined) interview.durationMinutes = input.durationMinutes;
  if (input.location !== undefined) interview.location = input.location;
  if (input.notes !== undefined) interview.notes = input.notes;
  if (input.status === 'cancelled') interview.status = 'cancelled';

  await interview.save();

  const fresh = await Interview.findByPk(interview.id, { include: applicationInclude() });
  return toInterviewDTO(fresh!);
}

/**
 * Records interview feedback: the interview becomes `completed` and the
 * application advances to `interview_completed` (with an audit entry).
 * The result is decision-support information — never an automated verdict.
 */
export async function feedback(
  id: string,
  viewer: Viewer,
  input: InterviewFeedbackInput,
): Promise<InterviewDTO> {
  const interview = await loadForViewer(id, viewer);

  if (interview.status !== 'scheduled') {
    throw new AppError(`Interview is not awaiting feedback (status: "${interview.status}")`, 400);
  }

  interview.status = 'completed';
  interview.result = input.result;
  interview.feedback = input.feedback ?? null;
  await interview.save();

  // Advance the pipeline when this round was the active one.
  const application = await Application.findByPk(interview.applicationId);
  if (application && application.status === 'interview_scheduled') {
    application.status = 'interview_completed';
    await application.save();
    await applicationService.recordTransition(
      application.id,
      'interview_scheduled',
      'interview_completed',
      viewer.id,
    );
  }

  // Tell the candidate the result was recorded (awaited, never throws).
  if (application) {
    await notifySafe({
      userId: application.candidateId,
      type: 'interview_feedback',
      title: `Interview result: ${input.result}`,
      body: input.feedback ?? 'The interviewer recorded a result for your interview.',
      link: '/jobseeker/applications',
    });
  }

  const fresh = await Interview.findByPk(interview.id, { include: applicationInclude() });
  return toInterviewDTO(fresh!);
}
