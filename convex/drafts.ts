import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const saveDraft = mutation({
  args: { clerkId: v.string(), conversationId: v.id("conversations"), content: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) return;

    const existing = await ctx.db
      .query("drafts")
      .withIndex("by_userId_conversationId", (q) =>
        q.eq("userId", user._id).eq("conversationId", args.conversationId)
      )
      .unique();

    if (args.content.trim() === "") {
      if (existing) await ctx.db.delete(existing._id);
      return;
    }

    if (existing) {
      await ctx.db.patch(existing._id, { content: args.content, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("drafts", {
        userId: user._id,
        conversationId: args.conversationId,
        content: args.content,
        updatedAt: Date.now(),
      });
    }
  },
});

export const getDraft = query({
  args: { clerkId: v.string(), conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) return null;

    return await ctx.db
      .query("drafts")
      .withIndex("by_userId_conversationId", (q) =>
        q.eq("userId", user._id).eq("conversationId", args.conversationId)
      )
      .unique();
  },
});

export const getAllDrafts = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) return [];
    return await ctx.db
      .query("drafts")
      .withIndex("by_userId_conversationId", (q) => q.eq("userId", user._id))
      .collect();
  },
});
