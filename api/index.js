import app, { dbReady } from '../server/index.js';

// Serverless: make sure the database connection attempt has finished before serving requests.
await dbReady;

export default app;
