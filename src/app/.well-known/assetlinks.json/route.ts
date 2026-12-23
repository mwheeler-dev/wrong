export const dynamic='force-dynamic';
export async function GET(){
 const fingerprints=(process.env.ANDROID_APP_LINK_CERTIFICATES??'').split(',').map(v=>v.trim().toUpperCase()).filter(v=>/^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(v));
 return Response.json(fingerprints.length?[{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:'com.wrongapp.mobile',sha256_cert_fingerprints:[...new Set(fingerprints)]}}]:[],{headers:{'Cache-Control':'public, max-age=300'}});
}
