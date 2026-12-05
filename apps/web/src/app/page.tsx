import Link from 'next/link';
import { Search, Building2, Sparkles, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const stats = [
  { label: 'Jobs', value: '500+' },
  { label: 'Companies', value: '100+' },
  { label: 'Jobseekers', value: '10k+' },
];

const features = [
  {
    icon: Search,
    title: 'Smart Job Search',
    description: 'Search jobs by title, location, salary, skills, and employment type.',
  },
  {
    icon: Building2,
    title: 'Verified Companies',
    description: 'Browse verified employer profiles and company teams.',
  },
  {
    icon: Sparkles,
    title: 'AI Recommendations',
    description: 'Get job recommendations and match scores tailored to your profile.',
  },
];

/** Public homepage (Phase 2 scaffold — full design lands in Phase 4). */
export default function HomePage() {
  return (
    <main>
      {/* Hero */}
      <section className="container flex flex-col items-center gap-6 py-16 text-center md:py-24">
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight md:text-5xl">
          Find Your Dream Job <span className="text-primary">Today</span>
        </h1>
        <p className="max-w-xl text-muted-foreground md:text-lg">
          Connect with top employers, track your applications, and let AI match you with the right
          opportunities.
        </p>

        <div className="flex w-full max-w-lg items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              placeholder="Job title or keywords"
              className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Search jobs"
            />
          </div>
          <Button asChild>
            <Link href="/jobs">
              Search <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>

        <dl className="flex gap-8 pt-4">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-sm text-muted-foreground">{stat.label}</dt>
              <dd className="text-2xl font-bold">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Features */}
      <section className="container grid gap-4 pb-16 md:grid-cols-3">
        {features.map((feature) => (
          <Card key={feature.title}>
            <CardHeader>
              <feature.icon className="mb-2 h-6 w-6 text-primary" aria-hidden />
              <CardTitle>{feature.title}</CardTitle>
              <CardDescription>{feature.description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>
    </main>
  );
}
