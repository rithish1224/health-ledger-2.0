import { StatusBar } from 'expo-status-bar';
import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, SafeAreaView, TextInput, Alert, Modal, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Shield, QrCode, User, FileText, ChevronRight, LogOut, X, Search } from 'lucide-react-native';

export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('auth'); // auth, home, scanner, patient
  const [permission, requestPermission] = useCameraPermissions();
  const [scannedData, setScannedData] = useState(null);

  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const session = await SecureStore.getItemAsync('doctor_session');
      if (session) {
        setUser(JSON.parse(session));
        setView('home');
      }
    } catch (e) {
      console.log('Session Error', e);
    }
  };

  const handleLogin = async (pin) => {
    // 1. Try Biometrics first if available
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    let authSuccess = false;

    if (hasHardware) {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Verify Doctor Identity',
      });
      if (result.success) authSuccess = true;
    }

    // 2. Fallback to PIN (Simulated for MVP if bio fails or skipped)
    if (!authSuccess && pin === '1234') { // Mock PIN
      authSuccess = true;
    }

    if (authSuccess) {
      const docUser = { name: 'Dr. Gregory House', id: 'DOC001', hospital: 'Princeton Plainsboro' };
      setUser(docUser);
      await SecureStore.setItemAsync('doctor_session', JSON.stringify(docUser));
      setView('home');
    } else {
      Alert.alert('Authentication Failed', 'Please try again.');
    }
  };

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync('doctor_session');
    setUser(null);
    setView('auth');
  };

  const onScan = (result) => {
    setScannedData(result.data);
    setView('patient');
  };

  const renderContent = () => {
    switch (view) {
      case 'auth': return <AuthScreen onLogin={handleLogin} />;
      case 'home': return <HomeScreen user={user} onScan={() => setView('scanner')} onLogout={handleLogout} />;
      case 'scanner': return <ScannerScreen onScan={onScan} onClose={() => setView('home')} permission={permission} requestPermission={requestPermission} />;
      case 'patient': return <PatientDetailScreen data={scannedData} onBack={() => setView('home')} />;
      default: return <AuthScreen onLogin={handleLogin} />;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      {renderContent()}
    </SafeAreaView>
  );
}

// --- Screens ---

function AuthScreen({ onLogin }) {
  const [pin, setPin] = useState('');

  return (
    <View style={styles.screenCenter}>
      <View style={styles.logoContainer}>
        <Shield size={64} color="#0EA5E9" />
        <Text style={styles.title}>MediCure Pro</Text>
        <Text style={styles.subtitle}>Doctor Access Portal</Text>
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Enter Security PIN</Text>
        <TextInput
          style={styles.input}
          secureTextEntry
          keyboardType="numeric"
          maxLength={4}
          value={pin}
          onChangeText={setPin}
          placeholder="****"
        />
      </View>

      <TouchableOpacity style={styles.button} onPress={() => onLogin(pin)}>
        <Text style={styles.buttonText}>Authenticate</Text>
      </TouchableOpacity>
    </View>
  )
}

function HomeScreen({ user, onScan, onLogout }) {
  const recentPatients = [
    { id: 1, name: 'James Smith', time: '10:30 AM', reason: 'Consultation' },
    { id: 2, name: 'Sarah Connor', time: '09:15 AM', reason: 'Follow-up' },
  ];

  return (
    <ScrollView style={styles.screen}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Good Morning,</Text>
          <Text style={styles.headerName}>{user.name}</Text>
        </View>
        <View style={styles.profileIcon}>
          <User color="white" size={20} />
        </View>
      </View>

      <TouchableOpacity style={styles.scanCard} onPress={onScan}>
        <View style={styles.scanIconBg}>
          <QrCode color="white" size={32} />
        </View>
        <Text style={styles.scanTitle}>Scan Patient QR</Text>
        <Text style={styles.scanSubtitle}>Tap to verify identity & access records</Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Recent Access</Text>
      {recentPatients.map(p => (
        <View key={p.id} style={styles.patientCard}>
          <View style={styles.patientAvatar}>
            <Text style={styles.avatarText}>{p.name.charAt(0)}</Text>
          </View>
          <View style={styles.patientInfo}>
            <Text style={styles.patientName}>{p.name}</Text>
            <Text style={styles.patientMeta}>{p.reason} • {p.time}</Text>
          </View>
          <ChevronRight color="#9ca3af" size={20} />
        </View>
      ))}

      <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
        <LogOut color="#ef4444" size={20} />
        <Text style={styles.logoutText}>End Session</Text>
      </TouchableOpacity>
    </ScrollView>
  )
}

function ScannerScreen({ onScan, onClose, permission, requestPermission }) {
  if (!permission) {
    // Permission is loading
    return <View style={styles.screenCenter}><ActivityIndicator /></View>;
  }

  if (!permission.granted) {
    return (
      <View style={styles.screenCenter}>
        <Text style={{ textAlign: 'center', marginBottom: 20 }}>Camera permission is required to scan patient QR codes.</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onClose} style={{ marginTop: 20 }}>
          <Text style={{ color: '#6b7280' }}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        onBarcodeScanned={onScan}
        barCodeScannerSettings={{
          barCodeTypes: ["qr"],
        }}
      />
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
          <X color="white" size={24} />
        </TouchableOpacity>
        <View style={styles.scanFrame} />
        <Text style={styles.overlayText}>Align QR code within frame</Text>
      </View>
    </View>
  );
}

function PatientDetailScreen({ data, onBack }) {
  // In a real app, 'data' would be the signed token. We would verify it here.
  const mockPatient = {
    name: 'James Smith',
    id: 'P-99281',
    dob: '15 May 1980',
    allergies: ['Penicillin', 'Peanuts'],
    conditions: ['Hypertension', 'Type 2 Diabetes'],
    lastVisit: '24 Oct 2023'
  };

  return (
    <ScrollView style={styles.screen}>
      <View style={[styles.header, { backgroundColor: '#f0f9ff' }]}>
        <TouchableOpacity onPress={onBack}>
          <Text style={{ color: '#0284c7', fontSize: 16, fontWeight: '600' }}>← Back</Text>
        </TouchableOpacity>
        <Text style={[styles.headerName, { color: '#0c4a6e', marginTop: 10 }]}>{mockPatient.name}</Text>
        <Text style={{ color: '#64748b' }}>ID: {mockPatient.id}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionHeader}>Critical Alerts</Text>
        <View style={styles.alertCard}>
          <Text style={[styles.alertText, { fontWeight: 'bold' }]}>Allergies:</Text>
          <Text style={styles.alertText}>{mockPatient.allergies.join(', ')}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionHeader}>Medical History</Text>
        {mockPatient.conditions.map((c, i) => (
          <View key={i} style={styles.infoRow}>
            <View style={styles.bullet} />
            <Text style={styles.infoText}>{c}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={[styles.button, { margin: 20, backgroundColor: '#0284c7' }]} onPress={() => Alert.alert('Prescribe', 'Opening prescription form...')}>
        <Text style={styles.buttonText}>Write Prescription</Text>
      </TouchableOpacity>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  screen: {
    flex: 1,
  },
  screenCenter: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'white',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0f172a',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
  },
  inputContainer: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    padding: 16,
    fontSize: 24, // Large for PIN
    textAlign: 'center',
    letterSpacing: 8,
  },
  button: {
    backgroundColor: '#0EA5E9',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    padding: 24,
    paddingTop: 60,
    backgroundColor: '#0EA5E9',
  },
  headerTitle: {
    color: '#e0f2fe',
    fontSize: 14,
  },
  headerName: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  profileIcon: {
    position: 'absolute',
    top: 60,
    right: 24,
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
  },
  scanCard: {
    margin: 20,
    padding: 24,
    backgroundColor: 'white',
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  scanIconBg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#0EA5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  scanTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  scanSubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0f172a',
    marginLeft: 20,
    marginBottom: 12,
  },
  patientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  patientAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#0284c7',
    fontWeight: 'bold',
    fontSize: 16,
  },
  patientInfo: {
    flex: 1,
  },
  patientName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  patientMeta: {
    fontSize: 12,
    color: '#64748b',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 20,
    marginTop: 40,
  },
  logoutText: {
    color: '#ef4444',
    fontWeight: '600',
    marginLeft: 8,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: 'white',
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  overlayText: {
    color: 'white',
    marginTop: 20,
    fontSize: 16,
    fontWeight: '500',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  closeButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    padding: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
  },
  section: {
    padding: 20,
    paddingBottom: 0,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  alertCard: {
    backgroundColor: '#fee2e2',
    padding: 16,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#ef4444',
  },
  alertText: {
    color: '#b91c1c',
    fontSize: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0EA5E9',
    marginRight: 10,
  },
  infoText: {
    fontSize: 16,
    color: '#334155',
  }
});
