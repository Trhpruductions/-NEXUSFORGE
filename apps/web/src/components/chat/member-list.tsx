"use client";

import { memo, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Crown } from "lucide-react";
import type { ForgeMemberEntry, ForgeRole } from "@/lib/api";
import { hueFor, tileGradient } from "@/lib/colors";
import { UserCard } from "@/components/social/user-card";
import { StatusDot, presenceLabel } from "@/components/ui/status-dot";

type MemberListProps = {
  members: ForgeMemberEntry[];
  roles: ForgeRole[];
  ownerId: string;
  selfId?: string;
  onSelectMember?: (member: ForgeMemberEntry) => void;
};

type Group = {
  key: string;
  label: string;
  color: string | null;
  members: ForgeMemberEntry[];
};

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

/** Resolve a member's highest role (owner counts as position 100). */
export function topRoleFor(member: ForgeMemberEntry, roles: ForgeRole[], ownerId: string): ForgeRole | null {
  let top: ForgeRole | null = null;
  for (const link of member.roleLinks) {
    const role = roles.find((entry) => entry.id === link.roleId);
    if (role && (!top || role.position > top.position)) top = role;
  }
  if (member.userId === ownerId && (!top || top.position < 100)) {
    const ownerRole = roles.find((role) => role.position >= 100) ?? null;
    return ownerRole ?? top;
  }
  return top;
}

// Memoised: the chat page re-renders on every keystroke in the message box, and the member list doesn't need to.
export const MemberList = memo(function MemberList({ members, roles, ownerId, selfId, onSelectMember }: MemberListProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [cardFor, setCardFor] = useState<string | null>(null);

  const groups = useMemo<Group[]>(() => {
    const sortedRoles = [...roles].sort((a, b) => b.position - a.position);
    const byRole = new Map<string, ForgeMemberEntry[]>();
    const online: ForgeMemberEntry[] = [];
    const offline: ForgeMemberEntry[] = [];

    for (const member of members) {
      if (member.user.status === "OFFLINE") {
        offline.push(member);
        continue;
      }
      const top = topRoleFor(member, roles, ownerId);
      if (top) {
        const list = byRole.get(top.id) ?? [];
        list.push(member);
        byRole.set(top.id, list);
      } else {
        online.push(member);
      }
    }

    const byName = (a: ForgeMemberEntry, b: ForgeMemberEntry) =>
      (a.nickname || a.user.username).localeCompare(b.nickname || b.user.username);

    const result: Group[] = [];
    for (const role of sortedRoles) {
      const list = byRole.get(role.id);
      if (list?.length) result.push({ key: role.id, label: role.name, color: role.color, members: list.sort(byName) });
    }
    if (online.length) result.push({ key: "online", label: "Online", color: null, members: online.sort(byName) });
    if (offline.length) result.push({ key: "offline", label: "Offline", color: null, members: offline.sort(byName) });
    return result;
  }, [members, roles, ownerId]);

  const onlineCount = members.filter((member) => member.user.status !== "OFFLINE").length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Members</p>
        <span className="nf-chip nf-num rounded-[14px] px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-slate-300">
          {onlineCount}/{members.length} online
        </span>
      </div>

      {groups.map((group) => {
        const isCollapsed = collapsed[group.key] ?? group.key === "offline";
        return (
          <div key={group.key}>
            <button
              type="button"
              onClick={() => setCollapsed((current) => ({ ...current, [group.key]: !isCollapsed }))}
              aria-expanded={!isCollapsed}
              className="flex w-full items-center gap-1.5 py-1 text-left text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 transition hover:text-slate-200"
            >
              {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              <span className="nf-chat-role" style={group.color ? { color: group.color } : undefined}>{group.label}</span>
              <span className="text-slate-400">— {group.members.length}</span>
            </button>
            {!isCollapsed ? (
              <ul className="space-y-0.5">
                {group.members.map((member) => {
                  const top = topRoleFor(member, roles, ownerId);
                  const isOffline = member.user.status === "OFFLINE";
                  return (
                    <li key={member.id} className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectMember) onSelectMember(member);
                          else setCardFor((current) => (current === member.userId ? null : member.userId));
                        }}
                        className="nf-chat-member flex w-full items-center gap-2 rounded-[12px] px-2 py-1.5 text-left hover:bg-slate-800/70"
                      >
                        {/* Offline members are dimmed through the picture only: fading the whole row took the names below 3:1. */}
                        <span className={`relative shrink-0 ${isOffline ? "opacity-50" : ""}`}>
                          {member.user.avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={member.user.avatar} alt="" className="nf-chat-avatar h-7 w-7 rounded-full border border-slate-700 object-cover" />
                          ) : (
                            <span className="nf-chat-avatar flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-slate-950" style={{ background: tileGradient(hueFor(member.userId)) }}>
                              {initials(member.user.username)}
                            </span>
                          )}
                          <StatusDot status={member.user.status} cutout="bg-slate-950" className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 border-2 border-slate-950 ${member.user.status === "ONLINE" ? "shadow-[0_0_8px_rgba(52,211,153,0.8)]" : ""}`} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className={`truncate text-sm ${isOffline ? "text-slate-400" : ""}`} style={isOffline ? undefined : { color: top?.color ?? hueFor(member.userId).light }}>
                              {member.nickname || member.user.username}
                              {/* The dot's colour and shape, in words. */}
                              <span className="sr-only">, {presenceLabel[member.user.status] ?? "Offline"}</span>
                            </span>
                            {member.userId === ownerId ? <Crown className="nf-chat-crown h-3 w-3 shrink-0 text-amber-300" aria-label="Server owner" /> : null}
                            {member.userId === selfId ? <span className="nf-chat-you text-[9px] uppercase tracking-[0.14em]">you</span> : null}
                          </span>
                          {member.nickname ? <span className="block truncate text-[10px] text-slate-400">@{member.user.username}</span> : null}
                        </span>
                      </button>
                      {cardFor === member.userId ? <UserCard userId={member.userId} onClose={() => setCardFor(null)} align="right" /> : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </div>
  );
});
