import { BaseSequencer, type TestSpecification } from "vitest/node";

/** Start whole-world scans early, including tiny partition files with no timing cache yet. */
export class WorldTestSequencer extends BaseSequencer {
  async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    const ordered = await super.sort(files);
    const worldScan = (file: TestSpecification) => /[/\\](?:playtest(?:-part-\d+)?|storylines|affordances)\.test\.ts$/.test(file.moduleId);
    return ordered.sort((a, b) => Number(worldScan(b)) - Number(worldScan(a)));
  }
}
