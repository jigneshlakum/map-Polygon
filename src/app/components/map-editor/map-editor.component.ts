import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { GoogleEarthMapComponent } from '../google-earth-map/google-earth-map.component';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { MapService } from '../../services/map.service';
import { MapsService, MapData, MapDataWithShapes } from '../../services/maps.service';
import { Subscription } from 'rxjs';

declare var google: any;

@Component({
  selector: 'app-map-editor',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule,
    GoogleEarthMapComponent,
    SidebarComponent
  ],
  templateUrl: './map-editor.component.html',
  styleUrl: './map-editor.component.css'
})
export class MapEditorComponent implements OnInit, OnDestroy {
  @ViewChild('mapComponent', { static: false }) mapComponent!: GoogleEarthMapComponent;
  @ViewChild('sidebar', { static: false }) sidebar!: SidebarComponent;

  mapId: string | null = null;
  isEditMode = false;
  drawnShapes: any[] = [];
  selectedShapeInfo: any = null;
  currentMapData: MapData | MapDataWithShapes | null = null;
  private shapesSubscription?: Subscription;
  private selectedShapeSubscription?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private mapService: MapService,
    private mapsService: MapsService
  ) {}

  ngOnInit(): void {
    this.mapId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.mapId;
    
    // Load existing map data if in edit mode
    if (this.isEditMode && this.mapId) {
      const mapData = this.mapsService.getMapById(this.mapId);
      if (mapData) {
        this.currentMapData = mapData;
        console.log('Loading map for editing:', mapData);
        // Map data will be loaded by GoogleEarthMapComponent via @Input
      } else {
        console.warn('Map not found for ID:', this.mapId);
        this.router.navigate(['/']); // Redirect if map not found
      }
    }
    
    // Subscribe to selected shape changes to update sidebar
    this.selectedShapeSubscription = this.mapService.selectedShape$.subscribe(shape => {
      if (shape) {
        this.updateSelectedShapeInfo(shape);
      } else {
        this.selectedShapeInfo = null;
      }
    });
  }

  ngOnDestroy(): void {
    if (this.shapesSubscription) {
      this.shapesSubscription.unsubscribe();
    }
    if (this.selectedShapeSubscription) {
      this.selectedShapeSubscription.unsubscribe();
    }
  }

  onBack(): void {
    this.router.navigate(['/']);
  }

  onSearchLocation(location: string): void {
    this.mapService.searchLocation(location);
  }

  onShapeSelected(shapeData: any): void {
    // Handle shape selection/deletion from sidebar
    if (shapeData && shapeData.action === 'delete') {
      // Delete the shape
      if (this.mapComponent && this.mapComponent.drawingTool) {
        this.mapComponent.drawingTool.removeShape(shapeData.shape);
      }
    } else {
      console.log('Shape selected from sidebar:', shapeData);
    }
  }


  onDrawnShapesChanged(shapes: any[]): void {
    // Update drawn shapes for sidebar
    this.drawnShapes = shapes;
  }

  private updateSelectedShapeInfo(shape: any): void {
    if (!shape || typeof google === 'undefined' || !google.maps) {
      return;
    }

    try {
      let path;
      const coordinates: any[] = [];
      
      if (shape instanceof google.maps.Polygon) {
        path = shape.getPaths().getAt(0);
      } else if (shape instanceof google.maps.Polyline) {
        path = shape.getPath();
      } else {
        return;
      }
      
      if (path && path.getArray) {
        const points = path.getArray();
        points.forEach((point: any) => {
          coordinates.push({
            lat: point.lat(),
            lng: point.lng()
          });
        });
      }

      let area = 0;
      let perimeter = 0;
      let length = 0;

      if (shape instanceof google.maps.Polygon) {
        if (coordinates.length > 2) {
          area = google.maps.geometry.spherical.computeArea(path);
          perimeter = this.calculatePerimeter(path);
        }
        this.selectedShapeInfo = {
          type: 'polygon',
          area: area,
          areaFormatted: this.formatArea(area),
          perimeter: perimeter,
          perimeterFormatted: this.formatDistance(perimeter),
          coordinates: coordinates,
          centerLat: this.calculateCenterLat(coordinates),
          centerLng: this.calculateCenterLng(coordinates)
        };
      } else if (shape instanceof google.maps.Polyline) {
        if (coordinates.length > 1) {
          length = google.maps.geometry.spherical.computeLength(path);
        }
        this.selectedShapeInfo = {
          type: 'polyline',
          length: length,
          lengthFormatted: this.formatDistance(length),
          coordinates: coordinates,
          centerLat: this.calculateCenterLat(coordinates),
          centerLng: this.calculateCenterLng(coordinates)
        };
      }
    } catch (error) {
      console.error('Error updating shape info:', error);
    }
  }

  private calculatePerimeter(path: any): number {
    if (!path || !path.getArray) {
      return 0;
    }
    const points = path.getArray();
    if (points.length < 2) {
      return 0;
    }
    let perimeter = 0;
    for (let i = 0; i < points.length; i++) {
      const current = points[i];
      const next = points[(i + 1) % points.length];
      perimeter += google.maps.geometry.spherical.computeDistanceBetween(current, next);
    }
    return perimeter;
  }

  private calculateCenterLat(coordinates: any[]): number {
    if (!coordinates || coordinates.length === 0) return 0;
    const sum = coordinates.reduce((acc, coord) => acc + coord.lat, 0);
    return sum / coordinates.length;
  }

  private calculateCenterLng(coordinates: any[]): number {
    if (!coordinates || coordinates.length === 0) return 0;
    const sum = coordinates.reduce((acc, coord) => acc + coord.lng, 0);
    return sum / coordinates.length;
  }

  private formatArea(areaInSquareMeters: number): string {
    if (areaInSquareMeters < 10000) {
      return `${areaInSquareMeters.toFixed(2)} m²`;
    } else {
      const km2 = areaInSquareMeters / 1000000;
      return `${km2.toFixed(2)} km²`;
    }
  }

  private formatDistance(distanceInMeters: number): string {
    if (distanceInMeters < 1000) {
      return `${distanceInMeters.toFixed(2)} m`;
    } else {
      const km = distanceInMeters / 1000;
      return `${km.toFixed(2)} km`;
    }
  }

  onPathPolygonClick(): void {
    // Path/Polygon button click is handled by sidebar component
    // This method can be used for additional logic if needed
  }

  onResetShape(): void {
    if (this.mapComponent) {
      this.mapComponent.onShapeReset();
    }
  }
}

