import React, { createContext, useContext, useState, ReactNode } from 'react';

interface AuthContextType {
  salesmanId: string | null;
  salesmanName: string | null;
  email: string | null;
  phone: string | null;
  isAuthenticated: boolean;
  login: (id: string, name: string) => void;
  signup: (id: string, name: string, email?: string, phone?: string, pin?: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [salesmanId, setSalesmanId] = useState<string | null>(null);
  const [salesmanName, setSalesmanName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);

  const login = (id: string, name: string) => {
    setSalesmanId(id);
    setSalesmanName(name);
    // For demo purposes, if logging in, we'll keep existing email/phone if any
    // In a real app, this would fetch user data from API
  };

  const signup = (id: string, name: string, email?: string, phone?: string, pin?: string) => {
    // In a real app, this would call an API to create the account
    // For now, we'll just log the user in after signup
    setSalesmanId(id);
    setSalesmanName(name);
    setEmail(email || null);
    setPhone(phone || null);
    // You could store pin in AsyncStorage or send to API
    console.log('Signup:', { id, name, email, phone, pin: pin ? '***' : undefined });
  };

  const logout = () => {
    setSalesmanId(null);
    setSalesmanName(null);
    setEmail(null);
    setPhone(null);
  };

  return (
    <AuthContext.Provider
      value={{
        salesmanId,
        salesmanName,
        email,
        phone,
        isAuthenticated: !!salesmanId,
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

