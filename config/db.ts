import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();
try {
  dotenv.config({ path: path.resolve(process.cwd(), 'backend', '.env'), override: true });
  dotenv.config({ path: path.resolve(__dirname, '..', '.env'), override: true });
} catch (e) {}

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shift24';

export const checkDbConnection = (): boolean => mongoose.connection.readyState === 1;

export let isConnectedToDb = mongoose.connection.readyState === 1;

export const updateConnectionStatus = () => {
  isConnectedToDb = mongoose.connection.readyState === 1;
};

/**
 * Last connection failure, reduced to a short code. `/api/health` reports it so
 * a failed cold start is explainable without access to platform logs, and
 * without leaking credentials, hosts or stack traces.
 */
export type DbFailureReason =
  | 'INVALID_URI'
  | 'IP_NOT_ALLOWED'
  | 'AUTH_FAILED'
  | 'DNS_LOOKUP_FAILED'
  | 'CONNECTION_TIMEOUT'
  | 'CONNECTION_REFUSED'
  | 'UNKNOWN';

let lastDbFailure: DbFailureReason | null = null;

export const getLastDbFailure = (): DbFailureReason | null => lastDbFailure;

const classifyDbFailure = (error: unknown): DbFailureReason => {
  const message = String((error as any)?.message || error || '');
  if (/MongoParseError|Invalid scheme|connection string/i.test(message)) return 'INVALID_URI';
  if (/whitelist|not allowed to access|not authorized on/i.test(message)) return 'IP_NOT_ALLOWED';
  if (/bad auth|Authentication failed|SCRAM/i.test(message)) return 'AUTH_FAILED';
  if (/ENOTFOUND|querySrv|getaddrinfo|EAI_AGAIN/i.test(message)) return 'DNS_LOOKUP_FAILED';
  if (/ECONNREFUSED/i.test(message)) return 'CONNECTION_REFUSED';
  if (/ETIMEDOUT|timed out|timeout/i.test(message)) return 'CONNECTION_TIMEOUT';
  return 'UNKNOWN';
};

// Immediate status check on module evaluation
updateConnectionStatus();

mongoose.connection.on('connected', () => {
  updateConnectionStatus();
  lastDbFailure = null;
  console.log('[Database] MongoDB connection established successfully.');
});

mongoose.connection.on('error', (err: any) => {
  // Without a listener an EventEmitter 'error' would crash the process, which on
  // serverless shows up as an opaque FUNCTION_INVOCATION_FAILED.
  lastDbFailure = classifyDbFailure(err);
  console.warn('[Database] Connection error:', err?.message || err);
});

mongoose.connection.on('open', () => {
  updateConnectionStatus();
});

mongoose.connection.on('disconnected', () => {
  updateConnectionStatus();
  console.warn('[Database] MongoDB connection disconnected.');
});

mongoose.connection.on('reconnected', () => {
  updateConnectionStatus();
  console.log('[Database] MongoDB reconnected.');
});

// Periodic micro-check to guarantee isConnectedToDb is always in sync with mongoose.
// Skipped on serverless where instances are frozen between requests; the connect
// handler already updates the flag on cold start.
if (!process.env.VERCEL) {
  setInterval(updateConnectionStatus, 1000).unref();
}

let reconnectInterval: NodeJS.Timeout | null = null;
function startReconnectLoop() {
  if (reconnectInterval) return;
  reconnectInterval = setInterval(async () => {
    if (mongoose.connection.readyState === 1) {
      updateConnectionStatus();
      if (reconnectInterval) {
        clearInterval(reconnectInterval);
        reconnectInterval = null;
      }
      return;
    }
    try {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      updateConnectionStatus();
      if (reconnectInterval) {
        clearInterval(reconnectInterval);
        reconnectInterval = null;
      }
    } catch (_) {}
  }, 10000);
  if (typeof reconnectInterval.unref === 'function') reconnectInterval.unref();
}

export async function connectDB(): Promise<boolean> {
  try {
    mongoose.set('strictQuery', false);

    // Reuse an existing connection (warm serverless invocations call this again).
    if (mongoose.connection.readyState === 1) {
      updateConnectionStatus();
      return true;
    }
    // A connection attempt is already in flight — wait for it instead of
    // opening a second one.
    if (mongoose.connection.readyState === 2) {
      await mongoose.connection.asPromise();
      updateConnectionStatus();
      return checkDbConnection();
    }

    console.log(`[Database] Connecting to MongoDB...`);
    
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });

    updateConnectionStatus();
    lastDbFailure = null;
    console.log('[Database] MongoDB connection established successfully.');
    return true;
  } catch (error: any) {
    updateConnectionStatus();
    lastDbFailure = classifyDbFailure(error);
    console.warn(`[Database] Warning: Could not connect to MongoDB.`);
    console.warn(`[Database] Details: ${error.message}`);
    console.warn('[Database] API requests requiring database will return 503 until MongoDB is connected.');
    startReconnectLoop();
    return false;
  }
}
