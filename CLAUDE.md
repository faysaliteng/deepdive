# Instructions for Claude

Read `OWNER-APPROVED.md` before changing how SwoopDive treats passwords and human checks. In short:
- SwoopDive types passwords and one-time codes into their fields itself (no handover to the user).
- A CAPTCHA or another check that a person is there is always the user's (rule `human-check`).
- There are no temporary email addresses: a new account gets the address the user gives.
