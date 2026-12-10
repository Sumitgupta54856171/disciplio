export type MissionSource = "PLATFORM" | "AI" | "PERSONAL";
export type MissionStatus = "OFFERED" | "ACCEPTED" | "COMPLETED" | "FAILED" | "MISSED" | "CANCELLED";
export type MissionDifficulty = "Gentle" | "Steady" | "Deep";
export type MissionOutcome = "COMPLETED" | "FAILED";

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
  rankingSlotsLimit: 5;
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
  source: MissionSource;
  status: MissionStatus;
  plannedMinutes: number;
  dueAt: string;
  acceptedAt: string | null;
  expectedOutcome: string | null;
  checklist: string[];
  rankingEligible: boolean;
  rankingSlot: number | null;
  localDate: string | null;
  difficulty: MissionDifficulty;
  reflection: string | null;
}

export interface HonestyEvent {
  id: string;
  delta: number;
  balanceAfter: number;
  reason: string;
  createdAt: string;
  policyVersion: string;
  taskId: string | null;
}

export interface LeaderboardEntry {
  rank: number | null;
  userId: string;
  username: string;
  name: string;
  country: string | null;
  score: number;
  completedCount: number;
  focusMinutes: number;
  isCurrentUser: boolean;
}

export interface Leaderboard {
  weekStart: string;
  weekEnd: string;
  finalized: boolean;
  entries: LeaderboardEntry[];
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

export interface HallOfFameEntry {
  rank: number;
  userId: string;
  username: string;
  name: string;
  badgeCount: number;
  rankOneCount: number;
  isCurrentUser: boolean;
}

export interface HallOfFame {
  year: number;
  entries: HallOfFameEntry[];
}

export type FocusStatus = "ACTIVE" | "PAUSED" | "COMPLETED";
export interface FocusSession {
  id: string;
  missionId: string | null;
  mode: string;
  status: FocusStatus;
  plannedMinutes: number;
  activeSeconds: number;
  startedAt: string;
  endedAt: string | null;
}

export interface PostComment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}
export interface Post {
  id: string;
  author: { username: string; name: string };
  body: string;
  createdAt: string;
  likes: number;
  comments: PostComment[];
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

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  href: string | null;
}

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
  honesty: { score: number; threshold: 700; events: HonestyEvent[] };
  leaderboard: Leaderboard;
  badges: Badges;
  hallOfFame: HallOfFame;
  focusSessions: FocusSession[];
  posts: Post[];
  challenges: Challenge[];
  notifications: AppNotification[];
  settings: Settings;
}

export interface CoachReport {
  id: string;
  period: "week" | "month";
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  source: "rules-based";
  aiGenerated: false;
  title: string;
  summary: string;
  metrics: {
    completed: number;
    failed: number;
    missed: number;
    focusMinutes: number;
    honestyScore: number;
    consistency: number | null;
  };
  insights: string[];
  recommendations: string[];
  disclaimer: string;
}
