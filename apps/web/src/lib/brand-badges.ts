import type { User } from "@/lib/api";

export type PremiumTierLogoKey = "CORE" | "PLUS" | "ELITE" | "INFINITE";
export type BadgeRarity = "common" | "rare" | "epic" | "legendary";

export type BrandBadge = {
  key: string;
  label: string;
  /** The poster artwork shown in the badge's detail view; not every badge has one. */
  src?: string;
  rarity: BadgeRarity;
  description: string;
};

export const premiumTierLogos: Record<PremiumTierLogoKey, BrandBadge> = {
  CORE: {
    key: "core",
    label: "Starter Core",
    src: "/brand/tier-starter-core.png",
    rarity: "common",
    description: "Entry Core+ tier with foundational perks.",
  },
  PLUS: {
    key: "plus",
    label: "Plus Command",
    src: "/brand/tier-plus-command.png",
    rarity: "rare",
    description: "Enhanced operations tier for active users.",
  },
  ELITE: {
    key: "elite",
    label: "Elite Creator",
    src: "/brand/tier-elite-creator.png",
    rarity: "epic",
    description: "Creator-focused premium tier with advanced benefits.",
  },
  INFINITE: {
    key: "infinite",
    label: "Infinite League",
    src: "/brand/tier-infinite-league.png",
    rarity: "legendary",
    description: "Highest Core+ tier with full platform priority.",
  },
};

export const profileRoleBadges = {
  FOUNDER: {
    key: "founder",
    label: "Founder",
    src: "/brand/profile-badge-founder.png",
    rarity: "legendary",
    description: "Early architect and foundational supporter.",
  },
  OWNER: {
    key: "owner",
    label: "Owner",
    src: "/brand/profile-badge-owner.png",
    rarity: "legendary",
    description: "Owns and governs top-level platform operations.",
  },
  ADMIN: {
    key: "admin",
    label: "Admin",
    src: "/brand/profile-badge-admin.png",
    rarity: "epic",
    description: "Authorized administrator with elevated control.",
  },
  MODERATOR: {
    key: "moderator",
    label: "Moderator",
    src: "/brand/profile-badge-moderator.png",
    rarity: "rare",
    description: "Community safety and moderation authority.",
  },
  DEVELOPER: {
    key: "developer",
    label: "Developer",
    src: "/brand/profile-badge-developer.png",
    rarity: "epic",
    description: "Core builder of Nexus Forge Gaming systems.",
  },
  VIP: {
    key: "vip",
    label: "VIP",
    src: "/brand/profile-badge-vip.png",
    rarity: "rare",
    description: "Premium recognized member tier.",
  },
  INVESTOR: {
    key: "investor",
    label: "Investor",
    src: "/brand/profile-badge-investor.png",
    rarity: "legendary",
    description: "Strategic investor backing Nexus Forge Gaming growth.",
  },
  STAFF: {
    key: "staff",
    label: "Staff",
    src: "/brand/profile-badge-staff.png",
    rarity: "rare",
    description: "Trusted staff member supporting operations.",
  },
  LEGEND: {
    key: "legend",
    label: "Legend",
    src: "/brand/profile-badge-legend.png",
    rarity: "legendary",
    description: "Elite status from top-tier progression.",
  },
  BETA_USER: {
    key: "beta-user",
    label: "Beta User",
    src: "/brand/profile-badge-beta-user.png",
    rarity: "rare",
    description: "On Nexus Forge Gaming during the open beta.",
  },
  MEMBER: {
    key: "member",
    label: "Member",
    src: "/brand/profile-badge-member.png",
    rarity: "common",
    description: "Member of Nexus Forge Gaming.",
  },
  VERIFIED_MEMBER: {
    key: "verified-member",
    label: "Verified Member",
    src: "/brand/profile-badge-verified-member.png",
    rarity: "rare",
    description: "Member with a verified email address.",
  },
  REP: {
    key: "rep",
    label: "Rep",
    src: "/brand/profile-badge-rep.png",
    rarity: "epic",
    description: "Rep rank.",
  },
  AGE_VERIFIED: {
    key: "age-verified",
    label: "Verified 18+",
    rarity: "rare",
    description: "Has been verified as 18 or older.",
  },
  PARTNER: {
    key: "partner",
    label: "Partner",
    rarity: "epic",
    description: "Official partner of Nexus Forge Gaming.",
  },
  CREATOR: {
    key: "creator",
    label: "Creator",
    rarity: "rare",
    description: "Makes content as a creator on Nexus Forge Gaming.",
  },
} as const;

export const badgeKeyMap = {
  core: premiumTierLogos.CORE,
  plus: premiumTierLogos.PLUS,
  elite: premiumTierLogos.ELITE,
  infinite: premiumTierLogos.INFINITE,
  founder: profileRoleBadges.FOUNDER,
  owner: profileRoleBadges.OWNER,
  admin: profileRoleBadges.ADMIN,
  moderator: profileRoleBadges.MODERATOR,
  developer: profileRoleBadges.DEVELOPER,
  vip: profileRoleBadges.VIP,
  investor: profileRoleBadges.INVESTOR,
  staff: profileRoleBadges.STAFF,
  legend: profileRoleBadges.LEGEND,
  "beta-user": profileRoleBadges.BETA_USER,
  member: profileRoleBadges.MEMBER,
  "verified-member": profileRoleBadges.VERIFIED_MEMBER,
  rep: profileRoleBadges.REP,
  "age-verified": profileRoleBadges.AGE_VERIFIED,
  partner: profileRoleBadges.PARTNER,
  creator: profileRoleBadges.CREATOR,
} as const;

export type BadgeKey = keyof typeof badgeKeyMap;

export function resolveBadgeByKey(key: string): BrandBadge | null {
  return badgeKeyMap[key as BadgeKey] ?? null;
}

/** Badges from the keys the API sends with a profile or leaderboard row, in order; unknown keys are skipped. */
export function badgesFromKeys(keys: readonly string[] | null | undefined): BrandBadge[] {
  return (keys ?? []).map(resolveBadgeByKey).filter((badge): badge is BrandBadge => Boolean(badge));
}

/** The order badges sit in on a profile: tier, roles, honours, what they do, verification, then membership. */
const BADGE_ORDER: BadgeKey[] = [
  "infinite", "elite", "plus", "core",
  "owner", "admin", "staff", "moderator", "developer",
  "founder", "legend", "investor", "vip",
  "partner", "creator", "rep",
  "age-verified", "verified-member",
  "beta-user",
  "member",
];

/** Accounts created before this day show the Founder badge. */
const FOUNDER_CUTOFF = Date.parse("2026-09-01");

/**
 * Every badge a profile shows, as keys in display order: the ones the API lists plus the ones that follow from the
 * account's own fields.
 */
export function profileBadgeKeys(user: {
  badges?: readonly string[] | null;
  premium?: boolean;
  premiumTier?: string | null;
  isStaff?: boolean;
  isPartner?: boolean;
  isCreator?: boolean;
  isRep?: boolean;
  ageVerificationLevel?: string;
  createdAt?: string;
}): string[] {
  const keys = new Set<string>(user.badges ?? []);
  if (user.premium) {
    const tier = getTierLogoBadge(user.premiumTier as User["premiumTier"]);
    // Only a named plan earns a plan badge. VIP is a badge staff hand out, so it is never a stand-in for a plan.
    if (tier) keys.add(tier.key);
  }
  if (user.isStaff) keys.add("staff");
  if (user.isPartner) keys.add("partner");
  if (user.isCreator) keys.add("creator");
  if (user.isRep) keys.add("rep");
  if (user.ageVerificationLevel === "VERIFIED") keys.add("age-verified");
  if (user.createdAt && Date.parse(user.createdAt) < FOUNDER_CUTOFF) keys.add("founder");

  const rank = (key: string) => {
    const index = BADGE_ORDER.indexOf(key as BadgeKey);
    return index < 0 ? BADGE_ORDER.length : index;
  };
  return [...keys].sort((a, b) => rank(a) - rank(b));
}

/** Joins badge lists, keeping the first of each badge. */
export function mergeBadges(...lists: BrandBadge[][]): BrandBadge[] {
  const seen = new Set<string>();
  return lists.flat().filter((badge) => {
    if (seen.has(badge.key)) return false;
    seen.add(badge.key);
    return true;
  });
}

export function getTierLogoBadge(tier?: User["premiumTier"]): BrandBadge | null {
  if (!tier || tier === "NONE") {
    return null;
  }

  return premiumTierLogos[tier as PremiumTierLogoKey] ?? null;
}

export function getRoleBadge(user: Pick<User, "appRole" | "isAdmin">): BrandBadge | null {
  if (user.appRole === "OWNER") {
    return profileRoleBadges.OWNER;
  }

  if (user.appRole === "ADMIN" || user.isAdmin) {
    return profileRoleBadges.ADMIN;
  }

  if (user.appRole === "MODERATOR") {
    return profileRoleBadges.MODERATOR;
  }

  if (user.appRole === "EXEC") {
    return profileRoleBadges.DEVELOPER;
  }

  return null;
}

export function getProfileBadgesForUser(user: Pick<User, "premiumTier" | "appRole" | "isAdmin" | "corePlusBoostLevel">): BrandBadge[] {
  const badges: BrandBadge[] = [];
  const seen = new Set<string>();

  const addBadge = (badge: BrandBadge | null) => {
    if (!badge) {
      return;
    }

    if (seen.has(badge.key)) {
      return;
    }

    seen.add(badge.key);
    badges.push(badge);
  };

  // Priority order: role authority -> staff status -> VIP -> tier -> founder -> legend.
  const roleBadge = getRoleBadge(user);
  addBadge(roleBadge);

  if (user.appRole && user.appRole !== "USER") {
    addBadge(profileRoleBadges.STAFF);
  }

  if (user.premiumTier && user.premiumTier !== "NONE") {
    addBadge(profileRoleBadges.VIP);
  }

  const tierBadge = getTierLogoBadge(user.premiumTier);
  addBadge(tierBadge);

  // Infinite tier doubles as a founder-class visual in profile surfaces.
  if (user.premiumTier === "INFINITE") {
    addBadge(profileRoleBadges.FOUNDER);
  }

  if (user.premiumTier === "INFINITE" || (user.corePlusBoostLevel ?? 0) >= 25) {
    addBadge(profileRoleBadges.LEGEND);
  }

  return badges;
}
