# @keeb/discord

[Swamp](https://github.com/systeminit/swamp) extension for Discord webhook messaging.

## Models

### `discord/webhook`

Post messages to a Discord channel via webhook URL.

| Method | Description |
|--------|-------------|
| `send` | Send a message (requires `content`, optional `username`) |

**Global arguments:** `webhookUrl`

## Install

```bash
swamp extension pull @keeb/discord
```

## Usage

Send a message to a channel using the configured webhook URL:

```bash
swamp model run alerts send \
  --arg content="Deploy finished" \
  --arg username="ci-bot"
```

Content longer than 2000 characters is automatically truncated to fit Discord's per-message limit. The `result` resource records `success`, `statusCode`, and `timestamp` so downstream steps can check delivery.

## License

MIT
