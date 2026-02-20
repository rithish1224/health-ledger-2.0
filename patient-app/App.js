import { StatusBar } from 'expo-status-bar';
import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, SafeAreaView, TextInput, Alert, Modal } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as SecureStore from 'expo-secure-store';
import { ShieldCheck, User, FileText, LogOut, QrCode, Lock, ChevronRight } from 'lucide-react-native';

export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('login'); // login, home, records

  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const session = await SecureStore.getItemAsync('session');
      if (session) {
        setUser(JSON.parse(session));
        setView('home');
      }
    } catch (e) {
      console.log('Secure Store Error', e);
    }
  };

  const handleLogin = async (email) => {
    // Simulate Login
    if (!email) return Alert.alert('Error', 'Please enter an email');

    const mockUser = {
      name: 'James Smith',
      id: 'P001',
      email,
      dob: '1980-05-15',
      bloodGroup: 'O+'
    };

    setUser(mockUser);
    await SecureStore.setItemAsync('session', JSON.stringify(mockUser));
    setView('home');
  };

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync('session');
    setUser(null);
    setView('login');
  };

  const renderContent = () => {
    switch (view) {
      case 'login': return <LoginScreen onLogin={handleLogin} />;
      case 'home': return <HomeScreen user={user} onNavigate={setView} onLogout={handleLogout} />;
      case 'records': return <RecordsScreen onBack={() => setView('home')} />;
      default: return <LoginScreen onLogin={handleLogin} />;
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

function LoginScreen({ onLogin }) {
  const [email, setEmail] = useState('');

  return (
    <View style={styles.screenCenter}>
      <View style={styles.logoContainer}>
        <ShieldCheck size={64} color="#2563EB" />
        <Text style={styles.title}>HealthLedger</Text>
        <Text style={styles.subtitle}>Patient Portal</Text>
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Email Address</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
      </View>

      <TouchableOpacity style={styles.button} onPress={() => onLogin(email)}>
        <Text style={styles.buttonText}>Sign In / Register</Text>
      </TouchableOpacity>

      <Text style={styles.footerText}>Secure Identity • End-to-End Encrypted</Text>
    </View>
  );
}

function HomeScreen({ user, onNavigate, onLogout }) {
  // Generate a signed payload (mock)
  const qrPayload = JSON.stringify({
    uid: user.id,
    type: 'identity',
    exp: Date.now() + 1000 * 60 * 5, // 5 mins
    sig: 'mock_signature_sha256'
  });

  return (
    <ScrollView style={styles.screen}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Welcome,</Text>
          <Text style={styles.headerName}>{user.name}</Text>
        </View>
        <TouchableOpacity style={styles.profileIcon}>
          <User color="#4b5563" size={24} />
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your Digital Identity</Text>
        <Text style={styles.cardSubtitle}>Show this QR code to your doctor</Text>

        <View style={styles.qrContainer}>
          <QRCode value={qrPayload} size={200} />
        </View>

        <View style={styles.timerContainer}>
          <Lock size={14} color="#16a34a" />
          <Text style={styles.timerText}>Auto-refreshes in 04:59</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Quick Actions</Text>

      <TouchableOpacity style={styles.actionButton} onPress={() => onNavigate('records')}>
        <View style={styles.actionIcon}>
          <FileText color="#2563EB" size={24} />
        </View>
        <View style={styles.actionTextContainer}>
          <Text style={styles.actionTitle}>Medical Records</Text>
          <Text style={styles.actionSubtitle}>View your history & prescriptions</Text>
        </View>
        <ChevronRight color="#9ca3af" size={20} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionButton} onPress={() => Alert.alert('Revoked', 'All active consents have been revoked.')}>
        <View style={[styles.actionIcon, { backgroundColor: '#fee2e2' }]}>
          <LogOut color="#dc2626" size={24} />
        </View>
        <View style={styles.actionTextContainer}>
          <Text style={styles.actionTitle}>Revoke Access</Text>
          <Text style={styles.actionSubtitle}>Emergency logout from all devices</Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function RecordsScreen({ onBack }) {
  const records = [
    { id: 1, doctor: 'Dr. John Doe', date: '2023-10-24', diagnosis: 'Viral Fever', hospital: 'City Hospital' },
    { id: 2, doctor: 'Dr. Sarah Lee', date: '2023-09-15', diagnosis: 'Migraine', hospital: 'General Clinic' },
  ];

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Records</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20 }}>
        {records.map(r => (
          <View key={r.id} style={styles.recordCard}>
            <View style={styles.recordHeader}>
              <Text style={styles.recordDate}>{r.date}</Text>
              <Text style={styles.recordHospital}>{r.hospital}</Text>
            </View>
            <Text style={styles.recordDiagnosis}>{r.diagnosis}</Text>
            <Text style={styles.recordDoctor}>Assigned by {r.doctor}</Text>
            <TouchableOpacity style={styles.viewButton}>
              <Text style={styles.viewButtonText}>View Prescription</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  screen: {
    flex: 1,
  },
  screenCenter: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 4,
  },
  inputContainer: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  button: {
    backgroundColor: '#2563EB',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  footerText: {
    textAlign: 'center',
    marginTop: 32,
    color: '#9ca3af',
    fontSize: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingTop: 60,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  headerName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  profileIcon: {
    padding: 8,
    backgroundColor: '#f3f4f6',
    borderRadius: 20,
  },
  card: {
    backgroundColor: 'white',
    margin: 20,
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 24,
  },
  qrContainer: {
    padding: 16,
    backgroundColor: 'white',
    borderRadius: 8,
    marginBottom: 16,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  timerText: {
    color: '#16a34a',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginLeft: 20,
    marginBottom: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  actionIcon: {
    width: 40,
    height: 40,
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  actionTextContainer: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#6b7280',
  },
  logoutButton: {
    margin: 20,
    alignItems: 'center',
    padding: 16,
  },
  logoutText: {
    color: '#dc2626',
    fontWeight: '600',
  },
  backButton: {
    padding: 8,
  },
  backText: {
    fontSize: 16,
    color: '#2563EB',
  },
  recordCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  recordDate: {
    fontSize: 12,
    color: '#6b7280',
  },
  recordHospital: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4b5563',
  },
  recordDiagnosis: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 4,
  },
  recordDoctor: {
    fontSize: 14,
    color: '#4b5563',
    marginBottom: 16,
  },
  viewButton: {
    backgroundColor: '#f3f4f6',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  viewButtonText: {
    color: '#374151',
    fontWeight: '600',
    fontSize: 14,
  }
});
