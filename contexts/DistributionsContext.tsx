import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase, Distribution, UserDistribution } from '../lib/supabase';
import { useAuth } from './AuthContext';

interface DistributionsContextType {
    distributions: Distribution[];
    userDistributions: UserDistribution[];
    selectedDistribution: Distribution | null;
    loading: boolean;
    selectDistribution: (distribution: Distribution) => void;
    refreshDistributions: () => Promise<void>;
}

const DistributionsContext = createContext<DistributionsContextType | undefined>(undefined);

export const DistributionsProvider = ({ children }: { children: ReactNode }) => {
    const [distributions, setDistributions] = useState<Distribution[]>([]);
    const [userDistributions, setUserDistributions] = useState<UserDistribution[]>([]);
    const [selectedDistribution, setSelectedDistribution] = useState<Distribution | null>(null);
    const [loading, setLoading] = useState(true);
    const { userId } = useAuth();

    // Fetch all distributions and user's default from Supabase
    const fetchUserDistributions = async () => {
        if (!userId) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);

            // Fetch ALL active distributions
            const { data: allDistData, error: distError } = await supabase
                .from('distributions')
                .select('*')
                .eq('is_active', true)
                .order('name');

            if (distError) {
                console.error('Error fetching distributions:', distError);
                return;
            }

            // Fetch user's distribution assignments to find default
            const { data: userDistData, error: userDistError } = await supabase
                .from('user_distributions')
                .select(`
                    id,
                    user_id,
                    distribution_id,
                    is_default
                `)
                .eq('user_id', userId);

            if (userDistError) {
                console.error('Error fetching user distributions:', userDistError);
            }

            if (allDistData) {
                // Map all distributions
                const allDistributions: Distribution[] = allDistData.map((dist: any) => ({
                    id: dist.id,
                    name: dist.name,
                    code: dist.code,
                    description: dist.description,
                    isActive: dist.is_active,
                }));

                setDistributions(allDistributions);

                // Map user distributions
                if (userDistData) {
                    const mappedUserDistributions: UserDistribution[] = userDistData.map((ud: any) => ({
                        id: ud.id,
                        userId: ud.user_id,
                        distributionId: ud.distribution_id,
                        isDefault: ud.is_default,
                    }));

                    setUserDistributions(mappedUserDistributions);

                    // Auto-select default distribution or first available
                    if (allDistributions.length > 0 && !selectedDistribution) {
                        const defaultUserDist = mappedUserDistributions.find(ud => ud.isDefault);
                        if (defaultUserDist) {
                            const defaultDist = allDistributions.find(d => d.id === defaultUserDist.distributionId);
                            if (defaultDist) {
                                setSelectedDistribution(defaultDist);
                                return;
                            }
                        }
                        // If no default, select first distribution
                        setSelectedDistribution(allDistributions[0]);
                    }
                } else {
                    // No user distributions, just select first available
                    if (allDistributions.length > 0 && !selectedDistribution) {
                        setSelectedDistribution(allDistributions[0]);
                    }
                }
            }
        } catch (error) {
            console.error('Error in fetchUserDistributions:', error);
        } finally {
            setLoading(false);
        }
    };

    // Fetch distributions on mount and when userId changes
    useEffect(() => {
        fetchUserDistributions();
    }, [userId]);

    const selectDistribution = (distribution: Distribution) => {
        setSelectedDistribution(distribution);
    };

    const refreshDistributions = async () => {
        await fetchUserDistributions();
    };

    return (
        <DistributionsContext.Provider
            value={{
                distributions,
                userDistributions,
                selectedDistribution,
                loading,
                selectDistribution,
                refreshDistributions,
            }}
        >
            {children}
        </DistributionsContext.Provider>
    );
};

export const useDistributions = () => {
    const context = useContext(DistributionsContext);
    if (context === undefined) {
        throw new Error('useDistributions must be used within a DistributionsProvider');
    }
    return context;
};
