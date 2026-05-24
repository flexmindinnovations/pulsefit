import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { 
  Calendar, 
  CalendarPlus, 
  Clock, 
  User, 
  Trash2, 
  X, 
  AlertTriangle,
  Clock3,
  Dumbbell
} from 'lucide-react';
import { 
  useClassSchedules, 
  useCreateClass, 
  useDeleteClass 
} from '@pulsefit/api-client';
import { i18n, SupportedLocale, isRTL } from '@pulsefit/i18n';

import Sidebar from '@/components/Sidebar';

// Standard mock calendar dates for scheduling
const calendarDates = [
  { dayName: 'Mon', dateNum: '18', dateStr: '2026-05-18' },
  { dayName: 'Tue', dateNum: '19', dateStr: '2026-05-19' },
  { dayName: 'Wed', dateNum: '20', dateStr: '2026-05-20' },
  { dayName: 'Thu', dateNum: '21', dateStr: '2026-05-21' },
  { dayName: 'Fri', dateNum: '22', dateStr: '2026-05-22' },
  { dayName: 'Sat', dateNum: '23', dateStr: '2026-05-23' }, // Today
  { dayName: 'Sun', dateNum: '24', dateStr: '2026-05-24' }
];

export default function ClassScheduler() {
  const router = useRouter();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [selectedDate, setSelectedDate] = useState('2026-05-23');
  const [showAddModal, setShowAddModal] = useState(false);
  const [currentLocale, setCurrentLocale] = useState<SupportedLocale>('en');

  // Form states
  const [className, setClassName] = useState('');
  const [trainerName, setTrainerName] = useState('');
  const [classTime, setClassTime] = useState('08:00');
  const [duration, setDuration] = useState('45');
  const [maxCapacity, setMaxCapacity] = useState('20');
  const [formError, setFormError] = useState('');

  // ── Authentication Route Guard ──
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('pulsefit_access_token');
      if (!token) {
        router.push('/login');
      } else {
        setIsAuthChecking(false);
      }
    }
  }, []);

  // ── Live API Hooks ──
  const { data: schedulesList, refetch } = useClassSchedules({ date: selectedDate });
  const createClassMutation = useCreateClass();
  const deleteClassMutation = useDeleteClass();

  useEffect(() => {
    setCurrentLocale(i18n.language as SupportedLocale);
  }, [i18n.language]);

  const isUrduRtl = isRTL(currentLocale);

  const resetForm = () => {
    setClassName('');
    setTrainerName('');
    setClassTime('08:00');
    setDuration('45');
    setMaxCapacity('20');
    setFormError('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!className || !trainerName || !classTime || !duration || !maxCapacity) {
      setFormError('All fields are required.');
      return;
    }

    createClassMutation.mutate(
      {
        name: className,
        trainer_name: trainerName,
        date: selectedDate,
        start_time: classTime,
        duration_minutes: parseInt(duration),
        max_capacity: parseInt(maxCapacity)
      },
      {
        onSuccess: () => {
          setShowAddModal(false);
          resetForm();
          refetch();
        },
        onError: (err: any) => {
          setFormError(err.response?.data?.detail ?? 'Failed to schedule class.');
        }
      }
    );
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to cancel and delete this fitness class slot?')) {
      deleteClassMutation.mutate(id, {
        onSuccess: () => refetch()
      });
    }
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-bgPrimary flex items-center justify-center text-textSecondary font-mono text-sm">
        Authenticating Secure Session...
      </div>
    );
  }

  const classes = schedulesList ?? [];

  return (
    <div 
      className={`min-h-screen bg-bgPrimary text-textPrimary flex selection:bg-volt selection:text-bgPrimary ${
        isUrduRtl ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      <Sidebar />

      {/* ── MAIN WORKSPACE ── */}
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-y-auto">
        
        <header className="border-b border-subtle bg-bgSecondary/60 backdrop-blur-md px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Calendar className="h-6 w-6 text-volt" />
            <h1 className="text-xl font-bold text-textPrimary">Group Class Scheduler</h1>
          </div>
          
          <button
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="bg-volt hover:bg-volt/95 text-bgPrimary font-bold py-2 px-4 rounded-lg text-sm transition-all duration-300 shadow-[0_0_12px_rgba(204,255,0,0.2)] flex items-center gap-2"
          >
            <CalendarPlus className="h-4 w-4" />
            <span>Create Class Slot</span>
          </button>
        </header>

        <main className="p-8 max-w-7xl w-full mx-auto space-y-6">
          
          {/* ── CALENDAR DATE PICKER STRIP ── */}
          <div className="flex flex-col gap-3">
            <h3 className={`text-xs font-mono uppercase tracking-widest text-volt font-bold ${
              isUrduRtl ? 'text-right' : ''
            }`}>
              Select Calendar Date
            </h3>
            <div className={`flex flex-wrap gap-2.5 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
              {calendarDates.map((d, index) => {
                const isActive = selectedDate === d.dateStr;
                return (
                  <button
                    key={index}
                    onClick={() => setSelectedDate(d.dateStr)}
                    className={`flex flex-col items-center justify-center p-3 rounded-lg border w-16 transition-all duration-200 ${
                      isActive 
                        ? 'bg-volt/10 border-volt text-volt shadow-[0_0_8px_rgba(204,255,0,0.15)]'
                        : 'bg-bgSecondary border-default text-textSecondary hover:border-volt/30'
                    }`}
                  >
                    <span className="text-[10px] uppercase font-bold">{d.dayName}</span>
                    <span className="text-sm font-bold font-mono mt-1">{d.dateNum}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── ACTIVE SCHEDULE FEED ── */}
          <div className="space-y-4">
            <h3 className={`text-sm font-bold text-textPrimary ${isUrduRtl ? 'text-right' : ''}`}>
              Scheduled Fitness Sessions for {selectedDate}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {classes.map((c: any) => {
                const bookingCount = c.bookings ? c.bookings.length : 0;
                const isFull = bookingCount >= c.max_capacity;
                return (
                  <div 
                    key={c.id}
                    className={`bg-bgSecondary border rounded-xl p-5 hover:border-volt/30 transition-all duration-300 flex flex-col justify-between h-56 relative overflow-hidden ${
                      isFull ? 'border-warning/30' : 'border-default'
                    }`}
                  >
                    <div>
                      {/* Name & delete */}
                      <div className={`flex items-start justify-between mb-3 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
                        <div className={`flex items-center gap-2 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
                          <Dumbbell className="h-4.5 w-4.5 text-volt" />
                          <h4 className="font-bold text-textPrimary text-base">{c.name}</h4>
                        </div>
                        <button
                          onClick={() => handleDelete(c.id)}
                          className="p-1.5 rounded-lg bg-danger/10 text-danger hover:bg-danger hover:text-white transition-all duration-200"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Time and duration */}
                      <div className={`flex items-center gap-4 text-xs text-textSecondary font-mono mt-3 ${
                        isUrduRtl ? 'flex-row-reverse' : ''
                      }`}>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{c.start_time}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock3 className="h-3.5 w-3.5" />
                          <span>{c.duration_minutes} Mins</span>
                        </div>
                      </div>

                      {/* Trainer */}
                      <div className={`flex items-center gap-1.5 text-xs text-textSecondary mt-2.5 ${
                        isUrduRtl ? 'flex-row-reverse' : ''
                      }`}>
                        <User className="h-3.5 w-3.5 text-volt" />
                        <span>Trainer: <strong>{c.trainer_name}</strong></span>
                      </div>
                    </div>

                    {/* Booking slot capacities bar */}
                    <div className="pt-4 border-t border-subtle">
                      <div className={`flex items-center justify-between text-xs font-mono mb-1.5 ${
                        isUrduRtl ? 'flex-row-reverse' : ''
                      }`}>
                        <span className="text-textSecondary">Capacity Status</span>
                        <span className={isFull ? 'text-warning font-bold' : 'text-volt font-bold'}>
                          {bookingCount} / {c.max_capacity} Booked
                        </span>
                      </div>
                      <div className="w-full bg-bgPrimary h-2 rounded-full overflow-hidden">
                        <div 
                          style={{ width: `${(bookingCount / c.max_capacity) * 100}%` }}
                          className={`h-full rounded-full ${isFull ? 'bg-warning' : 'bg-volt'}`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {classes.length === 0 && (
              <div className="p-12 text-center text-textSecondary bg-bgSecondary/10 flex flex-col items-center justify-center gap-3 rounded-lg border border-default border-dashed">
                <Calendar className="h-8 w-8 text-textMuted" />
                <span className="text-sm">No group classes scheduled on this date. Click 'Create Class Slot' to build one!</span>
              </div>
            )}
          </div>

        </main>
      </div>

      {/* ── CREATE CLASS SLOT MODAL ── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bgPrimary/80 backdrop-blur-sm">
          <div className="bg-bgSecondary border border-default rounded-xl max-w-lg w-full p-6 shadow-2xl relative overflow-hidden">
            <button 
              onClick={() => setShowAddModal(false)}
              className="absolute top-4 right-4 text-textSecondary hover:text-textPrimary p-1 rounded-lg border border-default bg-bgElevated"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-lg font-bold text-textPrimary mb-2 flex items-center gap-2">
              <CalendarPlus className="h-5 w-5 text-volt" />
              <span>Schedule Fitness Session</span>
            </h3>
            <p className="text-xs text-textSecondary mb-6">Create group slots. Members will immediately see these and can book slots on the Mobile App.</p>

            <form onSubmit={handleCreate} className="space-y-4">
              
              {formError && (
                <div className="p-3 bg-danger/10 border border-danger/20 rounded-lg text-xs text-textPrimary flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-danger shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-textSecondary mb-1.5">Class / Workout Name *</label>
                <input 
                  type="text" 
                  value={className} 
                  onChange={(e) => setClassName(e.target.value)} 
                  placeholder="e.g. HIIT Extreme Strength, Power Yoga, HRX Boxing"
                  className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-textSecondary mb-1.5">Assigned Trainer Name *</label>
                <input 
                  type="text" 
                  value={trainerName} 
                  onChange={(e) => setTrainerName(e.target.value)} 
                  placeholder="e.g. Rahul Sharma"
                  className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">Start Time *</label>
                  <input 
                    type="time" 
                    value={classTime} 
                    onChange={(e) => setClassTime(e.target.value)} 
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">Duration (Mins) *</label>
                  <select 
                    value={duration} 
                    onChange={(e) => setDuration(e.target.value)} 
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                    required
                  >
                    <option value="30">30 Mins</option>
                    <option value="45">45 Mins</option>
                    <option value="60">60 Mins</option>
                    <option value="90">90 Mins</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">Max Slots *</label>
                  <input 
                    type="number" 
                    value={maxCapacity} 
                    onChange={(e) => setMaxCapacity(e.target.value)} 
                    placeholder="20"
                    min="1"
                    max="200"
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-subtle flex items-center gap-2">
                <span className="text-xs text-textSecondary">Target Date:</span>
                <span className="text-xs font-bold text-volt font-mono">{selectedDate}</span>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={createClassMutation.isPending}
                  className="w-full bg-volt text-bgPrimary font-bold py-2.5 px-4 rounded-lg text-sm tracking-wide transition-all duration-300"
                >
                  {createClassMutation.isPending ? 'Scheduling slot...' : 'Publish Group Session'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
