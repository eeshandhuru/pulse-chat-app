import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Returns true if userA has blocked userB OR userB has blocked userA
export const isBlockedBetween = query({
  args: { clerkId: v.string(), otherUserId: v.id("users") },
  handler: async (ctx, args) => {
    const me = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!me) return { blocked: false, iBlockedThem: false, theyBlockedMe: false };

    const iBlockedThem = (me.blockedUsers ?? []).includes(args.otherUserId);

    const other = await ctx.db.get(args.otherUserId);
    const theyBlockedMe = (other?.blockedUsers ?? []).includes(me._id);

    return { blocked: iBlockedThem || theyBlockedMe, iBlockedThem, theyBlockedMe };
  },
});

export const blockUser = mutation({
  args: { clerkId: v.string(), targetUserId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");
    const blocked = user.blockedUsers ?? [];
    if (!blocked.includes(args.targetUserId)) {
      await ctx.db.patch(user._id, { blockedUsers: [...blocked, args.targetUserId] });
    }
  },
});

export const unblockUser = mutation({
  args: { clerkId: v.string(), targetUserId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");
    await ctx.db.patch(user._id, {
      blockedUsers: (user.blockedUsers ?? []).filter((id) => id !== args.targetUserId),
    });
  },
});
