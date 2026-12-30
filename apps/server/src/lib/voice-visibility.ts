import type { Server } from "socket.io";
import { prisma } from "./prisma.js";
import { canViewChannel, channelAccessSelect, loadMemberContext, privateChannelViewerIds } from "./channel-access.js";
import { voiceMembers, voiceOccupancyFor } from "./voice-occupancy.js";

// Who is in a voice channel is only for the people who can see that channel.

/** Sends a voice channel's member list: to the whole forge when it's public, to its viewers when it's private. */
export async function emitVoiceOccupancy(io: Server, forgeId: string, channelId: string): Promise<void> {
  const channel = await prisma.channel.findUnique({ where: { id: channelId }, select: channelAccessSelect });
  const viewers = channel?.isPrivate ? await privateChannelViewerIds(channel) : null;
  // Read after the lookups, so a slower send never carries an older list.
  const userIds = voiceMembers(channelId);
  const payload = { forgeId, channelId, userIds, count: userIds.length };
  if (!viewers) io.to(`forge:${forgeId}`).emit("voice:occupancy", payload);
  // An empty room list would mean "everyone" to socket.io.
  else if (viewers.length) io.to(viewers.map((userId) => `user:${userId}`)).emit("voice:occupancy", payload);
}

/** Current member lists of the forge's voice channels this person can see, or null if they aren't a member. */
export async function voiceOccupancyForMember(userId: string, forgeId: string) {
  const member = await loadMemberContext(userId, forgeId);
  if (!member) return null;
  const channels = await prisma.channel.findMany({ where: { forgeId, type: { in: ["VOICE", "STAGE"] } }, select: channelAccessSelect });
  return voiceOccupancyFor(channels.filter((channel) => canViewChannel(member, channel)).map((channel) => channel.id));
}
