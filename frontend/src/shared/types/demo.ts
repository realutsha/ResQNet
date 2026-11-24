export type CaseStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "VERIFIED"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "REJECTED";

export type PriorityLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type DisasterCategory =
  | "flood"
  | "cyclone"
  | "landslide"
  | "fire"
  | "building_collapse"
  | "medical"
  | "other";

export interface StatusHistoryEntry {
  status: CaseStatus;
  timestamp: string;
  note?: string;
}

export interface EmergencyCase {
  id: string;
  trackingId: string;
  reporterName: string;
  contactNumber: string;
  category: DisasterCategory;
  description: string;
  locationName: string;
  latitude: number;
  longitude: number;
  peopleAffected: number;
  priority: PriorityLevel;
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  isDemo: true;
  statusHistory: StatusHistoryEntry[];
}

export type ResourceType =
  | "boat"
  | "ambulance"
  | "medical_team"
  | "relief_supplies"
  | "rescue_team";

export type ResourceStatus = "AVAILABLE" | "ASSIGNED" | "MAINTENANCE";

export interface DemoResource {
  id: string;
  name: string;
  type: ResourceType;
  location: string;
  status: ResourceStatus;
  capacity: string;
  contactPerson: string;
  lastUpdated: string;
  isDemo: true;
}

export interface CreateCaseInput {
  reporterName: string;
  contactNumber: string;
  category: DisasterCategory;
  description: string;
  locationName: string;
  latitude?: number;
  longitude?: number;
  peopleAffected: number;
  priority?: PriorityLevel;
}
