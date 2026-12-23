import {redirect} from 'next/navigation';
// Legacy links resolve to the private prediction record. Historical notes stay stored.
export default function RetiredReflections(){redirect('/dashboard/resolved')}
