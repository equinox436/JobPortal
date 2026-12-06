/** Company business rules: slugging, ownership, moderation. */

import { Op, type WhereOptions } from 'sequelize';
import type { CompanyDTO, Paginated } from '@recruit/shared-types';
import { Company } from '../../database/models';
import { AppError } from '../../utils/AppError';
import type { CreateCompanyInput, ListCompaniesInput, UpdateCompanyInput } from './schemas';

/** URL-friendly version of a company name, e.g. "Acme Corp" → "acme-corp". */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 130) || 'company';
}

/** Appends -2, -3… until the slug is free (deleted rows keep their slug). */
export async function uniqueSlug(base: string): Promise<string> {
  let candidate = base;
  let suffix = 2;
  // Bounded loop: each iteration either returns or increments the suffix.
  for (;;) {
    const existing = await Company.findOne({ where: { slug: candidate } });
    if (!existing) return candidate;
    candidate = `${base}-${suffix++}`;
    if (suffix > 1000) return `${base}-${Date.now().toString(36)}`;
  }
}

/** Creates a pending company owned by the given employer. */
export async function createCompany(ownerId: string, input: CreateCompanyInput): Promise<Company> {
  // One company per employer for now (members/multi-org support is later).
  const existing = await Company.findOne({ where: { createdBy: ownerId } });
  if (existing) {
    throw new AppError('You already have a company — edit it instead', 409);
  }

  try {
    return await Company.create({
      name: input.name,
      slug: await uniqueSlug(slugify(input.name)),
      description: input.description ?? null,
      website: input.website ?? null,
      industry: input.industry ?? null,
      companySize: input.companySize ?? null,
      location: input.location ?? null,
      foundedYear: input.foundedYear ?? null,
      logoUrl: input.logoUrl ?? null,
      createdBy: ownerId,
    });
  } catch (err) {
    if ((err as { name?: string }).name === 'SequelizeUniqueConstraintError') {
      // Slug race with a concurrent create — retry once with a fresh suffix.
      return Company.create({
        name: input.name,
        slug: await uniqueSlug(`${slugify(input.name)}-${Date.now().toString(36)}`),
        description: input.description ?? null,
        website: input.website ?? null,
        industry: input.industry ?? null,
        companySize: input.companySize ?? null,
        location: input.location ?? null,
        foundedYear: input.foundedYear ?? null,
        logoUrl: input.logoUrl ?? null,
        createdBy: ownerId,
      });
    }
    throw err;
  }
}

/** Public directory: active companies only, optional keyword filter. */
export async function listCompanies(input: ListCompaniesInput): Promise<Paginated<CompanyDTO>> {
  const conditions: WhereOptions<Company>[] = [{ status: 'active' }];
  if (input.q) {
    conditions.push({
      [Op.or]: [
        { name: { [Op.iLike]: `%${input.q}%` } },
        { industry: { [Op.iLike]: `%${input.q}%` } },
      ],
    });
  }

  const { rows, count } = await Company.findAndCountAll({
    where: { [Op.and]: conditions },
    order: [['name', 'ASC']],
    limit: input.pageSize,
    offset: (input.page - 1) * input.pageSize,
  });

  return {
    items: rows.map(toCompanyDTO),
    meta: {
      total: count,
      page: input.page,
      pageSize: input.pageSize,
      totalPages: Math.max(1, Math.ceil(count / input.pageSize)),
    },
  };
}

/** Applies a partial update (status changes are filtered by the controller). */
export async function applyUpdate(company: Company, input: UpdateCompanyInput): Promise<void> {
  if (input.name !== undefined) company.name = input.name;
  if (input.description !== undefined) company.description = input.description;
  if (input.website !== undefined) company.website = input.website;
  if (input.industry !== undefined) company.industry = input.industry;
  if (input.companySize !== undefined) company.companySize = input.companySize;
  if (input.location !== undefined) company.location = input.location;
  if (input.foundedYear !== undefined) company.foundedYear = input.foundedYear;
  if (input.logoUrl !== undefined) company.logoUrl = input.logoUrl;
  if (input.status !== undefined) company.status = input.status;
  await company.save();
}

export function toCompanyDTO(company: Company): CompanyDTO {
  return {
    id: company.id,
    name: company.name,
    slug: company.slug,
    description: company.description,
    website: company.website,
    logoUrl: company.logoUrl,
    industry: company.industry,
    companySize: company.companySize,
    location: company.location,
    foundedYear: company.foundedYear,
    status: company.status,
    createdBy: company.createdBy,
    createdAt: company.createdAt.toISOString(),
    updatedAt: company.updatedAt.toISOString(),
  };
}
