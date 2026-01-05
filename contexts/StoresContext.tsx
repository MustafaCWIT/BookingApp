import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

export interface Store {
    id: string;
    name: string;
    customerName?: string;
    address: string;
    phone: string;
    latitude: number;
    longitude: number;
    registered_by?: string;
}

interface StoresContextType {
    getAllStores: () => Store[];
    addStore: (store: Omit<Store, 'id'>) => Promise<void>;
    getRegisteredStores: () => Store[];
    loading: boolean;
    refreshStores: () => Promise<void>;
}

const StoresContext = createContext<StoresContextType | undefined>(undefined);

export const StoresProvider = ({ children }: { children: ReactNode }) => {
    const [stores, setStores] = useState<Store[]>([]);
    const [loading, setLoading] = useState(true);
    const { userId } = useAuth();

    // Fetch stores from Supabase
    const fetchStores = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('stores')
                .select('*')
                .order('name');

            if (error) {
                return;
            }

            if (data) {
                const mappedStores: Store[] = data.map((store) => ({
                    id: store.id,
                    name: store.name,
                    customerName: store.customer_name,
                    address: store.address,
                    phone: store.phone || '',
                    latitude: Number(store.latitude),
                    longitude: Number(store.longitude),
                    registered_by: store.registered_by,
                }));
                setStores(mappedStores);
            }
        } catch (error) {
            // Silent catch
        } finally {
            setLoading(false);
        }
    };

    // Fetch stores on mount
    useEffect(() => {
        fetchStores();
    }, []);

    // Add new store to Supabase
    const addStore = async (store: Omit<Store, 'id'>) => {
        if (!userId) {
            return;
        }

        try {
            const { data, error } = await supabase
                .from('stores')
                .insert([
                    {
                        name: store.name,
                        customer_name: store.customerName,
                        address: store.address,
                        phone: store.phone,
                        latitude: store.latitude,
                        longitude: store.longitude,
                        is_default: false,
                        registered_by: userId,
                    },
                ])
                .select()
                .single();

            if (error) {
                throw error;
            }

            if (data) {
                const newStore: Store = {
                    id: data.id,
                    name: data.name,
                    customerName: data.customer_name,
                    address: data.address,
                    phone: data.phone || '',
                    latitude: Number(data.latitude),
                    longitude: Number(data.longitude),
                    registered_by: data.registered_by,
                };
                setStores((prev) => [...prev, newStore]);
            }
        } catch (error) {
            throw error;
        }
    };

    const getAllStores = () => {
        return stores;
    };

    const getRegisteredStores = () => {
        // Filter stores registered by the current user
        if (!userId) return [];
        return stores.filter(store => store.registered_by === userId);
    };

    const refreshStores = async () => {
        await fetchStores();
    };

    return (
        <StoresContext.Provider
            value={{
                getAllStores,
                addStore,
                getRegisteredStores,
                loading,
                refreshStores,
            }}
        >
            {children}
        </StoresContext.Provider>
    );
};

export const useStores = () => {
    const context = useContext(StoresContext);
    if (context === undefined) {
        throw new Error('useStores must be used within a StoresProvider');
    }
    return context;
};
