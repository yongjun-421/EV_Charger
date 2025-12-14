import { useState, useEffect } from 'react';
import { FAQService } from '../services/FAQService';

export const useFAQViewModel = () => {
    const [faqs, setFaq] = useState([]); 
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedFAQ, setSelectedFAQ] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [filteredItems, setFilteredItems] = useState([]);

    useEffect(() => {
        setIsLoading(true);
        FAQService.getFAQs()
            .then(response => {
                setFaq(response.data); 
                setIsLoading(false);
            })
            .catch(error => {
                setError(error);
                setIsLoading(false);
            });
    }, []);

    useEffect(() => {
        if (searchQuery) {
            const filtered = faqs.filter(item =>
                item.question.toLowerCase().includes(searchQuery.toLowerCase())
            );
            setFilteredItems(filtered);
        } else {
            setFilteredItems(faqs); 
        }
    }, [searchQuery, faqs]);

    const toggleFAQ = (id) => {
        setSelectedFAQ(prevOpenFAQs => {
            if (prevOpenFAQs.includes(id)) {
                return prevOpenFAQs.filter(faqId => faqId !== id);
            } else {
                return [...prevOpenFAQs, id];
            }
        });
    };

    return {
        state: {
            isLoading,
            error,
            filteredItems,
            searchQuery,
            selectedFAQ
        },
        actions: {
            setSearchQuery,
            toggleFAQ
        }
    };
};