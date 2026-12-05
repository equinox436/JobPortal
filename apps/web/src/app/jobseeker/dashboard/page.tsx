import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** Jobseeker dashboard — placeholder (Phase 4). */
export default function JobseekerDashboardPage() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {[
        { title: 'Applications', description: 'Track your active and past applications.' },
        { title: 'Saved Jobs', description: 'Jobs you saved for later.' },
        { title: 'Recommendations', description: 'AI-matched jobs based on your profile.' },
      ].map((item) => (
        <Card key={item.title}>
          <CardHeader>
            <CardTitle>{item.title}</CardTitle>
            <CardDescription>{item.description}</CardDescription>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
