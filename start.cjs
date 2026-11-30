/* CommonJS launcher for hosts that start apps with require() (e.g. Hostinger / Passenger).
   The server itself is an ES module with top-level await, which require() cannot load on Node 20,
   so we load it with a dynamic import() instead. Use this file as the "Entry file". */
import('./server/index.js').catch((err) => {
  console.error('[start] The server failed to start:', err);
  process.exit(1);
});
