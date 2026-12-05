import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata = { title: 'Companies' };

/** Public company directory — placeholder (Phase 4). */
export default function CompaniesPage() {
  return (
    <main className="container py-8">
      <h1 className="text-2xl font-bold tracking-tight">Companies</h1>
      <p className="mt-1 text-muted-foreground">Explore verified employers and their open roles.</p>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>No companies to show yet</CardTitle>
          <CardDescription>The company directory will populate as employers register (Phase 4).</CardDescription>
        </CardHeader>
      </Card>
    </main>
  );
}
