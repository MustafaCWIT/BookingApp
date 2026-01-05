import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { Session } from '@supabase/supabase-js';
import { hashPin, verifyPin } from '../utils/pinUtils';

interface AuthContextType {
  salesmanId: string | null;
  userId: string | null;
  salesmanName: string | null;
  email: string | null;
  phone: string | null;
  isAuthenticated: boolean;
  session: Session | null;
  login: (id: string, name: string, pin?: string) => Promise<void>;
  signup: (id: string, name: string, email?: string, phone?: string, pin?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [salesmanId, setSalesmanId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [salesmanName, setSalesmanName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  // Check for existing session on mount
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        // Fetch user profile from users table
        fetchUserProfile(session.user.id);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) {
        fetchUserProfile(session.user.id);
      } else {
        // Clear user data on logout
        resetState();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const resetState = () => {
    setSalesmanId(null);
    setUserId(null);
    setSalesmanName(null);
    setEmail(null);
    setPhone(null);
  };

  const fetchUserProfile = async (authUserId: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('auth_user_id', authUserId)
        .single();

      if (error) {
        console.error('Error fetching user profile:', error);
        return;
      }

      if (data) {
        setUserId(data.id);
        setSalesmanId(data.salesman_id);
        setSalesmanName(data.salesman_name);
        setEmail(data.email);
        setPhone(data.phone);
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
    }
  };

  const login = async (id: string, name: string, pin?: string) => {
    try {
      // Try to find user in database
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('salesman_id', id)
        .eq('is_active', true)
        .single();

      if (error || !data) {
        throw new Error('User not found or inactive');
      }

      // Verify PIN if provided
      if (pin && data.pin) {
        const isValidPin = await verifyPin(pin, data.pin);
        if (!isValidPin) {
          throw new Error('Invalid PIN');
        }
      }

      // Set user data
      setUserId(data.id);
      setSalesmanId(data.salesman_id);
      setSalesmanName(data.salesman_name);
      setEmail(data.email);
      setPhone(data.phone);

      return; // Success
    } catch (error: any) {
      console.error('Login error:', error);
      throw error; // Re-throw to be handled by login screen
    }
  };

  const signup = async (id: string, name: string, email?: string, phone?: string, pin?: string) => {
    try {
      // Check if user already exists
      const { data: existingUser } = await supabase
        .from('users')
        .select('salesman_id')
        .eq('salesman_id', id)
        .single();

      if (existingUser) {
        throw new Error('User with this Salesman ID already exists');
      }

      // Hash the PIN before storing
      const hashedPin = pin ? await hashPin(pin) : null;

      // Create user in database
      const { data, error } = await supabase
        .from('users')
        .insert([
          {
            salesman_id: id,
            salesman_name: name,
            email: email || null,
            phone: phone || null,
            pin: hashedPin,
            is_active: true,
          },
        ])
        .select()
        .single();

      if (error) {
        console.error('Error creating user:', error);
        throw new Error(error.message || 'Failed to create user');
      }

      // Set local state after successful creation
      if (data) {
        setUserId(data.id);
        setSalesmanId(data.salesman_id);
        setSalesmanName(data.salesman_name);
        setEmail(data.email);
        setPhone(data.phone);
        return; // Success
      }
    } catch (error: any) {
      console.error('Signup error:', error);
      throw error; // Re-throw to be handled by the signup screen
    }
  };

  const logout = async () => {
    resetState();

    // Sign out from Supabase if authenticated
    if (session) {
      await supabase.auth.signOut();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        salesmanId,
        userId,
        salesmanName,
        email,
        phone,
        isAuthenticated: !!salesmanId,
        session,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

