import { Component, OnInit, OnDestroy, ElementRef, ViewChild, AfterViewInit, Inject, PLATFORM_ID, Output, EventEmitter, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { MapService } from '../../services/map.service';
import { MAP_CONFIG } from '../../config/map.config';
import { DrawingToolComponent } from '../drawing-tool/drawing-tool.component';
import { MapsService, MapData, MapDataWithShapes } from '../../services/maps.service';
import { Subscription } from 'rxjs';

declare var google: any;

@Component({
  selector: 'app-google-earth-map',
  standalone: true,
  imports: [CommonModule, DrawingToolComponent],
  templateUrl: './google-earth-map.component.html',
  styleUrl: './google-earth-map.component.css'
})
export class GoogleEarthMapComponent implements OnInit, AfterViewInit, OnDestroy, OnChanges {
  @ViewChild('mapContainer', { static: false }) mapContainer!: ElementRef;
  @ViewChild('drawingTool', { static: false }) drawingTool!: DrawingToolComponent;
  @Input() mapData: MapData | MapDataWithShapes | null = null; // Input for map data to load
  @Output() drawnShapesChanged = new EventEmitter<any[]>();
  
  mapVisible = false;
  map: any;
  isLoading = false;
  errorMessage = '';
  selectedShape: any = null; // Selected shape for details display
  private mapVisibilitySubscription?: Subscription;
  private pathPolygonModeSubscription?: Subscription;
  mapInitialized = false; // Made public for drawing tool component
  private apiLoading = false;
  private retryCount = 0;
  private maxRetries = 10;
  private loadedShape: any = null; // Track loaded shape from mapData

  constructor(
    private mapService: MapService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit(): void {
    // Map is always visible now
    this.mapVisible = true;
    
    // Initialize map immediately since it's always visible
    if (!this.mapInitialized) {
      setTimeout(() => {
        this.checkAndInitializeMap();
      }, 100);
    }

    // Subscribe to location search changes
    this.mapService.searchLocation$.subscribe((location: string) => {
      if (location && location.trim() && this.map && this.mapInitialized) {
        this.searchAndNavigateToLocation(location.trim());
      }
    });

  }

  ngAfterViewInit(): void {
    // Pre-load Google Maps API if not already loaded (only in browser)
    if (isPlatformBrowser(this.platformId)) {
      this.loadGoogleMapsAPI();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    // When mapData changes and map is initialized, load the shape
    if (changes['mapData'] && this.mapData && this.mapInitialized && this.map) {
      this.loadMapData(this.mapData);
    }
  }

  ngOnDestroy(): void {
    if (this.mapVisibilitySubscription) {
      this.mapVisibilitySubscription.unsubscribe();
    }
  }


  private loadGoogleMapsAPI(): void {
    // Check if Google Maps API is already available
    if (typeof google !== 'undefined' && google.maps) {
      console.log('Google Maps API already loaded');
      return;
    }

    // Check if script is already being loaded
    if (this.apiLoading || document.querySelector('script[src*="maps.googleapis.com"]')) {
      return;
    }

    // Check if API key is configured
    if (!MAP_CONFIG.apiKey || MAP_CONFIG.apiKey === 'YOUR_GOOGLE_MAPS_API_KEY') {
      this.errorMessage = 'Google Maps API Key is not configured. Please add your API key in src/app/config/map.config.ts';
      console.warn(this.errorMessage);
      return;
    }

    this.apiLoading = true;
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${MAP_CONFIG.apiKey}&libraries=places,drawing,geometry`;
    script.async = true;
    script.defer = true;
    
    script.onload = () => {
      // Wait a bit for google.maps to be fully available
      const checkGoogle = setInterval(() => {
        if (typeof google !== 'undefined' && google.maps) {
          clearInterval(checkGoogle);
          console.log('Google Maps API loaded successfully');
          this.apiLoading = false;
          this.retryCount = 0;
          // If map is visible, try to initialize
          if (this.mapVisible && !this.mapInitialized) {
            setTimeout(() => this.checkAndInitializeMap(), 100);
          }
        }
      }, 100);

      // Timeout after 10 seconds
      setTimeout(() => {
        clearInterval(checkGoogle);
        if (typeof google === 'undefined' || !google.maps) {
          this.apiLoading = false;
          this.errorMessage = 'Google Maps API loaded but not available. Please check your API key.';
        }
      }, 10000);
    };

    script.onerror = () => {
      console.error('Failed to load Google Maps API');
      this.apiLoading = false;
      this.errorMessage = 'Failed to load Google Maps API. Please check your API key and network connection.';
      this.retryCount++;
      if (this.retryCount < 3) {
        console.log(`Retrying to load Google Maps API (attempt ${this.retryCount + 1})...`);
        setTimeout(() => this.loadGoogleMapsAPI(), 2000);
      }
    };

    document.head.appendChild(script);
  }
  private checkAndInitializeMap(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    if (this.mapInitialized || !this.mapContainer) {
      return;
    }

    // Check if API is loaded
    if (typeof google === 'undefined' || !google.maps) {
      // If API is still loading, wait and retry
      if (this.apiLoading) {
        this.retryCount++;
        if (this.retryCount < this.maxRetries) {
          setTimeout(() => this.checkAndInitializeMap(), 500);
        } else {
          this.errorMessage = 'Google Maps API is taking too long to load. Please refresh the page.';
        }
      } else {
        // API not loaded, try to load it
        this.loadGoogleMapsAPI();
        this.retryCount++;
        if (this.retryCount < this.maxRetries) {
          setTimeout(() => this.checkAndInitializeMap(), 1000);
        } else {
          this.errorMessage = 'Google Maps API failed to load. Please check your API key configuration.';
        }
      }
      return;
    }

    // API is loaded, initialize map
    this.initializeMap();
  }

  private initializeMap(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    if (this.mapInitialized || !this.mapContainer) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    try {
      const mapOptions = {
        center: MAP_CONFIG.defaultCenter,
        zoom: MAP_CONFIG.defaultZoom,
        mapTypeId: google.maps.MapTypeId.HYBRID, // Hybrid view: Satellite with labels
        mapTypeControl: true,
        streetViewControl: true,
        fullscreenControl: true,
        zoomControl: true,
        tilt: MAP_CONFIG.defaultTilt, // 3D tilt for Earth-like view
        heading: 0
      };

      this.map = new google.maps.Map(this.mapContainer.nativeElement, mapOptions);

      // Enable 3D buildings
      this.map.setTilt(45);

      // Add Earth view controls with Hybrid as default (Satellite with labels)
      this.map.setOptions({
        mapTypeControlOptions: {
          mapTypeIds: [
            google.maps.MapTypeId.HYBRID, // Satellite with labels (default)
            google.maps.MapTypeId.SATELLITE, // Satellite without labels
            google.maps.MapTypeId.ROADMAP,
            google.maps.MapTypeId.TERRAIN
          ]
        }
      });

      // Set default location name (Ahmedabad, Gujarat)
      const defaultLocation = MAP_CONFIG.defaultLocation || 'Ahmedabad, Gujarat, India';
      this.mapService.setCurrentLocation(defaultLocation);
      
      // Update header search input with default location
      // This will be handled by header component subscription

      this.mapInitialized = true;
      this.isLoading = false;
      this.retryCount = 0;
      console.log('Google Earth Map initialized successfully');
      
      // Load map data if provided (for edit mode)
      if (this.mapData) {
        setTimeout(() => {
          this.loadMapData(this.mapData!);
        }, 100);
      }
    } catch (error: any) {
      console.error('Error initializing map:', error);
      this.isLoading = false;
      this.errorMessage = error.message || 'Error initializing Google Maps. Please try again.';
    }
  }

  /**
   * Load saved map data onto the map (for edit mode)
   */
  loadMapData(mapData: MapData | MapDataWithShapes | any): void {
    if (!this.map || !this.mapInitialized || typeof google === 'undefined' || !google.maps) {
      console.warn('Map not initialized yet, cannot load map data');
      return;
    }

    try {
      console.log('Loading map data:', mapData);

      // Check if this is MapDataWithShapes (has shapes array)
      if (mapData.shapes && Array.isArray(mapData.shapes) && mapData.shapes.length > 0) {
        // Load multiple shapes from MapDataWithShapes
        this.loadMapDataWithShapes(mapData as MapDataWithShapes);
        return;
      }

      // Handle single MapData
      const singleMapData = mapData as MapData;

      // Center map on saved location
      if (singleMapData.centerLat && singleMapData.centerLng) {
        this.map.setCenter({
          lat: singleMapData.centerLat,
          lng: singleMapData.centerLng
        });
        this.map.setZoom(15); // Set appropriate zoom level
      }

      // Clear any existing loaded shape
      if (this.loadedShape) {
        this.loadedShape.setMap(null);
        this.loadedShape = null;
      }

      // Convert coordinates to Google Maps LatLng array
      const path = singleMapData.coordinates.map((coord: any) => 
        new google.maps.LatLng(coord.lat, coord.lng)
      );

      // Determine shape type: polygon if area exists, polyline if length exists, otherwise infer from shapeType (backward compatibility)
      const isPolygon = singleMapData.area !== undefined || 
                       (singleMapData.shapeType === 'polygon') || 
                       (!singleMapData.length && !singleMapData.shapeType && path.length > 2);

      // Create and draw the shape based on type
      if (isPolygon && path.length > 2) {
        // Create polygon
        const polygon = new google.maps.Polygon({
          paths: path,
          strokeColor: this.getThemeColor('--primary-color'),
          strokeOpacity: 0.8,
          strokeWeight: 2,
          fillColor: this.getThemeColor('--primary-color'),
          fillOpacity: 0.35,
          clickable: false,
          editable: false,
          map: this.map
        });

        this.loadedShape = polygon;
        console.log('Polygon loaded from saved data');

        // Select the shape so it shows in sidebar
        setTimeout(() => {
          this.onShapeSelected(polygon);
          // Update drawing tool's drawn shapes
          if (this.drawingTool) {
            // Add shape to drawing tool
            this.drawingTool.addShape(polygon);
          }
        }, 200);

      } else if (path.length > 1) {
        // Create polyline
        const polyline = new google.maps.Polyline({
          path: path,
          strokeColor: this.getThemeColor('--primary-color'),
          strokeOpacity: 0.8,
          strokeWeight: 3,
          clickable: false,
          editable: false,
          map: this.map
        });

        this.loadedShape = polyline;
        console.log('Polyline loaded from saved data');

        // Select the shape so it shows in sidebar
        setTimeout(() => {
          this.onShapeSelected(polyline);
          // Update drawing tool's drawn shapes
          if (this.drawingTool) {
            // Add shape to drawing tool
            this.drawingTool.addShape(polyline);
          }
        }, 200);
      }

    } catch (error) {
      console.error('Error loading map data:', error);
    }
  }

  /**
   * Load MapDataWithShapes (multiple shapes)
   */
  private loadMapDataWithShapes(mapDataWithShapes: MapDataWithShapes): void {
    console.log('Loading MapDataWithShapes with', mapDataWithShapes.shapes.length, 'shapes');

    // Clear existing shapes
    if (this.loadedShape) {
      this.loadedShape.setMap(null);
      this.loadedShape = null;
    }

    // Load all shapes from the array
    const loadedShapes: any[] = [];
    const allBounds = new google.maps.LatLngBounds();

    mapDataWithShapes.shapes.forEach((shapeData, index) => {
      try {
        const path = shapeData.coordinates.map((coord: any) => 
          new google.maps.LatLng(coord.lat, coord.lng)
        );

        // Determine if polygon (has area) or polyline (has length)
        const isPolygon = shapeData.area !== undefined;

        if (isPolygon && path.length > 2) {
          // Create polygon
          const polygon = new google.maps.Polygon({
            paths: path,
            strokeColor: this.getThemeColor('--primary-color'),
            strokeOpacity: 0.8,
            strokeWeight: 2,
            fillColor: this.getThemeColor('--primary-color'),
            fillOpacity: 0.35,
            clickable: false,
            editable: true,
            draggable: true,
            map: this.map
          });

          loadedShapes.push(polygon);

          // Extend bounds with all polygon points
          path.forEach((point: any) => {
            allBounds.extend(point);
          });

          // Add to drawing tool
          if (this.drawingTool) {
            this.drawingTool.addShape(polygon);
          }

        } else if (path.length > 1) {
          // Create polyline
          const polyline = new google.maps.Polyline({
            path: path,
            strokeColor: this.getThemeColor('--primary-color'),
            strokeOpacity: 0.8,
            strokeWeight: 3,
            clickable: false,
            editable: true,
            draggable: true,
            map: this.map
          });

          loadedShapes.push(polyline);

          // Extend bounds with all polyline points
          path.forEach((point: any) => {
            allBounds.extend(point);
          });

          // Add to drawing tool
          if (this.drawingTool) {
            this.drawingTool.addShape(polyline);
          }
        }
      } catch (error) {
        console.error(`Error loading shape ${index}:`, error);
      }
    });

    console.log(`Loaded ${loadedShapes.length} shapes from MapDataWithShapes`);

    // Fit bounds to show all shapes with padding
    if (loadedShapes.length > 0 && !allBounds.isEmpty()) {
      this.map.fitBounds(allBounds, {
        padding: 50 // Add padding around shapes
      });
    } else if (mapDataWithShapes.shapes.length > 0) {
      // Fallback: Calculate center if bounds is empty
      let totalLat = 0;
      let totalLng = 0;
      let pointCount = 0;

      mapDataWithShapes.shapes.forEach(shape => {
        if (shape.coordinates && shape.coordinates.length > 0) {
          shape.coordinates.forEach((coord: any) => {
            totalLat += coord.lat;
            totalLng += coord.lng;
            pointCount++;
          });
        }
      });

      if (pointCount > 0) {
        const centerLat = totalLat / pointCount;
        const centerLng = totalLng / pointCount;
        this.map.setCenter({ lat: centerLat, lng: centerLng });
        this.map.setZoom(12); // Lower zoom for better visibility of multiple shapes
      }
    }
  }

  /**
   * Get theme color from CSS variable
   */
  private getThemeColor(variableName: string): string {
    if (!isPlatformBrowser(this.platformId)) {
      return '#1976d2'; // Default primary color
    }
    const color = getComputedStyle(document.documentElement)
      .getPropertyValue(variableName)
      .trim();
    return color || '#1976d2'; // Fallback to default primary color
  }

  onPolygonComplete(polygon: any): void {
    console.log('Polygon completed in map component:', polygon);
    // You can add additional logic here if needed
  }

  onPolylineComplete(polyline: any): void {
    console.log('Polyline completed in map component:', polyline);
    // You can add additional logic here if needed
  }

  onShapeSelected(shape: any): void {
    this.selectedShape = shape;
    // Also update the service so shape-details component can subscribe
    this.mapService.setSelectedShape(shape);
    console.log('Shape selected in map component:', shape);
  }

  onShapeReset(): void {
    // Clear selected shape
    this.selectedShape = null;
    // Clear in drawing tool component
    if (this.drawingTool) {
      this.drawingTool.clearSelectedShape();
    }
  }

  onDrawnShapesChanged(shapes: any[]): void {
    // Emit to parent component (map-editor) to update sidebar
    this.drawnShapesChanged.emit(shapes);
  }

  private searchAndNavigateToLocation(location: string): void {
    if (!this.map || !isPlatformBrowser(this.platformId)) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    // Use Google Places API for geocoding
    const geocoder = new google.maps.Geocoder();
    
    geocoder.geocode({ address: location }, (results: any[], status: string) => {
      this.isLoading = false;
      
      if (status === 'OK' && results && results.length > 0) {
        const result = results[0];
        const locationName = result.formatted_address || location;
        
        // Update current location in service
        this.mapService.setCurrentLocation(locationName);
        
        // Navigate to the location
        this.map.setCenter(result.geometry.location);
        
        // Adjust zoom based on location type
        let zoom = 15; // Default zoom for cities
        if (result.types.includes('country')) {
          zoom = 6;
        } else if (result.types.includes('administrative_area_level_1')) {
          zoom = 8;
        } else if (result.types.includes('locality')) {
          zoom = 12;
        }
        
        this.map.setZoom(zoom);
        
        // Add marker
        new google.maps.Marker({
          position: result.geometry.location,
          map: this.map,
          title: locationName
        });
        
        console.log('Location found:', locationName);
      } else {
        this.errorMessage = `Location "${location}" not found. Please try a different location.`;
        console.error('Geocoding failed:', status);
      }
    });
  }

}



