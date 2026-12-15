import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app.js';
import { TEST_USERS } from './global-setup.js';

let app: Express | null = null;

export function getApp(): Express {
  if (!app) app = createApp();
  return app;
}

export interface AuthedRequest {
  get: (path: string) => request.Test;
  post: (path: string, body?: unknown) => request.Test;
  patch: (path: string, body?: unknown) => request.Test;
  put: (path: string, body?: unknown) => request.Test;
  delete: (path: string) => request.Test;
}

export function authed(userId: string | null): AuthedRequest {
  const token = userId ? `test-token-${userId}` : null;
  const withToken = (req: request.Test): request.Test =>
    token ? req.set('Authorization', `Bearer ${token}`) : req;

  return {
    get: (path) => withToken(request(getApp()).get(path)),
    post: (path, body) => withToken(request(getApp()).post(path).send(body)),
    patch: (path, body) => withToken(request(getApp()).patch(path).send(body)),
    put: (path, body) => withToken(request(getApp()).put(path).send(body)),
    delete: (path) => withToken(request(getApp()).delete(path)),
  };
}

export const asAdmin = () => authed(TEST_USERS.admin.id);
export const asAlice = () => authed(TEST_USERS.alice.id);
export const asBob = () => authed(TEST_USERS.bob.id);
export const asGuest = () => authed(null);
