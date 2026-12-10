/**
 * One fixed size for homepage slide pictures (5:2). The admin cropper exports
 * this size, the upload API enforces it for the `hero` folder, and the
 * storefront frames every slide at this ratio.
 */
export const HERO_IMAGE = {
  width: 2000,
  height: 800,
  /** Fills the sides when a picture is zoomed out to show all of it. */
  background: '#FBF6E9'
} as const;
