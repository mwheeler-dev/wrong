import { AuthForm } from "@/components/AuthForm";

// Intentionally does NOT auto-redirect logged-out users (or anyone) to /play.
// /play is the only place that gates on auth state. /signup always renders the form.
export const dynamic = "force-dynamic";

export default function SignupPage({ searchParams }: { searchParams: { next?: string } }) {
  return <AuthForm mode="signup" destination={searchParams?.next} />;
}
