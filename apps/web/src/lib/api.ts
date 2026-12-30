import axios, { AxiosRequestConfig } from "axios";
import { API_BASE_URL } from "./config";
import { useAuthStore } from "@/store/auth-store";

export type AgeVerificationLevel = "NONE" | "ATTESTED" | "VERIFIED";

export type User = {
  id: string;
  username: string;
  displayName?: string | null;
  email: string;
  avatar?: string | null;
  banner?: string | null;
  bio?: string | null;
  clanTag?: string | null;
  status: "ONLINE" | "IDLE" | "DND" | "OFFLINE";
  premium: boolean;
  premiumTier?: "NONE" | "CORE" | "PLUS" | "ELITE" | "INFINITE";
  corePlusActivatedAt?: string | null;
  corePlusBoostLevel?: number;
  corePlusStreakDays?: number;
  createdAt: string;
  emailVerified?: boolean;
  /** Set while the account is scheduled for deletion (ISO date it happens). */
  deletionScheduledFor?: string | null;
  appRole?: "USER" | "MODERATOR" | "ADMIN" | "EXEC" | "OWNER";
  isAdmin?: boolean;
  ageVerificationLevel?: AgeVerificationLevel;
  hasBirthdate?: boolean;
  onboarded?: boolean;
  currentActivity?: string | null;
  activityDetails?: string | null;
  
  // Creator & Live Status
  isCreator?: boolean;
  isFeatured?: boolean;
  creatorStatus?: "OFFLINE" | "LIVE";
  livePlatform?: string | null;
  liveStreamTitle?: string | null;
  liveStreamUrl?: string | null;
  liveGameCategory?: string | null;
  liveViewerCount?: number;
  liveStartedAt?: string | null;
  
  // Badges
  isStaff?: boolean;
  isRep?: boolean;
  isPartner?: boolean;
  
  // Enhanced Activity
  activityType?: "GAME" | "MUSIC" | "STREAMING" | "SOCIAL" | null;
  activityStatus?: string | null;
  activityMetadata?: any;
  showActivity?: boolean;
  socialLinks?: {
    discord?: string;
    x?: string;
    instagram?: string;
    kick?: string;
    youtube?: string;
    twitch?: string;
  } | null;

  game?: string | null;
  lastSeenAt?: string | null;
  appRank?: number;
  boostRank?: number;
  economyAccounts?: {
    currencyType: string;
    balance: string;
  }[];
};

export type Channel = {
  id: string;
  forgeId: string;
  name: string;
  topic?: string | null;
  type: "TEXT" | "VOICE" | "ANNOUNCEMENT" | "STAGE" | "CATEGORY" | "FORUM";
  position: number;
  /** The CATEGORY this channel is grouped under. */
  parentId?: string | null;
  slowmodeSeconds?: number;
  isPrivate?: boolean;
  allowedRoleIds?: string[];
  allowedUserIds?: string[];
  /** Forum channels: tags posts can be labelled with. */
  forumTags?: string[];
};

/** Channel fields a manager can set on create/update. */
export type ChannelSettings = {
  parentId?: string | null;
  slowmodeSeconds?: number;
  isPrivate?: boolean;
  allowedRoleIds?: string[];
  allowedUserIds?: string[];
  forumTags?: string[];
};

export type Forge = {
  id: string;
  name: string;
  ownerId?: string;
  description?: string | null;
  icon?: string | null;
  banner?: string | null;
  /** Public servers are listed on Discover, where anyone can search for them and join without an invite. */
  isPublic?: boolean;
  inviteCode: string;
  inviteViewCount?: number;
  inviteJoinCount?: number;
  inviteLastViewedAt?: string | null;
  inviteLastJoinedAt?: string | null;
  inviteSources?: InviteSourceStat[];
  createdAt: string;
};

export type ForgeInviteAvailability = {
  inviteCode: string;
  available: boolean;
  reason: "reserved" | "taken" | null;
};

export type InviteSourceStat = {
  id: string;
  source: string;
  viewCount: number;
  joinCount: number;
  lastViewedAt?: string | null;
  lastJoinedAt?: string | null;
};

export type ForgeInviteAnalytics = {
  summary: {
    views: number;
    joins: number;
    conversionRate: number;
    qualityScore: number;
    inviteLastViewedAt?: string | null;
    inviteLastJoinedAt?: string | null;
  };
  topSource: {
    id: string;
    source: string;
    viewCount: number;
    joinCount: number;
    sourceConversionRate: number;
    viewShare: number;
    joinShare: number;
    score: number;
    lastViewedAt?: string | null;
    lastJoinedAt?: string | null;
  } | null;
  underperformingSource: {
    id: string;
    source: string;
    viewCount: number;
    joinCount: number;
    sourceConversionRate: number;
    viewShare: number;
    joinShare: number;
    score: number;
    lastViewedAt?: string | null;
    lastJoinedAt?: string | null;
  } | null;
  sources: Array<{
    id: string;
    source: string;
    viewCount: number;
    joinCount: number;
    sourceConversionRate: number;
    viewShare: number;
    joinShare: number;
    score: number;
    lastViewedAt?: string | null;
    lastJoinedAt?: string | null;
  }>;
  campaignLoop: {
    capturedAt: string;
    generatedAt?: string | null;
    status: "collecting" | "improving" | "needs-attention";
    recommendation: string;
    improvedCount: number;
    stalledCount: number;
    collectingCount: number;
    evaluations: Array<{
      source: string;
      baselineViews: number;
      baselineJoins: number;
      baselineConversionRate: number;
      currentViews: number;
      currentJoins: number;
      currentConversionRate: number;
      deltaViews: number;
      deltaJoins: number;
      deltaConversionRate: number;
      state: "collecting" | "improved" | "stalled";
    }>;
  } | null;
  promotionLoop: {
    capturedAt: string;
    expiresAt: string;
    generatedAt?: string | null;
    status: "collecting" | "profitable" | "mixed" | "needs-pruning";
    recommendation: string;
    keepCount: number;
    holdCount: number;
    killCount: number;
    collectingCount: number;
    evaluations: Array<{
      source: string;
      baselineViews: number;
      baselineJoins: number;
      baselineConversionRate: number;
      currentViews: number;
      currentJoins: number;
      currentConversionRate: number;
      deltaViews: number;
      deltaJoins: number;
      deltaConversionRate: number;
      state: "collecting" | "keep" | "hold" | "kill";
    }>;
  } | null;
};

export type ForgeOnboardingHealth = {
  summary: {
    completedCount: number;
    totalCount: number;
    score: number;
  };
  tasks: Array<{
    id: string;
    label: string;
    description: string;
    completed: boolean;
    value: number;
    target: number;
    action: string;
    recommendedAction: ForgeOnboardingAction | null;
  }>;
  nextAction: string;
};

export type ForgeOnboardingAction =
  | "SEED_CORE_CHANNELS"
  | "CREATE_MODERATOR_ROLE"
  | "ENABLE_STARTER_AUTOMATION"
  | "LAUNCH_SHARE_CAMPAIGNS"
  | "PUBLISH_MEMBER_RECRUITMENT_POST"
  | "OPTIMIZE_CAMPAIGNS"
  | "PROMOTE_WINNING_CAMPAIGNS";

export type PublicForgeInvite = {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  banner?: string | null;
  inviteCode: string;
  createdAt: string;
  memberCount: number;
  inviteSource: string;
  owner: {
    username: string;
  };
};

export type BotApp = {
  id: string;
  name: string;
  description?: string | null;
  avatar?: string | null;
  inviteCode: string;
  isPublic?: boolean;
  intents?: string[];
  ownerId?: string;
  createdAt: string;
};

export type DeveloperOAuthClient = {
  id: string;
  name: string;
  clientId: string;
  redirectUris: string[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DeveloperWebhook = {
  id: string;
  url: string;
  description?: string | null;
  events: string[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BotCommand = {
  id: string;
  forgeId: string;
  installationId: string;
  name: string;
  description?: string | null;
  responseTemplate: string;
  commandPreset: "CUSTOM" | "MODERATION" | "UTILITY" | "ECONOMY";
  requiredPermission: "NONE" | "moderateChat" | "manageChannels" | "manageRoles" | "kickUsers" | "banUsers" | "streamAccess";
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MessageReaction = {
  id: string;
  messageId: string;
  userId: string;
  emoji: string;
  createdAt?: string;
};

export type ChannelWebhook = { id: string; channelId: string; name: string; avatarUrl: string | null; creatorId: string; lastUsedAt: string | null; createdAt: string };

export async function listWebhooks(accessToken: string, forgeId: string) {
  const response = await api.get<{ webhooks: ChannelWebhook[] }>(`/api/forges/${forgeId}/webhooks`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function createWebhook(accessToken: string, csrfToken: string, forgeId: string, payload: { name: string; channelId: string; avatarUrl?: string | null }) {
  const response = await api.post<{ webhook: ChannelWebhook; url: string }>(`/api/forges/${forgeId}/webhooks`, payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function updateWebhook(accessToken: string, csrfToken: string, forgeId: string, webhookId: string, payload: { name?: string; channelId?: string; avatarUrl?: string | null }) {
  const response = await api.patch<{ webhook: ChannelWebhook }>(`/api/forges/${forgeId}/webhooks/${webhookId}`, payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function resetWebhook(accessToken: string, csrfToken: string, forgeId: string, webhookId: string) {
  const response = await api.post<{ url: string }>(`/api/forges/${forgeId}/webhooks/${webhookId}/reset`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function deleteWebhook(accessToken: string, csrfToken: string, forgeId: string, webhookId: string) {
  await api.delete(`/api/forges/${forgeId}/webhooks/${webhookId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export type ForgeEmoji = { id: string; name: string; imageUrl: string; creatorId: string; createdAt: string };

export async function listForgeEmojis(accessToken: string, forgeId: string) {
  const response = await api.get<{ emojis: ForgeEmoji[]; max: number }>(`/api/forges/${forgeId}/emojis`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function addForgeEmoji(accessToken: string, csrfToken: string, forgeId: string, payload: { name: string; imageUrl: string }) {
  const response = await api.post<{ emoji: ForgeEmoji }>(`/api/forges/${forgeId}/emojis`, payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function deleteForgeEmoji(accessToken: string, csrfToken: string, forgeId: string, emojiId: string) {
  await api.delete(`/api/forges/${forgeId}/emojis/${emojiId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export type ForgeSticker = { id: string; name: string; description: string | null; imageUrl: string; creatorId: string; createdAt: string };
export type ForgeSound = { id: string; name: string; emoji: string | null; soundUrl: string; volume: number; creatorId: string; createdAt: string };

export async function listForgeStickers(accessToken: string, forgeId: string) {
  return (await api.get<{ stickers: ForgeSticker[]; max: number }>(`/api/forges/${forgeId}/stickers`, { headers: authHeaders(accessToken) })).data;
}
export async function addForgeSticker(accessToken: string, csrfToken: string, forgeId: string, payload: { name: string; description?: string; imageUrl: string }) {
  return (await api.post<{ sticker: ForgeSticker }>(`/api/forges/${forgeId}/stickers`, payload, { headers: authHeaders(accessToken, csrfToken) })).data;
}
export async function deleteForgeSticker(accessToken: string, csrfToken: string, forgeId: string, stickerId: string) {
  await api.delete(`/api/forges/${forgeId}/stickers/${stickerId}`, { headers: authHeaders(accessToken, csrfToken) });
}
export async function listForgeSounds(accessToken: string, forgeId: string) {
  return (await api.get<{ sounds: ForgeSound[]; max: number }>(`/api/forges/${forgeId}/sounds`, { headers: authHeaders(accessToken) })).data;
}
export async function addForgeSound(accessToken: string, csrfToken: string, forgeId: string, payload: { name: string; emoji?: string; soundUrl: string; volume: number }) {
  return (await api.post<{ sound: ForgeSound }>(`/api/forges/${forgeId}/sounds`, payload, { headers: authHeaders(accessToken, csrfToken) })).data;
}
export async function deleteForgeSound(accessToken: string, csrfToken: string, forgeId: string, soundId: string) {
  await api.delete(`/api/forges/${forgeId}/sounds/${soundId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export type AutoModRule = {
  id: string;
  forgeId: string;
  name: string;
  enabled: boolean;
  type: "KEYWORDS" | "LINKS" | "INVITES" | "MENTION_SPAM";
  keywords: string[];
  allowList: string[];
  mentionLimit: number | null;
  blockMessage: boolean;
  alertModerators: boolean;
  timeoutMinutes: 1 | 5 | 10 | 60 | 1440 | 10080 | null;
  customMessage: string | null;
  exemptRoleIds: string[];
  exemptChannelIds: string[];
  position: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
};
type AutoModInput = Partial<Omit<AutoModRule, "id" | "forgeId" | "position" | "createdById" | "createdAt" | "updatedAt">>;

const autoModFields = ["name", "enabled", "type", "keywords", "allowList", "mentionLimit", "blockMessage", "alertModerators", "timeoutMinutes", "customMessage", "exemptRoleIds", "exemptChannelIds"] as const;
/** Only the fields the server accepts (a rule loaded for editing carries ids and dates too). */
function autoModBody(rule: AutoModInput) {
  return Object.fromEntries(autoModFields.filter((field) => field in rule).map((field) => [field, rule[field]]));
}

export async function listAutoModRules(accessToken: string, forgeId: string) {
  const response = await api.get<{ rules: AutoModRule[] }>(`/api/forges/${forgeId}/automod`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function createAutoModRule(accessToken: string, csrfToken: string, forgeId: string, rule: AutoModInput) {
  const body = autoModBody(rule);
  const response = await api.post<{ rule: AutoModRule }>(`/api/forges/${forgeId}/automod`, body, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function updateAutoModRule(accessToken: string, csrfToken: string, forgeId: string, ruleId: string, rule: AutoModInput) {
  const body = autoModBody(rule);
  const response = await api.patch<{ rule: AutoModRule }>(`/api/forges/${forgeId}/automod/${ruleId}`, body, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function deleteAutoModRule(accessToken: string, csrfToken: string, forgeId: string, ruleId: string) {
  await api.delete(`/api/forges/${forgeId}/automod/${ruleId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export type ThreadSummary = {
  id: string;
  title: string;
  messageCount: number;
  lastMessageAt: string | null;
  archived: boolean;
  creatorId?: string | null;
  starterPostId?: string | null;
  createdAt?: string;
  tags?: string[];
};

/** A thread as listed for a channel (forum cards show who posted and the start of the post). */
export type ThreadListEntry = ThreadSummary & {
  starterMessage?: { content: string; createdAt: string; author: { id: string; username: string; avatar?: string | null } | null } | null;
};

export async function createThread(accessToken: string, csrfToken: string, payload: { messageId: string; title: string }) {
  const response = await api.post<{ thread: ThreadSummary & { channelId: string } }>("/api/threads", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function listThreads(accessToken: string, channelId: string) {
  const response = await api.get<{ threads: ThreadListEntry[] }>(`/api/threads/channel/${channelId}`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function getThread(accessToken: string, threadId: string) {
  const response = await api.get<{ thread: ThreadSummary & { channelId: string; starterMessage: Message | null }; messages: Message[] }>(`/api/threads/${threadId}`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function updateThread(accessToken: string, csrfToken: string, threadId: string, payload: { title?: string; archived?: boolean }) {
  const response = await api.patch<{ thread: ThreadSummary }>(`/api/threads/${threadId}`, payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type MessagePoll = {
  id: string;
  options: Array<{ id: string; text: string }>;
  allowMultiple: boolean;
  endsAt: string;
  closedAt: string | null;
  /** Polls aren't anonymous: who picked what. */
  votes: Array<{ optionId: string; userId: string }>;
};

export type PollDraft = { options: string[]; allowMultiple: boolean; durationHours: number };

export async function votePoll(accessToken: string, csrfToken: string, messageId: string, optionIds: string[]) {
  const response = await api.put<{ message: Message }>(`/api/messages/${messageId}/poll/votes`, { optionIds }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function endPoll(accessToken: string, csrfToken: string, messageId: string) {
  const response = await api.post<{ message: Message }>(`/api/messages/${messageId}/poll/end`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type Message = {
  id: string;
  channelId: string;
  authorId?: string | null;
  botId?: string | null;
  botName?: string | null;
  botAvatar?: string | null;
  content: string;
  attachments?: string[];
  edited: boolean;
  createdAt: string;
  optimistic?: boolean;
  optimisticId?: string;
  replyToId?: string | null;
  pinnedAt?: string | null;
  pinnedById?: string | null;
  /** Set on replies inside a thread. */
  threadId?: string | null;
  /** Set when the message came in through a channel webhook. */
  webhookId?: string | null;
  /** Set on the message a thread was started from. */
  startedThread?: ThreadSummary | null;
  /** A poll; the message content is its question. */
  poll?: MessagePoll | null;
  /** A sticker sent as the message. */
  sticker?: { id: string; name: string; imageUrl: string } | null;
  replyTo?: {
    id: string;
    content: string;
    authorId?: string | null;
    botName?: string | null;
    author?: { id: string; username: string } | null;
  } | null;
  reactions?: MessageReaction[];
  author?: {
    id: string;
    username: string;
    avatar?: string | null;
    premium: boolean;
  };
};

export type Friendship = {
  id: string;
  senderId: string;
  receiverId: string;
  status: "PENDING" | "ACCEPTED" | "BLOCKED";
  sender: Pick<User, "id" | "username" | "avatar" | "status" | "game">;
  receiver: Pick<User, "id" | "username" | "avatar" | "status" | "game">;
};

export type DmParticipant = {
  id: string;
  user: Pick<User, "id" | "username" | "avatar" | "status">;
};

export type DmThread = {
  unreadCount?: number;
  id: string;
  isGroup: boolean;
  name?: string | null;
  participants: DmParticipant[];
  messages?: Array<{
    id: string;
    content: string;
    createdAt: string;
    authorId: string;
  }>;
  createdAt: string;
  updatedAt: string;
};

export type DmMessage = {
  id: string;
  threadId: string;
  authorId: string;
  content: string;
  attachments?: string[];
  edited?: boolean;
  createdAt: string;
  author: {
    id: string;
    username: string;
    avatar?: string | null;
    premium: boolean;
  };
};

export type UserSearchResult = {
  id: string;
  username: string;
  avatar?: string | null;
  status: User["status"];
  premium: boolean;
  clanTag?: string | null;
};

export type CorePlusTelemetry = {
  activeMembers: number;
  upgradesToday: number;
  tierDistribution: {
    CORE: number;
    PLUS: number;
    ELITE: number;
    INFINITE: number;
  };
  avgBoostLevel: number;
  highestBoostLevel: number;
};

export type PaidFeatureCode =
  | "CORE_PLUS"
  | "FORGE_BOOST_PACK"
  | "CREATOR_CAMPAIGN_SLOT"
  | "EVENT_TICKET_PASS"
  | "TEAM_BRANDING_KIT"
  | "ADVANCED_MODERATION_AI";

export type BillingEntitlements = {
  premium: {
    active: boolean;
    tier: User["premiumTier"] | "NONE";
    subscription?: {
      tier: User["premiumTier"];
      interval: "MONTHLY" | "YEARLY";
      status: "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELED" | "EXPIRED";
      currentPeriodEnd?: string | null;
      cancelAtPeriodEnd: boolean;
    } | null;
  };
  entitlements: Array<{
    featureCode: PaidFeatureCode;
    quantity: number;
    expiresAt?: string | null;
  }>;
};

export type BillingReadiness = {
  provider: "stripe";
  ready: boolean;
  testMode?: boolean;
  configured: {
    stripeSecretKey: boolean;
    corePlusTierPrices: boolean;
    addOnPrices: boolean;
  };
  missing: {
    tierPrices: string[];
    addOnPrices: string[];
  };
};

export type AdminAiInsights = {
  insights: {
    pressureScore: number;
    recentMessages: number;
    recentAccounts: number;
    pendingFriends: number;
    unreadNotifications: number;
    premiumUsers: number;
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    incidentLikelihoodPct: number;
    automationActions: string[];
    recommendedPlaybooks: Array<{
      title: string;
      detail: string;
      priority: "immediate" | "today" | "monitor";
    }>;
    bottlenecks: string[];
  };
};

export type AdminSeedMedalsResponse = {
  medals: Array<{ key: string; created: boolean }>;
  created: number;
  updated: number;
};

export type AdminGenerateSampleProfilesResponse = {
  usersProcessed: number;
  reputationUpdates: number;
  createdActivities: number;
  totalUserMedalLinks: number;
};

export type AdminReputationAdjustResponse = {
  user: {
    id: string;
    username: string;
    reputation: number;
  };
};

export type AdminResetGenerationLockResponse = {
  recovered: boolean;
  message: string;
  jobId?: string;
};

export type AdminProfileAuditResponse = {
  total: number;
  limit: number;
  offset: number;
  logs: Array<{
    id: string;
    title: string;
    description?: string | null;
    metadata?: Record<string, unknown> | null;
    createdAt: string;
    actor: {
      id: string;
      username: string;
    };
  }>;
};

export type AgeGateAuditLogEntry = {
  id: string;
  createdAt: string;
  action: "verify" | "reject";
  status: "approved" | "denied" | "blocked" | "rejected" | "error";
  confirmed: boolean;
  fingerprint: string;
  ip: string;
  userAgent: string;
  risk: {
    score: number;
    level: "low" | "medium" | "high" | "critical";
    reasons: string[];
  };
  deviceProfile?: Record<string, unknown>;
  note?: string;
};

export type AdminAgeGateAuditResponse = {
  total: number;
  limit: number;
  offset: number;
  logs: AgeGateAuditLogEntry[];
};

export type AdminProfileToolsStatus = {
  inProgress: boolean;
  startedAt: string | null;
  lastCompletedAt: string | null;
  cooldownMs: number;
  cooldownRemainingMs: number;
  latestJob: {
    id: string;
    title: string;
    description?: string | null;
    createdAt: string;
    metadata?: {
      source?: string;
      action?: string;
      status?: "RUNNING" | "SUCCEEDED" | "FAILED";
      payload?: {
        userLimit?: number;
        activitiesPerUser?: number;
        minReputation?: number;
        maxReputation?: number;
        awardRandomMedals?: boolean;
      };
      result?: {
        usersProcessed?: number;
        reputationUpdates?: number;
        createdActivities?: number;
        totalUserMedalLinks?: number;
      };
      errorMessage?: string | null;
      startedAt?: string;
      completedAt?: string | null;
    } | null;
    actor: {
      id: string;
      username: string;
    };
  } | null;
};

export type LaunchModeState = {
  desktopOnly: boolean;
  updatedAt: string;
  updatedBy: {
    id: string;
    username: string;
  } | null;
  source: "env" | "runtime";
};

import { handleSuspended, isSuspensionInfo } from "./suspension";
import { isUpgradePrompt, usePaywallStore } from "@/store/paywall-store";

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  // A request that never answers should fail, so the page can show an error and a retry instead of spinning forever.
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface RetriableRequestConfig extends AxiosRequestConfig {
  __retriedAfterRefresh?: boolean;
}

let unauthorizedHandler: (() => void) | null = null;
let lastUnauthorizedHandledAt = 0;

type RefreshedSession = { accessToken: string; csrfToken: string };
let refreshInFlight: Promise<RefreshedSession | null> | null = null;

const authEndpointsWithoutRefresh = ["/api/auth/login", "/api/auth/register", "/api/auth/refresh", "/api/auth/logout"];

/** How long to wait before retrying a refresh that lost a race with another tab. */
const REFRESH_RACE_RETRY_MS = 400;

/** True when the API refused a refresh only because another request rotated the same cookie at that moment. */
export function lostRefreshRace(status: number | undefined, body: unknown) {
  return status === 401 && (body as { code?: unknown } | null | undefined)?.code === "REFRESH_TOKEN_ROTATED";
}

function isNonRefreshableAuthUrl(url?: string) {
  if (!url) return false;
  return authEndpointsWithoutRefresh.some((endpoint) => url.includes(endpoint));
}

/**
 * Exchange the httpOnly refresh cookie for a new access token. Concurrent 401s share one refresh call.
 * Resolves null only when the server rejects the cookie (missing, expired, revoked or suspended).
 * Rejects on network or server errors, which are not a verdict on the session.
 */
export function refreshAccessToken(): Promise<RefreshedSession | null> {
  if (!refreshInFlight) {
    const post = () =>
      axios.post<RefreshedSession>(`${api.defaults.baseURL ?? API_BASE_URL}/api/auth/refresh`, {}, { withCredentials: true, timeout: 20000 });
    refreshInFlight = post()
      .catch(async (error: unknown) => {
        // Another tab rotated the same refresh cookie a moment earlier. Its answer has already put the new
        // cookie in the browser, so one more try a little later succeeds instead of signing this tab out.
        if (!lostRefreshRace(axios.isAxiosError(error) ? error.response?.status : undefined, axios.isAxiosError(error) ? error.response?.data : undefined)) throw error;
        await new Promise((resolve) => setTimeout(resolve, REFRESH_RACE_RETRY_MS));
        return post();
      })
      .then((response) => {
        const data = response.data;
        if (!data?.accessToken) return null;
        useAuthStore.setState({ accessToken: data.accessToken, csrfToken: data.csrfToken ?? null });
        return { accessToken: data.accessToken, csrfToken: data.csrfToken };
      })
      .catch((error: unknown) => {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        if (status === 401 || status === 403) return null;
        throw error;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

/**
 * Revoke this browser's sign-in on the server (the refresh cookie), so the cookie cannot bring the
 * session back. Fire-and-forget; keepalive lets it finish while the page navigates to /login.
 */
export function revokeServerSession(): void {
  try {
    void fetch(`${api.defaults.baseURL ?? API_BASE_URL}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Offline or blocked: the cookie still expires on its own schedule.
  }
}

export function setApiUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

/**
 * The server ended this sign-in (signed out from another device, password changed, account locked): drop it here
 * too and go to the sign-in page, as a refused request does. Rate-limited the same way.
 */
export function endExpiredSession() {
  const now = Date.now();
  if (!useAuthStore.getState().accessToken || now - lastUnauthorizedHandledAt <= 500) return;
  lastUnauthorizedHandledAt = now;
  useAuthStore.getState().expireSession();
  unauthorizedHandler?.();
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config as RetriableRequestConfig | undefined;

    // Needs a higher plan: show the upgrade prompt (the caller still gets the error).
    if (axios.isAxiosError(error) && error.response?.status === 402) {
      const body = error.response.data as unknown;
      if (isUpgradePrompt(body)) {
        usePaywallStore.getState().show({ message: body.error, feature: body.feature, requiredTier: body.requiredTier, requiredTierLabel: body.requiredTierLabel });
      }
    }

    // Suspended by Nexus Forge staff (sign-in or any request): leave the app and explain why.
    if (axios.isAxiosError(error) && error.response?.status === 403) {
      const suspended = (error.response.data as { suspended?: unknown } | undefined)?.suspended;
      if (isSuspensionInfo(suspended)) handleSuspended(suspended);
    }

    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const hadSession = Boolean(useAuthStore.getState().accessToken);
      const canRetry =
        hadSession &&
        config &&
        !config.__retriedAfterRefresh &&
        !isNonRefreshableAuthUrl(config.url);

      if (canRetry) {
        const refreshed = await refreshAccessToken();
        if (refreshed) {
          const headers = { ...(config.headers as Record<string, string> | undefined) };
          headers.Authorization = `Bearer ${refreshed.accessToken}`;
          if (refreshed.csrfToken) headers["x-csrf-token"] = refreshed.csrfToken;
          return api.request({
            ...(config as RetriableRequestConfig),
            __retriedAfterRefresh: true,
            headers,
          } as RetriableRequestConfig);
        }
      }

      // Only a request that carried a session can end it; an anonymous 401 is just a refusal.
      const now = Date.now();
      if (hadSession && unauthorizedHandler && now - lastUnauthorizedHandledAt > 500) {
        lastUnauthorizedHandledAt = now;
        // Drop the session locally before the handler runs, so its clearSession does not revoke the
        // cookie: a sibling tab may have just rotated it, and this 401 is not the user signing out.
        useAuthStore.getState().expireSession();
        unauthorizedHandler();
      }
    }

    return Promise.reject(error);
  },
);

export function getApiErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data;
    const serverMessage =
      responseData && typeof responseData === "object" ? (responseData as { error?: string }).error : undefined;

    return (
      serverMessage ||
      (typeof responseData === "string" ? responseData : undefined) ||
      error.message ||
      `Request failed with status code ${error.response?.status ?? "unknown"}`
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Request failed";
}

export function authHeaders(
  accessToken: string | null,
  csrfToken?: string | null,
): Record<string, string> {
  if (!accessToken) return {};
  return {
    Authorization: `Bearer ${accessToken}`,
    ...(csrfToken ? { "x-csrf-token": csrfToken } : {}),
  };
}

export async function register(payload: { username: string; email: string; password: string; birthdate: string; acceptedPolicyVersionIds?: string[] }) {
  const response = await api.post<{
    accessToken: string;
    csrfToken: string;
    user: User;
    verification: { message: string; sentTo: string; delivered: boolean; devCode?: string };
  }>(
    "/api/auth/register",
    payload,
  );
  return response.data;
}

export type LoginResponse =
  | { requiresTwoFactor?: false; accessToken: string; csrfToken: string; user: User }
  | { requiresTwoFactor: true; challengeToken: string; channels: string[]; devCode?: string; method?: "totp" };

export async function login(payload: { email: string; password: string }) {
  const response = await api.post<LoginResponse>("/api/auth/login", payload);
  return response.data;
}

export async function verifyTwoFactorLogin(payload: { challengeToken: string; code: string }) {
  const response = await api.post<{ accessToken: string; csrfToken: string; user: User }>("/api/auth/2fa/verify", payload);
  return response.data;
}

export async function resendTwoFactorLogin(challengeToken: string) {
  const response = await api.post<{ ok: true; challengeToken: string; channels: string[]; devCode?: string }>("/api/auth/2fa/resend", { challengeToken });
  return response.data;
}

export async function forgotPassword(payload: { email: string }) {
  const response = await api.post<{ message: string; token?: string }>("/api/auth/forgot-password", payload);
  return response.data;
}

export async function forgotPasswordByPhone(phone: string) {
  return (await api.post<{ message: string }>("/api/auth/forgot-password", { phone })).data;
}

export async function resetPasswordByPhone(payload: { phone: string; code: string; newPassword: string }) {
  return (await api.post<{ message: string }>("/api/auth/reset-password/phone", payload)).data;
}

/** Which ways of reaching people the server can use right now (email, text messages). */
export async function getDeliveryOptions() {
  return (await api.get<{ email: boolean; sms: boolean }>("/api/auth/delivery")).data;
}

export async function verifyEmail(token: string) {
  const response = await api.get<{ message: string }>("/api/auth/verify-email", {
    params: { token },
  });
  return response.data;
}

export async function resetPassword(payload: { token: string; newPassword: string }) {
  const response = await api.post<{ message: string }>("/api/auth/reset-password", payload);
  return response.data;
}

export async function getMe(accessToken: string) {
  const response = await api.get<{ user: User }>("/api/auth/me", {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function updateMe(
  accessToken: string,
  csrfToken: string,
  payload: Partial<Pick<User, "username" | "avatar" | "banner" | "bio" | "clanTag" | "status" | "currentActivity" | "activityDetails">>,
) {
  const response = await api.patch<{ user: User }>("/api/auth/me", payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function createCheckoutSession(
  accessToken: string,
  csrfToken: string,
  payload: {
    featureCode: PaidFeatureCode;
    tier?: "CORE" | "PLUS" | "ELITE" | "INFINITE";
    interval?: "MONTHLY" | "YEARLY";
    quantity?: number;
  },
) {
  const response = await api.post<{ sessionId: string; url?: string | null }>(
    "/api/billing/checkout/session",
    payload,
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

/** Back from Stripe checkout: the server asks Stripe and switches the plan on if it's paid. */
export async function confirmCheckout(accessToken: string, csrfToken: string, sessionId: string) {
  return (
    await api.post<{ ok: true; result: "applied" | "duplicate"; premium: boolean; premiumTier: string }>(
      "/api/billing/checkout/confirm",
      { sessionId },
      { headers: authHeaders(accessToken, csrfToken) },
    )
  ).data;
}

export async function createPortalSession(accessToken: string, csrfToken: string) {
  const response = await api.post<{ url: string }>(
    "/api/billing/portal/session",
    {},
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function getBillingEntitlements(accessToken: string) {
  const response = await api.get<BillingEntitlements>("/api/billing/entitlements", {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function getBillingReadiness() {
  const response = await api.get<{ billing: BillingReadiness }>("/api/billing/status");
  return response.data;
}

export async function listForges(accessToken: string) {
  const response = await api.get<{ forges: Forge[] }>("/api/forges", {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function createForge(
  accessToken: string,
  csrfToken: string,
  payload: {
    name: string;
    description?: string;
    icon?: string;
    banner?: string;
    inviteCode?: string;
    template?: "TRH" | "GAMING" | "CREATOR" | "ESPORTS" | "STUDY";
  },
) {
  const response = await api.post<{ forge: Forge }>("/api/forges", payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function updateForgeInviteCode(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  inviteCode: string,
) {
  const response = await api.patch<{ forge: Pick<Forge, "id" | "inviteCode"> }>(
    `/api/forges/${forgeId}/invite`,
    { inviteCode },
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function joinForge(accessToken: string, csrfToken: string, inviteCode: string) {
  const response = await api.post<{ forgeId: string; inviteCode: string }>(
    "/api/forges/join",
    { inviteCode },
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function getPublicForgeInvite(
  inviteCode: string,
  source?: string,
): Promise<{ forge: PublicForgeInvite | null; expired?: boolean }> {
  try {
    const response = await api.get<{ forge: PublicForgeInvite }>(`/api/forges/public/${encodeURIComponent(inviteCode)}`, {
      params: source ? { src: source } : {},
      timeout: 5000,
    });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return { forge: null };
    }
    // A limited invite that ran out of uses, passed its expiry date or was switched off.
    if (axios.isAxiosError(error) && error.response?.status === 410) {
      return { forge: null, expired: true };
    }

    throw error;
  }
}

export type ForgePermissionKey =
  | "manageForge"
  | "manageChannels"
  | "manageRoles"
  | "kickUsers"
  | "banUsers"
  | "moderateChat"
  | "streamAccess";

export type ForgePermissionSet = Record<ForgePermissionKey, boolean>;

export const forgePermissionKeys: ForgePermissionKey[] = [
  "manageForge",
  "manageChannels",
  "manageRoles",
  "kickUsers",
  "banUsers",
  "moderateChat",
  "streamAccess",
];

export type ForgeRole = {
  id: string;
  forgeId: string;
  name: string;
  color: string;
  permissions: Partial<ForgePermissionSet> | null;
  position: number;
};

export type ForgeMemberEntry = {
  id: string;
  userId: string;
  nickname?: string | null;
  joinedAt: string;
  /** Timed out until this moment (ISO), or null. */
  timeoutUntil?: string | null;
  roleLinks: Array<{ roleId: string }>;
  user: {
    id: string;
    username: string;
    avatar?: string | null;
    status: "ONLINE" | "IDLE" | "DND" | "OFFLINE";
    premium: boolean;
  };
};

export type ForgeBan = {
  id: string;
  forgeId: string;
  userId: string;
  bannedById: string;
  reason?: string | null;
  createdAt: string;
  user: { id: string; username: string; avatar?: string | null };
  bannedBy: { id: string; username: string };
};

export type ForgeAccess = {
  forgeId: string;
  isOwner: boolean;
  topPosition: number;
  permissions: ForgePermissionSet;
};

export type ForgeDetail = Forge & {
  ownerId: string;
  channels: Channel[];
  roles: ForgeRole[];
  botInstallations: Array<{
    id: string;
    enabled: boolean;
    createdAt: string;
    commands: BotCommand[];
    bot: BotApp;
  }>;
  inviteSources: InviteSourceStat[];
  members: ForgeMemberEntry[];
};

export async function getForge(accessToken: string, forgeId: string) {
  const response = await api.get<{ forge: ForgeDetail }>(`/api/forges/${forgeId}`, {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

// ---------------------------------------------------------------------------
// Forge management (settings, channels, roles, members, bans)
// ---------------------------------------------------------------------------

export async function getForgePermissions(accessToken: string, forgeId: string) {
  const response = await api.get<ForgeAccess>(`/api/forges/${forgeId}/permissions`, {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function updateForge(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  payload: { name?: string; description?: string | null; icon?: string | null; banner?: string | null; isPublic?: boolean },
) {
  const response = await api.patch<{ forge: Forge & { ownerId: string } }>(`/api/forges/${forgeId}`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function deleteForge(accessToken: string, csrfToken: string, forgeId: string) {
  const response = await api.delete<{ ok: true; forgeId: string }>(`/api/forges/${forgeId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function leaveForge(accessToken: string, csrfToken: string, forgeId: string) {
  const response = await api.post<{ ok: true; forgeId: string }>(`/api/forges/${forgeId}/leave`, {}, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function createForgeChannel(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  payload: { name: string; type: Channel["type"]; topic?: string } & ChannelSettings,
) {
  const response = await api.post<{ channel: Channel }>(`/api/forges/${forgeId}/channels`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function updateForgeChannel(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  channelId: string,
  payload: { name?: string; topic?: string | null; position?: number } & ChannelSettings,
) {
  const response = await api.patch<{ channel: Channel }>(`/api/forges/${forgeId}/channels/${channelId}`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function deleteForgeChannel(accessToken: string, csrfToken: string, forgeId: string, channelId: string) {
  const response = await api.delete<{ ok: true; channelId: string }>(`/api/forges/${forgeId}/channels/${channelId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function createForgeRole(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  payload: { name: string; color?: string; permissions?: Partial<ForgePermissionSet>; position?: number },
) {
  const response = await api.post<{ role: ForgeRole }>(`/api/forges/${forgeId}/roles`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function updateForgeRole(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  roleId: string,
  payload: { name?: string; color?: string; permissions?: Partial<ForgePermissionSet>; position?: number },
) {
  const response = await api.patch<{ role: ForgeRole }>(`/api/forges/${forgeId}/roles/${roleId}`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function deleteForgeRole(accessToken: string, csrfToken: string, forgeId: string, roleId: string) {
  const response = await api.delete<{ ok: true; roleId: string }>(`/api/forges/${forgeId}/roles/${roleId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function setForgeMemberRoles(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  userId: string,
  roleIds: string[],
) {
  const response = await api.put<{ userId: string; roleIds: string[] }>(
    `/api/forges/${forgeId}/members/${userId}/roles`,
    { roleIds },
    { headers: authHeaders(accessToken, csrfToken) },
  );
  return response.data;
}

export async function updateForgeMemberNickname(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  userId: string,
  nickname: string | null,
) {
  const response = await api.patch<{ member: { id: string; userId: string; nickname: string | null } }>(
    `/api/forges/${forgeId}/members/${userId}`,
    { nickname },
    { headers: authHeaders(accessToken, csrfToken) },
  );
  return response.data;
}

export async function kickForgeMember(accessToken: string, csrfToken: string, forgeId: string, userId: string) {
  const response = await api.delete<{ ok: true; userId: string }>(`/api/forges/${forgeId}/members/${userId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function listForgeBans(accessToken: string, forgeId: string) {
  const response = await api.get<{ bans: ForgeBan[] }>(`/api/forges/${forgeId}/bans`, {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function banForgeUser(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  payload: { userId: string; reason?: string },
) {
  const response = await api.post<{ ban: ForgeBan }>(`/api/forges/${forgeId}/bans`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function unbanForgeUser(accessToken: string, csrfToken: string, forgeId: string, userId: string) {
  const response = await api.delete<{ ok: true; userId: string }>(`/api/forges/${forgeId}/bans/${userId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

/** minutes: null lifts the timeout. */
export type DeletionStatus = {
  scheduledFor: string | null;
  requestedAt: string | null;
  graceDays: number;
  blockers: Array<{ kind: "forges" | "bots" | "billing"; message: string; items: Array<{ id: string; name: string }> }>;
};

export async function getDeletionStatus(accessToken: string) {
  const response = await api.get<DeletionStatus>("/api/account/deletion", { headers: authHeaders(accessToken) });
  return response.data;
}

/** Password, plus the authenticator code when app-based two-factor is on: both are asked again for deletion and export. */
export type IdentityCheck = { password: string; code?: string };

export async function requestAccountDeletion(accessToken: string, csrfToken: string, identity: IdentityCheck) {
  const response = await api.post<{ ok: true; scheduledFor: string }>("/api/account/deletion", identity, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function cancelAccountDeletion(accessToken: string, csrfToken: string) {
  const response = await api.delete<{ ok: true }>("/api/account/deletion", { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

/** Downloads the JSON export and returns it as a Blob plus the server-chosen filename. */
export async function downloadAccountData(accessToken: string, csrfToken: string, identity: IdentityCheck) {
  const response = await api.post<Blob>("/api/account/export", identity, { headers: authHeaders(accessToken, csrfToken), responseType: "blob" });
  const disposition = String(response.headers["content-disposition"] ?? "");
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "nexus-forge-data.json";
  return { blob: response.data, filename };
}

export async function timeoutForgeMember(accessToken: string, csrfToken: string, forgeId: string, userId: string, payload: { minutes: number | null; reason?: string }) {
  const response = await api.put<{ userId: string; timeoutUntil: string | null }>(`/api/forges/${forgeId}/members/${userId}/timeout`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export type ForgeInvite = {
  id: string;
  code: string;
  forgeId: string;
  creatorId: string;
  maxUses: number | null;
  uses: number;
  expiresAt: string | null;
  createdAt: string;
  creator: { id: string; username: string } | null;
};

export async function listForgeInvites(accessToken: string, forgeId: string) {
  const response = await api.get<{ invites: ForgeInvite[]; canManageAll: boolean }>(`/api/forges/${forgeId}/invites`, {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

/** maxAgeSeconds 0 = never expires; maxUses 0 = unlimited. */
export async function createForgeInvite(accessToken: string, csrfToken: string, forgeId: string, payload: { maxAgeSeconds: number; maxUses: number }) {
  const response = await api.post<{ invite: ForgeInvite }>(`/api/forges/${forgeId}/invites`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function revokeForgeInvite(accessToken: string, csrfToken: string, forgeId: string, inviteId: string) {
  const response = await api.delete<{ ok: true; inviteId: string }>(`/api/forges/${forgeId}/invites/${inviteId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export type ForgeAuditEntry = {
  id: string;
  forgeId: string;
  actorId: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  targetLabel: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; username: string; avatar?: string | null };
};

export async function getForgeAuditLog(accessToken: string, forgeId: string, params: { before?: string; action?: string } = {}) {
  const response = await api.get<{ entries: ForgeAuditEntry[]; nextBefore: string | null }>(`/api/forges/${forgeId}/audit-log`, {
    headers: authHeaders(accessToken),
    params,
  });
  return response.data;
}

export async function transferForgeOwnership(accessToken: string, csrfToken: string, forgeId: string, payload: { userId: string; confirmName: string }) {
  const response = await api.post<{ ok: true; ownerId: string }>(`/api/forges/${forgeId}/transfer`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function listMyBots(accessToken: string) {
  const response = await api.get<{ bots: BotApp[] }>("/api/bots/my", {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function listBotCatalog(accessToken: string, query?: string) {
  const response = await api.get<{ bots: BotApp[] }>("/api/bots/catalog", {
    params: query ? { q: query } : {},
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function createBotApp(
  accessToken: string,
  csrfToken: string,
  payload: { name: string; description?: string; avatar?: string; isPublic?: boolean; intents?: string[] },
) {
  const response = await api.post<{ bot: BotApp }>("/api/bots", payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function installBotToForge(
  accessToken: string,
  csrfToken: string,
  payload: { forgeId: string; inviteCode: string },
) {
  const response = await api.post<{ installation: { id: string; createdAt: string; bot: BotApp } }>(
    "/api/bots/install",
    payload,
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function updateBotApp(
  accessToken: string,
  csrfToken: string,
  botId: string,
  payload: { name?: string; description?: string; avatar?: string; isPublic?: boolean; intents?: string[] },
) {
  const response = await api.patch<{ bot: BotApp }>(`/api/bots/${botId}`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function deleteBotApp(accessToken: string, csrfToken: string, botId: string) {
  const response = await api.delete(`/api/bots/${botId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function listDeveloperOAuthClients(accessToken: string) {
  const response = await api.get<{ clients: DeveloperOAuthClient[] }>("/api/developer/oauth-clients", {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function createDeveloperOAuthClient(
  accessToken: string,
  csrfToken: string,
  payload: { name: string; redirectUris?: string[] },
) {
  const response = await api.post<{ client: DeveloperOAuthClient; secret: string }>(
    "/api/developer/oauth-clients",
    payload,
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function updateDeveloperOAuthClient(
  accessToken: string,
  csrfToken: string,
  clientId: string,
  payload: { name?: string; redirectUris?: string[]; enabled?: boolean },
) {
  const response = await api.patch<{ client: DeveloperOAuthClient }>(`/api/developer/oauth-clients/${clientId}`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function revokeDeveloperOAuthClient(accessToken: string, csrfToken: string, clientId: string) {
  const response = await api.delete(`/api/developer/oauth-clients/${clientId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function rotateDeveloperOAuthClientSecret(accessToken: string, csrfToken: string, clientId: string) {
  const response = await api.post<{ client: DeveloperOAuthClient; secret: string }>(
    `/api/developer/oauth-clients/${clientId}/rotate-secret`,
    {},
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export type OAuthTokenPayload =
  | { grant_type: "client_credentials"; client_id: string; client_secret: string }
  | {
      grant_type: "authorization_code";
      client_id: string;
      client_secret: string;
      code: string;
      redirect_uri: string;
    };

export async function requestOAuthToken(payload: OAuthTokenPayload) {
  const body = new URLSearchParams();
  body.append("grant_type", payload.grant_type);
  body.append("client_id", payload.client_id);
  body.append("client_secret", payload.client_secret);

  if (payload.grant_type === "authorization_code") {
    body.append("code", payload.code);
    body.append("redirect_uri", payload.redirect_uri);
  }

  const response = await api.post<{
    access_token: string;
    token_type: string;
    expires_in: number;
  }>(
    "/api/oauth/token",
    body.toString(),
    {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
    },
  );
  return response.data;
}

export async function listDeveloperWebhooks(accessToken: string) {
  const response = await api.get<{ webhooks: DeveloperWebhook[] }>("/api/developer/webhooks", {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function createDeveloperWebhook(
  accessToken: string,
  csrfToken: string,
  payload: { url: string; description?: string; events?: string[]; enabled?: boolean },
) {
  const response = await api.post<{ webhook: DeveloperWebhook; secret: string }>("/api/developer/webhooks", payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function updateDeveloperWebhook(
  accessToken: string,
  csrfToken: string,
  webhookId: string,
  payload: { url?: string; description?: string; events?: string[]; enabled?: boolean },
) {
  const response = await api.patch<{ webhook: DeveloperWebhook }>(`/api/developer/webhooks/${webhookId}`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function deleteDeveloperWebhook(accessToken: string, csrfToken: string, webhookId: string) {
  const response = await api.delete(`/api/developer/webhooks/${webhookId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function testDeveloperWebhook(accessToken: string, csrfToken: string, webhookId: string) {
  const response = await api.post<{ ok: boolean; status: number; response: string }>(
    `/api/developer/webhooks/${webhookId}/test`,
    {},
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function setBotInstallationEnabled(
  accessToken: string,
  csrfToken: string,
  installationId: string,
  enabled: boolean,
) {
  const response = await api.patch<{ installation: { id: string; enabled: boolean; createdAt: string; bot: BotApp } }>(
    `/api/bots/installations/${installationId}`,
    { enabled },
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function createBotCommand(
  accessToken: string,
  csrfToken: string,
  payload: {
    forgeId: string;
    installationId: string;
    name: string;
    description?: string;
    responseTemplate: string;
    preset?: BotCommand["commandPreset"];
    requiredPermission?: BotCommand["requiredPermission"];
  },
) {
  const response = await api.post<{ command: BotCommand }>("/api/bots/commands", payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function updateBotCommand(
  accessToken: string,
  csrfToken: string,
  commandId: string,
  payload: {
    description?: string;
    responseTemplate?: string;
    requiredPermission?: BotCommand["requiredPermission"];
    enabled?: boolean;
  },
) {
  const response = await api.patch<{ command: BotCommand }>(`/api/bots/commands/${commandId}`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function getMessages(accessToken: string, channelId: string, cursor?: string | null) {
  const response = await api.get<{ messages: Message[]; nextCursor: string | null }>(`/api/messages/${channelId}`, {
    headers: authHeaders(accessToken),
    params: cursor ? { cursor } : {},
  });
  return response.data;
}

export async function editMessage(accessToken: string, csrfToken: string, messageId: string, content: string) {
  const response = await api.patch<{ message: Message }>(
    `/api/messages/${messageId}`,
    { content },
    { headers: authHeaders(accessToken, csrfToken) },
  );
  return response.data;
}

export async function toggleReaction(accessToken: string, csrfToken: string, messageId: string, emoji: string) {
  const response = await api.post<{ reactions: MessageReaction[]; active: boolean }>(
    `/api/messages/${messageId}/reactions`,
    { emoji },
    { headers: authHeaders(accessToken, csrfToken) },
  );
  return response.data;
}

export async function postMessage(
  accessToken: string,
  csrfToken: string,
  payload: { channelId: string; content: string; optimisticId?: string; attachments?: string[]; replyToId?: string; threadId?: string; forumTitle?: string; forumTags?: string[]; poll?: PollDraft; stickerId?: string },
) {
  const response = await api.post<{ message: Message }>("/api/messages", payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function deleteMessage(accessToken: string, csrfToken: string, messageId: string) {
  await api.delete(`/api/messages/${messageId}`, {
    headers: authHeaders(accessToken, csrfToken),
  });
}

export async function searchUsers(accessToken: string, query: string) {
  const response = await api.get<{ users: UserSearchResult[] }>("/api/search/users", {
    params: { q: query },
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function listFriends(accessToken: string) {
  const response = await api.get<{ friends: Friendship[] }>("/api/friends", {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function sendFriendRequest(accessToken: string, csrfToken: string, receiverId: string) {
  const response = await api.post<{ friend: Friendship }>(
    "/api/friends/request",
    { receiverId },
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function updateFriendStatus(
  accessToken: string,
  csrfToken: string,
  friendId: string,
  status: "ACCEPTED" | "BLOCKED",
) {
  const response = await api.patch<{ friend: Friendship }>(
    `/api/friends/${friendId}`,
    { status },
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function listDmThreads(accessToken: string) {
  const response = await api.get<{ threads: DmThread[] }>("/api/dms/threads", {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function createDmThread(accessToken: string, csrfToken: string, userId: string) {
  const response = await api.post<{ thread: DmThread }>(
    "/api/dms/threads",
    { userId },
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function createDmGroup(
  accessToken: string,
  csrfToken: string,
  payload: { name: string; participantIds: string[] },
) {
  const response = await api.post<{ thread: DmThread }>("/api/dms/groups", payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function getDmMessages(accessToken: string, threadId: string) {
  const response = await api.get<{ messages: DmMessage[] }>(`/api/dms/threads/${threadId}/messages`, {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function editDmMessage(accessToken: string, csrfToken: string, messageId: string, content: string) {
  const response = await api.patch<{ message: DmMessage }>(`/api/dms/messages/${messageId}`, { content }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function deleteDmMessage(accessToken: string, csrfToken: string, messageId: string) {
  await api.delete(`/api/dms/messages/${messageId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export async function postDmMessage(
  accessToken: string,
  csrfToken: string,
  threadId: string,
  payload: { content: string; attachments?: string[] },
) {
  const response = await api.post<{ message: DmMessage }>(`/api/dms/threads/${threadId}/messages`, payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function createUploadPresign(
  accessToken: string,
  csrfToken: string,
  payload: { filename: string; contentType: string; size: number },
) {
  const response = await api.post<{ key: string; uploadUrl: string; fileUrl: string }>(
    "/api/uploads/presign",
    payload,
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function requestVoiceToken(accessToken: string, csrfToken: string, channelId: string) {
  const response = await api.post<{ mode: "livekit" | "mesh"; token: string; wsUrl: string; roomName: string; iceServers: Array<{ urls: string[]; username?: string; credential?: string }> }>(
    "/api/voice/token",
    { channelId },
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export type VoiceTokenResponse = Awaited<ReturnType<typeof requestVoiceToken>>;

export async function getAdminAiInsights(accessToken: string, csrfToken: string) {
  const response = await api.get<AdminAiInsights>("/api/admin/ai-insights", {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function adminSeedMedals(accessToken: string, csrfToken: string) {
  const response = await api.post<AdminSeedMedalsResponse>(
    "/api/admin/profile-tools/seed-medals",
    {},
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function adminGenerateSampleProfiles(
  accessToken: string,
  csrfToken: string,
  payload?: {
    userLimit?: number;
    activitiesPerUser?: number;
    minReputation?: number;
    maxReputation?: number;
    awardRandomMedals?: boolean;
  },
) {
  const response = await api.post<AdminGenerateSampleProfilesResponse>(
    "/api/admin/profile-tools/generate-sample-data",
    payload ?? {},
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function getLiveCreators(accessToken: string, csrfToken: string) {
  const response = await api.get<User[]>("/api/profiles/creators/live", {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

export async function adminAdjustReputation(
  accessToken: string,
  csrfToken: string,
  payload: {
    userId: string;
    delta: number;
    reason?: string;
  },
) {
  const response = await api.post<AdminReputationAdjustResponse>(
    "/api/admin/profile-tools/reputation",
    payload,
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function adminResetGenerationLock(accessToken: string, csrfToken: string) {
  const response = await api.post<AdminResetGenerationLockResponse>(
    "/api/admin/profile-tools/reset-generation-lock",
    {},
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function getAdminProfileAudit(
  accessToken: string,
  csrfToken: string,
  options?: {
    limit?: number;
    offset?: number;
    action?: "seed-medals" | "generate-sample-data" | "adjust-reputation";
    actorId?: string;
  },
) {
  const response = await api.get<AdminProfileAuditResponse>(
    "/api/admin/profile-tools/audit",
    {
      params: {
        limit: options?.limit ?? 25,
        offset: options?.offset ?? 0,
        action: options?.action,
        actorId: options?.actorId,
      },
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function getAdminAgeGateAudit(
  accessToken: string,
  csrfToken: string,
  options?: {
    limit?: number;
    offset?: number;
    action?: "verify" | "reject";
    status?: "approved" | "denied" | "blocked" | "rejected" | "error";
    riskLevel?: "low" | "medium" | "high" | "critical";
  },
) {
  const response = await api.get<AdminAgeGateAuditResponse>(
    "/api/admin/age-gate/audit",
    {
      params: {
        limit: options?.limit ?? 25,
        offset: options?.offset ?? 0,
        action: options?.action,
        status: options?.status,
        riskLevel: options?.riskLevel,
      },
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function approveAdminAgeGateAudit(
  accessToken: string,
  csrfToken: string,
  auditId: string,
  note?: string,
) {
  const response = await api.post<{ ok: boolean; id: string; fingerprint: string }>(
    `/api/admin/age-gate/audit/${auditId}/approve`,
    { note },
    { headers: authHeaders(accessToken, csrfToken) },
  );
  return response.data;
}

export async function rejectAdminAgeGateAudit(
  accessToken: string,
  csrfToken: string,
  auditId: string,
  note?: string,
) {
  const response = await api.post<{ ok: boolean; id: string; fingerprint: string }>(
    `/api/admin/age-gate/audit/${auditId}/reject`,
    { note },
    { headers: authHeaders(accessToken, csrfToken) },
  );
  return response.data;
}

export async function getAdminProfileToolsStatus(accessToken: string, csrfToken: string) {
  const response = await api.get<AdminProfileToolsStatus>(
    "/api/admin/profile-tools/status",
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function getAdminLaunchMode(accessToken: string, csrfToken: string) {
  const response = await api.get<LaunchModeState>(
    "/api/admin/launch-mode",
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function setAdminLaunchMode(accessToken: string, csrfToken: string, desktopOnly: boolean) {
  const response = await api.post<LaunchModeState>(
    "/api/admin/launch-mode",
    { desktopOnly },
    {
      headers: authHeaders(accessToken, csrfToken),
    },
  );
  return response.data;
}

export async function updateVoiceState(
  accessToken: string,
  csrfToken: string,
  payload: {
    channelId: string;
    muted?: boolean;
    deafened?: boolean;
    screenSharing?: boolean;
    noiseSuppression?: boolean;
    voiceActivity?: boolean;
  },
) {
  const response = await api.post<{ ok: true }>("/api/voice/state", payload, {
    headers: authHeaders(accessToken, csrfToken),
  });
  return response.data;
}

// Profile & User Systems API
export type Medal = {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  grantedAt?: string;
};

export type UserActivity = {
  id: string;
  type: "JOINED_FORGE" | "CREATED_FORGE" | "MESSAGE_SENT" | "FRIEND_ADDED" | "MEDAL_EARNED" | "LEVEL_UP" | "PREMIUM_UPGRADE" | "CUSTOM";
  title: string;
  description?: string | null;
  metadata?: Record<string, any>;
  createdAt: string;
};

export type PublicProfile = User & {
  reputation: number;
  forgesOwned: number;
  forgesMember: number;
  medals: Medal[];
  appRank: number;
  boostRank: number;
};

export type LeaderboardEntry = {
  id: string;
  username: string;
  avatar?: string | null;
  clanTag?: string | null;
  premium: boolean;
  premiumTier?: string;
  reputation?: number;
  corePlusBoostLevel?: number;
  corePlusStreakDays?: number;
  medalCount?: number;
  createdAt: string;
  badges?: string[];
};

export async function getLeaderboard(accessToken: string, type: "reputation" | "streaks" | "medals", limit = 20, offset = 0) {
  const response = await api.get<{
    leaderboard: LeaderboardEntry[];
    type: string;
    total: number;
    limit: number;
    offset: number;
  }>(`/api/profiles/leaderboards/${type}`, {
    params: { limit, offset },
    headers: authHeaders(accessToken),
  });
  return response.data;
}

export async function getUserMedals(accessToken: string, userId: string) {
  const response = await api.get<{
    medals: Medal[];
    total: number;
  }>(`/api/profiles/users/${userId}/medals`, {
    headers: authHeaders(accessToken),
  });
  return response.data;
}

// ===========================================================================
// Nexus Forge workspace: unreads, home, events, social, cosmetics, avatar, discover, settings
// ===========================================================================

export type ChannelUnread = { channelId: string; unread: number; mentions: number; lastReadAt: string | null };
export type ForgeUnreadSummary = { forgeId: string; unread: number; mentions: number; muted?: boolean };

export async function getUnreadSummary(accessToken: string) {
  const response = await api.get<{ forges: ForgeUnreadSummary[] }>("/api/reads/summary", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function getForgeUnreads(accessToken: string, forgeId: string) {
  const response = await api.get<{ forgeId: string; channels: ChannelUnread[] }>(`/api/reads/forge/${forgeId}`, { headers: authHeaders(accessToken) });
  return response.data;
}

/** Clear every unread dot and mention badge in one server. */
export async function markForgeRead(accessToken: string, csrfToken: string, forgeId: string) {
  return (await api.post<{ forgeId: string; channels: number }>(`/api/reads/forge/${forgeId}`, {}, { headers: authHeaders(accessToken, csrfToken) })).data;
}

/** Clear unread dots and mention badges in every server you're in. */
export async function markAllForgesRead(accessToken: string, csrfToken: string) {
  return (await api.post<{ forges: number; channels: number }>("/api/reads/all", {}, { headers: authHeaders(accessToken, csrfToken) })).data;
}

export async function markChannelRead(accessToken: string, csrfToken: string, channelId: string) {
  const response = await api.post<{ channelId: string; lastReadAt: string }>(`/api/reads/channel/${channelId}`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type HomeSummary = {
  forge: { id: string; name: string; description?: string | null; icon?: string | null; banner?: string | null; inviteCode: string; ownerId: string; category: string } | null;
  stats: { members: number; online: number; channels: number; upcomingEvents: number; uptimeHours: number };
  featuredEvent: (VexoraEvent & { _count: { participants: number } }) | null;
  recentActivity: Array<{
    id: string;
    content: string;
    createdAt: string;
    channel: { id: string; name: string };
    author: { id: string; username: string; displayName?: string | null; avatar?: string | null } | null;
    reactions: number;
    replies: number;
  }>;
  topCreators: Array<{ id: string; username: string; displayName?: string | null; avatar?: string | null; live: boolean; followers: number; viewers: number }>;
  liveNow: Array<{
    id: string;
    username: string;
    displayName?: string | null;
    avatar?: string | null;
    livePlatform?: string | null;
    liveStreamTitle?: string | null;
    liveStreamUrl?: string | null;
    liveGameCategory?: string | null;
    liveViewerCount: number;
    liveStartedAt?: string | null;
  }>;
};

export async function getHomeSummary(accessToken: string, forgeId?: string | null) {
  const response = await api.get<HomeSummary>("/api/home/summary", { headers: authHeaders(accessToken), params: forgeId ? { forgeId } : {} });
  return response.data;
}

export type EventParticipant = {
  id: string;
  userId: string;
  status: "GOING" | "INTERESTED" | "CHECKED_IN" | "ELIMINATED";
  seed?: number | null;
  user: { id: string; username: string; avatar?: string | null; status: string };
};

export type BracketMatch = { a: string | null; b: string | null; winner: string | null };

export type VexoraEvent = {
  id: string;
  forgeId?: string | null;
  createdById: string;
  type: "EVENT" | "TOURNAMENT";
  status: "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED";
  title: string;
  description?: string | null;
  game?: string | null;
  bannerUrl?: string | null;
  startsAt: string;
  endsAt?: string | null;
  maxParticipants?: number | null;
  prizePool?: string | null;
  bracket?: { rounds: BracketMatch[][]; generatedAt: string } | null;
  createdAt: string;
  forge?: { id: string; name: string; icon?: string | null } | null;
  createdBy?: { id: string; username: string; avatar?: string | null };
  participants?: EventParticipant[];
};

export async function listEvents(accessToken: string, params: { scope?: "upcoming" | "live" | "past"; forgeId?: string; type?: "EVENT" | "TOURNAMENT" } = {}) {
  const response = await api.get<{ events: VexoraEvent[]; selfId: string }>("/api/events", { headers: authHeaders(accessToken), params });
  return response.data;
}

export async function getEvent(accessToken: string, eventId: string) {
  const response = await api.get<{ event: VexoraEvent; selfId: string; canManage: boolean }>(`/api/events/${eventId}`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function createEvent(
  accessToken: string,
  csrfToken: string,
  payload: {
    forgeId?: string;
    type?: "EVENT" | "TOURNAMENT";
    title: string;
    description?: string;
    game?: string;
    bannerUrl?: string;
    startsAt: string;
    endsAt?: string;
    maxParticipants?: number;
    prizePool?: string;
  },
) {
  const response = await api.post<{ event: VexoraEvent }>("/api/events", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function rsvpEvent(accessToken: string, csrfToken: string, eventId: string, status: "GOING" | "INTERESTED") {
  const response = await api.post<{ participant: EventParticipant }>(`/api/events/${eventId}/rsvp`, { status }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function leaveEvent(accessToken: string, csrfToken: string, eventId: string) {
  await api.delete(`/api/events/${eventId}/rsvp`, { headers: authHeaders(accessToken, csrfToken) });
}

export async function startEvent(accessToken: string, csrfToken: string, eventId: string) {
  const response = await api.post<{ event: VexoraEvent }>(`/api/events/${eventId}/start`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function reportMatch(accessToken: string, csrfToken: string, eventId: string, payload: { round: number; match: number; winnerUserId: string }) {
  const response = await api.post<{ event: VexoraEvent; champion: string | null }>(`/api/events/${eventId}/matches`, payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function deleteEvent(accessToken: string, csrfToken: string, eventId: string) {
  await api.delete(`/api/events/${eventId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export type ProfileSummary = {
  user: {
    id: string;
    username: string;
    displayName?: string | null;
    avatar?: string | null;
    banner?: string | null;
    bio?: string | null;
    clanTag?: string | null;
    status: "ONLINE" | "IDLE" | "DND" | "OFFLINE";
    premium: boolean;
    premiumTier: string;
    isStaff: boolean;
    isRep: boolean;
    isPartner: boolean;
    ageVerificationLevel?: AgeVerificationLevel;
    isCreator: boolean;
    creatorStatus: "OFFLINE" | "LIVE";
    livePlatform?: string | null;
    liveStreamTitle?: string | null;
    liveStreamUrl?: string | null;
    liveGameCategory?: string | null;
    liveViewerCount: number;
    liveStartedAt?: string | null;
    reputation: number;
    socialLinks?: Record<string, string | null> | null;
    avatarConfig?: AvatarConfig | null;
    profileEmote?: Pick<CosmeticItem, "id" | "key" | "name" | "description" | "rarity" | "color" | "metadata" | "slot"> | null;
    equippedCosmetics?: Array<Pick<CosmeticItem, "id" | "key" | "name" | "rarity" | "color" | "metadata" | "slot">>;
    createdAt: string;
    lastSeenAt?: string | null;
    points: number;
    /** App badge keys (see brand-badges.ts): Beta User and a member rank for everyone, plus any given by an admin. */
    badges?: string[];
    _count: { followers: number; following: number; posts: number; medals: number; memberships: number };
  };
  isSelf: boolean;
  isFollowing: boolean;
  followsYou: boolean;
  friendship?: { id: string; status: "PENDING" | "ACCEPTED" | "BLOCKED"; incoming: boolean } | null;
  /** You blocked this person. */
  blockedByMe?: boolean;
};

export async function getProfileSummary(accessToken: string, userId: string | "me") {
  const response = await api.get<ProfileSummary>(`/api/social/users/${userId}/summary`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function followUser(accessToken: string, csrfToken: string, userId: string) {
  const response = await api.post<{ following: boolean }>(`/api/social/follow/${userId}`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function unfollowUser(accessToken: string, csrfToken: string, userId: string) {
  const response = await api.delete<{ following: boolean }>(`/api/social/follow/${userId}`, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type Post = {
  id: string;
  authorId: string;
  kind: "POST" | "CLIP";
  content: string;
  mediaUrl?: string | null;
  tags: string[];
  createdAt: string;
  liked: boolean;
  author: { id: string; username: string; displayName?: string | null; avatar?: string | null; isStaff: boolean; isPartner: boolean; isCreator: boolean };
  _count: { likes: number; comments?: number };
};

export async function listPosts(
  accessToken: string,
  params: { authorId?: string | "me"; kind?: "POST" | "CLIP"; scope?: "following" | "all"; cursor?: string | null; limit?: number } = {},
) {
  const { cursor, ...rest } = params;
  const response = await api.get<{ posts: Post[]; nextCursor: string | null }>("/api/social/posts", { headers: authHeaders(accessToken), params: cursor ? { ...rest, cursor } : rest });
  return response.data;
}

export async function createPost(accessToken: string, csrfToken: string, payload: { kind?: "POST" | "CLIP"; content: string; mediaUrl?: string; tags?: string[] }) {
  const response = await api.post<{ post: Post }>("/api/social/posts", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function deletePost(accessToken: string, csrfToken: string, postId: string) {
  await api.delete(`/api/social/posts/${postId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export type PostComment = {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
  author: { id: string; username: string; displayName?: string | null; avatar?: string | null; isStaff: boolean };
};

export async function listPostComments(accessToken: string, postId: string) {
  const response = await api.get<{ comments: PostComment[] }>(`/api/social/posts/${postId}/comments`, { headers: authHeaders(accessToken) });
  return response.data.comments;
}

export async function addPostComment(accessToken: string, csrfToken: string, postId: string, content: string) {
  const response = await api.post<{ comment: PostComment }>(`/api/social/posts/${postId}/comments`, { content }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data.comment;
}

export async function deletePostComment(accessToken: string, csrfToken: string, commentId: string) {
  await api.delete(`/api/social/comments/${commentId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export async function togglePostLike(accessToken: string, csrfToken: string, postId: string) {
  const response = await api.post<{ liked: boolean; likes: number }>(`/api/social/posts/${postId}/like`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type CosmeticSlot = "HEAD" | "FACE" | "TOP" | "BOTTOM" | "SHOES" | "BACK" | "ACCESSORY" | "EMOTE";
export type CosmeticRarity = "COMMON" | "RARE" | "EPIC" | "LEGENDARY" | "MYTHIC";

export type CosmeticItem = {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  slot: CosmeticSlot;
  rarity: CosmeticRarity;
  priceCoins: number;
  imageUrl?: string | null;
  color?: string | null;
  metadata?: { accent?: string } | null;
  owned: boolean;
  equipped: boolean;
  acquiredAt?: string;
};

export type Loadout = Partial<Record<CosmeticSlot, string>>;
export type LoadoutPreset = { id: string; name: string; loadout: Loadout; createdAt: string };

export async function getCosmeticCatalog(accessToken: string, slot?: CosmeticSlot) {
  const response = await api.get<{ items: CosmeticItem[]; loadout: Loadout; coins: number }>("/api/cosmetics/catalog", { headers: authHeaders(accessToken), params: slot ? { slot } : {} });
  return response.data;
}

export async function getCosmeticInventory(accessToken: string) {
  const response = await api.get<{ items: CosmeticItem[]; loadout: Loadout; coins: number; presets: LoadoutPreset[]; maxPresets: number }>("/api/cosmetics/inventory", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function purchaseCosmetic(accessToken: string, csrfToken: string, itemId: string) {
  const response = await api.post<{ item: CosmeticItem; coins: number }>(`/api/cosmetics/${itemId}/purchase`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function setLoadoutSlot(accessToken: string, csrfToken: string, slot: CosmeticSlot, itemId: string | null) {
  const response = await api.put<{ loadout: Loadout }>("/api/cosmetics/loadout", { slot, itemId }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type AvatarConfig = {
  body: "slim" | "athletic" | "broad";
  skin: string;
  hair: "spiky" | "fade" | "curls" | "long" | "bun" | "buzz" | "mohawk" | "none";
  hairColor: string;
  hairLength: number;
  eyes: "sharp" | "round" | "calm" | "visor";
  eyeColor: string;
  face: "neutral" | "smirk" | "focused" | "grin";
  accessory: "none" | "shades" | "headset" | "mask" | "bandana";
  topColor: string;
  bottomColor: string;
  shoeColor: string;
  accent: string;
  background: "city" | "forge" | "void" | "arena";
  outfit: "base" | "cyber" | "shadow" | "knight" | "street" | "sorceress" | "nomad";
  /** The 3D design (see components/avatar3d/design.ts). Normalised by the builder when loaded. */
  design?: unknown;
};

export type AvatarPreset = { id: string; name: string; tagline?: string | null; config: AvatarConfig; createdAt: string; isPublic: boolean; previewUrl?: string | null };

export async function getAvatar(accessToken: string) {
  const response = await api.get<{ config: AvatarConfig; presets: AvatarPreset[]; maxPresets: number; mainPresetId: string | null }>("/api/avatar", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function saveAvatar(accessToken: string, csrfToken: string, config: AvatarConfig) {
  const response = await api.put<{ config: AvatarConfig }>("/api/avatar", config, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function createAvatarPreset(accessToken: string, csrfToken: string, payload: { name: string; tagline?: string; config: AvatarConfig }) {
  const response = await api.post<{ preset: AvatarPreset }>("/api/avatar/presets", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

/** Renames, changes the privacy setting, or replaces the design of a saved avatar. */
export async function updateAvatarPreset(
  accessToken: string,
  csrfToken: string,
  presetId: string,
  payload: { name?: string; tagline?: string; config?: AvatarConfig; isPublic?: boolean; previewUrl?: string | null },
) {
  const response = await api.patch<{ preset: AvatarPreset }>(`/api/avatar/presets/${presetId}`, payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function deleteAvatarPreset(accessToken: string, csrfToken: string, presetId: string) {
  await api.delete(`/api/avatar/presets/${presetId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export async function applyAvatarPreset(accessToken: string, csrfToken: string, presetId: string) {
  const response = await api.post<{ config: AvatarConfig }>(`/api/avatar/presets/${presetId}/apply`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type DiscoverForge = {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  banner?: string | null;
  inviteCode: string;
  category: string;
  tags: string[];
  featured: boolean;
  createdAt: string;
  memberCount: number;
  channelCount: number;
  joined: boolean;
};

export async function getDiscover(accessToken: string, params: { category?: string; q?: string } = {}) {
  const response = await api.get<{
    categories: string[];
    featured: DiscoverForge[];
    recommended: DiscoverForge[];
    popularTags: Array<{ tag: string; score: number }>;
    forges: DiscoverForge[];
  }>("/api/discover", { headers: authHeaders(accessToken), params });
  return response.data;
}

export type PrivacySettings = {
  showOnlineStatus: boolean;
  allowFriendRequests: boolean;
  allowDmsFromFriends: boolean;
  allowDmsFromMembers: boolean;
  showActivity: boolean;
  showJoinedServers: boolean;
  contentFilter: "off" | "friends" | "everyone";
};

export type NotificationPreferences = {
  mentions: boolean;
  directMessages: boolean;
  friendRequests: boolean;
  eventReminders: boolean;
  liveAlerts: boolean;
  system: boolean;
  sounds: boolean;
  push: boolean;
  /** Inbox only (no push, no sound) during this daily window, in timeZone. */
  quietHours: { enabled: boolean; start: string; end: string; timeZone: string };
};

export type AppearancePreferences = {
  accent: "gold" | "ember" | "ice" | "violet";
  density: "cozy" | "compact";
  fontScale: "small" | "default" | "large";
  reduceMotion: boolean;
  showAvatarsInChat: boolean;
  // Appearance & Sounds. Optional so an older server without them still works; lib/appearance/preferences.ts fills defaults.
  theme?: "forge-dark" | "midnight-neon" | "cyber-grid" | "ember-forge" | "frost" | "aurora" | "minimal-dark" | "high-contrast";
  animation?: "full" | "subtle" | "off";
  decorativeEffects?: boolean;
  noFlashing?: boolean;
  seasonal?: boolean;
  loadingStyle?: "forge" | "pulse" | "minimal";
  easterEggs?: boolean;
};

export type SoundPreferences = {
  enabled: boolean;
  volume: number;
  pack: "forge" | "soft";
  voice: boolean;
  screenShare: boolean;
  ui: boolean;
  seasonal: boolean;
  easterEggs: boolean;
};

export type VoicePreferences = {
  inputDeviceId: string | null;
  outputDeviceId: string | null;
  inputMode: "voice" | "ptt";
  inputVolume: number;
  outputVolume: number;
  noiseSuppression: boolean;
  echoCancellation: boolean;
  cameraDeviceId: string | null;
};

export type Preferences = {
  notifications: NotificationPreferences;
  appearance: AppearancePreferences;
  /** Missing on servers older than Appearance & Sounds. */
  sounds?: SoundPreferences;
  voice: VoicePreferences;
  home: HomePreferences;
};

export type SettingsPayload = {
  account: {
    id: string;
    username: string;
    displayName?: string | null;
    email: string;
    emailVerified: boolean;
    bio?: string | null;
    clanTag?: string | null;
    avatar?: string | null;
    banner?: string | null;
    appRole: string;
    premiumTier: string;
    createdAt: string;
  };
  privacy: PrivacySettings;
  preferences: Preferences;
  linkedAccounts: Record<string, string | null>;
  sessions: ActiveSession[];
  twoFactor: { enabled: boolean; available: boolean };
};

export async function getSettings(accessToken: string) {
  const response = await api.get<SettingsPayload>("/api/settings", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function updateAccountSettings(accessToken: string, csrfToken: string, payload: { displayName?: string | null; email?: string; bio?: string | null; clanTag?: string | null; code?: string; password?: string }) {
  const response = await api.patch<{ account: SettingsPayload["account"] }>("/api/settings/account", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function updatePrivacySettings(accessToken: string, csrfToken: string, privacy: PrivacySettings) {
  const response = await api.put<{ privacy: PrivacySettings }>("/api/settings/privacy", privacy, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type HomeWidgetId = "hero" | "stats" | "event" | "activity" | "creators" | "live" | "actions" | "posts" | "jackpot" | "shop";
/** Saved Home layout. Empty = default; widgets missing from the list are appended. */
export type HomePreferences = { widgets: Array<{ id: HomeWidgetId; visible: boolean }> };

export async function updatePreferences(
  accessToken: string,
  csrfToken: string,
  payload: { notifications?: Partial<NotificationPreferences>; appearance?: Partial<AppearancePreferences>; sounds?: Partial<SoundPreferences>; voice?: Partial<VoicePreferences>; home?: HomePreferences },
) {
  const response = await api.put<{ preferences: Preferences }>("/api/settings/preferences", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function updateLinkedAccounts(accessToken: string, csrfToken: string, payload: Record<string, string | null>) {
  const response = await api.put<{ linkedAccounts: Record<string, string | null> }>("/api/settings/linked-accounts", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function changePassword(accessToken: string, csrfToken: string, payload: { currentPassword: string; newPassword: string; code?: string }) {
  const response = await api.post<{ ok: true; message: string }>("/api/settings/password", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function revokeSession(accessToken: string, csrfToken: string, sessionId: string) {
  await api.delete(`/api/settings/sessions/${sessionId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export type ActiveSession = {
  id: string;
  /** True for the session this browser is using. */
  current: boolean;
  deviceLabel: string;
  ipPrefix: string | null;
  signedInAt: string;
  lastUsedAt: string;
  createdAt: string;
  expiresAt: string;
};

/** Signs out every session except this one. */
export async function revokeOtherSessions(accessToken: string, csrfToken: string) {
  const response = await api.delete<{ ok: true; signedOut: number }>("/api/settings/sessions", { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

// ===========================================================================
// Account protection: email + phone verification, two-factor
// ===========================================================================

export type ProtectionStatus = {
  emailVerified: boolean;
  phoneVerified: boolean;
  phoneNumber: string | null;
  email: string;
  twoFactorEnabled: boolean;
  twoFactorChannels: string[];
  /** Authenticator-app two-factor is on. */
  totpEnabled?: boolean;
  recoveryCodesLeft?: number;
  complete: boolean;
};

export async function startTotpSetup(accessToken: string, csrfToken: string, password: string) {
  const response = await api.post<{ secret: string; otpauthUrl: string }>("/api/verification/two-factor/totp/setup", { password }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function enableTotp(accessToken: string, csrfToken: string, code: string) {
  const response = await api.post<{ ok: true; recoveryCodes: string[]; protection: ProtectionStatus }>("/api/verification/two-factor/totp/enable", { code }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function disableTotp(accessToken: string, csrfToken: string, code: string) {
  const response = await api.post<{ ok: true; protection: ProtectionStatus }>("/api/verification/two-factor/totp/disable", { code }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function regenerateRecoveryCodes(accessToken: string, csrfToken: string, code: string) {
  const response = await api.post<{ ok: true; recoveryCodes: string[]; protection: ProtectionStatus }>("/api/verification/two-factor/totp/recovery-codes", { code }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

// --- message reports --------------------------------------------------------

export type ReportReason = "SPAM" | "HARASSMENT" | "HATE" | "SEXUAL" | "VIOLENCE" | "SELF_HARM" | "SCAM" | "OTHER";
export type ReportStatus = "OPEN" | "RESOLVED" | "DISMISSED";

export type MessageReport = {
  id: string;
  kind: "CHANNEL" | "DM";
  messageId: string;
  forgeId: string | null;
  channelId: string | null;
  channelName?: string | null;
  threadId: string | null;
  authorId: string | null;
  authorUsername: string | null;
  contentSnapshot: string;
  attachmentsSnapshot: string[];
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  resolutionNote: string | null;
  handledAt: string | null;
  createdAt: string;
  reporter: { id: string; username: string } | null;
  handledBy: { id: string; username: string } | null;
};

export async function reportMessage(accessToken: string, csrfToken: string, payload: { kind: "CHANNEL" | "DM"; messageId: string; reason: ReportReason; details?: string }) {
  const response = await api.post<{ ok: true; reportId: string; duplicate?: boolean }>("/api/reports", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function listForgeReports(accessToken: string, forgeId: string, status: ReportStatus | "ALL" = "OPEN") {
  const response = await api.get<{ reports: MessageReport[]; openCount: number }>(`/api/reports/forge/${forgeId}`, { headers: authHeaders(accessToken), params: { status } });
  return response.data;
}

export async function listStaffReports(accessToken: string, params: { status?: ReportStatus | "ALL"; kind?: "CHANNEL" | "DM" } = {}) {
  const response = await api.get<{ reports: MessageReport[]; openCount: number }>("/api/reports/staff", { headers: authHeaders(accessToken), params });
  return response.data;
}

export type VacBanRow = {
  id: string;
  userId: string;
  reason: string;
  category: string | null;
  source: "STAFF" | "AUTO";
  evidence: string | null;
  until: string | null;
  createdAt: string;
  needsReview: boolean;
  appealedAt: string | null;
  appealNote: string | null;
  user: { username: string };
};

export async function listVacBans(accessToken: string) {
  const response = await api.get<{ bans: VacBanRow[] }>("/api/admin/vac-bans", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function reviewVacBan(accessToken: string, csrfToken: string, banId: string, payload: { decision: "CONFIRM" | "LIFT"; note?: string }) {
  const response = await api.post<{ ok: boolean; decision: string }>(`/api/admin/vac-bans/${banId}/review`, payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

/** A banned person's appeal. Sent without signing in; the reply never says whether the account exists or is banned. */
export async function submitVacAppeal(payload: { email: string; password: string; note: string }) {
  const response = await api.post<{ ok: boolean; message: string }>("/api/auth/vac-appeal", payload);
  return response.data;
}

export async function handleReport(accessToken: string, csrfToken: string, reportId: string, payload: { status: ReportStatus; note?: string; deleteMessage?: boolean }) {
  const response = await api.patch<{ report: MessageReport; messageDeleted: boolean }>(`/api/reports/${reportId}`, payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

// --- per-server notification settings ----------------------------------------

export type ForgeNotificationSettings = {
  notifyLevel: "ALL" | "MENTIONS" | "NONE";
  suppressEveryone: boolean;
  muted: boolean;
  mutedUntil: string | null;
  mutedForever: boolean;
};

export async function getForgeNotificationSettings(accessToken: string, forgeId: string) {
  const response = await api.get<ForgeNotificationSettings>(`/api/forges/${forgeId}/notification-settings`, { headers: authHeaders(accessToken) });
  return response.data;
}

/** muteMinutes: 0 unmutes, -1 mutes until turned back on. */
export async function updateForgeNotificationSettings(
  accessToken: string,
  csrfToken: string,
  forgeId: string,
  payload: { notifyLevel?: ForgeNotificationSettings["notifyLevel"]; muteMinutes?: -1 | 0 | 15 | 60 | 180 | 480 | 1440; suppressEveryone?: boolean },
) {
  const response = await api.put<ForgeNotificationSettings>(`/api/forges/${forgeId}/notification-settings`, payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type SendCodeResult = { ok: true; sentTo?: string; transport?: string; devCode?: string; alreadyVerified?: boolean };

export async function getProtectionStatus(accessToken: string) {
  const response = await api.get<{ protection: ProtectionStatus; delivery: { email: string; sms: string } }>("/api/verification/status", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function sendEmailCode(accessToken: string, csrfToken: string) {
  const response = await api.post<SendCodeResult>("/api/verification/email/send", {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function confirmEmailCode(accessToken: string, csrfToken: string, code: string) {
  const response = await api.post<{ ok: true; protection: ProtectionStatus }>("/api/verification/email/confirm", { code }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function sendPhoneCode(accessToken: string, csrfToken: string, phoneNumber: string, password: string) {
  const response = await api.post<SendCodeResult>("/api/verification/phone/send", { phoneNumber, password }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function confirmPhoneCode(accessToken: string, csrfToken: string, code: string) {
  const response = await api.post<{ ok: true; protection: ProtectionStatus }>("/api/verification/phone/confirm", { code }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function removePhone(accessToken: string, csrfToken: string, password: string) {
  const response = await api.delete<{ ok: true; protection: ProtectionStatus }>("/api/verification/phone", { headers: authHeaders(accessToken, csrfToken), data: { password } });
  return response.data;
}

export async function sendTwoFactorChallenge(accessToken: string, csrfToken: string) {
  const response = await api.post<{ ok: true; channels: string[]; devCode?: string }>("/api/verification/two-factor/challenge", {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function setTwoFactor(accessToken: string, csrfToken: string, payload: { enabled: boolean; channels?: Array<"EMAIL" | "SMS">; code?: string }) {
  const response = await api.put<{ ok: true; protection: ProtectionStatus }>("/api/verification/two-factor", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function sendSensitiveChallenge(accessToken: string, csrfToken: string) {
  const response = await api.post<{ ok: true; devCode?: string }>("/api/settings/sensitive-challenge", {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function removeFriend(accessToken: string, csrfToken: string, friendshipId: string) {
  await api.delete(`/api/friends/${friendshipId}`, { headers: authHeaders(accessToken, csrfToken) });
}

export type SearchMessage = Message & { channel: { id: string; name: string; forgeId: string } };

export type SearchFilters = { text: string; from: string[]; in: string[]; has: string[]; mentions: string[]; before: string | null; after: string | null; pinned: boolean | null };

export async function searchMessages(accessToken: string, q: string, forgeId?: string) {
  const response = await api.get<{ messages: SearchMessage[]; filters?: SearchFilters }>("/api/search/messages", { headers: authHeaders(accessToken), params: { q, forgeId } });
  return response.data;
}

export async function searchForges(accessToken: string, q: string) {
  const response = await api.get<{ forges: Forge[] }>("/api/search/forges", { headers: authHeaders(accessToken), params: { q } });
  return response.data;
}

export async function setLiveStatus(accessToken: string, csrfToken: string, payload: { live: boolean; platform?: "Twitch" | "Kick" | "YouTube" | "TikTok" | "Nexus Forge"; title?: string; url?: string; game?: string }) {
  const response = await api.put<{ live: { creatorStatus: "LIVE" | "OFFLINE"; livePlatform?: string | null; liveStreamTitle?: string | null; liveStreamUrl?: string | null; liveGameCategory?: string | null; liveStartedAt?: string | null } }>("/api/social/live", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function setPresenceStatus(accessToken: string, csrfToken: string, status: "ONLINE" | "IDLE" | "DND" | "INVISIBLE") {
  const response = await api.put<{ status: "ONLINE" | "IDLE" | "DND" | "OFFLINE"; chosen: string }>("/api/social/status", { status }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type EconomyAccountSummary = {
  id: string;
  currencyType: string;
  balance: string;
  frozenBalance: string;
  lifetimeEarnings: string;
  lastSyncAt: string;
  transactions?: Array<{ id: string; amount: string; type: string; reason: string; referenceId?: string | null; timestamp: string }>;
};

export async function getEconomyAccounts(accessToken: string, userId: string) {
  const response = await api.get<EconomyAccountSummary[]>(`/api/economy/${userId}`, { headers: authHeaders(accessToken) });
  return response.data;
}

// ---- Age verification -------------------------------------------------------

export type AgeDocumentType = "DRIVERS_LICENSE" | "PASSPORT" | "NATIONAL_ID" | "OTHER";
export type AgeReviewStatus = "PENDING" | "APPROVED" | "REJECTED";

export type AgeSummary = {
  level: AgeVerificationLevel;
  birthdate: string | null;
  age: number | null;
  isAdult: boolean;
  verifiedAt: string | null;
  minimumAge: number;
  review: { id: string; status: AgeReviewStatus; documentType: AgeDocumentType; submittedAt: string; reviewedAt: string | null; rejectionReason: string | null } | null;
};

export async function getAgeSummary(accessToken: string) {
  const response = await api.get<AgeSummary>("/api/age-verification", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function attestAge(accessToken: string, csrfToken: string, birthdate: string) {
  const response = await api.post<{ ok: true; summary: AgeSummary }>("/api/age-verification/attest", { birthdate, confirm: true }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function submitAgeDocument(accessToken: string, csrfToken: string, payload: { documentType: AgeDocumentType; document: string; selfie?: string; birthdate?: string }) {
  const response = await api.post<{ ok: true; summary: AgeSummary }>("/api/age-verification/submit", payload, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function withdrawAgeSubmission(accessToken: string, csrfToken: string) {
  const response = await api.delete<{ ok: true; summary: AgeSummary }>("/api/age-verification/submit", { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type AgeReviewItem = {
  id: string;
  status: AgeReviewStatus;
  documentType: AgeDocumentType;
  declaredBirthdate: string;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  hasSelfie: boolean;
  user: { id: string; username: string; email: string; avatar: string | null; birthdate: string | null; ageVerificationLevel: AgeVerificationLevel; createdAt: string };
  reviewer: { id: string; username: string } | null;
};

export async function getAgeReviewQueue(accessToken: string, status: AgeReviewStatus = "PENDING") {
  const response = await api.get<{ items: AgeReviewItem[]; counts: Partial<Record<AgeReviewStatus, number>> }>("/api/admin/age-verification", { headers: authHeaders(accessToken), params: { status } });
  return response.data;
}

export async function fetchAgeReviewFile(accessToken: string, id: string, kind: "document" | "selfie") {
  const response = await api.get<Blob>(`/api/admin/age-verification/${id}/file/${kind}`, { headers: authHeaders(accessToken), responseType: "blob" });
  return response.data;
}

export async function approveAgeReview(accessToken: string, csrfToken: string, id: string) {
  const response = await api.post<{ ok: true }>(`/api/admin/age-verification/${id}/approve`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function rejectAgeReview(accessToken: string, csrfToken: string, id: string, reason?: string) {
  const response = await api.post<{ ok: true }>(`/api/admin/age-verification/${id}/reject`, { reason }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function getVoiceOccupancy(accessToken: string, forgeId: string) {
  const response = await api.get<{ channels: Array<{ channelId: string; userIds: string[] }> }>(`/api/forges/${forgeId}/voice-occupancy`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function saveLoadoutPreset(accessToken: string, csrfToken: string, name: string) {
  const response = await api.post<{ preset: LoadoutPreset; presets: LoadoutPreset[] }>("/api/cosmetics/presets", { name }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function applyLoadoutPreset(accessToken: string, csrfToken: string, presetId: string) {
  const response = await api.post<{ loadout: Loadout }>(`/api/cosmetics/presets/${presetId}/apply`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function deleteLoadoutPreset(accessToken: string, csrfToken: string, presetId: string) {
  const response = await api.delete<{ presets: LoadoutPreset[] }>(`/api/cosmetics/presets/${presetId}`, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type AchievementEntry = { key: string; name: string; description: string; icon: string; unlocked: boolean; unlockedAt: string | null; met: boolean };

export async function getUserAchievements(accessToken: string, userId: string) {
  const response = await api.get<{ achievements: AchievementEntry[] }>(`/api/profiles/users/${userId}/achievements`, { headers: authHeaders(accessToken) });
  return response.data;
}

export type StreamSessionSummary = { id: string; platform: string; title: string | null; game: string | null; url: string | null; startedAt: string; endedAt: string | null; peakViewers: number };

export async function getUserStreams(accessToken: string, userId: string | "me") {
  const response = await api.get<{ streams: StreamSessionSummary[] }>(`/api/social/users/${userId}/streams`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function listPinnedMessages(accessToken: string, channelId: string) {
  const response = await api.get<{ messages: Message[] }>(`/api/messages/${channelId}/pins`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function pinMessage(accessToken: string, csrfToken: string, messageId: string, pinned: boolean) {
  const response = pinned
    ? await api.post<{ message: Message }>(`/api/messages/${messageId}/pin`, {}, { headers: authHeaders(accessToken, csrfToken) })
    : await api.delete<{ message: Message }>(`/api/messages/${messageId}/pin`, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function completeOnboarding(accessToken: string, csrfToken: string) {
  const response = await api.post<{ ok: true }>("/api/settings/onboarded", {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function getDmUnread(accessToken: string) {
  const response = await api.get<{ unread: number; threads: Array<{ threadId: string; unread: number }> }>("/api/dms/unread", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function markDmThreadRead(accessToken: string, csrfToken: string, threadId: string) {
  const response = await api.post<{ ok: true }>(`/api/dms/threads/${threadId}/read`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

/** Leave a group DM (one-to-one conversations can't be left; block the player instead). */
export async function leaveDmGroup(accessToken: string, csrfToken: string, threadId: string) {
  const response = await api.post<{ ok: true }>(`/api/dms/threads/${encodeURIComponent(threadId)}/leave`, {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type DailyRewardStatus = { claimedToday: boolean; streak: number; nextAmount: string; nextResetAt: string; lastClaimAt: string | null };

export async function getDailyReward(accessToken: string) {
  const response = await api.get<DailyRewardStatus>("/api/economy/daily/status", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function claimDailyReward(accessToken: string, csrfToken: string) {
  const response = await api.post<{ ok: true; amount: string; streak: number; status: DailyRewardStatus }>("/api/economy/daily/claim", {}, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export type CoinTransaction = {
  id: string;
  /** Signed, as a string (BigInt on the server). Negative = coins left the account. */
  amount: string;
  type: string;
  reason: string | null;
  balanceAfter: string | null;
  timestamp: string;
  counterpartyUsername: string | null;
  note: string | null;
};

export type CoinHistoryKind = "all" | "in" | "out";

export async function getCoinHistory(accessToken: string, options: { cursor?: string | null; kind?: CoinHistoryKind } = {}) {
  const params = new URLSearchParams();
  if (options.cursor) params.set("cursor", options.cursor);
  if (options.kind && options.kind !== "all") params.set("kind", options.kind);
  const query = params.toString();
  const response = await api.get<{ transactions: CoinTransaction[]; nextCursor: string | null }>(`/api/economy/me/transactions${query ? `?${query}` : ""}`, { headers: authHeaders(accessToken) });
  return response.data;
}

export type CoinTransferLimits = { min: string; max: string; dailyCap: string; sentToday: string; remainingToday: string; canSendAt: string | null };

export async function getCoinTransferLimits(accessToken: string) {
  const response = await api.get<CoinTransferLimits>("/api/economy/me/transfer-limits", { headers: authHeaders(accessToken) });
  return response.data;
}

export type JackpotRound = {
  id: string;
  number: number;
  status: "OPEN" | "SETTLED" | "REFUNDED";
  ticketPrice: string;
  seedAmount: string;
  pot: string;
  projectedPayout: string;
  rakeBps: number;
  totalTickets: number;
  opensAt: string;
  closesAt: string;
  serverSeedHash: string;
  /** Revealed only after the draw. */
  serverSeed: string | null;
  drawnAt: string | null;
  winningTicket: number | null;
  payout: string | null;
  winner: { id: string; username: string; displayName: string | null; avatar: string | null } | null;
};

export type JackpotCurrent = {
  round: JackpotRound;
  myTickets: number;
  playerCount: number;
  rules: { maxTicketsPerPlayer: number; minPlayers: number };
  recent: JackpotRound[];
};

export async function getJackpotCurrent(accessToken: string) {
  const response = await api.get<JackpotCurrent>("/api/jackpot/current", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function buyJackpotTickets(accessToken: string, csrfToken: string, input: { count: number; idempotencyKey: string }) {
  const response = await api.post<{ ok: true; round: JackpotRound; myTickets: number; balance: string }>("/api/jackpot/tickets", input, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function sendCoins(accessToken: string, csrfToken: string, input: { recipient: string; amount: string; note?: string; idempotencyKey: string }) {
  const response = await api.post<{ ok: true; balance: string; amount: string; recipient: { id: string; username: string; displayName: string | null } }>(
    "/api/economy/transfer",
    input,
    { headers: authHeaders(accessToken, csrfToken) },
  );
  return response.data;
}

// ===========================================================================
// Support tickets
// ===========================================================================

export type SupportCategory = "ACCOUNT" | "BILLING" | "BUG" | "REPORT_USER" | "FORGE" | "OTHER";
export type SupportStatus = "OPEN" | "WAITING_ON_USER" | "RESOLVED" | "CLOSED";
type SupportPerson = { id: string; username: string; displayName: string | null; avatar: string | null; email?: string };

export type SupportTicketSummary = {
  id: string;
  number: number;
  subject: string;
  category: SupportCategory;
  status: SupportStatus;
  createdAt: string;
  lastActivityAt: string;
  user: SupportPerson;
  lastMessage: { body: string; fromStaff: boolean; createdAt: string } | null;
  messageCount: number;
};

export type SupportMessage = { id: string; body: string; fromStaff: boolean; createdAt: string; author: SupportPerson };
export type SupportTicketDetail = Omit<SupportTicketSummary, "lastMessage" | "messageCount"> & { messages: SupportMessage[] };

export async function getSupportMe(accessToken: string) {
  const response = await api.get<{ staff: boolean; maxOpen: number }>("/api/support/me", { headers: authHeaders(accessToken) });
  return response.data;
}

export async function listSupportTickets(accessToken: string, scope: "mine" | "all", status: SupportStatus | "unresolved" | "any" = "any") {
  const response = await api.get<{ tickets: SupportTicketSummary[] }>(`/api/support/tickets?scope=${scope}&status=${status}`, { headers: authHeaders(accessToken) });
  return response.data.tickets;
}

export async function getSupportTicket(accessToken: string, ticketId: string) {
  const response = await api.get<{ ticket: SupportTicketDetail; staff: boolean }>(`/api/support/tickets/${ticketId}`, { headers: authHeaders(accessToken) });
  return response.data;
}

export async function createSupportTicket(accessToken: string, csrfToken: string, input: { subject: string; category: SupportCategory; body: string }) {
  const response = await api.post<{ ticket: { id: string; number: number } }>("/api/support/tickets", input, { headers: authHeaders(accessToken, csrfToken) });
  return response.data.ticket;
}

export async function replySupportTicket(accessToken: string, csrfToken: string, ticketId: string, body: string) {
  const response = await api.post<{ message: SupportMessage; status: SupportStatus }>(`/api/support/tickets/${ticketId}/messages`, { body }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data;
}

export async function setSupportTicketStatus(accessToken: string, csrfToken: string, ticketId: string, status: SupportStatus) {
  const response = await api.patch<{ ticket: { id: string; status: SupportStatus } }>(`/api/support/tickets/${ticketId}`, { status }, { headers: authHeaders(accessToken, csrfToken) });
  return response.data.ticket;
}

export type AdminAnalytics = {
  rangeDays: 7 | 30 | 90;
  /** UTC days, oldest first; every series has one value per day. */
  days: string[];
  series: { signups: number[]; activeUsers: number[]; messages: number[]; posts: number[]; forges: number[]; coinsMinted: number[]; coinsBurned: number[] };
  totals: { signups: number; messages: number; posts: number; forges: number; coinsMinted: number; coinsBurned: number; activeUsersPeak: number; activeUsersToday: number };
  topForges: Array<{ id: string; name: string; messages: number; members: number }>;
};

export async function getAdminAnalytics(accessToken: string, days: 7 | 30 | 90) {
  const response = await api.get<AdminAnalytics>(`/api/admin/analytics?days=${days}`, { headers: authHeaders(accessToken) });
  return response.data;
}

// ---------------------------------------------------------------- saved messages & notes (only you see these)
export type SavedKind = "CHANNEL" | "DM";
export type SavedItem = {
  id: string;
  kind: SavedKind;
  savedAt: string;
  message: { id: string; content: string; createdAt: string; attachments: number; author: { id: string | null; username: string; avatar?: string | null } | null };
  where: { forgeId?: string; forgeName?: string; forgeIcon?: string | null; channelId?: string; channelName?: string; threadId?: string | null; dmThreadId?: string; label?: string };
};

export async function listSaved(accessToken: string) {
  return (await api.get<{ items: SavedItem[] }>("/api/me/saved", { headers: authHeaders(accessToken) })).data;
}

export async function listSavedIds(accessToken: string) {
  return (await api.get<{ channel: string[]; dm: string[] }>("/api/me/saved/ids", { headers: authHeaders(accessToken) })).data;
}

export async function setSaved(accessToken: string, csrfToken: string, kind: SavedKind, messageId: string, saved: boolean) {
  if (saved) await api.put("/api/me/saved", { kind, messageId }, { headers: authHeaders(accessToken, csrfToken) });
  else await api.delete(`/api/me/saved/${kind}/${messageId}`, { headers: authHeaders(accessToken, csrfToken) });
  return saved;
}

export async function getUserNote(accessToken: string, userId: string) {
  return (await api.get<{ note: string; updatedAt: string | null }>(`/api/me/notes/${userId}`, { headers: authHeaders(accessToken) })).data;
}

export async function saveUserNote(accessToken: string, csrfToken: string, userId: string, note: string) {
  return (await api.put<{ note: string }>(`/api/me/notes/${userId}`, { note }, { headers: authHeaders(accessToken, csrfToken) })).data;
}

// ---------------------------------------------------------------- plans (what each Core+ tier unlocks)
export type PlanTierCode = "NONE" | "CORE" | "PLUS" | "ELITE" | "INFINITE";
export type PlanInfo = {
  tier: PlanTierCode;
  label: string;
  uploadBytes: number;
  messageLength: number;
  maxServers: number;
  profileBanner: boolean;
  animatedAvatar: boolean;
  ultraVideo: boolean;
};
export type MyLimits = Omit<PlanInfo, "tier"> & { tier: PlanTierCode; enforced: boolean };

export async function getBillingPlans() {
  return (await api.get<{ enforced: boolean; plans: PlanInfo[] }>("/api/billing/plans")).data;
}

export async function getMyLimits(accessToken: string) {
  return (await api.get<{ limits: MyLimits }>("/api/billing/me/limits", { headers: authHeaders(accessToken) })).data.limits;
}

// ---------------------------------------------------------------- what's new (release notes)
export type AppUpdate = { id: string; title: string; body: string; version: string | null; publishedAt: string | null; unseen?: boolean };
export type AppUpdateDraft = { title: string; body: string; version?: string | null };

export async function listUpdates(accessToken: string) {
  return (await api.get<{ updates: AppUpdate[] }>("/api/updates", { headers: authHeaders(accessToken) })).data.updates;
}
// Public developer section: published updates and public bots. No sign-in needed; these are read only.
export type PublicDeveloperUpdate = { id: string; title: string; body: string; version: string | null; publishedAt: string };
export type PublicDeveloperBot = { id: string; name: string; description: string | null; avatar: string | null; createdAt: string };

export async function listPublicDeveloperUpdates() {
  return (await api.get<{ updates: PublicDeveloperUpdate[] }>("/api/public/developers/updates")).data.updates;
}

export async function listPublicDeveloperBots(q?: string) {
  return (await api.get<{ bots: PublicDeveloperBot[] }>("/api/public/developers/bots", { params: q ? { q } : undefined })).data.bots;
}

export async function listUnseenUpdates(accessToken: string) {
  return (await api.get<{ updates: AppUpdate[] }>("/api/updates/unseen", { headers: authHeaders(accessToken) })).data.updates;
}
export async function markUpdatesSeen(accessToken: string, csrfToken: string) {
  await api.post("/api/updates/seen", {}, { headers: authHeaders(accessToken, csrfToken) });
}
export type ProblemKind = "BUG" | "SIGN_IN" | "BILLING" | "SAFETY" | "OTHER";
export type ProblemReportRow = {
  id: string; kind: ProblemKind; message: string; contactEmail: string | null; pageUrl: string | null; userAgent: string | null;
  status: "OPEN" | "RESOLVED"; createdAt: string; resolvedAt: string | null;
  user: { id: string; username: string; email: string } | null;
};

/** "Report a problem" (signed in or out). */
export async function sendProblemReport(payload: { kind: ProblemKind; message: string; contactEmail?: string; pageUrl?: string; website?: string }) {
  return (await api.post<{ ok: true; reference?: string }>("/api/problem-reports", payload)).data;
}
export async function listProblemReports(accessToken: string, status: "OPEN" | "RESOLVED" | "ALL") {
  return (await api.get<{ reports: ProblemReportRow[]; open: number }>("/api/problem-reports", { headers: authHeaders(accessToken), params: { status } })).data;
}
export async function setProblemReportStatus(accessToken: string, csrfToken: string, id: string, status: "OPEN" | "RESOLVED") {
  return (await api.patch<{ ok: true }>(`/api/problem-reports/${id}`, { status }, { headers: authHeaders(accessToken, csrfToken) })).data;
}

export type ErrorEventRow = { id: string; source: "server" | "web" | "csp"; message: string; detail: string | null; path: string | null; count: number; firstSeenAt: string; lastSeenAt: string };

export async function listErrorEvents(accessToken: string) {
  return (await api.get<{ errors: ErrorEventRow[]; total: number }>("/api/errors", { headers: authHeaders(accessToken) })).data;
}
export async function resolveErrorEvent(accessToken: string, csrfToken: string, id?: string) {
  await api.delete(id ? `/api/errors/${id}` : "/api/errors", { headers: authHeaders(accessToken, csrfToken) });
}

export async function listAllUpdatesForStaff(accessToken: string) {
  return (await api.get<{ updates: AppUpdate[] }>("/api/updates/admin", { headers: authHeaders(accessToken) })).data.updates;
}
export async function saveUpdate(accessToken: string, csrfToken: string, draft: AppUpdateDraft, id?: string) {
  const headers = { headers: authHeaders(accessToken, csrfToken) };
  return id
    ? (await api.patch<{ update: AppUpdate }>(`/api/updates/admin/${id}`, draft, headers)).data.update
    : (await api.post<{ update: AppUpdate }>("/api/updates/admin", draft, headers)).data.update;
}
export async function publishUpdate(accessToken: string, csrfToken: string, id: string) {
  return (await api.post<{ update: AppUpdate }>(`/api/updates/admin/${id}/publish`, {}, { headers: authHeaders(accessToken, csrfToken) })).data.update;
}
export async function deleteUpdate(accessToken: string, csrfToken: string, id: string) {
  await api.delete(`/api/updates/admin/${id}`, { headers: authHeaders(accessToken, csrfToken) });
}
