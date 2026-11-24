/**
 * ResQNet Typed Firebase Client Integration (Phase 0)
 * 
 * Strict Spark Plan Setup:
 * - Direct connection to Cloud Firestore and Firebase Auth
 * - Automated connection to local Firebase Emulator Suite in development
 * - Strict production safety check preventing emulator connection in non-dev environments
 * - Strict project ID check ensuring only 'demo-*' projects can connect to emulators
 * - Robust IndexedDB persistence with graceful memoryLocalCache fallback
 * - Zero service-account or private credentials exposed to client
 */
import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getAuth, connectAuthEmulator, Auth } from "firebase/auth";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  connectFirestoreEmulator,
  Firestore,
} from "firebase/firestore";

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

export const firebaseConfig: FirebaseClientConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "demo-api-key",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "demo-resqnet.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "demo-resqnet",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "demo-resqnet.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1234567890",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1234567890:web:abcdef123456",
};

// Singleton initialization: initialize Firebase only once
export const app: FirebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firebase Authentication
export const auth: Auth = getAuth(app);

/**
 * Initialize Cloud Firestore with offline IndexedDB multi-tab persistence,
 * safely falling back to memoryLocalCache if IndexedDB is unavailable or throws.
 */
function initFirestore(firebaseApp: FirebaseApp): Firestore {
  const existingApps = getApps();
  if (existingApps.length > 0) {
    try {
      const existingDb = getFirestore(firebaseApp);
      if (existingDb) {
        return existingDb;
      }
    } catch {
      // Not yet started, proceed with initialization
    }
  }

  try {
    return initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch (persistentError) {
    console.warn(
      "[ResQNet Firebase] Persistent IndexedDB cache initialization unavailable or failed. Safely falling back to memoryLocalCache:",
      persistentError
    );
    try {
      return initializeFirestore(firebaseApp, {
        localCache: memoryLocalCache(),
      });
    } catch (fallbackError) {
      try {
        return getFirestore(firebaseApp);
      } catch {
        throw fallbackError;
      }
    }
  }
}

export const db: Firestore = initFirestore(app);

// Emulator connection state tracking
let emulatorsConnected = false;

export interface EmulatorGuardParams {
  isDev: boolean;
  isProd: boolean;
  useEmulators: boolean;
  projectId: string;
  alreadyConnected?: boolean;
}

export interface EmulatorGuardResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Validates emulator connection parameters against strict safety invariants:
 * 1. Emulators can NEVER connect in production builds.
 * 2. Emulators require development mode and explicit VITE_USE_FIREBASE_EMULATORS=true.
 * 3. Any project ID not starting with 'demo-' is rejected to prevent accidental live Firebase contact.
 * 4. Cannot connect more than once.
 */
export function validateEmulatorConnection(params: EmulatorGuardParams): EmulatorGuardResult {
  if (params.alreadyConnected) {
    return { allowed: false, reason: "Emulators are already connected." };
  }
  if (params.isProd || !params.isDev) {
    return {
      allowed: false,
      reason: "Safety Block: Emulator connection is strictly disabled in production builds.",
    };
  }
  if (!params.useEmulators) {
    return {
      allowed: false,
      reason: "Emulators not enabled. Set VITE_USE_FIREBASE_EMULATORS=true to enable.",
    };
  }
  if (!params.projectId.startsWith("demo-")) {
    return {
      allowed: false,
      reason: `Safety Block: Refusing to connect emulators. Project ID '${params.projectId}' does not start with 'demo-'. A 'demo-*' project ID (e.g. 'demo-resqnet') is strictly required for local emulator safety to prevent accidental communication with live Firebase projects.`,
    };
  }
  return { allowed: true };
}

/**
 * Connect to local Firebase Emulator Suite if development mode and enabled.
 * Safety invariant: Never connect to emulators in production or with a non-demo project ID.
 */
export function setupFirebaseEmulators(): boolean {
  const check = validateEmulatorConnection({
    isDev: Boolean(import.meta.env.DEV),
    isProd: Boolean(import.meta.env.PROD),
    useEmulators: import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true",
    projectId: firebaseConfig.projectId,
    alreadyConnected: emulatorsConnected,
  });

  if (!check.allowed) {
    if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true" || !firebaseConfig.projectId.startsWith("demo-")) {
      console.warn(`[ResQNet Firebase] ${check.reason}`);
    }
    return false;
  }

  try {
    const authHost = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST || "http://localhost:9099";
    const firestoreHost = import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR_HOST || "localhost";
    const firestorePort = Number(import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR_PORT) || 8080;

    connectAuthEmulator(auth, authHost, { disableWarnings: true });
    connectFirestoreEmulator(db, firestoreHost, firestorePort);

    emulatorsConnected = true;
    console.info(`[ResQNet Firebase] Connected to local Emulators (Auth: ${authHost}, Firestore: ${firestoreHost}:${firestorePort})`);
    return true;
  } catch (error) {
    console.error("[ResQNet Firebase] Failed to connect to emulators:", error);
    return false;
  }
}

// Auto-run emulator connection when running in development
if (import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true") {
  setupFirebaseEmulators();
}
