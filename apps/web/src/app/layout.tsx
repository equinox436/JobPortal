import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { SiteHeader } from '@/components/layouts/site-header';
import { AuthProvider } from '@/providers/auth-provider';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: {
    default: 'RecruitHub — Find Your Dream Job',
    template: '%s | RecruitHub',
  },
  description:
    'Centralized recruitment platform connecting jobseekers with employers, powered by AI matching and recommendations.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans`}>
        <AuthProvider>
          <SiteHeader />
          {children}
          <footer className="border-t py-8 text-center text-sm text-muted-foreground">
            © {new Date().getFullYear()} RecruitHub — Built for the Job Recruitment System project.
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
