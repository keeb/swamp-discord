/**
 * Swamp extension model @keeb/discord/webhook.
 *
 * Posts messages to a Discord channel via a webhook URL. Message
 * content is truncated to Discord's 2000-character limit, and the
 * post result is stored in the `result` resource.
 */
import { z } from "npm:zod@4";

const ResultSchema = z.object({
  success: z.boolean(),
  statusCode: z.number().int(),
  timestamp: z.string().datetime(),
});

const GlobalArgsSchema = z.object({
  webhookUrl: z.string().describe("Discord webhook URL"),
});

/** Swamp model definition for posting messages to Discord via webhook. */
export const model = {
  type: "@keeb/discord/webhook",
  version: "2026.02.14.2",
  globalArguments: GlobalArgsSchema,
  resources: {
    result: {
      description: "Discord webhook post result",
      schema: ResultSchema,
      lifetime: "infinite",
      garbageCollection: 10,
    },
  },
  methods: {
    send: {
      description: "Send a message to Discord via webhook",
      arguments: z.object({
        content: z.string().describe("Message content to post"),
        username: z.string().optional().describe(
          "Override the webhook's default username",
        ),
      }),
      execute: async (args, context): Promise<{ dataHandles: unknown[] }> => {
        const { webhookUrl } = context.globalArgs;

        // Discord content limit is 2000 characters
        let content = args.content;
        if (content.length > 2000) {
          content = content.slice(0, 1997) + "...";
        }

        const body = {
          content,
          ...(args.username ? { username: args.username } : {}),
        };

        const response = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(
            `Discord webhook error (${response.status}): ${errorText}`,
          );
        }

        const handle = await context.writeResource("result", "result", {
          success: true,
          statusCode: response.status,
          timestamp: new Date().toISOString(),
        });

        return { dataHandles: [handle] };
      },
    },
  },
};
