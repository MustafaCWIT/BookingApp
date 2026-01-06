import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useDistributions } from './DistributionsContext';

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
    deleteStore: (id: string) => Promise<void>;
    getRegisteredStores: () => Store[];
    loading: boolean;
    refreshStores: () => Promise<void>;
}

const StoresContext = createContext<StoresContextType | undefined>(undefined);

export const StoresProvider = ({ children }: { children: ReactNode }) => {
    const [stores, setStores] = useState<Store[]>([]);
    const [loading, setLoading] = useState(true);
    const { userId } = useAuth();
    const { selectedDistribution } = useDistributions();

    // Fetch stores from Supabase
    const fetchStores = async () => {
        try {
            setLoading(true);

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
                    registered_by: store.registered_by,
                    imageUrl: store.image_url,
                    distributionId: store.distribution_id,
                }));
                setStores(mappedStores);
            }
        } catch (error) {
            console.error('Error in fetchStores:', error);
        } finally {
            setLoading(false);
        }
    };

    // Fetch stores when distribution changes
    useEffect(() => {
        if (selectedDistribution) {
            fetchStores();
        }
    }, [selectedDistribution]);

    // Add new store to Supabase
    const addStore = async (store: Omit<Store, 'id'>) => {
        if (!userId || !selectedDistribution) {
            console.error('User ID or selected distribution is missing');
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
                        distribution_id: selectedDistribution.id,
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
                    imageUrl: data.image_url,
                    distributionId: data.distribution_id,
                };
                setStores((prevStores) => [...prevStores, newStore]);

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

    // Delete store
    const deleteStore = async (id: string) => {
        try {
            const { error } = await supabase
                .from('stores')
                .delete()
                .eq('id', id);

            if (error) {
                console.error('Error deleting store:', error);
                throw error;
            }

            // Update local state
            setStores((prevStores) => prevStores.filter((store) => store.id !== id));
        } catch (error) {
            console.error('Error deleting store:', error);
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
                deleteStore,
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
