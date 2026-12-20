import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dataUpdatedDate } from '../../../core/data/site-nav';
import { calculatorSlugs } from '../../../core/data/skills';
import { GE_TAX_FLAT, GE_TAX_RATE, GE_TAX_THRESHOLD } from '../../../core/pricing/ge-tax';
import { MAX_VIRTUAL_LEVEL, MAX_XP } from '../../../core/xp/xp-table';
import { siteConfig } from '../../../core/seo/site.config';
import { Breadcrumbs, Crumb } from '../../../shared/components/breadcrumbs/breadcrumbs';

@Component({
  selector: 'app-faq',
  imports: [DecimalPipe, RouterLink, Breadcrumbs],
  templateUrl: './faq.html',
  host: { class: 'container page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Faq {
  readonly crumbs: Crumb[] = [
    { label: 'Home', path: '/' },
    { label: 'FAQ', path: '/faq' },
  ];

  readonly calculatorCount = calculatorSlugs.length;
  readonly maxLevel = MAX_VIRTUAL_LEVEL;
  readonly maxXp = MAX_XP;
  readonly taxPercent = GE_TAX_RATE * 100;
  readonly taxThreshold = GE_TAX_THRESHOLD;
  readonly taxFlat = GE_TAX_FLAT;
  readonly dataUpdated = dataUpdatedDate;
  readonly issuesUrl = siteConfig.issuesUrl;
}
