import { Search, MapPin } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Find Jobs' };

/**
 * Public job search page — placeholder.
 * Full search/filter implementation arrives in Phase 4 (Job management & searching).
 */
export default function JobsPage() {
  return (
    <main className="container py-8">
      <h1 className="text-2xl font-bold tracking-tight">Find Jobs</h1>
      <p className="mt-1 text-muted-foreground">Search by title, location, salary, and skills.</p>

      {/* Search bar (functional filtering arrives in Phase 4) */}
      <div className="mt-6 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            placeholder="Job title or keywords"
            className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Job keywords"
          />
        </div>
        <div className="relative flex-1">
          <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="text"
            placeholder="Location"
            className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Location"
          />
        </div>
        <Button>Search</Button>
      </div>

      {/* Empty state */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>No jobs to show yet</CardTitle>
          <CardDescription>
            Job listings will appear here once employers start publishing jobs (Phase 4).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <a href="/companies">Browse companies</a>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
