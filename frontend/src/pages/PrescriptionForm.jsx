import { useState } from 'react';
import { Plus, Trash2, Save, Printer } from 'lucide-react';

export default function PrescriptionForm() {
    const [medications, setMedications] = useState([
        { name: '', dosage: '', frequency: '1-0-1', duration: '5 days' }
    ]);

    const addMedication = () => {
        setMedications([...medications, { name: '', dosage: '', frequency: '1-0-1', duration: '5 days' }]);
    };

    const removeMedication = (index) => {
        const newMeds = [...medications];
        newMeds.splice(index, 1);
        setMedications(newMeds);
    };

    const updateMedication = (index, field, value) => {
        const newMeds = [...medications];
        newMeds[index][field] = value;
        setMedications(newMeds);
    };

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-800">New Prescription</h2>
                <div className="space-x-3">
                    <button className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none">
                        <Printer className="h-4 w-4 mr-2" />
                        Print Preview
                    </button>
                    <button className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none">
                        <Save className="h-4 w-4 mr-2" />
                        Save Prescription
                    </button>
                </div>
            </div>

            {/* Patient Info Card (Placeholder) */}
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex justify-between items-center">
                <div>
                    <p className="text-sm text-blue-800 font-semibold">Patient: James Smith (P001)</p>
                    <p className="text-xs text-blue-600">Age: 45 | Gender: Male</p>
                </div>
                <button className="text-xs text-blue-600 hover:underline">Change</button>
            </div>

            {/* Diagnosis */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-4">
                <h3 className="text-lg font-medium text-gray-900 border-b pb-2">Diagnosis</h3>
                <textarea
                    className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                    rows="3"
                    placeholder="Enter diagnosis, symptoms, and clinical notes..."
                ></textarea>
            </div>

            {/* Medications */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-4">
                <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="text-lg font-medium text-gray-900">Rx / Medications</h3>
                    <button
                        onClick={addMedication}
                        className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-full shadow-sm text-white bg-green-600 hover:bg-green-700"
                    >
                        <Plus className="h-3 w-3 mr-1" />
                        Add Drug
                    </button>
                </div>

                <div className="space-y-3">
                    {medications.map((med, index) => (
                        <div key={index} className="flex gap-4 items-start bg-gray-50 p-3 rounded-lg border border-gray-200">
                            <div className="flex-1">
                                <label className="block text-xs font-medium text-gray-500 mb-1">Drug Name</label>
                                <input
                                    type="text"
                                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                                    placeholder="e.g. Paracetamol"
                                    value={med.name}
                                    onChange={(e) => updateMedication(index, 'name', e.target.value)}
                                />
                            </div>
                            <div className="w-32">
                                <label className="block text-xs font-medium text-gray-500 mb-1">Dosage</label>
                                <input
                                    type="text"
                                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                                    placeholder="500mg"
                                    value={med.dosage}
                                    onChange={(e) => updateMedication(index, 'dosage', e.target.value)}
                                />
                            </div>
                            <div className="w-32">
                                <label className="block text-xs font-medium text-gray-500 mb-1">Frequency</label>
                                <select
                                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                                    value={med.frequency}
                                    onChange={(e) => updateMedication(index, 'frequency', e.target.value)}
                                >
                                    <option value="1-0-0">1-0-0 (Morning)</option>
                                    <option value="1-0-1">1-0-1 (Morn/Night)</option>
                                    <option value="1-1-1">1-1-1 (TDS)</option>
                                    <option value="0-0-1">0-0-1 (Night)</option>
                                    <option value="SOS">SOS (As needed)</option>
                                </select>
                            </div>
                            <div className="w-32">
                                <label className="block text-xs font-medium text-gray-500 mb-1">Duration</label>
                                <input
                                    type="text"
                                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                                    placeholder="e.g. 5 days"
                                    value={med.duration}
                                    onChange={(e) => updateMedication(index, 'duration', e.target.value)}
                                />
                            </div>
                            <div className="pt-6">
                                <button
                                    onClick={() => removeMedication(index)}
                                    className="text-red-500 hover:text-red-700 p-1"
                                >
                                    <Trash2 className="h-5 w-5" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
