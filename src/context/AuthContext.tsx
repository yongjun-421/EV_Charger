import React, { createContext, useState, useEffect, useContext } from 'react';
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import apiClient from '~/api/client';


type AuthUser = { id: number; [key: string]: any };
type AuthState = { user: AuthUser | null; token: string | null; isLoading: boolean;
    login: (user: AuthUser, token: string) => Promise<void>; logout: () => Promise<void> };
const AuthContext = createContext<AuthState | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const loadUser = async () => {
            try {
                const storedUser = await SecureStore.getItemAsync('user_info');
                const storedToken = await SecureStore.getItemAsync('user_token');

                if (storedUser && storedToken) {
                    setUser(JSON.parse(storedUser));
                    setToken(storedToken);
                }
            } catch (e) {
                console.error("Failed to load user", e);
            } finally {
                setIsLoading(false);
            }
        };

        loadUser();
    }, []);

    const login = async (userData: AuthUser, authToken: string) => {
        await SecureStore.setItemAsync('user_info', JSON.stringify(userData));
        await SecureStore.setItemAsync('user_token', authToken);
        setToken(authToken);
        setUser(userData);
        router.replace('/(tabs)');
    };

    const logout = async () => {
        try {
            if (token) {
                await apiClient.post('/auth/logout');
            }
        } catch (e) {
            console.error("Logout error:", e);
        } finally {
            setUser(null);
            setToken(null);

            await SecureStore.deleteItemAsync('user_info');
            await SecureStore.deleteItemAsync('user_token');

            router.replace('login');
        }
    };

    return (
        <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const value = useContext(AuthContext);
    if (!value) throw new Error('Authentication is unavailable outside the app provider.');
    return value;
};
