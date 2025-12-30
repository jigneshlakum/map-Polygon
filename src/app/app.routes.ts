import { Routes } from '@angular/router';
import { MapsListComponent } from './components/maps-list/maps-list.component';
import { MapEditorComponent } from './components/map-editor/map-editor.component';

export const routes: Routes = [
  {
    path: '',
    component: MapsListComponent,
    title: 'Maps List'
  },
  {
    path: 'map-editor',
    component: MapEditorComponent,
    title: 'Create New Map'
  },
  {
    path: 'map-editor/:id',
    component: MapEditorComponent,
    title: 'Edit Map'
  },
  {
    path: '**',
    redirectTo: '',
    pathMatch: 'full'
  }
];
