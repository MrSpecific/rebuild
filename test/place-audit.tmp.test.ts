import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { allAreas } from '../src/world/world';
it('exports area descriptions for the feature audit', () => {
 writeFileSync('/tmp/rebuild-place-audit.json', JSON.stringify(allAreas()));
});
