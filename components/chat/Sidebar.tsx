"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";
import { ConversationSkeleton } from "@/components/ui/Skeleton";
import { formatConversationTime, cn } from "@/lib/utils";
import { UserButton } from "@clerk/nextjs";
import { Search, Plus, Users, X, Star, FileEdit } from "lucide-react";
import { NewGroupModal } from "./NewGroupModal";
import { StarredMessagesPanel } from "./StarredMessagesPanel";
import { SearchModal } from "./SearchModal";

interface SidebarProps {
  clerkId: string;
  currentUser: any;
  activeConversationId: Id<"conversations"> | null;
  onSelectConversation: (id: Id<"conversations">) => void;
}

export function Sidebar({ clerkId, currentUser, activeConversationId, onSelectConversation }: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [showStarred, setShowStarred] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);

  const conversations = useQuery(api.conversations.getConversations, { clerkId });
  const allUsers = useQuery(api.users.getAllUsers, { clerkId });
  const allDrafts = useQuery(api.drafts.getAllDrafts, { clerkId });
  const createConversation = useMutation(api.conversations.getOrCreateConversation);

  // Build a map of conversationId → draft content for quick lookup
  const draftMap = new Map(allDrafts?.map((d) => [d.conversationId, d.content]) ?? []);

  const searchedUsers = allUsers?.filter((u) => {
    if (!userSearchQuery.trim()) return true;
    const q = userSearchQuery.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
  });

  const filteredConversations = conversations?.filter((conv) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    if (conv.isGroup) return conv.groupName?.toLowerCase().includes(q);
    const other = conv.participants?.find((p: any) => p?.clerkId !== clerkId);
    return other?.name?.toLowerCase().includes(q) || other?.username?.toLowerCase().includes(q) ;
  });

  const handleSelectUser = async (userId: Id<"users">) => {
    const convId = await createConversation({ currentUserClerkId: clerkId, otherUserId: userId });
    onSelectConversation(convId);
    setShowUserSearch(false);
    setUserSearchQuery("");
  };

  return (
    <div className="flex flex-col h-full" style={{ background: "var(--bg-secondary)", borderRight: "1px solid var(--border)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 flex-shrink-0 border-b" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center gap-2">
          <UserButton afterSignOutUrl="/sign-in" />
          <div>
            <h1 className="font-display font-bold text-base leading-tight" style={{ color: "var(--text-primary)" }}>Pulse</h1>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>{currentUser?.name ?? ""}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {/* Global search */}
          <button onClick={() => setShowGlobalSearch(true)} className="p-2 rounded-xl hover:bg-[var(--bg-hover)] transition-colors" title="Search messages">
            <Search size={16} style={{ color: "var(--text-muted)" }} />
          </button>
          {/* Starred messages */}
          <button onClick={() => setShowStarred(true)} className="p-2 rounded-xl hover:bg-[var(--bg-hover)] transition-colors" title="Starred messages">
            <Star size={16} style={{ color: "var(--text-muted)" }} />
          </button>
          {/* New group */}
          <button onClick={() => setShowGroupModal(true)} className="p-2 rounded-xl hover:bg-[var(--bg-hover)] transition-colors" title="New group">
            <Users size={16} style={{ color: "var(--text-muted)" }} />
          </button>
          {/* New DM */}
          <button onClick={() => setShowUserSearch(!showUserSearch)} className={cn("p-2 rounded-xl transition-colors", showUserSearch ? "bg-[var(--brand-dim)]" : "hover:bg-[var(--bg-hover)]")} title="New message">
            <Plus size={16} style={{ color: showUserSearch ? "var(--brand-light)" : "var(--text-muted)" }} />
          </button>
        </div>
      </div>

      {/* User search panel */}
      {showUserSearch && (
        <div className="px-4 py-3 border-b flex-shrink-0" style={{ borderColor: "var(--border)" }}>
          <div className="relative mb-2">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search users..."
              value={userSearchQuery}
              onChange={(e) => setUserSearchQuery(e.target.value)}
              autoFocus
              className="w-full pl-8 pr-8 py-2 rounded-xl text-sm outline-none"
              style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
            />
            {userSearchQuery && (
              <button onClick={() => setUserSearchQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2">
                <X size={12} style={{ color: "var(--text-muted)" }} />
              </button>
            )}
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {searchedUsers?.length === 0 ? (
              <p className="text-xs text-center py-3" style={{ color: "var(--text-muted)" }}>No users found</p>
            ) : (
              searchedUsers?.map((user) => (
                <button key={user._id} onClick={() => handleSelectUser(user._id)}
                  className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-[var(--bg-hover)] text-left transition-colors">
                  <Avatar name={user.name} imageUrl={user.imageUrl} isOnline={user.isOnline} size="sm" clickable={false} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>{user.name}</p>
                    <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>{user.username}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Conversation search */}
      <div className="px-4 py-2 flex-shrink-0">
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 rounded-xl text-sm outline-none"
            style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto">
        {conversations === undefined ? (
          <div className="space-y-1 px-2">
            {Array.from({ length: 6 }).map((_, i) => <ConversationSkeleton key={i} />)}
          </div>
        ) : filteredConversations?.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "var(--bg-tertiary)" }}>
              <Search size={20} style={{ color: "var(--text-muted)" }} />
            </div>
            <p className="text-sm text-center" style={{ color: "var(--text-muted)" }}>
              {searchQuery ? "No conversations match your search" : "No conversations yet. Start one!"}
            </p>
          </div>
        ) : (
          filteredConversations?.map((conv) => {
            const isGroup = conv.isGroup;
            const otherUser = !isGroup ? conv.participants?.find((p: any) => p?.clerkId !== clerkId) : null;
            const displayName = isGroup ? conv.groupName ?? "Group Chat" : otherUser?.name ?? "Unknown";
            const displayImage = isGroup ? conv.groupImage : otherUser?.imageUrl;
            const isOnline = isGroup ? undefined : otherUser?.isOnline;
            const isActive = conv._id === activeConversationId;
            const draft = draftMap.get(conv._id);
            const previewText = draft
              ? draft
              : conv.lastMessage
                ? conv.lastMessage.length > 40 ? conv.lastMessage.slice(0, 40) + "..." : conv.lastMessage
                : "No messages yet";

            return (
              <button
                key={conv._id}
                onClick={() => onSelectConversation(conv._id)}
                className={cn("w-full flex items-center gap-3 px-4 py-3 text-left transition-all duration-150", isActive ? "border-r-2 border-brand-500" : "hover:bg-[var(--bg-hover)]")}
                style={{ background: isActive ? "var(--brand-dim)" : undefined }}
              >
                <Avatar name={displayName} imageUrl={displayImage} isOnline={isOnline} size="md" clickable={false} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className={cn("text-sm font-medium truncate", isActive ? "text-brand-300" : "")}
                      style={{ color: isActive ? undefined : "var(--text-primary)" }}>
                      {displayName}
                    </span>
                    <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                      {conv.mentionCount > 0 && (
                        <span className="text-xs font-bold rounded-full px-1.5 py-0.5 min-w-[1.25rem] text-center" style={{ background: "var(--brand)", color: "white" }} title={`${conv.mentionCount} unread mention${conv.mentionCount > 1 ? "s" : ""}`}>
                          @{conv.mentionCount}
                        </span>
                      )}
                      {conv.unreadCount > 0 && (
                        <span className="text-xs font-bold bg-brand-500 text-white rounded-full px-1.5 py-0.5 min-w-[1.25rem] text-center">
                          {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                        </span>
                      )}
                      {conv.lastMessageTime && (
                        <span className="text-xs flex-shrink-0" style={{ color: "var(--text-muted)" }}>
                          {formatConversationTime(conv.lastMessageTime)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    {draft && (
                      <FileEdit size={11} className="flex-shrink-0" style={{ color: "var(--brand-light)" }} />
                    )}
                    <p className={cn("text-xs truncate", conv.unreadCount > 0 ? "font-medium" : "")}
                      style={{ color: draft ? "var(--brand-light)" : conv.unreadCount > 0 ? "var(--text-secondary)" : "var(--text-muted)" }}>
                      {draft ? `Draft: ${previewText.length > 35 ? previewText.slice(0, 35) + "..." : previewText}` : previewText}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Modals */}
      {showGroupModal && (
        <NewGroupModal clerkId={clerkId} onClose={() => setShowGroupModal(false)}
          onCreated={(id) => { onSelectConversation(id); setShowGroupModal(false); }} />
      )}
      {showStarred && (
        <StarredMessagesPanel clerkId={clerkId} onClose={() => setShowStarred(false)}
          onSelectConversation={(id) => { onSelectConversation(id); setShowStarred(false); }} />
      )}
      {showGlobalSearch && (
        <SearchModal clerkId={clerkId} onClose={() => setShowGlobalSearch(false)}
          onSelectConversation={(id) => { onSelectConversation(id); setShowGlobalSearch(false); }} />
      )}
    </div>
  );
}
