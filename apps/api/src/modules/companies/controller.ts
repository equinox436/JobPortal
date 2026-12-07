/** Company controllers — HTTP layer over ./service (rules + persistence). */

import type { Request, Response } from 'express';
import { Company } from '../../database/models';
import { asyncHandler } from '../../utils/async-handler';
import { AppError } from '../../utils/AppError';
import { isUuid } from '../../utils/is-uuid';
import { notifySafe } from '../notifications/service';
import * as companyService from './service';
import type { CreateCompanyInput, ListCompaniesInput, UpdateCompanyInput } from './schemas';

interface Viewer {
  id: string;
  role: string;
}

function viewerOf(req: Request): Viewer | null {
  return req.user ? { id: req.user.id, role: req.user.role } : null;
}

/** Loads by id or slug — anything else is a clean 404 (never a UUID cast error). */
async function loadCompanyOr404(idOrSlug: string): Promise<Company> {
  const company = isUuid(idOrSlug)
    ? await Company.findByPk(idOrSlug)
    : await Company.findOne({ where: { slug: idOrSlug } });
  if (!company) throw new AppError('Company not found', 404);
  return company;
}

/**
 * Public visibility rule: only active companies are visible to anonymous
 * visitors. Owners and admins can still see their pending/rejected rows.
 */
function assertVisible(company: Company, viewer: Viewer | null): void {
  const privileged = viewer && (viewer.role === 'admin' || company.createdBy === viewer.id);
  if (company.status !== 'active' && !privileged) {
    throw new AppError('Company not found', 404);
  }
}

function assertOwnerOrAdmin(company: Company, viewer: Viewer | null): void {
  if (!viewer) throw new AppError('Authentication required', 401);
  if (viewer.role !== 'admin' && company.createdBy !== viewer.id) {
    throw new AppError('You do not own this company', 403);
  }
}

/** POST /api/v1/companies */
export const create = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  const input = (req.validated?.body ?? {}) as CreateCompanyInput;

  const company = await companyService.createCompany(req.user.id, input);

  res.status(201).json({
    success: true,
    data: companyService.toCompanyDTO(company),
    message: 'Company created — pending admin verification',
  });
});

/** GET /api/v1/companies — public directory. */
export const list = asyncHandler(async (req: Request, res: Response) => {
  const input = (req.validated?.query ?? {}) as ListCompaniesInput;
  res.json({ success: true, data: await companyService.listCompanies(input) });
});

/** GET /api/v1/companies/mine — the caller's own company (or null). */
export const mine = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const company = await Company.findOne({ where: { createdBy: req.user.id } });
  res.json({ success: true, data: company ? companyService.toCompanyDTO(company) : null });
});

/** GET /api/v1/companies/:id */
export const detail = asyncHandler(async (req: Request, res: Response) => {
  const company = await loadCompanyOr404(String(req.params.id));
  assertVisible(company, viewerOf(req));

  res.json({ success: true, data: companyService.toCompanyDTO(company) });
});

/** PATCH /api/v1/companies/:id — owner edits fields; admins may moderate status. */
export const update = asyncHandler(async (req: Request, res: Response) => {
  const company = await loadCompanyOr404(String(req.params.id));
  const viewer = viewerOf(req);
  assertOwnerOrAdmin(company, viewer);

  const input = (req.validated?.body ?? {}) as UpdateCompanyInput;
  if (input.status !== undefined && viewer?.role !== 'admin') {
    throw new AppError('Only admins can change verification status', 403);
  }

  await companyService.applyUpdate(company, input);
  res.json({ success: true, data: companyService.toCompanyDTO(company), message: 'Company updated' });
});

/** POST /api/v1/companies/:id/verify — admin moderation (pending → active). */
export const verify = asyncHandler(async (req: Request, res: Response) => {
  const company = await loadCompanyOr404(String(req.params.id));

  company.status = 'active';
  await company.save();

  // Tell the owner their company was approved (awaited, never throws).
  await notifySafe({
    userId: company.createdBy,
    type: 'company_verified',
    title: `Company verified: ${company.name}`,
    body: 'Your company is approved — you can publish jobs now.',
    link: '/employer/dashboard',
  });

  res.json({ success: true, data: companyService.toCompanyDTO(company), message: 'Company verified' });
});
