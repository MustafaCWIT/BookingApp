import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface Store {
    id: string;
    name: string;
    address: string;
    phone: string;
    latitude: number;
    longitude: number;
}

interface StoresContextType {
    getAllStores: () => Store[];
    addStore: (store: Omit<Store, 'id'>) => void;
    getRegisteredStores: () => Store[];
}

const StoresContext = createContext<StoresContextType | undefined>(undefined);

// Default stores (existing hardcoded stores)
const defaultStores: Store[] = [
    { id: '1', name: 'Al-Madina Store', address: 'Main Market, Lahore', phone: '0300-1234567', latitude: 31.5497, longitude: 74.3436 },
    { id: '2', name: 'City Mart', address: 'DHA Phase 5', phone: '0300-2345678', latitude: 31.4700, longitude: 74.4090 },
    { id: '3', name: 'Super Save', address: 'Gulberg III', phone: '0300-3456789', latitude: 31.5204, longitude: 74.3587 },
    { id: '4', name: 'Khan Brothers', address: 'Model Town', phone: '0300-4567890', latitude: 31.4826, longitude: 74.3031 },
    { id: '5', name: 'Quick Shop', address: 'Johar Town', phone: '0300-5678901', latitude: 31.4697, longitude: 74.2721 },
    { id: '6', name: 'Family Mart', address: 'Bahria Town', phone: '0300-6789012', latitude: 31.3676, longitude: 74.1951 },
    { id: '7', name: 'Grocery Palace', address: 'Garden Town', phone: '0300-7890123', latitude: 31.5056, longitude: 74.3370 },
    { id: '8', name: 'Daily Needs', address: 'Faisal Town', phone: '0300-8901234', latitude: 31.4897, longitude: 74.2703 },
    { id: '9', name: 'Dastgeer', address: '29 C-1 Ghalib Rd, Block C1 Block C 1 Gulberg III, Lahore, 54660, Pakistan', phone: '0300-9012345', latitude: 31.51336756259097, longitude: 74.34978207370996 },
    { id: '10', name: 'Decent Department Store', address: 'Lahore, Pakistan', phone: '0300-0123456', latitude: 31.519932126081194, longitude: 74.32119184857294 },
    { id: '11', name: 'Jalal Sons', address: 'Lahore, Pakistan', phone: '0300-1123456', latitude: 31.5200, longitude: 74.3500 },
    { id: '12', name: 'Imtiaz', address: 'Lahore, Pakistan', phone: '0300-1223456', latitude: 31.5100, longitude: 74.3400 },
];

export const StoresProvider = ({ children }: { children: ReactNode }) => {
    const [registeredStores, setRegisteredStores] = useState<Store[]>([]);

    const addStore = (store: Omit<Store, 'id'>) => {
        const newStore: Store = {
            ...store,
            id: `custom-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        };
        setRegisteredStores((prev) => [...prev, newStore]);
    };

    const getAllStores = () => {
        return [...defaultStores, ...registeredStores];
    };

    const getRegisteredStores = () => {
        return registeredStores;
    };

    return (
        <StoresContext.Provider
            value={{
                getAllStores,
                addStore,
                getRegisteredStores,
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
