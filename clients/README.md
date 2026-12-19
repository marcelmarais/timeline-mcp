# Client configs

Every client connects to the same remote server, `https://timeline.place/mcp` (Streamable HTTP). There is no API key to paste: the client opens a browser, you sign in with the account you use in the Timeline iPhone app, and choose **Allow**. Read access (`timeline:read`) is always asked for; writing notes and corrections (`timeline:write`) is optional.

| File | Where it goes |
| --- | --- |
| [`claude-code.sh`](claude-code.sh) | Run it, then `/mcp` in Claude Code to sign in |
| [`cursor.json`](cursor.json) | `~/.cursor/mcp.json` (every project) or `.cursor/mcp.json` (one project) |
| [`generic-mcp.json`](generic-mcp.json) | Clients that read the common `mcpServers` format, such as VS Code, Windsurf or Cline (some call the key `servers`) |

Clients that only speak stdio can bridge with [`mcp-remote`](https://www.npmjs.com/package/mcp-remote):

```json
{
  "mcpServers": {
    "timeline": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://timeline.place/mcp"]
    }
  }
}
```
