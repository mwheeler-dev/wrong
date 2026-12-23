import {isNative} from './native';
import {registerPlugin} from '@capacitor/core';
import {notificationDestination} from './notifications/destination';
const configuration=registerPlugin<{isConfigured():Promise<{configured:boolean}>}>('WrongPushConfiguration');
let boot:Promise<void>|null=null;
async function ready(requireEnabled=false){
 if(!isNative())return false;
 try{const [native,server]=await Promise.all([configuration.isConfigured(),fetch('/api/notifications/devices').then(r=>r.json())]);return native.configured&&server.configured&&server.signedIn&&(!requireEnabled||server.pushEnabled);}catch{return false;}
}
export async function initPushNotifications():Promise<void>{
 if(boot)return boot;
 boot=(async()=>{
  if(!await ready(true)){boot=null;return;}
  const {PushNotifications}=await import('@capacitor/push-notifications');
  await PushNotifications.addListener('registration',async({value})=>{
    const response=await fetch('/api/notifications/devices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:value})}).catch(()=>null);
    window.dispatchEvent(new CustomEvent('wrong-push-status',{detail:response?.ok?'Device notifications enabled.':'Could not register this device. Try again.'}));
  });
  await PushNotifications.addListener('registrationError',()=>window.dispatchEvent(new CustomEvent('wrong-push-status',{detail:'Could not register this device. Try again.'})));
  await PushNotifications.addListener('pushNotificationActionPerformed',({notification})=>{
   const id=notification.data?.notificationId;
   if(typeof id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(id))window.location.assign('/notifications/'+id);
   else if(typeof notification.data?.href==='string')window.location.assign(notificationDestination(notification.data.href));
  });
  await PushNotifications.addListener('pushNotificationReceived',notification=>window.dispatchEvent(new CustomEvent('wrong-notification-received',{detail:{id:notification.data?.notificationId,title:notification.title,body:notification.body}})));
  await PushNotifications.createChannel({id:'wrong-competition',name:'Wrong. competition',importance:3,description:'Your challenges, results and squad updates.'});
  if((await PushNotifications.checkPermissions()).receive==='granted')await PushNotifications.register();
 })().catch(()=>{boot=null});
 return boot;
}
export async function enablePushNotifications(){
 if(!isNative())return 'Device notifications are available in the Android app.';
 if(!await ready())return 'Device notifications are not configured for this app version yet.';
 const {PushNotifications}=await import('@capacitor/push-notifications');
 const permission=await PushNotifications.requestPermissions();
 if(permission.receive!=='granted')return 'Notifications are disabled in device settings.';
 const settings=await fetch('/api/notifications/settings').then(r=>r.ok?r.json():Promise.reject());
 const saved=await fetch('/api/notifications/settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({push:true,categories:settings.categories})});if(!saved.ok)return 'Could not save notification preferences. Try again.';
 await initPushNotifications();await PushNotifications.register();return 'Registering this device…';
}
