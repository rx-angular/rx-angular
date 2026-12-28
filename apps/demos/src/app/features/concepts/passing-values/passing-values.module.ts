import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ROUTES } from './passing-values.routes';

@NgModule({
  imports: [RouterModule.forChild(ROUTES)],
})
export class PassingValuesModule {}
