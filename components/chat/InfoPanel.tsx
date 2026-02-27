"use client";

import { useState, useRef } from "react";
import { useQuery, useMutation, useConvex } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/utils";
import {
  X, Shield, ShieldOff, UserMinus, LogOut, Link, Copy, Check,
  Edit2, Camera, UserPlus, Search, Crown, Ban,
} from "lucide-react";

interface InfoPanelProps {
  conversation: any;
  clerkId: string;
  currentUser: any;
  onClose: () => void;
  onLeft: () => void;
}

export function InfoPanel({ conversation, clerkId, currentUser, onClose, onLeft }: InfoPanelProps) {
  const isGroup = conversation.isGroup;
  const otherUser = !isGroup
    ? conversation.participants?.find((p: any) => p?.clerkId !== clerkId)
    : null;
  const isAdmin = isGroup && conversation.groupAdmins?.includes(currentUser?._id);

  return (
    <div className="w-80 flex-shrink-0 flex flex-col border-l border-[var(--border)] h-full overflow-y-auto"
      style={{ background: "var(--bg-secondary)" }}>
      <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
        <h3 className="font-display font-semibold" style={{ color: "var(--text-primary)" }}>
          {isGroup ? "Group Info" : "Profile"}
        </h3>
        <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors">
          <X size={18} style={{ color: "var(--text-secondary)" }} />
        </button>
      </div>

      {isGroup ? (
        <GroupInfo conversation={conversation} clerkId={clerkId} currentUser={currentUser}
          isAdmin={isAdmin} onLeft={onLeft} onClose={onClose} />
      ) : (
        <UserInfo user={otherUser} clerkId={clerkId} />
      )}
    </div>
  );
}

// ─── User Info ────────────────────────────────────────────────────────────────

function UserInfo({ user, clerkId }: { user: any; clerkId: string }) {
  const blockUser = useMutation(api.blocks.blockUser);
  const unblockUser = useMutation(api.blocks.unblockUser);
  const blockStatus = useQuery(api.blocks.isBlockedBetween, user?._id ? { clerkId, otherUserId: user._id } : "skip");
  const iBlockedThem = blockStatus?.iBlockedThem ?? false;
  const theyBlockedMe = blockStatus?.theyBlockedMe ?? false;

  if (!user) return null;

  return (
    <div className="flex flex-col items-center gap-4 p-6">
      <Avatar name={user.name} imageUrl={user.imageUrl} isOnline={user.isOnline} size="lg" />
      <div className="text-center">
        <h2 className="font-display font-bold text-lg" style={{ color: "var(--text-primary)" }}>{user.name}</h2>
        <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>{user.email}</p>
        <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>{user.username}</p>
        <div className="flex items-center justify-center gap-1.5 mt-2">
          <span className="w-2 h-2 rounded-full" style={{ background: user.isOnline ? "#22c55e" : "#6b7280" }} />
          <span className="text-xs" style={{ color: user.isOnline ? "#22c55e" : "var(--text-muted)" }}>
            {user.isOnline ? "Online" : formatLastSeenInfo(user.lastSeen)}
          </span>
        </div>
      </div>

      {theyBlockedMe && !iBlockedThem && (
        <p className="text-xs px-3 py-2 rounded-xl text-center" style={{ background: "rgba(239,68,68,0.1)", color: "#f87171", border: "1px solid rgba(239,68,68,0.2)" }}>
          This user has blocked you
        </p>
      )}
      <button
        onClick={() => iBlockedThem
          ? unblockUser({ clerkId, targetUserId: user._id })
          : blockUser({ clerkId, targetUserId: user._id })}
        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors"
        style={{
          background: iBlockedThem ? "rgba(239,68,68,0.15)" : "var(--bg-tertiary)",
          color: iBlockedThem ? "#ef4444" : "var(--text-secondary)",
          border: `1px solid ${iBlockedThem ? "rgba(239,68,68,0.3)" : "var(--border)"}`,
        }}
      >
        <Ban size={14} />
        {iBlockedThem ? "Unblock User" : "Block User"}
      </button>
    </div>
  );
}

function formatLastSeenInfo(ts?: number): string {
  if (!ts) return "Offline";
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `Today at ${new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  if (hours < 48) return `Yesterday at ${new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  return `Last seen ${new Date(ts).toLocaleDateString()}`;
}

// ─── Group Info ───────────────────────────────────────────────────────────────

function GroupInfo({
  conversation, clerkId, currentUser, isAdmin, onLeft, onClose,
}: {
  conversation: any; clerkId: string; currentUser: any; isAdmin: boolean;
  onLeft: () => void; onClose: () => void;
}) {
  const [editingName, setEditingName] = useState(false);
  const [groupName, setGroupName] = useState(conversation.groupName ?? "");
  const [editingDescription, setEditingDescription] = useState(false);
  const [groupDescription, setGroupDescription] = useState(conversation.groupDescription ?? "");
  const [copied, setCopied] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [selectedToAdd, setSelectedToAdd] = useState<Set<Id<"users">>>(new Set());
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const convex = useConvex();

  const updateGroupInfo = useMutation(api.groups.updateGroupInfo);
  const removeMember = useMutation(api.groups.removeMember);
  const leaveGroup = useMutation(api.groups.leaveGroup);
  const toggleAdmin = useMutation(api.groups.toggleAdmin);
  const regenerateCode = useMutation(api.groups.regenerateInviteCode);
  const addMembers = useMutation(api.groups.addMembers);
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);

  const allUsers = useQuery(api.users.getAllUsers, { clerkId });
  const nonMembers = allUsers?.filter(
    (u) => !conversation.participants?.some((p: any) => p?._id === u._id)
  );
  const filteredNonMembers = nonMembers?.filter((u) => {
    if (!memberSearch.trim()) return true;
    const q = memberSearch.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
  });

  const inviteLink = conversation.groupInviteCode
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/join/${conversation.groupInviteCode}`
    : "";

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveName = async () => {
    if (!groupName.trim()) return;
    await updateGroupInfo({ conversationId: conversation._id, clerkId, groupName: groupName.trim() });
    setEditingName(false);
  };

  const handleSaveDescription = async () => {
    await updateGroupInfo({ conversationId: conversation._id, clerkId, groupDescription });
    setEditingDescription(false);
  };

  const handleGroupPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const uploadUrl = await generateUploadUrl();
      const res = await fetch(uploadUrl, { method: "POST", body: file, headers: { "Content-Type": file.type } });
      const { storageId } = await res.json();
      const fileUrl = await convex.query(api.files.getFileUrl, { fileId: storageId });
      await updateGroupInfo({ conversationId: conversation._id, clerkId, groupImage: fileUrl ?? storageId });
    } catch (err) { console.error(err); }
    finally { setIsUploading(false); }
  };

  const handleLeave = async () => {
    if (!confirm("Are you sure you want to leave this group?")) return;
    await leaveGroup({ conversationId: conversation._id, clerkId });
    onLeft();
  };

  const handleAddMembers = async () => {
    if (selectedToAdd.size === 0) return;
    await addMembers({ conversationId: conversation._id, clerkId, userIds: Array.from(selectedToAdd) });
    setSelectedToAdd(new Set());
    setShowAddMembers(false);
    setMemberSearch("");
  };

  return (
    <div className="flex flex-col gap-0">
      {/* Avatar + name */}
      <div className="flex flex-col items-center gap-3 p-6 border-b border-[var(--border)]">
        <div className="relative">
          <Avatar name={conversation.groupName ?? "Group"} imageUrl={conversation.groupImage} size="lg" />
          {isAdmin && (
            <button onClick={() => fileInputRef.current?.click()} disabled={isUploading}
              className="absolute bottom-0 right-0 w-7 h-7 rounded-full flex items-center justify-center shadow"
              style={{ background: "var(--brand)" }}>
              <Camera size={13} className="text-white" />
            </button>
          )}
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleGroupPhotoChange} />
        </div>

        {editingName ? (
          <div className="flex gap-2 w-full">
            <input value={groupName} onChange={(e) => setGroupName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSaveName()} autoFocus
              className="flex-1 px-3 py-1.5 rounded-xl text-sm outline-none text-center"
              style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)", color: "var(--text-primary)" }} />
            <button onClick={handleSaveName} className="p-1.5 rounded-lg" style={{ background: "var(--brand)" }}>
              <Check size={14} className="text-white" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <h2 className="font-display font-bold text-lg" style={{ color: "var(--text-primary)" }}>
              {conversation.groupName ?? "Group Chat"}
            </h2>
            {isAdmin && (
              <button onClick={() => setEditingName(true)} className="p-1 rounded hover:bg-[var(--bg-hover)]">
                <Edit2 size={14} style={{ color: "var(--text-muted)" }} />
              </button>
            )}
          </div>
        )}
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>{conversation.participants?.length} members</p>
      </div>

      {/* Description */}
      <div className="px-5 py-4 border-b border-[var(--border)]">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Description</p>
          {isAdmin && !editingDescription && (
            <button onClick={() => setEditingDescription(true)} className="p-1 rounded hover:bg-[var(--bg-hover)]">
              <Edit2 size={12} style={{ color: "var(--text-muted)" }} />
            </button>
          )}
        </div>
        {editingDescription ? (
          <div className="flex flex-col gap-2">
            <textarea value={groupDescription} onChange={(e) => setGroupDescription(e.target.value)}
              placeholder="Add a group description..." rows={3}
              className="w-full px-3 py-2 rounded-xl text-sm outline-none resize-none"
              style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)", color: "var(--text-primary)" }} />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setEditingDescription(false)} className="px-3 py-1 rounded-lg text-xs"
                style={{ background: "var(--bg-tertiary)", color: "var(--text-muted)" }}>Cancel</button>
              <button onClick={handleSaveDescription} className="px-3 py-1 rounded-lg text-xs text-white"
                style={{ background: "var(--brand)" }}>Save</button>
            </div>
          </div>
        ) : (
          <p className="text-sm" style={{ color: conversation.groupDescription ? "var(--text-secondary)" : "var(--text-muted)" }}>
            {conversation.groupDescription || (isAdmin ? "Tap edit to add a description" : "No description")}
          </p>
        )}
      </div>

      {/* Invite link */}
      <div className="p-4 border-b border-[var(--border)]">
        <p className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Invite Link</p>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs"
          style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)" }}>
          <Link size={12} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
          <span className="flex-1 truncate" style={{ color: "var(--text-secondary)" }}>{inviteLink}</span>
          <button onClick={handleCopyLink} className="flex-shrink-0">
            {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} style={{ color: "var(--text-muted)" }} />}
          </button>
        </div>
        {isAdmin && (
          <button onClick={() => regenerateCode({ conversationId: conversation._id, clerkId })}
            className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>Reset link</button>
        )}
      </div>

      {/* Members */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Members</p>
          {isAdmin && (
            <button onClick={() => setShowAddMembers(!showAddMembers)}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors"
              style={{ color: "var(--brand-light)", background: "var(--brand-dim)" }}>
              <UserPlus size={12} /> Add
            </button>
          )}
        </div>

        {showAddMembers && (
          <div className="mb-3 rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            <div className="p-2 border-b" style={{ borderColor: "var(--border)" }}>
              <div className="relative">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} />
                <input type="text" placeholder="Search users..." value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="w-full pl-7 pr-3 py-1.5 text-xs outline-none rounded-lg"
                  style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)", border: "1px solid var(--border)" }} />
              </div>
            </div>
            <div className="max-h-36 overflow-y-auto">
              {filteredNonMembers?.length === 0 ? (
                <p className="text-xs text-center p-3" style={{ color: "var(--text-muted)" }}>No users to add</p>
              ) : filteredNonMembers?.map((u) => (
                <button key={u._id}
                  onClick={() => setSelectedToAdd((prev) => { const next = new Set(prev); next.has(u._id) ? next.delete(u._id) : next.add(u._id); return next; })}
                  className="w-full flex items-center gap-2 p-2 hover:bg-[var(--bg-hover)] text-left"
                  style={{ background: selectedToAdd.has(u._id) ? "var(--brand-dim)" : undefined }}>
                  <Avatar name={u.name} imageUrl={u.imageUrl} size="sm" clickable={false} />
                  <span className="text-xs flex-1 truncate" style={{ color: "var(--text-primary)" }}>{u.name}</span>
                  {selectedToAdd.has(u._id) && <Check size={12} className="text-brand-400" />}
                </button>
              ))}
            </div>
            {selectedToAdd.size > 0 && (
              <div className="p-2 border-t" style={{ borderColor: "var(--border)" }}>
                <button onClick={handleAddMembers} className="w-full py-1.5 rounded-lg text-xs font-semibold text-white" style={{ background: "var(--brand)" }}>
                  Add {selectedToAdd.size} member{selectedToAdd.size > 1 ? "s" : ""}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="space-y-1">
          {conversation.participants?.map((member: any) => {
            if (!member) return null;
            const isMemberAdmin = conversation.groupAdmins?.includes(member._id);
            const isMe = member.clerkId === clerkId;
            return (
              <div key={member._id} className="flex items-center gap-3 p-2 rounded-xl" style={{ background: "var(--bg-tertiary)" }}>
                <Avatar name={member.name} imageUrl={member.imageUrl} isOnline={member.isOnline} size="sm" clickable={false} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>{isMe ? "You" : member.name}</p>
                    {isMemberAdmin && <Crown size={11} className="text-yellow-400 flex-shrink-0" />}
                  </div>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {isMemberAdmin ? "Admin" : member.isOnline ? "Online" : formatLastSeenInfo(member.lastSeen)}
                  </p>
                </div>
                {isAdmin && !isMe && (
                  <div className="flex gap-1">
                    <button onClick={() => toggleAdmin({ conversationId: conversation._id, clerkId, targetUserId: member._id })}
                      className="p-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors" title={isMemberAdmin ? "Remove admin" : "Make admin"}>
                      {isMemberAdmin ? <ShieldOff size={13} style={{ color: "var(--text-muted)" }} /> : <Shield size={13} style={{ color: "var(--text-muted)" }} />}
                    </button>
                    <button onClick={() => { if (confirm(`Remove ${member.name}?`)) removeMember({ conversationId: conversation._id, clerkId, targetUserId: member._id }); }}
                      className="p-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors" title="Remove">
                      <UserMinus size={13} style={{ color: "#ef4444" }} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Leave group */}
      <div className="p-4 mt-auto">
        <button onClick={handleLeave}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-colors"
          style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.2)" }}>
          <LogOut size={15} /> Leave Group
        </button>
      </div>
    </div>
  );
}
