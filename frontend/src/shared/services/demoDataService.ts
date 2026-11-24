import {
  EmergencyCase,
  DemoResource,
  CreateCaseInput,
  CaseStatus,
  PriorityLevel,
} from "../types/demo";

const CASES_STORAGE_KEY = "resqnet_demo_cases";
const RESOURCES_STORAGE_KEY = "resqnet_demo_resources";

export const SEED_CASES: EmergencyCase[] = [
  {
    id: "case-001",
    trackingId: "RQ-7K3M9X",
    reporterName: "Mohammad Arif",
    contactNumber: "01711223344",
    category: "flood",
    description: "Family of 8 stranded on roof of single-story house. Water level rising fast near Muhuri river embankment.",
    locationName: "Parshuram, Feni",
    latitude: 23.1833,
    longitude: 91.4333,
    peopleAffected: 8,
    priority: "CRITICAL",
    status: "IN_PROGRESS",
    createdAt: "2026-11-17T14:30:00Z",
    updatedAt: "2026-11-17T16:45:00Z",
    isDemo: true,
    statusHistory: [
      { status: "SUBMITTED", timestamp: "2026-11-17T14:30:00Z", note: "Report received via mobile" },
      { status: "UNDER_REVIEW", timestamp: "2026-11-17T14:50:00Z", note: "Triage coordinator assigned" },
      { status: "VERIFIED", timestamp: "2026-11-17T15:15:00Z", note: "Verified via local volunteer phone call" },
      { status: "IN_PROGRESS", timestamp: "2026-11-17T16:45:00Z", note: "Rescue boat Bravo-1 dispatched" },
    ],
  },
  {
    id: "case-002",
    trackingId: "RQ-4D8N2Y",
    reporterName: "Farzana Yasmin",
    contactNumber: "01822334455",
    category: "flood",
    description: "Complete drinking water cutoff in school shelter. 45 people including 12 children need water purification tabs and dry food.",
    locationName: "Companyganj, Sylhet",
    latitude: 25.0833,
    longitude: 91.7500,
    peopleAffected: 45,
    priority: "HIGH",
    status: "VERIFIED",
    createdAt: "2026-11-17T12:00:00Z",
    updatedAt: "2026-11-17T13:20:00Z",
    isDemo: true,
    statusHistory: [
      { status: "SUBMITTED", timestamp: "2026-11-17T12:00:00Z", note: "Submitted by community leader" },
      { status: "UNDER_REVIEW", timestamp: "2026-11-17T12:40:00Z", note: "Reviewing relief stock in Sylhet hub" },
      { status: "VERIFIED", timestamp: "2026-11-17T13:20:00Z", note: "Shelter manager confirmed requirements" },
    ],
  },
  {
    id: "case-003",
    trackingId: "RQ-9P1W6V",
    reporterName: "Abdul Karim",
    contactNumber: "01933445566",
    category: "flood",
    description: "Brahmaputra embankment breached at dawn. 120 villagers displaced to high road with cattle, urgent shelter plastic sheets needed.",
    locationName: "Roumari, Kurigram",
    latitude: 25.6167,
    longitude: 89.8500,
    peopleAffected: 120,
    priority: "CRITICAL",
    status: "UNDER_REVIEW",
    createdAt: "2026-11-17T16:10:00Z",
    updatedAt: "2026-11-17T16:30:00Z",
    isDemo: true,
    statusHistory: [
      { status: "SUBMITTED", timestamp: "2026-11-17T16:10:00Z", note: "Urgent SMS hotline intake" },
      { status: "UNDER_REVIEW", timestamp: "2026-11-17T16:30:00Z", note: "Cross-checking with Kurigram flood control cell" },
    ],
  },
  {
    id: "case-004",
    trackingId: "RQ-3B5E8K",
    reporterName: "Tanvir Ahmed",
    contactNumber: "01644556677",
    category: "fire",
    description: "Garment storage warehouse electrical fire. Fire brigade arrived, building evacuated, 3 workers received first aid treatment.",
    locationName: "Mirpur 11, Dhaka",
    latitude: 23.8223,
    longitude: 90.3654,
    peopleAffected: 15,
    priority: "MEDIUM",
    status: "RESOLVED",
    createdAt: "2026-11-17T09:15:00Z",
    updatedAt: "2026-11-17T11:45:00Z",
    isDemo: true,
    statusHistory: [
      { status: "SUBMITTED", timestamp: "2026-11-17T09:15:00Z", note: "Incident reported" },
      { status: "VERIFIED", timestamp: "2026-11-17T09:30:00Z", note: "Confirmed with local fire station" },
      { status: "IN_PROGRESS", timestamp: "2026-11-17T10:00:00Z", note: "Medical first aid unit on site" },
      { status: "RESOLVED", timestamp: "2026-11-17T11:45:00Z", note: "Fire extinguished, all workers accounted for" },
    ],
  },
  {
    id: "case-005",
    trackingId: "RQ-6H9Q2L",
    reporterName: "Shorab Hossain",
    contactNumber: "01555667788",
    category: "landslide",
    description: "Hillside slope cracked after 48 hours of continuous monsoon downpour. 28 residents at bottom of hill require immediate transport to shelter.",
    locationName: "Sitakunda, Chittagong",
    latitude: 22.6163,
    longitude: 91.6606,
    peopleAffected: 28,
    priority: "HIGH",
    status: "IN_PROGRESS",
    createdAt: "2026-11-17T13:40:00Z",
    updatedAt: "2026-11-17T15:50:00Z",
    isDemo: true,
    statusHistory: [
      { status: "SUBMITTED", timestamp: "2026-11-17T13:40:00Z", note: "Village committee alert" },
      { status: "VERIFIED", timestamp: "2026-11-17T14:10:00Z", note: "Upazila emergency team confirmed crack risk" },
      { status: "IN_PROGRESS", timestamp: "2026-11-17T15:50:00Z", note: "Evacuation bus team deployed" },
    ],
  },
  {
    id: "case-006",
    trackingId: "RQ-8M4T7J",
    reporterName: "Nurul Huda",
    contactNumber: "01788990011",
    category: "medical",
    description: "Haor flood isolation. Pregnant woman in labor and two elderly patients require urgent boat evacuation to Tahirpur Upazila Health Complex.",
    locationName: "Tahirpur, Sunamganj",
    latitude: 25.0931,
    longitude: 91.1784,
    peopleAffected: 3,
    priority: "CRITICAL",
    status: "VERIFIED",
    createdAt: "2026-11-17T15:00:00Z",
    updatedAt: "2026-11-17T15:45:00Z",
    isDemo: true,
    statusHistory: [
      { status: "SUBMITTED", timestamp: "2026-11-17T15:00:00Z", note: "Direct distress call" },
      { status: "VERIFIED", timestamp: "2026-11-17T15:45:00Z", note: "Health worker confirmed medical urgency" },
    ],
  },
  {
    id: "case-007",
    trackingId: "RQ-2V5X8P",
    reporterName: "Jashim Uddin",
    contactNumber: "01899001122",
    category: "cyclone",
    description: "Coastal surge warning Signal 7. 60 coastal families require early evacuation assistance to cyclone shelter with dry provisions.",
    locationName: "Teknaf, Cox's Bazar",
    latitude: 20.8631,
    longitude: 92.2982,
    peopleAffected: 240,
    priority: "MEDIUM",
    status: "SUBMITTED",
    createdAt: "2026-11-17T16:50:00Z",
    updatedAt: "2026-11-17T16:50:00Z",
    isDemo: true,
    statusHistory: [
      { status: "SUBMITTED", timestamp: "2026-11-17T16:50:00Z", note: "Early warning submission" },
    ],
  },
];

export const SEED_RESOURCES: DemoResource[] = [
  {
    id: "res-001",
    name: "Speedboat Bravo-1 (Engine Rescue Boat)",
    type: "boat",
    location: "Companyganj Hub, Sylhet",
    status: "AVAILABLE",
    capacity: "12 persons / 800 kg",
    contactPerson: "Kabir Hossain (01710001111)",
    lastUpdated: "2026-11-17T15:30:00Z",
    isDemo: true,
  },
  {
    id: "res-002",
    name: "Heavy Evacuation Trawler T-2",
    type: "boat",
    location: "Parshuram Ghat, Feni",
    status: "ASSIGNED",
    capacity: "35 persons",
    contactPerson: "Rafiqul Islam (01820002222)",
    lastUpdated: "2026-11-17T16:45:00Z",
    isDemo: true,
  },
  {
    id: "res-003",
    name: "Red Crescent Emergency Ambulance Unit 4",
    type: "ambulance",
    location: "Sitakunda Point, Chittagong",
    status: "AVAILABLE",
    capacity: "3 patients (1 ICU-ready)",
    contactPerson: "Dr. Farhana (01930003333)",
    lastUpdated: "2026-11-17T16:00:00Z",
    isDemo: true,
  },
  {
    id: "res-004",
    name: "Water Purification & Dry Ration Stock 500",
    type: "relief_supplies",
    location: "DC Office Warehouse, Kurigram",
    status: "AVAILABLE",
    capacity: "500 family kits (7 days)",
    contactPerson: "Tariqul Alam (01640004444)",
    lastUpdated: "2026-11-17T14:15:00Z",
    isDemo: true,
  },
  {
    id: "res-005",
    name: "Volunteer Rescue Swimmer Squad Delta",
    type: "rescue_team",
    location: "Tahirpur Base, Sunamganj",
    status: "ASSIGNED",
    capacity: "8 certified divers + gear",
    contactPerson: "Asif Mahmud (01550005555)",
    lastUpdated: "2026-11-17T15:50:00Z",
    isDemo: true,
  },
  {
    id: "res-006",
    name: "Mobile Rapid Medical Response Team 2",
    type: "medical_team",
    location: "Mirpur Station, Dhaka",
    status: "AVAILABLE",
    capacity: "2 doctors + 4 paramedics",
    contactPerson: "Dr. Nazmul (01760006666)",
    lastUpdated: "2026-11-17T12:00:00Z",
    isDemo: true,
  },
];

export function generateTrackingId(): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `RQ-${code}`;
}

export const demoDataService = {
  isDemoMode(): boolean {
    return true;
  },

  getCases(): EmergencyCase[] {
    try {
      const stored = localStorage.getItem(CASES_STORAGE_KEY);
      if (!stored) {
        this.resetDemoData();
        return [...SEED_CASES];
      }
      const parsed = JSON.parse(stored) as EmergencyCase[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        this.resetDemoData();
        return [...SEED_CASES];
      }
      return parsed;
    } catch {
      this.resetDemoData();
      return [...SEED_CASES];
    }
  },

  getCaseById(id: string): EmergencyCase | undefined {
    const cases = this.getCases();
    return cases.find((c) => c.id === id);
  },

  getCaseByTrackingId(trackingId: string): EmergencyCase | undefined {
    const cleanId = trackingId.trim().toUpperCase();
    const cases = this.getCases();
    return cases.find((c) => c.trackingId.toUpperCase() === cleanId);
  },

  createCase(input: CreateCaseInput): EmergencyCase {
    const cases = this.getCases();
    const now = new Date().toISOString();
    const newId = `case-${String(cases.length + 1).padStart(3, "0")}`;
    const trackingId = generateTrackingId();

    // Default Bangladesh approximate coords if missing
    const defaultCoords: Record<string, [number, number]> = {
      feni: [23.0159, 91.3976],
      sylhet: [24.8949, 91.8687],
      kurigram: [25.8072, 89.6295],
      dhaka: [23.8103, 90.4125],
      chittagong: [22.3569, 91.7832],
      sunamganj: [25.0658, 91.4073],
      "cox's bazar": [21.4272, 92.0058],
    };

    let lat = input.latitude || 23.6850;
    let lon = input.longitude || 90.3563;

    const locLower = input.locationName.toLowerCase();
    for (const [key, coords] of Object.entries(defaultCoords)) {
      if (locLower.includes(key)) {
        lat = coords[0];
        lon = coords[1];
        break;
      }
    }

    const newCase: EmergencyCase = {
      id: newId,
      trackingId,
      reporterName: input.reporterName.trim() || "Anonymous",
      contactNumber: input.contactNumber.trim(),
      category: input.category,
      description: input.description.trim(),
      locationName: input.locationName.trim(),
      latitude: lat,
      longitude: lon,
      peopleAffected: Number(input.peopleAffected) || 1,
      priority: input.priority || "MEDIUM",
      status: "SUBMITTED",
      createdAt: now,
      updatedAt: now,
      isDemo: true,
      statusHistory: [
        {
          status: "SUBMITTED",
          timestamp: now,
          note: "Report submitted in demo showcase mode",
        },
      ],
    };

    const updated = [newCase, ...cases];
    try {
      localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // In case quota exceeded or private mode
    }

    return newCase;
  },

  updateCaseStatus(
    id: string,
    newStatus: CaseStatus,
    newPriority?: PriorityLevel,
    note?: string
  ): EmergencyCase | undefined {
    const cases = this.getCases();
    const index = cases.findIndex((c) => c.id === id);
    if (index === -1) {
      return undefined;
    }

    const now = new Date().toISOString();
    const targetCase = cases[index];

    const updatedCase: EmergencyCase = {
      ...targetCase,
      status: newStatus,
      priority: newPriority || targetCase.priority,
      updatedAt: now,
      statusHistory: [
        ...targetCase.statusHistory,
        {
          status: newStatus,
          timestamp: now,
          note: note || `Status updated to ${newStatus} in demo ops`,
        },
      ],
    };

    cases[index] = updatedCase;
    try {
      localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(cases));
    } catch {
      // ignore
    }

    return updatedCase;
  },

  getResources(): DemoResource[] {
    try {
      const stored = localStorage.getItem(RESOURCES_STORAGE_KEY);
      if (!stored) {
        localStorage.setItem(RESOURCES_STORAGE_KEY, JSON.stringify(SEED_RESOURCES));
        return [...SEED_RESOURCES];
      }
      const parsed = JSON.parse(stored) as DemoResource[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        localStorage.setItem(RESOURCES_STORAGE_KEY, JSON.stringify(SEED_RESOURCES));
        return [...SEED_RESOURCES];
      }
      return parsed;
    } catch {
      return [...SEED_RESOURCES];
    }
  },

  resetDemoData(): void {
    try {
      localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(SEED_CASES));
      localStorage.setItem(RESOURCES_STORAGE_KEY, JSON.stringify(SEED_RESOURCES));
    } catch {
      // ignore
    }
  },

  getStats(): {
    total: number;
    critical: number;
    inProgress: number;
    resolved: number;
    verified: number;
    underReview: number;
  } {
    const cases = this.getCases();
    return {
      total: cases.length,
      critical: cases.filter((c) => c.priority === "CRITICAL").length,
      inProgress: cases.filter((c) => c.status === "IN_PROGRESS").length,
      resolved: cases.filter((c) => c.status === "RESOLVED").length,
      verified: cases.filter((c) => c.status === "VERIFIED").length,
      underReview: cases.filter((c) => c.status === "UNDER_REVIEW").length,
    };
  },
};
