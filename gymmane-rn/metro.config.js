const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The exercise-art frames ship as .txt files (one SVG path per line), exactly as
// Flutter loads them from assets/art/. Metro must treat them as assets, not as
// source, so the bundle only carries URLs and the frames load on demand.
config.resolver.assetExts = [...new Set([...config.resolver.assetExts, 'txt'])];

module.exports = config;
