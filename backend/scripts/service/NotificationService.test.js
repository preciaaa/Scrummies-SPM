/**
 * @file NotificationService.test.js
 * Unit tests for NotificationService.js
 */

import { jest } from '@jest/globals';
import NotificationService from '../../services/NotificationService.js';

const supabaseClient = { from: jest.fn() };

function createSupabaseMock({ data = null, error = null } = {}) {
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    update: jest.fn(() => chain),        // <-- add this
    single: jest.fn(() => ({ data, error })),
    maybeSingle: jest.fn(() => ({ data, error })),
    order: jest.fn(() => chain),
    limit: jest.fn(() => chain),
  };
  chain.then = jest.fn((cb) => cb({ data, error }));
  return chain;
}

describe('NotificationService', () => {
  let service;

  beforeEach(() => {
    service = new NotificationService({ supabase: supabaseClient });
    jest.clearAllMocks();
  });

  describe('getNotificationByUser', () => {
    it('should throw an error if userId is not provided', async () => {
      await expect(service.getNotificationByUser()).rejects.toThrow('userId parameter is required');
    });

    it('should return notifications for a given user', async () => {
      const mockData = [
        { id: '1', message: 'Hello', received_by: 'user-123', status: 'unread' },
        { id: '2', message: 'World', received_by: 'user-123', status: 'read' },
      ];

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: mockData }));

      const result = await service.getNotificationByUser('user-123');

      expect(result).toEqual(mockData);
      expect(supabaseClient.from).toHaveBeenCalledWith('notification');
    });

    it('should throw an error if Supabase returns an error', async () => {
      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'DB error', status: 500 } }));

      await expect(service.getNotificationByUser('user-123')).rejects.toThrow('DB error');
    });
  });

  describe('updateNotificationStatus', () => {
    it('should throw an error if id is not provided', async () => {
      await expect(service.updateNotificationStatus(null, 'read')).rejects.toThrow('Notification ID is required');
    });

    it('should throw an error if status is not a string', async () => {
      await expect(service.updateNotificationStatus('1', 123)).rejects.toThrow('Status must be a string');
    });

    it('should update the status of a notification', async () => {
      const updatedNotification = { id: '1', status: 'read' };
      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [updatedNotification] }));

      const result = await service.updateNotificationStatus('1', 'read');

      expect(result).toEqual(updatedNotification);
      expect(supabaseClient.from).toHaveBeenCalledWith('notification');
    });

    it('should throw an error if Supabase returns an error', async () => {
      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'DB error', status: 500 } }));

      await expect(service.updateNotificationStatus('1', 'read')).rejects.toThrow('DB error');
    });
  });
});