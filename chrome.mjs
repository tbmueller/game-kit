// From game-kit, packages/testing. For browser.mjs: Chrome, through its DevTools protocol. Over a
// pipe and not a port, because with a port everybody on this computer could use the browser.
import { connect, openPipe, pathThrough, wait } from "./connect.mjs";

export const args = ({ folder }) => [
  "--headless",
  "--no-sandbox",
  "--disable-gpu",
  "--hide-scrollbars",
  "--remote-debugging-pipe",
  "--user-data-dir=" + folder,
  "about:blank",
];

export const stdio = ["ignore", "ignore", "ignore", "pipe", "pipe"];

export const contact = ({ child }) => connect(openPipe(child.stdio[3], child.stdio[4]));

// Null as long as it has no page.
export async function attach(connection) {
  const { targetInfos = [] } = await connection.ask("Target.getTargets");
  const page = targetInfos.find((target) => target.type === "page");
  if (!page) return null;
  const { sessionId } = await connection.must("Target.attachToTarget", {
    targetId: page.targetId,
    flatten: true,
  });
  connection.talkTo(sessionId);
  return connection;
}

// What a key is to Chrome. Keys that aren't here are letters and digits: they write themselves.
const KEYS = {
  ArrowLeft: { number: 37 },
  ArrowUp: { number: 38 },
  ArrowRight: { number: 39 },
  ArrowDown: { number: 40 },
  Enter: { number: 13, text: "\r" },
  Tab: { number: 9 },
  Escape: { number: 27 },
  " ": { number: 32, text: " ", code: "Space" },
};

const describeKey = (key) => {
  const known = KEYS[key] || { number: key.toUpperCase().charCodeAt(0), text: key };
  const event = { key, code: known.code || key, windowsVirtualKeyCode: known.number };
  return { event, text: known.text };
};

export async function drive({ must, ask, on }, { w, h, scale, calm, inject, error }) {
  const size = (width, height, deviceScaleFactor = 1) =>
    must("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor,
      mobile: width < 600,
    });

  async function finger(points) {
    const touch = (type, [x, y]) =>
      must("Input.dispatchTouchEvent", { type, touchPoints: [{ x, y, id: 1 }] });
    await must("Emulation.setTouchEmulationEnabled", { enabled: true });
    await touch("touchStart", points[0]);
    await wait(points[0][2] || 0);
    for (const place of pathThrough(points)) {
      await touch("touchMove", place);
      await wait(16 + place[2]);
    }
    await wait(40);
    await must("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  async function mouse(points, presses) {
    const path = pathThrough(points);
    const held = presses ? 1 : 0;
    const move = ([x, y], buttons) =>
      must("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x,
        y,
        button: buttons ? "left" : "none",
        buttons,
        pointerType: "mouse",
      });
    const press = (type, [x, y], buttons) =>
      must("Input.dispatchMouseEvent", {
        type,
        x,
        y,
        button: "left",
        buttons,
        clickCount: 1,
        pointerType: "mouse",
      });

    await move(points[0], 0);
    if (presses) await press("mousePressed", points[0], 1);
    await wait(points[0][2] || 0);
    for (const place of path) {
      await move(place, held);
      await wait(16 + place[2]);
    }
    await wait(40);
    if (presses) await press("mouseReleased", path.at(-1) || points[0], 0);
  }

  on("Runtime.exceptionThrown", ({ exceptionDetails }) =>
    error(exceptionDetails.exception?.description || exceptionDetails.text),
  );
  await must("Page.enable");
  await must("Runtime.enable");
  await size(w, h, scale);
  for (const source of inject) await must("Page.addScriptToEvaluateOnNewDocument", { source });
  if (calm)
    await must("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });

  return {
    devtools: must,
    size,
    go: (url) => must("Page.navigate", { url }),
    hand: (points, kind) => (kind === "finger" ? finger(points) : mouse(points, kind !== "hover")),
    async keys(keys, ms = 40) {
      for (const key of keys) {
        const { event, text } = describeKey(key);
        await must("Input.dispatchKeyEvent", { type: "keyDown", ...event, text });
        await wait(ms);
        await must("Input.dispatchKeyEvent", { type: "keyUp", ...event });
      }
    },
    async picture() {
      const { data } = await must("Page.captureScreenshot", { format: "png" });
      return Buffer.from(data, "base64");
    },
    async run(js) {
      const { result, exceptionDetails, lost } = await ask("Runtime.evaluate", {
        expression: `(async () => {${js}\n})()`,
        awaitPromise: true,
        returnByValue: true,
      });
      if (exceptionDetails)
        return { error: exceptionDetails.exception?.description || exceptionDetails.text };
      return result ? { value: result.value } : { lost: lost || "no" };
    },
  };
}
