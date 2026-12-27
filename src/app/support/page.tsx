import {recoveryEnabled} from "@/lib/passwordReset";
import Link from "next/link";
export default function Support({ searchParams }: { searchParams: { topic?: string } }) {
  const recovery = searchParams?.topic === "password";
  return <div className="wrap py-10">
    <h1 className="display text-5xl">{recovery ? "Recover your account." : "Need a hand?"}</h1>
    <p className="mt-5 text-muted">{recovery
      ? "Can't sign in? Contact Wrong. support from the email address on your account. We’ll help you verify ownership. Use the Forgot password page for a reset link when email recovery is available."
      : "Include what happened, the page you were on, and your device. Keep passwords and private reflections out of your message."}</p>
    {recovery && recoveryEnabled() && <a className="btn-accent mt-3" href="/forgot-password">Send a reset link</a>}
    {recovery && <p className="mt-3 text-sm text-muted">Never send your password or a sign-in code.</p>}
    <a href={recovery ? "mailto:contact@wrong-app.com?subject=Account%20recovery" : "mailto:contact@wrong-app.com"} className="btn-accent mt-5">{recovery ? "Contact support" : "Email support"}</a>
    {recovery && <Link href="/login" className="btn-ghost mt-3">Back to sign in</Link>}
  </div>;
}

