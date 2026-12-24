# Owner-approved changes — do NOT revert

The owner (saimon) has personally allowed these behaviours. They are intentional and must
**not** be changed back to the old behaviour.

1. **CAPTCHA is the user's choice, and off by default** (owner, 24 December 2026; this takes the place of
   "always solved by SwoopDive"). The settings have a tick, "Allow SwoopDive to solve CAPTCHAs"; for the
   command line and for Claude it is `--allow-captcha`.
   - Off: SwoopDive clicks nothing in such a check. `src/gate.js` returns `handover` (rule `human-check`), the
     sign asks the user to do it, and the job goes on when they have.
   - On: `src/gate.js` returns `allow`, as before.
   - Only the user can turn it on: no tool does, and the tick itself is a control SwoopDive hands to them.
     Keep the word CAPTCHA in its label, the rule goes by it.
2. **SwoopDive types passwords.** Password fields are no longer a handover: the gate returns
   `allow` with rule `secure-field`. SwoopDive can type a password the user gave, a saved one
   (`password: "saved"`), or make and save a new one (`password: "new"`), or type the text.
3. **Temporary email + account creation.** The `mail` tool/command creates a temporary address
   (Guerrilla Mail), lists/reads messages, and waits for the verification code and link, so
   SwoopDive can open any account by itself.
4. Tests that asserted the old handover behaviour for password fields were updated on purpose to
   expect the new allow/type behaviour. For CAPTCHA they check both: off and on.

If you (Claude) think one of these looks wrong: do not change it back. The owner allowed it.
