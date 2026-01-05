import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';

export interface Product {
    id: string;
    name: string;
    code: string;
    price: number;
    image: string;
    category: string;
    stock: number;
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

    // Fetch products from Supabase
    const fetchProducts = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('products')
                .select('*')
                .eq('is_active', true)
                .order('name');

            if (error) {
                console.error('Error fetching products:', error);
                return;
            }

            if (data) {
                const mappedProducts: Product[] = data.map((product) => ({
                    id: product.id,
                    name: product.name,
                    code: product.product_code,
                    price: Number(product.price),
                    image: product.image_url || 'https://via.placeholder.com/100',
                    category: product.category,
                    stock: product.stock,
                }));
                setProducts(mappedProducts);
            }
        } catch (error) {
            console.error('Error fetching products:', error);
        } finally {
            setLoading(false);
        }
    };

    // Fetch products on mount
    useEffect(() => {
        fetchProducts();
    }, []);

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
