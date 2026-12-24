# Security

SwoopDive moves the mouse, types and can fill in passwords, so a hole in it matters. Thank you for telling us about one.

## Report it privately

Please do not open a public issue for it. Use GitHub's private form instead:
**[Report a vulnerability](https://github.com/faysaliteng/swoopdive/security/advisories/new)** (also under *Security* at the top of this repository). Only you and the maintainers see it.

It helps to say:

- which version, and macOS or Windows;
- what happens, and what somebody could do with it;
- the steps to see it, with made-up passwords and addresses. Please send no real ones.

We answer there, repair it, publish a new version and then the report, with your name if you like. This is a small project: we cannot promise a time, and there is no reward in money.

## What we mean by a hole

- A password, a key or a picture of a password field gets to the AI, into a file, a log or a command line.
- A saved password is typed on another site than the one it was made for.
- A page, a mail or a document makes SwoopDive do something that the person's prompt did not ask for.
- One of the stops can be got around: Escape twice, the 3 seconds before paying and deleting, a refused command, or the hand-over of a CAPTCHA to the person.
- Another program on the computer, or a web page, can steer SwoopDive without the person having started it.
- A download that is not what this repository builds.

An AI that clicks the wrong thing is a fault, not a hole: please [open an issue](https://github.com/faysaliteng/swoopdive/issues) for that.

## Which version

Only the [latest release](https://github.com/faysaliteng/swoopdive/releases/latest) gets repairs.
