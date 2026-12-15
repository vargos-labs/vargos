import { z } from 'zod';

/** Outward activity shown by the voice console; arguments and raw results stay private. */
export interface VoiceActivity {
  id: string;
  kind: 'task' | 'tool' | 'skill';
  label: string;
  method?: string;
  state: 'running' | 'completed' | 'failed';
}

export const voiceModelSchema = z.object({
  id: z.string(),
  provider: z.string(),
  contextWindow: z.number().int().positive(),
});
export type VoiceModelInfo = z.infer<typeof voiceModelSchema>;

const formField = { label: z.string().min(1).max(160), required: z.boolean().optional() };
const workspaceFormFieldSchema = z.discriminatedUnion('type', [
  z.object({ ...formField, type: z.enum(['text', 'textarea', 'number', 'checkbox']) }),
  z.object({ ...formField, type: z.literal('select'), options: z.array(z.string().min(1).max(160)).min(1).max(30) }),
]);

export const workspaceDocumentSchema = z.object({
  title: z.string().min(1).max(160),
  blocks: z.array(z.discriminatedUnion('type', [
    z.object({ type: z.literal('form'), title: z.string().min(1).max(160), fields: z.array(workspaceFormFieldSchema).min(1).max(10) }),
    z.object({ type: z.literal('table'), columns: z.array(z.string().max(100)).min(1).max(12), rows: z.array(z.array(z.string().max(2000)).max(12)).max(100) }),
    z.object({ type: z.literal('metrics'), items: z.array(z.object({ label: z.string().max(100), value: z.string().max(100), detail: z.string().max(300).optional() })).max(12) }),
    z.object({ type: z.literal('progress'), label: z.string().max(160), value: z.number().nonnegative(), max: z.number().positive() }),
    z.object({ type: z.literal('timeline'), items: z.array(z.object({ title: z.string().max(160), time: z.string().max(100).optional(), detail: z.string().max(2000).optional() })).max(50) }),
    z.object({ type: z.literal('checklist'), items: z.array(z.object({ label: z.string().max(500), checked: z.boolean() })).max(50) }),
    z.object({ type: z.literal('code'), code: z.string().max(12000), language: z.string().max(40).optional() }),
    z.object({ type: z.literal('disclosure'), title: z.string().max(160), text: z.string().max(6000) }),
    z.object({ type: z.literal('callout'), tone: z.enum(['info', 'success', 'warning']), title: z.string().max(160), text: z.string().max(3000) }),
    z.object({ type: z.literal('links'), items: z.array(z.object({ label: z.string().max(160), url: z.string().url().max(2000).regex(/^https?:\/\//i, 'Only HTTP(S) links are supported') })).max(30) }),
    z.object({ type: z.literal('bars'), items: z.array(z.object({ label: z.string().max(160), value: z.number().nonnegative() })).min(1).max(30), unit: z.string().max(40).optional() }),
    z.object({ type: z.literal('resource'), target: z.string().min(1).max(200).describe('Exact existing resource ID from find. Uses its live data and existing BUS actions.'), view: z.string().max(80).optional().describe('Optional resource view name returned by find; defaults to resource.') }),
    z.object({ type: z.literal('text'), text: z.string().max(6000) }),
    z.object({ type: z.literal('list'), items: z.array(z.string().max(1000)).max(50) }),
    z.object({ type: z.literal('facts'), items: z.array(z.object({ label: z.string().max(160), value: z.string().max(2000) })).max(50) }),
  ])).min(1).max(20),
});
export type WorkspaceDocument = z.infer<typeof workspaceDocumentSchema>;

/** Presentation-only commands; service mutations continue through canonical bus tools. */
export const workspaceCommandSchema = z.object({
  action: z.enum(['find', 'open', 'back', 'pin', 'compare', 'move', 'present']),
  document: workspaceDocumentSchema.optional().describe('Required for present: compose a readable notebook from actual tool results or user-provided text. Never invent operational state. Text, lists and facts are snapshots; resource blocks use current data and existing controls.'),
  target: z.string().max(200).optional().describe('Exact resource ID from find; omit to use the selected object.'),
  query: z.string().max(200).optional().describe('Search resource title, summary, kind or ID when action is find. Sessions and conversations are equivalent search terms.'),
  offset: z.number().int().nonnegative().optional().describe('For find, use the returned nextOffset to retrieve more matches.'),
  position: z.enum(['left', 'right', 'center']).optional(),
});
export type WorkspaceCommand = z.infer<typeof workspaceCommandSchema>;
export const workspaceResultSchema = z.object({
  type: z.literal('voice.workspace.result'),
  callId: z.string().max(200),
  result: z.string().max(16000),
});

/** Typed user input shares the existing speech conversation transport. */
export const voiceInputSchema = z.object({
  type: z.literal('voice.input'), id: z.string().min(1).max(100), text: z.string().trim().min(1).max(16000),
});
