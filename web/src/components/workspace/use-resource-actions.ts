import { useState } from 'react';
import { api } from '@/lib/api';
import type { ResourceAction } from '@/lib/spatial/model';
import type { LiveResource } from '@/lib/spatial/live';

/** Shared execution and confirmation state for detail panels and generated cards. */
export function useResourceActions(navigate: (id: string) => void, refresh: () => void, closeMenu: () => void) {
  const [operation, setOperation] = useState<
    Record<string, { busy: boolean; message: string; failed?: boolean }>
  >({});
  const [confirmation, setConfirmation] = useState<{
    resource: LiveResource;
    action: ResourceAction;
  } | null>(null);
  async function runAction(
    resource: LiveResource,
    action: ResourceAction,
    confirmed = false,
  ) {
    if (action.disabledReason || resource.stale || operation[resource.id]?.busy)
      return;
    if (action.command === "navigate") {
      navigate(action.resourceId);
      return;
    }
    if (action.confirmation && !confirmed) {
      setConfirmation({ resource, action });
      closeMenu();
      return;
    }
    setConfirmation(null);
    closeMenu();
    setOperation((items) => ({
      ...items,
      [resource.id]: { busy: true, message: `${action.label}…` },
    }));
    try {
      const response = await api.rpc(action.method, action.params ?? {});
      if (!response.ok) throw new Error(response.error || "Request failed");
      setOperation((items) => ({
        ...items,
        [resource.id]: {
          busy: false,
          message: `${action.label} completed.`,
        },
      }));
      refresh();
    } catch (error) {
      setOperation((items) => ({
        ...items,
        [resource.id]: {
          busy: false,
          failed: true,
          message:
            error instanceof Error
              ? error.message
              : "Request failed. Inspect state before retrying.",
        },
      }));
    }
  }
  return { operation, confirmation, setConfirmation, runAction };
}
