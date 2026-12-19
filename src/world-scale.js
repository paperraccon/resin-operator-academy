// Shared world units and geographic anchor for the city and factory scene.
// One Three.js world unit represents one real-world metre.
export const WORLD_METERS_PER_UNIT = 1;

// Public address reference for Kronochem's Mogilev site (Schmidta Ave 45).
// This is an address coordinate, NOT a surveyed plot centroid or cadastral boundary.
export const FACTORY_WORLD_ORIGIN = Object.freeze({ longitude: 30.334948, latitude: 53.822437 });

// Kronochem's FEZ plot is documented as approximately 6 hectares.
export const FACTORY_SITE_AREA_SQM = 60000;
export const FACTORY_SITE_CLEAR_RADIUS_METERS = 140;

// Current first-person training hall footprint, not the full 6-hectare factory site.
export const FACTORY_FLOOR_WIDTH_METERS = 180;
export const FACTORY_FLOOR_DEPTH_METERS = 140;
