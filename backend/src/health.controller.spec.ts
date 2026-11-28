import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { HealthController } from './health.controller';

async function buildController(query: jest.Mock) {
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [{ provide: DataSource, useValue: { query } }],
  }).compile();
  return moduleRef.get(HealthController);
}

describe('HealthController', () => {
  it('retourne ok quand la base répond', async () => {
    const controller = await buildController(jest.fn().mockResolvedValue([{ '?column?': 1 }]));
    await expect(controller.check()).resolves.toEqual({ status: 'ok', db: 'up' });
  });

  it('lève une erreur 503 quand la base est injoignable', async () => {
    const controller = await buildController(jest.fn().mockRejectedValue(new Error('connexion refusée')));
    await expect(controller.check()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
