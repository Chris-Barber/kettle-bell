import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Exercise } from '../models/exercise.models';

@Injectable({ providedIn: 'root' })
export class ExerciseDataService {
  private readonly httpClient = inject(HttpClient);

  async loadExercises(): Promise<readonly Exercise[]> {
    return firstValueFrom(this.httpClient.get<readonly Exercise[]>('/data/exercises/exercises.json'));
  }
}