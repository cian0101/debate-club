import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DECENT_TURNS, GOOD_TURNS } from './pacing.ts';

export interface QuestionStat {
  played: number;
  turns: number;
  duds: number;
  good: number;
}

/**
 * How well each question does, in total. Nothing about who was debating, where they were from or
 * what they said. Kept in a file so that it adds up across restarts.
 */
export class QuestionStats {
  private readonly stats: Map<string, QuestionStat>;
  private changed = false;

  constructor(private readonly file: string | null) {
    this.stats = new Map(Object.entries(file ? readStats(file) : {}));
  }

  record(topicId: string, turns: number): void {
    const stat = this.stats.get(topicId) ?? { played: 0, turns: 0, duds: 0, good: 0 };
    stat.played += 1;
    stat.turns += turns;
    if (turns < DECENT_TURNS) stat.duds += 1;
    if (turns >= GOOD_TURNS) stat.good += 1;
    this.stats.set(topicId, stat);
    this.changed = true;
  }

  get(topicId: string): QuestionStat | undefined {
    return this.stats.get(topicId);
  }

  save(): void {
    if (!this.file || !this.changed) return;
    try {
      mkdirSync(path.dirname(this.file), { recursive: true });
      // Swapped in whole, so that a crash cannot leave half a file.
      writeFileSync(`${this.file}.tmp`, JSON.stringify(Object.fromEntries(this.stats), null, 2) + '\n');
      renameSync(`${this.file}.tmp`, this.file);
      this.changed = false;
    } catch (error) {
      console.error('Could not save question stats:', error);
    }
  }
}

export function readStats(file: string): Record<string, QuestionStat> {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Record<string, QuestionStat>;
  } catch {
    return {}; // none yet
  }
}
