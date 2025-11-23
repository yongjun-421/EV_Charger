import React, { createContext, useState, useEffect, useContext } from 'react';
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import apiClient from '~/api/client';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    // Load stored user & token on app start
    useEffect(() => {
        const loadUser = async () => {
            try {
                const storedUser = await SecureStore.getItemAsync('user_info');
                const storedToken = await SecureStore.getItemAsync('user_token');

                if (storedUser && storedToken) {
                    setUser(JSON.parse(storedUser));
                    setToken(storedToken);

                    // Ensure Axios sends the token for all requests
                    apiClient.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;
                }
            } catch (e) {
                console.error("Failed to load user", e);
            } finally {
                setIsLoading(false);
            }
        };

        loadUser();
    }, []);

    // -----------------------------
    // LOGIN
    // -----------------------------
    const login = async (userData, authToken) => {
        setUser(userData);
        setToken(authToken);

        // Save data in SecureStore
        await SecureStore.setItemAsync('user_info', JSON.stringify(userData));
        await SecureStore.setItemAsync('user_token', authToken);

        // Attach token to Axios after login
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${authToken}`;

        router.replace('/(tabs)');
    };

    // -----------------------------
    // LOGOUT
    // -----------------------------
    const logout = async () => {

        //TODO : Inform backend about logout if necessary
        // try {
        // //Call backend to invalidate token
        //     await apiClient.post('/api/mobile/auth/logout');
        // } catch (error) {
        //     console.log("Logout API failed", error);
        // }
        setUser(null);
        setToken(null);

        await SecureStore.deleteItemAsync('user_info');
        await SecureStore.deleteItemAsync('user_token');

        // Remove Authorization header from Axios
        delete apiClient.defaults.headers.common['Authorization'];

        router.replace('/login');
    };

    return (
        <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
