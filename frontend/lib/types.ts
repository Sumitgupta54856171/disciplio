export type MissionStatus = "OFFERED" | "ACCEPTED" | "COMPLETED" | "FAILED" | "MISSED" | "CANCELLED";

export interface Profile {
  id: string;
  username: string;
  name: string;
  email: string;
  bio: string | null;
  country: string | null;
  timezone: string;
  avatarUrl: string | null;
  honestyScore: number;
  disciplineScore: number;
  xp: number;
  level: number;
  streak: number;
  longestStreak: number;
  consistency: number | null;
  weeklyRank: number | null;
}

export interface Stats {
  rankingSlotsUsed: number;
  rankingSlotsLimit: number;
  todayCompleted: number;
  weeklyScore: number;
  focusMinutesToday: number;
  focusMinutesWeek: number;
}

export interface Mission {
  id: string;
  title: string;
  description: string | null;
  category: string;
  source: "PLATFORM" | "AI" | "PERSONAL";
  status: MissionStatus;
  plannedMinutes: number;
  dueAt: string;
  acceptedAt: string | null;
  expectedOutcome: string | null;
  checklist: string[];
  rankingEligible: boolean;
  rankingSlot: number | null;
  localDate: string | null;
  difficulty: "Gentle" | "Steady" | "Deep";
  reflection: string | null;
}

export interface Honesty {
  score: number;
  threshold: number;
  events: Array<{
    id: string;
    delta: number;
    balanceAfter: number;
    reason: string;
    createdAt: string;
    policyVersion: string;
    taskId: string | null;
  }>;
}

export interface Leaderboard {
  weekStart: string;
  weekEnd: string;
  finalized: boolean;
  entries: Array<{
    rank: number | null;
    userId: string;
    username: string;
    name: string;
    country: string | null;
    score: number;
    completedCount: number;
    focusMinutes: number;
    isCurrentUser: boolean;
  }>;
}

export interface PlacementBadge {
  id: string;
  code: string;
  name: string;
  rank: number;
  description: string;
  unlocked: boolean;
  earnedAt?: string;
  weekStart?: string;
}

export interface AchievementBadge {
  id: string;
  code: string;
  name: string;
  description: string;
  unlocked: boolean;
  earnedAt?: string;
}

export interface Badges {
  placementCount: number;
  placement: PlacementBadge[];
  achievements: AchievementBadge[];
}

export interface HallOfFame {
  year: number;
  entries: Array<{
    rank: number;
    userId: string;
    username: string;
    name: string;
    badgeCount: number;
    rankOneCount: number;
    isCurrentUser: boolean;
  }>;
}

export interface FocusSession {
  id: string;
  missionId: string | null;
  mode: string;
  status: "ACTIVE" | "PAUSED" | "COMPLETED";
  plannedMinutes: number;
  activeSeconds: number;
  startedAt: string;
  endedAt: string | null;
}

export interface Comment { id: string; author: string; body: string; createdAt: string }
export interface Post {
  id: string;
  author: { username: string; name: string };
  body: string;
  createdAt: string;
  likes: number;
  comments: Comment[];
  likedByMe: boolean;
  visibility: string;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  category: string;
  startsAt: string;
  endsAt: string;
  durationLabel: string;
  progress: number;
  joined: boolean;
  rules: string[];
  participants: number;
}

export interface AppNotification { id: string; type: string; title: string; body: string; createdAt: string; read: boolean; href: string | null }

export interface Settings {
  theme: "light" | "dark";
  language: string;
  timezone: string;
  emailReminders: boolean;
  deadlineReminders: boolean;
  weeklyDigest: boolean;
  publicProfile: boolean;
  showStats: boolean;
  aiConsent: boolean;
  financialConsent: boolean;
}

export interface Bootstrap {
  profile: Profile;
  stats: Stats;
  missions: Mission[];
  honesty: Honesty;
  leaderboard: Leaderboard;
  badges: Badges;
  hallOfFame: HallOfFame;
  focusSessions: FocusSession[];
  posts: Post[];
  challenges: Challenge[];
  notifications: AppNotification[];
  settings: Settings;
}

export interface AuthSession { profile: Profile; settings: Settings }
export interface RegistrationResult { user: Profile; verificationRequired: boolean }

export interface PublicProfileResponse {
  profile: {
    id: string;
    username: string;
    name: string;
    bio: string | null;
    country: string | null;
    avatarUrl: string | null;
  };
  stats: {
    honestyScore: number;
    disciplineScore: number;
    xp: number;
    level: number;
    streak: number;
    longestStreak: number;
    consistency: number | null;
    weeklyRank: number | null;
  } | null;
  badges: Array<{ code: string; name: string; earnedAt: string; weekStart: string | null; rank?: number }>;
  posts: Post[];
}

export interface BillingPayment {
  id: string;
  status: string;
  amount?: number;
  amountCents?: number;
  amountMinor?: number;
  currency?: string;
  type?: string;
  createdAt?: string;
  description?: string;
}

export interface BillingOverview {
  financialConsent: boolean;
  consentVersion?: string | null;
  penaltyConsentAt?: string | null;
  consentRevokedAt?: string | null;
  penaltyCandidatesEnabled?: boolean;
  chargingEnabled?: boolean;
  financialModeEnabled?: boolean;
  enabled?: boolean;
  status?: string;
  message?: string;
  featureDisabled?: { charging?: boolean; subscriptions?: boolean; reason?: string };
  payments?: BillingPayment[];
  charges?: BillingPayment[];
  subscriptions?: Array<{ id: string; status: string; planCode?: string; periodEnd?: string | null; createdAt?: string }>;
}

export interface AdminUser {
  id: string;
  username?: string;
  name?: string;
  email?: string;
  status?: string;
  role?: string;
  createdAt?: string;
  profile?: { username?: string; name?: string; country?: string | null } | null;
}

export interface AdminCase {
  id: string;
  kind?: string;
  type?: string;
  subject?: string;
  title?: string;
  summary?: string;
  reason?: string;
  details?: string;
  status?: string;
  createdAt?: string;
}

export interface AdminAuditEntry {
  id?: string;
  action?: string;
  message?: string;
  actor?: string;
  createdAt?: string;
  details?: unknown;
  actorId?: string;
  entityType?: string;
  entityId?: string;
}

export interface AdminFeatureFlag { id?: string; key: string; value: unknown; version?: number }

export interface AdminOverview {
  users: AdminUser[];
  reports: AdminCase[];
  appeals: AdminCase[];
  audit: AdminAuditEntry[];
  featureFlags: AdminFeatureFlag[] | Record<string, boolean>;
  pendingReviewCount: number;
}
