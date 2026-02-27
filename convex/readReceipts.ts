import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const markAsRead = mutation({
  args: {
    conversationId: v.id("conversations"),
    clerkId: v.string(),
    lastReadMessageId: v.optional(v.id("messages")),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (!user) return;

    const existing = await ctx.db
      .query("readReceipts")
      .withIndex("by_conversationId_userId", (q) =>
        q.eq("conversationId", args.conversationId).eq("userId", user._id)
      )
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        lastReadMessageId: args.lastReadMessageId,
        lastReadTime: Date.now(),
      });
    } else {
      await ctx.db.insert("readReceipts", {
        conversationId: args.conversationId,
        userId: user._id,
        lastReadMessageId: args.lastReadMessageId,
        lastReadTime: Date.now(),
      });
    }
  },
});
