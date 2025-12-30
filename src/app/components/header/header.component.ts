import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { FormsModule } from '@angular/forms';
import { MapService } from '../../services/map.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    CommonModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    FormsModule
  ],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css'
})
export class HeaderComponent implements OnInit, OnDestroy {
  searchLocation = signal('');
  currentLocation = signal('');
  private currentLocationSubscription?: Subscription;

  constructor(public mapService: MapService) {}

  ngOnInit(): void {
    // Subscribe to current location changes
    this.currentLocationSubscription = this.mapService.currentLocation$.subscribe(location => {
      this.currentLocation.set(location);
      // Update search input with current location
      if (location) {
        this.searchLocation.set(location);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.currentLocationSubscription) {
      this.currentLocationSubscription.unsubscribe();
    }
  }

  handleButtonClick(): void {
    // Toggle map visibility
    this.mapService.toggleMap();
  }

  handlePathPolygonClick(): void {
    // Toggle path/polygon drawing mode
    this.mapService.togglePathPolygonMode();
  }

  isPathPolygonActive(): boolean {
    return this.mapService.isPathPolygonModeActive();
  }

  onSearch(): void {
    const location = this.searchLocation().trim();
    if (location) {
      this.mapService.searchLocation(location);
    }
  }

  onSearchKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      this.onSearch();
    }
  }
}

