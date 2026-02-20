import { Calendar as CalendarIcon, Clock, Video } from 'lucide-react';
import { mockPatients } from '../utils/mockData';

export default function Appointments() {
    const morningSlots = mockPatients.slice(0, 2);
    const eveningSlots = mockPatients.slice(2, 4);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-800">Appointments</h2>
                <div className="flex items-center space-x-2 bg-white px-3 py-2 rounded-lg border border-gray-200">
                    <CalendarIcon className="text-gray-500 h-5 w-5" />
                    <span className="text-sm font-medium text-gray-700">Today, Oct 24</span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Morning Session */}
                <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-700 flex items-center">
                        <span className="h-2 w-2 rounded-full bg-yellow-400 mr-2"></span>
                        Morning Session (09:00 - 13:00)
                    </h3>
                    {morningSlots.map((p, i) => (
                        <AppointmentCard key={p.id} patient={p} time={`09:${30 + (i * 30)} AM`} />
                    ))}
                </div>

                {/* Evening Session */}
                <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-700 flex items-center">
                        <span className="h-2 w-2 rounded-full bg-indigo-500 mr-2"></span>
                        Evening Session (17:00 - 21:00)
                    </h3>
                    {eveningSlots.map((p, i) => (
                        <AppointmentCard key={p.id} patient={p} time={`05:${15 + (i * 15)} PM`} />
                    ))}
                </div>
            </div>
        </div>
    );
}

function AppointmentCard({ patient, time }) {
    return (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between hover:shadow-md transition-shadow">
            <div className="flex items-center">
                <div className="mr-4 text-center min-w-[3rem]">
                    <span className="block text-sm font-bold text-gray-900">{time}</span>
                    <span className="text-xs text-gray-400">Scheduled</span>
                </div>
                <div className="h-10 w-1 bg-blue-500 rounded-full mr-4"></div>
                <div>
                    <h4 className="text-sm font-bold text-gray-900">{patient.name}</h4>
                    <p className="text-xs text-gray-500">{patient.condition}</p>
                </div>
            </div>
            <div className="flex gap-2">
                <button className="p-2 text-gray-400 hover:text-blue-600 bg-gray-50 hover:bg-blue-50 rounded-lg">
                    <Video className="h-4 w-4" />
                </button>
                <button className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg">
                    Check In
                </button>
            </div>
        </div>
    )
}
