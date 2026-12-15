"use client";
import type { Dispatch, SetStateAction } from 'react';
import type { WorkspaceDocument } from '@vargos/lib/voice';
import type { LiveResource } from '@/lib/spatial/live';
import { definitionFor, relatedResources } from '@/lib/spatial/model';
import type { useVoiceConversation } from '@/lib/use-voice-conversation';
import type { ViewProps } from '@/components/generative-ui/types';
import { WorkspaceBlock } from '@/components/generative-ui';
import { ResourceActions } from '@/components/generative-ui/actions';
import { SavedTranscript } from './saved-transcript';
import { MemorySearch } from './memory-search';
import styles from '@/app/v2/world.module.css';
interface Props {
 selectedResource: LiveResource;
 selectedGroup?: { id: string };
 compareWith: string | null;
 setSelected: Dispatch<SetStateAction<string | null>>;
 setCompareWith: Dispatch<SetStateAction<string | null>>;
 resourceMap: ReadonlyMap<string, LiveResource>;
 query: string;
 setQuery: (query: string) => void;
 searchResults: LiveResource[];
 notebook: WorkspaceDocument | null;
 voice: ReturnType<typeof useVoiceConversation>;
 related: ReturnType<typeof relatedResources>;
 open: (id: string) => void;
 operation: ViewProps['operations'];
 runAction: ViewProps['runAction'];
 refresh: () => void;
}
export function PanelContent({ selectedResource, selectedGroup, compareWith, setSelected, setCompareWith, resourceMap, query, setQuery, searchResults, notebook, voice, related, open, operation, runAction, refresh }: Props) {
const id = selectedResource.id;
return <>
                {!selectedGroup && (
                  <small className={styles.eyebrow}>
                    {selectedResource.status.label}
                  </small>
                )}
                <h1 tabIndex={-1}>
                  {id === "find" && compareWith
                    ? "Choose a comparison"
                    : selectedResource.title}
                </h1>
                {id === "find" && compareWith && (
                  <p className={styles.comparePrompt}>
                    Beside {resourceMap.get(compareWith)?.title}{" "}
                    <button
                      onClick={() => {
                        setSelected(compareWith);
                        setCompareWith(null);
                      }}
                    >
                      Cancel
                    </button>
                  </p>
                )}
                {!selectedGroup &&
                  definitionFor(selectedResource.kind).template ===
                    "instrument" && (
                    <div
                      className={styles.connectionInstrument}
                      data-tone={selectedResource.status.tone}
                    >
                      <span
                        className={styles.instrumentBeacon}
                        aria-hidden="true"
                      />
                      <div>
                        <small>
                          {selectedResource.status.dimension === "runtime"
                            ? "Registration"
                            : selectedResource.status.dimension}
                        </small>
                        <strong>
                          {selectedResource.stale ? "Last known · " : ""}
                          {selectedResource.status.label}
                        </strong>
                      </div>
                      {selectedResource.actions.some(
                        (action) => !action.disabledReason,
                      ) && (
                        <span>
                          {
                            selectedResource.actions.filter(
                              (action) => !action.disabledReason,
                            ).length
                          }{" "}
                          available actions
                        </span>
                      )}
                    </div>
                  )}
                {selectedResource.stale && (
                  <p role="status">
                    Last known state · source unavailable.{" "}
                    <button onClick={refresh}>Retry</button>
                  </p>
                )}
                <ResourceActions resource={selectedResource} operations={operation} runAction={runAction} />
                {id === "find" && (
                  <>
                    <input
                      className={styles.findInput}
                      aria-label="Find objects"
                      placeholder="Conversation, channel, service…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    {!searchResults.length && (
                      <p role="status">
                        No matching objects. Try a channel name or conversation
                        date.
                      </p>
                    )}
                    <div className={styles.related}>
                      {searchResults.map((resource) => (
                        <button
                          key={resource.id}
                          onClick={() => open(resource.id)}
                        >
                          <span>
                            <strong>{resource.title}</strong>
                            <small>
                              {resource.stale
                                ? "Last known state"
                                : resource.status.label}
                            </small>
                          </span>
                          <span>↗</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {id === "notebook" && notebook && (
                  <div className={styles.notebook}>
                    <small>Generated content · resource cards show current state</small>
                    {notebook.blocks.map((block, index) => <WorkspaceBlock key={index} block={block} submitText={voice.submitText} connected={voice.active} resources={resourceMap} operations={operation} runAction={runAction} />)}
                  </div>
                )}
                {selectedResource.id === "voice" ? (
                  <>
                    <div
                      className={styles.thread}
                      role="log"
                      aria-label="Conversation transcript"
                    >
                      {!voice.messages.length && (
                        <p>
                          Your words, spoken replies and agent progress appear
                          here.
                        </p>
                      )}
                      {voice.messages.map((message, index) => (
                        <article key={index} data-role={message.role}>
                          <small>
                            {message.role === "Progress"
                              ? "AGENT PROGRESS"
                              : message.role}
                          </small>
                          <p>{message.text}</p>
                        </article>
                      ))}
                    </div>
                  </>
                ) : !selectedGroup ? (
                  <p>{selectedResource.summary}</p>
                ) : null}
                {id === "voice-context" && (
                  <div className={styles.contextExplanation}>
                    <p>
                      {voice.usage
                        ? "These are the input and output tokens reported for the latest response. They are not the current context size or a running total."
                        : voice.active
                          ? "Usage will appear when the voice backend reports it after a response."
                          : "Start a voice conversation to receive response usage."}
                    </p>
                    <p>History retention and compaction use the speech backend’s defaults.</p>
                  </div>
                )}
                {selectedResource.facts && (
                  <details
                    className={styles.metadata}
                    open={selectedResource.kind !== "session"}
                  >
                    <summary>
                      {selectedResource.kind === "session"
                        ? "Session information"
                        : id === "voice-context"
                          ? "Reported token usage"
                          : "Connection and details"}
                    </summary>
                    <dl className={styles.facts}>
                      {selectedResource.facts.map((fact) => (
                        <div key={fact.label}>
                          <dt>{fact.label}</dt>
                          <dd>{fact.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
                {selectedResource.transcriptPath && (
                  <SavedTranscript path={selectedResource.transcriptPath} />
                )}
                {(selectedResource.kind === "memory-index" ||
                  selectedResource.id === "knowledge") && <MemorySearch />}
                {selectedResource.id.startsWith("activity:") && (
                  <div className={styles.execution}>
                    <ol
                      className={styles.executionSteps}
                      aria-label="Execution state"
                    >
                      <li data-reached="true">Started</li>
                      <li
                        data-reached={
                          selectedResource.status.value === "running"
                        }
                      >
                        {voice.active ? "Running" : "Last observed"}
                      </li>
                      <li
                        data-reached={
                          selectedResource.status.value === "completed" ||
                          selectedResource.status.value === "failed"
                        }
                      >
                        {selectedResource.status.value === "failed"
                          ? "Failed"
                          : "Completed"}
                      </li>
                    </ol>
                    <span>{selectedResource.status.label}</span>
                    <p>
                      {selectedResource.status.value === "running"
                        ? voice.active
                          ? "Work is in progress. Stopping speech does not cancel this work."
                          : "The call ended while this work was running. Its current state is unknown."
                        : selectedResource.status.value === "failed"
                          ? "The operation reported a failure. Open its conversation for the available explanation."
                          : "The operation reported completion. Open its conversation for the available response."}
                    </p>
                  </div>
                )}
                {!!related.length && (
                  <div
                    className={`${styles.related} ${selectedGroup ? styles.collectionList : ""}`}
                  >
                    {!selectedGroup && <small>Related</small>}
                    {related.map((link, index) => {
                      const target = resourceMap.get(link.resourceId);
                      return (
                        target && (
                          <button
                            className={
                              styles[definitionFor(target.kind).family]
                            }
                            data-tone={target.status.tone}
                            key={`${link.resourceId}:${index}`}
                            onClick={() => open(target.id)}
                          >
                            {selectedGroup && (
                              <i
                                className={styles.nodeGlyph}
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              <strong>{target.title}</strong>
                              <small>
                                {selectedGroup
                                  ? `${target.stale ? "Last known · " : ""}${target.status.label}`
                                  : `${link.label} · ${target.status.label}`}
                              </small>
                            </span>
                            <span>↗</span>
                          </button>
                        )
                      );
                    })}
                  </div>
                )}
                {selectedGroup && !related.length && (
                  <p className={styles.empty}>
                    Nothing here yet.{" "}
                    {selectedGroup.id === "work"
                      ? "Ask Vargos to use a tool or investigate something; activity will appear as it happens."
                      : "Connected resources appear here when available."}
                  </p>
                )}
                {selectedResource.kind === "service" && (
                  <p className={styles.empty}>
                    Loaded state reports registration in the runtime. It does
                    not measure service health.
                  </p>
                )}
</>;
}
