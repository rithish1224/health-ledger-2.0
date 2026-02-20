import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { QrCode, LogOut, FileText, Calendar, Users, Home, Layout } from 'lucide-react';
import QRScanner from '../components/QRScanner';
import PatientList from './PatientList';
import PrescriptionForm from './PrescriptionForm';
import PrescriptionTemplates from './PrescriptionTemplates';
import Appointments from './Appointments';

export default function Dashboard() {
    const { user, logout } = useAuth();
    const [showScanner, setShowScanner] = useState(false);
    const [activeView, setActiveView] = useState('overview');

    const handleScan = (data) => {
        console.log('Scanned data:', data);
        setShowScanner(false);
        alert(`Scanned: ${data}. Verifying consent...`);
        // Here we would verify signature and fetch record
    };

    const renderContent = () => {
        switch (activeView) {
            case 'patients':
                return <PatientList />;
            case 'prescriptions':
                return <PrescriptionForm />;
            case 'templates':
                return <PrescriptionTemplates />;
            case 'appointments':
                return <Appointments />;
            case 'overview':
            default:
                return (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <StatCard title="Today's Appointments" value="12" color="bg-blue-500" />
                        <StatCard title="Pending Reports" value="5" color="bg-orange-500" />
                        <StatCard title="Emergency Cases" value="2" color="bg-red-500" />
                    </div>
                );
        }
    };

    return (
        <div className="flex h-screen bg-gray-50">
            {/* Sidebar */}
            <div className="w-64 bg-white shadow-lg z-10 flex flex-col">
                <div className="p-6 border-b border-gray-100">
                    <h1 className="text-2xl font-bold text-blue-600">MediCure</h1>
                    <p className="text-xs text-gray-500 mt-1">Hospital: {user?.hospital}</p>
                </div>

                <nav className="flex-1 p-4 space-y-2">
                    <NavItem
                        icon={<Home />}
                        label="Overview"
                        active={activeView === 'overview'}
                        onClick={() => setActiveView('overview')}
                    />
                    <NavItem
                        icon={<Users />}
                        label="Patients"
                        active={activeView === 'patients'}
                        onClick={() => setActiveView('patients')}
                    />
                    <NavItem
                        icon={<Calendar />}
                        label="Appointments"
                        active={activeView === 'appointments'}
                        onClick={() => setActiveView('appointments')}
                    />
                    <NavItem
                        icon={<FileText />}
                        label="Prescriptions"
                        active={activeView === 'prescriptions'}
                        onClick={() => setActiveView('prescriptions')}
                    />
                    <NavItem
                        icon={<Layout />}
                        label="Templates"
                        active={activeView === 'templates'}
                        onClick={() => setActiveView('templates')}
                    />
                </nav>

                <div className="p-4 border-t border-gray-100">
                    <button
                        onClick={() => setShowScanner(true)}
                        className="w-full flex items-center justify-center p-3 mb-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-md"
                    >
                        <QrCode className="mr-2 h-5 w-5" />
                        Scan Patient
                    </button>

                    <button
                        onClick={logout}
                        className="w-full flex items-center justify-start p-3 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                        <LogOut className="mr-2 h-5 w-5" />
                        Sign Out
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 overflow-auto">
                <header className="bg-white shadow-sm p-6 flex justify-between items-center mb-6">
                    <h2 className="text-xl font-semibold text-gray-800">
                        {activeView.charAt(0).toUpperCase() + activeView.slice(1)}
                    </h2>
                    <div className="flex items-center space-x-4">
                        <div className="text-right">
                            <p className="text-sm font-medium text-gray-900">{user?.name}</p>
                            <p className="text-xs text-gray-500">{user?.role}</p>
                        </div>
                        <div className="h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center text-gray-500">
                            <Users className="h-6 w-6" />
                        </div>
                    </div>
                </header>

                <main className="px-6 pb-6">
                    {renderContent()}
                </main>
            </div>

            {showScanner && (
                <QRScanner
                    onScan={handleScan}
                    onClose={() => setShowScanner(false)}
                />
            )}
        </div>
    );
}

function NavItem({ icon, label, active, onClick }) {
    return (
        <button
            onClick={onClick}
            className={`w-full flex items-center p-3 rounded-lg transition-colors ${active ? 'bg-blue-50 text-blue-600 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
        >
            <span className="mr-3 h-5 w-5">{icon}</span>
            {label}
        </button>
    )
}

function StatCard({ title, value, color }) {
    return (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center">
            <div className={`h-12 w-12 rounded-full ${color} opacity-20 mr-4`}></div>
            <div>
                <p className="text-gray-500 text-sm">{title}</p>
                <p className="text-2xl font-bold text-gray-900">{value}</p>
            </div>
        </div>
    )
}
