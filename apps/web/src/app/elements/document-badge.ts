import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  input,
} from '@angular/core';
import { DOCUMENT_STATUSES } from '../features/documents/document.model';

/**
 * Status badge exposed as a custom element. Shadow DOM keeps its styles isolated
 * from the host page; CSS custom properties and `part="badge"` are the intentional
 * theming escape hatches.
 */
@Component({
  selector: 'app-document-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `<span [class]="badgeClass()" part="badge">{{ label() }}</span>`,
  styles: [
    `
      :host {
        display: inline-block;
      }

      span {
        display: inline-block;
        padding: 4px 8px;
        font-family: inherit;
        font-size: 0.75rem;
        font-weight: 600;
        line-height: 1.4;
        border-radius: 999px;
        white-space: nowrap;
      }

      .badge--reviewed {
        color: var(--fb-badge-reviewed-text, #14532d);
        background: var(--fb-badge-reviewed-bg, #dcfce7);
      }

      .badge--pending {
        color: var(--fb-badge-pending-text, #78350f);
        background: var(--fb-badge-pending-bg, #fef3c7);
      }

      .badge--unknown {
        color: var(--fb-badge-unknown-text, #374151);
        background: var(--fb-badge-unknown-bg, #e5e7eb);
      }
    `,
  ],
})
export class DocumentBadge {
  readonly status = input<string | null | undefined>();

  private readonly normalized = computed(() => (this.status() ?? '').trim().toLowerCase());

  /** Trimmed, case-insensitive match; anything else is Unknown. Never throws. */
  readonly label = computed<string>(() => {
    const normalized = this.normalized();
    const match = DOCUMENT_STATUSES.find((value) => value.toLowerCase() === normalized);
    return match ?? 'Unknown';
  });

  readonly badgeClass = computed(() => `badge badge--${this.label().toLowerCase()}`);
}
