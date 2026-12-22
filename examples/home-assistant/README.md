# Home Assistant

Run Home Assistant actions when you arrive at or leave one of your saved places in Timeline.

[![Open your Home Assistant instance and show the blueprint import dialog with this blueprint pre-filled.](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fmarcelmarais%2Ftimeline-mcp%2Fblob%2Fmain%2Fexamples%2Fhome-assistant%2Ftimeline-arrive-leave.yaml)

You need Timeline Pro, and Home Assistant 2024.10 or later that can be reached from the internet over HTTPS.

1. Import [`timeline-arrive-leave.yaml`](timeline-arrive-leave.yaml) with the button above and create an automation from it.
2. Make up a long random **Webhook ID**. It is the only thing keeping strangers from triggering the automation, so treat it like a password.
3. Enter the saved place's name and choose the actions for arriving and leaving.
4. On [timeline.place](https://timeline.place/settings) open **Settings › Webhooks** and add:
   - Address: `https://<your Home Assistant address>/api/webhook/<your webhook ID>`, or the public address from **Settings › Home Assistant Link › Webhooks**
   - Send: **Arrivals** and **Departures**
   - Where: **Saved places only**
5. Choose **Send test**. A "Timeline is connected" notification appears in Home Assistant and no actions run.

Home Assistant answers `200` even when the webhook ID is wrong, so trust the notification, not the status code.

For another place, create another automation with the same webhook ID.

## Good to know

- Arrivals usually come a minute or two after you get there, and departures a few minutes after you leave.
- Events older than 30 minutes are ignored. Change that under **Options**.
- Home Assistant's webhook trigger doesn't check Standard Webhooks signatures, so this relies on the secret webhook ID. Don't use it to unlock doors or turn off an alarm. If you need signature checks, point Timeline at the [Cloudflare Worker](../cloudflare-worker) and have it call Home Assistant.

## Without the blueprint

[`automation.yaml`](automation.yaml) is the same idea as one plain automation for Home. Paste it into `automations.yaml`, or under **Edit in YAML** without the leading `- `, and replace the webhook ID and actions.
