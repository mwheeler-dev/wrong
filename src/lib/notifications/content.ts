export const notificationCategories = ['challenge','squad','results','achievement','social','weekly','streak'] as const;
export type NotificationCategory = typeof notificationCategories[number];
export function notificationCategory(key: string): NotificationCategory {
  if (/^(challenge|series|series-result):/.test(key)) return 'challenge';
  if (/^(nudge|team|team-series|team-series-result):/.test(key)) return 'squad';
  if (key.startsWith('resolved:')) return 'results';
  if (/^(rank|honor):/.test(key)) return 'achievement';
  if (key.startsWith('weekly:')) return 'weekly';
  if (key.startsWith('streak:')) return 'streak';
  return 'social';
}
export function notificationContent(key: string, text: string) {
  const category=notificationCategory(key), [original,...parts]=text.split(' · ');
  const headlines: Partial<Record<NotificationCategory,string>>={challenge:'You’ve been called out.',results:'Reality has spoken.',achievement:'You’ve been promoted.',weekly:'Your week has receipts.',streak:'Don’t ruin a good thing.'};
  const title=key.startsWith('nudge:')?original:key.startsWith('series-result:')?'The series has a verdict.':key.startsWith('series:')?'Your rivalry has a new chapter.':key.startsWith('team-series:')?'Your squad has been challenged.':key.startsWith('honor:')?'A new honor. On the record.':headlines[category]??original;
  return {category,title,body:parts.length?parts.join(' · '):title===original?'':original,action:category==='challenge'?'View challenge':category==='results'?'View results':category==='achievement'?'View distinction':category==='squad'?'View squad':category==='weekly'?'View Showdown':'View update'};
}
export function relativeTime(date: Date, now=new Date()) {
 const minutes=Math.max(0,Math.floor((+now-+date)/60000));
 return minutes<1?'Just now':minutes<60?`${minutes}m ago`:minutes<1440?`${Math.floor(minutes/60)}h ago`:minutes<2880?'Yesterday':date.toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
}
