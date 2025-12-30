import { Component, OnInit, OnDestroy, OnChanges, SimpleChanges, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MapService } from '../../services/map.service';
import { MapsService } from '../../services/maps.service';
import { Subscription } from 'rxjs';

declare var google: any;

interface ShapeInfo {
  type: 'polygon' | 'polyline';
  area?: number; // in square meters
  perimeter?: number; // in meters
  length?: number; // for polyline in meters
  coordinates: any[];
  id: string;
}

@Component({
  selector: 'app-shape-details',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './shape-details.component.html',
  styleUrl: './shape-details.component.css'
})
export class ShapeDetailsComponent implements OnInit, OnDestroy, OnChanges {
  @Input() selectedShape: any = null;
  @Output() resetShape = new EventEmitter<void>(); // Emit event when reset is clicked
  
  shapeInfo: ShapeInfo | null = null;
  isAdvancedExpanded = true;
  elevationData = {
    min: 0.07, // km - will be calculated
    median: 0.08, // km - will be calculated
    max: 0.08 // km - will be calculated
  };
  private shapeSubscription?: Subscription;

  constructor(
    private mapService: MapService,
    private mapsService: MapsService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Subscribe to selected shape from MapService
    this.shapeSubscription = this.mapService.selectedShape$.subscribe(shape => {
      if (shape) {
        // Wait a bit for shape to be fully initialized
        setTimeout(() => {
          this.calculateShapeDetails(shape);
        }, 100);
      } else {
        this.shapeInfo = null;
      }
    });
  }

  ngOnDestroy(): void {
    if (this.shapeSubscription) {
      this.shapeSubscription.unsubscribe();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Also handle input changes as fallback
    if (changes['selectedShape']) {
      if (this.selectedShape) {
        // Wait a bit for shape to be fully initialized
        setTimeout(() => {
          this.calculateShapeDetails(this.selectedShape);
        }, 100);
      } else {
        this.shapeInfo = null;
      }
    }
  }

  private calculateShapeDetails(shape: any): void {
    if (!shape || typeof google === 'undefined' || !google.maps) {
      return;
    }

    try {
      let path;
      const coordinates: any[] = [];
      
      // Handle both Polygon and Polyline
      if (shape instanceof google.maps.Polygon) {
        path = shape.getPaths().getAt(0); // Polygon has paths (plural)
      } else if (shape instanceof google.maps.Polyline) {
        path = shape.getPath(); // Polyline has path (singular)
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
        // Calculate area and perimeter for polygon
        if (coordinates.length > 2) {
          area = google.maps.geometry.spherical.computeArea(path);
          perimeter = this.calculatePerimeter(path);
        }
        
        // Calculate elevation data
        this.calculateElevation(path);
        
        this.shapeInfo = {
          type: 'polygon',
          area: area,
          perimeter: perimeter,
          coordinates: coordinates,
          id: this.generateId()
        };
      } else if (shape instanceof google.maps.Polyline) {
        // Calculate length for polyline
        if (coordinates.length > 1) {
          length = google.maps.geometry.spherical.computeLength(path);
        }
        
        // Calculate elevation data
        this.calculateElevation(path);
        
        this.shapeInfo = {
          type: 'polyline',
          length: length,
          coordinates: coordinates,
          id: this.generateId()
        };
      }
    } catch (error) {
      console.error('Error calculating shape details:', error);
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
      const next = points[(i + 1) % points.length]; // Loop back to first point
      perimeter += google.maps.geometry.spherical.computeDistanceBetween(current, next);
    }

    return perimeter;
  }

  private generateId(): string {
    return 'shape_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  formatArea(areaInSquareMeters: number): string {
    if (areaInSquareMeters < 10000) {
      return `${areaInSquareMeters.toFixed(2)} m²`;
    } else {
      const km2 = areaInSquareMeters / 1000000;
      return `${km2.toFixed(2)} km²`; // Match image format: 3.37 km²
    }
  }

  formatDistance(distanceInMeters: number): string {
    if (distanceInMeters < 1000) {
      return `${distanceInMeters.toFixed(2)} m`;
    } else {
      const km = distanceInMeters / 1000;
      return `${km.toFixed(2)} km`;
    }
  }

  formatElevation(elevationInKm: number): string {
    if (elevationInKm < 1) {
      return `${(elevationInKm * 1000).toFixed(2)} m`;
    } else {
      return `${elevationInKm.toFixed(2)} km`;
    }
  }

  toggleAdvanced(): void {
    this.isAdvancedExpanded = !this.isAdvancedExpanded;
  }

  private calculateElevation(path: any): void {
    // For now, using default values
    // In a real implementation, you would use elevation API or terrain data
    // This is a placeholder - actual elevation calculation would require additional APIs
    this.elevationData = {
      min: 0.07,
      median: 0.08,
      max: 0.08
    };
  }

  onReset(): void {
    // Clear selected shape in service
    this.mapService.setSelectedShape(null);
    // Clear local shape info
    this.shapeInfo = null;
    // Emit reset event
    this.resetShape.emit();
  }

  onSaveToProject(): void {
    if (!this.shapeInfo || !this.selectedShape) {
      console.warn('No shape selected to save');
      return;
    }

    // Calculate center point (centroid) of the shape
    const centerLat = this.calculateCenterLat();
    const centerLng = this.calculateCenterLng();

    // Prepare payload with proper values
    const payload = {
      shapeId: this.shapeInfo.id,
      shapeType: this.shapeInfo.type,
      centerLat: centerLat,
      centerLng: centerLng,
      measurements: {
        ...(this.shapeInfo.type === 'polygon' && {
          area: this.shapeInfo.area || 0,
          areaFormatted: this.formatArea(this.shapeInfo.area || 0),
          perimeter: this.shapeInfo.perimeter || 0,
          perimeterFormatted: this.formatDistance(this.shapeInfo.perimeter || 0)
        }),
        ...(this.shapeInfo.type === 'polyline' && {
          length: this.shapeInfo.length || 0,
          lengthFormatted: this.formatDistance(this.shapeInfo.length || 0)
        })
      },
      elevation: {
        min: this.elevationData.min,
        minFormatted: this.formatElevation(this.elevationData.min),
        median: this.elevationData.median,
        medianFormatted: this.formatElevation(this.elevationData.median),
        max: this.elevationData.max,
        maxFormatted: this.formatElevation(this.elevationData.max)
      },
      coordinates: this.shapeInfo.coordinates.map((coord, index) => ({
        pointIndex: index + 1,
        latitude: coord.lat,
        longitude: coord.lng
      })),
      totalPoints: this.shapeInfo.coordinates.length,
      timestamp: new Date().toISOString(),
      metadata: {
        savedAt: new Date().toLocaleString(),
        shapeColor: this.shapeInfo.type === 'polygon' ? '#00FF00' : '#00FF00',
        isSelected: true
      }
    };

    // Console log the payload
    console.log('=== Save to Project - Payload ===');
    console.log(JSON.stringify(payload, null, 2));
    console.log('=== End of Payload ===');

    // Save to MapsService
    const savedMap = this.mapsService.createMap({
      name: `Map ${new Date().toLocaleString()}`,
      shapeType: this.shapeInfo.type,
      centerLat: centerLat,
      centerLng: centerLng,
      area: this.shapeInfo.area,
      perimeter: this.shapeInfo.perimeter,
      length: this.shapeInfo.length,
      coordinates: this.shapeInfo.coordinates,
      elevation: this.elevationData
    });

    console.log('Map saved successfully:', savedMap);
    
    // Show success message and navigate to maps list
    alert('Map saved successfully!');
    this.router.navigate(['/']);
  }

  private calculateCenterLat(): number {
    if (!this.shapeInfo || !this.shapeInfo.coordinates || this.shapeInfo.coordinates.length === 0) {
      return 0;
    }
    const sum = this.shapeInfo.coordinates.reduce((acc, coord) => acc + coord.lat, 0);
    return sum / this.shapeInfo.coordinates.length;
  }

  private calculateCenterLng(): number {
    if (!this.shapeInfo || !this.shapeInfo.coordinates || this.shapeInfo.coordinates.length === 0) {
      return 0;
    }
    const sum = this.shapeInfo.coordinates.reduce((acc, coord) => acc + coord.lng, 0);
    return sum / this.shapeInfo.coordinates.length;
  }
}

