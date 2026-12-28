import {
  Directive,
  inject,
  Input,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';

interface RemountContext<T> {
  $implicit: T;
}

/**
 * Re-creates its content whenever the key changes, so a demo can start over
 * from fresh components: `<ng-container *rxaRemount="generation(); let gen">`.
 *
 * It replaces `@for (gen of [generation()]; track gen)`, which does the same but
 * makes Angular warn about re-creating the whole collection (NG0956).
 */
@Directive({ selector: '[rxaRemount]', standalone: true })
export class RemountDirective<T> {
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly template =
    inject<TemplateRef<RemountContext<T>>>(TemplateRef);
  private mounted = false;
  private key?: T;

  @Input({ required: true }) set rxaRemount(key: T) {
    if (this.mounted && Object.is(key, this.key)) {
      return;
    }
    this.key = key;
    this.mounted = true;
    this.viewContainer.clear();
    this.viewContainer.createEmbeddedView(this.template, { $implicit: key });
  }

  static ngTemplateContextGuard<T>(
    _dir: RemountDirective<T>,
    ctx: unknown,
  ): ctx is RemountContext<T> {
    return true;
  }
}
