# Cloudflare Worker

A single-file Worker that checks Timeline's signatures with Web Crypto (`crypto.subtle`), so it needs no packages. It answers arrivals at Office, Gym and Home with a short message and stays quiet everywhere else.

```sh
cd examples/cloudflare-worker
npx wrangler deploy
npx wrangler secret put TIMELINE_WEBHOOK_SECRET   # the whsec_ secret
npx wrangler secret put NOTIFY_URL                # optional, such as https://ntfy.sh/your-topic
```

Then on [timeline.place](https://timeline.place/settings) open **Settings › Webhooks**, add the Worker's `*.workers.dev` URL and choose **Send test**. Watch it arrive with `npx wrangler tail`.

Leave the secret blank when adding the webhook and Timeline generates one and shows it once; or paste a `whsec_` secret of your own.

Edit `messageFor()` to change what each place does.
