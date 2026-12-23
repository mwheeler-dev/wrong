const origin='https://www.wrong-app.com';
export function notificationDestination(value: unknown): string {
 if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020]/.test(value)||/%(?:0[ad]|5c)/i.test(value))return '/notifications';
 try {const target=new URL(value,origin);return target.origin===origin?target.pathname+target.search+target.hash:'/notifications';}catch{return '/notifications';}
}
export function nativeDestination(value: unknown): string|null {
 if(typeof value!=='string')return null;
 try{const u=new URL(value);if(u.protocol!=='https:'||!['www.wrong-app.com','wrong-app.com'].includes(u.hostname)||u.port||u.username||u.password)return null;return notificationDestination(u.pathname+u.search+u.hash);}catch{return null;}
}
export function eventDestination(key:string,href:string){
 const parts=key.split(':'), id=parts[1];
 if(id&&/^[a-zA-Z0-9-]{1,100}$/.test(id)){
  if(parts[0]==='challenge')return '/challenges#challenge-'+id;
  if(parts[0]==='resolved')return '/dashboard/resolved?question='+encodeURIComponent(id);
 }
 if(parts[0]==='rank')return '/dashboard#distinctions';
 if(parts[0]==='friend')return '/friends?tab=requests';
 return notificationDestination(href);
}
