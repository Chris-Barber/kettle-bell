import { Routes } from '@angular/router';

export const routes: Routes = [
	{
		path: '',
		title: 'Programme Overview',
		loadComponent: () => import('./features/programmes/programme-overview.page').then((m) => m.ProgrammeOverviewPageComponent)
	},
	{
		path: 'phases',
		title: 'Phase List',
		loadComponent: () => import('./features/phases/phase-list.page').then((m) => m.PhaseListPageComponent)
	},
	{
		path: 'phases/:phaseId/weeks/:weekNumber',
		title: 'Week View',
		loadComponent: () => import('./features/weeks/week-view.page').then((m) => m.WeekViewPageComponent)
	},
	{
		path: 'phases/:phaseId/weeks/:weekNumber/days/:dayId',
		title: 'Day Detail',
		loadComponent: () => import('./features/days/day-detail.page').then((m) => m.DayDetailPageComponent)
	},
	{
		path: 'phases/:phaseId/weeks/:weekNumber/days/:dayId/steps',
		title: 'Step Preview',
		loadComponent: () => import('./features/step-preview/step-preview.page').then((m) => m.StepPreviewPageComponent)
	},
	{
		path: 'phases/:phaseId/weeks/:weekNumber/days/:dayId/workout',
		title: 'Workout Player',
		loadComponent: () => import('./features/workout-player/workout-player.page').then((m) => m.WorkoutPlayerPageComponent)
	},
	{
		path: '**',
		redirectTo: ''
	}
];
