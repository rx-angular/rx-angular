import { isPlatformServer } from '@angular/common';
import {
  DestroyRef,
  Directive,
  inject,
  OnInit,
  PLATFORM_ID,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { RxStrategyProvider } from '@rx-angular/cdk/render-strategies';

/**
 * The control for the demo: `*rxHydrate` without the pending task.
 *
 * It queues its view on the scheduler the same way, but nothing keeps the
 * application unstable in the meantime. Angular reports stability, deletes the
 * server-rendered DOM that nobody claimed, and the view is rendered again from
 * scratch when its task runs.
 */
@Directive({ selector: '[appLateView]' })
export class LateViewDirective implements OnInit {
  private readonly strategyProvider = inject(RxStrategyProvider);
  private readonly templateRef = inject(TemplateRef);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isServer = isPlatformServer(inject(PLATFORM_ID));

  ngOnInit(): void {
    if (this.isServer) {
      this.render();
      return;
    }
    const subscription = this.strategyProvider
      .schedule(() => this.render(), { strategy: 'normal' })
      .subscribe();
    this.destroyRef.onDestroy(() => subscription.unsubscribe());
  }

  private render(): void {
    this.viewContainerRef.createEmbeddedView(this.templateRef).detectChanges();
  }
}
