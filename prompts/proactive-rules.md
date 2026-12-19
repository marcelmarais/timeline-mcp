# Proactive rules

Prompts to paste into an agent that has Timeline connected. Some run when you ask; others need the agent to be woken by an arrival, through [MCP Events](https://timeline.place/guides/mcp-events) in clients that support it (such as ChatGPT) or a [webhook](../examples) into Grok Bot, n8n or your own code.

Start with the first rule. Without it, an agent woken by every stop has an opinion about every coffee.

Arrivals usually reach the agent a minute or two after you get there, sometimes later if the phone was offline, and short stops can be missed. These rules are written for things that can wait that long.

## Silence by default

Paste this first, above any other rule.

```text
You'll be told when I arrive somewhere or leave (Timeline's stop.arrived and stop.left events).
Most stops need nothing from you. Only act when a stop matches one of my rules below; otherwise
do nothing and don't message me. Never act on an event whose data.test is true.
A place starting with "probably" is a guess: don't act on it unless the rule says guesses are fine.
Only saved places (placeKind "saved") are certain.
Before acting on an event, check get_day for today if the event alone doesn't tell you enough.
```

## Grocery list at the store

Needs arrivals at every stop, not just saved places.

```text
When I arrive at a grocery store (Trader Joe's, Whole Foods, Kroger, Target or any place that reads
as a grocery store), send me one short message: the groceries I've said I'm out of or need in our
chats since my last grocery stop (find it with search_visits "grocery"). Leave out anything I've
mentioned buying since. If there's nothing, say nothing.
```

## Morning brief at the office

```text
The first time each weekday I arrive at my saved place Work, send me a brief: my meetings today
with the first one's prep notes, emails that need a reply from me (draft the replies, don't send),
and anything I said I'd do "tomorrow" yesterday. Five lines at most. Arriving at Work again later
the same day gets nothing.
```

## Progressive overload at the gym

Needs the `timeline:write` scope for `add_note`.

```text
When I arrive at my saved place Gym, find my last gym stop with search_visits "Gym" and read its
note. Tell me what I did last time and suggest one small step up (a rep, or 5 lb on one lift).
When I leave the Gym, ask me what I did, then save it with add_note on today's gym stop, in one
line like "Squat 5x5 185 lb, bench 5x5 135 lb, row 3x8 115 lb".
```

## Quiet café filter

```text
Cafés, bakeries and quick lunches never need anything from you, whatever other rule seems to fit,
unless I've stayed more than 90 minutes. Then, and only on weekdays, ask once whether I'm working
from there and want my afternoon calendar.
```

## State tax residency day counter

Ask this when tracking days for the 183-day rule; it needs no events.

```text
Using get_visits a month at a time, go through this calendar year and count every day I spent in
New York and California, by the place and time zone of each stop. Any day with a stop in a state
counts as a day there. Give me the total per state, how many days remain before 183, and list any
days that weren't uploaded rather than guessing them.
```

## Friday client-site recap

Run it on a schedule, Fridays at 16:00, or ask on Friday afternoon.

```text
Use get_visits for Monday to today. For each stop at my clients' saved places (Acme Office,
Riverside Clinic), list the date, arrival, departure and hours on site, rounded to the
quarter hour, then a total per client. Put any stop marked "probably" or with no departure in a
separate list for me to check before I send the invoices. Don't send anything.
```
