import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const getFileUrl = query({
  args: { fileId: v.id("_storage") },
  handler: async (ctx, args) => {
    return await ctx.storage.getUrl(args.fileId);
  },
});

export const sendFileMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    clerkId: v.string(),
    fileId: v.id("_storage"),
    fileName: v.string(),
    fileSize: v.number(),
    mimeType: v.string(),
  },
  handler: async (ctx, args) => {
    const sender = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!sender) throw new Error("Sender not found");

    const isImage = args.mimeType.startsWith("image/");
    const isVideo = args.mimeType.startsWith("video/");
    const messageType = isImage ? "image" : isVideo ? "video" : "file";

    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      senderId: sender._id,
      content: args.fileName,
      messageType,
      fileId: args.fileId,
      fileName: args.fileName,
      fileSize: args.fileSize,
      mimeType: args.mimeType,
      isDeleted: false,
      reactions: [],
    });

    const preview = isImage ? "📷 Image" : isVideo ? "🎥 Video" : `📎 ${args.fileName}`;

    await ctx.db.patch(args.conversationId, {
      lastMessage: preview,
      lastMessageTime: Date.now(),
      lastMessageSenderId: sender._id,
    });

    return messageId;
  },
});

export const sendVoiceMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    clerkId: v.string(),
    fileId: v.id("_storage"),
    duration: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const sender = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!sender) throw new Error("Sender not found");

    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      senderId: sender._id,
      content: args.duration ? `🎤 Voice message (${Math.round(args.duration)}s)` : "🎤 Voice message",
      messageType: "audio",
      fileId: args.fileId,
      fileName: "voice-message.webm",
      mimeType: "audio/webm",
      isDeleted: false,
      reactions: [],
    });

    await ctx.db.patch(args.conversationId, {
      lastMessage: "🎤 Voice message",
      lastMessageTime: Date.now(),
      lastMessageSenderId: sender._id,
    });

    return messageId;
  },
});