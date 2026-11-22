import { stopWithoutSettings } from '@/settings/stop-without-settings';

describe('stopWithoutSettings', () => {
  const completeEnvironment = {
    INTERNAL_API_ADDRESS: 'http://localhost:3000/api',
    API_ADDRESS_TEMPLATE: 'http://{pageHost}:3000/api',
    REQUEST_HOST_HEADER: 'x-request-host',
  };

  beforeEach(() => {
    vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('stops the server, naming what is missing, when a setting is missing', () => {
    vi.stubEnv(
      'INTERNAL_API_ADDRESS',
      completeEnvironment.INTERNAL_API_ADDRESS,
    );
    vi.stubEnv('API_ADDRESS_TEMPLATE', '');
    vi.stubEnv('REQUEST_HOST_HEADER', completeEnvironment.REQUEST_HOST_HEADER);

    stopWithoutSettings();

    expect(console.error).toHaveBeenCalledWith(
      'Missing required settings: API_ADDRESS_TEMPLATE',
    );
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('lets the server run when every setting is there', () => {
    vi.stubEnv(
      'INTERNAL_API_ADDRESS',
      completeEnvironment.INTERNAL_API_ADDRESS,
    );
    vi.stubEnv(
      'API_ADDRESS_TEMPLATE',
      completeEnvironment.API_ADDRESS_TEMPLATE,
    );
    vi.stubEnv('REQUEST_HOST_HEADER', completeEnvironment.REQUEST_HOST_HEADER);

    stopWithoutSettings();

    expect(process.exit).not.toHaveBeenCalled();
  });
});
