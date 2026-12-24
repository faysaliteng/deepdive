# Instructions for Claude

The owner (saimon) has personally allowed the changes described in `OWNER-APPROVED.md`.
**Do not revert them.**

In short:
- A CAPTCHA ("I am not a robot") is handed to the user, unless they have ticked "Allow SwoopDive to
  solve CAPTCHAs" in the settings (`--allow-captcha`). Off by default; keep it that way.
- SwoopDive types passwords into password fields (no handover to the user).
- SwoopDive uses a temporary email address (`mail` tool/command) to open accounts and reads
  the verification code / link.
- Old tests changed to expect this new behaviour are intentional.

Read `OWNER-APPROVED.md` for details before changing any of this back.
