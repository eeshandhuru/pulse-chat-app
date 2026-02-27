"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";
import { X, Search, Send, MessageCircle, Users } from "lucide-react";

interface ForwardModalProps {
  messageId: Id<"messages">;
  clerkId: string;
  onClose: () => void;
}

type ForwardTarget =
  | { type: "conversation"; id: Id<"conversations">; name: string; image?: string; sub: string }
  | { type: "user"; id: Id<"users">; name: string; image?: string; sub: string };

export function ForwardModal({ messageId, clerkId, onClose }: ForwardModalProps) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ForwardTarget | null>(null);
  const [forwarding, setForwarding] = useState(false);
  const [done, setDone] = useState(false);
  const [activeTab, setActiveTab] = useState<"conversation" | "user">("conversation");

  const conversations = useQuery(api.conversations.getConversations, { clerkId });
  const allUsers = useQuery(api.users.getAllUsers, { clerkId });
  const forwardMessage = useMutation(api.messages.forwardMessage);
  const getOrCreate = useMutation(api.conversations.getOrCreateConversation);

  // Build a combined list: existing conversations + users without a DM
  const existingDmUserIds = new Set(
    conversations
      ?.filter((c) => !c.isGroup)
      .map((c) => c.participants?.find((p: any) => p?.clerkId !== clerkId)?._id)
      .filter(Boolean)
  );

  const conversationTargets: ForwardTarget[] =
    conversations?.map((conv) => {
      const isGroup = conv.isGroup;
      const other = !isGroup ? conv.participants?.find((p: any) => p?.clerkId !== clerkId) : null;
      return {
        type: "conversation",
        id: conv._id,
        name: isGroup ? conv.groupName ?? "Group Chat" : other?.name ?? "Unknown",
        image: isGroup ? conv.groupImage : other?.imageUrl,
        sub: isGroup ? `${conv.participants?.length} members` : "Existing DM",
      };
    }) ?? [];

  const newUserTargets: ForwardTarget[] =
    allUsers
      ?.filter((u) => !existingDmUserIds.has(u._id))
      .map((u) => ({
        type: "user",
        id: u._id,
        name: u.name,
        image: u.imageUrl,
        sub: "Start new conversation",
      })) ?? [];

  const allTargets = [...conversationTargets, ...newUserTargets];

  const filtered = allTargets.filter((t) => {
    if (!search.trim()) return true;
    return t.name.toLowerCase().includes(search.toLowerCase());
  });

  const handleForward = async () => {
    if (!selected) return;
    setForwarding(true);
    try {
      let convId: Id<"conversations">;

      if (selected.type === "conversation") {
        convId = selected.id;
      } else {
        // Create or get DM conversation first
        convId = await getOrCreate({
          currentUserClerkId: clerkId,
          otherUserId: selected.id,
        });
      }

      await forwardMessage({ messageId, targetConversationId: convId, clerkId });
      setDone(true);
      setTimeout(onClose, 1000);
    } catch (err) {
      console.error(err);
    } finally {
      setForwarding(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)" }}
    >
      <div
        className="w-full max-w-sm rounded-2xl flex flex-col overflow-hidden animate-fade-in"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)", maxHeight: "80vh" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "var(--border)" }}>
          <h2 className="font-display font-bold text-base" style={{ color: "var(--text-primary)" }}>
            Forward to...
          </h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors">
            <X size={18} style={{ color: "var(--text-secondary)" }} />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3 border-b" style={{ borderColor: "var(--border)" }}>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search people or groups..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              className="w-full pl-8 pr-3 py-2 rounded-xl text-sm outline-none"
              style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b" style={{ borderColor: "var(--border)" }}>
          {[
            { key: "conversation", label: "Chats" },
            { key: "user", label: "New Chat" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key as "conversation" | "user"); setSelected(null); }}
              className="flex-1 py-2.5 text-sm font-medium transition-colors"
              style={{
                color: activeTab === tab.key ? "var(--brand-light)" : "var(--text-muted)",
                borderBottom: activeTab === tab.key ? "2px solid var(--brand)" : "2px solid transparent",
                background: "transparent",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {filtered.filter((t) => t.type === activeTab).length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color: "var(--text-muted)" }}>No results found</p>
          ) : (
            filtered.filter((t) => t.type === activeTab).map((target) => (
              <TargetRow
                key={`${target.type}-${target.id}`}
                target={target}
                selected={selected}
                onSelect={setSelected}
              />
            ))
          )}
        </div>

        {/* Forward button */}
        <div className="px-4 py-3 border-t" style={{ borderColor: "var(--border)" }}>
          <button
            onClick={handleForward}
            disabled={!selected || forwarding || done}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: done ? "#22c55e" : "var(--brand)", color: "white" }}
          >
            {done ? "Forwarded ✓" : forwarding ? "Forwarding..." : <><Send size={14} /> Forward</>}
          </button>
        </div>
      </div>
    </div>
  );
}

function TargetRow({
  target,
  selected,
  onSelect,
}: {
  target: ForwardTarget;
  selected: ForwardTarget | null;
  onSelect: (t: ForwardTarget) => void;
}) {
  const isSelected = selected?.type === target.type && selected?.id === target.id;
  return (
    <button
      onClick={() => onSelect(target)}
      className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-hover)]"
      style={{ background: isSelected ? "var(--brand-dim)" : undefined }}
    >
      <Avatar name={target.name} imageUrl={target.image} size="md" clickable={false} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>{target.name}</p>
        <p className="text-xs flex items-center gap-1" style={{ color: "var(--text-muted)" }}>
          {target.type === "user"
            ? <><MessageCircle size={10} /> {target.sub}</>
            : target.sub.includes("members")
            ? <><Users size={10} /> {target.sub}</>
            : target.sub}
        </p>
      </div>
      {isSelected && (
        <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--brand)" }}>
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M1.5 5L3.83 7.5L8.5 2.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      )}
    </button>
  );
}
