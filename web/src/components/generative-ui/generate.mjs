import { readdir, readFile, writeFile } from 'node:fs/promises';
const directory = new URL('./views/', import.meta.url);
const names = (await readdir(directory)).filter(name => /^[a-z][a-z0-9-]*\.tsx$/.test(name)).map(name => name.slice(0, -4)).sort();
const output = `// Generated from views/*.tsx by generate.mjs. Do not edit.\nimport type { ComponentType } from 'react';\nimport type { ViewProps } from './types';\n${names.map((name, i) => `import * as Module${i} from './views/${name}';`).join('\n')}\nexport const views: Record<string, ComponentType<ViewProps>> = {\n${names.map((name, i) => `  '${name}': Module${i}.default,`).join('\n')}\n};\n`;
const catalog = `export const resourceViews = [${names.map((name, i) => `('resourceView' in Module${i} && Module${i}.resourceView === true) ? '${name}' : null`).join(', ')}].filter((name): name is string => name !== null);\n`;
const target = new URL('./registry.ts', import.meta.url);
if (await readFile(target, 'utf8').catch(() => '') !== output + catalog) await writeFile(target, output + catalog);
