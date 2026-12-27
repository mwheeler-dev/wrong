import Link from "next/link";
import {PasswordRecoveryForm} from "@/components/PasswordRecoveryForm";
import {recoveryEnabled} from "@/lib/passwordReset";
export const dynamic="force-dynamic";
export default function ForgotPassword(){return <div className="wrap py-10"><h1 className="display text-4xl">Forgot password?</h1>{recoveryEnabled()?<><p className="mt-3 text-muted">Enter your account email for a one-time recovery link.</p><PasswordRecoveryForm mode="request"/></>:<div className="card mt-5"><p>Self-service email recovery is not connected yet. Support can help you verify ownership.</p><Link href="/support?topic=password" className="btn-accent mt-4">Contact support</Link></div>}<Link className="mt-5 block text-sm underline" href="/login">Back to sign in</Link></div>}
