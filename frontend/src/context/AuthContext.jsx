import { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        // Simulate checking session
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }
        setLoading(false);
    }, []);

    const login = async (hospitalId, password) => {
        // Simulate API call
        if (hospitalId === 'DOC123' && password === 'securepass') {
            const mockUser = {
                id: '1',
                name: 'Dr. John Doe',
                role: 'doctor',
                hospital: 'City Hospital',
            };
            setUser(mockUser);
            localStorage.setItem('user', JSON.stringify(mockUser));
            navigate('/dashboard');
            return { success: true };
        }
        return { success: false, error: 'Invalid Hospital ID or Password' };
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem('user');
        navigate('/login');
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
