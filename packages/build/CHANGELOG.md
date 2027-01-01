# build

## 1.0.3 (2026-12-31)
Clearer names and smaller functions. It does the same as before.

## 1.0.2 (2026-12-31)

**Fixed: `game-update` skipped packages with the short address `github:owner/repo#tag`**, which is how npm writes them, and said nothing. `prettier.json` is the layout all games share. The code is laid out by it.

## 1.0.1 (2026-12-27)
`game-update` really installs what it takes. It wrote the new version into `package.json`, but npm kept the old one from the lock file. It now compares what arrived, and fails if that is something else.

## 1.0.0 (2026-12-27)
First version. Replaces copying the shared files into each game.
`game-update` says which packages are behind, and takes newer ones.
