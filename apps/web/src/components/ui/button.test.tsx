import { render, screen } from '@testing-library/react';
import Link from 'next/link';
import { describe, expect, it } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  it('renders with default variant', () => {
    render(<Button>Apply now</Button>);
    expect(screen.getByRole('button', { name: 'Apply now' })).toBeInTheDocument();
  });

  it('applies variant classes', () => {
    render(<Button variant="destructive">Reject</Button>);
    expect(screen.getByRole('button', { name: 'Reject' })).toHaveClass('bg-destructive');
  });

  it('renders as a child element with asChild', () => {
    render(
      <Button asChild>
        <Link href="/jobs">Browse jobs</Link>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Browse jobs' })).toHaveAttribute('href', '/jobs');
  });
});
