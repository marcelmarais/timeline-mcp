#!/bin/sh
# Adds Timeline to Claude Code. Run /mcp in Claude Code afterwards to sign in.
# --scope user makes it available in every project; leave it out for this project only.
claude mcp add --transport http --scope user timeline https://timeline.place/mcp
