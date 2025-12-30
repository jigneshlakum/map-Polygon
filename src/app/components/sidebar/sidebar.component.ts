import { Component, OnInit, OnDestroy, AfterViewInit, ViewChild, ElementRef, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MapService } from '../../services/map.service';
import { MapsService } from '../../services/maps.service';
import { GeographyApiService, GeographyPayload, ApiStatus } from '../../services/geography-api.service';
import { SaveMapDialogComponent } from '../save-map-dialog/save-map-dialog.component';
import { MAP_CONFIG } from '../../config/map.config';
import { Subscription } from 'rxjs';

declare var google: any;

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatInputModule,
    MatFormFieldModule,
    MatIconModule,
    MatButtonModule,
    MatListModule,
    MatCardModule,
    MatChipsModule,
    MatSnackBarModule
  ],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css'
})
export class SidebarComponent implements OnInit, AfterViewInit, OnDestroy, OnChanges {
  @Input() drawnShapes: any[] = [];
  @Input() selectedShapeInfo: any = null;
  @Input() currentMapData: any = null;
  @Input() isEditMode: boolean = false;
  @Output() searchLocation = new EventEmitter<string>();
  @Output() shapeSelected = new EventEmitter<any>();
  @Output() pathPolygonClick = new EventEmitter<void>();
  @Output() resetShape = new EventEmitter<void>();

  @ViewChild('searchInput', { static: false }) searchInput!: ElementRef;

  searchQuery = '';
  isPathPolygonActive = false;
  hasSelectedShape = false;
  shapesWithDetails: any[] = []; // Store shapes with calculated details
  apiStatus: ApiStatus = ApiStatus.IDLE;
  isLoading = false;
  private searchSubscription?: Subscription;
  private pathPolygonSubscription?: Subscription;
  private selectedShapeSubscription?: Subscription;
  private apiStatusSubscription?: Subscription;

  constructor(
    private mapService: MapService,
    private mapsService: MapsService,
    private geographyApiService: GeographyApiService,
    private dialog: MatDialog,
    private router: Router,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    // Set default location from config
    const defaultLocation = MAP_CONFIG.defaultLocation || 'Ahmedabad, Gujarat, India';
    this.searchQuery = defaultLocation;
    // Also set it in the service
    this.mapService.setCurrentLocation(defaultLocation);

    // Subscribe to search location changes
    this.searchSubscription = this.mapService.searchLocation$.subscribe(location => {
      if (location && location !== this.searchQuery) {
        this.searchQuery = location;
      }
    });

    // Subscribe to path/polygon mode changes
    this.pathPolygonSubscription = this.mapService.pathPolygonMode$.subscribe(active => {
      this.isPathPolygonActive = active;
    });

    // Subscribe to selected shape changes to enable/disable reset button
    this.selectedShapeSubscription = this.mapService.selectedShape$.subscribe(shape => {
      this.hasSelectedShape = !!shape;
    });

    // Subscribe to API status changes
    this.apiStatusSubscription = this.geographyApiService.status$.subscribe(status => {
      this.apiStatus = status;
      this.isLoading = status === ApiStatus.LOADING;
    });
    
    // Initialize shapes with details
    if (this.drawnShapes && this.drawnShapes.length > 0) {
      this.updateShapesWithDetails();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Update shapes with details when drawnShapes changes
    if (changes['drawnShapes'] && this.drawnShapes) {
      this.updateShapesWithDetails();
    }
  }

  private updateShapesWithDetails(): void {
    this.shapesWithDetails = this.drawnShapes
      .map((shapeData, index) => {
        const shape = shapeData.shape || shapeData;
        const shapeId = shapeData.id || `shape_${index}`;
        return this.calculateShapeDetails(shape, shapeId);
      })
      .filter(shapeDetail => shapeDetail !== null); // Filter out null values
  }

  private calculateShapeDetails(shape: any, shapeId: string): any {
    if (!shape || typeof google === 'undefined' || !google.maps) {
      return null;
    }

    try {
      let path;
      const coordinates: any[] = [];
      
      if (shape instanceof google.maps.Polygon) {
        path = shape.getPaths().getAt(0);
      } else if (shape instanceof google.maps.Polyline) {
        path = shape.getPath();
      } else {
        return null;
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
        return {
          id: shapeId,
          shape: shape,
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
        return {
          id: shapeId,
          shape: shape,
          type: 'polyline',
          length: length,
          lengthFormatted: this.formatDistance(length),
          coordinates: coordinates,
          centerLat: this.calculateCenterLat(coordinates),
          centerLng: this.calculateCenterLng(coordinates)
        };
      }
    } catch (error) {
      console.error('Error calculating shape details:', error);
    }
    return null;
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


  onDeleteShape(shapeDetail: any, event: Event): void {
    event.stopPropagation();
    this.shapeSelected.emit({ shape: shapeDetail.shape, action: 'delete' });
  }

  onSaveSelectedShapes(): void {
    console.log('=== Save Selected Shapes Button Clicked ===');
    
    // Save ALL shapes (not just selected) - as per requirement
    if (this.shapesWithDetails.length === 0) {
      console.warn('No shapes to save');
      this.snackBar.open('Please draw at least one shape to save', 'Close', {
        duration: 3000,
        horizontalPosition: 'right',
        verticalPosition: 'top',
        panelClass: ['error-toast']
      });
      return;
    }

    // Use all shapes, not just selected ones
    const allShapeDetails = this.shapesWithDetails;

    console.log('All Shapes to Save:', allShapeDetails.length);

    // Pre-fill map name if in edit mode
    const defaultName = this.isEditMode && this.currentMapData 
      ? this.currentMapData.name 
      : '';

    // Open dialog to get map name
    const dialogRef = this.dialog.open(SaveMapDialogComponent, {
      width: '420px',
      maxWidth: '90vw',
      disableClose: true,
      panelClass: 'save-map-dialog',
      hasBackdrop: true,
      backdropClass: 'dialog-backdrop',
      data: {
        defaultName: defaultName,
        isEditMode: this.isEditMode,
        mapId: this.isEditMode && this.currentMapData ? this.currentMapData.id : null
      }
    });

    dialogRef.afterClosed().subscribe((mapName: string | undefined) => {
      if (mapName) {
        this.saveSelectedShapesToStorage(allShapeDetails, mapName);
      } else {
        console.log('Save cancelled by user');
      }
    });
  }

  private saveSelectedShapesToStorage(selectedShapeDetails: any[], mapName: string): void {
    console.log('=== Saving Selected Shapes Array to Local Storage ===');
    console.log('Map Name:', mapName);
    console.log('Number of Selected Shapes:', selectedShapeDetails.length);
    console.log('Selected Shape Details Array:', selectedShapeDetails);
    console.log('Is Edit Mode:', this.isEditMode);
    console.log('Current Map Data:', this.currentMapData);

    try {
      // Prepare payload in the required format
      const geographicMainChildren = selectedShapeDetails.map((shapeDetail, index) => {
        const coordinates = shapeDetail.coordinates || [];
        
        // Create geographicMasterChild array with latitude and longitude
        const geographicMasterChild = coordinates.map((coord: any, coordIndex: number) => ({
          geographicchildId: 0,
          geographicmainchildId: 0,
          geographicId: 0,
          latitude: coord.lat || coord.latitude || 0,
          longitude: coord.lng || coord.longitude || 0
        }));

        // Prepare geographicMainChildren item
        const mainChild: any = {
          geographicmainchildId: 0,
          geographicId: 0,
          centerLat: shapeDetail.centerLat || 0,
          centerLng: shapeDetail.centerLng || 0,
          points: coordinates.length.toString(),
          area: shapeDetail.type === 'polygon' ? (shapeDetail.area || 0).toString() : '',
          perimeter: shapeDetail.type === 'polygon' ? (shapeDetail.perimeter || 0).toString() : '',
          geographicMasterChild: geographicMasterChild
        };

        return mainChild;
      });

      // Create final payload structure
      const payload = {
        geographicId: this.isEditMode && this.currentMapData ? this.currentMapData.id || 0 : 0,
        geographyCode: '',
        geographyName: mapName,
        isActive: true,
        geographicMainChildren: geographicMainChildren
      };

      console.log('=== Payload Structure ===');
      console.log(JSON.stringify(payload, null, 2));

      // Convert payload to GeographyPayload format for API
      const geographyPayload: GeographyPayload = {
        geographicId: this.isEditMode && this.currentMapData ? (typeof this.currentMapData.id === 'number' ? this.currentMapData.id : 0) : 0,
        geographyCode: '',
        geographyName: mapName,
        isActive: true,
        geographicMainChildren: geographicMainChildren.map(child => ({
          ...child,
          centerLat: typeof child.centerLat === 'string' ? parseFloat(child.centerLat) || 0 : child.centerLat,
          centerLng: typeof child.centerLng === 'string' ? parseFloat(child.centerLng) || 0 : child.centerLng
        }))
      };

      // Call API to save data
      this.saveToApi(geographyPayload);

      // Also save to localStorage as backup
      this.saveToLocalStorage(payload, mapName, selectedShapeDetails);
      
    } catch (error: any) {
      console.error('Error saving selected shapes:', error);
      
      // Show error toast
      this.snackBar.open(
        error?.message || 'Failed to save shapes. Please try again.',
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

  /**
   * Save data to API
   */
  private saveToApi(payload: GeographyPayload): void {
    this.isLoading = true;

    const apiCall = this.isEditMode && payload.geographicId > 0
      ? this.geographyApiService.updateGeographic(payload.geographicId, payload)
      : this.geographyApiService.addGeographic(payload);

    apiCall.subscribe({
      next: (response: any) => {
        console.log('=== API Response ===');
        console.log(JSON.stringify(response, null, 2));
        
        if (response.status === true) {
          // Show success message from API response
          this.snackBar.open(
            response.message || `Successfully ${this.isEditMode ? 'updated' : 'saved'} ${payload.geographicMainChildren.length} shape(s)!`,
            'Close',
            {
              duration: 3000,
              horizontalPosition: 'right',
              verticalPosition: 'top',
              panelClass: ['success-toast']
            }
          );

          // Navigate to listing page after successful save
          setTimeout(() => {
            this.router.navigate(['/']);
          }, 500);
        } else {
          // Show error message from API response
          this.snackBar.open(
            response.message || response.error || 'Failed to save data',
            'Close',
            {
              duration: 4000,
              horizontalPosition: 'right',
              verticalPosition: 'top',
              panelClass: ['error-toast']
            }
          );
        }
      },
      error: (error) => {
        console.error('API Error:', error);
        this.snackBar.open(
          error.message || 'Failed to connect to server. Please try again.',
          'Close',
          {
            duration: 4000,
            horizontalPosition: 'right',
            verticalPosition: 'top',
            panelClass: ['error-toast']
          }
        );
      },
      complete: () => {
        this.isLoading = false;
      }
    });
  }

  /**
   * Save data to localStorage as backup
   */
  private saveToLocalStorage(payload: any, mapName: string, selectedShapeDetails: any[]): void {
    try {
      // Get existing payloads from localStorage (if any)
      const existingPayloads = localStorage.getItem('geographicPayloads');
      let payloadsArray: any[] = [];
      
      if (existingPayloads) {
        payloadsArray = JSON.parse(existingPayloads);
      }

      if (this.isEditMode && this.currentMapData && this.currentMapData.id) {
        // Update existing payload
        const index = payloadsArray.findIndex((p: any) => p.geographicId === this.currentMapData.id);
        if (index !== -1) {
          payloadsArray[index] = payload;
          console.log('=== Payload Updated in Local Storage ===');
        } else {
          payloadsArray.push(payload);
          console.log('=== New Payload Added to Local Storage ===');
        }
      } else {
        // Create new payload with generated ID
        const newId = Date.now();
        payload.geographicId = newId;
        // Update geographicId in all children
        payload.geographicMainChildren.forEach((child: any) => {
          child.geographicId = newId;
          child.geographicMasterChild.forEach((grandChild: any) => {
            grandChild.geographicId = newId;
          });
        });
        payloadsArray.push(payload);
        console.log('=== New Payload Added to Local Storage ===');
      }

      // Save to localStorage
      localStorage.setItem('geographicPayloads', JSON.stringify(payloadsArray));
      
      // Also save to maps service for listing page compatibility
      const shapesDataForService = selectedShapeDetails.map((shapeDetail) => {
        const coordinates = (shapeDetail.coordinates || []).map((coord: any) => ({
          lat: coord.lat || coord.latitude || 0,
          lng: coord.lng || coord.longitude || 0
        }));

        const shapeData: any = {
          centerLat: shapeDetail.centerLat || 0,
          centerLng: shapeDetail.centerLng || 0,
          coordinates: coordinates,
          points: coordinates.length,
          shapeType: shapeDetail.type || (shapeDetail.area ? 'polygon' : 'polyline')
        };

        if (shapeDetail.type === 'polygon') {
          shapeData.area = shapeDetail.area || 0;
          shapeData.perimeter = shapeDetail.perimeter || 0;
        }

        if (shapeDetail.type === 'polyline') {
          shapeData.length = shapeDetail.length || 0;
        }

        return shapeData;
      });

      if (this.isEditMode && this.currentMapData && this.currentMapData.id) {
        this.mapsService.updateMapWithShapes(this.currentMapData.id.toString(), mapName, shapesDataForService);
      } else {
        this.mapsService.createMapWithShapes(mapName, shapesDataForService);
      }
    } catch (storageError) {
      console.error('Error saving to localStorage:', storageError);
    }
  }

  ngAfterViewInit(): void {
    // Trigger floating label animation for auto-filled input
    setTimeout(() => {
      if (this.searchInput && this.searchInput.nativeElement) {
        const input = this.searchInput.nativeElement;
        // Trigger focus and blur to animate label
        input.focus();
        setTimeout(() => input.blur(), 100);
      }
    }, 100);
  }

  ngOnDestroy(): void {
    if (this.searchSubscription) {
      this.searchSubscription.unsubscribe();
    }
    if (this.pathPolygonSubscription) {
      this.pathPolygonSubscription.unsubscribe();
    }
    if (this.selectedShapeSubscription) {
      this.selectedShapeSubscription.unsubscribe();
    }
    if (this.apiStatusSubscription) {
      this.apiStatusSubscription.unsubscribe();
    }
  }

  onResetClick(): void {
    this.resetShape.emit();
  }

  onPathPolygonClick(): void {
    this.mapService.togglePathPolygonMode();
    this.pathPolygonClick.emit();
  }

  onSearch(): void {
    const location = this.searchQuery.trim();
    if (location) {
      this.searchLocation.emit(location);
      this.mapService.searchLocation(location);
    }
  }

  onSearchKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      this.onSearch();
    }
  }

  onShapeClick(shape: any): void {
    this.shapeSelected.emit(shape);
  }

  formatShapeType(type: string): string {
    return type === 'polygon' ? 'Polygon' : 'Polyline';
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  onSaveShapeDetails(): void {
    if (!this.selectedShapeInfo) {
      console.warn('No shape details to save');
      return;
    }

    // Pre-fill map name if in edit mode
    const defaultName = this.isEditMode && this.currentMapData 
      ? this.currentMapData.name 
      : '';

    // Open dialog to get map name
    const dialogRef = this.dialog.open(SaveMapDialogComponent, {
      width: '420px',
      maxWidth: '90vw',
      disableClose: true,
      panelClass: 'save-map-dialog',
      hasBackdrop: true,
      backdropClass: 'dialog-backdrop',
      data: {
        defaultName: defaultName,
        isEditMode: this.isEditMode,
        mapId: this.isEditMode && this.currentMapData ? this.currentMapData.id : null
      }
    });

    dialogRef.afterClosed().subscribe((mapName: string | undefined) => {
      if (mapName) {
        this.saveMap(mapName);
      }
    });
  }

  private saveMap(mapName: string): void {
    if (!this.selectedShapeInfo) {
      return;
    }

    // Prepare map data for MapsService
    const mapData = {
      name: mapName,
      centerLat: this.selectedShapeInfo.centerLat || 0,
      centerLng: this.selectedShapeInfo.centerLng || 0,
      ...(this.selectedShapeInfo.type === 'polygon' && {
        area: this.selectedShapeInfo.area || 0,
        perimeter: this.selectedShapeInfo.perimeter || 0
      }),
      ...(this.selectedShapeInfo.type === 'polyline' && {
        length: this.selectedShapeInfo.length || 0
      }),
      coordinates: (this.selectedShapeInfo.coordinates || []).map((coord: any) => ({
        lat: coord.lat || coord.latitude || 0,
        lng: coord.lng || coord.longitude || 0
      }))
    };

    try {
      // Save or update map based on edit mode
      let savedMap;
      if (this.isEditMode && this.currentMapData) {
        // Update existing map
        savedMap = this.mapsService.updateMap(this.currentMapData.id, mapData);
        console.log('=== Map Updated Successfully ===');
        
        if (savedMap) {
          // Show success toast
          this.snackBar.open('Polygon updated successfully!', 'Close', {
            duration: 3000,
            horizontalPosition: 'right',
            verticalPosition: 'top',
            panelClass: ['success-toast']
          });
          
          console.log('Map Name:', savedMap.name);
          console.log('Map ID:', savedMap.id);
          console.log('Full Map Data:', JSON.stringify(savedMap, null, 2));
          console.log('===================================');

          // Navigate to maps list page
          setTimeout(() => {
            this.router.navigate(['/']);
          }, 500);
        } else {
          throw new Error('Failed to update polygon');
        }
      } else {
        // Create new map
        savedMap = this.mapsService.createMap(mapData);
        console.log('=== Map Saved Successfully ===');
        
        if (savedMap) {
          // Show success toast
          this.snackBar.open('Polygon saved successfully!', 'Close', {
            duration: 3000,
            horizontalPosition: 'right',
            verticalPosition: 'top',
            panelClass: ['success-toast']
          });
          
          console.log('Map Name:', savedMap.name);
          console.log('Map ID:', savedMap.id);
          console.log('Full Map Data:', JSON.stringify(savedMap, null, 2));
          console.log('===================================');

          // Navigate to maps list page
          setTimeout(() => {
            this.router.navigate(['/']);
          }, 500);
        } else {
          throw new Error('Failed to save polygon');
        }
      }
    } catch (error: any) {
      console.error('Error saving/updating polygon:', error);
      
      // Show error toast
      this.snackBar.open(
        error?.message || 'Failed to save polygon. Please try again.',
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
}

