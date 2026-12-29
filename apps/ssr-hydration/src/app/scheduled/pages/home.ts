import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="home">
      <p>
        Every page renders the same catalog on the server. They differ in how
        the browser hydrates it. Open one with a full page load and watch the
        panel in the corner: a rail gets a green edge once Angular owns it.
      </p>
      <p>
        <code>?rails=30&amp;products=20</code> sets the size of the catalog. The
        README of the app describes the pages and their options.
      </p>
    </div>
  `,
})
export class HomePageComponent {}
