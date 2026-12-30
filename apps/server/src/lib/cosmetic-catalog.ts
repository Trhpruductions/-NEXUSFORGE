import { prisma } from "./prisma.js";

type CatalogEntry = {
  key: string;
  name: string;
  description: string;
  slot: "HEAD" | "FACE" | "TOP" | "BOTTOM" | "SHOES" | "BACK" | "ACCESSORY" | "EMOTE";
  rarity: "COMMON" | "RARE" | "EPIC" | "LEGENDARY" | "MYTHIC";
  priceCoins: number;
  color: string;
  metadata?: Record<string, unknown>;
};

/** Starter cosmetic catalog. Colors drive the layered avatar renderer; imageUrl can be added later. */
export const cosmeticCatalog: CatalogEntry[] = [
  { key: "top-vexora-hoodie", name: "Nexus Forge Hoodie", description: "Black hoodie with the gold V.", slot: "TOP", rarity: "EPIC", priceCoins: 1200, color: "#111318", metadata: { accent: "#e6b325" } },
  { key: "top-neon-drift-jacket", name: "Neon Drift Jacket", description: "Layered street jacket with neon trim.", slot: "TOP", rarity: "LEGENDARY", priceCoins: 2400, color: "#1d4ed8", metadata: { accent: "#22d3ee" } },
  { key: "top-squad-tee", name: "Squad Tee", description: "Everyday tee in forge colors.", slot: "TOP", rarity: "COMMON", priceCoins: 150, color: "#334155" },
  { key: "top-esports-jersey", name: "Esports Jersey", description: "Tournament-cut jersey.", slot: "TOP", rarity: "RARE", priceCoins: 600, color: "#7f1d1d", metadata: { accent: "#f8fafc" } },
  { key: "bottom-tactical-pants", name: "Tactical Pants", description: "Cargo cut with utility straps.", slot: "BOTTOM", rarity: "EPIC", priceCoins: 900, color: "#1f2937" },
  { key: "bottom-track-pants", name: "Track Pants", description: "Stripe-side joggers.", slot: "BOTTOM", rarity: "COMMON", priceCoins: 120, color: "#0f172a", metadata: { accent: "#e6b325" } },
  { key: "bottom-armored-legs", name: "Armored Legs", description: "Plated greaves from the arena.", slot: "BOTTOM", rarity: "LEGENDARY", priceCoins: 2100, color: "#3f3f46", metadata: { accent: "#a1a1aa" } },
  { key: "shoes-galaxy", name: "Galaxy Shoes", description: "Starfield runners with a glow sole.", slot: "SHOES", rarity: "MYTHIC", priceCoins: 4200, color: "#4c1d95", metadata: { accent: "#22d3ee" } },
  { key: "shoes-court-classic", name: "Court Classics", description: "Clean white high tops.", slot: "SHOES", rarity: "COMMON", priceCoins: 100, color: "#e2e8f0" },
  { key: "shoes-gold-runners", name: "Gold Runners", description: "Trainers dipped in forge gold.", slot: "SHOES", rarity: "EPIC", priceCoins: 1100, color: "#e6b325" },
  { key: "head-rogue-mask", name: "Rogue Mask", description: "Half mask with a glowing visor.", slot: "HEAD", rarity: "EPIC", priceCoins: 1300, color: "#111827", metadata: { accent: "#ef4444" } },
  { key: "head-snapback", name: "Nexus Forge Snapback", description: "Flat brim with the emblem.", slot: "HEAD", rarity: "RARE", priceCoins: 400, color: "#0b0f19", metadata: { accent: "#e6b325" } },
  { key: "head-crown", name: "Founder Crown", description: "Reserved for the first wave.", slot: "HEAD", rarity: "MYTHIC", priceCoins: 9000, color: "#e6b325" },
  { key: "face-cyber-shades", name: "Cyber Shades", description: "Wraparound lenses.", slot: "FACE", rarity: "RARE", priceCoins: 350, color: "#0ea5e9" },
  { key: "face-war-paint", name: "War Paint", description: "Two-stripe camo streaks.", slot: "FACE", rarity: "COMMON", priceCoins: 80, color: "#dc2626" },
  { key: "back-neon-backpack", name: "Neon Backpack", description: "Compact pack with LED piping.", slot: "BACK", rarity: "RARE", priceCoins: 700, color: "#0f172a", metadata: { accent: "#a855f7" } },
  { key: "back-flux-wings", name: "Flux Wings", description: "Energy wings that flare on emotes.", slot: "BACK", rarity: "LEGENDARY", priceCoins: 3600, color: "#06b6d4", metadata: { accent: "#f0abfc" } },
  { key: "acc-headset", name: "Pro Headset", description: "Over-ear cans with boom mic.", slot: "ACCESSORY", rarity: "COMMON", priceCoins: 200, color: "#1e293b", metadata: { accent: "#e6b325" } },
  { key: "acc-chain", name: "Gold Chain", description: "Heavy link with the V pendant.", slot: "ACCESSORY", rarity: "EPIC", priceCoins: 1500, color: "#e6b325" },
  { key: "emote-gg", name: "GG Salute", description: "Two-finger salute.", slot: "EMOTE", rarity: "COMMON", priceCoins: 50, color: "#e6b325" },
  { key: "emote-victory-flex", name: "Victory Flex", description: "Double bicep with sparks.", slot: "EMOTE", rarity: "RARE", priceCoins: 450, color: "#f59e0b" },
  { key: "emote-drop-in", name: "Drop In", description: "Skydive landing pose.", slot: "EMOTE", rarity: "LEGENDARY", priceCoins: 2000, color: "#22d3ee" },
  { key: "top-circuit-hoodie", name: "Circuit Hoodie", description: "Charcoal hoodie wired with glowing traces.", slot: "TOP", rarity: "RARE", priceCoins: 550, color: "#1f2937", metadata: { accent: "#22d3ee" } },
  { key: "top-basecamp-flannel", name: "Basecamp Flannel", description: "Warm plaid button-up.", slot: "TOP", rarity: "COMMON", priceCoins: 130, color: "#b91c1c", metadata: { accent: "#fde68a" } },
  { key: "top-stripe-polo", name: "Stripe Polo", description: "Collared polo with a chest band.", slot: "TOP", rarity: "COMMON", priceCoins: 90, color: "#0f766e", metadata: { accent: "#f8fafc" } },
  { key: "top-arena-tank", name: "Arena Tank", description: "Sleeveless warm-up top.", slot: "TOP", rarity: "COMMON", priceCoins: 60, color: "#c2410c", metadata: { accent: "#fed7aa" } },
  { key: "top-varsity-bomber", name: "Varsity Bomber", description: "Contrast sleeves and a ribbed hem.", slot: "TOP", rarity: "RARE", priceCoins: 650, color: "#14532d", metadata: { accent: "#f5f5f4" } },
  { key: "top-frostline-puffer", name: "Frostline Puffer", description: "Quilted jacket for cold lobbies.", slot: "TOP", rarity: "EPIC", priceCoins: 1350, color: "#7dd3fc", metadata: { accent: "#f0f9ff" } },
  { key: "top-ember-vest", name: "Ember Plate Vest", description: "Layered armor with a molten core.", slot: "TOP", rarity: "LEGENDARY", priceCoins: 2800, color: "#44403c", metadata: { accent: "#f97316" } },
  { key: "top-aurora-robe", name: "Aurora Robe", description: "Flowing robe with northern-light ribbons.", slot: "TOP", rarity: "MYTHIC", priceCoins: 5200, color: "#312e81", metadata: { accent: "#34d399" } },
  { key: "bottom-street-denim", name: "Street Denim", description: "Straight-leg jeans with contrast stitching.", slot: "BOTTOM", rarity: "COMMON", priceCoins: 90, color: "#1e40af", metadata: { accent: "#fbbf24" } },
  { key: "bottom-court-shorts", name: "Court Shorts", description: "Loose shorts for game day.", slot: "BOTTOM", rarity: "COMMON", priceCoins: 60, color: "#6d28d9", metadata: { accent: "#f8fafc" } },
  { key: "bottom-trail-cargo", name: "Trail Cargo", description: "Roomy cargos with flap pockets.", slot: "BOTTOM", rarity: "RARE", priceCoins: 400, color: "#78716c", metadata: { accent: "#292524" } },
  { key: "bottom-camo-fatigues", name: "Camo Fatigues", description: "Woodland patchwork pants.", slot: "BOTTOM", rarity: "RARE", priceCoins: 500, color: "#4d7c0f", metadata: { accent: "#1a2e05" } },
  { key: "bottom-circuit-tights", name: "Circuit Tights", description: "Fitted tights with lit pathways.", slot: "BOTTOM", rarity: "EPIC", priceCoins: 1100, color: "#0f172a", metadata: { accent: "#a855f7" } },
  { key: "bottom-ember-greaves", name: "Ember Greaves", description: "Forged plates that glow at the seams.", slot: "BOTTOM", rarity: "LEGENDARY", priceCoins: 3000, color: "#57534e", metadata: { accent: "#fb923c" } },
  { key: "shoes-canvas-lows", name: "Canvas Lows", description: "Simple low tops with white laces.", slot: "SHOES", rarity: "COMMON", priceCoins: 70, color: "#dc2626", metadata: { accent: "#ffffff" } },
  { key: "shoes-pool-slides", name: "Poolside Slides", description: "Easy slip-ons with a wide strap.", slot: "SHOES", rarity: "COMMON", priceCoins: 50, color: "#0ea5e9", metadata: { accent: "#f8fafc" } },
  { key: "shoes-trail-boots", name: "Trail Boots", description: "Laced boots with a chunky tread.", slot: "SHOES", rarity: "RARE", priceCoins: 480, color: "#92400e", metadata: { accent: "#fcd34d" } },
  { key: "shoes-neon-hightops", name: "Neon High Tops", description: "Ankle-high kicks with bright piping.", slot: "SHOES", rarity: "RARE", priceCoins: 650, color: "#111827", metadata: { accent: "#a3e635" } },
  { key: "shoes-hover-soles", name: "Hover Soles", description: "Runners riding on rings of light.", slot: "SHOES", rarity: "EPIC", priceCoins: 1400, color: "#e2e8f0", metadata: { accent: "#38bdf8" } },
  { key: "shoes-inferno-stompers", name: "Inferno Stompers", description: "Heavy boots wrapped in flame trim.", slot: "SHOES", rarity: "LEGENDARY", priceCoins: 2600, color: "#7f1d1d", metadata: { accent: "#fbbf24" } },
  { key: "head-trail-beanie", name: "Trail Beanie", description: "Folded knit beanie with a pom.", slot: "HEAD", rarity: "COMMON", priceCoins: 80, color: "#ea580c", metadata: { accent: "#fed7aa" } },
  { key: "head-bucket-hat", name: "Bucket Hat", description: "Soft brim for sunny sessions.", slot: "HEAD", rarity: "COMMON", priceCoins: 120, color: "#65a30d", metadata: { accent: "#ecfccb" } },
  { key: "head-neon-visor", name: "Neon Visor Cap", description: "Open-top visor with a lit band.", slot: "HEAD", rarity: "RARE", priceCoins: 450, color: "#1e1b4b", metadata: { accent: "#f472b6" } },
  { key: "head-starweaver-hat", name: "Starweaver Hat", description: "Tall pointed hat stitched with stars.", slot: "HEAD", rarity: "EPIC", priceCoins: 1250, color: "#4338ca", metadata: { accent: "#fde047" } },
  { key: "head-vanguard-helm", name: "Vanguard Helm", description: "Full helm with a bright crest.", slot: "HEAD", rarity: "LEGENDARY", priceCoins: 3200, color: "#94a3b8", metadata: { accent: "#ef4444" } },
  { key: "head-drake-horns", name: "Drake Horns", description: "Curved horns that smoulder at the tips.", slot: "HEAD", rarity: "MYTHIC", priceCoins: 6500, color: "#292524", metadata: { accent: "#f43f5e" } },
  { key: "face-round-specs", name: "Round Specs", description: "Thin circle frames.", slot: "FACE", rarity: "COMMON", priceCoins: 70, color: "#d4a017", metadata: { accent: "#bae6fd" } },
  { key: "face-filter-mask", name: "Filter Mask", description: "Twin-vent street mask.", slot: "FACE", rarity: "RARE", priceCoins: 500, color: "#334155", metadata: { accent: "#2dd4bf" } },
  { key: "face-scan-monocle", name: "Scan Monocle", description: "One-eye readout with a live reticle.", slot: "FACE", rarity: "EPIC", priceCoins: 950, color: "#0f172a", metadata: { accent: "#4ade80" } },
  { key: "face-phantom-mask", name: "Phantom Mask", description: "Pale half mask with violet markings.", slot: "FACE", rarity: "LEGENDARY", priceCoins: 2200, color: "#e7e5e4", metadata: { accent: "#8b5cf6" } },
  { key: "back-skate-deck", name: "Strapped Skate Deck", description: "Your board, slung across your back.", slot: "BACK", rarity: "COMMON", priceCoins: 180, color: "#0d9488", metadata: { accent: "#fde047" } },
  { key: "back-tide-cape", name: "Tidal Cape", description: "Long cape with a wave hem.", slot: "BACK", rarity: "RARE", priceCoins: 600, color: "#1d4ed8", metadata: { accent: "#67e8f9" } },
  { key: "back-prism-wings", name: "Prism Wings", description: "Sharp crystal shards that catch the light.", slot: "BACK", rarity: "EPIC", priceCoins: 1500, color: "#a78bfa", metadata: { accent: "#f0f9ff" } },
  { key: "back-thruster-pack", name: "Thruster Pack", description: "Twin boosters with blue fire.", slot: "BACK", rarity: "LEGENDARY", priceCoins: 3400, color: "#64748b", metadata: { accent: "#38bdf8" } },
  { key: "acc-wristbands", name: "Wrist Bands", description: "Matching sweatbands.", slot: "ACCESSORY", rarity: "COMMON", priceCoins: 60, color: "#e11d48", metadata: { accent: "#ffffff" } },
  { key: "acc-signal-scarf", name: "Signal Scarf", description: "Long knit scarf with stripes.", slot: "ACCESSORY", rarity: "RARE", priceCoins: 380, color: "#facc15", metadata: { accent: "#1f2937" } },
  { key: "acc-pulse-watch", name: "Pulse Watch", description: "Wrist screen with a heartbeat line.", slot: "ACCESSORY", rarity: "RARE", priceCoins: 550, color: "#18181b", metadata: { accent: "#22c55e" } },
  { key: "acc-orbit-drone", name: "Orbit Drone", description: "A tiny drone that hovers by your shoulder.", slot: "ACCESSORY", rarity: "EPIC", priceCoins: 1450, color: "#cbd5e1", metadata: { accent: "#06b6d4" } },
  { key: "emote-friendly-wave", name: "Big Wave", description: "A wide, friendly wave.", slot: "EMOTE", rarity: "COMMON", priceCoins: 60, color: "#38bdf8" },
  { key: "emote-shrug", name: "Shrug", description: "Palms up. Who knows?", slot: "EMOTE", rarity: "COMMON", priceCoins: 100, color: "#94a3b8" },
  { key: "emote-double-cheer", name: "Double Cheer", description: "Both fists pumping overhead.", slot: "EMOTE", rarity: "RARE", priceCoins: 400, color: "#f472b6" },
  { key: "emote-slow-clap", name: "Slow Clap", description: "A measured round of applause.", slot: "EMOTE", rarity: "RARE", priceCoins: 350, color: "#4ade80" },
  { key: "emote-power-flex", name: "Power Flex", description: "Squat low and flex hard.", slot: "EMOTE", rarity: "EPIC", priceCoins: 900, color: "#f97316" },
  { key: "emote-meteor-drop", name: "Meteor Drop", description: "Reach high, then slam down to a crouch.", slot: "EMOTE", rarity: "LEGENDARY", priceCoins: 3600, color: "#f43f5e" },
];

let ensured = false;

/** Inserts any catalog entries that are missing. Safe to call on every boot. */
export async function ensureCosmeticCatalog(): Promise<void> {
  if (ensured) return;
  const existing = await prisma.cosmeticItem.findMany({ select: { key: true } });
  const have = new Set(existing.map((entry) => entry.key));
  const missing = cosmeticCatalog.filter((entry) => !have.has(entry.key));
  if (missing.length) {
    await prisma.cosmeticItem.createMany({
      data: missing.map((entry) => ({
        key: entry.key,
        name: entry.name,
        description: entry.description,
        slot: entry.slot,
        rarity: entry.rarity,
        priceCoins: entry.priceCoins,
        color: entry.color,
        metadata: entry.metadata ?? undefined,
      })),
      skipDuplicates: true,
    });
  }
  ensured = true;
}

/**
 * Free items (priceCoins 0) are always available. A paid item is available only when the account owns it,
 * which means a UserCosmetic row exists. Equipping, applying and the "available" flag all use this rule.
 */
export function isCatalogItemAvailable(item: { priceCoins: number }, owned: boolean): boolean {
  return item.priceCoins <= 0 || owned;
}
