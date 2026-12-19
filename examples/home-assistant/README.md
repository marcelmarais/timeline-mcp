# Home Assistant

One automation that does one thing when you arrive Home and another when you leave. It runs only for real events at the saved place named **Home**, never for tests.

1. Paste [`automation.yaml`](automation.yaml) into `automations.yaml`, or create an automation and paste it under **Edit in YAML** (without the leading `- `).
2. Replace `timeline-YOUR-RANDOM-ID` with a long random string. It is the only thing keeping strangers from triggering the automation, so treat it like a password.
3. Replace the actions with your own lights, heating or notifications.
4. On [timeline.place](https://timeline.place/settings) open **Settings › Webhooks** and add:
   - URL: `https://<your Home Assistant address>/api/webhook/timeline-YOUR-RANDOM-ID`
   - Send: **Arrivals and departures**
   - Where: **Only at Home**

Home Assistant registers each webhook ID once, which is why arriving and leaving share one automation. Its webhook trigger doesn't check Standard Webhooks signatures, so this automation relies on the secret webhook ID. If you need signature checks, point Timeline at the [Cloudflare Worker](../cloudflare-worker) and have it call Home Assistant.

Arrivals usually come a minute or two after you get there, not as you open the door, so use them for things that can wait that long.
