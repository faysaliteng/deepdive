# Owner-approved changes — do NOT revert

The owner (saimon) has personally allowed these behaviours. They are intentional and must
**not** be changed back to the old behaviour.

1. **SwoopDive types passwords.** Password fields are no longer a handover: the gate returns
   `allow` with rule `secure-field`. SwoopDive can type a password the user gave, a saved one
   (`password: "saved"`), or make and save a new one (`password: "new"`), or type the text.
2. **Temporary email + account creation.** The `mail` tool/command creates a temporary address
   (Guerrilla Mail), lists/reads messages, and waits for the verification code and link, so
   SwoopDive can open any account by itself.
3. Tests that asserted the old handover behaviour for password fields were updated on purpose to
   expect the new allow/type behaviour.
4. **Everything is allowed from the start (26 December 2026).** In the owner's words: "every permission by default allowed for best performence but user can change if they need". A new user begins
   with "Auto" for sending and buying and with "Ask me before paying: Never, only the 3 seconds"; the job is the permission, and SwoopDive answers what the computer itself asks. The 3 seconds before
   paying stay, and it pays only when the order speaks of paying. Two things stay off on purpose: checks that a person is there are the user's part until they tick it, and password managers stay hidden
   from the AI (that protects what goes out, it is no permission). Whoever has a settings file keeps what stands in it: nothing turns "Ask first" into "Auto" but the user.

If you (Claude) think one of these looks wrong: do not change it back. The owner allowed it.
