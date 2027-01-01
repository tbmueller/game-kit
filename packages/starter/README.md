# My game
What it is.

## Run it
    npm install
    npm run build        page/ and the shared packages, into dist/

Then open `dist/index.html` in a browser.

## Test it
    npx game-firefox     gets the Firefox the tests use, once
    npm test             plays the page in Chrome and in Firefox, then measures how light and quick
                         it is on a made-up phone (the limits are in dev/speed.json)
