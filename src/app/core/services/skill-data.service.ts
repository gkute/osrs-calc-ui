import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { EMPTY, Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SkillAction, FarmingPatches, OutfitDefinition, PrayerBonus } from '../models/osrs.models';
import { SkillSnapshotStore } from './skill-snapshot.store';

/**
 * Static skill tables are served from the committed snapshots (loaded by the route resolver
 * into {@link SkillSnapshotStore}) so they are available synchronously, including during
 * prerendering. Skill names are accepted in any casing.
 */
@Injectable({ providedIn: 'root' })
export class SkillDataService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(SkillSnapshotStore);
  private readonly base = environment.apiBaseUrl;

  getSkillNames(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/skills`);
  }

  getExperienceTable(): Observable<Record<number, number>> {
    return this.http.get<Record<number, number>>(`${this.base}/skills/experience-table`);
  }

  getActions(skill: string): Observable<SkillAction[]> {
    return of(this.store.get(skill)?.actions ?? []);
  }

  getSkillQuests(skill: string): Observable<string[]> {
    return of(this.store.get(skill)?.quests ?? []);
  }

  getFarmingPatches(): Observable<FarmingPatches> {
    const patches = this.store.get('farming')?.farmingPatches;
    return patches ? of(patches) : EMPTY;
  }

  /** Completes without emitting when the skill has no outfit (consumers dereference `pieces`). */
  getSkillOutfit(skill: string): Observable<OutfitDefinition> {
    const outfit = this.store.get(skill)?.outfit;
    return outfit ? of(outfit) : EMPTY;
  }

  getPrayerBonuses(): Observable<PrayerBonus[]> {
    return of(this.store.get('prayer')?.prayerBonuses ?? []);
  }
}
