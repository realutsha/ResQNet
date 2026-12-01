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
 *
 * Config validation:
 * - In production: ALL required env vars must be set, no demo fallbacks.
 * - In development: demo fallbacks are allowed for local dev convenience.
 * - `firebaseConfigError` is non-null when required config is missing in production.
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

// ---------------------------------------------------------------------------
// Config validation
// ---------------------------------------------------------------------------

const REQUIRED_VARS = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
] as const;

/**
 * Build the Firebase config.
 *
 * In development (import.meta.env.DEV === true), demo fallbacks are permitted
 * so the app can start without a .env file against the emulator.
 *
 * In production, every required VITE_ variable must be present.  If any is
 * missing the config is still assembled (using empty strings so initializeApp
 * does not throw at import time) and `firebaseConfigError` describes the
 * problem.
 */
function buildConfig(): { config: FirebaseClientConfig; error: string | null } {
  const isDev = import.meta.env.DEV;

  const rawApiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const rawAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
  const rawProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;

  if (isDev) {
    // Development: allow demo fallbacks for emulator-only local dev
    return {
      config: {
        apiKey: rawApiKey || "demo-api-key",
        authDomain: rawAuthDomain || "demo-resqnet.firebaseapp.com",
        projectId: rawProjectId || "demo-resqnet",
        storageBucket:
          (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ||
          "demo-resqnet.appspot.com",
        messagingSenderId:
          (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ||
          "1234567890",
        appId:
          (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) ||
          "1:1234567890:web:abcdef123456",
      },
      error: null,
    };
  }

  // Production: validate required vars
  const missing = REQUIRED_VARS.filter(
    (key) => !import.meta.env[key] || (import.meta.env[key] as string).trim() === ""
  );

  if (missing.length > 0) {
    const errorMsg = `Firebase configuration error: missing required environment variable(s): ${missing.join(", ")}. Set them in your .env file or hosting environment.`;

    return {
      config: {
        apiKey: rawApiKey ?? "",
        authDomain: rawAuthDomain ?? "",
        projectId: rawProjectId ?? "",
        storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ?? "",
        messagingSenderId:
          (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ?? "",
        appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) ?? "",
      },
      error: errorMsg,
    };
  }

  return {
    config: {
      apiKey: rawApiKey as string,
      authDomain: rawAuthDomain as string,
      projectId: rawProjectId as string,
      storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ?? "",
      messagingSenderId:
        (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ?? "",
      appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) ?? "",
    },
    error: null,
  };
}

const { config: resolvedConfig, error: resolvedError } = buildConfig();

/**
 * The Firebase client config assembled from environment variables.
 */
export const firebaseConfig: FirebaseClientConfig = resolvedConfig;

/**
 * Non-null when a required Firebase configuration variable is missing in
 * production.  Components should check this before rendering the app and show
 * a configuration error screen instead.
 */
export const firebaseConfigError: string | null = resolvedError;

// ---------------------------------------------------------------------------
// Firebase app & services
// ---------------------------------------------------------------------------

// Singleton initialization: initialize Firebase only once
export const app: FirebaseApp =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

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

// ---------------------------------------------------------------------------
// Emulator connection
// ---------------------------------------------------------------------------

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
    if (
      import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true" ||
      !firebaseConfig.projectId.startsWith("demo-")
    ) {
      console.warn(`[ResQNet Firebase] ${check.reason}`);
    }
    return false;
  }

  try {
    const authHost =
      (import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST as string | undefined) ||
      "http://localhost:9099";
    const firestoreHost =
      (import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR_HOST as string | undefined) ||
      "localhost";
    const firestorePort =
      Number(import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR_PORT) || 8080;

    connectAuthEmulator(auth, authHost, { disableWarnings: true });
    connectFirestoreEmulator(db, firestoreHost, firestorePort);

    emulatorsConnected = true;
    console.info(
      `[ResQNet Firebase] Connected to local Emulators (Auth: ${authHost}, Firestore: ${firestoreHost}:${firestorePort})`
    );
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

/**
 * Returns true only when intentional showcase demo mode is explicitly enabled
 * via VITE_DEMO_MODE="true". Disabled by default in production and live dev.
 */
export function isDemoModeEnabled(
  flag: string | undefined = import.meta.env.VITE_DEMO_MODE
): boolean {
  return flag === "true";
}
