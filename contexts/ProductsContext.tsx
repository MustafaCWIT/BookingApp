import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useDistributions } from './DistributionsContext';
import { getFromStorage, saveToStorage, KEYS } from '../services/OfflineStorage';
import { useNetwork } from './NetworkContext';

export interface Product {
    id: string;
    name: string;
    code: string;
    price: number;
    image: string;
    category: string;
    stock: number;
    distributionId?: string;
}

interface ProductsContextType {
    products: Product[];
    loading: boolean;
    refreshProducts: () => Promise<void>;
}

const ProductsContext = createContext<ProductsContextType | undefined>(undefined);

export const ProductsProvider = ({ children }: { children: ReactNode }) => {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const { selectedDistribution } = useDistributions();
    const { isConnected } = useNetwork();

    // Fetch products from Supabase
    const fetchProducts = async () => {
        try {
            setLoading(true);

            // Try to load from offline storage first
            const cachedProducts = await getFromStorage(KEYS.PRODUCTS);
            if (cachedProducts && cachedProducts.length > 0) {
                setProducts(cachedProducts);
                setLoading(false); // fast render
            }

            if (!isConnected) {
                setLoading(false);
                return;
            }

            // Fetch all products with pagination to avoid Supabase 1000 row limit
            let allData: any[] = [];
            let from = 0;
            const pageSize = 1000;
            let hasMore = true;

            while (hasMore) {
                // Build query
                let query = supabase
                    .from('products')
                    .select('*')
                    .eq('is_active', true);

                // Filter by distribution if one is selected
                if (selectedDistribution) {
                    query = query.eq('distribution_id', selectedDistribution.id);
                }

                const { data, error } = await query
                    .order('name')
                    .range(from, from + pageSize - 1);

                if (error) {
                    // if error and we have cached data, we are fine, otherwise...
                    if (!cachedProducts) return;
                    break;
                }

                if (data && data.length > 0) {
                    allData = [...allData, ...data];
                    from += pageSize;
                    hasMore = data.length === pageSize;
                } else {
                    hasMore = false;
                }
            }

            if (allData.length > 0) {
                const mappedProducts: Product[] = allData.map((product) => ({
                    id: product.id,
                    name: product.name,
                    code: product.product_code,
                    price: Number(product.price),
                    image: product.image_url || 'https://via.placeholder.com/100',
                    category: product.category,
                    stock: product.stock,
                    distributionId: product.distribution_id,
                }));
                // Save to storage
                await saveToStorage(KEYS.PRODUCTS, mappedProducts);
                setProducts(mappedProducts);
            }
        } catch (error) {

        } finally {
            setLoading(false);
        }
    };

    // Fetch products when distribution changes
    useEffect(() => {
        if (selectedDistribution) {
            fetchProducts();
        } else {
            // No distribution selected - clear products and stop loading
            setProducts([]);
            setLoading(false);
        }
    }, [selectedDistribution]);

    const refreshProducts = async () => {
        await fetchProducts();
    };

    return (
        <ProductsContext.Provider
            value={{
                products,
                loading,
                refreshProducts,
            }}
        >
            {children}
        </ProductsContext.Provider>
    );
};

export const useProducts = () => {
    const context = useContext(ProductsContext);
    if (context === undefined) {
        throw new Error('useProducts must be used within a ProductsProvider');
    }
    return context;
};
