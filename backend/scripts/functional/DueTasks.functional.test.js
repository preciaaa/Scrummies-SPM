import { jest } from '@jest/globals';
import { checkUpcomingDeadlines, checkOverdueTasks } from '../../lib/dueTasks.js';

jest.setTimeout(30000);

describe('Due Tasks Monitoring - Functional Tests', () => {
  let mockSupabase;
  let mockNotificationService;

  beforeEach(() => {
    // Mock Supabase client
    mockSupabase = {
      from: jest.fn((table) => {
        if (table === 'task') {
          return {
            select: jest.fn(() => ({
              in: jest.fn(() => ({
                gte: jest.fn(() => ({
                  lte: jest.fn(() => ({
                    data: [],
                    error: null
                  }))
                })),
                lt: jest.fn(() => ({
                  is: jest.fn(() => ({
                    data: [],
                    error: null
                  }))
                }))
              })),
              eq: jest.fn(() => ({
                data: [],
                error: null
              }))
            }))
          };
        } else if (table === 'notification') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    gte: jest.fn(() => ({
                      data: [],
                      error: null
                    }))
                  }))
                }))
              }))
            }))
          };
        } else if (table === 'profiles') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                data: [],
                error: null
              })),
              in: jest.fn(() => ({
                data: [],
                error: null
              }))
            }))
          };
        } else if (table === 'task_collaborator') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                data: [],
                error: null
              }))
            }))
          };
        }
        return {};
      })
    };

    // Mock Notification Service
    mockNotificationService = {
      createNotification: jest.fn().mockResolvedValue({ id: 'notification-id' }),
      createOrUpdateOverdueNotification: jest.fn().mockResolvedValue({ id: 'overdue-notification-id' })
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('User Story: Check Upcoming Deadlines', () => {
    test('should return empty array when no upcoming deadlines', async () => {
      const result = await checkUpcomingDeadlines(mockNotificationService, mockSupabase);
      
      expect(result).toEqual([]);
      expect(mockSupabase.from).toHaveBeenCalledWith('task');
    });

    test('should detect tasks due in next 24 hours', async () => {
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 12 * 60 * 60 * 1000);
      
      const upcomingTasks = [
        {
          id: 'task-1',
          title: 'Important Task',
          owner: 'user-1',
          createdBy: 'user-1',
          status: 'ongoing',
          deadline: tomorrow.toISOString()
        }
      ];

      mockSupabase.from = jest.fn((table) => {
        if (table === 'task') {
          return {
            select: jest.fn(() => ({
              in: jest.fn(() => ({
                gte: jest.fn(() => ({
                  lte: jest.fn(() => Promise.resolve({
                    data: upcomingTasks,
                    error: null
                  }))
                }))
              }))
            }))
          };
        } else if (table === 'notification') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    gte: jest.fn(() => Promise.resolve({
                      data: [],
                      error: null
                    }))
                  }))
                }))
              }))
            }))
          };
        }
        return {};
      });

      const result = await checkUpcomingDeadlines(mockNotificationService, mockSupabase);
      
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('task-1');
      expect(mockNotificationService.createNotification).toHaveBeenCalled();
    });

    test('should not create duplicate notifications for same task on same day', async () => {
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 12 * 60 * 60 * 1000);
      
      const upcomingTasks = [
        {
          id: 'task-2',
          title: 'Duplicate Check Task',
          owner: 'user-2',
          createdBy: 'user-2',
          status: 'ongoing',
          deadline: tomorrow.toISOString()
        }
      ];

      mockSupabase.from = jest.fn((table) => {
        if (table === 'task') {
          return {
            select: jest.fn(() => ({
              in: jest.fn(() => ({
                gte: jest.fn(() => ({
                  lte: jest.fn(() => Promise.resolve({
                    data: upcomingTasks,
                    error: null
                  }))
                }))
              }))
            }))
          };
        } else if (table === 'notification') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    gte: jest.fn(() => Promise.resolve({
                      data: [{ id: 'existing-notification' }],
                      error: null
                    }))
                  }))
                }))
              }))
            }))
          };
        }
        return {};
      });

      const result = await checkUpcomingDeadlines(mockNotificationService, mockSupabase);
      
      expect(result).toHaveLength(1);
      expect(mockNotificationService.createNotification).not.toHaveBeenCalled();
    });

    test('should handle tasks with different statuses', async () => {
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 12 * 60 * 60 * 1000);
      
      const statuses = ['ongoing', 'unassigned', 'under review'];
      
      for (const status of statuses) {
        const tasks = [{
          id: `task-${status}`,
          title: `${status} Task`,
          owner: 'user-1',
          createdBy: 'user-1',
          status: status,
          deadline: tomorrow.toISOString()
        }];

        mockSupabase.from = jest.fn((table) => {
          if (table === 'task') {
            return {
              select: jest.fn(() => ({
                in: jest.fn(() => ({
                  gte: jest.fn(() => ({
                    lte: jest.fn(() => Promise.resolve({
                      data: tasks,
                      error: null
                    }))
                  }))
                }))
              }))
            };
          } else if (table === 'notification') {
            return {
              select: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    eq: jest.fn(() => ({
                      gte: jest.fn(() => Promise.resolve({
                        data: [],
                        error: null
                      }))
                    }))
                  }))
                }))
              }))
            };
          }
          return {};
        });

        const result = await checkUpcomingDeadlines(mockNotificationService, mockSupabase);
        expect(result).toHaveLength(1);
      }
    });

    test('should handle database errors gracefully', async () => {
      mockSupabase.from = jest.fn(() => ({
        select: jest.fn(() => ({
          in: jest.fn(() => ({
            gte: jest.fn(() => ({
              lte: jest.fn(() => Promise.resolve({
                data: null,
                error: new Error('Database connection failed')
              }))
            }))
          }))
        }))
      }));

      await expect(checkUpcomingDeadlines(mockNotificationService, mockSupabase))
        .rejects.toThrow('Database connection failed');
    });
  });

  describe('User Story: Check Overdue Tasks', () => {
    test('should return empty array when no overdue tasks', async () => {
      const result = await checkOverdueTasks(mockNotificationService, mockSupabase);
      
      expect(result).toEqual([]);
      expect(mockSupabase.from).toHaveBeenCalledWith('task');
    });

    test('should detect overdue tasks and notify appropriate users', async () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      const overdueTasks = [
        {
          id: 'overdue-task-1',
          title: 'Overdue Task',
          owner: 'user-1',
          createdBy: 'user-1',
          status: 'ongoing',
          deadline: yesterday.toISOString(),
          completed_datetime: null,
          parent_task_id: null
        }
      ];

      mockSupabase.from = jest.fn((table) => {
        if (table === 'task') {
          return {
            select: jest.fn(() => ({
              in: jest.fn(() => ({
                lt: jest.fn(() => ({
                  is: jest.fn(() => Promise.resolve({
                    data: overdueTasks,
                    error: null
                  }))
                }))
              }))
            }))
          };
        } else if (table === 'profiles') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => Promise.resolve({
                data: [],
                error: null
              })),
              in: jest.fn(() => Promise.resolve({
                data: [
                  {
                    id: 'user-1',
                    role_id: 3,
                    department_id: 1,
                    fullname: 'Test User'
                  }
                ],
                error: null
              }))
            }))
          };
        } else if (table === 'task_collaborator') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => Promise.resolve({
                data: [],
                error: null
              }))
            }))
          };
        } else if (table === 'notification') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    gte: jest.fn(() => Promise.resolve({
                      data: [],
                      error: null
                    }))
                  }))
                }))
              }))
            }))
          };
        }
        return {};
      });

      const result = await checkOverdueTasks(mockNotificationService, mockSupabase);
      
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('overdue-task-1');
    });

    test('should handle overdue subtasks differently', async () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      const overdueSubtask = [{
        id: 'overdue-subtask-1',
        title: 'Overdue Subtask',
        owner: 'user-1',
        createdBy: 'user-1',
        status: 'ongoing',
        deadline: yesterday.toISOString(),
        completed_datetime: null,
        parent_task_id: 'parent-task-id'
      }];

      mockSupabase.from = jest.fn((table) => {
        if (table === 'task') {
          return {
            select: jest.fn(() => ({
              in: jest.fn(() => ({
                lt: jest.fn(() => ({
                  is: jest.fn(() => Promise.resolve({
                    data: overdueSubtask,
                    error: null
                  }))
                }))
              }))
            }))
          };
        } else if (table === 'profiles') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => Promise.resolve({
                data: [],
                error: null
              })),
              in: jest.fn(() => Promise.resolve({
                data: [
                  {
                    id: 'user-1',
                    role_id: 3,
                    department_id: 1,
                    fullname: 'Test User'
                  }
                ],
                error: null
              }))
            }))
          };
        } else if (table === 'task_collaborator') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => Promise.resolve({
                data: [],
                error: null
              }))
            }))
          };
        } else if (table === 'notification') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    gte: jest.fn(() => Promise.resolve({
                      data: [],
                      error: null
                    }))
                  }))
                }))
              }))
            }))
          };
        }
        return {};
      });

      const result = await checkOverdueTasks(mockNotificationService, mockSupabase);
      
      expect(result).toHaveLength(1);
      expect(result[0].parent_task_id).toBe('parent-task-id');
    });

    test('should notify managers for employee tasks', async () => {
      const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      
      const overdueTasks = [{
        id: 'employee-task',
        title: 'Employee Overdue Task',
        owner: 'employee-1',
        createdBy: 'employee-1',
        status: 'ongoing',
        deadline: yesterday.toISOString(),
        completed_datetime: null,
        parent_task_id: null
      }];

      mockSupabase.from = jest.fn((table) => {
        if (table === 'task') {
          return {
            select: jest.fn(() => ({
              in: jest.fn(() => ({
                lt: jest.fn(() => ({
                  is: jest.fn(() => Promise.resolve({
                    data: overdueTasks,
                    error: null
                  }))
                }))
              }))
            }))
          };
        } else if (table === 'profiles') {
          return {
            select: jest.fn((...args) => {
              const firstCall = args[0];
              // Check if it's the detailed profile query (includes fullname)
              if (firstCall && firstCall.includes('fullname')) {
                // Profiles query for recipients
                return {
                  in: jest.fn(() => Promise.resolve({
                    data: [
                      {
                        id: 'employee-1',
                        role_id: 3,
                        department_id: 1,
                        fullname: 'Employee User'
                      }
                    ],
                    error: null
                  }))
                };
              } else {
                // Managers query
                return {
                  eq: jest.fn(() => Promise.resolve({
                    data: [
                      {
                        id: 'manager-1',
                        role_id: 2,
                        department_id: 1
                      }
                    ],
                    error: null
                  }))
                };
              }
            })
          };
        } else if (table === 'task_collaborator') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => Promise.resolve({
                data: [],
                error: null
              }))
            }))
          };
        } else if (table === 'notification') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    gte: jest.fn(() => Promise.resolve({
                      data: [],
                      error: null
                    }))
                  }))
                }))
              }))
            }))
          };
        }
        return {};
      });

      const result = await checkOverdueTasks(mockNotificationService, mockSupabase);
      
      expect(result).toHaveLength(1);
    });

    test('should handle database errors in overdue check', async () => {
      mockSupabase.from = jest.fn(() => ({
        select: jest.fn(() => ({
          in: jest.fn(() => ({
            lt: jest.fn(() => ({
              is: jest.fn(() => Promise.resolve({
                data: null,
                error: new Error('Query failed')
              }))
            }))
          }))
        }))
      }));

      const result = await checkOverdueTasks(mockNotificationService, mockSupabase);
      
      expect(result).toEqual([]);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('should handle tasks with null owner using createdBy', async () => {
      const tomorrow = new Date(Date.now() + 12 * 60 * 60 * 1000);
      
      const tasks = [{
        id: 'task-no-owner',
        title: 'Task without owner',
        owner: null,
        createdBy: 'creator-1',
        status: 'unassigned',
        deadline: tomorrow.toISOString()
      }];

      mockSupabase.from = jest.fn((table) => {
        if (table === 'task') {
          return {
            select: jest.fn(() => ({
              in: jest.fn(() => ({
                gte: jest.fn(() => ({
                  lte: jest.fn(() => Promise.resolve({
                    data: tasks,
                    error: null
                  }))
                }))
              }))
            }))
          };
        } else if (table === 'notification') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    gte: jest.fn(() => Promise.resolve({
                      data: [],
                      error: null
                    }))
                  }))
                }))
              }))
            }))
          };
        }
        return {};
      });

      const result = await checkUpcomingDeadlines(mockNotificationService, mockSupabase);
      
      expect(result).toHaveLength(1);
      expect(mockNotificationService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          received_by: 'creator-1'
        })
      );
    });

    test('should skip tasks with no owner or createdBy', async () => {
      const tomorrow = new Date(Date.now() + 12 * 60 * 60 * 1000);
      
      const tasks = [{
        id: 'orphan-task',
        title: 'Orphan Task',
        owner: null,
        createdBy: null,
        status: 'unassigned',
        deadline: tomorrow.toISOString()
      }];

      mockSupabase.from = jest.fn((table) => {
        if (table === 'task') {
          return {
            select: jest.fn(() => ({
              in: jest.fn(() => ({
                gte: jest.fn(() => ({
                  lte: jest.fn(() => Promise.resolve({
                    data: tasks,
                    error: null
                  }))
                }))
              }))
            }))
          };
        }
        return {};
      });

      const result = await checkUpcomingDeadlines(mockNotificationService, mockSupabase);
      
      expect(result).toHaveLength(1);
      expect(mockNotificationService.createNotification).not.toHaveBeenCalled();
    });

    test('should handle notification creation failure gracefully', async () => {
      const tomorrow = new Date(Date.now() + 12 * 60 * 60 * 1000);
      
      const tasks = [{
        id: 'task-notify-error',
        title: 'Notification Error Task',
        owner: 'user-1',
        createdBy: 'user-1',
        status: 'ongoing',
        deadline: tomorrow.toISOString()
      }];

      mockSupabase.from = jest.fn((table) => {
        if (table === 'task') {
          return {
            select: jest.fn(() => ({
              in: jest.fn(() => ({
                gte: jest.fn(() => ({
                  lte: jest.fn(() => Promise.resolve({
                    data: tasks,
                    error: null
                  }))
                }))
              }))
            }))
          };
        } else if (table === 'notification') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    gte: jest.fn(() => Promise.resolve({
                      data: [],
                      error: null
                    }))
                  }))
                }))
              }))
            }))
          };
        }
        return {};
      });

      mockNotificationService.createNotification.mockRejectedValueOnce(
        new Error('Notification service error')
      );

      const result = await checkUpcomingDeadlines(mockNotificationService, mockSupabase);
      
      expect(result).toHaveLength(1);
    });
  });
});
