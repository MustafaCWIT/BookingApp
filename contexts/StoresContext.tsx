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
                console.error('Error fetching stores:', error);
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
                }));
                setStores(mappedStores);
            }
        } catch (error) {
            console.error('Error fetching stores:', error);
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
            console.error('Cannot add store: User not logged in');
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
                console.error('Error adding store:', error);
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
                };
                setStores((prev) => [...prev, newStore]);

                // Also assign this store to the user in user_stores
                try {
                    const { error: assignmentError } = await supabase
                        .from('user_stores')
                        .insert({
                            user_id: userId,
                            store_id: data.id,
                        });

                    if (assignmentError) {
                        console.error('Error assigning store to user:', assignmentError);
                        // We don't throw here to avoid failing the whole operation if just assignment fails
                        // The store is already created and registered_by links it anyway
                    }
                } catch (assignErr) {
                    console.error('Error assigning store:', assignErr);
                }
            }
        } catch (error) {
            console.error('Error adding store:', error);
            throw error;
        }
    };

    const getAllStores = () => {
        return stores;
    };

    const getRegisteredStores = () => {
        // Filter stores that are not default (registered by users)
        // This would require additional field in the query, for now return all
        return stores;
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
