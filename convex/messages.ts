import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const sendMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    clerkId: v.string(),
    content: v.string(),
    replyToId: v.optional(v.id("messages")),
    mentionedUserIds: v.optional(v.array(v.id("users"))),
    messageType: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const sender = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!sender) throw new Error("Sender not found");

    // Check if this is a DM and either party has blocked the other — silently drop
    const conv = await ctx.db.get(args.conversationId);
    if (conv && !conv.isGroup) {
      const otherId = conv.participants.find((id) => id !== sender._id);
      if (otherId) {
        const other = await ctx.db.get(otherId);
        const iBlockedThem = (sender.blockedUsers ?? []).includes(otherId);
        const theyBlockedMe = (other?.blockedUsers ?? []).includes(sender._id);
        if (iBlockedThem || theyBlockedMe) {
          // Silently drop — don't throw, just return without inserting
          return null;
        }
      }
    }

    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      senderId: sender._id,
      content: args.content,
      replyToId: args.replyToId,
      mentionedUserIds: args.mentionedUserIds,
      isDeleted: false,
      reactions: [],
    });

    await ctx.db.patch(args.conversationId, {
      lastMessage: args.content,
      lastMessageTime: Date.now(),
      lastMessageSenderId: sender._id,
    });

    const typingIndicator = await ctx.db
      .query("typingIndicators")
      .withIndex("by_conversationId_userId", (q) =>
        q.eq("conversationId", args.conversationId).eq("userId", sender._id)
      )
      .unique();
    if (typingIndicator) {
      await ctx.db.patch(typingIndicator._id, { isTyping: false, updatedAt: Date.now() });
    }

    return messageId;
  },
});

export const getMessages = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversationId", (q) => q.eq("conversationId", args.conversationId))
      .order("asc")
      .collect();

    const enriched = await Promise.all(
      messages.map(async (msg) => {
        const sender = await ctx.db.get(msg.senderId);
        let replyTo = null;
        if (msg.replyToId) {
          const replyMsg = await ctx.db.get(msg.replyToId);
          if (replyMsg) {
            const replySender = await ctx.db.get(replyMsg.senderId);
            replyTo = { ...replyMsg, sender: replySender };
          }
        }
        return { ...msg, sender, replyTo };
      })
    );
    return enriched;
  },
});

export const searchMessages = query({
  args: {
    query: v.string(),
    conversationId: v.optional(v.id("conversations")),
    clerkId: v.string(),
  },
  handler: async (ctx, args) => {
    if (!args.query.trim()) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) return [];

    let results;
    if (args.conversationId) {
      results = await ctx.db
        .query("messages")
        .withSearchIndex("search_content", (q) =>
          q.search("content", args.query).eq("conversationId", args.conversationId!)
        )
        .take(30);
    } else {
      results = await ctx.db
        .query("messages")
        .withSearchIndex("search_content", (q) =>
          q.search("content", args.query)
        )
        .take(50);
    }

    const enriched = await Promise.all(
      results
        .filter((m) => !m.isDeleted)
        .map(async (msg) => {
          const sender = await ctx.db.get(msg.senderId);
          const conv = await ctx.db.get(msg.conversationId);
          return { ...msg, sender, conversation: conv };
        })
    );

    // Filter to only conversations the user participates in
    return enriched.filter((m) => m.conversation?.participants.includes(user._id));
  },
});

export const editMessage = mutation({
  args: {
    messageId: v.id("messages"),
    clerkId: v.string(),
    newContent: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const message = await ctx.db.get(args.messageId);
    if (!message) throw new Error("Message not found");
    if (message.senderId !== user._id) throw new Error("Cannot edit others' messages");
    if (message.isDeleted) throw new Error("Cannot edit deleted message");

    await ctx.db.patch(args.messageId, {
      content: args.newContent,
      isEdited: true,
    });

    // Update lastMessage preview if this was the latest
    const allMessages = await ctx.db
      .query("messages")
      .withIndex("by_conversationId", (q) => q.eq("conversationId", message.conversationId))
      .collect();
    const latest = allMessages.sort((a, b) => b._creationTime - a._creationTime)[0];
    if (latest?._id === args.messageId) {
      await ctx.db.patch(message.conversationId, { lastMessage: args.newContent });
    }
  },
});

export const deleteMessage = mutation({
  args: { messageId: v.id("messages"), clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const message = await ctx.db.get(args.messageId);
    if (!message) throw new Error("Message not found");
    if (message.senderId !== user._id) throw new Error("Cannot delete others' messages");

    await ctx.db.patch(args.messageId, { isDeleted: true });

    const allMessages = await ctx.db
      .query("messages")
      .withIndex("by_conversationId", (q) => q.eq("conversationId", message.conversationId))
      .collect();
    const latest = allMessages.sort((a, b) => b._creationTime - a._creationTime)[0];
    if (latest?._id === args.messageId) {
      await ctx.db.patch(message.conversationId, { lastMessage: "This message was deleted" });
    }
  },
});

export const toggleReaction = mutation({
  args: { messageId: v.id("messages"), clerkId: v.string(), emoji: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const message = await ctx.db.get(args.messageId);
    if (!message) throw new Error("Message not found");

    const reactions = message.reactions ?? [];
    const existing = reactions.find((r) => r.emoji === args.emoji);
    let newReactions;

    if (existing) {
      const hasReacted = existing.userIds.includes(user._id);
      if (hasReacted) {
        const newUserIds = existing.userIds.filter((id) => id !== user._id);
        newReactions = newUserIds.length === 0
          ? reactions.filter((r) => r.emoji !== args.emoji)
          : reactions.map((r) => r.emoji === args.emoji ? { ...r, userIds: newUserIds } : r);
      } else {
        newReactions = reactions.map((r) =>
          r.emoji === args.emoji ? { ...r, userIds: [...r.userIds, user._id] } : r
        );
      }
    } else {
      newReactions = [...reactions, { emoji: args.emoji, userIds: [user._id] }];
    }

    await ctx.db.patch(args.messageId, { reactions: newReactions });
  },
});

export const forwardMessage = mutation({
  args: {
    messageId: v.id("messages"),
    targetConversationId: v.id("conversations"),
    clerkId: v.string(),
  },
  handler: async (ctx, args) => {
    const sender = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!sender) throw new Error("Sender not found");

    const original = await ctx.db.get(args.messageId);
    if (!original) throw new Error("Message not found");

    const newMessageId = await ctx.db.insert("messages", {
      conversationId: args.targetConversationId,
      senderId: sender._id,
      content: original.content,
      messageType: original.messageType,
      fileId: original.fileId,
      fileName: original.fileName,
      fileSize: original.fileSize,
      mimeType: original.mimeType,
      forwardedFromId: args.messageId,
      isDeleted: false,
      reactions: [],
    });

    await ctx.db.patch(args.targetConversationId, {
      lastMessage: original.messageType === "image" ? "📷 Image" :
                   original.messageType === "video" ? "🎥 Video" :
                   original.messageType === "file" ? `📎 ${original.fileName}` :
                   original.content,
      lastMessageTime: Date.now(),
      lastMessageSenderId: sender._id,
    });

    return newMessageId;
  },
});

export const pinMessage = mutation({
  args: { conversationId: v.id("conversations"), messageId: v.optional(v.id("messages")), clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");
    await ctx.db.patch(args.conversationId, { pinnedMessageId: args.messageId });
  },
});

export const getPinnedMessage = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conv = await ctx.db.get(args.conversationId);
    if (!conv?.pinnedMessageId) return null;
    const msg = await ctx.db.get(conv.pinnedMessageId);
    if (!msg || msg.isDeleted) return null;
    const sender = await ctx.db.get(msg.senderId);
    return { ...msg, sender };
  },
});

export const toggleStarMessage = mutation({
  args: { messageId: v.id("messages"), clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const message = await ctx.db.get(args.messageId);
    if (!message) throw new Error("Message not found");

    const existing = await ctx.db
      .query("starredMessages")
      .withIndex("by_userId_messageId", (q) => q.eq("userId", user._id).eq("messageId", args.messageId))
      .unique();

    if (existing) {
      await ctx.db.delete(existing._id);
      return false;
    } else {
      await ctx.db.insert("starredMessages", {
        userId: user._id,
        messageId: args.messageId,
        conversationId: message.conversationId,
      });
      return true;
    }
  },
});

export const getStarredMessages = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) return [];

    const starred = await ctx.db
      .query("starredMessages")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    const enriched = await Promise.all(
      starred.map(async (s) => {
        const message = await ctx.db.get(s.messageId);
        if (!message || message.isDeleted) return null;
        const sender = await ctx.db.get(message.senderId);
        const conv = await ctx.db.get(message.conversationId);
        return { ...s, message: { ...message, sender }, conversation: conv };
      })
    );
    return enriched.filter(Boolean);
  },
});

export const isMessageStarred = query({
  args: { messageId: v.id("messages"), clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) return false;
    const existing = await ctx.db
      .query("starredMessages")
      .withIndex("by_userId_messageId", (q) => q.eq("userId", user._id).eq("messageId", args.messageId))
      .unique();
    return !!existing;
  },
});

export const getConversationMedia = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversationId", (q) => q.eq("conversationId", args.conversationId))
      .collect();

    return messages.filter(
      (m) => !m.isDeleted && (m.messageType === "image" || m.messageType === "video") && m.fileId
    );
  },
});

export const getMessageReadReceipts = query({
  args: { messageId: v.id("messages"), conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.messageId);
    if (!message) return [];

    const receipts = await ctx.db
      .query("readReceipts")
      .withIndex("by_conversationId", (q) => q.eq("conversationId", args.conversationId))
      .collect();

    const readers = await Promise.all(
      receipts
        .filter((r) => r.lastReadTime >= message._creationTime && r.userId !== message.senderId)
        .map(async (r) => {
          const user = await ctx.db.get(r.userId);
          return user;
        })
    );
    return readers.filter(Boolean);
  },
});

export const retryFailedMessage = mutation({
  args: { conversationId: v.id("conversations"), clerkId: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const sender = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!sender) throw new Error("Sender not found");

    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      senderId: sender._id,
      content: args.content,
      isDeleted: false,
      reactions: [],
    });

    await ctx.db.patch(args.conversationId, {
      lastMessage: args.content,
      lastMessageTime: Date.now(),
      lastMessageSenderId: sender._id,
    });

    return messageId;
  },
});
