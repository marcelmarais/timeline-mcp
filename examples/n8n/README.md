# n8n

An importable workflow that checks each Timeline delivery's signature, answers it, then sends real arrivals down one of four branches: **Home**, **Work**, **Supermarket** or **Quiet**. Departures and tests from Timeline's settings go to Quiet.

1. In n8n, create a workflow and choose **⋯ › Import from File**, then pick [`arrival-webhook.json`](arrival-webhook.json).
2. Open **Verify signature** and replace `whsec_PASTE_YOUR_SECRET` with your secret. The node uses Node's `crypto`, so set `NODE_FUNCTION_ALLOW_BUILTIN=crypto` on a self-hosted n8n instance.
3. Replace each placeholder node (**Home: evening routine**, **Work: morning brief**, **Supermarket: shopping list**) with real steps: an AI Agent node with the Timeline MCP tool, a Telegram message, a Home Assistant call.
4. Activate the workflow and copy the **Production URL** from the **Timeline webhook** node.
5. On [timeline.place](https://timeline.place/settings) open **Settings › Webhooks**, add that URL and choose **Send test**. The test should show up in the workflow's executions and end at Quiet.

Home and Work match your saved places by name, so rename them in the code if yours are called something else. Supermarket matches common chain names in the place, since most people don't save every shop. Add yours to the list.

The webhook keeps the raw body (**Options › Raw Body**) because the signature covers the exact bytes Timeline sent.
