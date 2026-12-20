import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import {
  calculatorLinks,
  dataGeneratedAt,
  dataUpdatedDate,
  guides,
  siteLinks,
} from '../../../core/data/site-nav';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  readonly calculators = calculatorLinks;
  readonly guides = guides;
  readonly siteLinks = siteLinks;
  readonly version = environment.version;
  readonly dataUpdated = dataUpdatedDate;
  readonly dataUpdatedIso = dataGeneratedAt;
}
