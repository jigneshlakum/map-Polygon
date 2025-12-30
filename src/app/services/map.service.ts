import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class MapService {
  private mapVisibleSubject = new BehaviorSubject<boolean>(false);
  public mapVisible$: Observable<boolean> = this.mapVisibleSubject.asObservable();

  private searchLocationSubject = new BehaviorSubject<string>('');
  public searchLocation$: Observable<string> = this.searchLocationSubject.asObservable();

  private currentLocationSubject = new BehaviorSubject<string>('');
  public currentLocation$: Observable<string> = this.currentLocationSubject.asObservable();

  private pathPolygonModeSubject = new BehaviorSubject<boolean>(false);
  public pathPolygonMode$: Observable<boolean> = this.pathPolygonModeSubject.asObservable();

  private selectedShapeSubject = new BehaviorSubject<any | null>(null);
  public selectedShape$: Observable<any | null> = this.selectedShapeSubject.asObservable();

  constructor() {
    // Show map by default
    this.mapVisibleSubject.next(true);
  }

  showMap(): void {
    this.mapVisibleSubject.next(true);
  }

  hideMap(): void {
    this.mapVisibleSubject.next(false);
  }

  toggleMap(): void {
    this.mapVisibleSubject.next(!this.mapVisibleSubject.value);
  }

  isMapVisible(): boolean {
    return this.mapVisibleSubject.value;
  }

  searchLocation(location: string): void {
    if (location && location.trim()) {
      this.searchLocationSubject.next(location.trim());
      // Show map if not already visible
      if (!this.mapVisibleSubject.value) {
        this.showMap();
      }
    }
  }

  setCurrentLocation(location: string): void {
    this.currentLocationSubject.next(location);
  }

  getCurrentLocation(): string {
    return this.currentLocationSubject.value;
  }

  togglePathPolygonMode(): void {
    this.pathPolygonModeSubject.next(!this.pathPolygonModeSubject.value);
  }

  setPathPolygonMode(active: boolean): void {
    this.pathPolygonModeSubject.next(active);
  }

  isPathPolygonModeActive(): boolean {
    return this.pathPolygonModeSubject.value;
  }

  setSelectedShape(shape: any | null): void {
    this.selectedShapeSubject.next(shape);
  }

  getSelectedShape(): any | null {
    return this.selectedShapeSubject.value;
  }
}

