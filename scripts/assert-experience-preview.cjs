// Run before any preview schema operation. Production must never pass this guard.
const database = new URL(process.env.DATABASE_URL || 'postgresql://invalid/invalid');
if (process.env.WRONG_PREVIEW !== 'true' || database.pathname !== '/wrong_preview_wg09_11') {
  throw new Error('Refusing preview database operations outside the dedicated QA database.');
}
console.log('Dedicated experience-preview database verified.');
