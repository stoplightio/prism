// Node's `cluster` module has no `default` export. The CLI is compiled without esModuleInterop, so a default import of it
// is undefined at runtime and Prism fails to start (#2763).
const mockSetupPrimary = jest.fn();
const mockFork = jest.fn(() => ({ process: { stdout: null } }));

jest.mock('node:cluster', () => ({
  isPrimary: true,
  setupPrimary: mockSetupPrimary,
  fork: mockFork,
}));

jest.mock('@stoplight/prism-http', () => ({ getHttpOperationsFromSpec: jest.fn() }));
jest.mock('@stoplight/prism-http-server', () => ({ createServer: jest.fn() }));

import { createMultiProcessPrism } from '../createServer';

describe('createMultiProcessPrism()', () => {
  it('starts a worker from the primary process using the real cluster module shape', async () => {
    await createMultiProcessPrism({ verboseLevel: 'info' } as never);

    expect(mockSetupPrimary).toHaveBeenCalledWith({ silent: true });
    expect(mockFork).toHaveBeenCalledTimes(1);
  });
});
