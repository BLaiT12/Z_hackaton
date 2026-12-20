import fs from 'node:fs';
import path from 'node:path';
import type { VeilProofBundle } from '../protocol/bundle.ts';
import { getDataDir } from '../cli/setup.ts';

export interface StoredCaseRecord {
  caseId: string;
  accountIndex: number | null;
  bundle: VeilProofBundle;
  afterPngBase64: string | null;
  zip321Uri: string | null;
  updatedAt: string;
}

export class CaseStore {
  private readonly filePath: string;
  private cases = new Map<string, StoredCaseRecord>();

  constructor(dataDir: string = getDataDir()) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.filePath = path.join(dataDir, 'cases.json');
    this.load();
  }

  private load() {
    if (!fs.existsSync(this.filePath)) return;
    try {
      const arr = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as StoredCaseRecord[];
      for (const item of arr) {
        this.cases.set(item.caseId, item);
      }
    } catch {
      // Corrupt store starts clean rather than crashing
      this.cases = new Map();
    }
  }

  private persist() {
    const tmp = this.filePath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(Array.from(this.cases.values()), null, 2));
    fs.renameSync(tmp, this.filePath);
  }

  list(): StoredCaseRecord[] {
    return Array.from(this.cases.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  }

  get(caseId: string): StoredCaseRecord | undefined {
    return this.cases.get(caseId);
  }

  upsert(record: StoredCaseRecord): StoredCaseRecord {
    this.cases.set(record.caseId, record);
    this.persist();
    return record;
  }

  nextAccountIndex(): number {
    let maxIdx = 0;
    for (const c of this.cases.values()) {
      if (c.accountIndex !== null && c.accountIndex > maxIdx) {
        maxIdx = c.accountIndex;
      }
    }
    return maxIdx + 1;
  }
}
