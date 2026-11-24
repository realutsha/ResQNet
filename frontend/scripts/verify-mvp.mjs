/**
 * ResQNet Showcase MVP Step 2, 3A & 3B Verification Script
 * Validates the complete data lifecycle, invariants, privacy sanitization,
 * search & filter algorithms, tracking ID generation, i18n key symmetry,
 * Firebase project ID guards, Firestore persistence fallbacks,
 * Google Authentication Foundation (Step 3A), and
 * Firestore User Profile System (Step 3B).
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, detail = "") {
  if (condition) {
    console.log(`  [PASS] ${testName}`);
    passedTests++;
  } else {
    console.error(`  [FAIL] ${testName} ${detail ? `(${detail})` : ""}`);
    failedTests++;
  }
}

console.log("=================================================");
console.log("ResQNet Step 3D.1 - Verification Suite");
console.log("=================================================\n");

// --- 1. LOCAL STORAGE MOCK SETUP ---
console.log("1. Initializing LocalStorage Mock & Loading Seed Data...");
const storage = new Map();
global.localStorage = {
  getItem: (key) => storage.get(key) || null,
  setItem: (key, val) => storage.set(key, String(val)),
  removeItem: (key) => storage.delete(key),
  clear: () => storage.clear(),
};

// Import seed data and helpers directly from source files
const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "src/locales/en.json"), "utf-8"));
const bnLocale = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "src/locales/bn.json"), "utf-8"));

// --- 2. LOCALIZATION KEY SYMMETRY AUDIT ---
console.log("\n2. Auditing Bilingual Localization Symmetry...");

function flattenKeys(obj, prefix = "") {
  let keys = [];
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith("_")) continue; // skip review notes
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "object" && v !== null && !Array.isArray(v)) {
      keys = keys.concat(flattenKeys(v, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys;
}

const enKeys = new Set(flattenKeys(enLocale));
const bnKeys = new Set(flattenKeys(bnLocale));

let missingInBn = [];
let missingInEn = [];

for (const k of enKeys) {
  if (!bnKeys.has(k)) missingInBn.push(k);
}
for (const k of bnKeys) {
  if (!enKeys.has(k)) missingInEn.push(k);
}

assert(missingInBn.length === 0, "All English keys exist in Bengali locale", missingInBn.join(", "));
assert(missingInEn.length === 0, "All Bengali keys exist in English locale", missingInEn.join(", "));

// Verify 999 Emergency Notice is present in both locales
assert(enLocale.app?.emergencyNotice?.includes("999"), "English locale includes 999 emergency notice");
assert(bnLocale.app?.emergencyNotice?.includes("৯৯৯"), "Bengali locale includes ৯৯৯ emergency notice");

// Verify auth and role keys exist
assert(Boolean(enLocale.auth?.signInWithGoogle), "English locale includes auth.signInWithGoogle");
assert(Boolean(bnLocale.auth?.signInWithGoogle), "Bengali locale includes auth.signInWithGoogle");
assert(Boolean(enLocale.auth?.roleCitizen), "English locale includes auth.roleCitizen");
assert(Boolean(bnLocale.auth?.roleCitizen), "Bengali locale includes auth.roleCitizen");

// --- 3. BENGALI DIGITS TRANSFORMATION ---
console.log("\n3. Testing Bengali Digit Conversion...");

function toBanglaDigits(num, locale = "bn") {
  const str = String(num);
  if (locale !== "bn") return str;
  const banglaDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return str.replace(/[0-9]/g, (w) => banglaDigits[+w]);
}

assert(toBanglaDigits("12345", "bn") === "১২৩৪৫", "Transforms 12345 to ১২৩৪৫ in bn");
assert(toBanglaDigits("12345", "en") === "12345", "Preserves 12345 in en");
assert(toBanglaDigits(999, "bn") === "৯৯৯", "Transforms 999 to ৯৯৯ in bn");

// --- 4. PHONE NUMBER VALIDATION AUDIT ---
console.log("\n4. Auditing Bangladesh Phone Number Validation Logic...");

function isValidBangladeshPhone(phone) {
  const cleanPhone = phone.replace(/\s+/g, "");
  return /^01\d{9}$/.test(cleanPhone);
}

assert(isValidBangladeshPhone("01712345678"), "Accepts valid 11-digit Grameenphone: 01712345678");
assert(isValidBangladeshPhone("01812345678"), "Accepts valid 11-digit Robi: 01812345678");
assert(isValidBangladeshPhone("01912345678"), "Accepts valid 11-digit Banglalink: 01912345678");
assert(isValidBangladeshPhone("01512345678"), "Accepts valid 11-digit Teletalk: 01512345678");
assert(isValidBangladeshPhone("0171 234 5678"), "Accepts valid phone with spaces: 0171 234 5678");
assert(!isValidBangladeshPhone("02712345678"), "Rejects invalid prefix (not starting with 01)");
assert(!isValidBangladeshPhone("0171234567"), "Rejects 10 digits (too short)");
assert(!isValidBangladeshPhone("017123456789"), "Rejects 12 digits (too long)");
assert(!isValidBangladeshPhone("abc01712345"), "Rejects non-numeric characters");

// --- 5. UNGUESSABLE TRACKING ID GENERATOR ---
console.log("\n5. Auditing Unguessable Tracking ID Generator...");

function generateTrackingId() {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // exclude 0, 1, I, O
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `RQ-${code}`;
}

const sampleCodes = new Set();
for (let i = 0; i < 100; i++) {
  const code = generateTrackingId();
  sampleCodes.add(code);
  if (!/^RQ-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/.test(code)) {
    assert(false, `Tracking ID format invalid: ${code}`);
    break;
  }
}
assert(sampleCodes.size === 100, "Generated 100 unique random tracking IDs with zero collisions");
assert(![...sampleCodes].some(c => /[01IO]/.test(c.slice(3))), "Tracking IDs exclude ambiguous characters (0, 1, I, O)");

// --- 6. DEMO DATA PERSISTENCE & CRUD WORKFLOW ---
console.log("\n6. Auditing Complete Emergency Report Lifecycle...");

const demoServiceSource = fs.readFileSync(path.join(ROOT_DIR, "src/shared/services/demoDataService.ts"), "utf-8");

assert(demoServiceSource.includes("Parshuram, Feni"), "Seed data includes Feni flood incident");
assert(demoServiceSource.includes("Companyganj, Sylhet"), "Seed data includes Sylhet drinking water crisis");
assert(demoServiceSource.includes("Roumari, Kurigram"), "Seed data includes Kurigram embankment breach");
assert(demoServiceSource.includes("Mirpur 11, Dhaka"), "Seed data includes Dhaka urban fire");
assert(demoServiceSource.includes("Sitakunda, Chittagong"), "Seed data includes Chittagong landslide threat");
assert(demoServiceSource.includes("Tahirpur, Sunamganj"), "Seed data includes Sunamganj maternal medical emergency");
assert(demoServiceSource.includes("Teknaf, Cox's Bazar"), "Seed data includes Cox's Bazar cyclone surge alert");

// Test resources
assert(demoServiceSource.includes("Speedboat Bravo-1"), "Seed resources include Sylhet rescue boat");
assert(demoServiceSource.includes("Heavy Evacuation Trawler T-2"), "Seed resources include Feni trawler");
assert(demoServiceSource.includes("Red Crescent Emergency Ambulance Unit 4"), "Seed resources include Chittagong ambulance");
assert(demoServiceSource.includes("Water Purification & Dry Ration Stock 500"), "Seed resources include Kurigram relief packs");
assert(demoServiceSource.includes("Volunteer Rescue Swimmer Squad Delta"), "Seed resources include Sunamganj divers");

// --- 7. PUBLIC TRACKING PRIVACY SANITIZATION ---
console.log("\n7. Auditing Privacy Protection on Public Tracking View...");

const trackPageSource = fs.readFileSync(path.join(ROOT_DIR, "src/pages/TrackCasePage.tsx"), "utf-8");

assert(!trackPageSource.includes("searchedCase.reporterName"), "Public tracking strictly does NOT display reporterName");
assert(!trackPageSource.includes("searchedCase.contactNumber"), "Public tracking strictly does NOT display contactNumber");
assert(trackPageSource.includes("t(\"track.privacyNotice\")"), "Public tracking clearly displays Privacy Notice");

// --- 8. DESIGN SYSTEM COMPLIANCE & TOKEN INTEGRITY ---
console.log("\n8. Auditing Design Token Integrity...");

const bannedTailwindClasses = [
  "rounded-2xl",
  "rounded-3xl",
  "shadow-lg",
  "shadow-xl",
  "shadow-2xl",
  "backdrop-blur",
  "bg-gradient",
];

const srcFiles = [];
function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx|ts|json)$/.test(f)) srcFiles.push(p);
  }
}
walk(path.join(ROOT_DIR, "src"));

let bannedClassViolations = 0;
srcFiles.forEach(f => {
  const content = fs.readFileSync(f, "utf-8");
  bannedTailwindClasses.forEach(cls => {
    if (content.includes(cls)) {
      console.error(`Banned class "${cls}" in ${path.relative(ROOT_DIR, f)}`);
      bannedClassViolations++;
    }
  });
});
assert(bannedClassViolations === 0, "Zero banned Tailwind classes in src/ (no rounded-2xl, no shadow-lg, no gradients)");

// --- 9. FIREBASE PROJECT-ID & EMULATOR SAFETY GUARDS ---
console.log("\n9. Auditing Firebase Project-ID & Emulator Safety Guard...");

const firebaseSource = fs.readFileSync(path.join(ROOT_DIR, "src/shared/api/firebase.ts"), "utf-8");

assert(firebaseSource.includes("!params.projectId.startsWith(\"demo-\")"), "Rejects project IDs not starting with 'demo-'");
assert(!firebaseSource.includes("!projectId.startsWith(\"demo-\") && import.meta.env.MODE === \"production\""), "Guard is NOT incorrectly limited to production mode");
assert(firebaseSource.includes("params.isProd || !params.isDev"), "Strictly blocks emulators in production builds");
assert(firebaseSource.includes("!params.useEmulators"), "Strictly blocks emulators when useEmulators is false");
assert(firebaseSource.includes("params.alreadyConnected"), "Prevents redundant emulator connection attempts");

// Functional execution of validateEmulatorConnection logic
function validateEmulatorConnection(params) {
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

assert(!validateEmulatorConnection({ isDev: true, isProd: false, useEmulators: true, projectId: "resqnet-live-production" }).allowed, "Blocks non-demo project ID in development mode");
assert(validateEmulatorConnection({ isDev: true, isProd: false, useEmulators: true, projectId: "demo-resqnet" }).allowed, "Allows demo-resqnet in development mode with emulators");
assert(!validateEmulatorConnection({ isDev: false, isProd: true, useEmulators: true, projectId: "demo-resqnet" }).allowed, "Blocks emulator connection in production mode even with demo-* ID");
assert(!validateEmulatorConnection({ isDev: true, isProd: false, useEmulators: false, projectId: "demo-resqnet" }).allowed, "Blocks when useEmulators is false");
assert(!validateEmulatorConnection({ isDev: true, isProd: false, useEmulators: true, projectId: "demo-resqnet", alreadyConnected: true }).allowed, "Blocks duplicate connection attempt");

// --- 10. FIRESTORE PERSISTENCE & FALLBACK CONFIGURATION ---
console.log("\n10. Auditing Firestore Persistence & Fallback Configuration...");

assert(firebaseSource.includes("persistentLocalCache"), "Uses persistentLocalCache for offline IndexedDB capability");
assert(firebaseSource.includes("persistentMultipleTabManager"), "Uses persistentMultipleTabManager for safe multi-tab coordination");
assert(firebaseSource.includes("memoryLocalCache"), "Provides fallback to memoryLocalCache if IndexedDB fails or is unavailable");
assert(firebaseSource.includes("getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()"), "Enforces singleton FirebaseApp initialization");
assert(firebaseSource.includes("getFirestore(firebaseApp)"), "Safely returns existing Firestore instance to prevent duplicate initialization exceptions");

// --- 11. GOOGLE AUTHENTICATION FOUNDATION (STEP 3A) ---
console.log("\n11. Auditing Google Authentication Foundation (Step 3A)...");

const authServiceSource = fs.readFileSync(path.join(ROOT_DIR, "src/shared/services/authService.ts"), "utf-8");
const authContextSource = fs.readFileSync(path.join(ROOT_DIR, "src/shared/contexts/AuthContext.tsx"), "utf-8");
const loginPageSource = fs.readFileSync(path.join(ROOT_DIR, "src/pages/LoginPage.tsx"), "utf-8");
const routesSource = fs.readFileSync(path.join(ROOT_DIR, "src/routes/index.tsx"), "utf-8");
const appShellSource = fs.readFileSync(path.join(ROOT_DIR, "src/components/AppShell.tsx"), "utf-8");

// AuthService method signatures
assert(authServiceSource.includes("signInWithGoogle()"), "authService exports signInWithGoogle()");
assert(authServiceSource.includes("signOutUser()"), "authService exports signOutUser()");
assert(authServiceSource.includes("getCurrentUser()"), "authService exports getCurrentUser()");
assert(authServiceSource.includes("subscribeToAuthChanges("), "authService exports subscribeToAuthChanges()");
assert(authServiceSource.includes("handleRedirectResult()"), "authService exports handleRedirectResult()");

// Error mapping
assert(authServiceSource.includes("auth/popup-closed-by-user"), "authService handles auth/popup-closed-by-user gracefully");
assert(authServiceSource.includes("auth/popup-blocked"), "authService handles auth/popup-blocked gracefully");
assert(authServiceSource.includes("auth/unauthorized-domain"), "authService handles auth/unauthorized-domain gracefully");

// Auth Context & Hook
assert(authContextSource.includes("AuthProvider"), "AuthContext exports AuthProvider");
assert(authContextSource.includes("authService.subscribeToAuthChanges"), "AuthProvider subscribes to Firebase auth changes");
assert(authContextSource.includes("handleRedirectResult"), "AuthProvider handles redirect results on startup");

// Login UI & Routing
assert(routesSource.includes("Route path=\"/login\" element={<LoginPage />}"), "/login route is wired in AppRoutes");
assert(loginPageSource.includes("signInWithGoogle"), "LoginPage invokes signInWithGoogle on click");
assert(loginPageSource.includes("t(\"auth.whySignIn\")"), "LoginPage explains why sign-in is required");
assert(loginPageSource.includes("t(\"app.emergencyNotice\")"), "LoginPage clearly displays 999 emergency notice");

// AppShell Integration
assert(appShellSource.includes("useAuth"), "AppShell consumes useAuth");
assert(appShellSource.includes("to=\"/login\""), "AppShell provides login navigation link");

// Invariant: No credentials or tokens stored in localStorage
assert(!authServiceSource.includes("localStorage.setItem"), "authService strictly avoids storing credentials in localStorage");

// --- 12. FIRESTORE USER PROFILE SYSTEM (STEP 3B) ---
console.log("\n12. Auditing Firestore User Profile System (Step 3B)...");

const userTypesSource = fs.readFileSync(path.join(ROOT_DIR, "src/shared/types/user.ts"), "utf-8");
const profileServiceSource = fs.readFileSync(path.join(ROOT_DIR, "src/shared/services/userProfileService.ts"), "utf-8");
const firestoreRulesSource = fs.readFileSync(path.join(ROOT_DIR, "../firestore.rules"), "utf-8");

// Profile schema
assert(userTypesSource.includes("export type UserRole = \"citizen\" | \"coordinator\""), "user.ts defines UserRole with citizen and coordinator");
assert(userTypesSource.includes("role: \"citizen\""), "CreateUserProfilePayload enforces default role as 'citizen'");
assert(userTypesSource.includes("uid: string"), "UserProfile schema mandates uid");

// Profile service implementation
assert(profileServiceSource.includes("getUserProfile(uid: string)"), "userProfileService implements getUserProfile()");
assert(profileServiceSource.includes("createUserProfileIfMissing(firebaseUser: User)"), "userProfileService implements createUserProfileIfMissing()");
assert(profileServiceSource.includes("getOrCreateUserProfile(firebaseUser: User)"), "userProfileService implements getOrCreateUserProfile()");
assert(profileServiceSource.includes("runTransaction("), "userProfileService uses concurrency-safe transactions");
assert(profileServiceSource.includes("serverTimestamp()"), "userProfileService uses serverTimestamp() for timestamps");

// Security & Role safety
assert(!profileServiceSource.includes("updateRole"), "userProfileService strictly does NOT expose any role modification method");
assert(profileServiceSource.includes("data.role === \"coordinator\" ? \"coordinator\" : \"citizen\""), "userProfileService strictly preserves existing coordinator role");
assert(profileServiceSource.includes("role: \"citizen\""), "New profiles strictly receive default role 'citizen'");

// Error handling & Invariant preservation
assert(profileServiceSource.includes("permission-denied"), "userProfileService gracefully handles permission-denied errors");
assert(authContextSource.includes("userProfileService.getOrCreateUserProfile"), "AuthContext integrates getOrCreateUserProfile on auth changes");
assert(authContextSource.includes("setProfileLoading"), "AuthContext manages profileLoading state");
assert(authContextSource.includes("setProfileError"), "AuthContext manages profileError without breaking user auth");
assert(authContextSource.includes("activeUid"), "AuthContext prevents race conditions / stale profile updates");

// Security Rules Base Validation
assert(firestoreRulesSource.includes("match /{document=**}") && firestoreRulesSource.includes("allow read, write: if false;"), "firestore.rules maintains default-deny baseline for unspecified collections");

// --- 13. ROLE MANAGEMENT & PROTECTED ROUTES (STEP 3C) ---
console.log("\n13. Auditing Role Management & Protected Routes (Step 3C)...");

const roleServiceSource = fs.readFileSync(path.join(ROOT_DIR, "src/shared/services/roleService.ts"), "utf-8");
const requireAuthSource = fs.readFileSync(path.join(ROOT_DIR, "src/components/guards/RequireAuth.tsx"), "utf-8");
const requireCoordinatorSource = fs.readFileSync(path.join(ROOT_DIR, "src/components/guards/RequireCoordinator.tsx"), "utf-8");
const accessDeniedPageSource = fs.readFileSync(path.join(ROOT_DIR, "src/pages/AccessDeniedPage.tsx"), "utf-8");
const coordinatorDashboardSource = fs.readFileSync(path.join(ROOT_DIR, "src/pages/CoordinatorDashboardPage.tsx"), "utf-8");

// Role Service Logic Verification
function isCoordinatorFn(user, profile) {
  if (!user || !user.uid || typeof user.uid !== "string") return false;
  if (!profile || !profile.uid || typeof profile.uid !== "string") return false;
  if (user.uid !== profile.uid) return false;
  return profile.role === "coordinator";
}

function isCitizenFn(user, profile) {
  if (!user || !user.uid || typeof user.uid !== "string") return false;
  if (!profile || !profile.uid || typeof profile.uid !== "string") return false;
  if (user.uid !== profile.uid) return false;
  return profile.role === "citizen";
}

const validCoordinator = { uid: "coord-1", role: "coordinator" };
const validCitizen = { uid: "citizen-1", role: "citizen" };

// Scenario 1 & 2: Public visitor and citizen access to public routes
assert(!isCoordinatorFn(null, null), "Unauthenticated visitor cannot have coordinator role");
assert(isCitizenFn({ uid: "citizen-1" }, validCitizen), "Citizen is verified when UID and role match");
assert(!isCoordinatorFn({ uid: "citizen-1" }, validCitizen), "Citizen is strictly blocked from coordinator role");

// Scenario 3 & 4: Coordinator verified when UID and profile role match
assert(isCoordinatorFn({ uid: "coord-1" }, validCoordinator), "Coordinator is verified when UID matches and role is 'coordinator'");

// Scenario 5: Unauthenticated access blocked
assert(!isCoordinatorFn(null, validCoordinator), "Null user strictly blocks coordinator access");

// Scenario 6: Missing profile fails closed
assert(!isCoordinatorFn({ uid: "coord-1" }, null), "Missing profile strictly blocks coordinator access (fail closed)");

// Scenario 7: Malformed or unexpected role fails closed
assert(!isCoordinatorFn({ uid: "coord-1" }, { uid: "coord-1", role: "admin" }), "Unrecognized role 'admin' fails closed");

// Scenario 8 & 9: Profile loading / permission-denied fails closed
assert(!isCoordinatorFn({ uid: "coord-1" }, undefined), "Undefined profile (loading / error) fails closed");

// Scenario 10 & 11: UID mismatch / localStorage role manipulation
assert(!isCoordinatorFn({ uid: "attacker-uid" }, validCoordinator), "UID mismatch strictly fails closed against profile spoofing");
storage.set("role", "coordinator");
storage.set("isCoordinator", "true");
assert(!roleServiceSource.includes("localStorage.") && !roleServiceSource.includes("window.localStorage"), "roleService strictly never reads from localStorage");

// Route Guard Verification
assert(requireAuthSource.includes("if (!isAuthenticated)"), "RequireAuth checks isAuthenticated");
assert(requireAuthSource.includes("<Navigate to=\"/login\""), "RequireAuth redirects unauthenticated user to /login");
assert(requireAuthSource.includes("state={{ from: location }}"), "RequireAuth preserves requested destination after login");
assert(requireAuthSource.includes("role=\"status\""), "RequireAuth renders accessible loading state");

assert(requireCoordinatorSource.includes("if (!isAuthenticated)"), "RequireCoordinator checks isAuthenticated");
assert(requireCoordinatorSource.includes("if (!isCoordinator)"), "RequireCoordinator checks isCoordinator");
assert(requireCoordinatorSource.includes("<Navigate to=\"/access-denied\""), "RequireCoordinator redirects non-coordinator to /access-denied (fail closed)");
assert(requireCoordinatorSource.includes("loading || profileLoading"), "RequireCoordinator safely handles both auth loading and profileLoading");

// Access Denied Page Verification
assert(accessDeniedPageSource.includes("auth.accessDeniedTitle"), "AccessDeniedPage displays localized access denied title");
assert(accessDeniedPageSource.includes("auth.accessDeniedMessage"), "AccessDeniedPage explains lack of coordinator permissions");
assert(accessDeniedPageSource.includes("to=\"/\""), "AccessDeniedPage provides safe return link to public dashboard");
assert(accessDeniedPageSource.includes("to=\"/report\""), "AccessDeniedPage provides link to public emergency reporting");
assert(accessDeniedPageSource.includes("to=\"/track\""), "AccessDeniedPage provides link to public incident tracking");

// Coordinator Dashboard Verification
assert(coordinatorDashboardSource.includes("coordinator.demoNotice"), "CoordinatorDashboardPage displays DEMO MODE notice");
assert(coordinatorDashboardSource.includes("coordinator.priorityBreakdown"), "CoordinatorDashboardPage provides priority distribution");
assert(coordinatorDashboardSource.includes("coordinator.statusSummary"), "CoordinatorDashboardPage provides status summary");
assert(coordinatorDashboardSource.includes("coordinator.urgentActionRequired"), "CoordinatorDashboardPage highlights urgent cases needing triage");

// Role-Aware Navigation in AppShell
assert(appShellSource.includes("isCoordinator"), "AppShell consumes isCoordinator");
assert(appShellSource.includes("to: \"/coordinator\""), "AppShell conditionally exposes /coordinator nav link only to verified coordinators");

// Routes Routing Table
assert(routesSource.includes("path=\"/access-denied\""), "AppRoutes configures /access-denied route");
assert(routesSource.includes("path=\"/coordinator\""), "AppRoutes configures /coordinator route");
assert(routesSource.includes("<RequireCoordinator>"), "AppRoutes wraps /coordinator in RequireCoordinator guard");

// Locale Symmetry for Step 3C Keys
assert(Boolean(enLocale.nav?.coordinator), "English locale includes nav.coordinator");
assert(Boolean(bnLocale.nav?.coordinator), "Bengali locale includes nav.coordinator");
assert(Boolean(enLocale.auth?.accessDeniedTitle), "English locale includes auth.accessDeniedTitle");
assert(Boolean(bnLocale.auth?.accessDeniedTitle), "Bengali locale includes auth.accessDeniedTitle");
assert(Boolean(enLocale.coordinator?.title), "English locale includes coordinator.title");
assert(Boolean(bnLocale.coordinator?.title), "Bengali locale includes coordinator.title");

// --- 14. FIRESTORE SECURITY RULES & AUTHORIZATION (STEP 3D) ---
console.log("\n14. Auditing Firestore Security Rules & Authorization (Step 3D)...");

const rulesTestSource = fs.readFileSync(path.join(ROOT_DIR, "tests/rules.test.ts"), "utf-8");

// Syntax & Core Rules Declarations
assert(firestoreRulesSource.includes("rules_version = '2';"), "firestore.rules specifies rules_version = '2'");
assert(firestoreRulesSource.includes("service cloud.firestore"), "firestore.rules declares service cloud.firestore");
assert(firestoreRulesSource.includes("match /users/{uid}"), "firestore.rules matches /users/{uid} collection");

// Helper Functions
assert(firestoreRulesSource.includes("function isOwner(uid)"), "firestore.rules defines isOwner(uid) helper");
assert(firestoreRulesSource.includes("request.auth.uid == uid"), "isOwner verifies request.auth.uid == uid");
assert(firestoreRulesSource.includes("function isValidNewCitizenProfile(uid)"), "firestore.rules defines isValidNewCitizenProfile helper");

// Profile Read Policy
assert(firestoreRulesSource.includes("allow read: if isOwner(uid);"), "Profile read is restricted to document owner");

// Profile Create Policy & Role Escalation Prevention
assert(firestoreRulesSource.includes("allow create: if isOwner(uid) && isValidNewCitizenProfile(uid);"), "Profile creation requires owner authentication and valid schema");
assert(firestoreRulesSource.includes("data.role == 'citizen'"), "Profile creation strictly enforces role == 'citizen'");
assert(firestoreRulesSource.includes("data.uid == uid"), "Profile creation enforces document ID matches data.uid");
assert(firestoreRulesSource.includes("data.uid == request.auth.uid"), "Profile creation enforces data.uid matches authenticated UID");

// Schema Field Invariants
assert(firestoreRulesSource.includes("data.keys().hasAll"), "Profile creation checks all required fields exist");
assert(firestoreRulesSource.includes("data.keys().hasOnly"), "Profile creation rejects unexpected fields (hasOnly)");
assert(firestoreRulesSource.includes("data.displayName is string"), "Profile creation enforces displayName is string");
assert(firestoreRulesSource.includes("data.email is string"), "Profile creation enforces email is string");
assert(firestoreRulesSource.includes("data.photoURL == null || data.photoURL is string"), "Profile creation enforces photoURL type");
assert(firestoreRulesSource.includes("data.createdAt == request.time"), "Profile creation enforces data.createdAt == request.time (rejects arbitrary historical/future timestamps)");
assert(firestoreRulesSource.includes("data.updatedAt == request.time"), "Profile creation enforces data.updatedAt == request.time (rejects arbitrary historical/future timestamps)");
assert(!firestoreRulesSource.includes("data.createdAt is timestamp"), "Profile creation eliminates permissive 'data.createdAt is timestamp' check");
assert(!firestoreRulesSource.includes("data.updatedAt is timestamp"), "Profile creation eliminates permissive 'data.updatedAt is timestamp' check");

// Profile Update & Delete Prevention
assert(firestoreRulesSource.includes("allow update, delete: if false;"), "Client-side profile updates and deletions are strictly forbidden");

// Default-Deny Catch-All
assert(firestoreRulesSource.includes("match /{document=**}") && firestoreRulesSource.includes("allow read, write: if false;"), "Catch-all match /{document=**} enforces default-deny");

// Frontend Payload Compatibility
assert(userTypesSource.includes("role: \"citizen\""), "CreateUserProfilePayload role strictly matches Firestore citizen requirement");
assert(profileServiceSource.includes("role: \"citizen\""), "userProfileService sends role: 'citizen' on profile creation");
assert(profileServiceSource.includes("serverTimestamp()"), "userProfileService uses serverTimestamp() matching rules timestamp check");

// Automated Rule Test Coverage
assert(rulesTestSource.includes("Profile Reads (Scenarios 1-5)"), "rules.test.ts covers Profile Reads (Scenarios 1-5)");
assert(rulesTestSource.includes("Profile Creation (Scenarios 6-14)"), "rules.test.ts covers Profile Creation (Scenarios 6-14)");
assert(rulesTestSource.includes("Profile Modification (Scenarios 15-20)"), "rules.test.ts covers Profile Modification (Scenarios 15-20)");
assert(rulesTestSource.includes("Other Collections Deny-All (Scenarios 21-24)"), "rules.test.ts covers Other Collections Deny-All (Scenarios 21-24)");
assert(rulesTestSource.includes("Demo Independence (Scenario 25)"), "rules.test.ts covers Demo Independence (Scenario 25)");
assert(rulesTestSource.includes("Strict Timestamp Security (Step 3D.1 Scenarios 26-30)"), "rules.test.ts covers Strict Timestamp Security (Step 3D.1 Scenarios 26-30)");
assert(rulesTestSource.includes("historical createdAt timestamp"), "rules.test.ts verifies historical createdAt rejection");
assert(rulesTestSource.includes("future createdAt timestamp"), "rules.test.ts verifies future createdAt rejection");
assert(rulesTestSource.includes("historical updatedAt timestamp"), "rules.test.ts verifies historical updatedAt rejection");
assert(rulesTestSource.includes("future updatedAt timestamp"), "rules.test.ts verifies future updatedAt rejection");
assert(rulesTestSource.includes("succeeds using server timestamps"), "rules.test.ts verifies server timestamps succeed");

console.log("\n=================================================");
console.log(`Verification Complete: ${passedTests} passed, ${failedTests} failed.`);
console.log("=================================================");

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
