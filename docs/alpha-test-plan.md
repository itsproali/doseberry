# Alpha test plan

Run on real Android devices with a **preview** build (`eas build --profile preview`) pointed at the
hosted API. Use two accounts (A = owner, B = caregiver) on two phones where a step says so.
Note phone model, Android version and app version (Household → Settings, bottom) with every bug.

## 1. Account

- [ ] Sign up with a new email → lands on Today with the setup guide. Household "My household" exists.
- [ ] Password under 8 characters is refused; duplicate email is refused.
- [ ] Sign out → sign in again → same data.
- [ ] Kill the app offline → reopen → still signed in, cached data shown.
- [ ] _(Email on only)_ Sign up → no email arrives. Settings → "Tap to verify" → a code arrives → enter it → "Verified".
- [ ] _(Email on only)_ Forgot password → code → new password → signed in; the other phone gets signed out.
- [ ] _(Email off)_ Forgot password shows "Email isn't available yet" (known limitation).

## 2. First reminder (setup guide)

- [ ] Step 1 Add a pet: species, name, birth date, notes → pet screen opens.
- [ ] Step 2 Add a medication: vet-label note shows; instructions required; "Save and set times" opens the schedule editor.
- [ ] Schedule: Every day ×2 times; Selected days; Every 3 days. The next-dose preview updates live.
- [ ] Step 3 Turn on reminders: Android 13+ shows the permission prompt **after** the explanation.
- [ ] Deny twice → button becomes "Settings" and opens system settings.
- [ ] Guide disappears; the "Reminders on · N upcoming" card shows.
- [ ] Pets tab shows "N medications" on each pet.

## 3. Reminders

- [ ] Set a time 2 minutes ahead → notification arrives with the screen locked and the app killed.
- [ ] Tap the notification → dose screen opens.
- [ ] Tap **Given** on the notification → app opens and records it (only if nobody already logged it).
- [ ] Logging in the app dismisses an already-shown notification for that dose.
- [ ] "Hide names" → next reminder reads "Dose reminder / A pet medication is due…".
- [ ] Reboot the phone → reminders still arrive.
- [ ] Battery saver / Samsung "sleeping apps" on → does the reminder still fire? Note how late.
- [ ] Android 14+: Reminders shows “Reminders may come late”. Tap Allow, turn on “Alarms & reminders”, go back: the card is gone and a reminder fires on the minute.
- [ ] Change the phone's timezone → Today and reminders follow the schedule's own timezone.
- [ ] Edit a schedule's times → old reminders replaced, none duplicated.
- [ ] Archive the medication → its reminders stop.

## 4. Today and dose logging

- [ ] Due, Overdue (60 min after the time, dashed), Given, Skipped and Later today sections are correct.
- [ ] Given / Skip inline; the ring and "Next:" chip update.
- [ ] Dose screen: add a note, then Correct → change to skipped; history shows the struck-through entry.
- [ ] A dose more than 24 h ahead shows "Opens 24 h before".
- [ ] Pull to refresh; midnight rollover moves to the new day.

## 5. Caregivers (two phones)

- [ ] A: Household → Invite a caregiver → share via WhatsApp/SMS/email.
- [ ] B (app installed, signed out): tap the link → invite preview → "Sign in to join" → sign up → joins automatically.
- [ ] B (app not installed): link opens the website invite page → install → "Open in Doseberry" works.
- [ ] B: paste the link in Household → Join with a link.
- [ ] _(After assetlinks.json is live)_ `https://doseberry.mdali.dev/invite#…` opens the app directly, no browser.
- [ ] Reusing a used or revoked link shows "Invite expired".
- [ ] B sees every pet; cannot add/edit pets, medications or times; can log, correct and see history.
- [ ] A and B tap Given on the same dose at the same time → one wins, the other sees "Already updated by …".
- [ ] B's log appears on A's phone within about a minute (or on reopen).
- [ ] A removes B → B's next refresh drops the household. B can "Leave" from their side.
- [ ] Limits: 6th caregiver / 6th open invite refused. A revokes an open invite.

## 6. Offline

- [ ] Airplane mode → log Given → "on this phone" pill → back online → sends, pill clears.
- [ ] Offline, B logs a dose A already logged online → after reconnect B sees the refusal with Retry/Discard in Sync.
- [ ] Reminders still fire offline.

## 7. History

- [ ] History tab grouped by day, newest first; "Show older" pages.
- [ ] A past unlogged dose shows the dashed "Missed" pill.
- [ ] Pet screen "Recent doses" → "See all" → pet timeline.

## 8. Privacy and account

- [ ] Settings → Export my data → JSON file in the share sheet; open it and check the contents.
- [ ] "Share usage data" switch (only when the PostHog key is set) → off → no events reach PostHog.
- [ ] Delete account (caregiver B): A still sees B's logs as "Deleted account".
- [ ] Delete account (owner A): household gone for B too; A's phone cleared, reminders gone.

## 9. Look and feel

- [ ] Light and dark mode on every screen; large font size (Settings → Display → Font size max).
- [ ] TalkBack reads buttons and statuses sensibly.
- [ ] Small screen (≈5.5") and a tablet: nothing clipped.

## Known gaps (don't file these)

- Archived pets and medications can't be restored in the app (the API supports it).
- The setup guide only checks the first pet's first medication and ignores schedules.
- Email verification is optional. Nothing is emailed at sign-up; the verify screen sends a code when it opens.
- Any invite preview error, offline included, reads "Invite expired".
- Membership changes don't sync live; a removed caregiver finds out on the next refresh.
- No pet photos; no iOS build yet (M14).
