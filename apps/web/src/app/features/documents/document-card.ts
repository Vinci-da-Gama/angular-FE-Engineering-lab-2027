import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LegalDocument } from './document.model';

@Component({
  selector: 'app-document-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  templateUrl: './document-card.html',
  styleUrl: './document-card.scss',
})
export class DocumentCard {
  readonly document = input.required<LegalDocument>();

  readonly badgeClass = computed(() => `badge badge--${this.document().status.toLowerCase()}`);

  /**
   * DatePipe parses a bare 'YYYY-MM-DD' string as *local* midnight, which then
   * shifts by the local offset when formatted in UTC. Build the Date in UTC
   * explicitly so server and browser always render the same day.
   */
  readonly dateValue = computed<Date | string>(() => {
    const raw = this.document().date;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (!match) {
      return raw;
    }
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  });
}
