// From game-kit, packages/testing. For browser.mjs: asking a browser over a WebSocket. Chrome's
// DevTools protocol and Firefox's WebDriver BiDi number their questions and answers the same way.
const GONE = "the browser went away";

const reasonOf = (message) => message.message || message.error?.message || message.error || "no";

export async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error("no answer"));
  });

  const waiting = new Map(); // by the number of the question: who waits for its answer
  const listeners = {};
  let count = 0;

  const receiveAnswer = (message) => {
    const wasAnswered = message.result && message.type !== "error";
    waiting.get(message.id)(wasAnswered ? message.result : { lost: reasonOf(message) });
    waiting.delete(message.id);
  };

  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (waiting.has(message.id)) receiveAnswer(message);
    else listeners[message.method]?.(message.params);
  };
  socket.onclose = () => {
    for (const resolve of waiting.values()) resolve({ lost: GONE });
    waiting.clear();
  };

  // the answer, or { lost: why there is none }
  const ask = (method, params = {}) =>
    new Promise((resolve) => {
      if (socket.readyState !== WebSocket.OPEN) {
        resolve({ lost: GONE });
        return;
      }
      count += 1;
      waiting.set(count, resolve);
      socket.send(JSON.stringify({ id: count, method, params }));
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
