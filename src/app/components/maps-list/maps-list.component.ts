import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MapsService, MapData, MapDataWithShapes } from '../../services/maps.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-maps-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatToolbarModule,
    MatChipsModule,
    MatSnackBarModule
  ],
  templateUrl: './maps-list.component.html',
  styleUrl: './maps-list.component.css'
})
export class MapsListComponent implements OnInit, OnDestroy {
  displayedColumns: string[] = ['name', 'id', 'createdAt', 'actions'];
  maps: MapData[] = [];
  private mapsSubscription?: Subscription;

  constructor(
    private mapsService: MapsService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.mapsSubscription = this.mapsService.maps$.subscribe(maps => {
      // Show all main map entries (MapDataWithShapes with shapes array, or MapData with coordinates)
      // Individual shapes from MapDataWithShapes.shapes array are not shown separately
      this.maps = maps.filter((map: any) => {
        // Show MapDataWithShapes (has 'shapes' array) or MapData (has 'coordinates')
        return (map.shapes && Array.isArray(map.shapes)) || map.coordinates;
      });
    });
  }

  ngOnDestroy(): void {
    if (this.mapsSubscription) {
      this.mapsSubscription.unsubscribe();
    }
  }

  onAddNewMap(): void {
    this.router.navigate(['/map-editor']);
  }

  onEditMap(id: string): void {
    this.router.navigate(['/map-editor', id]);
  }

  onDeleteMap(id: string): void {
    try {
      const deleted = this.mapsService.deleteMap(id);
      if (deleted) {
        // Show success toast
        this.snackBar.open('Polygon deleted successfully!', 'Close', {
          duration: 3000,
          horizontalPosition: 'right',
          verticalPosition: 'top',
          panelClass: ['success-toast']
        });
      } else {
        throw new Error('Polygon not found');
      }
    } catch (error: any) {
      console.error('Error deleting polygon:', error);
      
      // Show error toast
      this.snackBar.open(
        error?.message || 'Failed to delete polygon. Please try again.',
        'Close',
        {
          duration: 4000,
          horizontalPosition: 'right',
          verticalPosition: 'top',
          panelClass: ['error-toast']
        }
      );
    }
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  formatMeasurement(map: MapData | MapDataWithShapes | any): string {
    // If it's MapDataWithShapes, show total shapes count or aggregate measurement
    if (map.shapes && Array.isArray(map.shapes)) {
      return `${map.shapes.length} shape(s)`;
    }

    // For MapData, infer type: polygon if area exists, polyline if length exists, otherwise check shapeType (backward compatibility)
    const isPolygon = map.area !== undefined || (map.shapeType === 'polygon' && !map.length);
    
    if (isPolygon) {
      const area = map.area || 0;
      if (area < 10000) {
        return `${area.toFixed(2)} m²`;
      }
      return `${(area / 1000000).toFixed(2)} km²`;
    } else {
      const length = map.length || 0;
      if (length < 1000) {
        return `${length.toFixed(2)} m`;
      }
      return `${(length / 1000).toFixed(2)} km`;
    }
  }

  getShapeType(map: MapData | MapDataWithShapes | any): string {
    // If it's MapDataWithShapes, return 'multiple'
    if (map.shapes && Array.isArray(map.shapes) && map.shapes.length > 0) {
      return 'multiple';
    }

    // For MapData, infer type: polygon if area exists, polyline if length exists, otherwise check shapeType (backward compatibility)
    const isPolygon = map.area !== undefined || (map.shapeType === 'polygon' && !map.length);
    return isPolygon ? 'polygon' : 'polyline';
  }

  getPointsCount(map: MapData | MapDataWithShapes | any): number {
    // If it's MapDataWithShapes, return total points from all shapes
    if (map.shapes && Array.isArray(map.shapes)) {
      return map.shapes.reduce((total: number, shape: any) => {
        return total + (shape.coordinates ? shape.coordinates.length : 0);
      }, 0);
    }

    // For MapData, return coordinates count
    return map.coordinates ? map.coordinates.length : 0;
  }

  getCenterLat(map: MapData | MapDataWithShapes | any): number {
    // If it's MapDataWithShapes, calculate average center from all shapes
    if (map.shapes && Array.isArray(map.shapes) && map.shapes.length > 0) {
      const totalLat = map.shapes.reduce((sum: number, shape: any) => sum + (shape.centerLat || 0), 0);
      return totalLat / map.shapes.length;
    }
    return map.centerLat || 0;
  }

  getCenterLng(map: MapData | MapDataWithShapes | any): number {
    // If it's MapDataWithShapes, calculate average center from all shapes
    if (map.shapes && Array.isArray(map.shapes) && map.shapes.length > 0) {
      const totalLng = map.shapes.reduce((sum: number, shape: any) => sum + (shape.centerLng || 0), 0);
      return totalLng / map.shapes.length;
    }
    return map.centerLng || 0;
  }
}

