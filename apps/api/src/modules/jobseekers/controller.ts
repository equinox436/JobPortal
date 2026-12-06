/**
 * Jobseeker profile controllers. Thin by design: the profile is a single
 * row per user with a skill set — no cross-module rules yet (applications
 * and history arrive in Phase 5).
 */

import type { Request, Response } from 'express';
import { Op } from 'sequelize';
import type { JobseekerProfileDTO } from '@recruit/shared-types';
import { JobseekerProfile, JobseekerProfileSkill, Skill } from '../../database/models';
import { asyncHandler } from '../../utils/async-handler';
import { AppError } from '../../utils/AppError';
import type { ReplaceSkillsInput, UpdateProfileInput } from './schemas';

/** Loads a profile's skills via the junction table (explicit, no N+1). */
async function skillsOfProfile(profileId: string): Promise<Skill[]> {
  const links = await JobseekerProfileSkill.findAll({
    where: { profileId },
    attributes: ['skillId'],
  });
  if (links.length === 0) return [];

  return Skill.findAll({
    where: { id: { [Op.in]: links.map((link) => link.skillId) } },
    order: [['name', 'ASC']],
  });
}

function toDTO(profile: JobseekerProfile, skills: Skill[]): JobseekerProfileDTO {
  return {
    id: profile.id,
    userId: profile.userId,
    headline: profile.headline,
    summary: profile.summary,
    location: profile.location,
    phone: profile.phone,
    experienceYears: profile.experienceYears,
    educationLevel: profile.educationLevel,
    links: (profile.links ?? {}) as JobseekerProfileDTO['links'],
    skills: skills.map((skill) => ({
      id: skill.id,
      name: skill.name,
      slug: skill.slug,
      category: skill.category,
    })),
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

/** Finds the caller's profile, creating an empty one on first access. */
async function findOrCreateProfile(userId: string): Promise<JobseekerProfile> {
  const [profile] = await JobseekerProfile.findOrCreate({ where: { userId } });
  return profile;
}

/** GET /api/v1/jobseekers/profile */
export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const profile = await findOrCreateProfile(req.user.id);
  const skills = await skillsOfProfile(profile.id);

  res.json({ success: true, data: toDTO(profile, skills) });
});

/** PUT /api/v1/jobseekers/profile — replaces all structured fields. */
export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  const input = (req.validated?.body ?? {}) as UpdateProfileInput;

  const profile = await findOrCreateProfile(req.user.id);

  // PUT semantics: omitted nullable fields are cleared, not preserved.
  profile.headline = input.headline ?? null;
  profile.summary = input.summary ?? null;
  profile.location = input.location ?? null;
  profile.phone = input.phone ?? null;
  profile.experienceYears = input.experienceYears ?? 0;
  profile.educationLevel = input.educationLevel ?? null;
  profile.links = (input.links ?? {}) as Record<string, string>;
  await profile.save();

  const skills = await skillsOfProfile(profile.id);
  res.json({ success: true, data: toDTO(profile, skills), message: 'Profile updated' });
});

/** PUT /api/v1/jobseekers/profile/skills — replaces the full skill set. */
export const replaceSkills = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  const { skillIds } = (req.validated?.body ?? { skillIds: [] }) as ReplaceSkillsInput;

  const uniqueIds = [...new Set(skillIds)];
  if (uniqueIds.length > 0) {
    const count = await Skill.count({ where: { id: { [Op.in]: uniqueIds } } });
    if (count !== uniqueIds.length) {
      throw new AppError('One or more selected skills do not exist', 400);
    }
  }

  const profile = await findOrCreateProfile(req.user.id);

  await JobseekerProfileSkill.destroy({ where: { profileId: profile.id } });
  if (uniqueIds.length > 0) {
    await JobseekerProfileSkill.bulkCreate(
      uniqueIds.map((skillId) => ({ profileId: profile.id, skillId })),
    );
  }

  const skills = await skillsOfProfile(profile.id);
  res.json({ success: true, data: toDTO(profile, skills), message: 'Skills updated' });
});
