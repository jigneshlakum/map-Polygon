import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface GeographyPayload {
  geographicId: number;
  geographyCode: string;
  geographyName: string;
  isActive: boolean;
  geographicMainChildren: GeographicMainChild[];
}

export interface GeographicMainChild {
  geographicmainchildId: number;
  geographicId: number;
  centerLat: number | string;
  centerLng: number | string;
  points: string;
  area: string;
  perimeter: string;
  geographicMasterChild: GeographicMasterChild[];
}

export interface GeographicMasterChild {
  geographicchildId: number;
  geographicmainchildId: number;
  geographicId: number;
  latitude: number;
  longitude: number;
}

export interface ApiResponse<T> {
  status: boolean;
  statusCode: number;
  message: string;
  data?: T;
  error?: string;
}

export enum ApiStatus {
  IDLE = 'idle',
  LOADING = 'loading',
  SUCCESS = 'success',
  ERROR = 'error'
}

@Injectable({
  providedIn: 'root'
})
export class GeographyApiService {
  private readonly API_BASE_URL = `${environment.apiBaseUrl}/GeographyMaster`;
  
  // Status management
  private statusSubject = new BehaviorSubject<ApiStatus>(ApiStatus.IDLE);
  public status$ = this.statusSubject.asObservable();
  
  private errorSubject = new BehaviorSubject<string | null>(null);
  public error$ = this.errorSubject.asObservable();

  private httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    })
  };

  constructor(private http: HttpClient) {}

  /**
   * Add Geographic data
   */
  addGeographic(payload: GeographyPayload): Observable<ApiResponse<any>> {
    this.setStatus(ApiStatus.LOADING);
    this.clearError();

    const url = `${this.API_BASE_URL}/AddGeographic`;
    
    return this.http.post<ApiResponse<any>>(url, payload, this.httpOptions).pipe(
      tap((response) => {
        if (response.status === true) {
          this.setStatus(ApiStatus.SUCCESS);
        } else {
          this.setStatus(ApiStatus.ERROR);
          this.setError(response.message || response.error || 'API request failed');
        }
      }),
      catchError((error: HttpErrorResponse) => {
        this.setStatus(ApiStatus.ERROR);
        const errorMessage = this.handleError(error);
        this.setError(errorMessage);
        return throwError(() => new Error(errorMessage));
      })
    );
  }

  /**
   * Update Geographic data
   */
  updateGeographic(id: number, payload: GeographyPayload): Observable<ApiResponse<any>> {
    this.setStatus(ApiStatus.LOADING);
    this.clearError();

    const url = `${this.API_BASE_URL}/UpdateGeographic/${id}`;
    
    return this.http.put<ApiResponse<any>>(url, payload, this.httpOptions).pipe(
      tap((response) => {
        if (response.status === true) {
          this.setStatus(ApiStatus.SUCCESS);
        } else {
          this.setStatus(ApiStatus.ERROR);
          this.setError(response.message || response.error || 'API request failed');
        }
      }),
      catchError((error: HttpErrorResponse) => {
        this.setStatus(ApiStatus.ERROR);
        const errorMessage = this.handleError(error);
        this.setError(errorMessage);
        return throwError(() => new Error(errorMessage));
      })
    );
  }

  /**
   * Get Geographic data by ID
   */
  getGeographicById(id: number): Observable<ApiResponse<GeographyPayload>> {
    this.setStatus(ApiStatus.LOADING);
    this.clearError();

    const url = `${this.API_BASE_URL}/GetGeographic/${id}`;
    
    return this.http.get<ApiResponse<GeographyPayload>>(url, this.httpOptions).pipe(
      tap(() => {
        this.setStatus(ApiStatus.SUCCESS);
      }),
      catchError((error: HttpErrorResponse) => {
        this.setStatus(ApiStatus.ERROR);
        const errorMessage = this.handleError(error);
        this.setError(errorMessage);
        return throwError(() => new Error(errorMessage));
      })
    );
  }

  /**
   * Get all Geographic data
   */
  getAllGeographic(): Observable<ApiResponse<GeographyPayload[]>> {
    this.setStatus(ApiStatus.LOADING);
    this.clearError();

    const url = `${this.API_BASE_URL}/GetAllGeographic`;
    
    return this.http.get<ApiResponse<GeographyPayload[]>>(url, this.httpOptions).pipe(
      tap(() => {
        this.setStatus(ApiStatus.SUCCESS);
      }),
      catchError((error: HttpErrorResponse) => {
        this.setStatus(ApiStatus.ERROR);
        const errorMessage = this.handleError(error);
        this.setError(errorMessage);
        return throwError(() => new Error(errorMessage));
      })
    );
  }

  /**
   * Delete Geographic data
   */
  deleteGeographic(id: number): Observable<ApiResponse<any>> {
    this.setStatus(ApiStatus.LOADING);
    this.clearError();

    const url = `${this.API_BASE_URL}/DeleteGeographic/${id}`;
    
    return this.http.delete<ApiResponse<any>>(url, this.httpOptions).pipe(
      tap((response) => {
        if (response.status === true) {
          this.setStatus(ApiStatus.SUCCESS);
        } else {
          this.setStatus(ApiStatus.ERROR);
          this.setError(response.message || response.error || 'API request failed');
        }
      }),
      catchError((error: HttpErrorResponse) => {
        this.setStatus(ApiStatus.ERROR);
        const errorMessage = this.handleError(error);
        this.setError(errorMessage);
        return throwError(() => new Error(errorMessage));
      })
    );
  }

  // Status management methods
  private setStatus(status: ApiStatus): void {
    this.statusSubject.next(status);
  }

  private setError(error: string): void {
    this.errorSubject.next(error);
  }

  private clearError(): void {
    this.errorSubject.next(null);
  }

  public getStatus(): ApiStatus {
    return this.statusSubject.value;
  }

  public resetStatus(): void {
    this.setStatus(ApiStatus.IDLE);
    this.clearError();
  }

  // Error handling
  private handleError(error: HttpErrorResponse): string {
    let errorMessage = 'An unknown error occurred';

    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = `Error: ${error.error.message}`;
    } else {
      // Server-side error
      if (error.status === 0) {
        errorMessage = 'Unable to connect to server. Please check your network connection.';
      } else if (error.status === 404) {
        errorMessage = 'API endpoint not found. Please check the API URL.';
      } else if (error.status === 500) {
        errorMessage = error.error?.message || 'Internal server error occurred.';
      } else {
        errorMessage = error.error?.message || error.message || `Error Code: ${error.status}`;
      }
    }

    console.error('API Error:', error);
    return errorMessage;
  }
}

