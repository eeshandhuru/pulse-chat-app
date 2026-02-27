# Pulse — Real-time Chat App

A full-featured real-time messaging application built with **Next.js 14**, **TypeScript**, **Convex**, and **Clerk**.

---

## Features Implemented

All 14 features from the coding challenge:

1. **Authentication** — Clerk-powered sign up/sign in (email + social), user profiles stored in Convex
2. **User List & Search** — Browse all users, search by name, click to start a conversation
3. **One-on-One Direct Messages** — Real-time private messaging using Convex subscriptions
4. **Message Timestamps** — Smart formatting: time only for today, date+time for older, year for past years
5. **Empty States** — Helpful UI for: no conversations, no messages, no search results
6. **Responsive Layout** — Desktop: sidebar + chat side-by-side; Mobile: tap conversation → full-screen chat + back button
7. **Online/Offline Status** — Green indicator for online users, updates in real time via `visibilitychange` + `beforeunload`
8. **Typing Indicator** — "X is typing..." with animated dots; disappears after 2s inactivity or on send
9. **Unread Message Count** — Badge on each conversation in sidebar, clears on open, updates in real time
10. **Smart Auto-Scroll** — Auto-scrolls to latest message; if user scrolled up, shows "↓ N new messages" button
11. **Delete Own Messages** — Soft delete: shows "This message was deleted" in italics for all users
12. **Message Reactions** — 👍 ❤️ 😂 😮 😢 on hover; toggle on/off; shows counts
13. **Loading & Error States** — Skeleton loaders for conversations/messages; send error with retry option
14. **Group Chat** — Create named group with multiple members; all see messages in real time

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 (App Router) + TypeScript |
| Styling | Tailwind CSS + custom CSS variables |
| Backend / DB / Realtime | Convex |
| Authentication | Clerk |
| Deployment | Vercel |

---

## Setup Instructions

### 1. Clone the repository

```bash
git clone https://github.com/yourusername/pulse-chat
cd pulse-chat
npm install
```

### 2. Set up Convex

```bash
npx convex dev
```

This will prompt you to create/log in to a Convex account and link a project. Copy the `NEXT_PUBLIC_CONVEX_URL` value it gives you.

### 3. Set up Clerk

1. Go to [clerk.com](https://clerk.com) and create a new app
2. Enable Email and any social providers you want
3. Copy your **Publishable Key** and **Secret Key**
4. In Clerk Dashboard → Webhooks → Add endpoint:
   - URL: `https://your-convex-url.convex.site/clerk-webhook`
   - Events: `user.created`, `user.updated`, `user.deleted`
   - Copy the **Signing Secret**

### 4. Configure environment variables

Copy `.env.local.example` to `.env.local` and fill in your values:

```env
NEXT_PUBLIC_CONVEX_URL=https://your-project.convex.cloud
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
CLERK_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/
```

Also add the Convex environment variables via the Convex dashboard or CLI:
```bash
npx convex env set CLERK_WEBHOOK_SECRET whsec_...
```

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Project Structure

```
pulse-chat/
├── app/
│   ├── globals.css           # Global styles + CSS variables
│   ├── layout.tsx            # Root layout with Clerk + Convex providers
│   ├── page.tsx              # Main app page (online status, renders ChatLayout)
│   ├── sign-in/[[...sign-in]]/page.tsx
│   └── sign-up/[[...sign-up]]/page.tsx
├── components/
│   ├── ConvexClientProvider.tsx   # Wraps app with ConvexProviderWithClerk
│   ├── chat/
│   │   ├── ChatLayout.tsx        # Two-panel layout, mobile/desktop responsiveness
│   │   ├── Sidebar.tsx           # Conversations list, search, user search, nav
│   │   ├── ChatWindow.tsx        # Message thread, input, auto-scroll, typing
│   │   ├── MessageBubble.tsx     # Individual message with reactions/delete/timestamp
│   │   └── NewGroupModal.tsx     # Modal to create group conversations
│   └── ui/
│       ├── Avatar.tsx            # User avatar with online indicator
│       ├── Skeleton.tsx          # Skeleton loaders for loading states
│       └── LoadingScreen.tsx     # Full-screen loading spinner
├── convex/
│   ├── schema.ts             # Database schema (users, conversations, messages, etc.)
│   ├── http.ts               # Clerk webhook handler
│   ├── users.ts              # User CRUD, online status, search
│   ├── conversations.ts      # Create/get conversations and groups
│   ├── messages.ts           # Send, delete, react to messages
│   ├── typing.ts             # Typing indicators
│   └── readReceipts.ts       # Unread message tracking
├── lib/
│   └── utils.ts              # cn(), formatMessageTime(), formatConversationTime()
├── hooks/                    # (available for custom hooks if needed)
└── middleware.ts             # Clerk auth protection
```

---

## Convex Schema Design

### `users`
Stores Clerk user profiles synced via webhook. Indexed by `clerkId` for fast lookup.

### `conversations`
Supports both 1:1 and group chats via `isGroup` flag and `participants` array. Tracks `lastMessage` for sidebar preview.

### `messages`
Soft-delete via `isDeleted` boolean. Reactions stored as embedded array of `{emoji, userIds[]}` for simplicity. Indexed by `conversationId` for efficient message loading.

### `typingIndicators`
One record per user per conversation. `updatedAt` timestamp allows "stale" detection (>3s = not typing).

### `readReceipts`
Tracks `lastReadTime` per user per conversation. Unread count computed as messages newer than `lastReadTime` not sent by current user.

---

## Deployment

### Vercel

1. Push to GitHub
2. Import repo on [vercel.com](https://vercel.com)
3. Add all environment variables from `.env.local`
4. Deploy!

Convex and Clerk both work seamlessly with Vercel's serverless environment.

---

## Design Choices

- **Dark theme** with CSS variables for consistent theming across components
- **Syne** (display font) paired with **Inter** (body) for typographic contrast
- **Indigo/brand-500** accent color for brand consistency
- Soft animations on messages (`message-enter`), skeleton shimmer for loading states
- Tailwind utility classes + custom CSS variables (no inline styles for theming)
