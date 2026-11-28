# Nudge

Auto follow-ups for Gmail + Google Sheets. Written in Google Apps Script.

Nudge sends follow-ups as replies inside your original email thread. It stops on its own if the person replies or the email bounces, and it spaces sends with random delays so it never looks like a bulk blast.

## Why I built it

I do cold outreach and kept forgetting follow-ups. Most mail-merge tools either send a brand new email (which looks spammy) or keep nudging people who already replied. Nudge only sends when it's safe to, and it sends inside the same thread.

## How it works

1. Log each email you send in a Google Sheet: a date and an email address.
2. Nudge fills in a follow-up date for new rows (default: 4 days later).
3. On the follow-up date it opens your sent thread in Gmail:
   - **Someone else replied:** marks the row `REPLIED`, sends nothing.
   - **Delivery failure:** marks the row `BOUNCED`, sends nothing.
   - **No reply:** sends a follow-up inside the same thread and marks the row `DONE`.

Example sheet:

| Date | Business | Contact | Subject | Body | Follow-up |
|---|---|---|---|---|---|
| 12 Oct 2026 | Acme Studio | sarah@acme.com | Quick question | ... | 16 Oct 2026 |
| 13 Oct 2026 | Bright Co | hello@brightco.com | Quick question | ... | REPLIED |
| 14 Oct 2026 | North Labs | Filled Form | Quick question | ... | |

Row 3 is skipped because "Filled Form" isn't an email address.

## Features

- **True in-thread replies** (same subject, same conversation), not new emails
- **Finds your columns by reading your data**, not by matching header names, so you don't need to rebuild your sheet or rename anything
- **Reads header meanings on brand-new sheets** that only have column names so far
- **Refuses to send when it's unsure** which column is which, and tells you why
- **Reply and bounce detection**, including an early check every few hours so `REPLIED` shows up before the due date
- **110 built-in follow-up lines** in a shuffle bag: every line is used once before any repeats, and never the same line twice in a row
- **First-name greetings** when Gmail knows the recipient's real name ("Hi Sarah," instead of "Hey,"). Company and role names like "Info" or "Sales" get a plain greeting
- Random 3 to 5 minute gap between sends
- Respects Gmail's daily send quota
- Lock to prevent double sends
- Flexible date parsing (`12 Oct 2026`, `12/10/2026`, `2026-10-12`, and more)
- Draft mode for safe testing
- One email a day to you if something breaks, and a **Status** screen showing exactly what it detected

## Setup

1. Open your Google Sheet and go to **Extensions > Apps Script**.
2. Paste the contents of `nudge.gs` into the editor and save.
3. In the left menu, click **Services (+)**, choose **Gmail API**, and click **Add**.
4. At the top of the script, set `TIMEZONE` to yours (for example `'America/New_York'`) and `SHEET_NAME` to your tab name.
5. Leave `MODE = 'DRAFT'` for now. Select the `setup` function and click **Run**. Approve the permissions when asked.
6. In your sheet, open **Follow-ups > Detect columns** and check that it picked the right Email, Date and Follow-up columns.
7. Add a test row with your own second email address and a date of today, then check Gmail drafts after the follow-up date arrives.
8. When you're happy, change `MODE` to `'SEND'`.

A **Follow-ups** menu appears in your sheet with **Run now**, **Detect columns**, **Status**, and **Start automation**. `setup` creates a trigger that runs `tick` every minute. `tick` exits immediately unless something is due, so it barely touches your daily runtime quota.

## How column detection works

You don't name anything. Nudge studies up to 400 rows and decides what each column is from its content:

| Role | How it's found |
|---|---|
| **Email** | The column where cells are email addresses. Long-text columns (Body, Notes) can't win, even if they contain an address |
| **Follow-up** | The column that already holds `DONE` / `REPLIED` / `BOUNCED`. Otherwise a date-like or still-empty column whose header means follow-up |
| **Date** | The column where most cells parse as dates. If two columns hold dates, the one that comes first in at least 75% of rows is the sent date |

Everything else is ignored, and the header row can be anywhere in the first 10 rows. If there is no follow-up column, Nudge creates `NEXT_FOLLOW` for you.

**Brand-new sheet with only column names?** With fewer than 3 lead rows there's no data to learn from, so Nudge reads the header names by meaning instead. It scores word stems, glued words like `nextfollowup`, camelCase, and typos (one letter off or swapped). Negative words stop look-alikes, so "Follow-up message" isn't treated as the follow-up date and "Contact name" isn't treated as the email. Once you have 3 or more rows, it switches to reading the data, and the data wins if the two disagree.

**When it isn't sure**, it sends nothing. It stops with a message listing what it saw in each column (filled cells, % emails, % dates). Two header words are used only as tiebreakers: "follow / next / remind / due" for an empty or ambiguous follow-up column, and "mail" to choose between two equally good email columns.

If detection ever refuses and you want to force it, set the letters manually at the top of the script (both `DATE` and `EMAIL` are needed):

```js
const COLUMNS = { DATE: 'A', EMAIL: 'C', NEXT_FOLLOW: 'F' };
```

## Settings

| Setting | Default | What it does |
|---|---|---|
| `SHEET_NAME` | `'Sheet1'` | The tab to read. Falls back to the first tab |
| `TIMEZONE` | `'Asia/Karachi'` | Change this to yours |
| `FOLLOW_UP_DAYS` | `4` | Days between your email and the follow-up |
| `MODE` | `'DRAFT'` | `'DRAFT'` creates Gmail drafts, `'SEND'` sends for real |
| `DATE_ORDER` | `'DMY'` | How to read dates like 12/10/2026 (`'DMY'` or `'MDY'`) |
| `GAP_MINUTES` | `[3, 5]` | Random wait between sends |
| `SCAN_HOURS` | `3` | How often upcoming leads are checked for replies |
| `SAMPLE_ROWS` | `400` | How many rows the column detector studies |
| `PERSONALIZE` | `true` | Greet by first name when Gmail has a real person's name |
| `SIGN_OFF` | `''` | Optional sign-off added to every follow-up, e.g. `'Thanks,\nFaisal'` |
| `COLUMNS` | all empty | Manual column override, only if detection refuses |

The follow-up messages are in the `FOLLOWUPS` list. They have no greeting, because Nudge adds one. Edit the list to sound like you.

## Limitations (honest ones)

- Apps Script and Gmail have daily quotas. Free Gmail accounts are limited, and Google changes the numbers from time to time, so check the current Apps Script quotas page.
- Column detection is a smart guess, not magic. It's careful and refuses when unsure, but unusual sheets can still need the manual `COLUMNS` override.
- It finds your original email by searching your Sent folder for the recipient's address, then picking the thread closest to the date in your sheet. If you emailed the same person several times around the same date, double-check that row.
- Sent state is tracked per email address. If the same address appears in two rows, the second row won't get a follow-up once the first is marked sent.
- That state is stored in a single Apps Script property, which Google caps at about 9 KB. That is roughly a few hundred leads in total before it fills up, so keep an eye on it if you run large lists.
- It sends one follow-up per lead. There is no multi-step sequence yet.
- Follow-ups only go out when the follow-up date is exactly today. Dates that have already passed are ignored.
- Replies are detected by looking for any message in the thread from someone other than you. Auto-replies and out-of-office messages count as replies.
- First names come from the Gmail "To" header. If you typed only the address when you sent the original, there's no name to find and it uses a plain greeting.
- Plain-text messages only. No tracking pixels, no attachments.

## Responsible use

Only email addresses you found publicly or people who expect to hear from you. Follow the laws that apply to you, such as CAN-SPAM in the US: include a real sender identity and a way to opt out, and honor every "no" immediately. Start with `DRAFT` mode and low volume. You are responsible for what you send.

## Privacy

Nudge runs entirely inside your own Google account. Nothing is sent to any outside server, and no data is collected.

## License

MIT. See `LICENSE`.

Built by Faisal.
