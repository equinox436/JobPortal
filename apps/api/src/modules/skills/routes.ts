import { Router } from 'express';
import { Op } from 'sequelize';
import { z } from 'zod';
import { Skill } from '../../database/models';
import { validate } from '../../middlewares/validate';

const router = Router();

const listSchema = z.object({
  q: z.string().trim().max(60).optional(),
});

/**
 * Skills module — the shared skills dictionary that powers jobseeker
 * profiles, job requirements, and (Phase 6) AI matching. The dictionary
 * itself is seeded (`npm run db:seed`), not user-editable.
 *
 * Endpoints:
 *   GET /api/v1/skills?q=   search dictionary (public)
 */
router.get('/', validate(listSchema, 'query'), async (req, res) => {
  const { q } = (req.validated?.query ?? {}) as z.infer<typeof listSchema>;

  const skills = await Skill.findAll({
    where: q ? { name: { [Op.iLike]: `%${q}%` } } : undefined,
    order: [['name', 'ASC']],
    limit: 300,
  });

  res.json({
    success: true,
    data: skills.map((skill) => ({
      id: skill.id,
      name: skill.name,
      slug: skill.slug,
      category: skill.category,
    })),
  });
});

export default router;
