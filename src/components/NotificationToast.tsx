'use client';
import {useEffect,useState} from 'react';
export function NotificationToast(){
 const [notice,setNotice]=useState<{id:string;title:string;body:string}|null>(null);
 useEffect(()=>{const receive=(e:Event)=>{const n=(e as CustomEvent).detail;if(n&&typeof n.id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(n.id))setNotice({id:n.id,title:String(n.title??'Wrong.'),body:String(n.body??'')})};window.addEventListener('wrong-notification-received',receive);return()=>window.removeEventListener('wrong-notification-received',receive)},[]);
 return notice?<aside className="native-notification-toast" role="status"><strong>{notice.title}</strong><p>{notice.body}</p><a href={'/notifications/'+notice.id}>View update</a><button onClick={()=>setNotice(null)} aria-label="Dismiss notification">Dismiss</button></aside>:null;
}
