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
}
