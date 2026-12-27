import {PasswordRecoveryForm} from "@/components/PasswordRecoveryForm";
import type {Metadata} from "next";
export const metadata:Metadata={title:"Reset password — Wrong.",referrer:"no-referrer",robots:{index:false,follow:false}};
export default function ResetPassword(){return <div className="wrap py-10"><h1 className="display text-4xl">Reset your password.</h1><p className="mt-3 text-muted">Choose a new password of at least eight characters.</p><PasswordRecoveryForm mode="reset"/></div>}
