import { useState } from 'react';
import { Plus, Edit2, Trash2, FilePlus } from 'lucide-react';

export default function PrescriptionTemplates() {
    const [templates, setTemplates] = useState([
        { id: 1, name: 'Viral Fever Standard', drugs: 3 },
        { id: 2, name: 'Type 2 Diabetes Maintenance', drugs: 4 },
        { id: 3, name: 'Migraine Attack', drugs: 2 },
    ]);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-800">Prescription Templates</h2>
                <button className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700">
                    <Plus className="h-4 w-4 mr-2" />
                    New Template
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {templates.map((template) => (
                    <div key={template.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                        <div className="flex items-start justify-between">
                            <div className="h-10 w-10 bg-indigo-100 rounded-lg flex items-center justify-center text-indigo-600">
                                <FilePlus className="h-6 w-6" />
                            </div>
                            <div className="flex space-x-2">
                                <button className="text-gray-400 hover:text-blue-600"><Edit2 className="h-4 w-4" /></button>
                                <button className="text-gray-400 hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
                            </div>
                        </div>
                        <h3 className="mt-4 text-lg font-medium text-gray-900">{template.name}</h3>
                        <p className="mt-1 text-sm text-gray-500">{template.drugs} medications configured</p>
                        <div className="mt-4 pt-4 border-t border-gray-50 flex justify-between items-center">
                            <span className="text-xs text-gray-400">Used 12 times</span>
                            <button className="text-sm font-medium text-blue-600 hover:text-blue-800">Apply</button>
                        </div>
                    </div>
                ))}

                {/* Add New Placeholder Card */}
                <button className="border-2 border-dashed border-gray-300 rounded-xl p-6 flex flex-col items-center justify-center text-gray-400 hover:border-blue-500 hover:text-blue-600 transition-colors bg-gray-50 hover:bg-white">
                    <Plus className="h-8 w-8 mb-2" />
                    <span className="font-medium">Create New Template</span>
                </button>
            </div>
        </div>
    );
}
