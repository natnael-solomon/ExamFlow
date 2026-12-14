
import { HealthController, SERVICE_NAME } from './health.controller';

describe('HealthController', () => {
  it('reports ok with the service name', () => {
    const controller = new HealthController();
    expect(controller.check()).toEqual({ status: 'ok', service: 'question-bank-service' });
    expect(SERVICE_NAME).toBe('question-bank-service');
  });
});
