import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="home">
      <p>
        Every page below renders the same catalog on the server. They differ in
        how the browser hydrates it. Open one with a full page load and watch
        the panel in the corner: a rail gets a green edge once Angular owns it.
      </p>
      <dl>
        <dt><a routerLink="/chunked/baseline">Baseline</a></dt>
        <dd>Plain Angular. The whole page hydrates in one task.</dd>

        <dt><a routerLink="/chunked/defer">Defer</a></dt>
        <dd>
          A <code>*rxFor</code> list with a
          <code>&#64;defer (hydrate …)</code> block in every item.
        </dd>

        <dt><a routerLink="/chunked/in-defer">In defer</a></dt>
        <dd>
          The directives inside of a <code>&#64;defer (hydrate …)</code> block
          that hydrates after the page was stable.
          <code>?directive=rxFor</code>, <code>rxLet</code>,
          <code>rxIf</code> or <code>rxVirtualView</code> picks the directive,
          <code>?trigger=late</code>, <code>immediate</code>, <code>idle</code>,
          <code>viewport</code>, <code>interaction</code> or
          <code>mixed</code> the block.
        </dd>

        <dt><a routerLink="/chunked/unheld">Unheld (control)</a></dt>
        <dd>
          Views created late without holding stability. Angular deletes the
          server-rendered rails and they are rendered again.
        </dd>

        <dt><a routerLink="/chunked/rx-for">rxFor</a></dt>
        <dd>
          The rails are a <code>*rxFor</code> list. With
          <code>provideChunkedHydration()</code>, every item hydrates as a task.
          Add <code>?strategy=low</code>, <code>idle</code>,
          <code>userBlocking</code> or <code>immediate</code> to change how they
          are queued.
          <a routerLink="/chunked/rx-for-experimental">The same list</a> with
          the experimental reconciler.
        </dd>

        <dt><a routerLink="/chunked/rx-let">rxLet</a></dt>
        <dd>A <code>*rxFor</code> inside of a <code>*rxLet</code>.</dd>

        <dt><a routerLink="/chunked/rx-if">rxIf</a></dt>
        <dd>Every rail behind a <code>*rxIf</code> of its own.</dd>

        <dt><a routerLink="/chunked/signals">Signals</a></dt>
        <dd>
          <code>*rxLet</code> and <code>*rxFor</code> with signals as their
          source.
        </dd>

        <dt><a routerLink="/chunked/virtual-view">Virtual view</a></dt>
        <dd>
          Every rail is a <code>rxVirtualView</code>. Its content is claimed
          first, and replaced by the placeholder once it is out of view.
        </dd>

        <dt><a routerLink="/chunked/unprovided">Unprovided (control)</a></dt>
        <dd>
          The <code>rxLet</code> page without
          <code>provideChunkedHydration()</code>. Angular deletes the
          server-rendered rails and they are rendered again.
        </dd>
      </dl>
      <p>
        <code>?rails=30&amp;products=20</code> sets the size of the catalog, and
        <code>?marker=off</code> hides the green edge, which is what the
        measurements run with.
      </p>
    </div>
  `,
})
export class HomePageComponent {}
