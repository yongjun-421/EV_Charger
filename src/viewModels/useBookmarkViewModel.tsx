import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import { useAuth } from '~/context/AuthContext';
import { BookmarkService } from '../services/BookmarkService';

export const useBookmarkViewModel = () => {
    const { user, token } = useAuth();
    const [bookmarks, setBookmarks] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchFavoriteStations = async () => {
            if(!user || !token) {
                return;
            }
            try {
                setIsLoading(true);
                setError(null);
                const response = await BookmarkService.getBookmarks();
                setBookmarks(response.data);
            } catch (error) {
                console.error("Error fetching favorite stations:", error);
                setError("Error fetching Station");
            } finally {
                setIsLoading(false);
            }
        };
        fetchFavoriteStations();
    }, [user, token]);

    const navigateToStation = (stationId) => {
        router.push({ 
            pathname: "/station", 
            params: { stationId: stationId } 
        });
    };

    return {
        state: {
            bookmarks,
            isLoading,
            error
        },
        actions: {
            navigateToStation
        }
    };
};