# Map Polygon Application

A comprehensive Angular application for drawing, managing, and editing geographic polygons and polylines on Google Maps.

## Features

- 🗺️ **Interactive Map Drawing**: Draw multiple polygons and polylines on Google Maps
- 📍 **Multiple Shapes Support**: Create and manage multiple shapes with individual details
- 💾 **Local Storage**: Save and retrieve map data with shapes
- ✏️ **Edit Mode**: Edit existing maps and shapes
- 📊 **Shape Details**: View area, perimeter, length, center coordinates, and points count
- 🎨 **Modern UI**: Beautiful and responsive user interface with Angular Material
- 📱 **Responsive Design**: Works seamlessly on desktop and mobile devices

## Tech Stack

- **Angular** (Latest version)
- **Google Maps API**
- **Angular Material**
- **TypeScript**
- **RxJS**

## Installation

1. Clone the repository:
```bash
git clone https://github.com/jigneshlakum/map-Polygon.git
cd map-Polygon
```

2. Install dependencies:
```bash
npm install
```

3. Configure Google Maps API Key:
   - Add your Google Maps API key in the appropriate configuration file
   - Make sure to enable Maps JavaScript API in Google Cloud Console

4. Run the development server:
```bash
ng serve
```

5. Open your browser and navigate to `http://localhost:4200`

## Usage

### Creating Shapes

1. Click on "Create New Polygon" button
2. Select "Path or Polygon" mode
3. Draw shapes on the map
4. View shape details in the sidebar
5. Click "Save All" to save all shapes with a common name

### Editing Shapes

1. Go to the Maps List page
2. Click the edit icon on any saved map
3. Modify shapes as needed
4. Click "Save All" to update

### Shape Details

Each shape displays:
- **Area** (for polygons): in m² or km²
- **Perimeter** (for polygons): in meters or kilometers
- **Length** (for polylines): in meters or kilometers
- **Points**: Number of coordinate points
- **Center**: Latitude and Longitude

## Data Structure

The application saves data in the following format:

```json
{
  "geographicId": 0,
  "geographyCode": "",
  "geographyName": "Map Name",
  "isActive": true,
  "geographicMainChildren": [
    {
      "geographicmainchildId": 0,
      "geographicId": 0,
      "centerLat": 0,
      "centerLng": 0,
      "points": "3",
      "area": "18390000",
      "perimeter": "22030",
      "geographicMasterChild": [
        {
          "geographicchildId": 0,
          "geographicmainchildId": 0,
          "geographicId": 0,
          "latitude": 0,
          "longitude": 0
        }
      ]
    }
  ]
}
```

## Project Structure

```
src/
├── app/
│   ├── components/
│   │   ├── drawing-tool/          # Drawing tools component
│   │   ├── google-earth-map/      # Main map component
│   │   ├── sidebar/               # Sidebar with shape details
│   │   ├── map-editor/            # Map editor page
│   │   ├── maps-list/             # Maps listing page
│   │   └── save-map-dialog/       # Save dialog component
│   ├── services/
│   │   ├── map.service.ts         # Map state management
│   │   └── maps.service.ts        # Maps data service
│   └── config/
│       └── map.config.ts          # Map configuration
└── styles/
    └── common.css                 # Common styles
```

## Key Features Implementation

- **Multiple Shapes**: Support for creating and managing multiple shapes simultaneously
- **Edit Mode**: Full CRUD operations for saved maps
- **Auto Zoom**: Automatic zoom to fit all shapes when editing
- **Scroll Management**: Sidebar-only scrolling for better UX
- **Payload Structure**: Custom geographic payload format for backend integration

## Development

### Build for Production

```bash
ng build --configuration production
```

### Running Tests

```bash
ng test
```

## License

This project is private and proprietary.

## Author

Jignesh Lakum

## Repository

https://github.com/jigneshlakum/map-Polygon.git
