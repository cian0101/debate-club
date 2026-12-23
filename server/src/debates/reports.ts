import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { ReportReason } from '@shared';

export interface Report {
  at: string;
  reason: ReportReason;
  topicId: string;
  reporterCountry: string;
  reportedCountry: string;
  /** Lets repeat offenders be spotted. Not linked to an IP address or anything outside the app. */
  reportedSession: string;
  messages: { author: 'reporter' | 'reported'; text: string }[];
}

export type ReportSink = (report: Report) => Promise<void>;

/** The only place conversation text is ever written to disk. */
export function fileReportSink(file: string): ReportSink {
  return async (report) => {
    await mkdir(path.dirname(file), { recursive: true });
    await appendFile(file, JSON.stringify(report) + '\n', 'utf8');
    // Only that one exists, so that the host's log shows there is something to read.
    console.log(`Report saved: ${report.reason}`);
  };
}
