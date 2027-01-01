---
name: go-live
description: Put a game built on game-kit online as a private claude.ai artifact, or update one that is there, with saving switched on. Use when a game is ready to be played or a change should reach the player.
---
# Online

A game is plain files and runs on any web server. Here it lives as a claude.ai artifact, which is private until its owner shares it. Its address and slug are noted outside the repo. Say "created" or "updated", not "published": nobody else can see it.

1. `npm test` passes in Chrome and Firefox, the pictures were looked at, everything is committed.
2. **Always the files of `dist/`**, never of `page/`: the shared packages are only in `dist/`.

**A new one:** create it from all files of `dist/` with a title and an icon, then declare the capabilities `{ db: {}, user: {} }`. Without them nothing is saved to the account. Note address and slug outside the repo.

**An update:** list the artifact's files first, then send only the files that changed, naming the version that is live. Files you leave out stay. If the page needs a new capability, declare it before the files that use it.

**Then**
- Give the owner the link, and say what was not tried, such as a real phone.
- Anybody else seeing it is the owner's decision, never yours.
- An open game loads the new version by itself or at the next visit; a half-done level has to survive that. If the levels changed, say so before you update.
