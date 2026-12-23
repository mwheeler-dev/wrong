import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notificationDestination,nativeDestination} from '../src/lib/notifications/destination';
import {notificationCategory,notificationContent,relativeTime} from '../src/lib/notifications/content';
test('notification links stay within Wrong and preserve exact target',()=>{
 assert.equal(notificationDestination('/challenges#challenge-123'),'/challenges#challenge-123');
 for(const bad of ['//other.test','https://other.test','/\\other.test','/\n/other.test','/%0dX:bad','javascript:alert(1)',null])assert.equal(notificationDestination(bad),'/notifications');
 assert.equal(nativeDestination('https://www.wrong-app.com/notifications/123'),'/notifications/123');
 for(const bad of ['https://evil.test/','https://www.wrong-app.com:444/','https://user@www.wrong-app.com/','http://wrong-app.com/'])assert.equal(nativeDestination(bad),null);
});
test('notification copy distinguishes permanent promotion, series result and authored nudge',()=>{
 assert.equal(notificationCategory('resolved:q:u'),'results');assert.equal(notificationCategory('nudge:a:b'),'squad');
 assert.equal(notificationContent('rank:a','A · The Savant.').title,'You’ve been promoted.');
 assert.equal(notificationContent('series-result:a','Result · Receipts.').title,'The series has a verdict.');
 assert.equal(notificationContent('nudge:a','Still with us?').title,'Still with us?');
 assert.equal(notificationContent('friend:a','A friend request.').body,'');
});
test('relative notification timestamps handle current, old and future events',()=>{
 const now=new Date('2026-12-23T12:00:00Z');assert.equal(relativeTime(now,now),'Just now');
 assert.equal(relativeTime(new Date(+now-12*60000),now),'12m ago');assert.equal(relativeTime(new Date(+now-3600000),now),'1h ago');assert.equal(relativeTime(new Date(+now-86400000),now),'Yesterday');assert.equal(relativeTime(new Date(+now+60000),now),'Just now');
});
test('browser share cancellation is recoverable',async()=>{
 const {deliverImage}=await import('../src/lib/shareImage');
 const original=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{canShare:()=>true,share:async()=>{throw new DOMException('Cancelled','AbortError')}}});
 try{assert.equal(await deliverImage(new Blob(['png']), 'receipt.png','Wrong.',true),'cancelled');}
 finally{if(original)Object.defineProperty(globalThis,'navigator',original);else Reflect.deleteProperty(globalThis,'navigator');}
});
