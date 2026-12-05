import { Skill } from '../models';

/** ~40 common skills — the seed for the platform-wide skills dictionary. */
const SKILLS: Array<{ name: string; category: string }> = [
  { name: 'JavaScript', category: 'Programming' },
  { name: 'TypeScript', category: 'Programming' },
  { name: 'React', category: 'Frontend' },
  { name: 'Next.js', category: 'Frontend' },
  { name: 'HTML', category: 'Frontend' },
  { name: 'CSS', category: 'Frontend' },
  { name: 'Tailwind CSS', category: 'Frontend' },
  { name: 'Node.js', category: 'Backend' },
  { name: 'Express.js', category: 'Backend' },
  { name: 'Python', category: 'Programming' },
  { name: 'Django', category: 'Backend' },
  { name: 'FastAPI', category: 'Backend' },
  { name: 'Java', category: 'Programming' },
  { name: 'Spring Boot', category: 'Backend' },
  { name: 'C#', category: 'Programming' },
  { name: '.NET', category: 'Backend' },
  { name: 'PHP', category: 'Programming' },
  { name: 'Laravel', category: 'Backend' },
  { name: 'PostgreSQL', category: 'Database' },
  { name: 'MySQL', category: 'Database' },
  { name: 'MongoDB', category: 'Database' },
  { name: 'Redis', category: 'Database' },
  { name: 'REST API', category: 'Architecture' },
  { name: 'GraphQL', category: 'Architecture' },
  { name: 'Microservices', category: 'Architecture' },
  { name: 'Git', category: 'Tools' },
  { name: 'Docker', category: 'DevOps' },
  { name: 'Kubernetes', category: 'DevOps' },
  { name: 'AWS', category: 'DevOps' },
  { name: 'CI/CD', category: 'DevOps' },
  { name: 'Linux', category: 'DevOps' },
  { name: 'Machine Learning', category: 'Data & AI' },
  { name: 'Data Analysis', category: 'Data & AI' },
  { name: 'SQL', category: 'Data & AI' },
  { name: 'Figma', category: 'Design' },
  { name: 'UI/UX Design', category: 'Design' },
  { name: 'Project Management', category: 'Business' },
  { name: 'Agile', category: 'Business' },
  { name: 'Communication', category: 'Soft Skills' },
  { name: 'Leadership', category: 'Soft Skills' },
];

/** Normalizes a skill name into a stable slug, e.g. "REST API" → "rest-api". */
const SPECIAL_CHARS: Record<string, string> = { '+': '-plus', '#': '-sharp', '.': '' };

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[+#.]/g, (m) => SPECIAL_CHARS[m] ?? '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Inserts missing skills (idempotent — safe to run repeatedly). */
export async function seedSkills(): Promise<void> {
  const rows = SKILLS.map(({ name, category }) => ({ name, slug: slugify(name), category }));
  const result = await Skill.bulkCreate(rows, { ignoreDuplicates: true });
  console.log(`Skills seeded (${rows.length} in dictionary)`);
  void result;
}
