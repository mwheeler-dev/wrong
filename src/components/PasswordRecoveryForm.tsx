"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
export function PasswordRecoveryForm({mode}:{mode:"request"|"reset"|"change"}){
 const [email,setEmail]=useState(""),[current,setCurrent]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState(""),[token,setToken]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false);
 useEffect(()=>{if(mode==="reset"&&window.location.hash){setToken(window.location.hash.slice(1));window.history.replaceState(null,"",window.location.pathname);}},[mode]);
 const request=mode==="request",change=mode==="change";
 async function submit(e:React.FormEvent){e.preventDefault();setError("");
 if(!request&&password!==confirm){setError("The new passwords don't match.");return;}
 setBusy(true);
 try{
 const response=await fetch(request?"/api/auth/password-reset/request":change?"/api/account/password":"/api/auth/password-reset/complete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request?{email}:change?{current,password}:{token,password})});
 const data=await response.json();if(!response.ok)throw Error(data.error||"Please try again.");setDone(true);setPassword("");setConfirm("");setCurrent("");
 }catch(e){setError(e instanceof Error?e.message:"Could not connect. Please try again.");}finally{setBusy(false);}
 }
 return <section className="card mt-4">{done?<div role="status"><h2 className="display text-xl">{request?"Check your inbox.":"Password updated."}</h2><p className="mt-2 text-sm text-muted">{request?"If an account matches that email, a reset link will arrive. Check spam or contact support if it doesn't.":change?"Other sessions have been signed out.":"Sign in with your new password."}</p>{!change&&<Link href="/login" className="btn-accent mt-4">Back to sign in</Link>}</div>:<form onSubmit={submit} className="space-y-4">
 {request?<label className="block"><span className="label">Account email</span><input className="input mt-1 w-full" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>:<>
 {change&&<label className="block"><span className="label">Current password</span><input className="input mt-1 w-full" type="password" autoComplete="current-password" required value={current} onChange={e=>setCurrent(e.target.value)}/></label>}
 <label className="block"><span className="label">New password</span><input className="input mt-1 w-full" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
 <label className="block"><span className="label">Confirm new password</span><input className="input mt-1 w-full" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label></>}
 {error&&<p role="alert" className="text-sm text-bad">{error}</p>}
 {mode==="reset"&&!token&&<p className="text-sm text-muted">Missing reset link. <Link href="/forgot-password" className="underline">Request a new one.</Link></p>}
 <button className="btn-accent w-full" type="submit" disabled={busy||(!request&&!change&&!token)}>{busy?"Working…":request?"Send reset link":change?"Change password":"Reset password"}</button>
 </form>}</section>;
}
