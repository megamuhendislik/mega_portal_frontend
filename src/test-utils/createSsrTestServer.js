import { createServer } from 'vite';

// These tests only load JSX through ssrLoadModule. Parallel node:test workers
// don't need a shared HMR port, file watchers or a scan of the browser entry.
export function createSsrTestServer() {
    return createServer({
        configFile: false,
        esbuild: { jsx: 'automatic' },
        appType: 'custom',
        server: { middlewareMode: true, ws: false, hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true, include: [] },
    });
}
