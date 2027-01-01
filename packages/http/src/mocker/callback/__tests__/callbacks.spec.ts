import fetch from 'node-fetch';
import { runCallback } from '../callbacks';
import { mapValues } from 'lodash';
import { HttpParamStyles } from '@stoplight/types';
import { faker } from '@faker-js/faker/locale/en';

jest.mock('node-fetch');

describe('runCallback()', () => {
  const logger: any = {
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('callback invocation was correct', () => {
    it('runs without logging violations', async () => {
      const headers = { 'content-type': 'application/json' };
      (fetch as unknown as jest.Mock).mockResolvedValue({
        status: 200,
        headers: { get: (n: string) => headers[n], raw: () => mapValues(headers, (h: string) => h.split(' ')) },
        json: jest.fn().mockResolvedValue({ test: 'test' }),
      } as any);

      await runCallback({
        callback: {
          key: 'test callback',
          method: 'get',
          path: 'http://example.com/{$method}/{$statusCode}/{$response.body#/id}/{$request.header.content-type}',
          id: '1',
          responses: [
            {
              id: faker.word.sample(),
              code: '200',
              contents: [{ id: faker.word.sample(), mediaType: 'application/json' }],
            },
          ],
          request: {
            body: {
              id: faker.word.sample(),
              contents: [
                {
                  id: faker.word.sample(),
                  mediaType: 'application/json',
                  examples: [{ id: faker.word.sample(), key: 'e1', value: { about: 'something' } }],
                },
              ],
            },
          },
        },
        request: {
          body: '',
          headers: {
            'content-type': 'weird/content',
          },
          method: 'get',
          url: { path: '/subscribe' },
        },
        response: {
          statusCode: 200,
          body: { id: 5 },
        },
      })(logger)();

      expect(fetch).toHaveBeenCalledWith('http://example.com/get/200/5/weird/content', {
        method: 'get',
        body: '{"about":"something"}',
        headers: { 'content-type': 'application/json' },
      });
      expect(logger.info).toHaveBeenCalledTimes(2);
      expect(logger.error).not.toHaveBeenCalled();
      expect(logger.warn).not.toHaveBeenCalled();
    });
  });

  describe('callback response is incorrect', () => {
    it('logs violations', async () => {
      const headers = { 'content-type': 'application/json', test: 'test' };
      (fetch as unknown as jest.Mock).mockResolvedValue({
        status: 200,
        headers: { get: (n: string) => headers[n], raw: () => mapValues(headers, (h: string) => h.split(' ')) },
        json: jest.fn().mockResolvedValue({ test: 'test' }),
      } as any);

      await runCallback({
        callback: {
          key: 'test callback',
          method: 'get',
          path: 'http://example.com/{$method}/{$statusCode}/{$response.body#/id}/{$request.header.content-type}',
          id: '1',
          responses: [
            {
              id: faker.word.sample(),
              code: '200',
              headers: [
                {
                  id: faker.word.sample(),
                  name: 'test',
                  style: HttpParamStyles.Simple,
                  deprecated: true,
                  schema: { type: 'string', enum: ['a'] },
                },
              ],
              contents: [
                {
                  id: faker.word.sample(),
                  mediaType: 'application/json',
                  schema: { type: 'object', properties: { test: { type: 'string', maxLength: 3 } } },
                },
              ],
            },
          ],
          request: {
            body: {
              id: faker.word.sample(),
              contents: [
                {
                  id: faker.word.sample(),
                  mediaType: 'application/json',
                  examples: [{ id: faker.word.sample(), key: 'e1', value: { about: 'something' } }],
                },
              ],
            },
          },
        },
        request: {
          body: '',
          headers: {
            'content-type': 'weird/content',
          },
          method: 'get',
          url: { path: '/subscribe' },
        },
        response: {
          statusCode: 200,
          body: { id: 5 },
        },
      })(logger)();

      expect(fetch).toHaveBeenCalledWith('http://example.com/get/200/5/weird/content', {
        method: 'get',
        body: '{"about":"something"}',
        headers: { 'content-type': 'application/json' },
      });
      expect(logger.warn).toHaveBeenNthCalledWith(
        1,
        { name: 'VALIDATOR' },
        'Violation: header.test Header param test is deprecated'
      );
      expect(logger.error).toHaveBeenNthCalledWith(
        1,
        { name: 'VALIDATOR' },
        'Violation: body.test Response body property test must NOT have more than 3 characters'
      );
      expect(logger.error).toHaveBeenNthCalledWith(
        2,
        { name: 'VALIDATOR' },
        'Violation: header.test Response header parameter test must be equal to one of the allowed values: a'
      );
    });
  });

  describe('callback request defines neither body nor headers', () => {
    it('makes request without body and headers', async () => {
      const headers = { 'content-type': 'application/json' };
      (fetch as unknown as jest.Mock).mockResolvedValue({
        status: 200,
        headers: { get: (n: string) => headers[n], raw: () => mapValues(headers, (h: string) => h.split(' ')) },
        json: jest.fn().mockResolvedValue({ test: 'test' }),
      } as any);

      await runCallback({
        callback: {
          key: 'test callback',
          method: 'get',
          path: 'http://example.com/{$method}/{$statusCode}/{$response.body#/id}/{$request.header.content-type}',
          id: '1',
          responses: [{ id: faker.word.sample(), code: '200' }],
        },
        request: {
          body: '',
          headers: {
            'content-type': 'weird/content',
          },
          method: 'get',
          url: { path: '/subscribe' },
        },
        response: {
          statusCode: 200,
          body: { id: 5 },
        },
      })(logger)();

      expect(fetch).toHaveBeenCalledWith('http://example.com/get/200/5/weird/content', { method: 'get' });
    });
  });

  describe('callback path uses runtime expressions from a urlencoded request body', () => {
    it('resolves $request.body expressions when the body is a deserialized object', async () => {
      const headers = { 'content-type': 'application/json' };
      (fetch as unknown as jest.Mock).mockResolvedValue({
        status: 200,
        headers: { get: (n: string) => headers[n], raw: () => mapValues(headers, (h: string) => h.split(' ')) },
        json: jest.fn().mockResolvedValue({ test: 'test' }),
      } as any);

      await runCallback({
        callback: {
          key: 'test callback',
          method: 'post',
          path: '{$request.body#/url}?token={$request.body#/token}',
          id: '1',
          responses: [{ id: faker.word.sample(), code: '200' }],
        },
        request: {
          body: { url: 'http://localhost:4011/notify', token: 'secret' },
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
          },
          method: 'post',
          url: { path: '/invoices/123/subscribe' },
        },
        response: {
          statusCode: 200,
          body: { id: 5 },
        },
      })(logger)();

      expect(fetch).toHaveBeenCalledWith('http://localhost:4011/notify?token=secret', { method: 'post' });
    });
  });
});
