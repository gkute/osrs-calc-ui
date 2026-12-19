import { RenderMode, ServerRoute } from '@angular/ssr';
import { calculatorSlugs } from './core/data/skills';

export const serverRoutes: ServerRoute[] = [
  {
    path: 'skills/:skill',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => calculatorSlugs.map((skill) => ({ skill })),
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender,
  },
];
