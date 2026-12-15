"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import styles from "@/app/v2/world.module.css";
import type { TranscriptEvent } from "@/lib/types";
function textContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content))
    return content
      .map((block) =>
        block &&
        typeof block === "object" &&
        "text" in block &&
        typeof block.text === "string"
          ? block.text
          : "",
      )
      .filter(Boolean)
      .join("\n");
  return "";
}
export function SavedTranscript({ path }: { path: string }) {
  const [events, setEvents] = useState<TranscriptEvent[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [includeTools, setIncludeTools] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let disposed = false;
    setLoading(true);
    setError("");
    void api
      .transcript(path)
      .then((data) => {
        if (!disposed) setEvents(data.events);
      })
      .catch(() => {
        if (!disposed) setError("Unable to load this transcript.");
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });
    return () => {
      disposed = true;
    };
  }, [path, retry]);
  const messages = events.filter(
    (event) =>
      event.kind === "message" &&
      (includeTools || event.role === "user" || event.role === "assistant") &&
      (!query ||
        textContent(event.content).toLowerCase().includes(query.toLowerCase())),
  );
  return (
    <div className={styles.thread} aria-busy={loading}>
      <div className={styles.threadTools}>
        <input
          aria-label="Find in conversation"
          placeholder="Find in this conversation…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label>
          <input
            type="checkbox"
            checked={includeTools}
            onChange={(e) => setIncludeTools(e.target.checked)}
          />{" "}
          Tool messages
        </label>
      </div>
      {loading && <p>Reading session…</p>}
      {error && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => setRetry((value) => value + 1)}>Retry</button>
        </p>
      )}
      {!loading && !error && !messages.length && (
        <p>
          {query
            ? "No messages match this search."
            : "No conversation messages yet."}
        </p>
      )}
      {!loading && !error && (
        <small>
          {messages.length} messages{query ? " matching" : ""}
        </small>
      )}
      {!loading &&
        !error &&
        messages.map(
          (event, index) =>
            event.kind === "message" && (
              <article key={index} data-role={event.role}>
                <small>
                  {event.role} ·{" "}
                  {event.at ? new Date(event.at).toLocaleTimeString() : ""}
                </small>
                <p>
                  {textContent(event.content) ||
                    "Tool or structured event · no outward text"}
                </p>
              </article>
            ),
        )}
    </div>
  );
}
