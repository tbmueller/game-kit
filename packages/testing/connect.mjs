// From game-kit, packages/testing. For browser.mjs: asking a browser, over a WebSocket or a pipe.
// Chrome's DevTools protocol and Firefox's WebDriver BiDi number their questions and answers the
// same way.
const GONE = "the browser went away";

const reasonOf = (message) => message.message || message.error?.message || message.error || "no";

// A line to a browser: { send(text), isOpen() }, and it calls onText(text) and onEnd()
export async function openSocket(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error("no answer"));
  });
  const line = {
    send: (text) => socket.send(text),
    isOpen: () => socket.readyState === WebSocket.OPEN,
  };
  socket.onmessage = ({ data }) => line.onText(data);
  socket.onclose = () => line.onEnd();
  return line;
}

// Every message ends with a zero byte
export function openPipe(input, output) {
  let isOpen = true;
  let begun = []; // what came of a message that isn't whole yet
  const line = { send: (text) => input.write(text + "\0"), isOpen: () => isOpen };
  output.on("data", (data) => {
    let from = 0;
    for (let end = data.indexOf(0); end >= 0; end = data.indexOf(0, from)) {
      const text = Buffer.concat([...begun, data.subarray(from, end)]).toString();
      begun = [];
      from = end + 1;
      line.onText(text);
    }
    begun.push(data.subarray(from));
  });
  const end = () => {
    if (isOpen) line.onEnd();
    isOpen = false;
  };
  output.on("close", end);
  input.on("error", end);
  return line;
}

export function connect(line) {
  const waiting = new Map(); // by the number of the question: who waits for its answer
  const listeners = {};
  let count = 0;
  let session; // Chrome: the page that is meant

  const receiveAnswer = (message) => {
    const wasAnswered = message.result && message.type !== "error";
    waiting.get(message.id)(wasAnswered ? message.result : { lost: reasonOf(message) });
    waiting.delete(message.id);
  };

  line.onText = (text) => {
    const message = JSON.parse(text);
    if (waiting.has(message.id)) receiveAnswer(message);
    else listeners[message.method]?.(message.params);
  };
  line.onEnd = () => {
    for (const resolve of waiting.values()) resolve({ lost: GONE });
    waiting.clear();
  };

  // the answer, or { lost: why there is none }
  const ask = (method, params = {}) =>
    new Promise((resolve) => {
      if (!line.isOpen()) {
        resolve({ lost: GONE });
        return;
      }
      count += 1;
      waiting.set(count, resolve);
      line.send(JSON.stringify({ id: count, method, params, sessionId: session }));
    });

  return {
    ask,
    // the answer, or an error
    async must(method, params) {
      const answer = await ask(method, params);
      if (answer.lost) throw new Error(`${method}: ${answer.lost}`);
      return answer;
    },
    on(event, listener) {
      listeners[event] = listener;
    },
    talkTo(sessionId) {
      session = sessionId;
    },
  };
}

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The places between the points, as a hand doesn't jump. Each is [x, y, how long to stay there].
export const pathThrough = (points) =>
  points.slice(1).flatMap(([x, y, stay = 0], i) => {
    const [fromX, fromY] = points[i];
    const steps = Math.ceil(Math.hypot(x - fromX, y - fromY) / 16);
    const count = Math.max(2, Math.min(12, steps));
    return Array.from({ length: count }, (_, k) => {
      const part = (k + 1) / count;
      const isLast = k === count - 1;
      return [fromX + (x - fromX) * part, fromY + (y - fromY) * part, isLast ? stay : 0];
    });
  });
