import { useMemo } from 'react';
import type { WorkspaceDocument } from '@vargos/lib/voice';
import type { useVoiceConversation } from '@/lib/use-voice-conversation';
import { useSpatialResources, type LiveResource } from '@/lib/spatial/live';
import { definitions, type Relationship } from '@/lib/spatial/model';
export const clusters = [
  {
    id: "conversations",
    title: "Conversations",
    x: 32,
    y: 24,
  },
  {
    id: "work",
    title: "Activity",
    x: 77,
    y: 24,
  },
  { id: "connections", title: "Channels", x: 83, y: 67 },
  { id: "knowledge", title: "Memory", x: 25, y: 75 },
  {
    id: "runtime",
    title: "Runtime",
    x: 12,
    y: 49,
  },
  {
    id: "abilities",
    title: "Connected tools",
    x: 85,
    y: 47,
  },
].map((group) => ({
  ...group,
  kinds: Object.entries(definitions)
    .filter(([, definition]) => definition.group === group.id)
    .map(([kind]) => kind),
}));
export function useWorkspaceResources(voice: ReturnType<typeof useVoiceConversation>, notebook: WorkspaceDocument | null) {
  const live = useSpatialResources();
  const resourceMap = useMemo(() => {
    const map = new Map<string, LiveResource>(
      live.resources.map((r) => [r.id, r]),
    );
    map.set("find", {
      id: "find",
      kind: "collection",
      title: "Find in workspace",
      summary: "",
      status: {
        dimension: "availability",
        value: "available",
        label: "",
        tone: "neutral",
      },
      actions: [],
    });
    map.set("voice-context", {
      id: "voice-context",
      kind: "context",
      title: "Voice usage",
      summary:
        "Input and output tokens reported for the latest response.",
      status: {
        dimension: "availability",
        value: voice.usage ? "available" : "unknown",
        label: voice.usage ? "Last response" : "No response usage yet",
        tone: "neutral",
      },
      actions: [],
      facts: voice.usage
        ? [
            {
              label: "Input tokens",
              value: voice.usage.inputTokens.toLocaleString(),
            },
            {
              label: "Output tokens",
              value: voice.usage.outputTokens.toLocaleString(),
            },
          ]
        : undefined,
    });
    map.set("voice", {
      id: "voice",
      kind: "voice",
      title: "Voice conversation",
      summary: voice.sessionKey || "Your conversation starts here",
      status: {
        dimension: "session",
        value: voice.active ? "running" : "idle",
        label: voice.status,
        tone: "neutral",
      },
      actions: [],
    });
    for (const item of voice.activities)
      map.set(`activity:${item.id}`, {
        id: `activity:${item.id}`,
        kind:
          item.kind === "tool"
            ? "tool-call"
            : item.kind === "task"
              ? "task"
              : "tool-call",
        title: item.label,
        summary:
          item.kind === "task"
            ? "Delegated agent task"
            : item.kind === "skill"
              ? "Skill usage"
              : "Tool execution",
        status: {
          dimension: "execution",
          value: item.state,
          label:
            item.state === "running" && !voice.active
              ? "Last seen running"
              : item.state,
          tone:
            item.state === "failed"
              ? "attention"
              : item.state === "running"
                ? "active"
                : "neutral",
        },
        actions: [],
      });
    for (const group of clusters) {
      const members = [...map.values()].filter((r) =>
        group.kinds.includes(r.kind),
      );
      map.set(group.id, {
        id: group.id,
        kind: "collection",
        title: group.title,
        summary:
          !live.updatedAt && group.id !== "work"
            ? "Reading live state…"
            : `${members.length} ${group.id === "work" ? (members.length === 1 ? "activity" : "activities") : group.id === "conversations" ? "conversations" : group.id === "connections" ? "channels" : group.id === "runtime" ? "runtime components" : group.id === "knowledge" ? "memory indexes" : "tool connections"}`,
        status: {
          dimension: "availability",
          value: "available",
          label: `${members.length} in this field`,
          tone: "neutral",
        },
        actions: [],
      });
    }
    if (notebook) map.set("notebook", {
      id: "notebook", kind: "document", title: notebook.title, summary: "",
      status: { dimension: "availability", value: "available", label: "Snapshot", tone: "neutral" },
      actions: [],
    });
    return map;
  }, [
    notebook,
    live.resources,
    live.updatedAt,
    voice.activities,
    voice.sessionKey,
    voice.status,
    voice.active,
    voice.usage,
  ]);
  const relationships = useMemo(() => {
    const links: Relationship[] = [
      ...live.relationships,
      {
        from: "voice",
        to: "voice-context",
        label: "response usage",
        inverseLabel: "voice conversation",
      },
    ];
    for (const group of clusters)
      for (const r of resourceMap.values())
        if (group.kinds.includes(r.kind))
          links.push({
            from: group.id,
            to: r.id,
            label: "contains",
            inverseLabel: "in collection",
          });
    for (const item of voice.activities) {
      const serviceId = item.method
        ? `service:${item.method.split(".")[0]}`
        : undefined;
      if (serviceId && resourceMap.has(serviceId))
        links.push({
          from: `activity:${item.id}`,
          to: serviceId,
          label: "uses service",
          inverseLabel: "used by",
        });
      links.push({
        from: "voice",
        to: `activity:${item.id}`,
        label: item.kind === "task" ? "delegated" : "used",
        inverseLabel: "from voice conversation",
      });
    }
    return links;
  }, [resourceMap, live.relationships, voice.activities]);
  return { live, resourceMap, relationships };
}
