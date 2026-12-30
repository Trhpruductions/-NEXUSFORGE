import test from "node:test";
import assert from "node:assert/strict";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BadgeEmblem, badgeEmblems } from "../src/components/profile/badge-emblem";
import { badgeKeyMap, premiumTierLogos, profileRoleBadges } from "../src/lib/brand-badges";

const badges = [...Object.values(premiumTierLogos), ...Object.values(profileRoleBadges), ...Object.values(badgeKeyMap)];

test("every badge has its own emblem", () => {
  for (const badge of badges) assert.ok(Object.hasOwn(badgeEmblems, badge.key), `no emblem for the "${badge.key}" badge`);
  // The API names badges by the badgeKeyMap key, which has to lead to an emblem too.
  for (const key of Object.keys(badgeKeyMap)) assert.ok(Object.hasOwn(badgeEmblems, key), `no emblem for the "${key}" key`);
});

test("badges drawn together don't share gradient ids, and every fill finds its gradient", () => {
  const keys = [...Object.keys(badgeEmblems), ...Object.keys(badgeEmblems)];
  const html = renderToStaticMarkup(createElement(Fragment, null, keys.map((badgeKey, index) => createElement(BadgeEmblem, { key: index, badgeKey }))));
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, used] of html.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(used), `missing gradient ${used}`);
});
