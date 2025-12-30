import { Component, OnInit, OnDestroy, AfterViewInit, Input, Output, EventEmitter, OnChanges, SimpleChanges, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser, DOCUMENT } from '@angular/common';
import { MapService } from '../../services/map.service';
import { Subscription } from 'rxjs';

declare var google: any;

declare var google: any;

@Component({
  selector: 'app-drawing-tool',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './drawing-tool.component.html',
  styleUrl: './drawing-tool.component.css'
})
export class DrawingToolComponent implements OnInit, AfterViewInit, OnDestroy, OnChanges {
  @Input() map: any; // Google Maps instance
  @Output() polygonComplete = new EventEmitter<any>();
  @Output() polylineComplete = new EventEmitter<any>();
  @Output() shapeSelected = new EventEmitter<any>();
  @Output() drawnShapesChanged = new EventEmitter<any[]>(); // Emit when shapes change

  private drawingManager: any;
  private isDrawingMode = false;
  private pathPolygonModeSubscription?: Subscription;
  private drawnShapes: any[] = [];
  private selectedShape: any = null; // Kept for backward compatibility

  // Get theme color from CSS variable
  private getThemeColor(variableName: string): string {
    if (!isPlatformBrowser(this.platformId)) {
      return '#1976d2'; // Default primary color
    }
    const color = getComputedStyle(this.document.documentElement)
      .getPropertyValue(variableName)
      .trim();
    return color || '#1976d2'; // Fallback to default primary color
  }

  // Public method to get drawn shapes with metadata
  getDrawnShapes(): any[] {
    return this.drawnShapes.map((shape, index) => {
      let path;
      const coordinates: any[] = [];
      
      if (shape instanceof google.maps.Polygon) {
        path = shape.getPaths().getAt(0);
      } else if (shape instanceof google.maps.Polyline) {
        path = shape.getPath();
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

      return {
        id: `shape_${index}_${Date.now()}`,
        type: shape instanceof google.maps.Polygon ? 'polygon' : 'polyline',
        coordinates: coordinates,
        createdAt: new Date().toISOString(),
        shape: shape // Keep reference to original shape
      };
    });
  }

  constructor(
    private mapService: MapService,
    @Inject(DOCUMENT) private document: Document,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit(): void {
    // Subscribe to path/polygon mode changes
    this.pathPolygonModeSubscription = this.mapService.pathPolygonMode$.subscribe(active => {
      this.isDrawingMode = active;
      if (this.map) {
        // Initialize drawing manager if not already done
        if (!this.drawingManager) {
          this.initializeDrawingManager();
        }
        this.toggleDrawingMode(active);
      }
    });
  }

  ngAfterViewInit(): void {
    // Initialize drawing manager when map is available
    if (this.map) {
      setTimeout(() => {
        this.initializeDrawingManager();
      }, 500);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    // When map input changes, initialize drawing manager
    if (changes['map'] && changes['map'].currentValue && !this.drawingManager) {
      setTimeout(() => {
        this.initializeDrawingManager();
      }, 500);
    }
  }

  ngOnDestroy(): void {
    if (this.pathPolygonModeSubscription) {
      this.pathPolygonModeSubscription.unsubscribe();
    }
    // Clean up drawing manager
    if (this.drawingManager) {
      this.drawingManager.setMap(null);
      this.drawingManager = null;
    }
    // Clear all drawn shapes
    this.clearAllShapes();
  }

  initializeDrawingManager(): void {
    if (!this.map) {
      return;
    }

    // Check if drawing library is available
    if (typeof google === 'undefined' || !google.maps || !google.maps.drawing || !google.maps.drawing.DrawingManager) {
      console.warn('Drawing library not available. Retrying in 1 second...');
      // Retry after a short delay to allow library to load
      setTimeout(() => {
        if (typeof google !== 'undefined' && google.maps && google.maps.drawing && google.maps.drawing.DrawingManager) {
          this.initializeDrawingManager();
        } else {
          console.error('Drawing library failed to load. Please ensure drawing library is included in API URL: libraries=places,drawing');
        }
      }, 1000);
      return;
    }

    try {
      // Initialize Drawing Manager for paths and polygons
      this.drawingManager = new google.maps.drawing.DrawingManager({
        drawingMode: null, // Start with no drawing mode
        drawingControl: false, // We'll control it manually
        polygonOptions: {
          fillColor: '#FFD700', // Gold color for fill
          fillOpacity: 0.35,
          strokeWeight: 3,
          strokeColor: '#FF0000', // Red border
          clickable: false, // Always non-clickable - only new shapes auto-select
          editable: true,
          draggable: true,
          zIndex: 1
        },
        polylineOptions: {
          strokeColor: '#0000FF', // Blue color for path
          strokeWeight: 4,
          clickable: false, // Always non-clickable - only new shapes auto-select
          editable: true,
          draggable: true,
          zIndex: 1
        }
      });

      this.drawingManager.setMap(this.map);

      // Listen for polygon complete event
      google.maps.event.addListener(this.drawingManager, 'polygoncomplete', (polygon: any) => {
        console.log('Polygon created:', polygon);
        
        // Allow multiple polygons - add to array
        this.drawnShapes.push(polygon);
        this.polygonComplete.emit(polygon);
        // Emit updated shapes
        this.drawnShapesChanged.emit(this.getDrawnShapes());
        
        // Make polygon non-clickable (existing shapes on map should not be selectable)
        polygon.setOptions({ clickable: false });

        // Keep drawing mode enabled after polygon completion so user can draw more
        if (this.isDrawingMode) {
          this.drawingManager.setDrawingMode(google.maps.drawing.OverlayType.POLYGON);
        }
      });

      // Listen for polyline complete event
      google.maps.event.addListener(this.drawingManager, 'polylinecomplete', (polyline: any) => {
        console.log('Polyline created:', polyline);
        
        // Allow multiple polylines - add to array
        this.drawnShapes.push(polyline);
        this.polylineComplete.emit(polyline);
        // Emit updated shapes
        this.drawnShapesChanged.emit(this.getDrawnShapes());
        
        // Make polyline non-clickable (existing shapes on map should not be selectable)
        polyline.setOptions({ clickable: false });

        // Keep drawing mode enabled after polyline completion so user can draw more
        if (this.isDrawingMode) {
          this.drawingManager.setDrawingMode(google.maps.drawing.OverlayType.POLYGON);
        }
      });

      console.log('Drawing Manager initialized');
    } catch (error) {
      console.error('Error initializing Drawing Manager:', error);
    }
  }

  private toggleDrawingMode(active: boolean): void {
    if (!this.map) {
      return;
    }

    // Check if drawing library is available
    if (!this.drawingManager || typeof google === 'undefined' || !google.maps || !google.maps.drawing) {
      // Try to initialize if not already done
      if (active) {
        this.initializeDrawingManager();
      }
      return;
    }

    try {
      if (active) {
        // Enable polygon drawing mode
        this.drawingManager.setDrawingMode(google.maps.drawing.OverlayType.POLYGON);
        // Change cursor to crosshair
        this.map.setOptions({ draggableCursor: 'crosshair' });
        console.log('Drawing mode enabled - Click on map to draw polygon');
      } else {
        // Disable drawing mode
        this.drawingManager.setDrawingMode(null);
        // Reset cursor
        this.map.setOptions({ draggableCursor: null });
        console.log('Drawing mode disabled');
      }
    } catch (error) {
      console.error('Error toggling drawing mode:', error);
    }
  }

  private selectShape(shape: any): void {
    // This method is kept for backward compatibility but multiple selection is now handled externally
    // Get theme color for selected shape
    const selectedColor = this.getThemeColor('--primary-color');

    // Highlight selected shape with theme color
    if (shape instanceof google.maps.Polygon) {
      shape.setOptions({
        strokeColor: selectedColor, // Theme primary color for selected
        strokeWeight: 5,
        fillOpacity: 0.5,
        fillColor: selectedColor, // Also update fill color to theme
        clickable: false // Make it non-clickable once selected
      });
    } else if (shape instanceof google.maps.Polyline) {
      shape.setOptions({
        strokeColor: selectedColor, // Theme primary color for selected
        strokeWeight: 6,
        clickable: false // Make it non-clickable once selected
      });
    }
    
    // Emit selected shape for details display
    this.shapeSelected.emit(shape);
  }

  // Public method to highlight a shape (for multiple selection support)
  highlightShape(shape: any, highlight: boolean): void {
    const selectedColor = this.getThemeColor('--primary-color');
    const defaultPolygonColor = '#FF0000';
    const defaultPolylineColor = '#0000FF';

    if (shape instanceof google.maps.Polygon) {
      shape.setOptions({
        strokeColor: highlight ? selectedColor : defaultPolygonColor,
        strokeWeight: highlight ? 5 : 3,
        fillOpacity: highlight ? 0.5 : 0.35,
        fillColor: highlight ? selectedColor : '#FFD700',
        clickable: false
      });
    } else if (shape instanceof google.maps.Polyline) {
      shape.setOptions({
        strokeColor: highlight ? selectedColor : defaultPolylineColor,
        strokeWeight: highlight ? 6 : 4,
        clickable: false
      });
    }
  }

  private deselectShape(shape: any): void {
    // Reset to default colors
    if (shape instanceof google.maps.Polygon) {
      shape.setOptions({
        strokeColor: '#FF0000', // Red border
        strokeWeight: 3,
        fillOpacity: 0.35
      });
    } else if (shape instanceof google.maps.Polyline) {
      shape.setOptions({
        strokeColor: '#0000FF', // Blue color
        strokeWeight: 4
      });
    }
  }

  clearAllShapes(): void {
    this.drawnShapes.forEach(shape => {
      shape.setMap(null);
    });
    this.drawnShapes = [];
    this.selectedShape = null;
    this.mapService.setSelectedShape(null);
  }

  clearSelectedShape(): void {
    // Reset cursor to default
    if (this.map) {
      if (this.isDrawingMode) {
        this.map.setOptions({ 
          draggableCursor: 'crosshair',
          draggingCursor: 'crosshair'
        });
      } else {
        this.map.setOptions({ 
          draggableCursor: null,
          draggingCursor: null
        });
      }
    }
    
    // Reset selected shape
    this.selectedShape = null;
    this.mapService.setSelectedShape(null);
  }

  // Public method to remove a specific shape
  removeShape(shape: any): void {
    if (shape) {
      // Remove the shape from map
      shape.setMap(null);
      
      // Remove from drawnShapes array
      const index = this.drawnShapes.indexOf(shape);
      if (index > -1) {
        this.drawnShapes.splice(index, 1);
      }
      
      // Emit updated shapes
      this.drawnShapesChanged.emit(this.getDrawnShapes());
    }
  }

  deleteSelectedShape(shape: any): void {
    const index = this.drawnShapes.indexOf(shape);
    if (index > -1) {
      this.drawnShapes[index].setMap(null);
      this.drawnShapes.splice(index, 1);
    }
  }

  /**
   * Public method to add a shape to the drawn shapes array (for loading saved shapes)
   */
  addShape(shape: any): void {
    if (shape && !this.drawnShapes.includes(shape)) {
      this.drawnShapes.push(shape);
      this.drawnShapesChanged.emit(this.getDrawnShapes());
    }
  }

  /**
   * Public method to emit drawn shapes changed event
   */
  emitDrawnShapesChanged(): void {
    this.drawnShapesChanged.emit(this.getDrawnShapes());
  }
}

