import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ROUTES } from './projected-views.routes';

@NgModule({
  imports: [RouterModule.forChild(ROUTES)],
})
export class ProjectedViewsModule {}
