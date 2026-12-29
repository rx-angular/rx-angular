import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { RxStrategyNames } from '@rx-angular/cdk/render-strategies';
import { RxFor } from '@rx-angular/template/for';
import { RxIf } from '@rx-angular/template/if';
import { RxLet } from '@rx-angular/template/let';
import {
  RxVirtualView,
  RxVirtualViewContent,
  RxVirtualViewObserver,
  RxVirtualViewPlaceholder,
} from '@rx-angular/template/virtual-view';
import { of } from 'rxjs';
import { injectDemoParams, Rail } from '../catalog';
import { RailComponent } from '../rail.component';

@Component({
  selector: 'app-deferred-rails',
  imports: [
    RailComponent,
    RxFor,
    RxIf,
    RxLet,
    RxVirtualView,
    RxVirtualViewContent,
    RxVirtualViewObserver,
    RxVirtualViewPlaceholder,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (directive()) {
      @case ('none') {
        @for (rail of rails(); track rail.id) {
          <app-rail [rail]="rail" />
        }
      }
      @case ('rxLet') {
        <ng-container *rxLet="rails; let list; strategy: strategy()">
          @for (rail of list; track rail.id) {
            <app-rail [rail]="rail" />
          }
        </ng-container>
      }
      @case ('rxIf') {
        @for (rail of rails(); track rail.id) {
          <app-rail *rxIf="visible$; strategy: strategy()" [rail]="rail" />
        }
      }
      @case ('rxVirtualView') {
        <div rxVirtualViewObserver [root]="null">
          @for (rail of rails(); track rail.id) {
            <div
              class="virtual-rail"
              rxVirtualView
              [contentStrategy]="strategy()"
            >
              <app-rail *rxVirtualViewContent [rail]="rail" />
              <div
                class="virtual-rail__placeholder"
                *rxVirtualViewPlaceholder
              ></div>
            </div>
          }
        </div>
      }
      @default {
        <app-rail
          *rxFor="let rail of rails(); trackBy: 'id'; strategy: strategy()"
          [rail]="rail"
        />
      }
    }
  `,
})
export class DeferredRailsComponent {
  readonly rails = input.required<Rail[]>();
  readonly directive = input.required<string>();
  readonly strategy = input.required<RxStrategyNames<string>>();
  protected readonly visible$ = of(true);
}

/**
 * The template directives inside of a `@defer (hydrate …)` block. The block
 * hydrates when its trigger fires, which can be long after the application was
 * stable for the first time.
 */
@Component({
  selector: 'app-in-defer-page',
  imports: [DeferredRailsComponent, RailComponent, RxFor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (trigger) {
      @case ('immediate') {
        @defer (hydrate on immediate) {
          <app-deferred-rails
            [rails]="rails"
            [directive]="directive"
            [strategy]="strategy"
          />
        }
      }
      @case ('idle') {
        @defer (hydrate on idle) {
          <app-deferred-rails
            [rails]="rails"
            [directive]="directive"
            [strategy]="strategy"
          />
        }
      }
      @case ('viewport') {
        @defer (hydrate on viewport) {
          <app-deferred-rails
            [rails]="rails"
            [directive]="directive"
            [strategy]="strategy"
          />
        }
      }
      @case ('interaction') {
        @defer (hydrate on interaction) {
          <app-deferred-rails
            [rails]="rails"
            [directive]="directive"
            [strategy]="strategy"
          />
        }
      }
      @case ('direct') {
        @defer (hydrate on timer(1000)) {
          <app-rail
            *rxFor="let rail of rails; trackBy: 'id'; strategy: strategy"
            [rail]="rail"
          />
        }
      }
      @case ('mixed') {
        <section
          *rxFor="
            let rail of rails;
            let index = index;
            trackBy: 'id';
            strategy: strategy
          "
        >
          @if (index % 3 === 0) {
            @defer (hydrate on immediate) {
              <app-deferred-rails
                [rails]="[rail]"
                [directive]="directive"
                [strategy]="strategy"
              />
            }
          } @else if (index % 3 === 1) {
            @defer (hydrate on timer(1000)) {
              <app-deferred-rails
                [rails]="[rail]"
                [directive]="directive"
                [strategy]="strategy"
              />
            }
          } @else {
            @defer (hydrate on timer(1005)) {
              <app-deferred-rails
                [rails]="[rail]"
                [directive]="directive"
                [strategy]="strategy"
              />
            }
          }
        </section>
      }
      @default {
        @defer (hydrate on timer(1000)) {
          <app-deferred-rails
            [rails]="rails"
            [directive]="directive"
            [strategy]="strategy"
          />
        }
      }
    }
  `,
})
export class InDeferPageComponent {
  private readonly params = injectDemoParams();
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly rails = this.params.rails;
  protected readonly strategy = this.params.strategy;
  protected readonly trigger = this.query.get('trigger') ?? 'late';
  protected readonly directive = this.query.get('directive') ?? 'rxFor';
}
