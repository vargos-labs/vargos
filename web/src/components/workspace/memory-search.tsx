"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import styles from "@/app/v2/world.module.css";
export function MemorySearch() {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hits, setHits] = useState<
    { citation: string; content: string; score: number }[] | null
  >(null);
  async function search() {
    if (!query.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.rpc("memory.search", {
        query: query.trim(),
        maxResults: 8,
      });
      if (!result.ok) throw Error(result.error ?? "Search failed");
      setHits((result.result ?? []) as typeof hits);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form
        className={styles.search}
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <input
          aria-label="Search memory"
          placeholder="Find a thought, decision, or memory…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button disabled={busy || !query.trim()}>
          {busy ? "Searching…" : "Explore ↗"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {hits?.length === 0 && <p>No matching memories.</p>}
      {hits?.map((hit, i) => (
        <article className={styles.memory} key={i}>
          <small>{hit.citation}</small>
          <details className={styles.passage}>
            <summary>
              {hit.content.slice(0, 160)}
              {hit.content.length > 160 ? "…" : ""}
              <span>Read passage</span>
            </summary>
            <p>{hit.content}</p>
          </details>
        </article>
      ))}
    </>
  );
}

