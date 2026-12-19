import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { joinList } from '../../core/content/format';
import { categoriesLine, methodsLine } from '../../core/content/skill-summaries';
import { calculatorSlugs, skills } from '../../core/data/skills';
import { Breadcrumbs, Crumb } from '../../shared/components/breadcrumbs/breadcrumbs';

@Component({
  selector: 'app-skills-index',
  imports: [RouterLink, Breadcrumbs],
  templateUrl: './skills-index.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillsIndex {
  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'Calculators', path: '/skills' },
  ];

  readonly calculatorCount = calculatorSlugs.length;

  readonly calculators = calculatorSlugs.map((slug) => ({
    slug,
    name: skills.find((s) => s.slug === slug)?.name ?? slug,
    methods: methodsLine(slug),
    categories: categoriesLine(slug),
  }));

  /** Hiscore skills with no method list in the data (everything except Overall and the calculators). */
  readonly others = skills.filter((s) => !s.hasCalculator && s.slug !== 'overall');
  readonly othersText = joinList(this.others.map((s) => s.name));
}
