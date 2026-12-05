import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** Employer dashboard — placeholder (Phase 4). */
export default function EmployerDashboardPage() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {[
        { title: 'Open Positions', description: 'Jobs published by your company.' },
        { title: 'Candidates', description: 'Applicants across your job pipeline.' },
        { title: 'Interviews', description: 'Upcoming and completed interviews.' },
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
