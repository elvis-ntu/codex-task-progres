// All Task Progress runtime components report the release version of this checkout.
import pkg from './package.json' with { type: 'json' };
export const PRODUCT_VERSION = pkg.version;
if (typeof PRODUCT_VERSION !== 'string' || !/^\d+\.\d+\.\d+$/.test(PRODUCT_VERSION)) {
  throw new Error('Invalid Task Progress product version');
}
