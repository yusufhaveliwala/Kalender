import React, { useState } from 'react';
import {
  CheckSquare,
  Plus,
  Circle,
  CheckCircle2,
  Clock,
  Calendar,
  Trash2,
  Edit2,
  AlertCircle,
  Filter,
  Check
} from 'lucide-react';
import { Task, TaskPriority } from '../types';
import { api } from '../lib/api';

interface TasksViewProps {
  tasks: Task[];
  onRefreshData: () => void;
  onOpenNewTaskModal: () => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  onRefreshData,
  onOpenNewTaskModal
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'high' | 'scheduled' | 'completed'>('pending');
  const [schedulingTaskId, setSchedulingTaskId] = useState<string | null>(null);
  const [scheduleDate, setScheduleDate] = useState(new Date().toISOString().split('T')[0]);
  const [scheduleStartTime, setScheduleStartTime] = useState('10:00');
  const [scheduleEndTime, setScheduleEndTime] = useState('11:30');

  const handleToggleTask = async (task: Task) => {
    const nextStatus = task.status === 'completed' ? 'not_started' : 'completed';
    try {
      await api.updateTask(task.id, { status: nextStatus });
      onRefreshData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await api.deleteTask(id);
      onRefreshData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleScheduleSlot = async (taskId: string) => {
    try {
      await api.scheduleTaskSlot(taskId, {
        date: scheduleDate,
        startTime: scheduleStartTime,
        endTime: scheduleEndTime
      });
      setSchedulingTaskId(null);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to schedule task slot');
    }
  };

  const filteredTasks = tasks.filter(t => {
    if (filter === 'pending') return t.status !== 'completed';
    if (filter === 'completed') return t.status === 'completed';
    if (filter === 'high') return (t.priority === 'urgent' || t.priority === 'high') && t.status !== 'completed';
    if (filter === 'scheduled') return Boolean(t.scheduledSlot) && t.status !== 'completed';
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-stone-800 p-6 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              Tasks, Deliverables & Deadlines
            </h1>
            <span className="px-2 py-0.5 text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded uppercase font-mono">
              Calendar Integrated
            </span>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Tasks can be directly scheduled into calendar focus slots to protect uninterrupted execution.
          </p>
        </div>

        <button
          onClick={onOpenNewTaskModal}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold rounded-xl shadow-sm transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Deliverable</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 dark:border-stone-700 pb-2">
        {(['pending', 'high', 'scheduled', 'all', 'completed'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 text-xs font-bold capitalize rounded-lg transition ${
              filter === tab
                ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {tab === 'high' ? 'High & Urgent' : tab}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="bg-white dark:bg-stone-800 rounded-2xl p-12 text-center border border-stone-200 dark:border-stone-700 space-y-3">
            <CheckSquare className="w-8 h-8 text-stone-400 mx-auto" />
            <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
              No tasks found in this view
            </h3>
            <p className="text-xs text-stone-500">
              Click "New Deliverable" to add actionable tasks.
            </p>
          </div>
        ) : (
          filteredTasks.map(task => {
            const isCompleted = task.status === 'completed';
            const isScheduling = schedulingTaskId === task.id;

            return (
              <div
                key={task.id}
                className="bg-white dark:bg-stone-800 rounded-2xl p-4 sm:p-5 border border-stone-200 dark:border-stone-700 shadow-sm transition space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      onClick={() => handleToggleTask(task)}
                      className="mt-0.5 text-stone-400 hover:text-emerald-600 focus:outline-none shrink-0"
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3
                          className={`font-bold text-sm truncate ${
                            isCompleted
                              ? 'line-through text-stone-400 dark:text-stone-500'
                              : 'text-stone-900 dark:text-stone-100'
                          }`}
                        >
                          {task.title}
                        </h3>
                        <span
                          className={`px-2 py-0.2 text-[9px] font-bold rounded uppercase font-mono ${
                            task.priority === 'urgent'
                              ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                              : task.priority === 'high'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                              : 'bg-stone-100 text-stone-700 dark:bg-stone-700 dark:text-stone-300'
                          }`}
                        >
                          {task.priority}
                        </span>
                      </div>

                      {task.description && (
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 mt-2 font-mono">
                        <span className="flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
                          <Calendar className="w-3.5 h-3.5" />
                          Due: {task.deadline}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {task.estimatedMinutes || 60}m est.
                        </span>
                        <span>•</span>
                        <span className="capitalize">{task.category}</span>
                        {task.scheduledSlot && (
                          <>
                            <span>•</span>
                            <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded font-semibold">
                              Scheduled: {task.scheduledSlot.date} ({task.scheduledSlot.startTime} – {task.scheduledSlot.endTime})
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isCompleted && !task.scheduledSlot && (
                      <button
                        onClick={() => setSchedulingTaskId(isScheduling ? null : task.id)}
                        className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900 text-indigo-600 dark:text-indigo-300 rounded-lg transition"
                      >
                        {isScheduling ? 'Cancel' : 'Schedule in Calendar'}
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="p-1.5 text-stone-400 hover:text-red-600 rounded"
                      title="Delete task"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Inline Slot Scheduler Panel */}
                {isScheduling && (
                  <div className="mt-3 p-4 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-xl border border-indigo-200 dark:border-indigo-800 space-y-3">
                    <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                      Block Time in Calendar for "{task.title}"
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-stone-500 block mb-1">
                          Date:
                        </label>
                        <input
                          type="date"
                          value={scheduleDate}
                          onChange={e => setScheduleDate(e.target.value)}
                          className="w-full text-xs p-1.5 rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-stone-500 block mb-1">
                          Start Time:
                        </label>
                        <input
                          type="time"
                          value={scheduleStartTime}
                          onChange={e => setScheduleStartTime(e.target.value)}
                          className="w-full text-xs p-1.5 rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-stone-500 block mb-1">
                          End Time:
                        </label>
                        <input
                          type="time"
                          value={scheduleEndTime}
                          onChange={e => setScheduleEndTime(e.target.value)}
                          className="w-full text-xs p-1.5 rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        onClick={() => setSchedulingTaskId(null)}
                        className="px-3 py-1 text-xs text-stone-600 rounded"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleScheduleSlot(task.id)}
                        className="px-4 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg shadow-sm"
                      >
                        Confirm Slot
                      </button>
                    </div>
                  </div>
                )}

                {/* Subtasks Progress if any */}
                {task.subtasks && task.subtasks.length > 0 && (
                  <div className="pt-2 border-t border-stone-100 dark:border-stone-700/60 space-y-1">
                    <p className="text-[11px] font-bold text-stone-500 uppercase">
                      Checklist ({task.subtasks.filter(s => s.completed).length}/{task.subtasks.length}):
                    </p>
                    <div className="space-y-1 pl-2">
                      {task.subtasks.map(sub => (
                        <div key={sub.id} className="flex items-center gap-2 text-xs">
                          <Check className={`w-3.5 h-3.5 ${sub.completed ? 'text-emerald-500' : 'text-stone-300'}`} />
                          <span className={sub.completed ? 'line-through text-stone-400' : 'text-stone-700 dark:text-stone-300'}>
                            {sub.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
