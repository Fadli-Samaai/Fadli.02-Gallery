// HOME_VIEW controls what the root path "/" shows.
// Switch to 'grid' to serve the flat masonry view on "/" instead of the showroom.
// Both views are always reachable at /showroom and /grid regardless of this setting.
// Change takes effect after a rebuild and redeploy.
export const HOME_VIEW: 'showroom' | 'grid' = 'showroom'

// Number of photos per room in the showroom. Tune this once frames are on walls.
export const PHOTOS_PER_ROOM = 20

// Width (px) used when requesting textures from wsrv.nl for the 3D scene.
export const TEXTURE_WIDTH = 1024
