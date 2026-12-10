/**
 * Swamp extension model @keeb/discord/bot.
 *
 * Posts to a guild channel (resolved by name) as a Discord bot, optionally
 * attaching a file — for content over the 2000-char message limit (reports).
 * Uses the bot token, so no per-channel webhook is needed.
 */
import { z } from "npm:zod@4";

const API = "https://discord.com/api/v10";

const GlobalArgsSchema = z.object({
  botToken: z.string().meta({ sensitive: true }).describe("Discord bot token"),
  guildId: z.string().optional().describe(
    "Guild to post in; defaults to the bot's first guild",
  ),
});

const PostSchema = z.object({
  success: z.boolean(),
  guildId: z.string(),
  channelId: z.string(),
  channelName: z.string(),
  messageId: z.string(),
  attachment: z.string().nullable(),
  timestamp: z.string().datetime(),
});

async function api(token: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bot ${token}`, ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    throw new Error(`Discord ${init.method ?? "GET"} ${path} → ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

/** Swamp model definition for posting to Discord as a bot. */
export const model = {
  type: "@keeb/discord/bot",
  version: "2026.12.10.1",
  globalArguments: GlobalArgsSchema,
  resources: {
    post: {
      description: "A message the bot posted",
      schema: PostSchema,
      lifetime: "infinite",
      garbageCollection: 20,
    },
  },
  methods: {
    post: {
      description:
        "Post a message to a channel (by name) as the bot, optionally with a text file attachment",
      arguments: z.object({
        channel: z.string().describe("Channel name, without #"),
        content: z.string().max(2000).describe("Message text (≤2000 chars)"),
        attachmentName: z.string().optional().describe("e.g. fleet-report.md"),
        attachmentContent: z.string().optional().describe(
          "Attachment body (any length)",
        ),
      }),
      execute: async (args, context): Promise<{ dataHandles: unknown[] }> => {
        const { botToken } = context.globalArgs;
        let { guildId } = context.globalArgs;
        if (!guildId) {
          const guilds = await api(botToken, "/users/@me/guilds");
          if (!guilds.length) throw new Error("bot is in no guilds");
          guildId = guilds[0].id;
        }
        const channels = await api(botToken, `/guilds/${guildId}/channels`);
        const ch = channels.find((c: { name: string; type: number }) =>
          c.name === args.channel && c.type === 0
        );
        if (!ch) throw new Error(`#${args.channel} not found in guild ${guildId}`);

        const form = new FormData();
        form.append("payload_json", JSON.stringify({ content: args.content }));
        if (args.attachmentName && args.attachmentContent !== undefined) {
          form.append(
            "files[0]",
            new Blob([args.attachmentContent], { type: "text/markdown" }),
            args.attachmentName,
          );
        }
        const msg = await api(botToken, `/channels/${ch.id}/messages`, {
          method: "POST",
          body: form,
        });
        context.logger.info("posted {id} to #{channel}", {
          id: msg.id,
          channel: args.channel,
        });
        const handle = await context.writeResource("post", args.channel, {
          success: true,
          guildId,
          channelId: ch.id,
          channelName: args.channel,
          messageId: msg.id,
          attachment: args.attachmentName ?? null,
          timestamp: new Date().toISOString(),
        });
        return { dataHandles: [handle] };
      },
    },
  },
};
