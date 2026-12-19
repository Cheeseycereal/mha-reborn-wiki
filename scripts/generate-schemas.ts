/** Writes JSON Schemas (schemas/<collection>.schema.json) from the zod schemas, for editors and for AI maintainers. */
import fs from 'node:fs';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { COLLECTION_NAMES } from '../src/lib/collections';
import { SCHEMAS } from '../src/schemas/registry';

fs.mkdirSync('schemas', { recursive: true });
for (const name of COLLECTION_NAMES) {
  const schema = zodToJsonSchema(SCHEMAS[name] as any, { name, $refStrategy: 'none', effectStrategy: 'input', target: 'jsonSchema7' });
  fs.writeFileSync(`schemas/${name}.schema.json`, JSON.stringify(schema, null, 2) + '\n');
}
console.log(`Wrote ${COLLECTION_NAMES.length} schemas to schemas/`);
