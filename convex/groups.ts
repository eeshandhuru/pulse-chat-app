import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { Id } from "./_generated/dataModel";

function generateInviteCode(): string {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

export const getGroupByInviteCode = query({
  args: { inviteCode: v.string() },
  handler: async (ctx, args) => {
    const conv = await ctx.db
      .query("conversations")
      .withIndex("by_groupInviteCode", (q) =>
        q.eq("groupInviteCode", args.inviteCode)
      )
      .unique();
    if (!conv) return null;
    const participants = await Promise.all(conv.participants.map((id) => ctx.db.get(id)));
    return { ...conv, participants: participants.filter(Boolean) };
  },
});

export const joinGroupByInviteCode = mutation({
  args: { inviteCode: v.string(), clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const conv = await ctx.db
      .query("conversations")
      .withIndex("by_groupInviteCode", (q) =>
        q.eq("groupInviteCode", args.inviteCode)
      )
      .unique();
    if (!conv) throw new Error("Invalid invite link");
    if (conv.participants.includes(user._id)) return conv._id;

    await ctx.db.patch(conv._id, {
      participants: [...conv.participants, user._id],
    });
    return conv._id;
  },
});

export const regenerateInviteCode = mutation({
  args: { conversationId: v.id("conversations"), clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const conv = await ctx.db.get(args.conversationId);
    if (!conv) throw new Error("Conversation not found");
    if (!conv.groupAdmins?.includes(user._id)) throw new Error("Not an admin");

    const newCode = generateInviteCode();
    await ctx.db.patch(args.conversationId, { groupInviteCode: newCode });
    return newCode;
  },
});

export const updateGroupInfo = mutation({
  args: {
    conversationId: v.id("conversations"),
    clerkId: v.string(),
    groupName: v.optional(v.string()),
    groupDescription: v.optional(v.string()),
    groupImage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const conv = await ctx.db.get(args.conversationId);
    if (!conv) throw new Error("Conversation not found");
    if (!conv.groupAdmins?.includes(user._id)) throw new Error("Not an admin");

    const patch: any = {};
    if (args.groupName !== undefined) patch.groupName = args.groupName;
    if (args.groupDescription !== undefined) patch.groupDescription = args.groupDescription;
    if (args.groupImage !== undefined) patch.groupImage = args.groupImage;
    await ctx.db.patch(args.conversationId, patch);
  },
});

export const removeMember = mutation({
  args: {
    conversationId: v.id("conversations"),
    clerkId: v.string(),
    targetUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const conv = await ctx.db.get(args.conversationId);
    if (!conv) throw new Error("Conversation not found");
    if (!conv.groupAdmins?.includes(user._id)) throw new Error("Not an admin");

    const newParticipants = conv.participants.filter((id) => id !== args.targetUserId);
    const newAdmins = (conv.groupAdmins ?? []).filter((id) => id !== args.targetUserId);
    await ctx.db.patch(args.conversationId, {
      participants: newParticipants,
      groupAdmins: newAdmins,
    });
  },
});

export const leaveGroup = mutation({
  args: { conversationId: v.id("conversations"), clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const conv = await ctx.db.get(args.conversationId);
    if (!conv) throw new Error("Conversation not found");

    const newParticipants = conv.participants.filter((id) => id !== user._id);
    const newAdmins = (conv.groupAdmins ?? []).filter((id) => id !== user._id);

    // If no admins left, promote the first remaining member
    const finalAdmins =
      newAdmins.length === 0 && newParticipants.length > 0
        ? [newParticipants[0]]
        : newAdmins;

    await ctx.db.patch(args.conversationId, {
      participants: newParticipants,
      groupAdmins: finalAdmins,
    });
  },
});

export const toggleAdmin = mutation({
  args: {
    conversationId: v.id("conversations"),
    clerkId: v.string(),
    targetUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const conv = await ctx.db.get(args.conversationId);
    if (!conv) throw new Error("Conversation not found");
    if (!conv.groupAdmins?.includes(user._id)) throw new Error("Not an admin");

    const admins = conv.groupAdmins ?? [];
    const isAdmin = admins.includes(args.targetUserId);
    const newAdmins = isAdmin
      ? admins.filter((id) => id !== args.targetUserId)
      : [...admins, args.targetUserId];

    await ctx.db.patch(args.conversationId, { groupAdmins: newAdmins });
  },
});

export const addMembers = mutation({
  args: {
    conversationId: v.id("conversations"),
    clerkId: v.string(),
    userIds: v.array(v.id("users")),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error("User not found");

    const conv = await ctx.db.get(args.conversationId);
    if (!conv) throw new Error("Conversation not found");
    if (!conv.groupAdmins?.includes(user._id)) throw new Error("Not an admin");

    const newMembers = args.userIds.filter((id) => !conv.participants.includes(id));
    await ctx.db.patch(args.conversationId, {
      participants: [...conv.participants, ...newMembers],
    });
  },
});