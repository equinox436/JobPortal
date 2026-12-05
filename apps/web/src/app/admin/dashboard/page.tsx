import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** Admin dashboard — placeholder (Phase 7). */
export default function AdminDashboardPage() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {[
        { title: 'Total Users', description: 'Jobseekers and employers on the platform.' },
        { title: 'Pending Reports', description: 'User and job reports awaiting moderation.' },
        { title: 'Platform Analytics', description: 'Hiring, subscription, and payment statistics.' },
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
