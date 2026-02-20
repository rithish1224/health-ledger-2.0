import { Scanner } from '@yudiel/react-qr-scanner';
import { X } from 'lucide-react';

const QRScanner = ({ onScan, onError, onClose }) => {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75">
            <div className="bg-white p-4 rounded-lg shadow-xl w-full max-w-sm relative">
                <button
                    onClick={onClose}
                    className="absolute top-2 right-2 p-1 bg-white rounded-full text-gray-600 hover:text-gray-900 z-10"
                >
                    <X size={24} />
                </button>
                <h3 className="text-lg font-semibold mb-4 text-center">Scan Patient QR</h3>
                <div className="rounded-lg overflow-hidden border-2 border-slate-200">
                    <Scanner
                        onScan={(result) => {
                            if (result && result.length > 0) {
                                onScan(result[0].rawValue);
                            }
                        }}
                        onError={(error) => {
                            if (onError) onError(error);
                            else console.error(error);
                        }}
                        components={{
                            audio: false,
                            finder: true,
                        }}
                        styles={{
                            container: { width: '100%', aspectRatio: '1/1' }
                        }}
                    />
                </div>
                <p className="mt-4 text-center text-sm text-gray-500">
                    Point camera at the patient's secure QR code.
                </p>
            </div>
        </div>
    );
};

export default QRScanner;
