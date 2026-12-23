import { createServer } from 'vite';

// Keep Vite in the test runner process, so Windows cleanup does not depend on
// recursively terminating an npm -> cmd -> node process tree.
export default async function setup() {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 1421, strictPort: true },
  });
  await server.listen();
  return async () => { await server.close(); };
}
