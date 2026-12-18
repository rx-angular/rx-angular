import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ROUTES } from './nested-vs-injected.routes';

@NgModule({
  imports: [RouterModule.forChild(ROUTES)],
})
export class NestedVsInjectedModule {}
