import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  RxVirtualViewContent,
  RxVirtualViewPlaceholder,
} from '@rx-angular/template/virtual-view';

export interface Note {
  id: number;
  title: string;
  text: string;
}

/**
 * A note card that brings its own content and placeholder templates. The
 * parent puts `rxVirtualView` on its host element.
 */
@Component({
  selector: 'rxa-vv-note',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxVirtualViewContent, RxVirtualViewPlaceholder],
  template: `
    <div class="note-content" *rxVirtualViewContent>
      <strong>{{ note().title }}</strong>
      <p>{{ note().text }}</p>
    </div>
    <div
      class="note-placeholder"
      aria-hidden="true"
      *rxVirtualViewPlaceholder
    ></div>
  `,
})
export class VirtualItem {
  readonly note = input.required<Note>();
}
