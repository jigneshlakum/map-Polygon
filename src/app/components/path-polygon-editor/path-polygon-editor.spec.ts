import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PathPolygonEditor } from './path-polygon-editor';

describe('PathPolygonEditor', () => {
  let component: PathPolygonEditor;
  let fixture: ComponentFixture<PathPolygonEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PathPolygonEditor]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PathPolygonEditor);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
