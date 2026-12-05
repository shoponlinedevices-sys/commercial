import * as admin from 'firebase-admin';
import { readFileSync } from 'fs';
import { join } from 'path';

const serviceAccountPath =
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
  join(process.cwd(), 'src', 'enterprise-firebase.json');
const serviceAccount: admin.ServiceAccount = JSON.parse(
  readFileSync(serviceAccountPath, 'utf8'),
);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

export default admin;