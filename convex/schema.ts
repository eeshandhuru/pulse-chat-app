import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    name: v.string(),
    email: v.string(),
    username: v.string(),
    imageUrl: v.optional(v.string()),
    isOnline: v.boolean(),
    lastSeen: v.number(),
    blockedUsers: v.optional(v.array(v.id("users"))),
  })
    .index("by_clerkId", ["clerkId"])
    .index("by_username", ["username"]),

  conversations: defineTable({
    participants: v.array(v.id("users")),
    isGroup: v.boolean(),
    groupName: v.optional(v.string()),
    groupDescription: v.optional(v.string()),
    groupImage: v.optional(v.string()),
    groupAdmins: v.optional(v.array(v.id("users"))),
    groupInviteCode: v.optional(v.string()),
    pinnedMessageId: v.optional(v.id("messages")),
    lastMessage: v.optional(v.string()),
    lastMessageTime: v.optional(v.number()),
    lastMessageSenderId: v.optional(v.id("users")),
  }).index("by_lastMessageTime", ["lastMessageTime"])
    .index("by_groupInviteCode", ["groupInviteCode"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    senderId: v.id("users"),
    content: v.string(),
    messageType: v.optional(v.union(
      v.literal("text"),
      v.literal("image"),
      v.literal("video"),
      v.literal("file"),
      v.literal("audio")
    )),
    fileId: v.optional(v.id("_storage")),
    fileName: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    mimeType: v.optional(v.string()),
    isDeleted: v.boolean(),
    isEdited: v.optional(v.boolean()),
    replyToId: v.optional(v.id("messages")),
    forwardedFromId: v.optional(v.id("messages")),
    mentionedUserIds: v.optional(v.array(v.id("users"))),
    reactions: v.optional(
      v.array(
        v.object({
          emoji: v.string(),
          userIds: v.array(v.id("users")),
        })
      )
    ),
  })
    .index("by_conversationId", ["conversationId"])
    .searchIndex("search_content", { searchField: "content", filterFields: ["conversationId"] }),

  starredMessages: defineTable({
    userId: v.id("users"),
    messageId: v.id("messages"),
    conversationId: v.id("conversations"),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_messageId", ["userId", "messageId"]),

  typingIndicators: defineTable({
    conversationId: v.id("conversations"),
    userId: v.id("users"),
    isTyping: v.boolean(),
    updatedAt: v.number(),
  })
    .index("by_conversationId", ["conversationId"])
    .index("by_conversationId_userId", ["conversationId", "userId"]),

  readReceipts: defineTable({
    conversationId: v.id("conversations"),
    userId: v.id("users"),
    lastReadMessageId: v.optional(v.id("messages")),
    lastReadTime: v.number(),
  })
    .index("by_conversationId_userId", ["conversationId", "userId"])
    .index("by_userId", ["userId"])
    .index("by_conversationId", ["conversationId"]),

  drafts: defineTable({
    userId: v.id("users"),
    conversationId: v.id("conversations"),
    content: v.string(),
    updatedAt: v.number(),
  })
    .index("by_userId_conversationId", ["userId", "conversationId"]),
});