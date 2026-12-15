import type { WorkspaceDocument } from '@vargos/lib/voice';
import type { LiveResource } from '@/lib/spatial/live';
import type { ResourceAction } from '@/lib/spatial/model';

export interface ViewProps {
  submitText: (text: string) => Promise<void>;
  connected: boolean;
  block: WorkspaceDocument['blocks'][number];
  resources: ReadonlyMap<string, LiveResource>;
  operations: Record<string, { busy: boolean; message: string; failed?: boolean }>;
  runAction: (resource: LiveResource, action: ResourceAction) => void;
}
