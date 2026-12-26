# Timeline location history for Hermes

Lets Hermes answer questions about where you've been, and act when you arrive at or leave a place. The history comes from [Timeline](https://timeline.place), an iPhone app.

I'm Marcel, and I make Timeline and this plugin.

## What you need

- An iPhone with the [Timeline app](https://apps.apple.com/app/timeline-location-history/id6821672830)
- Timeline Pro: $3.99 a month or $29.99 a year in the US, first week free. The app is free without it, but agents can't connect.

## Set up

1. On your iPhone, open **Settings › Agents** in Timeline, start Timeline Pro and sign in.
2. Install the plugin:

   ```bash
   hermes plugins install marcelmarais/timeline-mcp/hermes-plugin --enable
   ```

3. Sign in with the same Apple or Google account:

   ```bash
   hermes mcp login timeline
   ```

4. Start a new session and ask "Where was I yesterday?"

To have Hermes act on arrivals and departures, ask it to set that up. You need `hermes gateway run` and a public HTTPS address for it. The bundled skill has the steps.

## Before you install

- This package is configuration and one skill. It has no code of its own.
- Every tool call goes to Timeline's server at `timeline.place`, signed in as you over OAuth. Hermes stores and refreshes the tokens.
- Answers contain your stops, places, travel and notes. They enter the session, so they also reach your model provider.
- Three of the nine tools change things: `add_note` writes a note on a stop, `choose_place` changes which place a stop was at or removes a false stop, and `choose_travel` changes how you travelled. The package does not mark the server untrusted, so Hermes doesn't ask before each call.
- The server provides the tool list when Hermes connects, so the pinned commit doesn't cover it.
- Arrival and departure events are off until you set them up. Each one starts an agent run without you there.

## Use Timeline without write tools

In your Hermes `config.yaml` (normally `~/.hermes/config.yaml`), merge this into the existing configuration:

```yaml
plugins:
  mcp_tools:
    timeline:
      exclude: [add_note, choose_place, choose_travel]
```

If you already have an `include` list for `timeline`, remove these three names from that list instead; it takes precedence over `exclude`. If you have an `exclude` list, add the three names to it. Start a new session after saving, and restart the gateway if you use arrival or departure events. This hides the tools in your Hermes installation; it does not revoke their server-side permissions.

Help: <https://timeline.place/support>
