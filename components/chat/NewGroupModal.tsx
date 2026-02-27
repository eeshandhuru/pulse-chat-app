"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";
import { X, Check, Search } from "lucide-react";

interface NewGroupModalProps {
  clerkId: string;
  onClose: () => void;
  onCreated: (id: Id<"conversations">) => void;
}

export function NewGroupModal({ clerkId, onClose, onCreated }: NewGroupModalProps) {
  const [groupName, setGroupName] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<Set<Id<"users">>>(new Set());
  const [isCreating, setIsCreating] = useState(false);

  const users = useQuery(api.users.getAllUsers, { clerkId });
  const createGroup = useMutation(api.conversations.createGroupConversation);

  const filteredUsers = users?.filter((u) => {
    if (!memberSearch.trim()) return true;
    const q = memberSearch.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
  });

  const toggleUser = (userId: Id<"users">) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleCreate = async () => {
    if (!groupName.trim() || selectedUserIds.size < 1) return;
    setIsCreating(true);
    try {
      const id = await createGroup({
        currentUserClerkId: clerkId,
        memberIds: Array.from(selectedUserIds),
        groupName: groupName.trim(),
      });
      onCreated(id);
    } catch (err) {
      console.error(err);
    } finally {
      setIsCreating(false);
    }
  };

  // Show selected users as chips at the top
  const selectedUsers = users?.filter((u) => selectedUserIds.has(u._id)) ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)" }}
    >
      <div
        className="w-full max-w-md rounded-2xl p-6 flex flex-col gap-4 animate-fade-in"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg" style={{ color: "var(--text-primary)" }}>
            New Group Chat
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
          >
            <X size={18} style={{ color: "var(--text-secondary)" }} />
          </button>
        </div>

        {/* Group name */}
        <input
          type="text"
          placeholder="Group name..."
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
          style={{
            background: "var(--bg-tertiary)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
          }}
        />

        {/* Selected member chips */}
        {selectedUsers.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {selectedUsers.map((u) => (
              <button
                key={u._id}
                onClick={() => toggleUser(u._id)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors hover:opacity-80"
                style={{
                  background: "var(--brand-dim)",
                  border: "1px solid var(--brand)",
                  color: "var(--brand-light)",
                }}
              >
                <span>{u.name}</span>
                <X size={11} />
              </button>
            ))}
          </div>
        )}

        {/* Member search + list */}
        <div>
          <p className="text-xs font-medium mb-2" style={{ color: "var(--text-secondary)" }}>
            Add members ({selectedUserIds.size} selected)
          </p>

          {/* Search input */}
          <div className="relative mb-2">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="text"
              placeholder="Search by name or username..."
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl text-sm outline-none"
              style={{
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          {/* User list */}
          <div
            className="max-h-48 overflow-y-auto rounded-xl"
            style={{ border: "1px solid var(--border)" }}
          >
            {users === undefined ? (
              <div className="p-3 text-sm text-center" style={{ color: "var(--text-muted)" }}>
                Loading...
              </div>
            ) : filteredUsers?.length === 0 ? (
              <div className="p-4 text-sm text-center" style={{ color: "var(--text-muted)" }}>
                {memberSearch ? "No users match your search" : "No users available"}
              </div>
            ) : (
              filteredUsers?.map((user) => {
                const isSelected = selectedUserIds.has(user._id);
                return (
                  <button
                    key={user._id}
                    onClick={() => toggleUser(user._id)}
                    className="w-full flex items-center gap-3 p-3 hover:bg-[var(--bg-hover)] transition-colors text-left"
                    style={{
                      background: isSelected ? "var(--brand-dim)" : undefined,
                    }}
                  >
                    <Avatar
                      name={user.name}
                      imageUrl={user.imageUrl}
                      isOnline={user.isOnline}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-sm font-medium truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {user.name}
                      </p>
                      <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                        {user.username}
                      </p>
                    </div>
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-brand-500 flex items-center justify-center flex-shrink-0">
                        <Check size={12} className="text-white" />
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Create button */}
        <button
          onClick={handleCreate}
          disabled={!groupName.trim() || selectedUserIds.size < 1 || isCreating}
          className="w-full py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "var(--brand)", color: "white" }}
        >
          {isCreating ? "Creating..." : `Create Group (${selectedUserIds.size + 1} members)`}
        </button>
      </div>
    </div>
  );
}