import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { calculatorSlugs } from '../../core/data/skills';
import { skillDisplayName } from '../../core/seo/skill-seo';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  templateUrl: './not-found.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './not-found.scss',
})
export class NotFound {
  readonly calculators = calculatorSlugs.map((slug) => ({ slug, name: skillDisplayName(slug) }));
}
