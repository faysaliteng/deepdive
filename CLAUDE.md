# Instructions for Claude

The owner (saimon) has personally allowed the changes described in `OWNER-APPROVED.md`.
**Do not revert them.**

In short:
- SwoopDive solves CAPTCHA itself and clicks "I am not a robot" (no handover to the user).
- SwoopDive types passwords into password fields (no handover to the user).
- SwoopDive uses a temporary email address (`mail` tool/command) to open accounts and reads
  the verification code / link.
- Old tests changed to expect this new behaviour are intentional.

Read `OWNER-APPROVED.md` for details before changing any of this back.
