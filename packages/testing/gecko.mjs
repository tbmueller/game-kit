// From game-kit, packages/testing. For browser.mjs: Firefox, through WebDriver BiDi. It
// knows no pipe, only a port, but it serves one visitor at a time, and that is this one.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { connect, openSocket, pathThrough } from "./connect.mjs";

// a quiet Firefox that calls nobody
const PREFERENCES = {
  "browser.shell.checkDefaultBrowser": false,
  "browser.startup.page": 0,
  "browser.aboutwelcome.enabled": false,
  "app.update.enabled": false,
  "app.normandy.enabled": false,
  "datareporting.policy.dataSubmissionEnabled": false,
  "datareporting.healthreport.uploadEnabled": false,
  "toolkit.telemetry.unified": false,
  "toolkit.telemetry.reportingpolicy.firstRun": false,
  "browser.newtabpage.enabled": false,
  "network.captive-portal-service.enabled": false,
  "network.connectivity-service.enabled": false,
  "browser.safebrowsing.malware.enabled": false,
  "browser.safebrowsing.phishing.enabled": false,
  "services.settings.server": "data:,",
  "remote.active-protocols": 1,
};

export function args({ port, folder, calm }) {
  const preferences = { ...PREFERENCES, "ui.prefersReducedMotion": calm ? 1 : 0 };
  const lines = Object.entries(preferences).map(
    ([name, value]) => `user_pref(${JSON.stringify(name)}, ${JSON.stringify(value)});`,
  );
  writeFileSync(join(folder, "user.js"), lines.join("\n"));
  return [
    "--headless",
    "--no-remote",
    "--profile",
    folder,
    "--remote-debugging-port=" + port,
    "about:blank",
  ];
}

export const stdio = "ignore";

export const contact = ({ port }) => `ws://127.0.0.1:${port}/session`;

// Null as long as it doesn't answer.
export const attach = (address) => openSocket(address).then(connect, () => null);

// WebDriver's names for the keys that write nothing.
const KEYS = {
  ArrowLeft: "\uE012",
  ArrowUp: "\uE013",
  ArrowRight: "\uE014",
  ArrowDown: "\uE015",
  Enter: "\uE006",
  Tab: "\uE004",
  Escape: "\uE00C",
};

const describeError = ({ text, stackTrace }) => {
  const [frame] = stackTrace?.callFrames || [];
  return frame ? `${text} (${frame.url.split("/").pop()}:${frame.lineNumber + 1})` : text;
};

const pause = (duration) => ({ type: "pause", duration });

export async function drive({ must, ask, on }, { w, h, scale, inject, error }) {
  await must("session.new", { capabilities: {} });
  // A tab of its own: in the first one the address bar has the focus, and Enter does nothing to a
  // button.
  const { context } = await must("browsingContext.create", { type: "tab" });
  const act = (action) => must("input.performActions", { context, actions: [action] });
  const size = (width, height, devicePixelRatio = 1) =>
    must("browsingContext.setViewport", {
      context,
      viewport: { width, height },
      devicePixelRatio,
    });

  on("log.entryAdded", (entry) => {
    if (entry.type === "javascript" && entry.level === "error") error(describeError(entry));
  });
  await must("session.subscribe", { events: ["log.entryAdded"] });
  await must("browsingContext.activate", { context });
  await size(w, h, scale);
  for (const source of inject)
    await must("script.addPreloadScript", {
      functionDeclaration: `() => { if (document.URL !== "about:blank") (0, eval)(${JSON.stringify(source)}); }`,
    });

  return {
    size,
    go: (url) => must("browsingContext.navigate", { context, url, wait: "none" }),
    async keys(keys, ms = 40) {
      for (const key of keys) {
        const value = KEYS[key] || key;
        await act({
          type: "key",
          id: "keys",
          actions: [{ type: "keyDown", value }, pause(ms), { type: "keyUp", value }],
        });
      }
    },
    hand(points, kind) {
      const presses = kind !== "hover";
      const move = ([x, y], duration) => ({
        type: "pointerMove",
        x: Math.round(x),
        y: Math.round(y),
        duration,
      });
      return act({
        type: "pointer",
        id: kind === "finger" ? "finger" : "mouse",
        parameters: { pointerType: kind === "finger" ? "touch" : "mouse" },
        actions: [
          move(points[0], 0),
          ...(presses ? [{ type: "pointerDown", button: 0 }] : []),
          pause(points[0][2] || 0),
          ...pathThrough(points).flatMap((place) => [move(place, 16), pause(place[2])]),
          pause(40),
          ...(presses ? [{ type: "pointerUp", button: 0 }] : []),
        ],
      });
    },
    async picture() {
      const { data } = await must("browsingContext.captureScreenshot", { context });
      return Buffer.from(data, "base64");
    },
    async run(js) {
      // as text, because BiDi has a form of its own for objects
      const { result, exceptionDetails, lost } = await ask("script.evaluate", {
        expression: `(async () => {
          const value = await (async () => {${js}\n})();
          return value === undefined ? "" : JSON.stringify(value) ?? "";
        })()`,
        target: { context },
        awaitPromise: true,
      });
      if (lost) return { lost };
      if (exceptionDetails) return { error: exceptionDetails.text };
      return { value: result.value ? JSON.parse(result.value) : undefined };
    },
  };
}
