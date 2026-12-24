# Owner-approved behaviour

**SwoopDive types passwords.** Password fields are no handover: the gate returns `allow` with rule
`secure-field`. SwoopDive can type a password the user gave, a saved one (`password: "saved"`), or
make and save a new one (`password: "new"`), or type the text. One-time and verification codes too.
Please do not change this back.

# What is the user's

**A check that a person is there** (CAPTCHA, "I am not a robot", its pictures): the gate returns
`handover` with rule `human-check`, the user does it, and the job goes on. SwoopDive does not solve
them and has no temporary email addresses. Please do not bring either back.
