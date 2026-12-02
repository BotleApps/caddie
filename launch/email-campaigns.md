# Caddie — Email campaigns

Prepared **2 December 2026**. Final copy, ready to personalise and send.  
No list was collected, no email was sent, no automation was configured.

---

## Which campaign to use

| Audience | Campaign | Goal |
| --- | --- | --- |
| Technical travellers, builders, open-source people | **A — Early-tester cold outreach** | First genuine feedback on the planning workflow |
| Travel bloggers, YouTube creators, trip-planning educators | **B — Creator outreach** | Workflow insight from someone who talks about planning publicly |
| Newsletter editors, open-source publications, indie tools blogs | **C — Press/newsletter pitch** | Coverage or a mention in a relevant issue |
| Existing contacts who already know you / opted-in list | **D — Subscriber announcement** | Warm announcement; treat separately from cold outreach |

Pick **one** per recipient. Do not run A and C to the same person.

---

## Campaign A — Early-tester cold outreach

Three-email sequence. Send A1. Wait for a reply. If no reply, send A2 five business days later. If still no reply, send A3 seven days after that, then stop.

### A1 — Opening email

**Subject** (choose one, do not modify):
```
Your next trip has a tab problem
```
```
I built the spreadsheet I kept wishing existed for group trips
```

**Preview text** (the grey line after the subject in every inbox — keep under 90 characters):
```
Free, local, no booking required. Just the decisions, all in one place.
```

**Body:**

```
Hi [First name],

Most trip planning looks like this: 10 browser tabs, a half-finished
spreadsheet, a WhatsApp thread where someone keeps asking "wait, which
hotel did we decide on?" and an AI chat that's already forgotten what
you asked two days ago.

I built Caddie to fix the specific part that breaks every time — the
moment after the research, when you need to actually decide.

Compare hotels side-by-side with their price, location and rating in one
view. Choose one. Watch the group budget and the day-by-day itinerary
update. Keep the other options in case you change your mind.

You can use AI to help research or ignore it entirely — Classic mode
gives you the same planning workspace with no model attached. Everything
saves locally, in SQLite. You make the actual bookings yourself.

It's open source (Apache-2.0), currently running from source on macOS.
No app store, no account, no subscription.

Demo and setup instructions:
https://github.com/BotleApps/caddie

One question: when you're planning a trip with other people, what's the
step where everything usually gets out of sync?

[Your first name]
```

**Image to include (above the body, below your name/logo, or inline after the first paragraph):**

`launch/media/images/product-hunt-compare.png`

Alt text: *"Caddie comparison view — three hotel options with price, rating and location alongside the group budget."*

Link the image to `https://github.com/BotleApps/caddie`.

Caption under image:
```
The comparison view. Choose a stay and the budget and itinerary update automatically.
```

---

### A2 — Follow-up (day 5, no reply)

**Subject:**
```
Re: Your next trip has a tab problem
```
*(reply in the original thread — most tools do this automatically)*

**Body:**

```
Hi [First name],

Quick follow-up on Caddie.

The part I'd like your read on specifically: the step from "I've
compared three hotels" to "this one is chosen, and the trip plan knows
it."

Most tools either lose the alternatives when you decide, or they're a
spreadsheet with no sense of what day you're staying there.

This is the view when you make a choice:

[IMAGE: launch/media/images/product-hunt-itinerary.png]
(Alt: "Itinerary view — chosen hotel reflected in the day plan alongside flights and activities")
(Link: https://github.com/BotleApps/caddie)

Does that flow feel cleaner than what you currently do, or is there a
decision it's missing?

Setup is from source, macOS only right now. The demo in the README uses
staged travel data, not live prices.

https://github.com/BotleApps/caddie

[Your first name]
```

---

### A3 — Close (day 12 total, no reply)

**Subject:**
```
Leaving this here — Caddie trip planner
```

**Body:**

```
Hi [First name],

I won't follow up on this again — just wanted to leave the link in case
it becomes useful when a trip is actually in planning mode.

https://github.com/BotleApps/caddie

Open source, local, optional AI. You make the bookings.

[Your first name]
```

No image in A3. Keep it one sentence.

---

## Campaign B — Travel creator outreach

Two emails. Personal by nature — only send this where you have read their work and have a specific, honest thing to reference.

### B1 — Opening email

**Subject** (choose one):
```
A quick question from a Caddie maker — your [article/video title]
```
```
How do you handle the "which hotel" decision in your planning content?
```

**Preview text:**
```
I built a planning tool around the exact problem you described.
```

**Body:**

```
Hi [First name],

Your [specific article or video — give the actual title] is the reason
I'm emailing. You described [one specific thing they said about trip
planning — quote or accurate paraphrase]. That's exactly the problem I
built Caddie around.

Caddie is an open-source desktop planner for people who plan trips with
real complexity — multiple stops, group budgets, the whole "who chose
this hotel and why" conversation.

You compare options in one view, choose what fits, and the daily
itinerary and budget stay connected to that decision. AI is optional;
Classic mode works without a provider.

[IMAGE: launch/media/images/linkedin-workflow.png]
(Alt: "Caddie workflow — research, compare, decide, itinerary, all in one workspace")
(Link: https://github.com/BotleApps/caddie)

I'm not asking for a review or a mention. I'd genuinely like to know:
when you're walking through trip planning for your audience, what's the
decision moment they find hardest to explain?

It's currently source-only on macOS, no published installer yet. The
demo uses staged sample data, not live prices.

https://github.com/BotleApps/caddie

Thanks for making content worth reading about this stuff.
[Your first name]
```

---

### B2 — One follow-up (day 6, no reply)

**Subject:**
```
One more thought — the "choose a stay" step
```

**Body:**

```
Hi [First name],

One follow-up and then I'll leave it.

The specific step I'm most curious about from a creator's angle: how do
you show your audience the trade-off between two similar-priced hotels?

Caddie's comparison view puts price, location comfort, flexibility and
your group budget side by side. Here's what it looks like:

[IMAGE: launch/media/images/product-hunt-compare.png]
(Alt: "Side-by-side hotel comparison with price, comfort and location rating")
(Link: https://github.com/BotleApps/caddie)

Does that match how you'd want to explain the choice to readers, or is
there a dimension it's missing?

I won't follow up again after this.

[Your first name]
```

---

## Campaign C — Press / newsletter pitch

Single email with one optional follow-up. Only for publications with verified topic fit. Respect published no-pitch policies.

### C1 — Pitch email

**Subject** (choose one):
```
Apache-2.0 desktop travel planner — for your open-source tools coverage
```
```
Caddie: local-first trip planning with optional AI
```

**Preview text:**
```
Free, source-available, no cloud account. Trip data stays local.
```

**Body:**

```
Hi [First name],

[Publication] covered [specific relevant tool, article or theme] in
[month/issue]. Caddie is a natural fit alongside that.

It's an Apache-2.0 desktop travel planner — Electron, React, SQLite —
built to turn the messy research phase of trip planning into an editable
plan. Compare options, choose what fits your group, keep the budget and
itinerary connected. Optional AI for research; Classic mode works with
no provider at all. Trip data stays in local SQLite.

[IMAGE: launch/media/images/launch-hero.png]
(Alt: "Caddie desktop workspace — trip plan, comparison view and itinerary")
(Link: https://github.com/BotleApps/caddie)

A few facts that might matter for your coverage:
- Apache-2.0 source: https://github.com/BotleApps/caddie
- Current version: 0.2.0, source-only, tested on macOS
- No cloud account, no subscription, no app store
- AI is optional; hosted provider costs are the user's
- Demo uses staged sample data, not live travel prices

Would this fit a future issue on local-first tools, open-source desktop
software or AI-augmented workflows?

Happy to send screenshots or answer implementation questions.

[Your name]
[Title / relationship to project]
```

---

### C2 — One follow-up (day 8, no reply, only if pitch guidelines allow)

**Subject:**
```
Re: Apache-2.0 desktop travel planner
```

**Body:**

```
Hi [First name],

One quick follow-up on Caddie.

The comparison graphic below might give a clearer picture of the
"optional AI over a manual planning model" angle than my description:

[IMAGE: launch/media/images/linkedin-compare.png]
(Alt: "Caddie comparison workflow — AI suggestion alongside manual editing tools")
(Link: https://github.com/BotleApps/caddie)

If this doesn't fit [Publication]'s coverage, no response needed and I
won't follow up again.

[Your name]
```

---

## Campaign D — Subscriber / existing contacts announcement

For people who already know you and expect project updates. Not cold outreach.

**Subject:**
```
Caddie is live on GitHub — open-source trip planner
```

**Preview text:**
```
Compare options, build an itinerary, skip the spreadsheet chaos.
```

**Body:**

```
Hi,

I've published Caddie, an open-source desktop app I've been building for
planning complex trips — the kind with multiple stops, group budgets and
too many browser tabs.

Here's the short version of what it does:

[IMAGE: launch/media/images/launch-hero.png]
(Alt: "Caddie trip planner workspace — trip overview, comparisons and daily plan")
(Link: https://github.com/BotleApps/caddie)

**Compare, don't just search.**
Flights, hotels and activities sit side by side. Choose one; the budget
and itinerary update automatically. Keep the alternatives in view.

**AI is optional.**
Use Classic mode with no model attached. If you do connect a provider
(Anthropic, OpenAI-compatible or a local model), it works with the same
trip data.

**Local first.**
Everything saves in local SQLite on your machine. Hosted AI and web
research still use the network — but there's no Caddie account or cloud
sync.

**You still make the bookings.**
Caddie organises the decisions. The actual purchase happens on the
provider's site.

---

It's currently source-only and tested on macOS. No published installer
yet — the README has setup instructions.

Source, demo and setup:
https://github.com/BotleApps/caddie

The walkthrough uses staged sample data and edited timings, not live
prices.

If you try it, the most useful feedback is a step that felt unclear or a
decision the comparison view didn't support well.

Thanks for being here.
[Your name]
```

**Optional second image (inline, after the feature bullets):**

`launch/media/images/product-hunt-compare.png`

Alt text: *"Hotel comparison with price, location comfort and flexibility — Caddie's options view."*

---

## Image placement guide

All images are local files until you host them publicly. Upload each one, get the real URL, then replace the local path.

| Image file | Best use in email | Alt text |
| --- | --- | --- |
| `launch/media/images/launch-hero.png` | Hero at top of subscriber D email or above the fold in C1 | "Caddie desktop trip-planning workspace" |
| `launch/media/images/product-hunt-compare.png` | A1, A2, B2, C2 — anywhere you're explaining the comparison view | "Side-by-side hotel comparison with budget view" |
| `launch/media/images/product-hunt-itinerary.png` | A2 — after talking about the choose-to-itinerary step | "Day-by-day itinerary view with chosen hotel" |
| `launch/media/images/linkedin-workflow.png` | B1 — workflow overview for creators | "Caddie research-to-plan workflow overview" |
| `launch/media/images/linkedin-compare.png` | C2 follow-up | "Comparison workflow with AI and manual mode" |

**Rules for email images:**
- Always add an alt text. Some clients block images by default.
- Link every image to `https://github.com/BotleApps/caddie`.
- Don't attach images as file attachments to cold emails — host them and use an `<img src>` URL.
- Don't embed MP4 video — use the [6s GIF teaser](media/videos/caddie-teaser-6s.gif) linked to the demo if you want motion, with a static fallback.
- Resize the hero to 600px wide max for email layout.

---

## Sending checklist

Before you send anything:

1. **Personalise every bracketed field.** If you can't complete `[verified reason this is relevant]` honestly, don't send that version.
2. **Test on your own address first.** Check images load, links work, text looks right on mobile.
3. **Add required footer details** — sender name, address and working unsubscribe mechanism where your jurisdiction or sending tool requires them. The opt-out line in the body is not a substitute for a compliant footer.
4. **Never claim live prices, customer counts, revenue, available installers or any fact not in `product-facts.md`.**
5. **Caption the demo**: the walkthrough uses staged responses, illustrative travel data and edited timings.
6. **Stop immediately** if someone replies to opt out. Record it. Don't add them to the subscriber list.
7. **Maximum follow-ups per sequence:** A gets 3, B gets 2, C gets 2, D gets 1 (the launch). After that, stop.
