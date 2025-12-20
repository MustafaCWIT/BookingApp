import React, { createContext, useContext, useState, ReactNode } from 'react';

interface AuthContextType {
  salesmanId: string | null;
  salesmanName: string | null;
  isAuthenticated: boolean;
  login: (id: string, name: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [salesmanId, setSalesmanId] = useState<string | null>(null);
  const [salesmanName, setSalesmanName] = useState<string | null>(null);

  const login = (id: string, name: string) => {
    setSalesmanId(id);
    setSalesmanName(name);
  };

  const logout = () => {
    setSalesmanId(null);
    setSalesmanName(null);
  };

  return (
    <AuthContext.Provider
      value={{
        salesmanId,
        salesmanName,
        isAuthenticated: !!salesmanId,
        login,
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

