
import { HealthController, SERVICE_NAME } from './health.controller';

describe('HealthController', () => {
  it('reports ok with the service name', () => {
    const controller = new HealthController();
    expect(controller.check()).toEqual({ status: 'ok', service: 'notification-service' });
    expect(SERVICE_NAME).toBe('notification-service');
  });
});
