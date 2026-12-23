export function pushConfigured(){return process.env.WRONG_PUSH_ENABLED==='true'&&!!process.env.FIREBASE_SERVICE_ACCOUNT_JSON;}
