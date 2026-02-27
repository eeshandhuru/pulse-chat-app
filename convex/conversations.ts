import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { Id } from "./_generated/dataModel";

export const getOrCreateConversation = mutation({
  args: {
    currentUserClerkId: v.string(),
    otherUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    // Get current user
    const currentUser = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) =>
        q.eq("clerkId", args.currentUserClerkId)
      )
      .unique();

    if (!currentUser) throw new Error("Current user not found");

    // Find existing 1:1 conversation
    const allConversations = await ctx.db.query("conversations").collect();
    const existing = allConversations.find(
      (c) =>
        !c.isGroup &&
        c.participants.length === 2 &&
        c.participants.includes(currentUser._id) &&
        c.participants.includes(args.otherUserId)
    );

    if (existing) return existing._id;

    // Create new conversation
    return await ctx.db.insert("conversations", {
      participants: [currentUser._id, args.otherUserId],
      isGroup: false,
      lastMessageTime: Date.now(),
    });
  },
});

export const createGroupConversation = mutation({
  args: {
    currentUserClerkId: v.string(),
    memberIds: v.array(v.id("users")),
    groupName: v.string(),
  },
  handler: async (ctx, args) => {
    const currentUser = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) =>
        q.eq("clerkId", args.currentUserClerkId)
      )
      .unique();

    if (!currentUser) throw new Error("Current user not found");

    const participants = [currentUser._id, ...args.memberIds];

    const inviteCode = Math.random().toString(36).substring(2, 10).toUpperCase();
    return await ctx.db.insert("conversations", {
      participants,
      isGroup: true,
      groupName: args.groupName,
      groupAdmins: [currentUser._id],
      groupInviteCode: inviteCode,
      lastMessageTime: Date.now(),
    });
  },
});

export const getConversations = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const currentUser = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (!currentUser) return [];

    const allConversations = await ctx.db
      .query("conversations")
      .order("desc")
      .collect();

    const userConversations = allConversations.filter((c) =>
      c.participants.includes(currentUser._id)
    );

    // Enrich with participant data
    const enriched = await Promise.all(
      userConversations.map(async (conv) => {
        const participantDetails = await Promise.all(
          conv.participants.map((id) => ctx.db.get(id))
        );

        // Get unread count
        const readReceipt = await ctx.db
          .query("readReceipts")
          .withIndex("by_conversationId_userId", (q) =>
            q.eq("conversationId", conv._id).eq("userId", currentUser._id)
          )
          .unique();

        const allMessages = await ctx.db
          .query("messages")
          .withIndex("by_conversationId", (q) =>
            q.eq("conversationId", conv._id)
          )
          .collect();

        let unreadCount = 0;
        let mentionCount = 0;
        const unreadMessages = readReceipt?.lastReadTime
          ? allMessages.filter(
              (m) => m._creationTime > readReceipt.lastReadTime && m.senderId !== currentUser._id
            )
          : allMessages.filter((m) => m.senderId !== currentUser._id);

        unreadCount = unreadMessages.length;
        mentionCount = unreadMessages.filter(
          (m) => m.mentionedUserIds?.includes(currentUser._id)
        ).length;

        // Compute lastMessage from actual messages so deletes reflect immediately
        const sortedMessages = allMessages.sort(
          (a, b) => b._creationTime - a._creationTime
        );
        const latestMessage = sortedMessages[0];
        const lastMessage = latestMessage
          ? latestMessage.isDeleted
            ? "This message was deleted"
            : latestMessage.content
          : conv.lastMessage;

        // For DMs: check block status and hide online/lastSeen if either side blocked
        let finalParticipants = participantDetails.filter(Boolean) as any[];
        if (!conv.isGroup) {
          const other = finalParticipants.find((p: any) => p?.clerkId !== args.clerkId);
          if (other) {
            const iBlockedThem = (currentUser.blockedUsers ?? []).includes(other._id);
            const theyBlockedMe = (other.blockedUsers ?? []).includes(currentUser._id);
            if (iBlockedThem || theyBlockedMe) {
              // Hide presence info from both sides
              finalParticipants = finalParticipants.map((p: any) =>
                p?._id === other._id ? { ...p, isOnline: false, lastSeen: 0 } : p
              );
            }
          }
        }

        return {
          ...conv,
          lastMessage,
          participants: finalParticipants,
          unreadCount,
          mentionCount,
        };
      })
    );

    return enriched.sort(
      (a, b) => (b.lastMessageTime ?? 0) - (a.lastMessageTime ?? 0)
    );
  },
});

export const getConversationById = query({
  args: { conversationId: v.id("conversations"), clerkId: v.string() },
  handler: async (ctx, args) => {
    const conv = await ctx.db.get(args.conversationId);
    if (!conv) return null;

    const currentUser = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (!currentUser || !conv.participants.includes(currentUser._id))
      return null;

    const participantDetails = await Promise.all(
      conv.participants.map((id) => ctx.db.get(id))
    );

    return {
      ...conv,
      participants: participantDetails.filter(Boolean),
    };
  },
});
