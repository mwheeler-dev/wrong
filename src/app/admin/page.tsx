import "./ops.css";
import {redirect} from "next/navigation";
import {getCurrentUser,isAdmin} from "@/lib/session";
import {readQuestionOps} from "@/lib/questionOps";
import {QuestionOperationsCenter} from "@/components/QuestionOperationsCenter";
export const dynamic="force-dynamic";
export default async function AdminPage(){
 const user=await getCurrentUser();
 if(!user)redirect("/login?next=%2Fadmin");
 if(!isAdmin(user.email))redirect("/dashboard");
 const data=await readQuestionOps();
 return <QuestionOperationsCenter initial={data}/>;
}
