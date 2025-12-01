// context/AuthContext.js
import React, { createContext, useState, useEffect, useContext } from 'react';
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
// You don't even need to import apiClient here anymore unless you use it for logout

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const loadUser = async () => {
            try {
                const storedUser = await SecureStore.getItemAsync('user_info');
                const storedToken = await SecureStore.getItemAsync('user_token');

                if (storedUser && storedToken) {
                    setUser(JSON.parse(storedUser));
                    setToken(storedToken);
                    
                    // REMOVED: apiClient.defaults.headers.common... 
                    // The interceptor in apiClient.js handles this now.
                }
            } catch (e) {
                console.error("Failed to load user", e);
            } finally {
                setIsLoading(false);
            }
        };

        loadUser();
    }, []);

    const login = async (userData, authToken) => {
        setUser(userData);
        setToken(authToken);

        await SecureStore.setItemAsync('user_info', JSON.stringify(userData));
        await SecureStore.setItemAsync('user_token', authToken);

        // REMOVED: apiClient.defaults.headers.common...
        
        router.replace('/(tabs)');
    };

    const logout = async () => {
        setUser(null);
        setToken(null);

        await SecureStore.deleteItemAsync('user_info');
        await SecureStore.deleteItemAsync('user_token');

        // REMOVED: delete apiClient.defaults.headers.common...

        router.replace('login');
    };

    return (
        <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);