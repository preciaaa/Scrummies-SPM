/**
 * @file NotificationService.boolean.test.js
 * Unit tests for NotificationService.js using boolean read_status
 */

import { jest } from '@jest/globals';
import NotificationService from '../../services/NotificationService.js';

const supabaseClient = { from: jest.fn() };

function createSupabaseMock({ data = null, error = null } = {}) {
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    update: jest.fn(() => chain),
    order: jest.fn(() => chain),
    limit: jest.fn(() => chain),
  };
  chain.then = jest.fn((cb) => cb({ data, error }));
  chain.single = jest.fn(() => ({ data, error }));
  chain.maybeSingle = jest.fn(() => ({ data, error }));
  return chain;
}

describe('NotificationService (boolean read_status)', () => {
  let service;

  beforeEach(() => {
    service = new NotificationService({ supabase: supabaseClient });
    jest.clearAllMocks();
  });

  describe('getNotificationByUser', () => {
    it('throws an error if userId is not provided', async () => {
      await expect(service.getNotificationByUser()).rejects.toThrow('userId parameter is required');
    });

    it('returns notifications for a given user', async () => {
      const mockData = [
        { id: '1', notification: 'Hello', received_by: 'user-123', read_status: false },
        { id: '2', notification: 'World', received_by: 'user-123', read_status: true },
      ];

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: mockData }));

      const result = await service.getNotificationByUser('user-123');

      expect(result).toEqual(mockData);
      expect(supabaseClient.from).toHaveBeenCalledWith('notification');
    });

    it('throws an error if Supabase returns an error', async () => {
      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'DB error', status: 500 } }));

      await expect(service.getNotificationByUser('user-123')).rejects.toThrow('DB error');
    });
  });

  describe('updateNotificationStatus', () => {
    it('throws an error if id is not provided', async () => {
      await expect(service.updateNotificationStatus(null, true)).rejects.toThrow('Notification ID is required');
    });

    it('throws an error if read_status is not a boolean', async () => {
      await expect(service.updateNotificationStatus('1', 'read')).rejects.toThrow('readStatus must be boolean');
      await expect(service.updateNotificationStatus('1', 123)).rejects.toThrow('readStatus must be boolean');
    });

    it('updates the read_status of a notification', async () => {
      const updatedNotification = { id: '1', read_status: true };
      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [updatedNotification] }));

      const result = await service.updateNotificationStatus('1', true);

      expect(result).toEqual(updatedNotification);
      expect(supabaseClient.from).toHaveBeenCalledWith('notification');
    });

    it('throws an error if Supabase returns an error', async () => {
      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'DB error', status: 500 } }));

      await expect(service.updateNotificationStatus('1', true)).rejects.toThrow('DB error');
    });
  });
});