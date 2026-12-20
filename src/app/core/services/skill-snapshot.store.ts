import { Injectable } from '@angular/core';
import { SkillSnapshot } from '../models/osrs.models';

/** Holds the snapshots loaded by the route resolver so data is available synchronously. */
@Injectable({ providedIn: 'root' })
export class SkillSnapshotStore {
  private readonly snapshots = new Map<string, SkillSnapshot>();

  set(snapshot: SkillSnapshot): void {
    this.snapshots.set(snapshot.skill.toLowerCase(), snapshot);
  }

  get(skill: string): SkillSnapshot | undefined {
    return this.snapshots.get(skill.toLowerCase());
  }

  has(skill: string): boolean {
    return this.snapshots.has(skill.toLowerCase());
  }
}
