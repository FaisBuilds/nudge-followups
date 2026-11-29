/**
 * NUDGE v2 - auto follow-ups for Gmail + Google Sheets
 *
 * NO COLUMN NAMES NEEDED. The script reads your data and works out the columns itself:
 *   EMAIL       = the column where cells are email addresses
 *   DATE        = the column of dates you sent the first email
 *   NEXT_FOLLOW = the column of follow-up dates / DONE / REPLIED / BOUNCED
 *                 (created for you if it doesn't exist)
 * Everything else (Business, Subject, Body, anything) is ignored.
 *
 * NEW SHEET, ONLY COLUMN NAMES? With fewer than 3 lead rows there is no data to learn from, so it reads
 * the header names by meaning (word stems, glued words, typos), e.g. "Contact" = email, "Date" = sent date,
 * "Follow-up" / "Next_follow" = follow-up. As soon as real rows exist it switches to reading the data.
 *
 * SAFETY: if two columns look equally plausible, it refuses to send and tells you why
 * (you also get one email a day about it). Use Follow-ups > Detect columns to see what it found.
 *
 * ONE-TIME SETUP: Services (+) > Gmail API > Add, then run `setup` once.
 * Start with MODE = 'DRAFT' to test. Switch to 'SEND' when you're happy.
 *
 * WHAT IT DOES
 *  1. New row (DATE today/yesterday) and follow-up cell empty -> fills it with DATE + FOLLOW_UP_DAYS
 *  2. When the follow-up date == today it opens your sent thread in Gmail:
 *       - anyone other than you in that thread  -> writes REPLIED, no follow-up
 *       - a delivery-failure notice in it       -> writes BOUNCED, no follow-up
 *       - nobody else                           -> replies inside the thread, writes DONE
 *  3. Passed dates are ignored. One send at a time, random 3-5 min wait between sends.
 *  4. Message = greeting (uses their first name when Gmail knows it) + a line from a shuffled
 *     pool, so the same line never repeats until the whole pool has been used.
 */

// ================== CONFIG ==================
const SHEET_NAME     = 'FreeL';          // tab name. If not found, the first tab is used
const TIMEZONE       = 'Asia/Karachi';   // your timezone, e.g. 'America/New_York'
const FOLLOW_UP_DAYS = 4;                // gap after DATE for auto-filled dates
const MODE           = 'SEND';           // 'DRAFT' = only creates Gmail drafts (testing), 'SEND' = sends for real
const DATE_ORDER     = 'DMY';            // for ambiguous dates like 12/10/2026: 'DMY' = 12 Oct, 'MDY' = Dec 10
const GAP_MINUTES    = [3, 5];           // random wait between sends
const SCAN_HOURS     = 3;                // how often to check upcoming leads for replies (so REPLIED shows early)
const SAMPLE_ROWS    = 400;              // how many rows the detector studies
const PERSONALIZE    = true;             // greet by first name when the Gmail "To" has a real person's name
const SIGN_OFF       = '';               // optional, e.g. 'Thanks,\nAli'. Empty = no sign-off
const MATCH_DOMAIN   = true;             // a reply from ANYONE at the lead's company domain (not gmail/yahoo/etc.) also counts as REPLIED

// Only if detection ever refuses and you want to force it. Needs EMAIL and DATE both set. e.g. { DATE: 'A', EMAIL: 'C', NEXT_FOLLOW: 'F' }
const COLUMNS = { DATE: '', EMAIL: '', NEXT_FOLLOW: '' };

// Greetings are added automatically, so these lines have none.
const FOLLOWUPS = [
"Just checking in on this. Any thoughts?",
"Wanted to follow up in case my last message got buried.",
"Hope your week's going well! Just wanted to see if you had a chance to think about this.",
"No rush at all, just wanted to bring this back to your attention.",
"Curious if this is still something you're looking into.",
"Just wanted to check if this is still on your radar.",
"Would love to hear what you think whenever you get a chance.",
"I know things get busy, so I'm just bumping this up in your inbox.",
"Circling back on this. Let me know what you think!",
"Just floating this back to the top of your inbox.",
"Wanted to make sure this didn't slip through the cracks.",
"Hope you're having a good week! Any thoughts on my last message?",
"Just a quick nudge on this. Would love your take.",
"Following up on my previous email. Does this sound relevant to you?",
"No pressure, just wanted to see if you had a chance to look at this.",
"Just resurfacing this in case it got lost in the shuffle.",
"Checking back in. Even a quick reply would be super helpful!",
"Wanted to circle back before this gets too buried. Thoughts?",
"Hope all is well! Just checking if you got a chance to see my note.",
"Quick nudge from me. Would love to hear your thoughts either way.",
"Just popping back into your inbox. Any thoughts on this?",
"Wanted to see if you had a moment to think about my last note.",
"Totally understand if you're swamped. Just wanted to keep this on your radar.",
"Checking in to see if this is something worth exploring.",
"Just a friendly nudge on my previous message.",
"Hoping you had a chance to read my last email.",
"Just wanted to loop back on this. Would love to know your thoughts.",
"No worries if it's not a fit. I'd just love to hear back either way.",
"Bringing this back up in case it slipped past you.",
"Quick check-in on my last message. Let me know what you think.",
"Hope your day's going great! Any update on your end?",
"Just making sure my last email didn't end up in the spam folder.",
"I'd really appreciate a quick reply whenever you have a minute.",
"Just following up on this. Open to hearing any feedback.",
"I know your inbox is probably packed, so this is just a gentle nudge.",
"Wanted to check whether you've had time to look this over.",
"Still curious to hear your thoughts on this when you get a chance.",
"Circling back once more. A short reply would mean a lot.",
"Just a quick reminder about my previous email.",
"Wanted to check in and see if you'd seen my note.",
"No pressure at all, just wanted to keep the conversation going.",
"Following up to see if this caught your interest.",
"Just touching base on my earlier message.",
"Sorry to bug you again, I just wanted to see if you had any thoughts.",
"Giving this one more nudge before I stop bothering you!",
"Checking if now is a better time to chat about this.",
"Any chance you've had a moment to think this over?",
"Hoping to hear from you whenever it's convenient.",
"Quick ping in case my last message got lost.",
"One last check-in from me. Would love to hear your thoughts either way.",
"Timing is everything, so I wanted to check whether now works better for you.",
"If I've reached the wrong person, a quick pointer to the right one would be hugely appreciated.",
"If someone else handles this on your side, I'd be grateful if you could pass my note along.",
"Even a quick yes, no, or maybe later would help me a lot.",
"A one-line reply is totally fine. I just want to make sure we're on the same page.",
"I sent a note over earlier and wanted to make sure it reached the right inbox.",
"Just a small reminder in case this got pushed down by the rest of the week.",
"I'd hate for this to get lost, so I'm giving it a gentle bump.",
"Wanted to see whether this is worth a quick conversation.",
"Happy to answer any questions if something in my last note wasn't clear.",
"If you'd like more details, just say the word and I'll send them over.",
"Let me know if there's anything I can clarify from my earlier message.",
"Not trying to crowd your inbox. Just one more check on my previous note.",
"I know how busy things get, so I'll keep this short. Did you get a chance to look?",
"Coming back to my earlier message in case it's still of interest.",
"Hope the week is treating you well. Would you be open to continuing this conversation?",
"Just seeing if you had a chance to review what I sent over.",
"It's easy for emails to pile up, so here's a friendly reminder.",
"Quick follow-up, since I haven't heard back yet. Totally fine if the timing isn't right.",
"Wanted to circle back and see if you had any questions.",
"Hoping this isn't a bad time. Checking whether you saw my earlier email.",
"Any feedback at all would be welcome, even if it's not what I hoped to hear.",
"Keeping this short: did my earlier note land with you?",
"Dropping back in to see if there's any interest on your side.",
"Following up gently in case my first message was missed.",
"Wanted to keep this alive in case it's still relevant for you.",
"If it's a no for now, that's perfectly fine. I'd just appreciate knowing.",
"Just a polite nudge, as I know how fast inboxes fill up.",
"Let me know if I should check back at a better time.",
"Wanted to see if you've had a moment to consider my earlier note.",
"Would it help if I sent a bit more context? Happy to.",
"Hope you're doing well! Wanted to gently bring my earlier note back to the top.",
"Hoping to hear your thoughts when you have a spare minute.",
"I realize I may have caught you at a busy time, so I'm trying again.",
"Quick note to say I'm still happy to chat whenever suits you.",
"Thought I'd check in before the week gets away from us.",
"Any chance to look at my previous email? No pressure either way.",
"Wanted to ask if you saw my earlier message. Happy to adjust if something's off.",
"Reaching out once more in case my earlier email slipped through.",
"Just a short follow-up. If there's a better person or a better time, tell me and I'll adapt.",
"I'd love to know whether this is relevant to you, even in a line or two.",
"Sending a friendly bump, in case this got buried under newer emails.",
"Following up on my last note. Looking forward to hearing from you.",
"If you've already decided, I'd really value a quick heads-up.",
"This is just a light touch to see if you're interested.",
"Thought this might have gotten lost, so I'm checking in.",
"Still keen to hear what you think, whenever works for you.",
"No need for a long reply, a quick thought is plenty.",
"Just making sure my earlier message found you.",
"Wanted to see if this resonated at all. Happy to take any feedback.",
"Hoping you're having a smooth week. Any thoughts on my earlier note?",
"Wanted to check in once more, then I'll leave you to it.",
"Gentle reminder about my previous message. Thanks for your time!",
"I'll keep this brief: any interest on your end?",
"A quick follow-up from me, as I haven't heard back yet.",
"Just wanted to make sure this didn't get overlooked in a busy week.",
"If this isn't for you, no hard feelings. A quick note either way would be great.",
"Thanks for taking a look, and sorry for the extra email. Would love to hear back.",
"I know your time is valuable, so just a quick check on my earlier email.",
"Hope things are going well. I wanted to follow up on what I sent earlier."
];
// ============================================

const GREET_NAMED = n => ['Hi ' + n + ',', 'Hey ' + n + ',', 'Hello ' + n + ','];
const GREET_PLAIN = ['Hey,', 'Hi there,', 'Hi,', 'Hello,'];

function tick() {
  if (!shouldRun_()) return;                   // cheap exit when idle (saves daily runtime quota)
  try { runLocked_(); } catch (e) { alertOnce_(e); }
}

function runLocked_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return [];
  try { return run_(); } finally { lock.releaseLock(); }
}

// Wakes the real logic only: once an hour (to fill new dates), or when follow-ups are due and the random wait is over
function shouldRun_() {
  const p = PropertiesService.getScriptProperties().getProperties();
  const now = Date.now();
  if (now - Number(p.lastRun || 0) > 3600000) return true;
  return Number(p.dueLeft || 0) > 0 && now >= Number(p.nextSendAt || 0);
}

function getSheet_() {
  const ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
}

function run_() {
  const t0 = Date.now();
  const props = PropertiesService.getScriptProperties();
  props.setProperty('lastRun', String(Date.now()));                   // set first, so a detection error doesn't re-run every minute
  const ss = SpreadsheetApp.getActive();
  if (ss.getSpreadsheetTimeZone() !== TIMEZONE) ss.setSpreadsheetTimeZone(TIMEZONE);
  const sh = getSheet_();
  if (sh.getLastRow() === 0) return [];                               // completely empty sheet: nothing to do, no error email
  const { data, hRow, cDate, cEmail, cNext } = prepare_(sh);
  const log = [];
  if (data.length <= hRow + 1) return log;

  const state = JSON.parse(props.getProperty('state') || '{}');   // email -> 'filled' | 'sent' | 'drafted'
  const today = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
  const scanNow = Date.now() - Number(props.getProperty('lastScan') || 0) > SCAN_HOURS * 3600000;
  if (scanNow) props.setProperty('lastScan', String(Date.now()));
  let canSend = Date.now() >= Number(props.getProperty('nextSendAt') || 0);
  let dueLeft = 0, completed = true;

  for (let i = hRow + 1; i < data.length; i++) {
    const rowNum = i + 1;
    if (Date.now() - t0 > 270000) { completed = false; break; }       // stay under Google's 6-min limit
    try {
      const row = data[i];
      const email = extractEmail_(cell_(row, cEmail));
      if (!email) continue;                                           // "Filled Form", links, etc.
      const rawNext = String(cell_(row, cNext)).trim();
      if (/^(DONE|REPLIED|BOUNCED)$/i.test(rawNext)) continue;
      if (rawNext !== '' && !isPureDate_(cell_(row, cNext))) continue;  // any note you typed there ("replied", "call him", "interested") = hands off

      // 1) auto-fill the follow-up date for NEW rows only
      let next = dateKey_(cell_(row, cNext), TIMEZONE);
      const sentOn = cDate > -1 ? dateKey_(cell_(row, cDate), TIMEZONE) : null;
      if (!next && rawNext === '' && !state[email] && sentOn && sentOn >= addDays_(today, -1)) {
        next = addDays_(sentOn, FOLLOW_UP_DAYS);
        sh.getRange(rowNum, cNext + 1).setValue(Utilities.parseDate(next, TIMEZONE, 'yyyy-MM-dd'));
        state[email] = 'filled';
        log.push('Row ' + rowNum + ' (' + email + '): follow-up date set to ' + next);
      }

      // early reply check for upcoming leads (every few hours): mark REPLIED now instead of on the due date
      if (scanNow && next && next > today) {
        const t = findThread_(email, sentOn);
        const st = t && threadStatus_(t, email);
        if (st) {
          sh.getRange(rowNum, cNext + 1).setValue(st);
          log.push('Row ' + rowNum + ' (' + email + '): ' + st + ' (found early)');
        }
        continue;
      }

      // 2) only act when the date is exactly today (future = wait, passed = ignore)
      if (next !== today) continue;
      if (state[email] === 'sent' || (MODE !== 'SEND' && state[email] === 'drafted')) continue;
      dueLeft++;
      if (!canSend) continue;

      if (MODE === 'SEND' && MailApp.getRemainingDailyQuota() < 1) {  // Gmail's own daily limit reached
        props.setProperty('nextSendAt', String(Date.now() + 3600000));
        canSend = false; continue;
      }

      const thread = findThread_(email, sentOn);
      if (!thread) {
        sh.getRange(rowNum, cEmail + 1).setNote('No sent thread found - follow-up skipped');
        log.push('Row ' + rowNum + ' (' + email + '): no email TO this address in Gmail Sent -> skipped');
        dueLeft--; continue;
      }

      // someone other than you in the thread = replied; a failure notice = bounced. Either way: no follow-up
      const st = threadStatus_(GmailApp.getThreadById(thread.getId()) || thread, email);   // fresh read right before sending
      if (st) {
        sh.getRange(rowNum, cNext + 1).setValue(st);
        log.push('Row ' + rowNum + ' (' + email + '): ' + st + ' -> skipped');
        dueLeft--; continue;
      }

      // 3) send the follow-up as a reply in the thread
      const seen = analyzeThread_(thread, email).rows.map(r => r.kind + ' <' + r.from + '>').join('; ');
      const res = followUp_(thread, email, buildMessage_(thread, email));
      if (res === 'sent') {
        state[email] = 'sent';
        props.setProperty('state', JSON.stringify(state));            // save immediately: no double sends
        sh.getRange(rowNum, cNext + 1).setValue('DONE');
        sh.getRange(rowNum, cNext + 1).setNote('Sent ' + today + '. Thread before it: ' + seen);   // proof of what the script saw
        log.push('Row ' + rowNum + ' (' + email + '): follow-up SENT in the thread');
      } else {
        state[email] = 'drafted';
        log.push('Row ' + rowNum + ' (' + email + '): DRAFT created (test mode)');
      }
      canSend = false; dueLeft--;                                     // one per tick, then a random wait
      const gapMs = (GAP_MINUTES[0] + Math.random() * (GAP_MINUTES[1] - GAP_MINUTES[0])) * 60000;
      props.setProperty('nextSendAt', String(Date.now() + Math.round(gapMs)));
    } catch (rowErr) {
      props.setProperty('lastError', 'Row ' + rowNum + ': ' + rowErr);
      log.push('Row ' + rowNum + ' ERROR: ' + rowErr);                // one bad row never stops the rest
    }
  }
  props.setProperty('state', JSON.stringify(state));
  props.setProperty('dueLeft', String(completed ? dueLeft : 1));
  return log;
}

// =====================================================================
//  COLUMN INTELLIGENCE: works out what each column is from its CONTENT
// =====================================================================
const STRICT_EMAIL = /^(?:[^<>@]*<)?\s*(?:mailto:)?[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\s*>?$/i;
const STATUS_RE    = /^(DONE|REPLIED|BOUNCED)$/i;
// Header words are used ONLY as a tiebreaker: to pick among columns the data can't separate,
// and to recognise a follow-up column that is still completely empty.
const FOLLOW_HINT  = /follow|next|remind|nudge|recheck|due/i;
const NOT_FOLLOW   = /message|text|body|subject|template|draft/i;

const cell_ = (row, c) => (c < 0 || row[c] === undefined || row[c] === null) ? '' : row[c];

// True only if the cell is JUST a date (a real date cell, a serial number, or text like "12 Oct 2026").
// Text with other words in it ("replied 12 Oct 2026", "called him 12/10/2026") is a note you typed, not a date.
function isPureDate_(v) {
  if (v instanceof Date || typeof v === 'number') return true;
  const s = String(v == null ? '' : v).trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1');
  if (!s) return false;
  const letters = s.replace(/[a-z]+/g, w => monthIdx_(w) > -1 ? '' : w).replace(/[^a-z]/g, '');
  return letters === '' && dateKey_(s, TIMEZONE) !== null;
}

function isDateCell_(v) {
  if (v instanceof Date) return !isNaN(v) && v.getFullYear() >= 2000;
  if (typeof v === 'number') return v >= 36526 && v <= 73050;          // sheet serial for years 2000-2099
  const s = String(v == null ? '' : v).trim();
  if (!s || s.length > 32) return false;                                // long text (Body, Subject) is never a date
  if (!isPureDate_(s)) return false;                                    // "replied 29 Nov 2026" is a note, not a date
  const k = dateKey_(s, TIMEZONE);
  if (!k) return false;
  const y = +k.slice(0, 4);
  return y >= 2000 && y <= 2100;
}

// First row (of the first 10) that has 2+ text cells and no dates or emails = the header row
function findHeaderRow_(data) {
  for (let r = 0; r < Math.min(data.length, 10); r++) {
    const filled = data[r].filter(v => String(v == null ? '' : v).trim() !== '');
    if (filled.length < 2) continue;                                    // a title row like "Outreach 2026"
    const dataish = data[r].some(v => isDateCell_(v) || STRICT_EMAIL.test(String(v == null ? '' : v).trim()));
    if (!dataish) return r;
  }
  return -1;
}

function profile_(rows, c, head) {
  const p = { c: c, head: head || '', n: 0, email: 0, loose: 0, date: 0, status: 0, len: 0 };
  rows.forEach(r => {
    const v = cell_(r, c);
    const s = String(v).trim();
    if (!s) return;
    p.n++; p.len += s.length;
    if (STRICT_EMAIL.test(s)) p.email++;
    else if (extractEmail_(s)) p.loose++;                               // email buried in text
    if (STATUS_RE.test(s)) p.status++;
    else if (isDateCell_(v)) p.date++;
  });
  p.avgLen     = p.n ? p.len / p.n : 0;
  p.emailScore = p.n ? (p.email + 0.15 * p.loose) / p.n : 0;
  p.dateRatio  = p.n ? p.date / p.n : 0;
  p.dateLike   = p.n ? (p.date + p.status) / p.n : 0;                   // dates + DONE/REPLIED/BOUNCED
  return p;
}

const pct_ = x => Math.round(x * 100) + '%';
const colName_ = p => idxToLetter_(p.c) + (p.head ? ' "' + p.head + '"' : '');

function orderTest_(rows, a, b) {                                       // in how many rows is column a earlier than b?
  let ab = 0, ba = 0;
  rows.forEach(r => {
    const x = dateKey_(cell_(r, a), TIMEZONE), y = dateKey_(cell_(r, b), TIMEZONE);
    if (x && y) { if (x < y) ab++; else if (y < x) ba++; }
  });
  return { ab: ab, ba: ba };
}

function autoLayout_(prof, rows) {
  const L = { email: null, date: null, next: null, problems: [], why: {} };

  // ---- EMAIL: the column where cells are (mostly) just an email address
  const ec = prof.filter(p => p.email >= 1 && p.emailScore >= 0.15 && p.avgLen <= 100 && p.dateLike < 0.5)
                 .sort((a, b) => b.emailScore - a.emailScore);
  if (!ec.length) {
    L.problems.push('No column looks like an email column (I need a column where cells are email addresses).');
    return L;
  }
  let best = ec[0];
  const close = ec.filter(p => p.emailScore >= best.emailScore - 0.15);
  if (close.length > 1) {
    const m = close.filter(p => /mail/i.test(p.head));
    if (m.length === 1) best = m[0];
    else L.problems.push('Several columns look like email columns: ' + close.map(colName_).join(', ') + '.');
  }
  if (L.problems.length) return L;
  L.email = best;
  L.why.email = pct_(best.email / best.n) + ' of its cells are email addresses';

  const rest = prof.filter(p => p.c !== best.c);

  // ---- NEXT_FOLLOW: (1) holds DONE/REPLIED/BOUNCED, (2) header hint on a date-like or empty column
  const withStatus = rest.filter(p => p.status > 0);
  if (withStatus.length === 1) {
    L.next = withStatus[0];
    L.why.next = 'it already contains DONE / REPLIED / BOUNCED';
  } else if (withStatus.length > 1) {
    L.problems.push('Several columns contain DONE/REPLIED/BOUNCED: ' + withStatus.map(colName_).join(', ') + '.');
    return L;
  } else {
    const hinted = rest.filter(p => FOLLOW_HINT.test(p.head) && !NOT_FOLLOW.test(p.head) && (p.n === 0 || p.dateLike >= 0.5));
    if (hinted.length === 1) {
      L.next = hinted[0];
      L.why.next = hinted[0].n ? 'its header says follow-up and its cells are dates' : 'its header says follow-up and it is empty so far';
    } else if (hinted.length > 1) {
      L.problems.push('Several columns look like follow-up columns: ' + hinted.map(colName_).join(', ') + '.');
      return L;
    }
  }

  // ---- DATE: the column of sent dates
  let dateCols = rest.filter(p => p !== L.next && p.n > 0 && p.dateRatio >= 0.5);

  if (!L.next && dateCols.length === 2) {                               // two date columns, no hints: the later one is the follow-up
    const a = dateCols[0], b = dateCols[1], t = orderTest_(rows, a.c, b.c), tot = t.ab + t.ba;
    if (tot >= 2 && t.ab / tot >= 0.75)      { L.date = a; L.next = b; }
    else if (tot >= 2 && t.ba / tot >= 0.75) { L.date = b; L.next = a; }
    else {
      L.problems.push('Two columns hold dates (' + colName_(a) + ' and ' + colName_(b) + ') and I can\'t tell which is "sent on" and which is "follow up on".');
      return L;
    }
    L.why.date = 'its dates come first in ' + pct_(Math.max(t.ab, t.ba) / tot) + ' of rows';
    L.why.next = 'its dates come after the other date column';
  } else if (dateCols.length > 2 || (L.next && dateCols.length > 1)) {
    L.problems.push('Too many columns hold dates: ' + dateCols.map(colName_).join(', ') + '. I can\'t tell which one is the sent date.');
    return L;
  } else if (dateCols.length === 1) {
    L.date = dateCols[0];
    L.why.date = pct_(L.date.dateRatio) + ' of its cells are dates';
  }

  if (!L.date && (!L.next || L.next.n === 0)) {
    L.problems.push('I found no dates anywhere, so there is nothing to base a follow-up on.');
  }
  return L;
}

function manualLayout_(prof) {
  const L = { email: prof[letterToIdx_(COLUMNS.EMAIL)], date: prof[letterToIdx_(COLUMNS.DATE)],
              next: COLUMNS.NEXT_FOLLOW ? prof[letterToIdx_(COLUMNS.NEXT_FOLLOW)] : null, problems: [], why: {} };
  if (!L.email || !L.date || (COLUMNS.NEXT_FOLLOW && !L.next)) L.problems.push('COLUMNS points at a column that does not exist.');
  L.why.email = L.why.date = L.why.next = 'set manually in COLUMNS';
  return L;
}

// ---------- HEADER MEANING (used only when there are fewer than 3 lead rows) ----------
// Not an exact-match alias list: each header is scored per role by word stems, glued words
// ("nextfollowup"), camelCase, and typos (one letter off, or swapped letters). Negative words
// stop look-alikes ("Follow-up message" is not the follow-up date, "Contact name" is not the email).
const HEAD_WORDS = {
  NEXT_FOLLOW: { yes: { follow: 3, next: 2, remind: 3, nudge: 3, recheck: 3, chase: 2, revisit: 2, again: 1, due: 1, ping: 1 },
                 no:  ['message', 'text', 'body', 'subject', 'template', 'draft'] },
  DATE:        { yes: { date: 3, sent: 2, when: 2, contacted: 2, emailed: 2, reached: 2, outreach: 1, day: 1, time: 1 },
                 no:  ['follow', 'next', 'remind', 'due', 'reply', 'replied', 'bounce', 'status'] },
  EMAIL:       { yes: { mail: 3, recipient: 2, contact: 1, reach: 1, inbox: 1 },
                 no:  ['subject', 'body', 'message', 'date', 'follow', 'next', 'phone', 'name', 'status', 'business', 'company', 'url', 'link', 'note', 'problem'] }
};

function osa_(a, b) {                           // edit distance where a swapped pair of letters counts as one mistake
  const d = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

function headScore_(head, spec) {
  const tokens = String(head || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!tokens.length) return 0;
  const hit = w => tokens.some(t => t === w || (w.length >= 4 && t.indexOf(w) > -1) ||
                                   (w.length >= 5 && t.length >= 5 && osa_(t, w) <= 1));
  let s = 0;
  Object.keys(spec.yes).forEach(w => { if (hit(w)) s += spec.yes[w]; });
  spec.no.forEach(w => { if (hit(w)) s -= 2; });
  return s;
}

function headerLayout_(prof) {
  const L = { email: null, date: null, next: null, problems: [], why: {} };
  const taken = {};
  const pick = key => {                          // best column for a role, among columns not already used
    const sc = prof.filter(p => !taken[p.c]).map(p => ({ p: p, s: headScore_(p.head, HEAD_WORDS[key]) }))
                   .filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    if (!sc.length) return null;
    if (sc.length > 1 && sc[1].s === sc[0].s) return { tie: sc.filter(x => x.s === sc[0].s).map(x => colName_(x.p)) };
    taken[sc[0].p.c] = true;
    return sc[0].p;
  };
  const f = pick('NEXT_FOLLOW'), d = pick('DATE'), e = pick('EMAIL');       // follow-up first, so "Follow-up date" isn't stolen as DATE
  if (f && f.tie) L.problems.push('Several headers look like a follow-up column: ' + f.tie.join(', ') + '.');
  else if (f) { L.next = f; L.why.next = 'the header name means follow-up'; }
  if (!d) L.problems.push('No header looks like a date column.');
  else if (d.tie) L.problems.push('Several headers look like a date column: ' + d.tie.join(', ') + '.');
  else { L.date = d; L.why.date = 'the header name means a date'; }
  if (!e) L.problems.push('No header looks like an email/contact column.');
  else if (e.tie) L.problems.push('Several headers look like an email column: ' + e.tie.join(', ') + '.');
  else { L.email = e; L.why.email = 'the header name means email/contact'; }
  return L;
}

// Finds the header row and the three columns. Throws (and so sends nothing) if it can't be sure.
function prepare_(sh) {
  let data = sh.getDataRange().getValues();
  const hRow = findHeaderRow_(data);
  if (hRow < 0) throw new Error('I could not find a header row in the first 10 rows. Put your column names (Date, Contact, Follow-up...) in a row above your data.');
  const nCols = data[0].length;
  const heads = data[hRow].map(h => String(h == null ? '' : h).trim());
  const rows = data.slice(hRow + 1, hRow + 1 + SAMPLE_ROWS);
  const prof = [];
  for (let c = 0; c < nCols; c++) prof.push(profile_(rows, c, heads[c]));

  const manual = !!(COLUMNS.EMAIL && COLUMNS.DATE);
  let L = manual ? manualLayout_(prof) : autoLayout_(prof, rows);
  let byHeader = false;
  const leadRows = rows.filter(r => r.some(v => String(v == null ? '' : v).trim() !== '')).length;
  if (L.problems.length && !manual && leadRows < 3) {                   // too little data to learn from: read the header MEANINGS instead
    const H = headerLayout_(prof);
    if (!H.problems.length) { L = H; byHeader = true; }
    else L.problems.push('Reading the header names did not settle it either: ' + H.problems.join(' '));
  }
  if (L.problems.length) {
    throw new Error('Nothing will be sent until this is clear:\n- ' + L.problems.join('\n- ') +
      '\n\nColumns I saw:\n' + prof.map(p => colName_(p) + ': ' + p.n + ' filled, ' + pct_(p.n ? p.email / p.n : 0) + ' emails, ' +
      pct_(p.dateRatio) + ' dates').join('\n') +
      '\n\nFix: make the layout clearer (e.g. fill a few follow-up dates), or force it with COLUMNS at the top of the script.');
  }

  let cNext = L.next ? L.next.c : -1, created = false;
  if (cNext === -1) {                                                   // no follow-up column: create one at the end
    cNext = nCols;
    sh.getRange(hRow + 1, cNext + 1).setValue('NEXT_FOLLOW');
    data = sh.getDataRange().getValues();
    created = true;
  }
  const report = [
    'Header row: ' + (hRow + 1),
    'EMAIL -> ' + colName_(L.email) + '  (' + L.why.email + ')',
    L.date ? 'DATE -> ' + colName_(L.date) + '  (' + L.why.date + ')' : 'DATE -> none found (auto-filling follow-up dates is off, existing follow-up dates still work)',
    created ? 'NEXT_FOLLOW -> created as column ' + idxToLetter_(cNext) : 'NEXT_FOLLOW -> ' + colName_(L.next) + '  (' + L.why.next + ')',
    byHeader ? '\nNote: there are not enough lead rows yet, so I read the header names by meaning. Once you have rows I switch to reading the data.' : ''
  ].filter(Boolean).join('\n');
  return { data: data, hRow: hRow, cDate: L.date ? L.date.c : -1, cEmail: L.email.c, cNext: cNext, report: report };
}

const letterToIdx_ = L => String(L).toUpperCase().split('').reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
function idxToLetter_(i) {
  let s = ''; i++;
  while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
  return s;
}

// =====================================================================
//  MESSAGE BUILDING
// =====================================================================
function buildMessage_(thread, email) {
  const name = firstName_(thread, email);
  const greet = name ? randomOf_(GREET_NAMED(name)) : randomOf_(GREET_PLAIN);
  return greet + '\n\n' + nextLine_() + (SIGN_OFF ? '\n\n' + SIGN_OFF : '');
}

function randomOf_(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// Shuffle bag: every line is used once before any repeats, and never the same line twice in a row
function nextLine_() {
  const p = PropertiesService.getScriptProperties();
  let bag = JSON.parse(p.getProperty('bag') || '[]').filter(i => i < FOLLOWUPS.length);
  if (!bag.length) {
    bag = FOLLOWUPS.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = bag[i]; bag[i] = bag[j]; bag[j] = t;
    }
    const last = Number(p.getProperty('lastLine') || -1);
    if (bag.length > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop());
  }
  const idx = bag.pop();
  p.setProperty('bag', JSON.stringify(bag));
  p.setProperty('lastLine', String(idx));
  return FOLLOWUPS[idx];
}

const GENERIC_NAME = /^(team|info|support|sales|hello|hi|contact|admin|office|hr|studio|agency|marketing|mail|enquiries|inquiries|service|services|careers|jobs|press|media|help|billing|accounts|events|booking|bookings|general|business|customer|webmaster|the|dr|mr|mrs|ms)$/i;
const COMPANY_WORD = /\b(inc|llc|ltd|co|corp|company|group|agency|studio|studios|labs|solutions|media|team|digital|marketing|consulting|partners|holdings)\b/i;

// Real first name from the Gmail "To" header ("Sarah Khan <sarah@x.com>"), or '' if it looks like a company/role
function firstName_(thread, email) {
  if (!PERSONALIZE) return '';
  try {
    const me = myEmails_();
    const msgs = thread.getMessages();
    const re = new RegExp('"?([^"<>,]*)"?\\s*<' + email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '>', 'i');
    for (let j = 0; j < msgs.length; j++) {
      if (me.indexOf(extractEmail_(msgs[j].getFrom())) === -1) continue;
      const m = String(msgs[j].getTo() || '').match(re);
      if (!m) continue;
      const full = m[1].trim();
      if (!full || full.indexOf('@') > -1 || COMPANY_WORD.test(full) || full.split(/\s+/).length > 3) return '';
      let first = full.split(/\s+/)[0];
      if (!/^[A-Za-z][A-Za-z'’-]{1,19}$/.test(first) || GENERIC_NAME.test(first)) return '';
      if (first === first.toUpperCase() || first === first.toLowerCase()) first = first[0].toUpperCase() + first.slice(1).toLowerCase();
      return first;
    }
  } catch (e) {}
  return '';
}

// =====================================================================
//  GMAIL
// =====================================================================
// The sent thread to this lead that is closest to the DATE you logged (so an older chat with the same address is never used)
function findThread_(email, sentOn) {
  const threads = GmailApp.search('in:sent to:' + email, 0, 10);
  if (!threads.length || !sentOn) return threads[0] || null;
  const target = new Date(sentOn + 'T12:00:00Z').getTime();
  let best = null, bestGap = Infinity;
  threads.forEach(t => {
    const gap = Math.abs(t.getMessages()[0].getDate().getTime() - target);
    if (gap < bestGap) { best = t; bestGap = gap; }
  });
  return best;
}

// 'BOUNCED' = delivery failure notice in the thread, 'REPLIED' = someone other than you wrote in it, else null
const FAILURE_RE = /delivery status notification \(failure\)|undeliverable|delivery has failed|delivery failure|returned mail|failure notice|address not found/i;

// Reads EVERY message in the thread and labels it you / reply / bounce / ignored.
// FAIL-SAFE: a message counts as a REPLY unless it is provably yours, so a strange header can never hide a reply.
function analyzeThread_(thread, email) {
  const msgs = thread.getMessages();
  const mine = {};
  myEmails_().forEach(a => { if (a !== email) mine[a] = true; });      // your addresses (never the lead, even if you test with your own second address)
  if (msgs.length) {                                                   // the first message went TO the lead, so its sender is you, whatever address it used
    const f0 = extractEmail_(msgs[0].getFrom());
    if (f0 && f0 !== email && String(msgs[0].getTo() || '').toLowerCase().indexOf(email) > -1) mine[f0] = true;
  }
  const rows = msgs.map(m => {
    const raw = String(m.getFrom() || '');
    const f = extractEmail_(raw);
    let kind = 'reply';
    if (f && f !== email && mine[f]) kind = 'you';
    else if (f && /mailer-daemon|postmaster/.test(f) && FAILURE_RE.test(m.getSubject())) kind = 'bounce';
    else if (f && /mailer-daemon|postmaster|no-?reply|do-?not-?reply/.test(f)) kind = 'ignored';
    return { from: raw || '(empty sender)', kind: kind, date: m.getDate() };
  });
  let status = null;
  if (rows.some(r => r.kind === 'bounce')) status = 'BOUNCED';
  else if (rows.some(r => r.kind === 'reply')) status = 'REPLIED';
  return { status: status, rows: rows, me: Object.keys(mine) };
}

// 'BOUNCED' = delivery failure in the thread, 'REPLIED' = anyone other than you wrote (in the thread OR elsewhere in your mailbox), else null
function threadStatus_(thread, email) {
  const A = analyzeThread_(thread, email);
  if (A.status) return A.status;
  if (email && replyElsewhere_(email, thread, A.me)) return 'REPLIED';
  return null;
}

// Replies don't always land in your sent thread (new subject, new email, contact form, a colleague answering).
// So also search the WHOLE mailbox (inbox, spam, trash included) for anything from this address - and from anyone
// at the same company domain when MATCH_DOMAIN is on - that arrived after you emailed them.
const FREE_MAIL = /^(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|icloud|me|aol|proton|protonmail|gmx|mail|zoho|yandex)\./i;
function replyElsewhere_(email, thread, me) {
  const sentAt = thread.getMessages()[0].getDate().getTime();
  const day = Utilities.formatDate(new Date(sentAt - 86400000), 'GMT', 'yyyy/MM/dd');
  const domain = email.split('@')[1] || '';
  const useDomain = MATCH_DOMAIN && domain && !FREE_MAIL.test(domain);
  const froms = ['from:' + email].concat(useDomain ? ['from:@' + domain] : []);
  const found = GmailApp.search('in:anywhere (' + froms.join(' OR ') + ') after:' + day, 0, 15);
  for (let i = 0; i < found.length; i++) {
    const ms = found[i].getMessages();
    for (let j = 0; j < ms.length; j++) {
      const f = extractEmail_(ms[j].getFrom());
      if (!f || me.indexOf(f) > -1 || /mailer-daemon|postmaster|no-?reply/.test(f)) continue;
      const mine = f === email || (useDomain && f.split('@')[1] === domain);
      if (mine && ms[j].getDate().getTime() > sentAt) return true;
    }
  }
  return false;
}

// True reply INSIDE the original thread: To = the lead, In-Reply-To/References = your original message, same threadId.
// No fallback: if it can't reply in-thread it throws and sends nothing.
function followUp_(thread, email, body) {
  if (typeof Gmail === 'undefined')
    throw new Error('Enable the Gmail API: Apps Script left menu > Services (+) > Gmail API > Add.');
  const me = myEmails_();
  const msgs = thread.getMessages();
  let target = msgs[msgs.length - 1];
  for (let j = msgs.length - 1; j >= 0; j--) {                        // reply to YOUR last message
    if (me.indexOf(extractEmail_(msgs[j].getFrom())) !== -1) { target = msgs[j]; break; }
  }
  const msgId = target.getHeader('Message-ID') || target.getHeader('Message-Id') || '';
  const refs = ((target.getHeader('References') || '') + ' ' + msgId).trim();
  const subj = 'Re: ' + thread.getFirstMessageSubject().replace(/^\s*(re:\s*)+/i, '');
  const b64 = str => Utilities.base64Encode(Utilities.newBlob(str).getBytes());
  const lines = [
    'To: ' + email,
    'Subject: =?UTF-8?B?' + b64(subj) + '?=',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64'
  ];
  if (msgId) lines.push('In-Reply-To: ' + msgId);
  if (refs) lines.push('References: ' + refs);
  const raw = Utilities.base64EncodeWebSafe(Utilities.newBlob(lines.join('\r\n') + '\r\n\r\n' + b64(body)).getBytes());
  if (MODE === 'SEND') {
    Gmail.Users.Messages.send({ raw: raw, threadId: thread.getId() }, 'me');
    return 'sent';
  }
  Gmail.Users.Drafts.create({ message: { raw: raw, threadId: thread.getId() } }, 'me');
  return 'drafted';
}

function myEmails_() {
  return [Session.getEffectiveUser().getEmail()].concat(GmailApp.getAliases()).map(x => String(x).toLowerCase());
}

// =====================================================================
//  DATE + TEXT HELPERS
// =====================================================================
function extractEmail_(v) { const m = String(v || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i); return m ? m[0].toLowerCase() : null; }

// DATE INTELLIGENCE: turns almost any date format into 'yyyy-MM-dd', or null if it isn't a date.
// Understands: real date cells, sheet serial numbers, "12 Oct, 2026", "12 october 2026", "12th Oct. 2026", "Oct 12, 2026",
// "12/10/2026", "12-10-2026", "12.10.26", "2026-10-12", "2026/10/12". For ambiguous 12/10/2026 it uses DATE_ORDER
// (but 25/10/2026 or 10/25/2026 are unambiguous and always read correctly).
const MONTH_NAMES = ['january','february','march','april','may','june','july','august','september','october','november','december'];
function monthIdx_(w) {
  if (!w || w.length < 3) return -1;
  for (let i = 0; i < 12; i++) if (MONTH_NAMES[i].indexOf(w) === 0) return i;
  return -1;
}
function dateKey_(v, tz) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  if (typeof v === 'number' && v > 20000 && v < 80000)                       // Google Sheets serial date
    return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000).toISOString().slice(0, 10);
  const s = String(v || '').trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1');
  if (!s) return null;
  let y, m, d, x;
  if ((x = s.match(/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/))) { y = +x[1]; m = +x[2]; d = +x[3]; }                       // 2026-10-12
  else if ((x = s.match(/\b(\d{1,2})[\s\-\/.,]*([a-z]{3,9})\.?[\s\-\/.,]*(\d{2,4})\b/)) && monthIdx_(x[2]) > -1) {          // 12 oct 2026
    d = +x[1]; m = monthIdx_(x[2]) + 1; y = +x[3];
  }
  else if ((x = s.match(/\b([a-z]{3,9})\.?[\s\-\/.,]*(\d{1,2})[\s\-\/.,]+(\d{2,4})\b/)) && monthIdx_(x[1]) > -1) {          // oct 12, 2026
    m = monthIdx_(x[1]) + 1; d = +x[2]; y = +x[3];
  }
  else if ((x = s.match(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})\b/))) {                                                  // 12/10/2026
    const a = +x[1], b = +x[2]; y = +x[3];
    if (a > 12) { d = a; m = b; } else if (b > 12) { m = a; d = b; }
    else if (DATE_ORDER === 'MDY') { m = a; d = b; } else { d = a; m = b; }
  }
  else return null;
  if (y < 100) y += 2000;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (isNaN(t) || t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;   // e.g. 31 Feb
  return y + '-' + pad_(m) + '-' + pad_(d);
}
function addDays_(key, n) { const d = new Date(key + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function pad_(n) { return n < 10 ? '0' + n : String(n); }

function say_(title, text) {                    // Execution log always; pop-up when used from the sheet menu
  Logger.log(title + '\n' + text);
  try { SpreadsheetApp.getUi().alert(title, text, SpreadsheetApp.getUi().ButtonSet.OK); return; } catch (e) {}
  try { SpreadsheetApp.getActive().toast(String(text).slice(0, 400), title, 30); } catch (e2) {}
}

function alertOnce_(e) {                        // emails you at most once a day if the script breaks or can't read the sheet
  const props = PropertiesService.getScriptProperties();
  const k = 'alert_' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
  if (props.getProperty(k)) return;
  props.setProperty(k, '1');
  props.setProperty('lastError', String(e && e.message || e));
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Follow-up script needs attention', String(e && e.message || e) + '\n\n' + String(e && e.stack || ''));
}

// =====================================================================
//  MENU / SETUP
// =====================================================================
function setup() {                              // run ONCE: creates the every-minute trigger and starts immediately
  const p = PropertiesService.getScriptProperties();
  ['lastRun', 'dueLeft', 'nextSendAt', 'lastScan', 'lastError'].forEach(k => p.deleteProperty(k));
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();
  let msg;
  if (typeof Gmail === 'undefined') {
    msg = 'Trigger created, BUT the Gmail API is not enabled yet.\nApps Script left menu > Services (+) > Gmail API > Add. Then run setup again.';
  } else {
    try {
      const log = runLocked_();
      msg = 'Automation is ON (runs every minute by itself).\nMode: ' + MODE + '\n\n' + (log.length ? log.join('\n') : 'Nothing due right now.');
    } catch (e) { msg = 'Trigger created, but the first run stopped:\n' + (e.message || e); }
  }
  say_('Follow-up automation', msg);
}

function runNow() {                             // forces one pass right now
  try {
    const log = runLocked_();
    say_('Run now', log.length ? log.join('\n') : 'Ran fine. Nothing is due right now.');
  } catch (e) { say_('Run now - STOPPED', String(e.message || e)); }
}

function detectNow() {                          // shows what the script thinks each column is, and labels the headers
  try {
    const sh = getSheet_();
    const L = prepare_(sh);
    [['EMAIL', L.cEmail], ['DATE', L.cDate], ['NEXT_FOLLOW', L.cNext]].forEach(pair => {
      if (pair[1] > -1) sh.getRange(L.hRow + 1, pair[1] + 1).setNote('Nudge reads this column as: ' + pair[0]);
    });
    say_('Column detection', L.report);
  } catch (e) { say_('Column detection - STOPPED', String(e.message || e)); }
}

// Click any lead row, then Follow-ups > Test reply detection: shows every message Nudge sees in that lead's
// thread, who it thinks wrote it, and whether it WOULD send a follow-up. Sends nothing.
function testReplyDetection() {
  try {
    const sh = getSheet_();
    const L = prepare_(sh);
    const active = SpreadsheetApp.getActiveSheet();
    if (active.getName() !== sh.getName()) throw new Error('Switch to the "' + sh.getName() + '" tab, click a lead row, and run this again.');
    const row = active.getActiveCell().getRow();
    if (row <= L.hRow + 1) throw new Error('Click a lead row (not the header) first, then run this again.');
    const vals = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0];
    const email = extractEmail_(cell_(vals, L.cEmail));
    if (!email) throw new Error('No email address in row ' + row + '.');
    const sentOn = L.cDate > -1 ? dateKey_(cell_(vals, L.cDate), TIMEZONE) : null;
    const thread = findThread_(email, sentOn);
    if (!thread) throw new Error('No email TO ' + email + ' found in your Gmail Sent folder.');
    const A = analyzeThread_(thread, email);
    const elsewhere = A.status ? false : replyElsewhere_(email, thread, A.me);
    const verdict = A.status || (elsewhere ? 'REPLIED' : null);
    say_('Reply test - row ' + row, [
      'Lead: ' + email,
      'Thread: "' + thread.getFirstMessageSubject() + '" (' + A.rows.length + ' messages)',
      'Your addresses: ' + A.me.join(', '),
      '',
      A.rows.map((r, i) => (i + 1) + '. ' + r.kind.toUpperCase() + '  <-  ' + r.from + '  (' + Utilities.formatDate(r.date, TIMEZONE, 'd MMM HH:mm') + ')').join('\n'),
      '',
      'Reply elsewhere in mailbox: ' + (A.status ? 'not needed' : (elsewhere ? 'YES' : 'no')),
      'VERDICT: ' + (verdict ? verdict + '  ->  NO follow-up would be sent' : 'no reply found  ->  a follow-up WOULD be sent')
    ].join('\n'));
  } catch (e) { say_('Reply test - STOPPED', String(e.message || e)); }
}

function status() {
  try {
    const sh = getSheet_();
    const L = prepare_(sh);
    const today = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
    let dueToday = 0, upcoming = 0;
    for (let i = L.hRow + 1; i < L.data.length; i++) {
      if (!extractEmail_(cell_(L.data[i], L.cEmail))) continue;
      const k = dateKey_(cell_(L.data[i], L.cNext), TIMEZONE);
      if (k === today) dueToday++; else if (k && k > today) upcoming++;
    }
    say_('Status', [
      'Today: ' + today + ' (' + TIMEZONE + ')',
      'MODE: ' + MODE,
      '',
      L.report,
      '',
      'Gmail API enabled: ' + (typeof Gmail !== 'undefined' ? 'yes' : 'NO - add it under Services'),
      'Trigger installed: ' + (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'tick') ? 'yes' : 'NO - run setup'),
      'Due today (not yet handled): ' + dueToday,
      'Upcoming: ' + upcoming,
      'Follow-up lines in pool: ' + FOLLOWUPS.length,
      'Last error: ' + (PropertiesService.getScriptProperties().getProperty('lastError') || 'none')
    ].join('\n'));
  } catch (e) { say_('Status - STOPPED', String(e.message || e)); }
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Follow-ups')
    .addItem('Run now', 'runNow')
    .addItem('Detect columns', 'detectNow')
    .addItem('Test reply detection (click a row first)', 'testReplyDetection')
    .addItem('Status', 'status')
    .addItem('Start automation (one time)', 'setup')
    .addToUi();
}
