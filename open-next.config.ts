import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Prerendered pages are served straight from the Worker static assets. No KV, no database:
// the app stores nothing. The IDF data is read from Stormwatch at the same origin.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
