/** Centered layout for auth pages (login, register, forgot-password). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="container flex min-h-[70vh] items-center justify-center py-10">{children}</main>
  );
}
