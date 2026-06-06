export interface Exercise {
  readonly exerciseId: string;
  readonly name: string;
  readonly aliases: readonly string[];
  readonly movementPatterns: readonly string[];
  readonly equipment: readonly string[];
  readonly bodyRegions: readonly string[];
  readonly difficulty: string;
  readonly coachingCues: readonly string[];
  readonly commonMistakes: readonly string[];
  readonly media: ExerciseMedia;
  readonly variations: readonly string[];
  readonly usedInPhases?: readonly string[];
  readonly usageCount?: number;
  readonly firstSeenPhase?: string;
}

export interface ExerciseMedia {
  readonly imageUrls: readonly string[];
  readonly gifUrls: readonly string[];
  readonly videoUrls: readonly string[];
}