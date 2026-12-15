/**
 * 004 — remove bundled skills retired from `.templates/agent/skills/`.
 *
 * The bundle shipped the full generic engineering-workflow library (spec → plan → implement →
 * verify → review → ship, plus Next.js/React pattern packs). It was trimmed to the three
 * cross-cutting skills that must exist before any repo does: `skill-creator`, `using-agent-skills`
 * (the router), and `token-capture`. Project-flavoured skills now live in the repos that own them
 * (`<cwd>/skills/`, `<cwd>/.pi/skills/`) instead of being seeded globally.
 *
 * Seeding is copy-missing, so copies already on disk would linger forever — this deletes them once.
 * Each name below was a *bundled* skill, never user-authored, so deleting the whole directory is
 * intentional; any other skill under `agent/skills/` is left untouched.
 */

import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import type { Migration } from '../lib/migrate.js';

/** Bundled skills retired from the template bundle — never re-seeded, safe to delete everywhere. */
const RETIRED_BUNDLED_SKILLS = [
  'api-and-interface-design',
  'browser-testing-with-devtools',
  'ci-cd-and-automation',
  'code-review-and-quality',
  'code-simplification',
  'constraint-driven-development',
  'context-engineering',
  'debugging-and-error-recovery',
  'deprecation-and-migration',
  'documentation-and-adrs',
  'doubt-driven-development',
  'frontend-design',
  'frontend-ui-engineering',
  'git-workflow-and-versioning',
  'hallmark',
  'humanizer',
  'idea-refine',
  'incremental-implementation',
  'interview-me',
  'mcp-builder',
  'next-dev-loop',
  'nextjs-anti-patterns',
  'nextjs-server-client-components',
  'observability-and-instrumentation',
  'performance-optimization',
  'planning-and-task-breakdown',
  'security-and-hardening',
  'shipping-and-launch',
  'slack',
  'source-driven-development',
  'spec-driven-development',
  'systematic-debugging',
  'test-driven-development',
  'vercel-composition-patterns',
  'vercel-react-best-practices',
  'webapp-testing',
  'writing-plans',
];

const migration: Migration = {
  id: '004-prune-bundled-skills',
  description: 'Remove bundled skills retired from the template bundle (engineering-workflow library)',
  async run({ paths, log }) {
    for (const name of RETIRED_BUNDLED_SKILLS) {
      const dir = path.join(paths.agentDir, 'skills', name);
      if (!existsSync(dir)) continue;
      await rm(dir, { recursive: true, force: true });
      log.info(`removed retired bundled skill ${name}`);
    }
  },
};

export default migration;