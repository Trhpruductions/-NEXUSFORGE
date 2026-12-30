/**
 * Message reactions: what can be used as one, and how many a message can carry. Any 1-32 character string used
 * to be accepted with no limit, so a script could hang words, HTML or invisible characters under a message, as
 * many different ones as it liked.
 */

/** A forge's own emoji, the way the app sends it: ":name:" (names are 2-30 lowercase letters, digits or underscores). */
export const CUSTOM_EMOJI_REACTION = /^:[a-z0-9_]{2,30}:$/;

/** Longest reaction stored (UTF-16 units). The longest standard emoji (flags of regions, couples with skin tones) fit easily. */
export const REACTION_MAX_LENGTH = 32;

/** Different emoji on one message. */
export const MAX_DISTINCT_REACTIONS_PER_MESSAGE = 20;

/** One person's reactions on one message. */
export const MAX_REACTIONS_PER_USER_PER_MESSAGE = 10;

// One emoji "piece": a pictographic character (or one shown as emoji by default), an optional emoji-style
// selector and an optional skin tone. Regional indicators only count in pairs (flags), below.
const PIECE = String.raw`(?:(?!\p{Regional_Indicator})[\p{Extended_Pictographic}\p{Emoji_Presentation}]️?\p{Emoji_Modifier}?)`;
// Pieces joined with zero-width joiners (families, "heart on fire", professions). The longest standard ones have four.
const ZWJ_SEQUENCE = String.raw`${PIECE}(?:‍${PIECE}){0,3}`;
const KEYCAP = String.raw`[0-9#*]️?⃣`;
const FLAG = String.raw`\p{Regional_Indicator}{2}`;
// Flags of England, Scotland, Wales: a black flag, lowercase tag letters/digits, then the cancel tag.
const TAG_FLAG = String.raw`\u{1F3F4}[\u{E0030}-\u{E0039}\u{E0061}-\u{E007A}]{2,6}\u{E007F}`;
const UNICODE_EMOJI = new RegExp(`^(?:${KEYCAP}|${FLAG}|${TAG_FLAG}|${ZWJ_SEQUENCE})$`, "u");

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export type ReactionKind = { kind: "unicode" } | { kind: "custom"; name: string };

/**
 * What this reaction is: one Unicode emoji (one grapheme, built only from emoji characters), or a forge emoji
 * token. Null for anything else: text, markup, invisible or combining characters, several emoji at once.
 * A custom token still has to be checked against the forge's own emoji list.
 */
export function parseReaction(value: unknown): ReactionKind | null {
  if (typeof value !== "string" || !value || value.length > REACTION_MAX_LENGTH) return null;
  if (CUSTOM_EMOJI_REACTION.test(value)) return { kind: "custom", name: value.slice(1, -1) };
  if (!UNICODE_EMOJI.test(value)) return null;
  let count = 0;
  for (const _segment of graphemes.segment(value)) {
    count += 1;
    if (count > 1) return null;
  }
  return count === 1 ? { kind: "unicode" } : null;
}

/**
 * Why a new reaction can't be added to this message, or null when it can. messageEmojis is every emoji already
 * on the message (repeats are fine); userReactionCount is how many reactions this person already has on it.
 */
export function reactionLimitProblem(input: { emoji: string; messageEmojis: string[]; userReactionCount: number }): string | null {
  if (input.userReactionCount >= MAX_REACTIONS_PER_USER_PER_MESSAGE) {
    return `You can add up to ${MAX_REACTIONS_PER_USER_PER_MESSAGE} reactions to one message.`;
  }
  const distinct = new Set(input.messageEmojis);
  if (!distinct.has(input.emoji) && distinct.size >= MAX_DISTINCT_REACTIONS_PER_MESSAGE) {
    return `This message already has ${MAX_DISTINCT_REACTIONS_PER_MESSAGE} different reactions. Add to one that's already there.`;
  }
  return null;
}
