import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface MapData {
  id: string;
  name: string;
  centerLat: number;
  centerLng: number;
  area?: number;
  perimeter?: number;
  length?: number;
  coordinates: Array<{ lat: number; lng: number }>;
  elevation?: {
    min: number;
    median: number;
    max: number;
  };
  shapeType?: 'polygon' | 'polyline'; // Optional for backward compatibility
  createdAt: string;
  updatedAt: string;
}

export interface ShapeData {
  subId: string;
  centerLat: number;
  centerLng: number;
  area?: number;
  perimeter?: number;
  length?: number;
  coordinates: Array<{ lat: number; lng: number }>;
  points?: number; // Number of points/coordinates
  elevation?: {
    min: number;
    median: number;
    max: number;
  };
  shapeType?: 'polygon' | 'polyline'; // Optional for backward compatibility
}

export interface MapDataWithShapes {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  shapes: ShapeData[];
}

@Injectable({
  providedIn: 'root'
})
export class MapsService {
  private mapsSubject = new BehaviorSubject<any[]>([]);
  public maps$: Observable<any[]> = this.mapsSubject.asObservable();

  constructor() {
    // Load maps from localStorage on initialization
    this.loadMapsFromStorage();
  }

  private loadMapsFromStorage(): void {
    try {
      const stored = localStorage.getItem('savedMaps');
      if (stored) {
        const maps = JSON.parse(stored);
        this.mapsSubject.next(maps);
      }
    } catch (error) {
      console.error('Error loading maps from storage:', error);
    }
  }

  private saveMapsToStorage(maps: any[]): void {
    try {
      localStorage.setItem('savedMaps', JSON.stringify(maps));
    } catch (error) {
      console.error('Error saving maps to storage:', error);
    }
  }

  // Create - Add new map
  createMap(mapData: Omit<MapData, 'id' | 'createdAt' | 'updatedAt'>): MapData {
    const newMap: MapData = {
      ...mapData,
      id: this.generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const currentMaps = this.mapsSubject.value;
    const updatedMaps = [...currentMaps, newMap];
    this.mapsSubject.next(updatedMaps);
    this.saveMapsToStorage(updatedMaps);
    
    return newMap;
  }

  // Read - Get all maps
  getAllMaps(): MapData[] {
    return this.mapsSubject.value;
  }

  // Read - Get map by ID
  getMapById(id: string): MapData | undefined {
    return this.mapsSubject.value.find(map => map.id === id);
  }

  // Update - Update existing map
  updateMap(id: string, updates: Partial<MapData>): MapData | null {
    const currentMaps = this.mapsSubject.value;
    const index = currentMaps.findIndex(map => map.id === id);
    
    if (index === -1) {
      return null;
    }

    const updatedMap: MapData = {
      ...currentMaps[index],
      ...updates,
      id, // Ensure ID doesn't change
      updatedAt: new Date().toISOString()
    };

    const updatedMaps = [...currentMaps];
    updatedMaps[index] = updatedMap;
    this.mapsSubject.next(updatedMaps);
    this.saveMapsToStorage(updatedMaps);
    
    return updatedMap;
  }

  // Delete - Remove map
  deleteMap(id: string): boolean {
    const currentMaps = this.mapsSubject.value;
    const filteredMaps = currentMaps.filter(map => map.id !== id);
    
    if (filteredMaps.length === currentMaps.length) {
      return false; // Map not found
    }

    this.mapsSubject.next(filteredMaps);
    this.saveMapsToStorage(filteredMaps);
    
    return true;
  }

  private generateId(): string {
    return 'map_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  private generateSubId(): string {
    return 'sub_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // Create - Add new map with multiple shapes (array format)
  createMapWithShapes(name: string, shapesData: Array<Omit<ShapeData, 'subId'>>): MapDataWithShapes {
    const shapes: ShapeData[] = shapesData.map(shapeData => ({
      ...shapeData,
      subId: this.generateSubId()
    }));

    const newMapWithShapes: MapDataWithShapes = {
      id: this.generateId(),
      name: name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      shapes: shapes
    };

    // Get existing maps
    const currentMaps = this.mapsSubject.value;
    
    // Add new map with shapes to the array
    const updatedMaps: any[] = [...currentMaps, newMapWithShapes];
    this.mapsSubject.next(updatedMaps);
    this.saveMapsToStorage(updatedMaps);
    
    return newMapWithShapes;
  }

  // Update - Update existing map with shapes (array format)
  updateMapWithShapes(id: string, name: string, shapesData: Array<Omit<ShapeData, 'subId'>>): MapDataWithShapes | null {
    const currentMaps = this.mapsSubject.value;
    const index = currentMaps.findIndex((map: any) => map.id === id);
    
    if (index === -1) {
      return null;
    }

    const existingMap = currentMaps[index];
    
    // Check if it's MapDataWithShapes
    if (!existingMap.shapes || !Array.isArray(existingMap.shapes)) {
      return null; // Not a MapDataWithShapes
    }

    // Generate new shapes with subIds
    const shapes: ShapeData[] = shapesData.map(shapeData => ({
      ...shapeData,
      subId: this.generateSubId()
    }));

    const updatedMapWithShapes: MapDataWithShapes = {
      ...existingMap,
      id, // Keep existing ID
      name: name,
      updatedAt: new Date().toISOString(),
      shapes: shapes
    };

    const updatedMaps = [...currentMaps];
    updatedMaps[index] = updatedMapWithShapes;
    this.mapsSubject.next(updatedMaps);
    this.saveMapsToStorage(updatedMaps);
    
    return updatedMapWithShapes;
  }

  // Get all maps with shapes (returns both MapData and MapDataWithShapes)
  getAllMapsWithShapes(): any[] {
    return this.mapsSubject.value;
  }
}

