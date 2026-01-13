import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useDistributions } from './DistributionsContext';
import { getFromStorage, saveToStorage, KEYS } from '../services/OfflineStorage';
import { useNetwork } from './NetworkContext';

export interface Store {
    id: string;
    name: string;
    customerName?: string;
    address: string;
    phone: string;
    latitude: number;
    longitude: number;
    registered_by?: string;
    imageUrl?: string;
    distributionId?: string;
}

interface StoresContextType {
    getAllStores: () => Store[];
    addStore: (store: Omit<Store, 'id'>) => Promise<void>;
    updateStore: (id: string, store: Partial<Omit<Store, 'id'>>) => Promise<void>;
    deleteStore: (id: string) => Promise<void>;
    getRegisteredStores: () => Store[];
    loading: boolean;
    refreshStores: () => Promise<void>;
    stores: Store[];
}

const StoresContext = createContext<StoresContextType | undefined>(undefined);

export const StoresProvider = ({ children }: { children: ReactNode }) => {
    const [stores, setStores] = useState<Store[]>([]);
    const [loading, setLoading] = useState(true);
    const { userId } = useAuth();
    const { selectedDistribution } = useDistributions();
    const { isConnected } = useNetwork();

    // Fetch stores from Supabase
    const fetchStores = async () => {
        try {
            setLoading(true);

            // Try to load from offline storage first
            const cachedStores = await getFromStorage(KEYS.STORES);
            if (cachedStores && cachedStores.length > 0) {
                setStores(cachedStores);
                setLoading(false); // fast render
            }

            if (!isConnected) {
                setLoading(false);
                return;
            }

            // Build query
            let query = supabase
                .from('stores')
                .select('*');

            // Filter by distribution if one is selected
            if (selectedDistribution) {
                query = query.eq('distribution_id', selectedDistribution.id);
            }

            const { data, error } = await query.order('name');

            if (error) {
                if (!cachedStores) 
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
                    imageUrl: store.image_url,
                    distributionId: store.distribution_id,
                }));
                await saveToStorage(KEYS.STORES, mappedStores);
                setStores(mappedStores);
            }
        } catch (error) {

        } finally {
            setLoading(false);
        }
    };

    // Fetch stores when distribution changes
    useEffect(() => {
        if (selectedDistribution) {
            // Clear existing stores immediately when distribution changes
            setStores([]);
            fetchStores();
        } else {
            // Clear stores if no distribution is selected and stop loading
            setStores([]);
            setLoading(false);
        }
    }, [selectedDistribution]);

    // Add new store to Supabase
    const addStore = async (store: Omit<Store, 'id'>) => {
        if (!userId || !selectedDistribution) {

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
                        image_url: store.imageUrl,
                        distribution_id: store.distributionId || selectedDistribution?.id,
                    },
                ])
                .select()
                .single();

            if (error) {
                throw error;
            }

            if (data) {
                if (!selectedDistribution || data.distribution_id === selectedDistribution.id) {
                    const newStore: Store = {
                        id: data.id,
                        name: data.name,
                        customerName: data.customer_name,
                        address: data.address,
                        phone: data.phone || '',
                        latitude: Number(data.latitude),
                        longitude: Number(data.longitude),
                        registered_by: data.registered_by,
                        imageUrl: data.image_url,
                        distributionId: data.distribution_id,
                    };
                    setStores((prevStores) => [...prevStores, newStore]);
                }

                // Also insert into user_stores for redundancy if needed, but primary link is registered_by
                await supabase.from('user_stores').insert([
                    {
                        user_id: userId,
                        store_id: data.id,
                        role: 'owner', // Creator is owner
                    },
                ]);
            }
        } catch (error) {
            throw error;
        }
    };

    // Update store
    const updateStore = async (id: string, store: Partial<Omit<Store, 'id'>>) => {
        try {
            const dbUpdates: any = {};
            if (store.name) dbUpdates.name = store.name;
            if (store.customerName) dbUpdates.customer_name = store.customerName;
            if (store.address) dbUpdates.address = store.address;
            if (store.phone) dbUpdates.phone = store.phone;
            if (store.latitude !== undefined) dbUpdates.latitude = store.latitude;
            if (store.longitude !== undefined) dbUpdates.longitude = store.longitude;
            if (store.imageUrl) dbUpdates.image_url = store.imageUrl;
            if (store.distributionId) dbUpdates.distribution_id = store.distributionId;

            const { data, error } = await supabase
                .from('stores')
                .update(dbUpdates)
                .eq('id', id)
                .select()
                .single();

            if (error) {
                throw error;
            }

            if (data) {
                const updatedStore: Store = {
                    id: data.id,
                    name: data.name,
                    customerName: data.customer_name,
                    address: data.address,
                    phone: data.phone || '',
                    latitude: Number(data.latitude),
                    longitude: Number(data.longitude),
                    registered_by: data.registered_by,
                    imageUrl: data.image_url,
                    distributionId: data.distribution_id,
                };

                setStores((prevStores) => {
                    // Remove if it no longer matches the distribution filter
                    if (selectedDistribution && data.distribution_id !== selectedDistribution.id) {
                        return prevStores.filter((s) => s.id !== id);
                    }
                    // Update or add if it matches
                    const exists = prevStores.some(s => s.id === id);
                    if (exists) {
                        return prevStores.map((s) => (s.id === id ? updatedStore : s));
                    } else if (!selectedDistribution || data.distribution_id === selectedDistribution.id) {
                        return [...prevStores, updatedStore];
                    }
                    return prevStores;
                });
            }
        } catch (error) {

            throw error;
        }
    };

    // Delete store
    const deleteStore = async (id: string) => {
        try {
            const { error } = await supabase
                .from('stores')
                .delete()
                .eq('id', id);

            if (error) {

                throw error;
            }

            // Update local state
            setStores((prevStores) => prevStores.filter((store) => store.id !== id));
        } catch (error) {

            throw error;
        }
    };

    const getAllStores = () => {
        return stores;
    };

    const getRegisteredStores = () => {
        // Filter stores registered by the current user and matching the selected distribution
        if (!userId) return [];
        let filteredStores = stores.filter(store => store.registered_by === userId);

        // Safety filter to ensure we only show stores for the selected distribution
        if (selectedDistribution) {
            filteredStores = filteredStores.filter(store => store.distributionId === selectedDistribution.id);
        }

        return filteredStores;
    };

    const refreshStores = async () => {
        await fetchStores();
    };

    return (
        <StoresContext.Provider
            value={{
                getAllStores,
                addStore,
                updateStore,
                deleteStore,
                getRegisteredStores,
                loading,
                refreshStores,
                stores,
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
