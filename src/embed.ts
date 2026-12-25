/**
 * Plugin mode: YoRHa FM running inside another YoRHa Software app (Yorify),
 * built with `npm run build:plugin`. The host shows it in a frame and talks
 * to it with window messages:
 *
 * - host → plugin: `hello` and `theme` (light or dark), `command` (toggle,
 *   play, pause, stop, next, prev, volume) and `reply` (answers to `call`).
 * - plugin → host: `ready`, `state` (what's playing) and `call` (requests the
 *   frame can't make itself, such as fetching a feed that has no CORS headers).
 *
 * Every message carries `source` ("yorify" or "yorha-fm"); the plugin only
 * listens to its parent window.
 */

export const isEmbedded = import.meta.env.MODE === "plugin";

type Message = { source: string; type: string; [k: string]: unknown };
const listeners = new Map<string, Set<(m: Message) => void>>();

if (isEmbedded && typeof window !== "undefined") {
  window.addEventListener("message", (e) => {
    if (e.source !== window.parent) return;
    const m = e.data as Message;
    if (!m || typeof m !== "object" || m.source !== "yorify" || typeof m.type !== "string") return;
    listeners.get(m.type)?.forEach((fn) => fn(m));
  });
}

/** Listen for one kind of message from the host. Returns a function that stops listening. */
export function onHost(type: string, fn: (m: Message) => void): () => void {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type)!.add(fn);
  return () => listeners.get(type)?.delete(fn);
}

/** Send a message to the host (nothing outside plugin mode). */
export function toHost(type: string, data: Record<string, unknown> = {}) {
  if (!isEmbedded || window.parent === window) return;
  window.parent.postMessage({ ...data, source: "yorha-fm", type }, "*");
}

let nextId = 0;
const waiting = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: number }>();
onHost("reply", (m) => {
  const w = waiting.get(m.id as number);
  if (!w) return;
  waiting.delete(m.id as number);
  window.clearTimeout(w.timer);
  if (m.ok) w.resolve(m.result);
  else w.reject(new Error(String(m.error ?? "failed")));
});

/** Ask the host to do something for the plugin, and wait for the answer. */
export function hostCall<T>(method: string, params: Record<string, unknown>, timeoutMs = 30000): Promise<T> {
  const id = ++nextId;
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      waiting.delete(id);
      reject(new Error("timed out"));
    }, timeoutMs);
    waiting.set(id, { resolve: resolve as (v: unknown) => void, reject, timer });
    toHost("call", { id, method, params });
  });
}

/** A GET request made by the host app, for servers that don't allow browser requests (CORS). */
export async function hostFetch(url: string, init?: RequestInit): Promise<Response> {
  const headers: Record<string, string> = {};
  new Headers(init?.headers).forEach((v, k) => (headers[k] = v));
  const r = await hostCall<{ status: number; headers: Record<string, string>; body: string }>("fetch", { url, headers }, 60000);
  const bin = atob(r.body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  // A Response can't carry these statuses with a body.
  const status = r.status >= 200 && r.status <= 599 && ![204, 205, 304].includes(r.status) ? r.status : 200;
  return new Response(bytes, { status, headers: r.headers });
}
