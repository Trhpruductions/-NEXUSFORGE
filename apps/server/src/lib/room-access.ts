import { canModerateStage, isTimedOut, userCanViewChannel } from "./channel-access.js";
import { evictUserFromChannels } from "./realtime.js";
import { stageRemoveModerator } from "./stage.js";

/**
 * Joining the live rooms. Access is read from the database and the room joined a moment later, so a role change
 * saved in between runs its re-check before the socket is there to be found. Each join is therefore checked once
 * more after the socket is in: anything saved before that second read is seen by it, and anything saved later
 * finds the socket in the room.
 */

/**
 * Can this user see the channel (member of its forge, and allowed in if it's private)?
 * Voice also requires a voice-type channel and no active timeout.
 */
export async function canAccessChannel(userId: string, channelId: unknown, options: { voice?: boolean } = {}) {
  if (typeof channelId !== "string" || !channelId) return false;
  const view = await userCanViewChannel(userId, channelId).catch(() => null);
  if (!view?.ok || !view.channel) return false;
  if (options.voice && view.channel.type !== "VOICE" && view.channel.type !== "STAGE") return false;
  if (options.voice && isTimedOut(view.member)) return false;
  return true;
}

type RoomSocket = { join: (room: string) => void | Promise<void>; leave: (room: string) => void | Promise<void> };

/** Puts a socket in a text channel's room, if this user may be there. */
export async function joinChannelRoom(socket: RoomSocket, userId: string, channelId: string): Promise<void> {
  if (!(await canAccessChannel(userId, channelId))) return;
  await socket.join(`channel:${channelId}`);
  if (!(await canAccessChannel(userId, channelId))) await socket.leave(`channel:${channelId}`);
}

/**
 * The second check of a voice join, made once the socket is in the room and on the member list (and, on a stage,
 * marked as a moderator or not). Access lost in the meantime is undone the same way as any other removal; on a
 * stage, moderator rights the person no longer has are taken back. Returns false when they were removed.
 */
export async function confirmVoiceJoin(userId: string, channelId: string): Promise<boolean> {
  const view = await userCanViewChannel(userId, channelId).catch(() => null);
  const timedOut = isTimedOut(view?.member ?? null);
  if (!view?.ok || timedOut) {
    evictUserFromChannels(userId, [channelId], { voiceOnly: timedOut, reason: timedOut ? "timeout" : "private" });
    return false;
  }
  if (view.channel?.type === "STAGE" && !canModerateStage(view.member)) stageRemoveModerator(channelId, userId);
  return true;
}
