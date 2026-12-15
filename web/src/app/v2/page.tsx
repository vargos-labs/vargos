"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { flushSync } from "react-dom";
import {
  Mic,
  MicOff,
  PhoneOff,
  X,
  Radio,
  Pin,
  Search,
  LocateFixed,
  CircleGauge,
  Sparkles,
  Check,
  TriangleAlert,
} from "lucide-react";
import type { WorkspaceCommand, WorkspaceDocument } from "@vargos/lib/voice";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SpatialReactor } from "@/components/spatial/reactor";
import { useVoiceConversation } from "@/lib/use-voice-conversation";
import { useResourceActions } from "@/components/workspace/use-resource-actions";
import {
  definitionFor,
  relatedResources,
  type NavigationFrame,
} from "@/lib/spatial/model";
import type { LiveResource } from "@/lib/spatial/live";
import styles from "./world.module.css";
import { workspaceViews, workspaceResourceViews } from "@/components/generative-ui";
import { clusters, useWorkspaceResources } from "@/components/workspace/use-workspace-resources";
import { PanelToolbar } from "@/components/workspace/panel-toolbar";
import { PanelContent } from "@/components/workspace/panel-content";

import { pinchCamera, type Camera, type Point } from "@/lib/spatial/gestures";
type Visit = NavigationFrame & { camera: Camera };
const home: Camera = { x: 0, y: 0, zoom: 1 };
export default function SpatialWorld() {
  const [panelOrigin, setPanelOrigin] = useState<Point | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 641px) and (min-height: 501px)");
    const sync = () => {
      setActivityOpen(media.matches);
      setMobile(!media.matches);
    };
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("resize", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);
  const voice = useVoiceConversation(controlWorkspace);
  const [quiet, setQuiet] = useState(false);
  const [reactorFocused, setReactorFocused] = useState(false);
  const [completion, setCompletion] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const activityStates = useRef(new Map<string, string>());
  useEffect(() => {
    for (const item of voice.activities) {
      if (
        item.state === "completed" &&
        activityStates.current.get(item.id) === "running"
      ) {
        setCompletion({ id: item.id, label: item.label });
      }
    }
    activityStates.current = new Map(
      voice.activities.map((item) => [item.id, item.state]),
    );
    if (!voice.activities.length) setCompletion(null);
  }, [voice.activities]);
  useEffect(() => {
    if (!completion) return;
    const timer = setTimeout(() => setCompletion(null), 4500);
    return () => clearTimeout(timer);
  }, [completion]);
  const [pinned, setPinned] = useState<string[]>([]);
  const [compareWith, setCompareWith] = useState<string | null>(null);
  const [comparison, setComparison] = useState<
    readonly [string, string] | null
  >(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const panelScroll = useRef(new Map<string, number>());
  const [panelPositions, setPanelPositions] = useState<Record<string, Point>>(
    {},
  );
  const [query, setQuery] = useState("");
  const [layoutReady, setLayoutReady] = useState(false);
  const transcriptRef = useRef<HTMLElement>(null);
  const followTranscript = useRef(true);
  const [notebook, setDocument] = useState<WorkspaceDocument | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [history, setHistory] = useState<Visit[]>([]);
  const [camera, setCamera] = useState<Camera>(home);
  const [gesturing, setGesturing] = useState(false);
  const cameraRef = useRef(camera);
  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);
  const pointers = useRef(new Map<number, Point>());
  const pinch = useRef<{
    distance: number;
    midpoint: Point;
    camera: Camera;
  } | null>(null);
  const ignoreClickUntil = useRef(0);
  const [wheel, setWheel] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);
  const [time, setTime] = useState("");
  const viewport = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const scrollRestore = useRef(0);
  const drag = useRef<{
    x: number;
    y: number;
    camera: Camera;
    moved: boolean;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  useEffect(() => {
    if (followTranscript.current && transcriptRef.current)
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
  }, [voice.messages]);
  const { live, resourceMap, relationships } = useWorkspaceResources(voice, notebook);
  const { operation, confirmation, setConfirmation, runAction } = useResourceActions(open, live.refresh, () => setWheel(null));
  const running = voice.activities.filter(
    (item) => item.state === "running",
  ).length;
  const visibleActivities = voice.activities.filter(
    (item) => item.state === "running" || item.state === "failed",
  );
  const showInstruments =
    voice.active || voice.activities.length > 0 || voice.usage !== null;
  const elapsed = `${Math.floor(voice.seconds / 60)
    .toString()
    .padStart(2, "0")}:${(voice.seconds % 60).toString().padStart(2, "0")}`;
  const displayStatus = voice.paused
    ? "Audio paused"
    : voice.muted && voice.status === "Listening"
      ? "Microphone muted"
      : voice.status;
  function pin(id: string) {
    if (comparison?.includes(id)) setComparison(null);
    setPinned((items) =>
      items.includes(id) ? items.filter((item) => item !== id) : [...items, id],
    );
    setWheel(null);
  }
  function controlWorkspace(command: WorkspaceCommand) {
    if (command.action === "present") {
      if (!command.document) return { error: "A document is required." };
      for (const block of command.document.blocks) {
        if (block.type !== "resource") continue;
        if (!resourceMap.has(block.target)) return { error: `Unknown resource: ${block.target}. Use find first.` };
        if (block.view && !workspaceResourceViews.includes(block.view))
          return { error: `Unsupported resource view: ${block.view}.` };
      }
      setDocument(command.document);
      setSelected("notebook");
      setComparison(null);
      return { status: "applied", id: "notebook", title: command.document.title };
    }
    const id = command.target ?? selected;
    if (command.action === "find") {
      const normalize = (text: string) => text.toLowerCase().replace(/\b(sessions?|conversations?)\b/g, "conversation");
      const query = normalize(command.query ?? "").trim();
      const matches = [...resourceMap.values()].filter((resource) =>
        normalize(`${resource.id} ${resource.kind} ${resource.title} ${resource.summary}`).includes(query),
      );
      const describe = (resource: LiveResource) => ({
        id: resource.id,
        title: resource.title,
        kind: resource.kind,
        summary: resource.summary.slice(0, 160),
        group: definitionFor(resource.kind).group,
        actions: resource.actions.map(action => ({ id: action.id, label: action.label, disabledReason: action.disabledReason })),
      });
      const offset = command.offset ?? 0;
      const objects = matches.slice(offset, offset + 20).map(describe);
      return {
        selected,
        selection: selected && resourceMap.has(selected) ? describe(resourceMap.get(selected)!) : null,
        objects,
        views: workspaceResourceViews,
        blocks: workspaceViews,
        total: matches.length,
        nextOffset: offset + objects.length < matches.length ? offset + objects.length : null,
      };
    }
    if (command.action === "back") {
      back();
      return { status: "applied" };
    }
    if (!id || !resourceMap.has(id))
      return { error: "Find and select an existing object first." };
    if (command.action === "compare") {
      if (!selected || selected === id)
        return {
          error:
            "Open a different object first, then compare with this target.",
        };
      setComparison([selected, id]);
      setPinned((items) => [...new Set([...items, selected, id])]);
    }
    if (command.action === "pin")
      setPinned((items) => [...new Set([...items, id])]);
    if (command.action === "move") {
      if (!command.position) return { error: "Choose left, right or center." };
      const width = Math.min(window.innerWidth * 0.43, 680);
      setPanelPositions((items) => ({
        ...items,
        [id]: {
          x:
            window.innerWidth <= 640
              ? 8
              : command.position === "left"
                ? 24
                : command.position === "right"
                  ? window.innerWidth - width - 24
                  : (window.innerWidth - width) / 2,
          y: Math.min(180, window.innerHeight * 0.2),
        },
      }));
    }
    open(id);
    return { status: "applied", id, title: resourceMap.get(id)?.title };
  }
  function transitionWorkspace(update: () => void) {
    if (
      quiet ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !document.startViewTransition
    ) {
      update();
      return;
    }
    const transition = document.startViewTransition(() => flushSync(update));
    void transition.ready.catch(() => {});
  }
  function open(id: string, element?: HTMLElement) {
    transitionWorkspace(() => openResource(id, element));
  }
  function openResource(id: string, element?: HTMLElement) {
    if (!resourceMap.has(id)) return;
    if (element) {
      origin.current = element;
      const rect = element.getBoundingClientRect();
      setPanelOrigin({
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
      });
    } else setPanelOrigin(null);
    if (window.matchMedia("(max-width: 640px)").matches) setActivityOpen(false);
    setExpanded(null);
    if (
      compareWith &&
      id !== compareWith &&
      resourceMap.get(id)?.kind !== "collection"
    ) {
      setComparison([compareWith, id]);
      setPinned((items) => [...new Set([...items, compareWith, id])]);
      setCompareWith(null);
    }
    if (selected && selected !== id && !(selected === "find" && compareWith))
      setHistory((h) => [
        ...h,
        {
          resourceId: selected,
          mode: "inspect",
          scrollTop: surface.current?.scrollTop ?? 0,
          camera,
        },
      ]);
    scrollRestore.current = panelScroll.current.get(id) ?? 0;
    setSelected(id);
    setWheel(null);
  }
  function back() {
    transitionWorkspace(returnToPrevious);
  }
  function returnToPrevious() {
    if (expanded) {
      setExpanded(null);
      return;
    }
    if (compareWith) {
      setSelected(compareWith);
      setCompareWith(null);
      return;
    }
    if (wheel) {
      setWheel(null);
      origin.current?.focus();
      return;
    }
    const previous = history.at(-1);
    setHistory((h) => h.slice(0, -1));
    setSelected(previous?.resourceId ?? null);
    setCamera(previous?.camera ?? home);
    scrollRestore.current = previous?.scrollTop ?? 0;
    if (!previous) origin.current?.focus();
  }
  function reset() {
    setSelected(null);
    setExpanded(null);
    setCompareWith(null);
    setHistory([]);
    setWheel(null);
    setCamera(home);
    origin.current?.focus();
  }
  function showMenu(id: string, x: number, y: number, element: HTMLElement) {
    origin.current = element;
    setWheel({
      id,
      x: Math.max(135, Math.min(innerWidth - 135, x)),
      y: Math.max(145, Math.min(innerHeight - 145, y)),
    });
  }
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("vargos:v2:layout") || "null",
      );
      if (saved?.version === 1) {
        if (Array.isArray(saved.pinned))
          setPinned(
            saved.pinned
              .filter((id: unknown) => typeof id === "string")
              .slice(0, 12),
          );
        if (typeof saved.selected === "string") setSelected(saved.selected);
        if (saved.positions && typeof saved.positions === "object")
          setPanelPositions(
            Object.fromEntries(
              Object.entries(saved.positions)
                .filter((entry): entry is [string, Point] => {
                  const point = entry[1] as Point | null;
                  return (
                    !!point &&
                    Number.isFinite(point.x) &&
                    Number.isFinite(point.y)
                  );
                })
                .map(([id, point]) => [
                  id,
                  {
                    x: Math.max(8, Math.min(innerWidth - 320, point.x)),
                    y: Math.max(80, Math.min(innerHeight - 180, point.y)),
                  },
                ]),
            ),
          );
        if (
          saved.camera &&
          [saved.camera.x, saved.camera.y, saved.camera.zoom].every(
            Number.isFinite,
          )
        )
          setCamera({
            x: Math.max(-innerWidth, Math.min(innerWidth, saved.camera.x)),
            y: Math.max(-innerHeight, Math.min(innerHeight, saved.camera.y)),
            zoom: Math.max(0.55, Math.min(1.8, saved.camera.zoom)),
          });
      }
    } catch {
      /* Private browsing or an old snapshot must not block the workspace. */
    }
    setLayoutReady(true);
  }, []);
  useEffect(() => {
    if (!layoutReady) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          "vargos:v2:layout",
          JSON.stringify({
            version: 1,
            pinned,
            camera,
            selected,
            positions: panelPositions,
          }),
        );
      } catch {
        /* Storage is optional. */
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [pinned, camera, selected, panelPositions, layoutReady]);
  useEffect(() => {
    const tick = () =>
      setTime(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      );
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      clearInterval(timer);
      if (hold.current) clearTimeout(hold.current);
    };
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open("find");
      }
      if (e.key === "Escape") {
        if (confirmation) setConfirmation(null);
        else back();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (selected) {
      surface.current
        ?.querySelector<HTMLElement>("h1")
        ?.focus({ preventScroll: true });
      if (surface.current) surface.current.scrollTop = scrollRestore.current;
    }
  }, [selected]);
  useEffect(() => {
    if (wheel)
      menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [wheel]);
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    function zoom(e: WheelEvent) {
      if ((e.target as HTMLElement).closest("button")) return;
      e.preventDefault();
      setCamera((c) => ({
        ...c,
        zoom: Math.max(0.55, Math.min(1.8, c.zoom - e.deltaY * 0.001)),
      }));
    }
    element.addEventListener("wheel", zoom, { passive: false });
    return () => element.removeEventListener("wheel", zoom);
  }, []);
  const voiceControls = (
    <div
      className={styles.voiceControls}
      role="group"
      aria-label="Voice controls"

    >
      <button
        disabled={!voice.active}
        onClick={voice.toggleMuted}
        aria-label={voice.muted ? "Unmute microphone" : "Mute microphone"}
        aria-pressed={voice.muted}
      >
        {voice.muted ? <MicOff /> : <Mic />}
        <span>{voice.muted ? "Unmute" : "Mute"}</span>
      </button>
      <button
        disabled={!voice.active}
        onClick={voice.stop}
        aria-label="End voice call"
        title="End voice call; background work may continue"
      >
        <PhoneOff />
        <span>End call</span>
      </button>
    </div>
  );
  return (
    <main
      className={`${styles.world} ${quiet ? styles.quiet : ""} ${showInstruments ? styles.voiceWorkspace : ""}`}
      data-focused={!!selected}
      data-conversation={!!voice.messages.length}
      data-pinned={pinned.length > 0}
      data-detail={
        camera.zoom < 0.8 ? "overview" : camera.zoom > 1.2 ? "close" : "normal"
      }
      style={{ "--scene-zoom": camera.zoom } as CSSProperties}
    >
      <header className={styles.masthead}>
        <span>
          VARGOS <b>FIELD / 02</b>
        </span>
        <span
          className={styles.linkStatus}
          title={
            live.resources.find((resource) => resource.id === "gateway")?.status
              .label ?? "Connecting"
          }
          aria-label="Gateway connection"
        >
          <i
            data-online={
              !!live.resources.find(
                (r) =>
                  r.id === "gateway" &&
                  !r.stale &&
                  r.status.value === "connected",
              )
            }
          />
        </span>
        <button
          className={styles.utility}
          onClick={() => open("find")}
          aria-label="Find in workspace"
          title="Find in workspace (Ctrl/⌘ K)"
        >
          <Search size={18} />
        </button>
        <button
          className={styles.utility}
          onClick={() => setCamera(home)}
          aria-label="Recenter world"
          title="Recenter world"
        >
          <LocateFixed size={18} />
        </button>
        <button
          className={styles.utility}
          onClick={() => setQuiet((value) => !value)}
          aria-label="Quiet visuals"
          aria-pressed={quiet}
          title="Reduce ambient motion"
        >
          <Sparkles size={18} />
        </button>
        <time>{time || "--:--:--"}</time>
      </header>
      <div
        ref={viewport}
        className={`${styles.viewport} ${selected ? styles.exploring : ""} ${gesturing ? styles.gesturing : ""}`}
        aria-label="Spatial workspace"
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest("button")) reset();
        }}
        onPointerDown={(e) => {
          if (e.pointerType === "touch") {
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pointers.current.size === 2) {
              const [a, b] = [...pointers.current.values()];
              pinch.current = {
                distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
                midpoint: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
                camera: cameraRef.current,
              };
              if (hold.current) clearTimeout(hold.current);
              ignoreClickUntil.current = performance.now() + 400;
              drag.current = null;
              setGesturing(true);
              for (const id of pointers.current.keys())
                e.currentTarget.setPointerCapture(id);
              e.preventDefault();
              return;
            }
          }
          if ((e.target as HTMLElement).closest("button") || e.button !== 0)
            return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            camera: cameraRef.current,
            moved: false,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (pointers.current.has(e.pointerId))
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pinch.current && pointers.current.size >= 2) {
            const [a, b] = [...pointers.current.values()];
            const bounds = e.currentTarget.getBoundingClientRect();
            const next = pinchCamera(
              pinch.current.camera,
              pinch.current.midpoint,
              { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
              Math.hypot(b.x - a.x, b.y - a.y) / pinch.current.distance,
              {
                x: bounds.left + bounds.width / 2,
                y: bounds.top + bounds.height / 2,
              },
            );
            cameraRef.current = next;
            setCamera(next);
            e.preventDefault();
            return;
          }
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 5) {
            d.moved = true;
            setGesturing(true);
          }
          if (d.moved) {
            const next = {
              ...d.camera,
              x: d.camera.x + dx,
              y: d.camera.y + dy,
            };
            cameraRef.current = next;
            setCamera(next);
          }
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (pinch.current) {
            ignoreClickUntil.current = performance.now() + 400;
            pinch.current = null;
            const remaining = [...pointers.current.values()][0];
            drag.current = remaining
              ? { ...remaining, camera: cameraRef.current, moved: true }
              : null;
            setGesturing(!!remaining);
          } else {
            drag.current = null;
            setGesturing(false);
          }
        }}
        onPointerCancel={() => {
          pointers.current.clear();
          pinch.current = null;
          drag.current = null;
          setGesturing(false);
          if (hold.current) clearTimeout(hold.current);
        }}
      >
        <div
          className={styles.space}
          style={{
            transform: `translate(${camera.x}px,${camera.y}px) scale(${camera.zoom})`,
          }}
        >
          <svg
            className={styles.grid}
            viewBox="0 0 1400 900"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="field-grid"
                width="65"
                height="65"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M65 0H0V65"
                  fill="none"
                  stroke="#59caff"
                  strokeOpacity=".045"
                />
              </pattern>
              <radialGradient id="field-fade">
                <stop stopColor="white" />
                <stop offset="1" stopColor="black" />
              </radialGradient>
              <mask id="field-mask">
                <rect width="1400" height="900" fill="url(#field-fade)" />
              </mask>
            </defs>
            <rect
              width="1400"
              height="900"
              fill="url(#field-grid)"
              mask="url(#field-mask)"
            />
            <ellipse
              cx="700"
              cy="550"
              rx="520"
              ry="180"
              fill="none"
              stroke="#83dfff"
              strokeOpacity=".08"
            />
            <ellipse
              cx="700"
              cy="550"
              rx="410"
              ry="140"
              fill="none"
              stroke="#83dfff"
              strokeOpacity=".04"
            />
          </svg>
          <div
            className={`${styles.core} ${selected === "voice" ? styles.voiceScene : ""}`}
          >
            <button
              className={styles.reactorTarget}
              onPointerEnter={() => setReactorFocused(true)}
              onPointerLeave={() => setReactorFocused(false)}
              onFocus={() => setReactorFocused(true)}
              onBlur={() => setReactorFocused(false)}
              aria-label={
                voice.active ? "Open voice conversation" : "Start conversation"
              }
              onClick={(e) => {
                if (performance.now() < ignoreClickUntil.current) return;
                if (voice.active) open("voice", e.currentTarget);
                else voice.start();
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                showMenu("voice", e.clientX, e.clientY, e.currentTarget);
              }}
            >
              <SpatialReactor
                inputLevel={voice.inputLevel}
                outputLevel={voice.outputLevel}
                active={voice.active}
                paused={voice.paused}
                muted={voice.muted}
                status={voice.status}
                focused={reactorFocused || selected === "voice-context"}
                quiet={quiet || !!selected}

              />
            </button>
            {voice.active && (
              <>
                <div className={styles.coreCaption}>
                  <small role="status">{displayStatus}</small>
                  <span>
                    {elapsed}
                    {!mobile && running
                      ? ` · ${running} running ${running === 1 ? "activity" : "activities"}`
                      : ""}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {voice.active && <div className={styles.callAnchor}>{voiceControls}</div>}
      <aside
        className={styles.activityPanel}
        aria-label="Live background activity"
      >
        <details
          className={styles.activityDrawer}
          open={activityOpen}
          onToggle={(event) => setActivityOpen(event.currentTarget.open)}
        >
          <summary>
            <Radio aria-hidden="true" />
            <span>Context &amp; work</span>
            <strong aria-live="polite">
              {running}
              {voice.activities.some((item) => item.state === "failed")
                ? " · !"
                : completion
                  ? " · ✓"
                  : ""}
            </strong>
          </summary>
          <div className={styles.activityList}>
            <button
              className={styles.contextInstrument}
              onClick={() => {
                if (window.matchMedia("(max-width: 640px)").matches)
                  setActivityOpen(false);
                open("voice-context");
              }}
              onPointerEnter={() => setReactorFocused(true)}
              onPointerLeave={() => setReactorFocused(false)}
              onFocus={() => setReactorFocused(true)}
              onBlur={() => setReactorFocused(false)}
              aria-label="Inspect voice token usage"
              title="Provider-reported input and output tokens for the latest response."
            >
              <CircleGauge aria-hidden="true" />
              <span>
                <strong>Voice usage</strong>
                {voice.usage && (
                  <small>
                    Last response · In{" "}
                    {voice.usage.inputTokens.toLocaleString()} · Out{" "}
                    {voice.usage.outputTokens.toLocaleString()} tokens
                  </small>
                )}
              </span>
            </button>
            {visibleActivities.length === 0 && (
              <p className={styles.activityEmpty}>No background work</p>
            )}
            {visibleActivities.map((item) => (
              <button
                key={item.id}
                className={styles.activityChip}
                data-state={
                  item.state === "failed"
                    ? "failed"
                    : voice.active
                      ? "running"
                      : "unknown"
                }
                onClick={() => {
                  if (window.matchMedia("(max-width: 640px)").matches)
                    setActivityOpen(false);
                  open(`activity:${item.id}`);
                }}
                aria-label={`Inspect ${item.label}`}
              >
                {item.state === "failed" ? (
                  <TriangleAlert size={14} aria-hidden="true" />
                ) : (
                  <span className={styles.activityPulse} aria-hidden="true" />
                )}
                <span>
                  <small>
                    {item.state === "failed" ? "Needs attention · " : ""}
                    {item.kind === "task"
                      ? "Delegated task"
                      : item.kind === "skill"
                        ? "Skill"
                        : "Tool"}
                  </small>
                  {item.label}
                </span>
                <span aria-hidden="true">↗</span>
              </button>
            ))}
            {completion && (
              <button
                className={styles.completionNotice}
                onClick={() => {
                  if (window.matchMedia("(max-width: 640px)").matches)
                    setActivityOpen(false);
                  open(`activity:${completion.id}`);
                }}
              >
                <Check size={14} aria-hidden="true" />
                <span>
                  <small>Completed</small>
                  {completion.label}
                </span>
              </button>
            )}
          </div>
        </details>
      </aside>

      {completion && (
        <button
          className={styles.keepResult}
          onClick={() => {
            const id = `activity:${completion.id}`;
            setPinned((items) => [...new Set([...items, id])]);
            open(id);
            setCompletion(null);
          }}
        >
          <Pin size={14} /> Keep completed work
        </button>
      )}
      {!!voice.messages.length && (
        <section ref={transcriptRef} onScroll={(event) => {
          const element = event.currentTarget;
          followTranscript.current = element.scrollHeight - element.scrollTop - element.clientHeight < 40;
        }} className={`${styles.captions} ${styles.captionVisible}`} aria-label="Recent conversation" tabIndex={0}>
          {voice.messages.map((message, index) => (
            <span key={index}>
              <small>{message.role}</small>
              <span>{message.text}</span>
            </span>
          ))}
        </section>
      )}
      {[...new Set([...pinned, ...(selected ? [selected] : [])])].map(
        (id, panelIndex) => {
          const selectedResource = resourceMap.get(id);
          if (!selectedResource) return null;
          const selectedGroup = clusters.find((group) => group.id === id);
          const related = relatedResources(id, relationships);
          const position = panelPositions[id];
          const foreground = id === selected;
          const comparisonIndex = comparison?.indexOf(id) ?? -1;
          const searchResults =
            id === "find"
              ? [...resourceMap.values()].filter(
                  (resource) =>
                    resource.id !== "find" &&
                    (!compareWith ||
                      (resource.kind !== "collection" &&
                        resource.id !== compareWith)) &&
                    `${resource.title} ${resource.summary}`
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                )
              : [];
          return (
            <section
              key={id}
              className={`${styles.surface} ${styles[definitionFor(selectedResource.kind).family]} ${selectedGroup ? styles.collectionSurface : ""} ${foreground ? styles.foreground : styles.pinnedSurface} ${comparisonIndex >= 0 ? styles.comparisonSurface : ""} ${expanded === id ? styles.expandedSurface : ""}`}
              aria-label={`${selectedResource.title} details`}
              data-template={definitionFor(selectedResource.kind).template}
              data-state={selectedResource.status.value}
              style={
                {
                  "--origin-x": panelOrigin ? `${panelOrigin.x}px` : "50vw",
                  "--origin-y": panelOrigin ? `${panelOrigin.y}px` : "50vh",
                  "--panel-x":
                    comparisonIndex >= 0
                      ? `${comparisonIndex === 0 ? 2 : 51}%`
                      : position
                        ? `${position.x}px`
                        : `${foreground ? 50 : 5 + (panelIndex % 3) * 4}%`,
                  "--panel-y":
                    comparisonIndex >= 0
                      ? "150px"
                      : position
                        ? `${position.y}px`
                        : `${16 + (panelIndex % 3) * 3}%`,
                } as CSSProperties
              }
            >
              <PanelToolbar title={selectedResource.title} mobile={mobile} foreground={foreground} expanded={expanded === id} pinned={pinned.includes(id)}
                onBack={() => foreground ? back() : open(id)} onPin={() => pin(id)}
                onMenu={element => { const rect = element.getBoundingClientRect(); showMenu(id, rect.left + rect.width / 2, rect.bottom, element); }}
                onBeginMove={() => { setComparison(null); setExpanded(null); }}
                onMove={point => setPanelPositions(items => ({ ...items, [id]: point }))}
                onCompare={selectedResource.kind === "collection" ? undefined : () => { setPinned(items => [...new Set([...items, id])]); setCompareWith(id); setQuery(""); open("find"); }}
                onExpand={() => { if (!foreground) open(id); setExpanded(expanded === id ? null : id); }}
                onClose={() => {
                  setPinned(items => items.filter(item => item !== id));
                  if (comparison?.includes(id)) setComparison(null);
                  setExpanded(null);
                  if (id === "find" && compareWith) { setSelected(compareWith); setCompareWith(null); }
                  else if (foreground) { setSelected(null); origin.current?.focus(); }
                }} />
              <div
                ref={foreground ? surface : undefined}
                className={styles.surfaceBody}
                onScroll={(e) =>
                  panelScroll.current.set(id, e.currentTarget.scrollTop)
                }
                key={selectedResource.id}
              >
                <PanelContent selectedResource={selectedResource} selectedGroup={selectedGroup} compareWith={compareWith} setSelected={setSelected} setCompareWith={setCompareWith} resourceMap={resourceMap} query={query} setQuery={setQuery} searchResults={searchResults} notebook={notebook} voice={voice} related={related} open={open} operation={operation} runAction={runAction} refresh={live.refresh} />
              </div>
            </section>
          );
        },
      )}
      {!!pinned.length && (
        <nav className={styles.pins} aria-label="Pinned panels">
          {comparison && (
            <button
              onClick={() => setComparison(null)}
              aria-label="End comparison"
            >
              End comparison
            </button>
          )}
          {pinned.map((id) => (
            <button
              key={id}
              onClick={() =>
                resourceMap.has(id)
                  ? open(id)
                  : setPinned((items) => items.filter((item) => item !== id))
              }
              aria-pressed={selected === id}
            >
              {resourceMap.get(id)?.title ?? "Unavailable panel · remove"}
            </button>
          ))}
        </nav>
      )}
      {confirmation && (
        <Dialog open onOpenChange={(open) => { if (!open) setConfirmation(null); }}>
          <DialogContent
            className={styles.confirmation}
            title={confirmation.resource.title}
            description={confirmation.action.command === "method" ? confirmation.action.confirmation : undefined}
          >
            <button autoFocus onClick={() => setConfirmation(null)}>
              Cancel
            </button>
            <button
              onClick={() =>
                void runAction(confirmation.resource, confirmation.action, true)
              }
            >
              {confirmation.action.label}
            </button>
          </DialogContent>
        </Dialog>
      )}
      {(voice.error || live.error) && (
        <div className={styles.alert} role="alert">
          {voice.error || live.error}
          {live.error && <button onClick={live.refresh}>Retry sources</button>}
        </div>
      )}
      {wheel && (
        <div
          className={styles.menuBackdrop}
          onClick={() => {
            setWheel(null);
            origin.current?.focus();
          }}
        >
          <div
            ref={menuRef}
            className={styles.wheel}
            role="dialog"
            aria-modal="true"
            aria-label="Resource actions"
            style={{ left: wheel.x, top: wheel.y }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              const buttons = Array.from(
                e.currentTarget.querySelectorAll("button"),
              );
              const directions: Record<string, number> = {
                ArrowUp: 0,
                ArrowRight: 1,
                ArrowDown: 2,
                ArrowLeft: 3,
              };
              if (e.key in directions) {
                e.preventDefault();
                buttons[directions[e.key]]?.focus();
              }
              if (e.key === "Tab") {
                e.preventDefault();
                const index = buttons.indexOf(
                  document.activeElement as HTMLButtonElement,
                );
                buttons[(index + (e.shiftKey ? 3 : 1)) % 4]?.focus();
              }
            }}
          >
            <span>{resourceMap.get(wheel.id)?.title}</span>
            <button onClick={() => open(wheel.id)}>Open ↑</button>
            <button onClick={() => pin(wheel.id)}>
              {pinned.includes(wheel.id) ? "Unpin" : "Keep open"} →
            </button>
            <button
              onClick={() => {
                setWheel(null);
                origin.current?.focus();
              }}
            >
              Dismiss ↓
            </button>
            <button
              onClick={() => {
                const resource = resourceMap.get(wheel.id);
                const action = resource?.actions[0];
                if (resource && action) {
                  open(resource.id);
                  void runAction(resource, action);
                } else {
                  setCamera(home);
                  setWheel(null);
                }
              }}
              disabled={
                !!resourceMap.get(wheel.id)?.actions[0]?.disabledReason ||
                resourceMap.get(wheel.id)?.stale
              }
            >
              ← {resourceMap.get(wheel.id)?.actions[0]?.label ?? "Recenter"}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
