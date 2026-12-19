import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'chevron-right'
  | 'chevron-down'
  | 'check'
  | 'close'
  | 'menu'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'sparkle'
  | 'arrow-up'
  | 'arrow-down'
  | 'sort'
  | 'lock'
  | 'search'
  | 'alert'
  | 'info'
  | 'external';

/** Decorative inline SVG icons (stroke style, inherit the text colour). Pair with visible text or an aria-label on the control. */
@Component({
  selector: 'app-icon',
  templateUrl: './icon.html',
  styleUrl: './icon.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icon {
  readonly name = input.required<IconName>();
}
