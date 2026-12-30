import { prisma } from "./prisma.js";
import { canModerateStage, canViewChannel, channelAccessSelect, loadMemberContext } from "./channel-access.js";
import { evictUserFromChannels, getIo } from "./realtime.js";
import { stageRemoveModerator, stageSnapshot } from "./stage.js";

/**
 * Joining a channel or voice room is only checked at the moment of joining, so after a role, role assignment,
 * ownership or channel privacy change, open connections have to be checked again. Anyone who can no longer see a
 * private channel they are sitting in is taken out of its text and voice rooms (and told to hang up).
 *
 * Pass userIds or channelIds to check only what the change can have touched. It never throws: callers run it
 * after the change is saved and don't make the HTTP response wait for it.
 */
export async function removeLostChannelAccess(forgeId: string, scope: { userIds?: string[]; channelIds?: string[] } = {}): Promise<void> {
  let io: ReturnType<typeof getIo>;
  try {
    io = getIo();
  } catch {
    return; // no live gateway (scripts, tests), so nobody is connected
  }
  const only = scope.userIds ? new Set(scope.userIds) : null;
  if (only && !only.size) return;

  try {
    // Public channels are open to every member; only private ones can be lost this way.
    const channels = await prisma.channel.findMany({
      where: { forgeId, isPrivate: true, ...(scope.channelIds ? { id: { in: scope.channelIds } } : {}) },
      select: channelAccessSelect,
    });
    if (!channels.length) return;

    const sockets = await io.in(channels.flatMap((channel) => [`channel:${channel.id}`, `voice:${channel.id}`])).fetchSockets();
    // Which of those channels each person is sitting in, across all their devices.
    const sittingIn = new Map<string, Set<(typeof channels)[number]>>();
    for (const socket of sockets) {
      const userId = socket.data?.user?.id as string | undefined;
      if (!userId || (only && !only.has(userId))) continue;
      const mine = sittingIn.get(userId) ?? new Set<(typeof channels)[number]>();
      for (const channel of channels) {
        if (socket.rooms.has(`channel:${channel.id}`) || socket.rooms.has(`voice:${channel.id}`)) mine.add(channel);
      }
      sittingIn.set(userId, mine);
    }

    for (const [userId, mine] of sittingIn) {
      const member = await loadMemberContext(userId, forgeId);
      const lost = [...mine].filter((channel) => !canViewChannel(member, channel)).map((channel) => channel.id);
      evictUserFromChannels(userId, lost, { reason: "private" });
    }
  } catch (error) {
    console.error("[realtime] could not re-check channel access after a change", error);
  }
}

/**
 * Whether someone runs a stage is decided when they join it, so after their roles change it is decided again. Anyone
 * who no longer qualifies stops being a moderator of every live stage in the forge, and the room is sent the new
 * stage state. Like the check above, it never throws.
 */
export async function removeLostStageModeration(forgeId: string, userIds: string[]): Promise<void> {
  let io: ReturnType<typeof getIo>;
  try {
    io = getIo();
  } catch {
    return;
  }
  if (!userIds.length) return;

  try {
    const only = new Set(userIds);
    const channels = await prisma.channel.findMany({ where: { forgeId, type: "STAGE" }, select: { id: true } });
    for (const { id: channelId } of channels) {
      let changed = false;
      for (const userId of stageSnapshot(channelId).moderators) {
        if (!only.has(userId) || canModerateStage(await loadMemberContext(userId, forgeId))) continue;
        changed = stageRemoveModerator(channelId, userId) || changed;
      }
      if (changed) io.to(`voice:${channelId}`).emit("stage:state", { channelId, ...stageSnapshot(channelId) });
    }
  } catch (error) {
    console.error("[realtime] could not re-check stage moderators after a change", error);
  }
}

/**
 * Both re-checks for everyone who has this role, after its permissions changed. The holder lookup happens here so
 * the request that saved the change neither waits for it nor fails because of it.
 */
export async function recheckRoleHolders(forgeId: string, roleId: string): Promise<void> {
  try {
    const holders = await roleHolderIds(roleId);
    await Promise.all([removeLostChannelAccess(forgeId, { userIds: holders }), removeLostStageModeration(forgeId, holders)]);
  } catch (error) {
    console.error("[realtime] could not re-check the holders of a role", error);
  }
}

/** The user ids of everyone who has this role. */
export async function roleHolderIds(roleId: string): Promise<string[]> {
  const links = await prisma.memberRole.findMany({ where: { roleId }, select: { forgeMember: { select: { userId: true } } } });
  return links.map((link) => link.forgeMember.userId);
}
