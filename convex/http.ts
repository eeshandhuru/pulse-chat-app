import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { WebhookEvent } from "@clerk/nextjs/server";
import { Webhook } from "svix";

const http = httpRouter();

http.route({
  path: "/clerk-webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new Error("Missing CLERK_WEBHOOK_SECRET environment variable");
    }

    const svix_id = request.headers.get("svix-id");
    const svix_timestamp = request.headers.get("svix-timestamp");
    const svix_signature = request.headers.get("svix-signature");

    if (!svix_id || !svix_timestamp || !svix_signature) {
      return new Response("Missing svix headers", { status: 400 });
    }

    const payload = await request.json();
    const body = JSON.stringify(payload);

    const wh = new Webhook(webhookSecret);
    let event: WebhookEvent;

    try {
      event = wh.verify(body, {
        "svix-id": svix_id,
        "svix-timestamp": svix_timestamp,
        "svix-signature": svix_signature,
      }) as WebhookEvent;
    } catch {
      return new Response("Invalid webhook signature", { status: 400 });
    }

    const eventType = event.type;

    if (eventType === "user.created" || eventType === "user.updated") {
      const { id, email_addresses, username, first_name, last_name, image_url } =
        event.data;

      const name =
        `${first_name ?? ""} ${last_name ?? ""}`.trim() ||
        email_addresses[0]?.email_address?.split("@")[0] ||
        "Unknown User";

      await ctx.runMutation(internal.users.upsertUser, {
        clerkId: id,
        name,
        email: email_addresses[0]?.email_address ?? "",
        username: username ?? "",
        imageUrl: image_url,
      });
    }

    if (eventType === "user.deleted") {
      const { id } = event.data;
      if (id) {
        await ctx.runMutation(internal.users.deleteUser, { clerkId: id });
      }
    }

    return new Response(null, { status: 200 });
  }),
});

export default http;
